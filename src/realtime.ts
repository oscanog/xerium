import { config } from "./config.ts";
import {
  subscribeMessageSchema,
  type Change,
  type RealtimeChannel,
} from "./contracts.ts";
import {
  getLatestChangeId,
  listChangesAfter,
  listChangesBetween,
} from "./db.ts";

const SYNC_PROTOCOL_VERSION = 1;
const REPLAY_BATCH_SIZE = 200;

type SubscriptionState = {
  channel: RealtimeChannel;
  cursor: number;
  replayUntil: number | null;
  pending: Change[];
};

export type SocketState = {
  connectionId: string;
  subscriptions: Map<RealtimeChannel, SubscriptionState>;
};

type TaskSocket = Bun.ServerWebSocket<SocketState>;

const textDecoder = new TextDecoder();

function toText(message: string | BufferSource) {
  if (typeof message === "string") {
    return message;
  }

  if (message instanceof ArrayBuffer) {
    return textDecoder.decode(message);
  }

  return textDecoder.decode(message);
}

function sendJson(ws: TaskSocket, payload: unknown) {
  ws.send(JSON.stringify(payload));
}

function matchesChannel(channel: RealtimeChannel, change: Change) {
  if (channel === "tasks") {
    return change.entityType === "task";
  }

  return false;
}

function deliverChange(
  ws: TaskSocket,
  subscription: SubscriptionState,
  change: Change,
  delivery: "replay" | "live",
) {
  if (!matchesChannel(subscription.channel, change)) {
    return;
  }

  if (change.changeId <= subscription.cursor) {
    return;
  }

  subscription.cursor = change.changeId;
  sendJson(ws, {
    type: "task.changed",
    channel: subscription.channel,
    delivery,
    change,
    watermark: subscription.cursor,
  });
}

export class RealtimeHub {
  private sockets = new Set<TaskSocket>();
  private lastChangeId = 0;
  private pollTimer: ReturnType<typeof setInterval> | null = null;
  private pollInFlight = false;
  private hydrated = false;

  async startPolling() {
    if (this.pollTimer) {
      return;
    }

    await this.hydrateWatermark();

    this.pollTimer = setInterval(() => {
      void this.syncOnce();
    }, config.SYNC_POLL_MS);
  }

  stopPolling() {
    if (!this.pollTimer) {
      return;
    }

    clearInterval(this.pollTimer);
    this.pollTimer = null;
  }

  getWatermark() {
    return this.lastChangeId;
  }

  addConnection(ws: TaskSocket) {
    ws.data.subscriptions = new Map<RealtimeChannel, SubscriptionState>();
    this.sockets.add(ws);
    sendJson(ws, {
      type: "ready",
      protocolVersion: SYNC_PROTOCOL_VERSION,
      channels: [],
      serverWatermark: this.lastChangeId,
      resumeSupported: true,
    });
  }

  removeConnection(ws: TaskSocket) {
    ws.data.subscriptions.clear();
    this.sockets.delete(ws);
  }

  async handleMessage(ws: TaskSocket, message: string | BufferSource) {
    let parsedJson: unknown;

    try {
      parsedJson = JSON.parse(toText(message));
    } catch {
      sendJson(ws, {
        type: "error",
        error: "invalid_json",
        message: "Message body must be valid JSON.",
      });
      return;
    }

    const parsed = subscribeMessageSchema.safeParse(parsedJson);

    if (!parsed.success) {
      sendJson(ws, {
        type: "error",
        error: "invalid_message",
        message: "Message does not match sync protocol.",
      });
      return;
    }

    if (parsed.data.type === "ping") {
      sendJson(ws, {
        type: "pong",
        serverWatermark: this.lastChangeId,
        lastSeenChangeId: parsed.data.lastSeenChangeId ?? null,
      });
      return;
    }

    if (parsed.data.type === "subscribe") {
      await this.subscribe(ws, parsed.data.channel, parsed.data.after ?? 0);
      return;
    }

    ws.data.subscriptions.delete(parsed.data.channel);
    sendJson(ws, {
      type: "unsubscribed",
      channel: parsed.data.channel,
      serverWatermark: this.lastChangeId,
    });
  }

  async syncOnce() {
    if (this.pollInFlight) {
      return;
    }

    this.pollInFlight = true;

    try {
      const changes = await listChangesAfter(this.lastChangeId);

      for (const change of changes) {
        this.lastChangeId = change.changeId;
        this.broadcastChange(change);
      }
    } catch (error) {
      console.error("sync poll failed", error);
    } finally {
      this.pollInFlight = false;
    }
  }

  private async hydrateWatermark() {
    if (this.hydrated) {
      return;
    }

    this.lastChangeId = await getLatestChangeId();
    this.hydrated = true;
  }

  private async subscribe(
    ws: TaskSocket,
    channel: RealtimeChannel,
    afterChangeId: number,
  ) {
    const replayUntil = Math.max(this.lastChangeId, await getLatestChangeId());
    const subscription: SubscriptionState = {
      channel,
      cursor: afterChangeId,
      replayUntil,
      pending: [],
    };

    ws.data.subscriptions.set(channel, subscription);

    const replayed = await this.replaySubscription(ws, subscription);
    subscription.replayUntil = null;
    this.flushPending(ws, subscription);

    sendJson(ws, {
      type: "subscribed",
      channel,
      after: subscription.cursor,
      replayed,
      serverWatermark: this.lastChangeId,
    });
  }

  private async replaySubscription(ws: TaskSocket, subscription: SubscriptionState) {
    if (subscription.replayUntil === null || subscription.cursor >= subscription.replayUntil) {
      subscription.cursor = Math.max(subscription.cursor, subscription.replayUntil ?? 0);
      return 0;
    }

    let replayed = 0;
    let cursor = subscription.cursor;

    while (cursor < (subscription.replayUntil ?? 0)) {
      const batch = await listChangesBetween(
        cursor,
        subscription.replayUntil ?? 0,
        REPLAY_BATCH_SIZE,
      );

      if (batch.length === 0) {
        break;
      }

      const batchCursor = batch[batch.length - 1]!.changeId;

      for (const change of batch) {
        if (!matchesChannel(subscription.channel, change)) {
          continue;
        }

        replayed += 1;
        deliverChange(ws, subscription, change, "replay");
      }

      cursor = batchCursor;
      subscription.cursor = Math.max(subscription.cursor, batchCursor);
    }

    subscription.cursor = Math.max(subscription.cursor, subscription.replayUntil ?? 0);
    return replayed;
  }

  private flushPending(ws: TaskSocket, subscription: SubscriptionState) {
    if (subscription.pending.length === 0) {
      return;
    }

    const pending = [...subscription.pending].sort(
      (left, right) => left.changeId - right.changeId,
    );
    subscription.pending = [];

    for (const change of pending) {
      deliverChange(ws, subscription, change, "live");
    }
  }

  private broadcastChange(change: Change) {
    for (const socket of this.sockets) {
      for (const subscription of socket.data.subscriptions.values()) {
        if (!matchesChannel(subscription.channel, change)) {
          continue;
        }

        if (change.changeId <= subscription.cursor) {
          continue;
        }

        if (subscription.replayUntil !== null) {
          if (change.changeId <= subscription.replayUntil) {
            continue;
          }

          subscription.pending.push(change);
          continue;
        }

        deliverChange(socket, subscription, change, "live");
      }
    }
  }
}

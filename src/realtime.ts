import { config } from "./config.ts";
import { subscribeMessageSchema, type Change } from "./contracts.ts";
import { listChangesAfter } from "./db.ts";

type Channel = "tasks";

export type SocketState = {
  channels: Set<Channel>;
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

export class RealtimeHub {
  private sockets = new Set<TaskSocket>();
  private lastChangeId = 0;
  private pollTimer: ReturnType<typeof setInterval> | null = null;
  private pollInFlight = false;

  addConnection(ws: TaskSocket) {
    ws.data.channels = new Set<Channel>();
    this.sockets.add(ws);
    sendJson(ws, { type: "ready", channels: [] });
  }

  removeConnection(ws: TaskSocket) {
    this.sockets.delete(ws);
  }

  handleMessage(ws: TaskSocket, message: string | BufferSource) {
    let parsedJson: unknown;

    try {
      parsedJson = JSON.parse(toText(message));
    } catch {
      sendJson(ws, { type: "error", error: "invalid_json" });
      return;
    }

    const parsed = subscribeMessageSchema.safeParse(parsedJson);

    if (!parsed.success) {
      sendJson(ws, { type: "error", error: "invalid_message" });
      return;
    }

    if (parsed.data.type === "ping") {
      sendJson(ws, { type: "pong" });
      return;
    }

    if (parsed.data.type === "subscribe") {
      ws.data.channels.add(parsed.data.channel);
      sendJson(ws, { type: "subscribed", channel: parsed.data.channel });
      return;
    }

    ws.data.channels.delete(parsed.data.channel);
    sendJson(ws, { type: "unsubscribed", channel: parsed.data.channel });
  }

  startPolling() {
    if (this.pollTimer) {
      return;
    }

    this.pollTimer = setInterval(async () => {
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
    }, config.SYNC_POLL_MS);
  }

  stopPolling() {
    if (!this.pollTimer) {
      return;
    }

    clearInterval(this.pollTimer);
    this.pollTimer = null;
  }

  private broadcastChange(change: Change) {
    if (change.entityType !== "task") {
      return;
    }

    const payload = {
      type: "task.changed",
      channel: "tasks",
      change,
    };

    for (const socket of this.sockets) {
      if (socket.data.channels.has("tasks")) {
        sendJson(socket, payload);
      }
    }
  }
}

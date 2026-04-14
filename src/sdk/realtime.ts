import { syncMessageSchema, type SyncMessage } from "../contracts.ts";

export type RealtimeClientConfig = {
  baseUrl: string;
  webSocketFactory?: (url: string) => WebSocket;
};

export type WaitForMessageOptions = {
  timeoutMs?: number;
};

type MessageWaiter = {
  predicate: (message: SyncMessage) => boolean;
  reject: (reason?: unknown) => void;
  resolve: (message: SyncMessage) => void;
  timer: ReturnType<typeof setTimeout> | null;
};

export type TaskSubscription = {
  close: () => void;
  messages: SyncMessage[];
  sendPing: (lastSeenChangeId?: number) => void;
  waitFor: (predicate: (message: SyncMessage) => boolean, options?: WaitForMessageOptions) => Promise<SyncMessage>;
};

function toWebSocketUrl(baseUrl: string) {
  const url = new URL(baseUrl);
  url.protocol = url.protocol === "https:" ? "wss:" : "ws:";
  url.pathname = "/ws";
  url.search = "";
  return url.toString();
}

function toMessageText(data: unknown) {
  if (typeof data === "string") {
    return data;
  }

  if (data instanceof ArrayBuffer) {
    return new TextDecoder().decode(data);
  }

  if (ArrayBuffer.isView(data)) {
    return new TextDecoder().decode(data);
  }

  return String(data ?? "");
}

export function createRealtimeClient(config: RealtimeClientConfig) {
  const messages: SyncMessage[] = [];
  const waiters = new Set<MessageWaiter>();
  const webSocketFactory = config.webSocketFactory ?? ((url: string) => new WebSocket(url));
  const url = toWebSocketUrl(config.baseUrl);
  let readyPromise: Promise<void> | null = null;
  let socket: WebSocket | null = null;

  function settle(message: SyncMessage) {
    for (const waiter of [...waiters]) {
      if (!waiter.predicate(message)) {
        continue;
      }

      if (waiter.timer) {
        clearTimeout(waiter.timer);
      }

      waiters.delete(waiter);
      waiter.resolve(message);
    }
  }

  function rejectWaiters(error: Error) {
    for (const waiter of [...waiters]) {
      if (waiter.timer) {
        clearTimeout(waiter.timer);
      }

      waiters.delete(waiter);
      waiter.reject(error);
    }
  }

  function ensureSocket() {
    if (!socket) {
      throw new Error("Realtime connection is not open.");
    }

    return socket;
  }

  async function connect() {
    if (readyPromise) {
      return readyPromise;
    }

    readyPromise = new Promise<void>((resolve, reject) => {
      let ready = false;
      const ws = webSocketFactory(url);
      socket = ws;

      ws.addEventListener("message", (event) => {
        let payload: unknown;

        try {
          payload = JSON.parse(toMessageText(event.data));
        } catch {
          return;
        }

        const parsed = syncMessageSchema.safeParse(payload);

        if (!parsed.success) {
          return;
        }

        messages.push(parsed.data);
        settle(parsed.data);

        if (parsed.data.type === "ready" && !ready) {
          ready = true;
          resolve();
        }
      });

      ws.addEventListener("error", () => {
        if (!ready) {
          reject(new Error("Realtime connection failed before ready message."));
        }
      });

      ws.addEventListener("close", () => {
        socket = null;
        readyPromise = null;
        rejectWaiters(new Error("Realtime connection closed."));

        if (!ready) {
          reject(new Error("Realtime connection closed before ready message."));
        }
      });
    });

    return readyPromise;
  }

  function waitFor(
    predicate: (message: SyncMessage) => boolean,
    options: WaitForMessageOptions = {},
  ) {
    const existing = messages.find(predicate);

    if (existing) {
      return Promise.resolve(existing);
    }

    return new Promise<SyncMessage>((resolve, reject) => {
      const timeoutMs = options.timeoutMs ?? 5000;
      const waiter: MessageWaiter = {
        predicate,
        reject,
        resolve,
        timer: timeoutMs > 0
          ? setTimeout(() => {
              waiters.delete(waiter);
              reject(new Error(`Timed out waiting for realtime message after ${timeoutMs} ms.`));
            }, timeoutMs)
          : null,
      };

      waiters.add(waiter);
    });
  }

  async function subscribeTasks(after = 0): Promise<TaskSubscription> {
    await connect();
    ensureSocket().send(JSON.stringify({ after, channel: "tasks", type: "subscribe" }));
    await waitFor(
      (message) => message.type === "subscribed" && message.channel === "tasks",
    );

    return {
      close() {
        ensureSocket().close();
      },
      messages,
      sendPing(lastSeenChangeId) {
        ensureSocket().send(JSON.stringify({ lastSeenChangeId, type: "ping" }));
      },
      waitFor,
    };
  }

  return {
    close() {
      if (socket) {
        socket.close();
      }
    },
    connect,
    messages,
    subscribeTasks,
    waitFor,
  };
}

export type RealtimeClient = ReturnType<typeof createRealtimeClient>;
import { closeDb, sql } from "../src/db.ts";
import {
  syncMessageSchema,
  type SyncMessage,
} from "../src/contracts.ts";
import { startAppServer } from "../src/server.ts";

const schemaFile = Bun.file(new URL("../src/db/schema.sql", import.meta.url));
const schemaSql = await schemaFile.text();

const clientCount = Number(Bun.env.SYNC_LOAD_CLIENTS ?? "3");
const taskCount = Number(Bun.env.SYNC_LOAD_TASKS ?? "15");
const concurrency = Number(Bun.env.SYNC_LOAD_CONCURRENCY ?? "3");

function toText(data: MessageEvent["data"]) {
  if (typeof data === "string") {
    return data;
  }

  if (data instanceof ArrayBuffer) {
    return new TextDecoder().decode(data);
  }

  return String(data);
}

async function waitForOpen(ws: WebSocket) {
  if (ws.readyState === WebSocket.OPEN) {
    return;
  }

  await new Promise<void>((resolve, reject) => {
    const timeout = setTimeout(() => {
      reject(new Error("WebSocket open timeout."));
    }, 5_000);

    ws.addEventListener(
      "open",
      () => {
        clearTimeout(timeout);
        resolve();
      },
      { once: true },
    );

    ws.addEventListener(
      "error",
      (event) => {
        clearTimeout(timeout);
        reject(event);
      },
      { once: true },
    );
  });
}

function createClient(wsUrl: string) {
  const ws = new WebSocket(wsUrl);
  const messages: SyncMessage[] = [];

  ws.addEventListener("message", (event) => {
    const message = syncMessageSchema.parse(JSON.parse(toText(event.data)));
    messages.push(message);
  });

  return {
    ws,
    messages,
    async connect() {
      await waitForOpen(ws);
    },
    send(payload: unknown) {
      ws.send(JSON.stringify(payload));
    },
    close() {
      ws.close();
    },
  };
}

async function waitFor(
  predicate: () => boolean,
  label: string,
  timeoutMs = 10_000,
) {
  const startedAt = Date.now();

  while (!predicate()) {
    if (Date.now() - startedAt > timeoutMs) {
      throw new Error(`Load harness wait timeout: ${label}`);
    }

    await Bun.sleep(25);
  }
}

await sql.unsafe(schemaSql);

const appServer = await startAppServer({ port: 0 });
const baseUrl = `http://127.0.0.1:${appServer.server.port}`;
const wsUrl = `ws://127.0.0.1:${appServer.server.port}/ws`;

const createdTaskIds = new Set<string>();
const createdAtByChangeId = new Map<number, number>();
const clients = Array.from({ length: clientCount }, () => createClient(wsUrl));

try {
  for (const client of clients) {
    await client.connect();

    await waitFor(
      () => client.messages.some((message) => message.type === "ready"),
      "client ready",
    );
    const ready = client.messages.find((message) => message.type === "ready");

    client.send({
      type: "subscribe",
      channel: "tasks",
      after: ready?.type === "ready" ? ready.serverWatermark : 0,
    });

    await waitFor(
      () => client.messages.some((message) => message.type === "subscribed"),
      "client subscribed",
    );
  }

  let nextIndex = 0;

  async function worker() {
    while (nextIndex < taskCount) {
      const taskNumber = nextIndex;
      nextIndex += 1;

      const response = await fetch(`${baseUrl}/api/tasks`, {
        method: "POST",
        headers: {
          "content-type": "application/json",
        },
        body: JSON.stringify({
          title: `sync-load-${taskNumber + 1}`,
        }),
      });

      const body = await response.json();

      if (!response.ok) {
        throw new Error(`Create failed: ${JSON.stringify(body)}`);
      }

      createdTaskIds.add(body.task.id);
      createdAtByChangeId.set(body.change.changeId, performance.now());
    }
  }

  await Promise.all(
    Array.from({ length: Math.min(concurrency, taskCount) }, () => worker()),
  );

  await waitFor(
    () =>
      clients.every(
        (client) =>
          client.messages.filter(
            (message) => message.type === "task.changed" && message.delivery === "live",
          ).length >= taskCount,
      ),
    "all clients received live burst",
    20_000,
  );

  const perClient = clients.map((client, index) => {
    const liveMessages = client.messages.filter(
      (message): message is Extract<SyncMessage, { type: "task.changed" }> =>
        message.type === "task.changed" && message.delivery === "live",
    );
    const receivedChangeIds = liveMessages.map((message) => message.change.changeId);
    const sorted = [...receivedChangeIds].sort((left, right) => left - right);

    if (receivedChangeIds.length !== taskCount) {
      throw new Error(`Client ${index + 1} missing live messages.`);
    }

    if (JSON.stringify(receivedChangeIds) !== JSON.stringify(sorted)) {
      throw new Error(`Client ${index + 1} received out-of-order watermarks.`);
    }

    const latencies = liveMessages
      .map((message) => {
        const createdAt = createdAtByChangeId.get(message.change.changeId);

        if (createdAt === undefined) {
          return null;
        }

        return performance.now() - createdAt;
      })
      .filter((value): value is number => value !== null);

    const averageLatencyMs =
      latencies.length === 0
        ? 0
        : latencies.reduce((sum, value) => sum + value, 0) / latencies.length;

    return {
      client: index + 1,
      messages: liveMessages.length,
      firstWatermark: receivedChangeIds[0] ?? 0,
      lastWatermark: receivedChangeIds.at(-1) ?? 0,
      averageLatencyMs: Number(averageLatencyMs.toFixed(2)),
    };
  });

  console.table(perClient);
  console.log(
    JSON.stringify(
      {
        ok: true,
        clients: clientCount,
        tasks: taskCount,
        concurrency,
      },
      null,
      2,
    ),
  );
} finally {
  for (const client of clients) {
    client.close();
  }

  for (const taskId of createdTaskIds) {
    await sql`
      delete from audit_records
      where resource_type = 'task'
        and resource_id = ${taskId}
    `;
    await sql`
      delete from change_log
      where entity_type = 'task'
        and entity_id = ${taskId}
    `;
    await sql`
      delete from tasks
      where id = ${taskId}
    `;
  }

  await appServer.shutdown(false);
  await closeDb();
}

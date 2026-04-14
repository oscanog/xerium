| Audience | Status | Last Reviewed | Source of Truth |
| --- | --- | --- | --- |
| Application engineer, SDK DX | Current | 2026-04-14 | `src/sdk/index.ts`, `src/cli/index.ts`, `src/sdk-metadata.ts`, `src/contracts.ts` |

# SDK And CLI Examples

This page covers the current Phase 6 slice. Every example stays inside reviewed JSON routes plus `/ws`. Browser-only `/app` flows and API-key or service-account request auth remain deferred.

## Bootstrap And Link A Local Workspace

Bootstrap first owner, first team, and first project:

```bash
bun run cli -- bootstrap \
  --base-url http://127.0.0.1:3000 \
  --email owner@example.com \
  --display-name "Owner Example" \
  --team-slug team-example \
  --team-name "Team Example" \
  --project-slug project-example \
  --project-name "Project Example"
```

Link the current workspace to that project:

```bash
bun run cli -- project link --project-id <project-id>
```

Check local server health:

```bash
bun run cli -- dev health --base-url http://127.0.0.1:3000
```

Optional path controls for automation or test sandboxes:

- `--cwd <path>` changes where `.xerium/project-link.json` is written
- `--home-dir <path>` changes where `.xerium/session-profile.json` is written

## Auth Flow Example

Use the current dev sign-in path when bootstrap is not the active session entrypoint:

```ts
import { createClient } from "./src/sdk/index.ts";

const client = createClient({ baseUrl: "http://127.0.0.1:3000" });

const signIn = await client.auth.devSignIn({
  email: "owner@example.com",
  displayName: "Owner Example",
});

const me = await client.auth.currentUser();

console.log(signIn.sessionToken);
console.log(me.user.email);
```

## Query Example

Read the current user, a project summary, and current task list:

```ts
import { createClient } from "./src/sdk/index.ts";

const client = createClient({
  baseUrl: "http://127.0.0.1:3000",
  sessionToken: process.env.XERIUM_SESSION_TOKEN ?? null,
});

const me = await client.auth.currentUser();
const project = await client.projects.get({ projectId: me.projects[0]!.project.id });
const tasks = await client.tasks.list({ limit: 20 });

console.log(project.project.slug);
console.log(tasks.tasks.length);
```

## Mutation Example

Create a task through the reviewed mutation path:

```ts
import { createClient } from "./src/sdk/index.ts";

const client = createClient({ baseUrl: "http://127.0.0.1:3000" });

const created = await client.tasks.create({
  title: "Write first field report",
  status: "open",
});

console.log(created.task.id);
console.log(created.change.changeId);
```

## Subscription Example

Subscribe to the current `tasks` channel and wait for a committed change:

```ts
import { createClient } from "./src/sdk/index.ts";

const client = createClient({ baseUrl: "http://127.0.0.1:3000" });
const subscription = await client.tasks.subscribe({ after: 0 });

try {
  const created = await client.tasks.create({
    title: "Review permit queue",
    status: "open",
  });

  const message = await subscription.waitFor(
    (event) => event.type === "task.changed" && event.change.entityId === created.task.id,
    { timeoutMs: 8000 },
  );

  console.log(message.type);
  console.log(message.watermark);
} finally {
  subscription.close();
}
```

## Generated Contract Example

Regenerate the checked-in SDK contract artifacts after reviewed server contract changes:

```bash
bun run generate:sdk
bun run check
bun run test
```

Import reviewed generated schemas and types from one place:

```ts
import {
  createTaskInputSchema,
  projectConsoleOutputSchema,
  type ProjectConsoleOutput,
} from "./src/sdk/index.ts";
```

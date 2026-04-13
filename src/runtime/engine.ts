import { z, type ZodTypeAny } from "zod";

import {
  appendAuditRecord,
  appendChangeLog,
  type AuditDraft,
  type ChangeDraft,
  type DbTx,
  type RuntimeActor,
  type RuntimeScope,
  withTransaction,
} from "../db.ts";
import { RuntimeError, normalizeRuntimeError } from "./errors.ts";

const requestIdSchema = z.string().uuid();

export type RuntimeRequestOptions = {
  requestId?: string;
  actor?: RuntimeActor;
  scope?: Partial<RuntimeScope>;
};

export type RuntimeExecutionMeta = {
  requestId: string;
  actor: RuntimeActor;
  scope: Required<RuntimeScope>;
  now: Date;
};

type WriteChangeInput = Omit<
  ChangeDraft,
  "actor" | "requestId" | "tenantScope" | "teamId" | "projectId" | "environmentId"
> &
  Partial<
    Pick<
      ChangeDraft,
      "actor" | "requestId" | "tenantScope" | "teamId" | "projectId" | "environmentId"
    >
  >;

type WriteAuditInput = Omit<
  AuditDraft,
  "actor" | "tenantScope" | "teamId" | "projectId" | "environmentId"
> &
  Partial<
    Pick<
      AuditDraft,
      "actor" | "tenantScope" | "teamId" | "projectId" | "environmentId"
    >
  >;

export type QueryContext = RuntimeExecutionMeta;

type WriteContextBase = RuntimeExecutionMeta & {
  tx: DbTx;
  appendChange: (draft: WriteChangeInput) => Promise<Awaited<ReturnType<typeof appendChangeLog>>>;
  appendAudit: (draft: WriteAuditInput) => Promise<Awaited<ReturnType<typeof appendAuditRecord>>>;
};

export type MutationContext = WriteContextBase & {
  kind: "mutation";
  functionName: string;
};

export type ActionContext = WriteContextBase & {
  kind: "action";
  functionName: string;
  retrySafe: boolean;
};

export type JobSchedule = {
  kind: "manual" | "interval" | "cron";
  description: string;
};

export type JobContext = RuntimeExecutionMeta & {
  jobName: string;
  retrySafe: boolean;
  schedule: JobSchedule;
  runAction: <TOutput = unknown>(
    name: string,
    rawInput: unknown,
    options?: RuntimeRequestOptions,
  ) => Promise<TOutput>;
};

type QueryDefinition<TInput extends ZodTypeAny, TOutput extends ZodTypeAny> = {
  name: string;
  description?: string;
  input: TInput;
  output: TOutput;
  deterministic: true;
  execute: (
    context: QueryContext,
    input: z.infer<TInput>,
  ) => Promise<z.infer<TOutput>> | z.infer<TOutput>;
};

type MutationDefinition<TInput extends ZodTypeAny, TOutput extends ZodTypeAny> = {
  name: string;
  description?: string;
  input: TInput;
  output: TOutput;
  execute: (
    context: MutationContext,
    input: z.infer<TInput>,
  ) => Promise<z.infer<TOutput>> | z.infer<TOutput>;
};

type ActionDefinition<TInput extends ZodTypeAny, TOutput extends ZodTypeAny> = {
  name: string;
  description?: string;
  input: TInput;
  output: TOutput;
  retrySafe: boolean;
  allowedActorTypes?: RuntimeActor["type"][];
  execute: (
    context: ActionContext,
    input: z.infer<TInput>,
  ) => Promise<z.infer<TOutput>> | z.infer<TOutput>;
};

type JobDefinition<TInput extends ZodTypeAny, TOutput extends ZodTypeAny> = {
  name: string;
  description?: string;
  input: TInput;
  output: TOutput;
  retrySafe: boolean;
  schedule: JobSchedule;
  execute: (
    context: JobContext,
    input: z.infer<TInput>,
  ) => Promise<z.infer<TOutput>> | z.infer<TOutput>;
};

const DEFAULT_SCOPE: Required<RuntimeScope> = {
  tenantScope: "local",
  teamId: null,
  projectId: null,
  environmentId: null,
};

const DEFAULT_ACTOR: RuntimeActor = {
  type: "system",
  userId: null,
  serviceAccountId: null,
  apiKeyId: null,
  sessionId: null,
  label: "bootstrap-runtime",
};

function freezeInput<T>(value: T): T {
  if (value && typeof value === "object") {
    return Object.freeze(value);
  }

  return value;
}

function normalizeActor(actor?: RuntimeActor): RuntimeActor {
  const merged: RuntimeActor = {
    ...DEFAULT_ACTOR,
    ...actor,
  };

  if (merged.type === "user" && !merged.userId) {
    throw new RuntimeError("internal_error", "User actor missing userId.", 500);
  }

  if (merged.type === "service_account" && !merged.serviceAccountId) {
    throw new RuntimeError(
      "internal_error",
      "Service-account actor missing serviceAccountId.",
      500,
    );
  }

  if (merged.type === "api_key" && !merged.apiKeyId) {
    throw new RuntimeError("internal_error", "API-key actor missing apiKeyId.", 500);
  }

  if (merged.type === "session" && !merged.sessionId) {
    throw new RuntimeError("internal_error", "Session actor missing sessionId.", 500);
  }

  return merged;
}

function normalizeScope(scope?: Partial<RuntimeScope>): Required<RuntimeScope> {
  return {
    tenantScope: scope?.tenantScope ?? DEFAULT_SCOPE.tenantScope,
    teamId: scope?.teamId ?? DEFAULT_SCOPE.teamId,
    projectId: scope?.projectId ?? DEFAULT_SCOPE.projectId,
    environmentId: scope?.environmentId ?? DEFAULT_SCOPE.environmentId,
  };
}

export function createRequestId(candidate?: string) {
  const parsed = requestIdSchema.safeParse(candidate);
  return parsed.success ? parsed.data : crypto.randomUUID();
}

function parseInput<TInput extends ZodTypeAny>(
  schema: TInput,
  rawInput: unknown,
  requestId: string,
) {
  const parsed = schema.safeParse(rawInput === undefined ? {} : rawInput);

  if (!parsed.success) {
    throw new RuntimeError(
      "invalid_input",
      "Input failed validation.",
      400,
      parsed.error.flatten(),
      requestId,
    );
  }

  return freezeInput(parsed.data) as z.infer<TInput>;
}

function parseOutput<TOutput extends ZodTypeAny>(
  schema: TOutput,
  rawOutput: unknown,
  functionName: string,
  requestId: string,
) {
  const parsed = schema.safeParse(rawOutput);

  if (!parsed.success) {
    throw new RuntimeError(
      "invalid_output",
      `Function '${functionName}' returned invalid output.`,
      500,
      parsed.error.flatten(),
      requestId,
    );
  }

  return parsed.data as z.infer<TOutput>;
}

export class RuntimeEngine {
  private queries = new Map<string, QueryDefinition<ZodTypeAny, ZodTypeAny>>();
  private mutations = new Map<string, MutationDefinition<ZodTypeAny, ZodTypeAny>>();
  private actions = new Map<string, ActionDefinition<ZodTypeAny, ZodTypeAny>>();
  private jobs = new Map<string, JobDefinition<ZodTypeAny, ZodTypeAny>>();

  registerQuery<TInput extends ZodTypeAny, TOutput extends ZodTypeAny>(
    definition: QueryDefinition<TInput, TOutput>,
  ) {
    this.assertUnique(definition.name);
    this.queries.set(
      definition.name,
      definition as unknown as QueryDefinition<ZodTypeAny, ZodTypeAny>,
    );
    return this;
  }

  registerMutation<TInput extends ZodTypeAny, TOutput extends ZodTypeAny>(
    definition: MutationDefinition<TInput, TOutput>,
  ) {
    this.assertUnique(definition.name);
    this.mutations.set(
      definition.name,
      definition as unknown as MutationDefinition<ZodTypeAny, ZodTypeAny>,
    );
    return this;
  }

  registerAction<TInput extends ZodTypeAny, TOutput extends ZodTypeAny>(
    definition: ActionDefinition<TInput, TOutput>,
  ) {
    this.assertUnique(definition.name);
    this.actions.set(
      definition.name,
      definition as unknown as ActionDefinition<ZodTypeAny, ZodTypeAny>,
    );
    return this;
  }

  registerJob<TInput extends ZodTypeAny, TOutput extends ZodTypeAny>(
    definition: JobDefinition<TInput, TOutput>,
  ) {
    this.assertUnique(definition.name);
    this.jobs.set(
      definition.name,
      definition as unknown as JobDefinition<ZodTypeAny, ZodTypeAny>,
    );
    return this;
  }

  describe() {
    return {
      queries: [...this.queries.values()].map((definition) => ({
        name: definition.name,
        description: definition.description ?? null,
        deterministic: definition.deterministic,
      })),
      mutations: [...this.mutations.values()].map((definition) => ({
        name: definition.name,
        description: definition.description ?? null,
      })),
      actions: [...this.actions.values()].map((definition) => ({
        name: definition.name,
        description: definition.description ?? null,
        retrySafe: definition.retrySafe,
        allowedActorTypes:
          definition.allowedActorTypes ?? ["system", "service_account"],
      })),
      jobs: [...this.jobs.values()].map((definition) => ({
        name: definition.name,
        description: definition.description ?? null,
        retrySafe: definition.retrySafe,
        schedule: definition.schedule,
      })),
    };
  }

  async executeQuery<TOutput = unknown>(
    name: string,
    rawInput: unknown,
    options: RuntimeRequestOptions = {},
  ) {
    const definition = this.queries.get(name);
    const meta = this.resolveExecutionMeta(options);

    if (!definition) {
      throw new RuntimeError(
        "unknown_function",
        `Unknown query '${name}'.`,
        404,
        null,
        meta.requestId,
      );
    }

    try {
      const input = parseInput(definition.input, rawInput, meta.requestId);
      const output = await definition.execute(meta, input);
      return parseOutput(definition.output, output, name, meta.requestId) as TOutput;
    } catch (error) {
      throw normalizeRuntimeError(error, meta.requestId);
    }
  }

  async executeMutation<TOutput = unknown>(
    name: string,
    rawInput: unknown,
    options: RuntimeRequestOptions = {},
  ) {
    const definition = this.mutations.get(name);
    const meta = this.resolveExecutionMeta(options);

    if (!definition) {
      throw new RuntimeError(
        "unknown_function",
        `Unknown mutation '${name}'.`,
        404,
        null,
        meta.requestId,
      );
    }

    try {
      const input = parseInput(definition.input, rawInput, meta.requestId);

      return withTransaction(async (tx) => {
        const context: MutationContext = {
          ...this.createWriteContext(meta, tx),
          kind: "mutation",
          functionName: name,
        };
        const output = await definition.execute(context, input);
        return parseOutput(definition.output, output, name, meta.requestId) as TOutput;
      });
    } catch (error) {
      throw normalizeRuntimeError(error, meta.requestId);
    }
  }

  async executeAction<TOutput = unknown>(
    name: string,
    rawInput: unknown,
    options: RuntimeRequestOptions = {},
  ) {
    const definition = this.actions.get(name);
    const meta = this.resolveExecutionMeta(options);

    if (!definition) {
      throw new RuntimeError(
        "unknown_function",
        `Unknown action '${name}'.`,
        404,
        null,
        meta.requestId,
      );
    }

    const allowedActorTypes = definition.allowedActorTypes ?? [
      "system",
      "service_account",
    ];

    if (!allowedActorTypes.includes(meta.actor.type)) {
      throw new RuntimeError(
        "forbidden",
        `Action '${name}' cannot run as actor '${meta.actor.type}'.`,
        403,
        {
          allowedActorTypes,
        },
        meta.requestId,
      );
    }

    try {
      const input = parseInput(definition.input, rawInput, meta.requestId);

      return withTransaction(async (tx) => {
        const context: ActionContext = {
          ...this.createWriteContext(meta, tx),
          kind: "action",
          functionName: name,
          retrySafe: definition.retrySafe,
        };
        const output = await definition.execute(context, input);
        return parseOutput(definition.output, output, name, meta.requestId) as TOutput;
      });
    } catch (error) {
      throw normalizeRuntimeError(error, meta.requestId);
    }
  }

  async executeJob<TOutput = unknown>(
    name: string,
    rawInput: unknown,
    options: RuntimeRequestOptions = {},
  ) {
    const definition = this.jobs.get(name);
    const meta = this.resolveExecutionMeta({
      ...options,
      actor: options.actor ?? DEFAULT_ACTOR,
    });

    if (!definition) {
      throw new RuntimeError(
        "unknown_function",
        `Unknown job '${name}'.`,
        404,
        null,
        meta.requestId,
      );
    }

    if (!["system", "service_account"].includes(meta.actor.type)) {
      throw new RuntimeError(
        "forbidden",
        `Job '${name}' requires system or service-account actor.`,
        403,
        null,
        meta.requestId,
      );
    }

    try {
      const input = parseInput(definition.input, rawInput, meta.requestId);
      const context: JobContext = {
        ...meta,
        jobName: name,
        retrySafe: definition.retrySafe,
        schedule: definition.schedule,
        runAction: <TOutput = unknown>(
          actionName: string,
          actionInput: unknown,
          nestedOptions: RuntimeRequestOptions = {},
        ) =>
          this.executeAction<TOutput>(actionName, actionInput, {
            requestId: nestedOptions.requestId ?? meta.requestId,
            actor: nestedOptions.actor ?? meta.actor,
            scope: nestedOptions.scope ?? meta.scope,
          }),
      };
      const output = await definition.execute(context, input);
      return parseOutput(definition.output, output, name, meta.requestId) as TOutput;
    } catch (error) {
      throw normalizeRuntimeError(error, meta.requestId);
    }
  }

  private assertUnique(name: string) {
    if (
      this.queries.has(name) ||
      this.mutations.has(name) ||
      this.actions.has(name) ||
      this.jobs.has(name)
    ) {
      throw new Error(`Runtime function '${name}' already registered.`);
    }
  }

  private resolveExecutionMeta(options: RuntimeRequestOptions): RuntimeExecutionMeta {
    return {
      requestId: createRequestId(options.requestId),
      actor: normalizeActor(options.actor),
      scope: normalizeScope(options.scope),
      now: new Date(),
    };
  }

  private createWriteContext(meta: RuntimeExecutionMeta, tx: DbTx): WriteContextBase {
    return {
      ...meta,
      tx,
      appendChange: (draft) =>
        appendChangeLog(tx, {
          tenantScope: draft.tenantScope ?? meta.scope.tenantScope,
          teamId: draft.teamId ?? meta.scope.teamId,
          projectId: draft.projectId ?? meta.scope.projectId,
          environmentId: draft.environmentId ?? meta.scope.environmentId,
          actor: draft.actor ?? meta.actor,
          requestId: draft.requestId ?? meta.requestId,
          entityType: draft.entityType,
          entityId: draft.entityId,
          eventType: draft.eventType,
          payload: draft.payload,
        }),
      appendAudit: (draft) =>
        appendAuditRecord(tx, {
          tenantScope: draft.tenantScope ?? meta.scope.tenantScope,
          teamId: draft.teamId ?? meta.scope.teamId,
          projectId: draft.projectId ?? meta.scope.projectId,
          environmentId: draft.environmentId ?? meta.scope.environmentId,
          actor: draft.actor ?? meta.actor,
          changeId: draft.changeId ?? null,
          action: draft.action,
          resourceType: draft.resourceType,
          resourceId: draft.resourceId,
          outcome: draft.outcome,
          details: draft.details,
        }),
    };
  }
}

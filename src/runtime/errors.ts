import { ZodError } from "zod";

export type RuntimeErrorCode =
  | "invalid_input"
  | "invalid_output"
  | "unknown_function"
  | "forbidden"
  | "not_found"
  | "conflict"
  | "constraint_error"
  | "internal_error";

export type RuntimeHttpStatus = 400 | 403 | 404 | 409 | 422 | 500;

export class RuntimeError extends Error {
  code: RuntimeErrorCode;
  status: RuntimeHttpStatus;
  details?: unknown;
  requestId?: string;

  constructor(
    code: RuntimeErrorCode,
    message: string,
    status: RuntimeHttpStatus,
    details?: unknown,
    requestId?: string,
  ) {
    super(message);
    this.name = "RuntimeError";
    this.code = code;
    this.status = status;
    this.details = details;
    this.requestId = requestId;
  }
}

export function isRuntimeError(error: unknown): error is RuntimeError {
  return error instanceof RuntimeError;
}

function fromPostgresCode(error: { code?: string; detail?: string }, requestId?: string) {
  switch (error.code) {
    case "23505":
      return new RuntimeError(
        "conflict",
        "Write conflicts with existing record.",
        409,
        error.detail ?? null,
        requestId,
      );
    case "23503":
    case "23514":
      return new RuntimeError(
        "constraint_error",
        "Write violates database constraint.",
        422,
        error.detail ?? null,
        requestId,
      );
    default:
      return null;
  }
}

export function normalizeRuntimeError(error: unknown, requestId?: string) {
  if (error instanceof RuntimeError) {
    if (requestId && !error.requestId) {
      error.requestId = requestId;
    }

    return error;
  }

  if (error instanceof ZodError) {
    return new RuntimeError(
      "invalid_input",
      "Input failed validation.",
      400,
      error.flatten(),
      requestId,
    );
  }

  if (error && typeof error === "object") {
    const postgresError = fromPostgresCode(error as { code?: string; detail?: string }, requestId);

    if (postgresError) {
      return postgresError;
    }
  }

  return new RuntimeError(
    "internal_error",
    "Unhandled runtime error.",
    500,
    null,
    requestId,
  );
}

export function runtimeErrorResponse(error: unknown, requestId?: string) {
  const normalized = normalizeRuntimeError(error, requestId);

  return {
    status: normalized.status,
    body: {
      error: normalized.code,
      message: normalized.message,
      requestId: normalized.requestId ?? requestId ?? null,
      details: normalized.details ?? null,
    },
  };
}

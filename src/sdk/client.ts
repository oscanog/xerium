import { clientJsonOperations, type ClientJsonOperationName } from "../sdk-metadata.ts";

export type FetchLike = typeof fetch;
export type QueryValue = boolean | number | string | null | undefined;

export type JsonRequestOptions = {
  body?: unknown;
  headers?: HeadersInit;
  pathParams?: Record<string, string>;
  query?: Record<string, QueryValue>;
  sessionToken?: string | null;
  signal?: AbortSignal;
};

export type XeriumClientConfig = {
  baseUrl: string;
  defaultHeaders?: HeadersInit;
  fetch?: FetchLike;
  sessionToken?: string | null;
};

export type RuntimeErrorBody = {
  details: unknown;
  error: string;
  message: string;
  requestId: string | null;
};

export class XeriumClientError extends Error {
  details: unknown;
  requestId: string | null;
  status: number;

  constructor(status: number, payload: RuntimeErrorBody) {
    super(payload.message);
    this.name = "XeriumClientError";
    this.status = status;
    this.details = payload.details;
    this.requestId = payload.requestId;
  }
}

function stripTrailingSlash(value: string) {
  return value.endsWith("/") ? value.slice(0, -1) : value;
}

function resolvePath(pathTemplate: string, pathParams: Record<string, string> = {}) {
  return pathTemplate.replace(/:([A-Za-z0-9_]+)/g, (_, key: string) => {
    const value = pathParams[key];

    if (!value) {
      throw new Error(`Missing path parameter: ${key}`);
    }

    return encodeURIComponent(value);
  });
}

function mergeHeaders(base: HeadersInit | undefined, extra: HeadersInit | undefined) {
  const headers = new Headers(base);
  const incoming = new Headers(extra);

  for (const [key, value] of incoming.entries()) {
    headers.set(key, value);
  }

  return headers;
}

function withQuery(path: string, query: Record<string, QueryValue> | undefined) {
  if (!query) {
    return path;
  }

  const search = new URLSearchParams();

  for (const [key, value] of Object.entries(query)) {
    if (value === undefined || value === null) {
      continue;
    }

    search.set(key, String(value));
  }

  const encoded = search.toString();
  return encoded ? `${path}?${encoded}` : path;
}

async function parsePayload(response: Response) {
  if (response.status === 204) {
    return null;
  }

  const contentType = response.headers.get("content-type") ?? "";

  if (contentType.includes("application/json")) {
    return response.json();
  }

  return response.text();
}

function normalizeError(status: number, payload: unknown): RuntimeErrorBody {
  if (payload && typeof payload === "object") {
    const record = payload as Partial<RuntimeErrorBody>;

    if (typeof record.message === "string" && typeof record.error === "string") {
      return {
        details: record.details ?? null,
        error: record.error,
        message: record.message,
        requestId: record.requestId ?? null,
      };
    }
  }

  return {
    details: payload ?? null,
    error: "http_error",
    message: `Request failed with status ${status}.`,
    requestId: null,
  };
}

export type JsonTransport = {
  getBaseUrl: () => string;
  getSessionToken: () => string | null;
  request: <T>(operationName: ClientJsonOperationName, options?: JsonRequestOptions) => Promise<T>;
  setSessionToken: (value: string | null | undefined) => void;
};

export function createJsonTransport(config: XeriumClientConfig): JsonTransport {
  const baseUrl = stripTrailingSlash(config.baseUrl);
  const defaultHeaders = new Headers(config.defaultHeaders);
  const fetchImpl = config.fetch ?? fetch;
  let sessionToken = config.sessionToken ?? null;

  return {
    getBaseUrl() {
      return baseUrl;
    },
    getSessionToken() {
      return sessionToken;
    },
    async request<T>(operationName: ClientJsonOperationName, options: JsonRequestOptions = {}) {
      const operation = clientJsonOperations[operationName];
      const path = resolvePath(operation.path, options.pathParams);
      const url = `${baseUrl}${withQuery(path, options.query)}`;
      const headers = mergeHeaders(defaultHeaders, options.headers);
      const token = options.sessionToken ?? sessionToken;

      headers.set("accept", "application/json");

      if (token) {
        headers.set("authorization", `Bearer ${token}`);
      }

      let body: string | undefined;

      if (operation.method !== "GET" && options.body !== undefined) {
        headers.set("content-type", "application/json");
        body = JSON.stringify(options.body);
      }

      const response = await fetchImpl(url, {
        body,
        headers,
        method: operation.method,
        signal: options.signal,
      });

      const payload = await parsePayload(response);

      if (!response.ok) {
        throw new XeriumClientError(response.status, normalizeError(response.status, payload));
      }

      return payload as T;
    },
    setSessionToken(value: string | null | undefined) {
      sessionToken = value ?? null;
    },
  };
}
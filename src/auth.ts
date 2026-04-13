import { createHash, randomBytes } from "node:crypto";

import { getSessionByTokenHash, touchSessionLastSeen, type SessionWithUser } from "./auth-db.ts";
import type { RuntimeActor } from "./db.ts";
import { RuntimeError } from "./runtime/errors.ts";

export type AuthenticatedSession = SessionWithUser & {
  actor: RuntimeActor;
};

export function hashSecret(secret: string) {
  return createHash("sha256").update(secret).digest("hex");
}

export function createOpaqueToken(prefix: string) {
  return `${prefix}_${randomBytes(24).toString("hex")}`;
}

export function createKeyMaterial(prefix: string) {
  const keyPrefix = `${prefix}_${randomBytes(6).toString("hex")}`;
  const secret = `${keyPrefix}.${randomBytes(24).toString("hex")}`;

  return {
    keyPrefix,
    secret,
    secretHash: hashSecret(secret),
  };
}

export function createSessionToken() {
  return createOpaqueToken("xrs_sess");
}

export function parseBearerToken(authorizationHeader?: string | null) {
  if (!authorizationHeader) {
    return null;
  }

  const [scheme, token] = authorizationHeader.trim().split(/\s+/, 2);

  if (scheme?.toLowerCase() !== "bearer" || !token) {
    throw new RuntimeError("forbidden", "Authorization header must use Bearer token.", 403);
  }

  return token;
}

export function slugifyText(value: string) {
  const normalized = value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

  return normalized || "user";
}

export function deriveUserSlug(email: string, displayName?: string) {
  const emailLocalPart = email.split("@")[0] ?? "user";
  const base = slugifyText(displayName ?? emailLocalPart);
  return `${base}-${randomBytes(3).toString("hex")}`;
}

export async function authenticateSessionToken(sessionToken: string) {
  const sessionWithUser = await getSessionByTokenHash(hashSecret(sessionToken));

  if (!sessionWithUser) {
    throw new RuntimeError("forbidden", "Valid session required.", 403);
  }

  await touchSessionLastSeen(sessionWithUser.session.id);

  return {
    ...sessionWithUser,
    actor: {
      type: "session",
      sessionId: sessionWithUser.session.id,
      userId: sessionWithUser.user.id,
      label: `session:${sessionWithUser.session.id}`,
    } satisfies RuntimeActor,
  } satisfies AuthenticatedSession;
}

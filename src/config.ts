import { z } from "zod";

const envSchema = z.object({
  PORT: z.coerce.number().int().positive().default(3000),
  DATABASE_URL: z.string().min(1).optional(),
  POSTGRES_HOST: z.string().default("127.0.0.1"),
  POSTGRES_PORT: z.coerce.number().int().positive().default(15432),
  POSTGRES_DB: z.string().min(1).default("xerium"),
  POSTGRES_USER: z.string().min(1).default("xerium"),
  POSTGRES_PASSWORD: z.string().min(1).optional(),
  SYNC_POLL_MS: z.coerce.number().int().positive().default(250),
});

const env = envSchema.parse({
  PORT: Bun.env.PORT,
  DATABASE_URL: Bun.env.DATABASE_URL,
  POSTGRES_HOST: Bun.env.POSTGRES_HOST,
  POSTGRES_PORT: Bun.env.POSTGRES_PORT,
  POSTGRES_DB: Bun.env.POSTGRES_DB,
  POSTGRES_USER: Bun.env.POSTGRES_USER,
  POSTGRES_PASSWORD: Bun.env.POSTGRES_PASSWORD,
  SYNC_POLL_MS: Bun.env.SYNC_POLL_MS,
});

const databaseUrl =
  env.DATABASE_URL ??
  (() => {
    if (!env.POSTGRES_PASSWORD) {
      throw new Error("Set DATABASE_URL or POSTGRES_PASSWORD before starting XERIUM.");
    }

    return `postgresql://${encodeURIComponent(env.POSTGRES_USER)}:${encodeURIComponent(env.POSTGRES_PASSWORD)}@${env.POSTGRES_HOST}:${env.POSTGRES_PORT}/${env.POSTGRES_DB}`;
  })();

export const config = {
  ...env,
  DATABASE_URL: databaseUrl,
};

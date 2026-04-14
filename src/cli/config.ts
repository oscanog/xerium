import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";

export type SessionProfile = {
  baseUrl: string;
  email?: string;
  sessionToken: string;
  updatedAt: string;
};

export type ProjectLink = {
  baseUrl: string;
  linkedAt: string;
  projectId: string;
};

export type CliPathOptions = {
  cwd?: string;
  homeDir?: string;
};

export type CliPaths = {
  cwd: string;
  homeDir: string;
  projectLinkPath: string;
  sessionProfilePath: string;
};

function defaultHomeDir(cwd: string) {
  return resolve(Bun.env.USERPROFILE ?? Bun.env.HOME ?? cwd);
}

async function ensureParent(filePath: string) {
  await mkdir(dirname(filePath), { recursive: true });
}

async function readJsonFile<T>(filePath: string): Promise<T | null> {
  try {
    const raw = await readFile(filePath, "utf8");
    return JSON.parse(raw) as T;
  } catch (error) {
    if (error && typeof error === "object" && "code" in error && error.code === "ENOENT") {
      return null;
    }

    throw error;
  }
}

async function writeJsonFile(filePath: string, value: unknown) {
  await ensureParent(filePath);
  await writeFile(filePath, `${JSON.stringify(value, null, 2)}\n`, "utf8");
}

export function resolveCliPaths(options: CliPathOptions = {}): CliPaths {
  const cwd = resolve(options.cwd ?? process.cwd());
  const homeDir = resolve(options.homeDir ?? defaultHomeDir(cwd));

  return {
    cwd,
    homeDir,
    projectLinkPath: join(cwd, ".xerium", "project-link.json"),
    sessionProfilePath: join(homeDir, ".xerium", "session-profile.json"),
  };
}

export async function readProjectLink(paths: CliPaths) {
  return readJsonFile<ProjectLink>(paths.projectLinkPath);
}

export async function readSessionProfile(paths: CliPaths) {
  return readJsonFile<SessionProfile>(paths.sessionProfilePath);
}

export async function writeProjectLink(paths: CliPaths, value: ProjectLink) {
  await writeJsonFile(paths.projectLinkPath, value);
}

export async function writeSessionProfile(paths: CliPaths, value: SessionProfile) {
  await writeJsonFile(paths.sessionProfilePath, value);
}
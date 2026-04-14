import { createClient } from "../../sdk/index.ts";
import {
  readSessionProfile,
  resolveCliPaths,
  writeProjectLink,
  type CliPathOptions,
  type CliPaths,
} from "../config.ts";

export type ProjectLinkCommandInput = CliPathOptions & {
  baseUrl?: string;
  projectId: string;
  sessionToken?: string;
};

export type ProjectLinkCommandResult = {
  access: Awaited<ReturnType<ReturnType<typeof createClient>["projects"]["get"]>>["access"];
  paths: CliPaths;
  project: Awaited<ReturnType<ReturnType<typeof createClient>["projects"]["get"]>>["project"];
};

export async function runProjectLinkCommand(
  input: ProjectLinkCommandInput,
): Promise<ProjectLinkCommandResult> {
  const paths = resolveCliPaths(input);
  const storedProfile = await readSessionProfile(paths);
  const baseUrl = input.baseUrl ?? storedProfile?.baseUrl;
  const sessionToken = input.sessionToken ?? storedProfile?.sessionToken ?? null;

  if (!baseUrl) {
    throw new Error("Project link requires --base-url or a saved session profile.");
  }

  if (!sessionToken) {
    throw new Error("Project link requires a saved session token or explicit session token.");
  }

  const client = createClient({ baseUrl, sessionToken });
  const result = await client.projects.get({ projectId: input.projectId });

  await writeProjectLink(paths, {
    baseUrl,
    linkedAt: new Date().toISOString(),
    projectId: result.project.id,
  });

  return {
    access: result.access,
    paths,
    project: result.project,
  };
}
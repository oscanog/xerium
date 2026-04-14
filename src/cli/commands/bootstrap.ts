import type { BootstrapSetupInput, BootstrapSetupOutput } from "../../contracts.ts";
import { createClient } from "../../sdk/index.ts";
import {
  resolveCliPaths,
  writeProjectLink,
  writeSessionProfile,
  type CliPathOptions,
  type CliPaths,
} from "../config.ts";

export type BootstrapCommandInput = BootstrapSetupInput &
  CliPathOptions & {
    baseUrl: string;
  };

export type BootstrapCommandResult = {
  paths: CliPaths;
  result: BootstrapSetupOutput;
};

export async function runBootstrapCommand(
  input: BootstrapCommandInput,
): Promise<BootstrapCommandResult> {
  const { baseUrl, cwd, displayName, email, homeDir, projectName, projectSlug, teamName, teamSlug } = input;
  const client = createClient({ baseUrl });
  const result = await client.auth.bootstrap({
    displayName,
    email,
    projectName,
    projectSlug,
    teamName,
    teamSlug,
  });
  const paths = resolveCliPaths({ cwd, homeDir });
  const timestamp = new Date().toISOString();

  await writeSessionProfile(paths, {
    baseUrl,
    email: result.user.email,
    sessionToken: result.sessionToken,
    updatedAt: timestamp,
  });

  await writeProjectLink(paths, {
    baseUrl,
    linkedAt: timestamp,
    projectId: result.project.id,
  });

  return { paths, result };
}
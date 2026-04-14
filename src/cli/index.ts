import { runBootstrapCommand } from "./commands/bootstrap.ts";
import { runDevCommand } from "./commands/dev.ts";
import { runProjectLinkCommand } from "./commands/project-link.ts";

function usage() {
  return [
    "XERIUM CLI",
    "",
    "Commands:",
    "  bun run cli -- bootstrap --base-url <url> --email <email> --display-name <name> --team-slug <slug> --team-name <name> --project-slug <slug> --project-name <name> [--cwd <path>] [--home-dir <path>]",
    "  bun run cli -- project link --project-id <id> [--base-url <url>] [--cwd <path>] [--home-dir <path>]",
    "  bun run cli -- dev <health|migrate|start> [--base-url <url>]",
  ].join("\n");
}

function parseArgs(argv: string[]) {
  const positionals: string[] = [];
  const flags: Record<string, string> = {};

  for (let index = 0; index < argv.length; index += 1) {
    const value = argv[index]!;

    if (!value.startsWith("--")) {
      positionals.push(value);
      continue;
    }

    const key = value.slice(2);
    const next = argv[index + 1];

    if (!next || next.startsWith("--")) {
      flags[key] = "true";
      continue;
    }

    flags[key] = next;
    index += 1;
  }

  return { flags, positionals };
}

function requireFlag(flags: Record<string, string>, key: string) {
  const value = flags[key];

  if (!value) {
    throw new Error(`Missing required flag --${key}`);
  }

  return value;
}

async function main() {
  const { flags, positionals } = parseArgs(Bun.argv.slice(2));
  const [command, subcommand, nested] = positionals;
  const cliPathOptions = {
    cwd: flags["cwd"],
    homeDir: flags["home-dir"],
  };

  switch (command) {
    case "bootstrap": {
      const result = await runBootstrapCommand({
        baseUrl: requireFlag(flags, "base-url"),
        ...cliPathOptions,
        displayName: requireFlag(flags, "display-name"),
        email: requireFlag(flags, "email"),
        projectName: requireFlag(flags, "project-name"),
        projectSlug: requireFlag(flags, "project-slug"),
        teamName: requireFlag(flags, "team-name"),
        teamSlug: requireFlag(flags, "team-slug"),
      });
      console.log(JSON.stringify({ projectId: result.result.project.id, userId: result.result.user.id }, null, 2));
      return;
    }
    case "project": {
      if (subcommand !== "link") {
        throw new Error("Unsupported project command. Use `project link`.");
      }

      const result = await runProjectLinkCommand({
        baseUrl: flags["base-url"],
        ...cliPathOptions,
        projectId: requireFlag(flags, "project-id"),
      });
      console.log(JSON.stringify({ projectId: result.project.id, status: result.project.status }, null, 2));
      return;
    }
    case "dev": {
      const args = [subcommand, nested].filter((value): value is string => Boolean(value));
      const result = await runDevCommand({
        args,
        baseUrl: flags["base-url"],
      });
      console.log(JSON.stringify(result, null, 2));
      return;
    }
    case undefined:
      console.log(usage());
      return;
    default:
      throw new Error(`Unknown command: ${command}`);
  }
}

await main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  console.error(usage());
  process.exit(1);
});

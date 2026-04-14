export type DevCommandInput = {
  args: string[];
  baseUrl?: string;
  cwd?: string;
};

export type DevCommandResult =
  | { body: unknown; status: number; subcommand: "health" }
  | { exitCode: number; subcommand: "migrate" | "start" };

function repoRoot(cwd?: string) {
  return cwd ?? process.cwd();
}

async function runProcess(command: string[], cwd?: string) {
  const child = Bun.spawn(command, {
    cwd: repoRoot(cwd),
    stderr: "inherit",
    stdin: "inherit",
    stdout: "inherit",
  });

  const exitCode = await child.exited;

  if (exitCode !== 0) {
    throw new Error(`Process failed with exit code ${exitCode}.`);
  }

  return exitCode;
}

export async function runDevCommand(input: DevCommandInput): Promise<DevCommandResult> {
  const [subcommand] = input.args;

  switch (subcommand) {
    case "health": {
      const baseUrl = input.baseUrl ?? "http://127.0.0.1:3000";
      const response = await fetch(`${baseUrl}/health`);
      const body = await response.json();

      if (!response.ok) {
        throw new Error(`Health check failed with status ${response.status}.`);
      }

      return { body, status: response.status, subcommand: "health" };
    }
    case "migrate": {
      return {
        exitCode: await runProcess(["bun", "run", "migrate"], input.cwd),
        subcommand: "migrate",
      };
    }
    case "start": {
      return {
        exitCode: await runProcess(["bun", "run", "start"], input.cwd),
        subcommand: "start",
      };
    }
    default:
      throw new Error("Unsupported dev subcommand. Use health, migrate, or start.");
  }
}
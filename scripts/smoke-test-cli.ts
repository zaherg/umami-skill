import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const [targetPath, expectedVersion, runtime] = process.argv.slice(2);

if (!targetPath || !expectedVersion) {
  process.stderr.write(
    "Usage: bun scripts/smoke-test-cli.ts <cli-path> <expected-version> [node|bun]\n",
  );
  process.exit(2);
}

const isScript =
  targetPath.endsWith(".mjs") || targetPath.endsWith(".js") || targetPath.endsWith(".ts");
const commandPrefix = runtime
  ? [runtime, targetPath]
  : isScript
    ? [process.execPath, targetPath]
    : [targetPath];

const tempDir = mkdtempSync(join(tmpdir(), "umami-smoke-"));

const cleanEnv: Record<string, string> = {};
for (const [k, v] of Object.entries(process.env)) {
  if (
    v !== undefined &&
    k !== "UMAMI_URL" &&
    k !== "UMAMI_KEY" &&
    k !== "UMAMI_TIMEZONE" &&
    k !== "UMAMI_CONFIG_PATH"
  ) {
    cleanEnv[k] = v;
  }
}
cleanEnv.UMAMI_CONFIG_PATH = join(tempDir, "config");

const runCli = async (args: string[]) => {
  const proc = Bun.spawn([...commandPrefix, ...args], {
    env: cleanEnv,
    stdout: "pipe",
    stderr: "pipe",
  });
  const [stdout, stderr, exitCode] = await Promise.all([
    new Response(proc.stdout).text(),
    new Response(proc.stderr).text(),
    proc.exited,
  ]);
  return { exitCode, stdout, stderr };
};

try {
  const versionRun = await runCli(["--version"]);
  const actualVersion = versionRun.stdout.trim();
  const expectedLine = `umami ${expectedVersion}`;
  if (versionRun.exitCode !== 0 || actualVersion !== expectedLine) {
    process.stderr.write(
      `${commandPrefix.join(" ")} --version failed (exit ${versionRun.exitCode}): got '${actualVersion}', expected '${expectedLine}'\n${versionRun.stderr}`,
    );
    process.exit(1);
  }

  const helpRun = await runCli(["--help"]);
  if (
    helpRun.exitCode !== 0 ||
    !helpRun.stdout.includes("UMAMI_URL") ||
    !helpRun.stdout.includes("UMAMI_KEY") ||
    !helpRun.stdout.includes("$HOME/.config/umami")
  ) {
    process.stderr.write(
      `${commandPrefix.join(" ")} --help failed or missing setup docs (exit ${helpRun.exitCode})\n${helpRun.stderr}`,
    );
    process.exit(1);
  }

  const statusRun = await runCli(["config", "status"]);
  if (statusRun.exitCode !== 0) {
    process.stderr.write(
      `${commandPrefix.join(" ")} config status failed (exit ${statusRun.exitCode})\n${statusRun.stderr}`,
    );
    process.exit(1);
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(statusRun.stdout);
  } catch (err) {
    process.stderr.write(
      `${commandPrefix.join(" ")} config status did not emit valid JSON: ${String(err)}\n`,
    );
    process.exit(1);
  }

  if (
    typeof parsed !== "object" ||
    parsed === null ||
    (parsed as { configured?: unknown }).configured !== false
  ) {
    process.stderr.write(
      `unexpected config status payload from ${commandPrefix.join(" ")}: ${statusRun.stdout}\n`,
    );
    process.exit(1);
  }

  process.stdout.write(`${commandPrefix.join(" ")}: ${actualVersion}\n`);
} finally {
  rmSync(tempDir, { recursive: true, force: true });
}

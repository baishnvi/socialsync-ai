/**
 * Local PostgreSQL for development — no Docker, no system install required.
 *
 *   npm run db:local
 *
 * Boots a persistent UTF-8 cluster in `.localdb/` using the PostgreSQL binaries
 * shipped by the `@embedded-postgres/*` package, then makes sure the
 * application database exists. Keep the terminal open; Ctrl+C stops the server
 * and keeps the data.
 *
 * Production still uses Docker: `docker compose up --build`.
 */
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { PrismaClient } from "@prisma/client";

const PORT = Number(process.env.LOCAL_DB_PORT ?? 5432);
const USER = process.env.LOCAL_DB_USER ?? "socialpilot";
const PASSWORD = process.env.LOCAL_DB_PASSWORD ?? "socialpilot";
const DATABASE = process.env.LOCAL_DB_NAME ?? "socialpilot";

const PLATFORM_PACKAGES: Record<string, string> = {
  "win32-x64": "@embedded-postgres/windows-x64",
  "win32-arm64": "@embedded-postgres/windows-arm64",
  "linux-x64": "@embedded-postgres/linux-x64",
  "linux-arm64": "@embedded-postgres/linux-arm64",
  "darwin-x64": "@embedded-postgres/darwin-x64",
  "darwin-arm64": "@embedded-postgres/darwin-arm64",
};

function fail(message: string): never {
  console.error(`\n  [local-db] ${message}\n`);
  process.exit(1);
}

const pkg = PLATFORM_PACKAGES[`${process.platform}-${process.arch}`];
if (!pkg) {
  fail(
    `No bundled PostgreSQL for ${process.platform}/${process.arch}. ` +
      "Use Docker instead: docker compose up --build",
  );
}

function packageDir(name: string): string | null {
  // npm hoists optional platform packages into the project's node_modules.
  const direct = path.join(process.cwd(), "node_modules", ...name.split("/"));
  if (existsSync(path.join(direct, "package.json"))) return direct;

  let current = process.cwd();
  for (let depth = 0; depth < 6; depth += 1) {
    const candidate = path.join(current, "node_modules", ...name.split("/"));
    if (existsSync(path.join(candidate, "package.json"))) return candidate;
    const parent = path.dirname(current);
    if (parent === current) break;
    current = parent;
  }
  return null;
}

const resolved = packageDir(pkg);
if (!resolved) {
  fail(
    `PostgreSQL binaries not found. Run "npm install" (needs ${pkg}). ` +
      "Alternatively use Docker: docker compose up --build",
  );
}
const binDir = path.join(resolved, "native", "bin");

const exe = (name: string) =>
  path.join(binDir, process.platform === "win32" ? `${name}.exe` : name);

const root = path.join(process.cwd(), ".localdb");
const dataDir = path.join(root, "data");
const logFile = path.join(root, "postgres.log");

function run(name: string, args: string[], env?: NodeJS.ProcessEnv) {
  const result = spawnSync(exe(name), args, {
    encoding: "utf8",
    env: { ...process.env, ...env },
  });
  return {
    code: result.status ?? 1,
    out: `${result.stdout ?? ""}${result.stderr ?? ""}`.trim(),
  };
}

function serverRunning(): boolean {
  const status = run("pg_ctl", ["-D", dataDir, "status"]);
  return status.out.includes("server is running");
}

async function ensureDatabase() {
  // The bundled binaries ship only initdb/pg_ctl/postgres, so create the
  // database through Prisma instead of `createdb`.
  const adminUrl =
    `postgresql://${encodeURIComponent(USER)}:${encodeURIComponent(PASSWORD)}` +
    `@127.0.0.1:${PORT}/postgres?schema=public`;
  const admin = new PrismaClient({ datasources: { db: { url: adminUrl } } });
  try {
    await admin.$executeRawUnsafe(`CREATE DATABASE "${DATABASE}"`);
    console.log(`[local-db] created database "${DATABASE}"`);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    if (!/already exists/i.test(message)) throw error;
  } finally {
    await admin.$disconnect();
  }
}

async function main() {
  mkdirSync(root, { recursive: true });

  if (!existsSync(path.join(dataDir, "PG_VERSION"))) {
    console.log("[local-db] creating a UTF-8 cluster in .localdb/ ...");
    const pwFile = path.join(root, ".pw");
    writeFileSync(pwFile, PASSWORD, "utf8");
    const init = run("initdb", [
      "-D",
      dataDir,
      "-U",
      USER,
      `--pwfile=${pwFile}`,
      "--encoding=UTF8",
      "--locale=C",
      "--auth-host=scram-sha-256",
    ]);
    rmSync(pwFile, { force: true });
    if (init.code !== 0) fail(`initdb failed:\n${init.out}`);
  }

  if (!serverRunning()) {
    console.log(`[local-db] starting PostgreSQL on port ${PORT} ...`);
    const start = run("pg_ctl", [
      "-D",
      dataDir,
      "-l",
      logFile,
      "-o",
      `-p ${PORT}`,
      "-w",
      "-t",
      "60",
      "start",
    ]);
    if (start.code !== 0) {
      fail(`Could not start PostgreSQL:\n${start.out}\nSee ${logFile}`);
    }
  }

  await ensureDatabase();

  console.log(
    [
      "",
      "  PostgreSQL is running (local, no Docker).",
      `  URL: postgresql://${USER}:${PASSWORD}@localhost:${PORT}/${DATABASE}`,
      "",
      "  Next steps (new terminal):",
      "    npx prisma migrate deploy",
      "    npm run db:seed",
      "    npm run dev",
      "",
      "  Press Ctrl+C to stop. Data is kept in .localdb/.",
      "",
    ].join("\n"),
  );

  // Keep the process alive so the database stays up while you work.
  setInterval(() => {}, 1 << 30);

  let stopping = false;
  const stop = () => {
    if (stopping) return;
    stopping = true;
    console.log("\n[local-db] stopping PostgreSQL...");
    run("pg_ctl", ["-D", dataDir, "-m", "fast", "-w", "stop"]);
    process.exit(0);
  };

  process.on("SIGINT", stop);
  process.on("SIGTERM", stop);
}

main().catch((error) => {
  fail(error instanceof Error ? error.message : String(error));
});

/**
 * Single-container production starter: runs the Next.js server and the
 * background worker side by side (Render / Railway / Fly.io friendly).
 * For a horizontally scaled deployment, run the worker as its own service.
 */

import { spawn, type ChildProcess } from "node:child_process";
import path from "node:path";

let shuttingDown = false;
let restartingWorker = false;

const cwd = process.cwd();
const env = { ...process.env };

let web: ChildProcess | null = null;
let worker: ChildProcess | null = null;

function shutdown(code = 0) {
  if (shuttingDown) return;
  shuttingDown = true;
  console.log("[start-all] shutting down…");
  for (const child of [web, worker]) {
    if (child && !child.killed) {
      try {
        child.kill("SIGTERM");
      } catch {
        /* noop */
      }
    }
  }
  setTimeout(() => process.exit(code), 1500);
}

function startWeb() {
  const nextBin = path.join(cwd, "node_modules", "next", "dist", "bin", "next");
  web = spawn(
    process.execPath,
    [nextBin, "start", "-p", process.env.PORT ?? "3000", "-H", "0.0.0.0"],
    { stdio: "inherit", env, cwd },
  );
  web.on("exit", (code) => {
    if (!shuttingDown) {
      console.error(`[start-all] web server exited with code ${code}`);
      shutdown(code ?? 1);
    }
  });
}

function startWorker() {
  const tsxCli = path.join(cwd, "node_modules", "tsx", "dist", "cli.mjs");
  worker = spawn(process.execPath, [tsxCli, "worker/index.ts"], {
    stdio: "inherit",
    env,
    cwd,
  });
  worker.on("exit", (code) => {
    if (shuttingDown || restartingWorker) return;
    console.warn(`[start-all] worker exited (${code}) — restarting in 3s`);
    restartingWorker = true;
    setTimeout(() => {
      restartingWorker = false;
      if (!shuttingDown) startWorker();
    }, 3000);
  });
}

process.on("SIGINT", () => shutdown(0));
process.on("SIGTERM", () => shutdown(0));
process.on("uncaughtException", (error) => {
  console.error("[start-all] uncaught exception:", error);
});

console.log("[start-all] launching web + worker");
startWeb();
setTimeout(startWorker, 1500);

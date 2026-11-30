// The demo database: a private PostgreSQL cluster inside the project folder
// (.demo-db/, git-ignored), on port 5433, local connections only, no
// password. It uses the PostgreSQL binaries already installed on this
// machine and never touches Neon or any other database.
//
//   node scripts/demo/demo-db.mjs start    create (first run) and start it
//   node scripts/demo/demo-db.mjs stop     stop it
//   node scripts/demo/demo-db.mjs reset    stop and delete it (all demo data)
//   node scripts/demo/demo-db.mjs url      print its connection string
import { execFileSync, spawnSync } from "node:child_process";
import { existsSync, rmSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

export const DEMO_PORT = 5433;
export const DEMO_DB = "campushire_demo";
export const DEMO_URL = `postgresql://campushire@localhost:${DEMO_PORT}/${DEMO_DB}`;

const root = fileURLToPath(new URL("../..", import.meta.url));
const dataDir = join(root, ".demo-db", "data");
const logFile = join(root, ".demo-db", "postgres.log");

function findBin(name) {
  const exe = process.platform === "win32" ? `${name}.exe` : name;
  const fromPath = spawnSync(process.platform === "win32" ? "where" : "which", [exe], { encoding: "utf8" });
  if (fromPath.status === 0) return fromPath.stdout.split(/\r?\n/)[0].trim();
  const base = "C:\Program Files\PostgreSQL";
  if (existsSync(base)) {
    for (const version of readdirSync(base).sort().reverse()) {
      const candidate = join(base, version, "bin", exe);
      if (existsSync(candidate)) return candidate;
    }
  }
  throw new Error(`Could not find ${exe}. Install PostgreSQL or add its bin folder to PATH.`);
}

const run = (bin, args) => execFileSync(findBin(bin), args, { stdio: "inherit" });
const isRunning = () => spawnSync(findBin("pg_ctl"), ["status", "-D", dataDir], { stdio: "ignore" }).status === 0;

function start() {
  if (!existsSync(join(dataDir, "PG_VERSION"))) {
    console.log("[demo-db] Creating the demo database cluster in .demo-db/ …");
    run("initdb", ["-D", dataDir, "-U", "campushire", "--auth=trust", "-E", "UTF8", "--no-locale"]);
  }
  if (!isRunning()) {
    // stdio ignored: on Windows the server inherits handles, and a piped
    // stdout would keep the caller waiting until the server exits.
    execFileSync(findBin("pg_ctl"), ["start", "-D", dataDir, "-l", logFile, "-w", "-o", `-p ${DEMO_PORT} -c listen_addresses=localhost`], { stdio: "ignore" });
  }
  const exists = spawnSync(
    findBin("psql"),
    ["-h", "localhost", "-p", String(DEMO_PORT), "-U", "campushire", "-d", "postgres", "-tAc", `SELECT 1 FROM pg_database WHERE datname='${DEMO_DB}'`],
    { encoding: "utf8" }
  );
  if (exists.stdout.trim() !== "1") {
    run("createdb", ["-h", "localhost", "-p", String(DEMO_PORT), "-U", "campushire", DEMO_DB]);
  }
  console.log(`[demo-db] Running at ${DEMO_URL}`);
}

function stop() {
  if (isRunning()) run("pg_ctl", ["stop", "-D", dataDir, "-m", "fast"]);
  console.log("[demo-db] Stopped.");
}

const command = process.argv[2];
if (command === "start") start();
else if (command === "stop") stop();
else if (command === "reset") {
  stop();
  rmSync(join(root, ".demo-db"), { recursive: true, force: true });
  console.log("[demo-db] Deleted .demo-db/.");
} else if (command === "url") console.log(DEMO_URL);
else if (command) {
  console.error("Usage: node scripts/demo/demo-db.mjs start|stop|reset|url");
  process.exit(1);
}

// `npm run demo`: the whole site on dummy data, no Clerk, no Neon.
//
//   1. start the local demo database (.demo-db/, port 5433)
//   2. apply the Prisma migrations to it
//   3. load the demo data if it is empty (scripts/demo/seed-demo.ts)
//   4. run `next dev` on http://localhost:3000 with DEMO_MODE on
//
// Nothing is written to .env files; the demo settings live only in this
// process's environment. `npm run demo:reset` deletes the demo database.
import { execSync, spawn } from "node:child_process";
import { DEMO_URL } from "./demo-db.mjs";

const env = {
  ...process.env,
  DATABASE_URL: DEMO_URL,
  DATABASE_URL_UNPOOLED: DEMO_URL,
  DEMO_MODE: "true",
  NEXT_PUBLIC_DEMO_MODE: "true",
  NEXT_PUBLIC_APP_URL: "http://localhost:3000",
};

const step = (label, command) => {
  console.log(`\n[demo] ${label}`);
  execSync(command, { stdio: "inherit", env });
};

step("Starting the demo database…", "node scripts/demo/demo-db.mjs start");
step("Applying migrations…", "npx prisma migrate deploy");
step("Loading demo data…", "npx tsx scripts/demo/seed-demo.ts");

console.log("\n[demo] Starting CampusHire in demo mode at http://localhost:3000\n");
const child = spawn("npx next dev -p 3000", { stdio: "inherit", shell: true, env });
child.on("exit", (code) => process.exit(code ?? 0));
for (const signal of ["SIGINT", "SIGTERM"]) process.on(signal, () => child.kill(signal));

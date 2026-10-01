// Local development against the isolated Neon test branch instead of the
// database in .env (production), for this process only. No env file is
// edited and no connection string is written anywhere: the URL is read from
// the git-ignored .env.integration.local (INTEGRATION_DATABASE_URL) and passed
// to `next dev` in its environment. Next.js never overrides a variable that is
// already set, so .env's DATABASE_URL is ignored for this run.
//
// Usage: node scripts/dev-test-db.mjs   (or the "dev (test DB)" preview entry)
import { readFileSync } from "node:fs";
import { spawn } from "node:child_process";

const file = readFileSync(new URL("../.env.integration.local", import.meta.url), "utf8");
const match = file.match(/^INTEGRATION_DATABASE_URL\s*=\s*"?([^"\r\n]+)"?/m);
if (!match) {
  console.error("INTEGRATION_DATABASE_URL is missing from .env.integration.local");
  process.exit(1);
}

const url = match[1];
console.log(`[dev-test-db] Using the test database at ${new URL(url).host}`);

const child = spawn("npx next dev -p 3000", {
  stdio: "inherit",
  shell: true,
  env: { ...process.env, DATABASE_URL: url, DATABASE_URL_UNPOOLED: url.replace("-pooler", "") },
});
child.on("exit", (code) => process.exit(code ?? 0));
for (const signal of ["SIGINT", "SIGTERM"]) process.on(signal, () => child.kill(signal));

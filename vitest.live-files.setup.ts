import { existsSync, readFileSync } from "node:fs";
import { parse } from "dotenv";

/** Only the dedicated live suite reads the private token from local config. */
const local = existsSync(".env.local") ? parse(readFileSync(".env.local")) : {};
process.env.BLOB_PRIVATE_READ_WRITE_TOKEN ??= local.BLOB_PRIVATE_READ_WRITE_TOKEN;
if (!process.env.BLOB_PRIVATE_READ_WRITE_TOKEN) {
  throw new Error("BLOB_PRIVATE_READ_WRITE_TOKEN is required for the live private-file suite");
}

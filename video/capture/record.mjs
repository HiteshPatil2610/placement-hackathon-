// Record one shot of a scene:
//
//   node record.mjs <SCENE> [shot] [--headed] [--stills 6]
//   node record.mjs S06 --list          # list the scene's shots
//
// A scene script (scenes/<SCENE>.mjs) exports SHOTS: { <shot>: { role, start, run } }.
// The shot's setup (demo-tour sign-in as `role`, open `start`) is not recorded;
// `run(rec)` is. Frames go to
//   <assets>/footage/<SCENE>/<shot>_takeNN/frame_000001.png …   (30 fps)
// with evenly spaced review stills in …/review/ so the take can be checked
// before import (PRODUCTION.md §4: no spinners, error toasts, dev overlays,
// half-loaded pages or personal data).
//
// The demo app must already be running (npm run demo, http://localhost:3000).
import path from "node:path";
import { promises as fs } from "node:fs";
import { pathToFileURL, fileURLToPath } from "node:url";
import { Recorder, nextTakeDir } from "./lib/recorder.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const [sceneId, shotArg] = args.filter((a, i) => !a.startsWith("--") && args[i - 1] !== "--stills");
if (!sceneId) {
  console.error("usage: node record.mjs <SCENE> [shot] [--headed] [--stills N] [--list]");
  process.exit(2);
}
const { SHOTS } = await import(pathToFileURL(path.join(here, "scenes", `${sceneId}.mjs`)).href);
const names = Object.keys(SHOTS);
if (args.includes("--list")) {
  for (const n of names) console.log(`${n.padEnd(22)} ${SHOTS[n].role.padEnd(8)} ${SHOTS[n].start}  ${SHOTS[n].note ?? ""}`);
  process.exit(0);
}
const shotName = shotArg ?? (names.length === 1 ? names[0] : null);
if (!shotName || !SHOTS[shotName]) {
  console.error(`pick a shot of ${sceneId}: ${names.join(", ")}`);
  process.exit(2);
}
const shot = SHOTS[shotName];
const stillsArg = args.indexOf("--stills");
const stills = stillsArg >= 0 ? Number(args[stillsArg + 1]) : 6;

const takeDir = await nextTakeDir(sceneId, shotName);
const rec = await Recorder.launch({ headless: !args.includes("--headed"), ...(shot.viewport ? { viewport: shot.viewport, dpr: shot.dpr ?? 1 } : {}) });
try {
  console.log(`[${sceneId}/${shotName}] setup: sign in as ${shot.role}, open ${shot.start}`);
  // role "public": a signed-out visitor (e.g. the landing page), no demo-tour sign-in.
  if (shot.role !== "public") await rec.signInAs(shot.role);
  await rec.goto(shot.start, { settleMs: 2000 });
  if (shot.prepare) await shot.prepare(rec);
  console.log(`[${sceneId}/${shotName}] recording to ${takeDir}`);
  await rec.start(takeDir);
  await shot.run(rec);
  const info = await rec.stop();
  const reviewDir = path.join(takeDir, "review");
  await fs.mkdir(reviewDir, { recursive: true });
  const picks = [];
  for (let i = 0; i < stills; i++) {
    const k = Math.min(info.outputFrames, 1 + Math.round(((info.outputFrames - 1) * (i + 0.5)) / stills));
    const name = `frame_${String(k).padStart(6, "0")}.png`;
    await fs.copyFile(path.join(takeDir, name), path.join(reviewDir, `t${(k / 30).toFixed(2)}s_${name}`));
    picks.push(name);
  }
  console.log(JSON.stringify({ scene: sceneId, shot: shotName, ...info, review: reviewDir, stills: picks }, null, 1));
  if (info.problems.length) console.warn(`[${sceneId}/${shotName}] ${info.problems.length} problem(s) during the take; check the stills.`);
} finally {
  await rec.close();
}

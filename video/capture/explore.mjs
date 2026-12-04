// Quick look at pages before writing shots: screenshot + visible text per page.
//   node explore.mjs <outDir> <role> <path> [<path> …]
import { Recorder } from "./lib/recorder.mjs";
import { writeFileSync } from "node:fs";
const [out, role, ...paths] = process.argv.slice(2);
const rec = await Recorder.launch();
try {
  await rec.signInAs(role, { settleMs: 6000 });
  for (const p of paths) {
    await rec.goto(p, { settleMs: 2500 });
    const name = `${role}${p.replace(/[\/]/g, "_")}`;
    await rec.page.screenshot({ path: `${out}/${name}.png` });
    const text = await rec.page.evaluate(() => document.querySelector("main")?.innerText ?? document.body.innerText);
    writeFileSync(`${out}/${name}.txt`, text.slice(0, 2500));
    console.log("ok", name);
  }
} finally { await rec.close(); }

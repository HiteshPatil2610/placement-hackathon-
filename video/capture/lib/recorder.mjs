// Recorder for the CampusHire demo video (video/PRODUCTION.md §4).
//
// Drives Microsoft Edge through Playwright (channel "msedge": Microsoft-signed,
// so Windows Smart App Control allows it; Playwright's own Chromium and
// ffmpeg are blocked). Frames come from the Chrome DevTools Protocol
// screencast as PNGs, are written as they arrive, and on stop are resampled
// by their timestamps to a constant 30 fps sequence frame_000001.png… (gaps
// filled by repeating the previous frame, as hard links, so they cost no disk).
//
//   const rec = await Recorder.launch();
//   await rec.signInAs("student");                 // demo tour, then waits ~10 s
//   await rec.start("E:/…/footage/S06/skill-graph_take01");  // begin capture
//   await rec.click(rec.page.getByRole("link", { name: "Skill Graph" }));
//   await rec.hold(1500);
//   const info = await rec.stop();                 // writes the 30 fps sequence
//   await rec.close();
import { chromium } from "playwright";
import { promises as fs, existsSync, linkSync, copyFileSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
export const BASE_URL = process.env.CAPTURE_BASE_URL || "http://localhost:3000";
export const FPS = 30;
export const ASSETS = process.env.CAMPUSVID_ASSETS || "E:\\Adobe creation save\\campusvid-assets";
const OVERLAYS = readFileSync(path.join(here, "overlays.js"), "utf8");

const ROLE_BUTTON = { student: "Explore as student", dept: "Explore as dept admin", tpo: "Explore as TPO" };

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const pad = (n) => String(n).padStart(6, "0");

/** Next free footage/<scene>/<shot>_takeNN folder. */
export async function nextTakeDir(scene, shot) {
  const dir = path.join(ASSETS, "footage", scene);
  await fs.mkdir(dir, { recursive: true });
  const re = new RegExp(`^${shot}_take(\\d+)$`);
  const taken = (await fs.readdir(dir)).map((n) => n.match(re)).filter(Boolean).map((m) => Number(m[1]));
  const next = (taken.length ? Math.max(...taken) : 0) + 1;
  return path.join(dir, `${shot}_take${String(next).padStart(2, "0")}`);
}

export class Recorder {
  static async launch({ headless = true, viewport = { width: 1920, height: 1080 }, dpr = 1 } = {}) {
    const browser = await chromium.launch({ channel: "msedge", headless });
    const context = await browser.newContext({
      viewport,
      deviceScaleFactor: dpr,
      colorScheme: "light",
      reducedMotion: "no-preference",
      locale: "en-IN",
    });
    await context.addInitScript({ content: OVERLAYS });
    const page = await context.newPage();
    const rec = new Recorder(browser, context, page);
    rec.cdp = await context.newCDPSession(page);
    return rec;
  }

  constructor(browser, context, page) {
    this.browser = browser;
    this.context = context;
    this.page = page;
    this.frames = [];      // { ts, file }
    this.pending = [];
    this.recording = false;
    this.problems = [];    // console errors / failed requests while recording
    page.on("console", (m) => { if (this.recording && m.type() === "error") this.problems.push(`console: ${m.text()}`); });
    page.on("pageerror", (e) => { if (this.recording) this.problems.push(`pageerror: ${e.message}`); });
    page.on("response", (r) => { if (this.recording && r.status() >= 500) this.problems.push(`HTTP ${r.status()} ${r.url()}`); });
  }

  // ---------- navigation ----------

  /** Sign in through the demo tour ("Explore as …") and wait for the app to settle. */
  async signInAs(role, { settleMs = 10000 } = {}) {
    const label = ROLE_BUTTON[role];
    if (!label) throw new Error(`unknown role ${role}; use ${Object.keys(ROLE_BUTTON).join(", ")}`);
    await this.page.goto(`${BASE_URL}/demo-tour`, { waitUntil: "networkidle", timeout: 120000 });
    await this.page.getByRole("button", { name: label }).click();
    await this.page.waitForURL((u) => !u.pathname.startsWith("/demo-tour"), { timeout: 120000 });
    await this.settle(settleMs);
  }

  /** Go to an app path (e.g. "/student-dashboard/skill-graph") and wait until it is quiet. */
  async goto(p, { settleMs = 1500 } = {}) {
    await this.page.goto(p.startsWith("http") ? p : BASE_URL + p, { waitUntil: "networkidle", timeout: 120000 });
    await this.settle(settleMs);
  }

  /** Wait for network idle, fonts and no visible spinners, then a little longer. */
  async settle(ms = 1000) {
    await this.page.waitForLoadState("networkidle", { timeout: 60000 }).catch(() => {});
    await this.page.evaluate(() => document.fonts.ready).catch(() => {});
    await this.page
      .waitForFunction(() => !document.querySelector('[aria-busy="true"], .animate-spin, [role="progressbar"]'), null, { timeout: 15000 })
      .catch(() => {});
    await sleep(ms);
  }

  // ---------- capture ----------

  async start(outDir) {
    this.outDir = outDir;
    this.rawDir = path.join(outDir, "_raw");
    await fs.mkdir(this.rawDir, { recursive: true });
    this.frames = [];
    this.pending = [];
    this.problems = [];
    let n = 0;
    this.onFrame = ({ data, metadata, sessionId }) => {
      this.cdp.send("Page.screencastFrameAck", { sessionId }).catch(() => {});
      const file = path.join(this.rawDir, `raw_${pad(++n)}.png`);
      this.frames.push({ ts: metadata.timestamp, file });
      this.pending.push(fs.writeFile(file, Buffer.from(data, "base64")));
    };
    this.cdp.on("Page.screencastFrame", this.onFrame);
    this.recording = true;
    this.t0 = Date.now() / 1000;
    await this.cdp.send("Page.startScreencast", { format: "png", maxWidth: 1920, maxHeight: 1080, everyNthFrame: 1 });
  }

  /** Stop and write the constant-30-fps sequence. Returns timing info. */
  async stop() {
    const t1 = Date.now() / 1000;
    await this.cdp.send("Page.stopScreencast");
    this.cdp.off("Page.screencastFrame", this.onFrame);
    this.recording = false;
    await Promise.all(this.pending);
    if (!this.frames.length) throw new Error("no frames captured");
    const frames = [...this.frames].sort((a, b) => a.ts - b.ts);
    const total = Math.round((t1 - this.t0) * FPS);
    let j = 0;
    for (let k = 0; k < total; k++) {
      const t = this.t0 + k / FPS;
      while (j + 1 < frames.length && frames[j + 1].ts <= t) j++;
      const dest = path.join(this.outDir, `frame_${pad(k + 1)}.png`);
      if (existsSync(dest)) await fs.unlink(dest);
      try { linkSync(frames[j].file, dest); } catch { copyFileSync(frames[j].file, dest); }
    }
    const span = frames[frames.length - 1].ts - frames[0].ts;
    const info = {
      outDir: this.outDir,
      seconds: +(t1 - this.t0).toFixed(3),
      outputFrames: total,
      sourceFrames: frames.length,
      sourceFps: span > 0 ? +((frames.length - 1) / span).toFixed(1) : null,
      problems: this.problems,
    };
    await fs.writeFile(path.join(this.outDir, "take.json"), JSON.stringify(info, null, 1));
    return info;
  }

  // ---------- acting (pacing from PRODUCTION.md §4) ----------

  async hold(ms = 1500) { await sleep(ms); }

  /** Centre of a locator in viewport pixels (scrolls it into view smoothly first). */
  async centerOf(locator) {
    await locator.first().waitFor({ state: "visible", timeout: 30000 });
    const box = await locator.first().boundingBox();
    if (!box || box.y < 0 || box.y + box.height > 1080) {
      await this.scrollTo(locator);
      return this.centerOf(locator);
    }
    return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  }

  /** Glide the cursor dot (and the real mouse, for hover states) to a locator or {x, y}. */
  async cursorTo(target, ms = 500) {
    const { x, y } = target.x !== undefined ? target : await this.centerOf(target);
    await this.page.evaluate(([x, y, ms]) => window.__cap?.moveTo(x, y, ms), [x, y, ms]);
    await this.page.mouse.move(x, y);
    return { x, y };
  }

  /** Move, pause 300 ms, ripple and click. */
  async click(target, { moveMs = 500, settleMs = 800 } = {}) {
    const { x, y } = await this.cursorTo(target, moveMs);
    await sleep(300);
    await this.page.evaluate(([x, y]) => window.__cap?.ripple(x, y), [x, y]);
    await this.page.mouse.click(x, y);
    await this.settle(settleMs);
  }

  /** Click a field and type at a readable pace. */
  async type(target, text, { delay = 45 } = {}) {
    await this.click(target, { settleMs: 200 });
    await this.page.keyboard.type(text, { delay });
  }

  /** Smoothly scroll an element to the middle of the screen. */
  async scrollTo(locator, { waitMs = 900 } = {}) {
    await locator.first().evaluate((el) => el.scrollIntoView({ behavior: "smooth", block: "center" }));
    await sleep(waitMs);
  }

  /** Smoothly scroll the page's main scroll container by dy pixels. */
  async scrollBy(dy, { waitMs = 900 } = {}) {
    await this.page.evaluate((dy) => window.__cap.scrollBy(dy), dy);
    await sleep(waitMs);
  }

  async close() { await this.browser.close(); }
}

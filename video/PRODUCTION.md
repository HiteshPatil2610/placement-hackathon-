# CampusHire video — production rules

Every video session reads this file first, then `video/campushire-video-script.md` (the approved script). This file is the contract between sessions: paths, names, timing, look and rules. A session that changes a convention updates this file in the same session.

---

## 0. Decisions (edit before running prompt 1)

| Decision | Value |
|---|---|
| Audio cuts | X1, X2, X3, X4, X5 (script §2). X5 (60% SQL line) **cut** (decided 2026-12-02, prompt 1) |
| Pause tightening | Breaths count as pauses: any stretch below −26 dB longer than 0.45 s becomes 0.3 s (decided 2026-12-02). Video length **3:59.23** (7177 frames; was 4:02.23 with the S16 end card, removed 2026-12-03, prompt 15) (the 3:58 estimate came from Whisper gaps that were really breaths and word tails) |
| Flagged claims (56% employable, seven AI agents, thousands of openings, four tabs) | **keep as recorded** |
| "Preview · sample data" banner on Labs screens | **visible** |
| End card text | **No longer needed:** the S16 end card was removed (prompt 15); the video ends on S15's last frame (the landing page) with a 10-frame picture fade |
| Music | **none** (narration only) |

---

## 1. Paths

| What | Where |
|---|---|
| Premiere project | `E:\Adobe creation save\Pr\campusvid.prproj` (never touch `hus hus hus.prproj`) |
| Narration | `C:\Users\Hitesh\Downloads\aud-01.mpeg` … `aud-04.mpeg` (MP3 data, already in the project's root bin) |
| Transcript with word timings | `video/data/transcript.json` (Whisper base.en, made locally) |
| Cut plan | `video/tools/cut-plan.py` → `video/data/timeline.json` (written by prompt 1) |
| Media workspace (large files, not in git) | `E:\Adobe creation save\campusvid-assets\` |
| ├ footage | `footage\Sxx\<shot>_takeNN\frame_000001.png` (30 fps PNG sequences; review stills in review\, timing in take.json) |
| ├ graphics | `graphics\` (PNG stills), `renders\GFX_*\` (After Effects TIFF sequences with alpha, `GFX_<name>_00000.tif`…) |
| ├ After Effects project | `ae\campusvid-graphics.aep` |
| └ exports | `exports\` |
| Capture scripts (small, in git) | `video/capture/` |
| Edit specs (one per scene sequence, in git) | `video/edits/<sequence>.json` |
| Timeline-file generator | `video/tools/build-xml.py` (spec → Final Cut Pro XML) |
| Generated timeline files | `video/xml/<sequence>.xml` (regenerated from the spec; never hand-edited) |
| Progress log | `video/progress.md` (each session appends what it did, what is left, any problem) |

---

## 2. Premiere structure

- **Sequence settings, every sequence:** 1920×1080, 30 fps (not 29.97), square pixels, progressive, 48 kHz stereo. Create with preset `C:\Program Files\Adobe\Adobe Premiere Pro 2027\Settings\SequencePresets\Legacy\ARRI\1080p\ARRI 1080p 30fps.sqpreset` (the default preset is UHD 25 fps).
- **Image sequences import at 29.97 fps.** After `import_image_sequence`, always `set_footage_interpretation` frame_rate 30, pixel_aspect_ratio 1.
- **Bins:** `01 Audio` (narration; `01 Audio/VO pieces` holds the 40 subclips `VO_Sxx_NN` that VO_MASTER is built from — reuse them for scene A1), `02 Footage/Sxx`, `03 Graphics`, `04 Scenes`, `05 Master`.
- **Sequences:**
  - `VO_MASTER` (bin `05 Master`): the cut narration only, built in prompt 1. It is the timing source of truth.
  - `Sxx_<name>` (bin `04 Scenes`): one per scene or scene group, exactly the length of its narration in `timeline.json`. Narration goes on A1 (copied from `VO_MASTER`'s range), footage on V1, punch-ins/zooms as keyframes on V1, captions and graphics on V2–V3.
  - `CAMPUSHIRE_FINAL` (bin `05 Master`): built in the last prompt from the scene sequences.
- **Tracks:** V1 footage, V2 captions / lower thirds, V3 full-screen graphics. A1 narration.
- **Safety:** before changing a sequence that already exists, `create_sequence_checkpoint`. Save the project at the end of every prompt. Never delete another scene's items.
- **How edits are made — option 2, chosen by the owner on 2026-12-02, from prompt 4 on:** every scene sequence and `CAMPUSHIRE_FINAL` is built from a timeline file, not clip by clip.
  1. Write the edit as a spec, `video/edits/<sequence>.json`: sequence name and length; per track, each clip with its media file, source in/out, timeline in/out, Motion scale/position keyframes, opacity, and audio level; markers.
  2. `python video/tools/build-xml.py <sequence>` writes `video/xml/<sequence>.xml` (Final Cut Pro 7 XML, the format Premiere imports and exports).
  3. Check it with `inspect_fcpxml_interchange`, then import it into the open `campusvid` with `import_fcp_xml` mode `into_open_project`. Move the new sequence into `04 Scenes` (or `05 Master`) and remove any duplicate media items the import created, keeping items still used.
  4. Verify the imported sequence against the spec (`get_full_sequence_info`: clips, in/out, keyframes) and with review frames.
  5. To change an edit: change the spec, regenerate, checkpoint and delete the old sequence, import again. Never fix an edit by hand-editing the timeline through the connector; the spec stays the single source of truth.
  **Recipe facts (prompt 4):** Premiere's XML import reads a PNG/TIFF sequence as one still, so every medium in a spec must be a movie: import the takes into After Effects as image sequences (30 fps), wrap each in a `CONV_Sxx_<shot>` comp and render "High Quality" `.mov` to `footage\Sxx\Sxx_<shot>_takeNN.mov`; captions render "High Quality with Alpha" `.mov` to `renders\CAP_Sxx\`. In the spec, all times are frames; keyframe frames are clip-relative (the builder adds the clip's in-point, because Premiere reads FCP7 `<when>` as source frames); Motion centre is in sequence pixels. The import creates one new media item per file: move them into `02 Footage/Sxx` / `03 Graphics`; the extra `aud-0N.mpeg` item goes to `01 Audio` (it cannot be removed while the scene uses it). **(Prompt 3b)** Media smaller than the sequence declare `"width"`/`"height"` in the spec (e.g. S05's 960×540 insets); Premiere reads an FCP7 centre as an offset in fractions of the *clip's* frame size, and `build-xml.py` divides by the media size (full-frame media are unchanged). Overlapping clips need separate tracks: S05's three insets sit on V1–V3 and `GFX_S05_Cards` on V4. GFX comps render as `.mov` to `renders\GFX_<name>.mov` ("High Quality", or "High Quality with Alpha" for `GFX_S03_TooLate` and `GFX_S05_Cards`). Marker colours are not carried by the XML (all import as colour 0).
  The connector is still used for importing media, footage interpretation, organising bins, inspection, review frames, loudness measurement, saving and export. `S00_S04_problem` and `S05_innovations` were built directly (prompts 2–3); prompt 3b (catch-up, run after prompts 4–9) turns them into specs and timeline files.
- **Known limits on this Premiere 2027:** no Crop effect through scripting (pre-crop footage in Python, as prompt 3 did); `export_sequence_review_frames` fails, so export review frames one at a time with `export_frame`.
- **Bridge:** Premiere answers through the CEP bridge (UXP not connected). Premiere is version 2027; the MCP server lists 2020–2026, so the first prompt proves every tool family used here before relying on it.

---

## 3. Timing

- Narration cuts are made on word boundaries from `transcript.json`, then moved into measured silence with `video/data/envelope.json` (10 ms loudness, from `video/tools/envelope.py`): Whisper's word edges are off by up to 0.2 s. Pauses (silence or breath, below −26 dB) over 0.45 s inside a kept range shrink to 0.3 s; 0.3 s between kept ranges; 0.4 s between scenes. Every piece keeps real room tone on both sides, so pieces abut with no digital silence. A 2 s open before S1 (logo + intro sting); the video ends on S15's last frame (the S16 end card was removed in prompt 15).
- `VO_MASTER` has a marker at every scene's `in` named with the scene id (S00…S16; `CAMPUSHIRE_FINAL` keeps S00…S15, as S16 is gone). A scene's `in`/`out` in `timeline.json` tile the timeline with no holes; `speech_in`/`speech_out` give the first and last word.
- `timeline.json` lists, per scene: id, name, the source ranges kept (clip, start, end), the scene's in and out on the final timeline (seconds and Premiere ticks), and the VO text.
- A scene's footage must cover its whole duration plus 0.5 s handles at both ends.
- Whisper misheard some words; the script's wording is right. Audio is never re-recorded or pitch/speed-changed.

---

## 4. Recording the app

- **App:** run `npm run demo` in the repo (local Postgres demo data, no Clerk/Neon). Open `http://localhost:3000/demo-tour` and use "Explore as student / dept admin / TPO". Wait about 10 s after the click.
- **Fresh data:** scenes that change data (S14: posting a drive, promoting, placing) run after `npm run demo:reset` then `npm run demo`, so takes are repeatable.
- **Browser:** Microsoft Edge driven by Playwright (`channel: "msedge"`). Windows Smart App Control blocks unsigned programs and DLLs, so do **not** use Playwright's downloaded Chromium or ffmpeg; Edge is Microsoft-signed and allowed. Installing the `playwright` npm package (JavaScript only) is fine.
- **Frame:** viewport 1920×1080, device scale factor 1, light theme, sidebar open (`localStorage['campushire.sidebar.collapsed'] = '0'`).
- **Capture:** Chrome DevTools Protocol `Page.startScreencast` (PNG), frames resampled by their timestamps to a constant 30 fps (duplicate frames to fill gaps), written as `frame_000001.png…`. Import with Premiere's `import_image_sequence`.
- **Overlays injected at capture time only (never changed in the app's code):** hide the Next.js dev indicator; a visible cursor dot that moves smoothly between targets; a soft click ripple; smooth scrolling.
- **Pacing:** move the cursor over 400–600 ms, pause 300 ms before a click, hold every important state at least 1.5 s. Record longer than needed; trim in Premiere.
- **Review every take** by exporting 4–6 still frames and looking at them before importing: no spinners, error toasts, dev overlays, half-loaded pages, or personal data.
- **Never** type real credentials; demo sign-in only.
- **Tool:** `video/capture/` (built in prompt 1). `cd video/capture; node record.mjs <SCENE> --list` lists a scene's shots; `node record.mjs <SCENE> <shot>` signs in through the demo tour as the shot's role, opens its start page (not recorded), records `run(rec)` headless at 1920×1080 and writes 6 review stills. Helpers on `rec`: `click`, `cursorTo`, `type`, `scrollTo`, `scrollBy` (scrolls the app's inner container), `hold`, `goto`, `settle`. Scene scripts `scenes/Sxx.mjs` are drafts (routes and roles set); each scene's session writes the real interactions.

---

## 5. Look

- **Font:** Schibsted Grotesk (the app's font, from Google Fonts). Installed for this Windows user on 2026-12-02 (variable TTFs from github.com/google/fonts; AE sees Regular…Black, e.g. `SchibstedGrotesk-SemiBold`). After a reboot AE may not see this per-user font: re-register it with `AddFontResource` (see progress.md, prompt 3) and check `font.list_missing` is empty before any render.
- **Colours:** navy `#002147`, deep navy background `#001736`, gold accent `#C39A67`, light text `#F3F6FB`, light accent `#EEF1F7`, success teal `#0F6E56`, alert red `#C0392B`.
- **Captions (V2):** bottom-left pill, 40 px from the left and 64 px from the bottom, navy at 92% opacity, white 34 px semi-bold text, 14 px radius, 200 ms fade and 12 px slide in, 150 ms out. One to five words. Built once as an After Effects template (`GFX_Caption`) and reused: duplicate the comp (name it `CAP_Sxx_<words>`), set the comp's duration to how long the caption shows, edit the `Caption Text` layer. The pill resizes to the text and the fade/slide follow the comp's length by expression. A faint light border (1.5 px, white 16%) keeps the pill visible on navy. Use it as a layer in a GFX comp, or render it alone for V2.
- **Punch-ins:** scale 100 → 118–135% on the area the narration names, 400 ms ease in/out; at most one per 3 s.
- **Cuts:** hard cuts on narration beats; a 6-frame dip or push only between parts (1→2, 2→3, 3→4, 4→5, 5→6).
- **Graphics in After Effects:** project `ae\campusvid-graphics.aep`, comps named `GFX_<name>`, 1920×1080, 30 fps. Render with output template **TIFF Sequence with Alpha** to `renders\GFX_<name>\GFX_<name>_[#####].tif` (this AE build won't let a script pick PNG: the output module's Format is read-only and there is no PNG template). Comps with transparent areas use a **black** comp background (AE premultiplies against it). Import with `import_image_sequence`, then `set_footage_interpretation` 30 fps, and rename the item to `GFX_<name>`. Premiere reads the alpha as straight, so semi-transparent edges get a faint dark 1 px fringe that only shows on pure white; acceptable.

---

## 6. Honesty rules

- Show the app as it is. Labs screens keep their "Preview · sample data" banner unless §0 says otherwise.
- No made-up numbers on screen beyond what the narration says and the app shows.
- The "56% employable" stat card names its source exactly as the narration does.

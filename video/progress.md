# CampusHire video — progress log

Each session appends what it did, what is left, and any problem (PRODUCTION.md §1).

---

## Prompt 1 — Setup, narration and pilot (2026-12-02) · done

### What works

| Step | Result |
|---|---|
| Premiere connection | CEP bridge connected (UXP not connected). Open project confirmed as `E:\Adobe creation save\Pr\campusvid.prproj` before any change. |
| Media workspace | `E:\Adobe creation save\campusvid-assets\` with `footage\` (incl. `PILOT\`), `graphics\`, `renders\`, `ae\`, `exports\`. |
| Bins | `01 Audio` (aud-01…04 moved in; `VO pieces` sub-bin), `02 Footage/PILOT`, `03 Graphics`, `04 Scenes`, `05 Master`. Scene sub-bins `02 Footage/Sxx` are made by each scene's session. |
| Cut plan | `video/tools/cut-plan.py` writes `video/data/timeline.json` (scenes with id, name, VO, kept source ranges, every piece's source in/out and timeline in/out in seconds, frames and ticks). New `video/tools/envelope.py` makes `video/data/envelope.json`, which the cut plan uses to put cuts in measured silence. |
| VO_MASTER | Bin `05 Master`. 1920×1080, 30 fps, progressive, 48 kHz stereo. 40 subclips (`VO_S01_01`…`VO_S15_03`, bin `01 Audio/VO pieces`) on A1, read back clip by clip against timeline.json (all match). 17 markers S00…S16 at each scene's in, at exact frame ticks. Length 3:59.23 (the 3 s end card is added later). Checkpoint `[checkpoint] VO_MASTER - prompt1-final - 20261202-093752Z`. |
| Cut check | Exported `exports\VO_MASTER_review.wav` (239.233 s, matches). Every cut has ≥ 120 ms of room tone before the first loud frame and ≥ 150 ms after the last, so no cut is inside a word. A fresh local Whisper transcript of the export has every sentence complete and X1–X5 gone. No fixes were needed. (Checked by level and transcription, not by listening.) |
| Capture tool | `video/capture/`: `lib/recorder.mjs` (Edge via Playwright, CDP screencast PNG → 30 fps by timestamp, hard-linked duplicates), `lib/overlays.js` (hides the Next dev indicator, gold cursor dot, click ripple, smooth scroll, sidebar open), `record.mjs` CLI, `scenes/PILOT.mjs`, plus draft shot lists `scenes/S03.mjs`, `S05.mjs`…`S15.mjs`. Only the `playwright` npm package was installed (no browser download). |
| Pilot | `footage\PILOT\dashboard_take01`: 10.8 s, 325 frames, ~30 real frames/s, no console or HTTP errors. Imported with `import_image_sequence` into `02 Footage/PILOT`, on a test sequence over the first 10 s of VO, with a Motion Scale punch-in (100 → 125 % over 0.4 s). Three review frames (`exports\pilot_review_0*.png`, at 1.0 s, 3.2 s and 7.0 s) render correctly, including mid-punch-in. Test sequence deleted. |
| Tool families on Premiere 2027 | **All work:** image-sequence import, footage interpretation, subclips, overwrite edits, markers, keyframes (stored and rendered), frame export, sequence export (WAV), checkpoint, save. |

### Decisions made this session (user, 2026-12-02)

- **Length:** the 3:58 target wasn't reachable. Measured on the audio, real pauses inside the kept narration are short. The script's estimate used Whisper's word gaps, which were really breaths and word tails, and cutting on them would clip words. Chosen fix: **trim long breaths** (any stretch below −26 dB longer than 0.45 s becomes 0.3 s) **and cut X5**. Result **4:02.23**. PRODUCTION.md §0/§3 and the script header are updated.

### Timings per scene (final timeline, from timeline.json)

| Scene | Name | In | Out | Seconds | Frames | Pieces |
|---|---|---|---|---|---|---|
| S00 | Cold open | 0:00.00 | 0:02.00 | 2.00 | 0–60 | 0 |
| S01 | Hook: three problems | 0:02.00 | 0:05.97 | 3.97 | 60–179 | 1 |
| S02 | Unverified skills | 0:05.97 | 0:21.30 | 15.33 | 179–639 | 2 |
| S03 | Reactive training | 0:21.30 | 0:29.83 | 8.53 | 639–895 | 3 |
| S04 | Manual chaos | 0:29.83 | 0:37.03 | 7.20 | 895–1111 | 2 |
| S05 | Three innovations | 0:37.03 | 1:05.13 | 28.10 | 1111–1954 | 7 |
| S06 | Student: skill profile | 1:05.13 | 1:29.50 | 24.37 | 1954–2685 | 3 |
| S07 | Student: target roles | 1:29.50 | 1:42.90 | 13.40 | 2685–3087 | 3 |
| S08 | Student: learning path | 1:42.90 | 1:59.87 | 16.97 | 3087–3596 | 2 |
| S09 | Student: mock drive | 1:59.87 | 2:19.47 | 19.60 | 3596–4184 | 2 |
| S10 | Admin: skills tab | 2:19.47 | 2:37.20 | 17.73 | 4184–4716 | 3 |
| S11 | Admin: industry trends | 2:37.20 | 2:51.30 | 14.10 | 4716–5139 | 2 |
| S12 | Admin: predictions | 2:51.30 | 3:02.60 | 11.30 | 5139–5478 | 2 |
| S13 | Admin: agents & fairness | 3:02.60 | 3:17.83 | 15.23 | 5478–5935 | 2 |
| S14 | Drives montage | 3:17.83 | 3:34.33 | 16.50 | 5935–6430 | 3 |
| S15 | Close | 3:34.33 | 3:59.23 | 24.90 | 6430–7177 | 3 |
| ~~S16~~ | ~~End card~~ | — | — | — | removed in prompt 15: `CAMPUSHIRE_FINAL` ends at 7177 (3:59.23) | 0 |

Scene in/out tile the timeline with no holes. A scene sequence `Sxx_<name>` is exactly `Seconds` long.

### Problems and workarounds

| Problem | Workaround |
|---|---|
| `create_sequence` with no preset made a UHD 25 fps sequence. | Deleted it (it was empty). Create sequences with the ARRI 1080p 30fps preset (path in PRODUCTION.md §2). |
| `import_image_sequence` interprets PNG sequences as 29.97 fps. | `set_footage_interpretation` frame_rate 30, PAR 1 after every import (now in PRODUCTION.md §2). |
| Whisper word edges are off by up to ±0.2 s ("First," at 5.18 s really starts at 4.97 s). | Cut points are moved into measured silence from `envelope.json`. |
| Premiere's export check has no ffprobe (Smart App Control). | Verify exports in Python (WAV via `wave` + numpy; transcription via the local faster-whisper venv from the earlier session's scratchpad, `-I`, offline). The venv is in a temp folder; if it is gone, the level check alone still works. |
| The app scrolls an inner container, so `window.scrollBy` did nothing; the navy cursor dot was invisible on the navy hero. | `scrollBy` now finds the scrollable element under the screen centre; the cursor dot is gold with a white ring. Fixed and re-recorded. |
| Take numbering always gave take01 (regex escape). | Fixed; the next pilot take would be `dashboard_take02`. |
| Port 3000 already had a demo-mode `next dev` running (started earlier, outside this session), so `npm run demo` couldn't bind. | Recorded against the running server (it serves `/demo-tour`, so DEMO_MODE is on). |

### Left for later prompts

- Prompt 2 (graphics): GFX comps timed to `timeline.json` scene lengths above.
- Prompts 3–10: in each `scenes/Sxx.mjs`, replace the draft `run()` with the real interactions after looking at the page; create `02 Footage/Sxx` bins; interpret every import as 30 fps.
- S14 needs `npm run demo:reset` then `npm run demo` first. The server already on port 3000 must be stopped for that; ask before stopping it.

---

## Prompt 2 — Graphics kit in After Effects (2026-12-02) · done

### What was made

After Effects project `E:\Adobe creation save\campusvid-assets\ae\campusvid-graphics.aep` (AE 2027). All comps 1920×1080, 30 fps, Schibsted Grotesk, colours from PRODUCTION.md §5, timed to `timeline.json` and the narration words.

| Comp | Length | Content and beats (comp time) | Render (`renders\…`) | Premiere item ("03 Graphics") |
|---|---|---|---|---|
| `GFX_Caption` | 3 s | Reusable caption pill (see PRODUCTION.md §5). Test text "Claimed → Observed → Verified" | `GFX_Caption\` 90 fr | `GFX_Caption_test` |
| `GFX_S00_Open` | 2.00 s | Gold mark spins/scales in 0.1–0.7, "CampusHire" wordmark slides in 0.45–0.95 | `GFX_S00_Open\` 60 fr | `GFX_S00_Open` |
| `GFX_S01_Hook` | 3.967 s | Three blank cards slide in 0.35–1.2; numbers 1·2·3 pop on "three critical problems" 2.2–2.85; caption "3 problems" from 2.2 | `GFX_S01_Hook\` 119 fr | `GFX_S01_Hook` |
| `GFX_S02_Resume` | 15.333 s | Tag "1 Unverified skill claims"; generic resume page (placeholder bars, PDF badge, no name) 0.3; skills Python/React/Docker/SQL/Machine Learning each with a red "no proof" chip 2.6–4.9; chips pulse on "zero proof" 5.45; stat card from 6.55 with the source line "According to India's Skills Report 2026" (the narration's words), "56%" counts up on "56%" 9.75–10.4, "of graduates are actually employable" 10.85; card leaves 13.75–14.1, page centres, red "?" pops 14.5 ("Yet resumes look perfect") | `GFX_S02_Resume\` 460 fr | `GFX_S02_Resume` |
| `GFX_S03_TooLate` | 8.533 s | **Overlay with alpha** for the calendar shot: tag "2 Reactive training" (navy pill) 0.15; chips "Docker" 3.75 and "React" 4.6 (navy, gold border) at comp (1360, 470) / (1360, 570); both turn red 6.4–6.75; caption "Found out too late" 6.5–end | `GFX_S03_TooLate\` 256 fr | `GFX_S03_TooLate` |
| `GFX_S04_Chaos` | 7.2 s | Tag "3 Manual chaos"; stylised spreadsheets pop 0.9, 1.95, 2.25, 2.55, 2.85; email cards 4.15–5.15; navy dim to 62% on "zero transparency" 5.75–6.1; caption "Zero transparency" 5.8–end | `GFX_S04_Chaos\` 216 fr | `GFX_S04_Chaos` |
| `GFX_S05_Cards` | 28.1 s | Heading "Three innovations" 0.3; three cards outlined at 30% from 2.2; fill at "First" 4.05, "Second" 10.6, "Third" 18.2; each card has a **transparent 480×270 footage frame** (holes go through the background too); everything fades out 26.1–26.5 for the demo-tour shot on "Let me show you" | `GFX_S05_Cards\` 843 fr | `GFX_S05_Cards` |
| `GFX_S10_FourTiles` | 4.2 s | **Insert, place at S10 in + 4.9 s** (scene time 4.9–9.1). Heading "Four critical tabs" 0.2; tiles Skills · Industry trends · Predictions · Agents pop 1.6–2.05 ("four" ≈ 1.87); tile 1 turns gold and grows on "Skills" 3.55 while the others dim | `GFX_S10_FourTiles\` 126 fr | `GFX_S10_FourTiles` |
| `GFX_S16_EndCard` | 3 s | Mark + wordmark (as S00) and "Placement intelligence for India's colleges" 0.85. The line "TEAM NAME · HACKATHON · LINK" exists as a **guide layer** (editable, not rendered) until the real text is given | `GFX_S16_EndCard\` 90 fr | `GFX_S16_EndCard` |

Caption comps used inside graphics: `CAP_S01_3problems`, `CAP_S03_FoundOutTooLate`, `CAP_S04_ZeroTransparency`.

**Footage frames in `GFX_S05_Cards`** (comp/sequence pixels, for prompt 3 to place footage on V1 underneath, scaled to 25% of 1920×1080): card 1 x 130–610, card 2 x 720–1200, card 3 x 1310–1790; all y 280–550 (480×270, 12 px corner radius). Centres (370, 415), (960, 415), (1550, 415).

### Premiere

- 9 items in "03 Graphics", each interpreted at 30 fps (they import at 29.97) and renamed; durations match the comps exactly.
- Sequence **`S00_S04_problem`** (bin "04 Scenes", 1920×1080 30 fps, 0–37.033 s = S00–S04 on the final timeline): V3 `GFX_S00_Open` 0, `GFX_S01_Hook` 2.000, `GFX_S02_Resume` 5.967, `GFX_S04_Chaos` 29.833; V2 `GFX_S03_TooLate` 21.300–29.833; **V1 empty** (calendar shot from prompt 3 goes there, 21.300–29.833 plus handles); A1 the eight `VO_S01_01`…`VO_S04_02` subclips at their VO_MASTER positions; markers S00–S04.
- Review frames `exports\review_S00_S04_0[1-6]_*.png` (1.2, 5.0, 11.8, 18.5, 28.6, 36.3 s) checked: logo, cards with numbers and caption, resume with "no proof" chips, the 56% stat card with its source line, the S03 overlay transparent except tag/chips/caption, the chaos dim with caption. Both projects saved.

### Problems and workarounds

| Problem | Workaround |
|---|---|
| Schibsted Grotesk was not installed. | With your OK, downloaded the variable TTFs from github.com/google/fonts and installed them for this Windows user (no admin). AE saw them without a restart. |
| Halfway through, AE closed the open project (left an empty untitled one; same AE process). | Reopened `campusvid-graphics.aep`; nothing was lost (it had been saved). Save after every comp. |
| AE scripting can't select PNG output (Format/Channels read-only; no PNG template). | Rendered "TIFF Sequence with Alpha" instead (lossless, alpha). PRODUCTION.md §5 updated. |
| AE premultiplies against the comp background; overlay comps first rendered on grey. | Overlay/caption comps now use a black comp background; re-rendered. Premiere reads the TIFF alpha as straight, so edges keep a faint dark 1 px fringe visible only on pure white. |
| Shape groups added later render *below* earlier ones; a duplicated comp keeps its layers' old out-points; colour keys can't take easing; `expression.set` takes one layer. | Reorder with `property.move`; `layer.set_timing outPoint: "comp"` after changing a comp's length; colour transitions are linear; one call per layer. |

### Left for later prompts

- Prompt 3 (S3 + S5): record the calendar shot for `S00_S04_problem` V1 (21.3–29.833 s + handles). If the first drive isn't near comp (1360, 470–570), move the two chip layers in `GFX_S03_TooLate` and re-render. Drop the three 2 s innovation clips into the S05 frames above.
- End card: needs the team name, hackathon name and link. Then turn off "guide" on the `Details` layer in `GFX_S16_EndCard` and re-render.
- Scene captions on V2: duplicate `GFX_Caption` per caption (see PRODUCTION.md §5).

---

## Prompt 3 — S05 Three innovations + S03 calendar (2026-12-02) · done

**Shots recorded** (`video/capture/scenes/S05.mjs`, `S03.mjs`; all take01, reviewed from stills, no errors):

| Shot | Role / page | Used | Where |
|---|---|---|---|
| `S05/skill-evidence` | student · Skill Evidence: cursor walks Claimed → Observed → Evidence linked → Verified, then the Verified Java card | 3.10–25.17 s of the take | card 1 frame, scene 4.03–26.1 |
| `S05/skill-demand` | TPO · Skill Demand: “containerisation (Docker/K8s)” mapped to Docker, Approve | 2.6–18.1 s | card 2 frame, 10.6–26.1 |
| `S05/drive-reason` | student · drive detail Eligibility Checklist (✓ reasons in the app's wording) | 2.6–10.5 s | card 3 frame, 18.2–26.1 |
| `S05/demo-tour` | demo tour, click “Explore as student” | 1.4–3.4 s | full frame, 26.1–28.1 |
| `S03/calendar` | dept · Drive Calendar upcoming list scrolling | 0–8.533 s | `S00_S04_problem` V1 21.3–29.833 |

**Premiere:** bins `02 Footage/S05`, `02 Footage/S03`. `S05_innovations` (04 Scenes, exactly 28.1 s): V1 nested `S05_inset_footage` (0–26.1) then `S05_demo-tour_cut`; V3 `GFX_S05_Cards`; A1 `VO_S05_01…07` at VO_MASTER positions − 37.033 s. No captions (script has none for S5). Checkpoint `[checkpoint] S05_innovations - prompt3`. Review frames every 2 s in `exports\review_S05\` and `exports\review_S03\` checked.

**Off-script / workarounds**
- Each card frame stays empty (black) until its card fills on “First / Second / Third”, then its clip plays to the fade; the frames are the designed placeholders from prompt 2.
- Premiere 2027 scripting has no Crop effect (`crop_clip`/`apply_effect` add nothing). Inset clips were pre-cropped in Python to 960×540 (`footage\S05\<shot>_take01_inset\`, crop boxes in the script below) and placed at 50% on the frame centres. Crop boxes (1280×720 source): evidence (290,300,1010,705), demand (300,150,1260,690), drive (300,180,1020,585).
- The CDP screencast captures CSS pixels: a 1280×720 viewport gives 1280×720 frames even at device scale 1.5 (the `viewport`/`dpr` shot options now exist in `record.mjs`/`recorder.mjs`).
- `export_sequence_review_frames` fails in this Premiere session (QE "Unknown error"); single `export_frame` works.
- S03 chips fixed (same day): `Chip Docker` / `Chip React` in `GFX_S03_TooLate` moved to comp (700, 286) / (930, 286), just above the first drive (Nimbus Cloud) in the calendar list; re-rendered to the same files and refreshed in Premiere; checked at 28.5 s.
- After a reboot, After Effects does not see the per-user Schibsted Grotesk install (text falls back to a serif). Re-register it for the session before rendering: `AddFontResource` on both TTFs in `%LOCALAPPDATA%\Microsoft\Windows\Fonts` + WM_FONTCHANGE broadcast (AE picks it up live; `font.list_missing` must be empty). Also: if AE starts in Safe Mode, quit and relaunch normally — Safe Mode doesn't load the font.

---

## Prompt 4 — S06 Verified skill profile (2026-12-02) · done

**Built from a spec:** `video/edits/S06_skill_profile.json` → `python video/tools/build-xml.py S06_skill_profile` → `video/xml/S06_skill_profile.xml` → `import_fcp_xml into_open_project` (bin `04 Scenes`). `build-xml.py` was written in this prompt (it didn't exist yet). Verified with `get_full_sequence_info`: 731 frames (24.367 s), every clip's start/in/out as in the spec, marker S06; punch-in keys read back (scale 100→135, position 0.5,0.5 → 0.675,0.325 at 0.2–0.6 s).

**Shots** (`video/capture/scenes/S06.mjs`, reviewed from stills):

| Shot | Take | Used (source s) | Sequence (s) |
|---|---|---|---|
| dashboard (student) | take01 | 1.0–3.1 | 0–2.1 |
| skill-graph (student): legend walk Claimed → Verified | take01 | 0–7.2 | 2.1–9.3 |
| connected-accounts (student): Connect GitHub → consent → repositories with “Suggests: …” | **take02** (take01 stopped at the consent panel) | 3.6–10.2 | 9.3–15.9 |
| skill-graph Java detail, punch-in 135% on “Verified by … Recheck by 12 Nov 2027” | take01 | 11.0–14.1 | 15.9–19.0 |
| verification (dept): Verify on Rohan Joshi's React claim → “Verified by … recheck by” | take01 | 3.13–8.5 | 19.0–24.367 |

Captions (V2): “Claimed → Observed → Verified” 5.6–9.2, “Expires & rechecks” 16.2–19.0 (`CAP_S06_*` comps from `GFX_Caption`, `renders\CAP_S06\*.mov`). A1: aud-02 frames 14–75 / 82–181 / 186–754 at 0 / 63 / 162 (= VO_S06_01…03). No V3 graphics in S6. Review frames every 2 s + both captions in `exports\review_S06\`, checked.

**Off-script / notes**
- The script's order is followed except Connected Accounts plays under “evidence from GitHub code” (9.3–15.9) and the Skill Graph zoom comes back on “confidence level and expiry date”; the verification queue (~5 s, not 2 s) covers “This builds trust with recruiters…”.
- XML import treats image sequences as stills (tested), so the takes were converted to `.mov` in After Effects (see PRODUCTION.md §2 recipe facts).
- After Effects had crashed after the S03 render; it reopened a recovered copy, which was discarded (the saved project had the chip fix). Fonts re-registered for the session first.
- Someone switched Premiere's active sequence to VO_MASTER during review export (five frames came out black); re-exported with S06 active. Keep Premiere on the scene being reviewed.

---

## Prompt 5 — S07 + S08 Target roles and Learning path (2026-12-02) · done

**Sequence** `S07_S08_learning_path` (04 Scenes), from `video/edits/S07_S08_learning_path.json` → `build-xml.py` → `import_fcp_xml`. Verified: 911 frames (30.367 s), all 8 clips' start/in/out as in the spec, markers S07 (0) and S08 (13.4 s).

**Shots** (`video/capture/scenes/S07_S08.mjs`, student, Learning Path):

| Shot | Take | Used (source s) | Sequence (s) |
|---|---|---|---|
| roles: Target role Nimbus (50%) → BluePeak (17%) → Quantra (45%), then the Requirement-by-requirement list (Met / Needs evidence / Missing) | take01 | 2.1–15.5 | 0–13.4, punch-in 130% on the list at 9.67–10.07 |
| steps: BluePeak learning path, cursor over the steps, then “Node.js — Write an Express API backed by PostgreSQL” and its “Evidence: GitHub repository · ~12 h” | **take02** (take01 failed: no SQL step found) | 0–16.97 | 13.4–30.367, punch-in 135% on that step at 23.2–23.6 |

Caption (V2): “Every step = new evidence” 20.9–24.0 (`CAP_S08_EveryStepNewEvidence`, `renders\CAP_S08\`). A1: aud-02 frames 753–801 / 810–955 / 964–1170 / 1427–1647 / 1655–1944 at 0 / 49 / 195 / 402 / 622 (= VO_S07_01…S08_02). No V3 graphics. Review frames every 2 s + caption in `exports\review_S07_S08\`, checked.

**Off-script**
- **No SQL step exists for this demo student** (SQL is already verified, so no target role's path includes it; checked all three roles). The narration's “If they are weak in SQL…” is an example; the highlighted step is the nearest real one, BluePeak's Node.js step “Write an Express API backed by PostgreSQL”, with its evidence tag. To show a literal SQL step, the demo data would need a student without verified SQL.
- The step highlight lands on “Each task creates new verifiable evidence” and the punch-in on “If they are weak in SQL”, because the steps take starts at the cut to S08.

---

## Prompt 6 — S09 Mock drive (2026-12-02) · done

**Sequence** `S09_mock_drive` (04 Scenes), from `video/edits/S09_mock_drive.json` → `build-xml.py` → `import_fcp_xml`. Verified: 588 frames (19.6 s), all 5 clips' start/in/out as in the spec, marker S09 (0).

**Shots** (`video/capture/scenes/S09.mjs`, student, Self Assessment):

| Shot | Take | Used (source s) | Sequence (s) |
|---|---|---|---|
| mock-drive: Start mock drive → timer (14:59…) → two answers → Submit → report (20%, by round, by topic with “work on this”, Question review with explanations) | take01 | 1.0–14.9 | 0–13.9, punch-in 130% on Question review (“✗ Not answered · Answer: 6 days” + its explanation) at 11.0–11.6 |
| same take, after the scroll: By topic + “Added to your learning path: Problem Solving, Data Structures, Java.” | take01 | 15.4–21.1 | 13.9–19.6 |

Beats: Start click 1.9 s (“practice rounds”), answers ~5.1 / 6.8 s (“aptitude tests, coding challenges”), report 9.73 s (“The report identifies…” 9.85). Caption (V2): “6 months early” 15.3–18.6 (`CAP_S09_SixMonthsEarly`, `renders\CAP_S09\`). A1: aud-02 frames 1963–2009 / 2017–2558 at 0 / 47. No V3 graphics. Review frames every 2 s + caption in `exports\review_S09\`, checked.

**Off-script / notes**
- The take's own scroll to the learning-path link (source 14.9–15.3 s) is cut out; the scene cuts straight from the zoomed report to the scrolled view.
- The learning path appears as the report's “Added to your learning path” line (link visible), not a navigation to the Learning Path page.
- The active sequence was switched away from S09 during review export (guard refused, nothing exported); set back to S09 and exported.

---

## Prompt 7 — S10–S12 Officer intelligence (2026-12-02) · done

**Sequence** `S10_S12_officer` (04 Scenes), from `video/edits/S10_S12_officer.json` → `build-xml.py` → `import_fcp_xml`. Verified: 1294 frames (43.133 s; timeline 4184–5478), 20 clips (9 V1, 3 V2, 1 V3, 7 A1) as in the spec, markers S10 (0), S11 (17.73), S12 (31.83).

**Shots** (`video/capture/scenes/S10_S12.mjs`; every take01, no retakes):

| Shot | Role | Used (source s) | Sequence (s) |
|---|---|---|---|
| tpo-switch: demo tour → Explore as TPO → Institutional Overview | dept → TPO | 1.4–2.33, 2.8–6.77 | 0–0.93 (tour + click), 0.93–4.9 |
| GFX_S10_FourTiles (V3, rendered to `renders\GFX_S10_FourTiles.mov`) | — | 0–4.2 | 4.9–9.1 |
| interventions: Biggest cohort gaps (cursor on SQL row) | dept | 0.5–3.9 | 9.1–12.5 |
| interventions: creating “SQL workshop” (Workshop · SQL · 40) → new row | dept | 10.9–14.2 | 12.5–15.8 |
| interventions: before/after “9 → 24 students with verified SQL” | dept | 15.9–17.83 | 15.8–17.73, punch-in 130% at 15.8–16.13 |
| skill-demand: “containerisation (Docker/K8s)” → Docker 88% → Approve → Demand over time (Docker 2→5→8) | TPO | 2.0–16.1 | 17.73–31.83, punch-in 125% on the row 18.4–25.9 |
| forecast: department ranges with 80% bands | TPO | 1.0–6.5 | 31.83–37.33 |
| forecast: model card, model vs baseline | TPO | 7.3–8.3 | 37.33–38.33 (1 s) |
| mentor: Interventions → “MECH mentor group” (Mentor group · 23) → new row | dept | 7.6–12.4 | 38.33–43.13 |

Captions (V2): “Before vs after” 15.4–17.7, “Officer approves every mapping” 24.1–27.2, “Ranges, not labels” 32.33–35.63 (`CAP_S10_BeforeVsAfter`, `CAP_S11_OfficerApproves`, `CAP_S12_RangesNotLabels`, `renders\CAP_S1x\`). A1: aud-03 frames 22–268 / 278–409 / 665–816 / 822–1068 / 1275–1451 / 1482–1673 / 1998–2143 at 0 / 247 / 379 / 532 / 779 / 955 / 1148. Review frames every 2 s + each caption in `exports\review_S10_S12\`, checked.

**Off-script / notes**
- Role switches are off-screen: each shot signs in as its own role before recording. Interventions (dept admin) appears in S10 and S12; Skill Demand and Forecast are TPO pages.
- Docker was already the agent's suggested mapping for the containerisation phrase, so the shot shows the suggestion and the Approve click (no re-selection).
- “Before vs after” uses the existing SQL bootcamp row (9 → 24); the newly created SQL workshop is shown as “0 → not measured yet”, which is what the app does for a new intervention.
- First import showed the TPO dashboard's loading skeleton at ~1 s; fixed in the spec by cutting from the click (source 2.33) to the loaded page (2.8), then the sequence was deleted, its items removed and the XML reimported.
- Native dropdown lists are visible while picking Type/Skill in the Interventions form (intended).

---

## Prompt 8 — S13 Agents & fairness (2026-12-03) · done

**Sequence** `S13_fairness` (04 Scenes), from `video/edits/S13_fairness.json` → `build-xml.py` → `import_fcp_xml`. Verified: 457 frames (15.233 s; timeline 5478–5935), 9 clips (5 V1, 2 V2, 2 A1) as in the spec, marker S13 (0).

**Shots** (`video/capture/scenes/S13.mjs`; every take01, no retakes):

| Shot | Role | Used (source s) | Sequence (s) |
|---|---|---|---|
| fairness: Gender rates with Applied (n), 95% intervals, “Suppressed (n < 10)” | TPO | 0.6–5.8 | 0–5.2 |
| fairness: Group → Entry type; Lateral (diploma) flagged “review” (0.77 of Regular); note typed, Open review → “Review case open” | TPO | 10.6–14.9 | 5.2–9.5, punch-in 130% on the card 5.2–5.6 |
| approvals: “Shortlist 14 applicants…” AI recommendation, evidence, Approve | dept | 3.2–5.87 | 9.5–12.17 |
| approvals: same item “Approved” | dept | 6.17–7.17 | 12.17–13.17 |
| audit: Audit Log rows, Details opened | TPO | 4.0–6.07 | 13.17–15.23 |

Captions (V2): “Human in the loop” 10.6–13.17, “Logged” 13.23–15.23 (`CAP_S13_HumanInTheLoop`, `CAP_S13_Logged`, `renders\CAP_S13\`). A1: aud-03 frames 2158–2299 / 2311–2625 at 0 / 141. No V3 graphics. Review frames every 2 s + each caption in `exports\review_S13\`, checked.

**Off-script / notes**
- The Audit Log has only 2 demo rows, so there is no long scroll: the shot moves down the rows and opens a row's Details (the logged JSON) instead.
- After Approve the page dims for ~0.2 s (source 5.87–6.1); the edit cuts around it (0.3 s jump to the Approved state).
- The narration says “logged” before “human review”; the visuals keep the script's order (Approvals, then Audit Log), so “Logged” lands on “subject to human review”.
- Tooling: AE's render queue stalled after the first item (render.start returned without rendering). Queue-in-AME produced H.264 .mp4s without alpha, which were deleted. AE was restarted (crash dialog → Continue, declined the auto-save recovery, reopened the saved .aep) and the remaining renders done as usual. Premiere had been closed, so the first import timed out (no-op, recovery acknowledged). The second import ran before the renders existed (offline items), so that sequence and its items were deleted and the XML reimported.

---

## Prompt 9 — S14 Drives end to end (2026-12-03) · done

**Data:** demo server on :3000 stopped (with the user's OK), `npm run demo:reset`, then `npm run demo` (preview config "demo"): fresh seed, 30 students / 8 drives / 46 applications / 7 placements. Recording created a drive-form draft only on screen (not saved) and ticked applicants in the Promote card without running the round.

**Sequence** `S14_drives_montage` (04 Scenes), from `video/edits/S14_drives_montage.json` → `build-xml.py` → `import_fcp_xml`. Verified: 495 frames (16.5 s; timeline 5935–6430), 14 clips (10 V1, 1 V2, 3 A1), marker S14 (0).

**Shots** (`video/capture/scenes/S14.mjs`):

| Cut (sequence s) | Shot / take | Source s | Shows |
|---|---|---|---|
| 0–1.0 | post-drive take01 | 2.9–3.9 | Post Drive → JD reader open, JD pasted |
| 1.0–2.2 | post-drive take01 | 5.3–6.5 | Read job description → “Found 7 things in this JD” suggestions with Use buttons |
| 2.2–3.4 | eligibility take01 (dept) | 1.0–2.2 | Vertex workspace, Eligibility tab: Batch 2027 · CGPA ≥ 7.5 · No active backlogs · 12th ≥ 70% |
| 3.4–4.6 | post-drive take01 | 13.4–14.6 | Eligible Departments → Specific → COMP, EXTC ticked |
| 4.6–5.8 | central take01 (TPO) | 0.9–2.1 | Central Drives: department chips, next-stage dates |
| 5.8–7.4 | applications take01 (dept) | 2.1–3.7 | Applications → Promote students card → select everyone |
| 7.4–8.6 | placement take01 (dept) | 0.8–2.0 | Kestrel workspace, Placement tab (placements from this drive) |
| 8.6–9.8 | placements take01 (TPO) | 0.8–2.0 | TPO Placements page |
| 9.8–11.8 | reports take01 (TPO) | 0.6–2.6 | Placement reports dashboard |
| 11.8–16.5 | **student-card take02** | 1.0–5.7 | Student (Aarav) BluePeak drive: “Eligibility Checklist · Eligible”, each criterion with “You: …” (CGPA ≥ 8 · You: 8.7, Department: Computer Engineering (eligible) …), punch-in 125% 12.0–12.47, held 4 s |

Caption (V2, the only one): “Every decision explained” 13.5–16.5 (`CAP_S14_EveryDecisionExplained`, `renders\CAP_S14\`). A1: aud-03 frames 2627–2847 / 2859–2988 / 3000–3143 at 0 / 221 / 351. No V3 graphics. Review frames at every cut (≤ 2 s apart) + caption in `exports\review_S14\`, checked.

**Takes / retakes**
- student-card take01 had the checklist low on screen, so the end caption covered its last line (“Drive open…”) even at 135%. take02 scrolls to centre the Department line; with a 125% punch-in the whole checklist sits above the caption. The spec was changed, the sequence deleted and reimported (twice: first 135% test, then take02).

**Off-script / notes**
- “Central Drives assign departments” is shown in two cuts: department assignment happens in Post Drive's Eligible Departments (Specific → COMP, EXTC), then the Central Drives list shows each drive's assigned departments.
- The eligibility reason is the student drive page's Eligibility Checklist (the app's own wording), not the drives-list card, which has no reason text.
- The BluePeak drive id is hard-coded in S14.mjs (`S14_BLUEPEAK_ID` env overrides); ids change on every demo:reset.
- Premiere's active sequence was switched once during review export (guard refused, nothing written); re-set and exported.

---

## Prompt 3b — Catch-up: S00–S05 and VO_MASTER as specs (2026-12-03) · done

**Converted** (`video/edits/S00_S04_problem.json`, `S05_innovations.json`, `VO_MASTER.json` → `build-xml.py` → `import_fcp_xml`). Nothing recorded.

- **Media → movies (After Effects, saved `campusvid-graphics.aep`):** `GFX_S00_Open`, `GFX_S01_Hook`, `GFX_S02_Resume`, `GFX_S04_Chaos` (High Quality) and `GFX_S03_TooLate`, `GFX_S05_Cards` (High Quality with Alpha) → `renders\GFX_<name>.mov`. Takes wrapped in `CONV_S03_calendar`, `CONV_S05_demo-tour` and the three 960×540 `CONV_S05_*_inset` comps → `footage\S03\S03_calendar_take01.mov`, `footage\S05\S05_*.mov`. `GFX_S03_TooLate` checked before rendering: Docker/React chips sit on the calendar's first drive (Nimbus Cloud), i.e. the prompt-3 fix.
- **S00_S04_problem:** 1111 frames; V1 calendar 639–895, V2 TooLate overlay 639–895, V3 Open/Hook/Resume/Chaos; A1 8 aud-01 pieces; markers S00–S04 (names and comments kept). Clip-by-clip identical to the original (start/in/out, default motion/opacity/volume).
- **S05_innovations:** 843 frames; the `S05_inset_footage` nest is flattened: insets at 50 % with centres (370, 415) / (960, 415) / (1550, 415) on **V1–V3** (they overlap in time, so one track can't hold them), demo-tour cut on V1 783–843, `GFX_S05_Cards` on **V4** (not V3 as the prompt suggested; same stacking: cards above every inset). A1 reproduces the current edit exactly, including a change made since prompt 3: VO_S05_06 is split at 25.2 s with 0.53 s of the silent `Audio 1.wav` (Premiere-generated, peak 0) between the halves. The old nest's muted A2 (empty) is dropped.
- **Compare:** `get_full_sequence_info` matched clip by clip (inset Motion read back 0.1927/0.5/0.8073 × 0.3843, scale 50). Review frames every 2 s from both versions in `exports\compare_3b\` (S00 1–37 s, S05 1–27 s): mean difference ≤ 1 level everywhere; the only pixels > 24 levels apart (≤ 0.5 %) are anti-aliased edges of text and chip/inset outlines (codec/alpha), no structural change.
- **Swap:** originals checkpointed (`[checkpoint] … - pre-3b - 20261203-0836xxZ`), `S00_S04_problem` and `S05_innovations` deleted and the `_xml` imports renamed to the original names in `04 Scenes`. **`S05_inset_footage` was not deleted:** it is nested in both S05_innovations checkpoints (pre-3b and prompt3), and deleting it would have emptied their V1; it is renamed `[checkpoint] S05_inset_footage - original nest (used by S05 checkpoints)` and moved to the project root with the other checkpoints. New .mov items moved to `02 Footage/S03`, `02 Footage/S05`, `03 Graphics`; duplicate aud-01 / `Audio 1.wav` items (in use) to `01 Audio`. The three unused PNG items `S05_card1/2/3_*` (non-inset) were removed; the other PNG/TIFF items stay because checkpoints use them.
- **VO_MASTER.json:** 40 pieces from `timeline.json` (A1), 17 scene markers, 7177 frames (ends where S16, the silent end card, starts). Imported as `VO_MASTER_xml`: all 40 pieces and 17 markers identical to `VO_MASTER`; `VO_MASTER_xml` and its 3 new audio items deleted. `VO_MASTER` kept as the reference.
- **build-xml.py extended (existing specs unchanged, S06–S14 XML rebuilt byte-identical):** optional media `width`/`height`; centre fractions use the media size.
- **Notes:** marker colours are lost in XML (originals used colour 6). The aud-01 item reads 68.88 s in Premiere vs 68.74 s in the transcript; the spec declares 2066 frames.
- **S15 (prompt 10) is still not done:** its recording was stopped by the user mid-run; partial takes `footage\S15\dash-student_take01`, `dash-dept_take01` exist and `video/capture/scenes/S15.mjs` is written.

---

## Prompt 10 — S15 Close (2026-12-03) · done

**Sequence** `S15_close` (04 Scenes), from `video/edits/S15_close.json` → `build-xml.py` → `import_fcp_xml`. Verified: 747 frames (24.9 s; timeline 6430–7177), 15 clips (V1 6, V2–V4 2 each, A1 3), marker S15 (0). `GFX_S16_EndCard` is not in this sequence (final assembly).

**Shots** (`video/capture/scenes/S15.mjs`; demo app as left by S14's reset):

| Shot | Take | Used (source s) | Sequence (s) |
|---|---|---|---|
| dash-student / dash-dept / dash-tpo: each dashboard held 16 s, cursor parked off-crop | take01 each (dept take01 re-recorded: the interrupted run had left an empty folder, deleted) | 1.0–8.2 and 9.0–15.6 | split 0–7.2 and 18.3–24.9 |
| badge: Skill Graph → Java → "What supports it: Java · Verified" + evidence | **take02** (take01's cursor covered the Verified chip) | 1.6–4.0 | 7.2–9.6, punch-in 135 % on the panel |
| approve: Approvals, "Shortlist 14 applicants…" AI recommendation → Approve | take01 | 1.03–3.57, 3.8–6.47 | 9.6–12.13 (click on "humans control"), 12.13–14.8 Approved |
| institutions: Institutions table (SIT live / KCE pilot / DPT invited), cursor down the rows | take01 | 1.0–4.5 | 14.8–18.3 ("multi-tenant" at 16.07) |

**Split screen:** the three dashboards were pre-cropped in Python to 1240×1080 (x 300–1540, no sidebar) → `footage\S15\*_take01_panel\` → `CONV_S15_*_panel` (1240×1080) → `S15_dash-*_take01_panel.mov`, declared in the spec with `width`/`height`. Each sits at 50 % (620×540) centred at x 330 / 960 / 1590, y 540, on a navy background (`BG_S15_Navy`, `renders\BG_S15_Navy.mov`, an 8 s solid comp) on V1. Opening: scale 40→50 % and opacity 0→100 over 12/10 frames, staggered 0 / 6 / 12 frames (student, department, TPO). Closing (18.3–24.9, "this isn't just software … 40 million college students … Thank you"): the same split, static.

A1: aud-04 frames 16–231 / 238–464 / 471–775 at 0 / 216 / 443. No captions (the script lists none for S15). Review frames every 2 s (+0.3 s for the stagger) in `exports\review_S15\`, checked; badge re-checked after the retake (`v2_*`).

**Off-script / notes**
- The narration after "multi-tenant architecture" (18.3–24.9 s) has no listed visual; the split screen returns there so the scene closes on all three roles.
- The panels use V2–V4 (no captions or graphics in this scene); V1 carries the background and the full-frame cuts.
- After Approve the page dims for ~0.2 s (source frames 107–113); the edit cuts around it, as in S13.
- No new data reset: Approvals/Institutions/Skill Graph are preview pages with client-side sample data.

---

## Prompt 11 — Final assembly and export (2026-12-03) · done

**Export:** `E:\Adobe creation save\campusvid-assets\exports\CampusHire_demo_v1.mp4` — 103.8 MB, sha256 `ceb3594b…c677db0d`.
Checked with `video/tools/mp4info.py` (MP4 boxes; ffprobe is blocked): H.264 (avc1) 1920×1080, 7267 frames / 242.233 s = **30.0 fps**, **duration 4:02.2**; AAC (mp4a) stereo 48 kHz, 317 kbps. Preset: AME `YouTube 1080p HD.epr` (H.264, VBR 1-pass, target/max 16 Mbps, AAC 320). Average video bitrate came out **3.1 Mbps**: the encoder undershoots on mostly static UI footage.

**Sequence** `CAMPUSHIRE_FINAL` (05 Master), generated by `video/tools/assemble-final.py --gain-db 2.3` → `edits/CAMPUSHIRE_FINAL.json` → `build-xml.py` → `import_fcp_xml`:
- The scene specs S00_S04 … S15 flattened, each shifted to its `timeline.json` start; `GFX_S00_Open` at 0; `GFX_S16_EndCard` at S16 (7177–7267).
- Narration once on A1 from `VO_MASTER.json` (40 pieces) at +2.3 dB. 17 markers S00–S16, identical to VO_MASTER.
- 6-frame dips (3 out, 3 in) at S05, S06, S10, S14, S15; 10-frame fade in and out. V1 holes filled with `renders\BG_Black.mov` (3 fillers).
- Readback (`export_as_fcp_xml` compare): 111 clips match the spec (V1 46, V2 14, V3 8, V4 3, A1 40). V1 gaps 0; offline media 0.

**Loudness** (`video/tools/loudness.py`, BS.1770-4, on WAV exports; analyze_loudness needs FFmpeg):
- v0: −16.64 LUFS / −3.39 dBTP.
- At +2.3 dB: **−14.34 LUFS, −1.09 dBTP**.
- The full +2.64 dB would have pushed true peak to −0.75 dBTP, and there is no limiter in this route.

**QA:**
- `validate_project_for_export`: ready. Its only warning is audio dead air (2 s silent open, 3 s silent end card, 1-frame joins between pieces as in VO_MASTER).
- `audit_timeline_health`: 0 errors. Its 26 warnings are all expected: overlay-track gaps, silent open and end card, reused filler/background, one 1-frame source overlap from VO_MASTER.
- Review frames in `exports\review_FINAL\`, every 5 s plus each scene start, with contact sheets `sheet_g1/g2/sheet_scenes.jpg` composited over black, checked against the script. The frames exactly at S05/S06/S10/S14/S15 are black: that is the dip's first frame.

**Things to look at**
1. The end card has no team, hackathon or link line yet: PRODUCTION.md §0 still has placeholders. Fill them in, re-render `GFX_S16_EndCard`, re-export.
2. The S05 narration follows VO_MASTER, so the later manual split of VO_S05_06 (0.53 s of silent `Audio 1.wav` at S05 25.2 s) is not in the final.
3. Loudness is −14.34 LUFS, 0.34 LU under target, to keep true peak below −1 dBTP.
4. Video averages 3.1 Mbps. If text looks soft during scrolls, re-export with a 2-pass or CBR 16 Mbps preset.
5. Marker colours are lost in XML.

---

## Prompt 12 — S15 opening carousel (2026-12-03) · done

**What changed:** only `S15_close` 0–7.2 s (frames 0–216; `CAMPUSHIRE_FINAL` 3:34.33–3:41.53). The three-panel opening split is replaced by a cover-flow carousel: Student → Department → TPO, moving right to left.

Unchanged:
- the badge, Approvals and Institutions shots
- the closing split at 18.3–24.9 s
- the narration and markers
- V1 (BG_S15_Navy), including the 6-frame dip at S15
- every other scene

**Source:** the same panels, `S15_dash-{student,dept,tpo}_take01_panel.mov` (1240×1080), source 1.0–8.2 s. Nothing re-recorded.

**How it's built:**
- New script `video/tools/s15-carousel.py` writes the clips into `edits/S15_close.json` (a `carousel` block records the parameters), then `build-xml.py S15_close` and an import.
- Each card is split at the middle of each step (frames 67 and 136), so the card that is becoming the centre card sits on V4, the top track, for every hold. No tracks are reordered mid-move.

| Segment (frames) | V2 | V3 | V4 (top) |
|---|---|---|---|
| 0–67 | TPO | Department | Student |
| 67–136 | TPO | Student | Department |
| 136–216 | Student | Department | TPO |

**Slot values** (x, y = 540, scale %, opacity %):

| Slot | Position | x | Scale | Opacity |
|---|---|---|---|---|
| −2 | off left | −320 | 50 | 0 |
| −1 | left side | 380 | 50 | 45 |
| 0 | centre | 960 | 80 | 100 |
| +1 | right side | 1540 | 50 | 45 |
| +2 | off right | 2240 | 50 | 0 |

**Timing:**
- **Intro (0–12):** Student 70→80 % scale and 0→100 % opacity; Department fades 0→45 % at the right slot.
- **Hold (12–54):** 1.4 s.
- **Step 1 (54–81, 27 frames):** Student goes centre→left, Department right→centre, TPO off-right→right.
- **Hold (81–123):** 1.4 s.
- **Step 2 (123–150):** Student left→off-left, Department centre→left, TPO right→centre.
- **Hold TPO (150–216).**
- Each card's slot = card index − eased progress of the steps it has passed. Values interpolate linearly between neighbouring slots.

**Ease in-out (could not be done as true Bezier):** FCP7 XML keyframes import as linear. The ease is a cosine curve, ½ − ½·cos(πu), baked in as keyframes every 3 frames during each step and every 2 frames in the intro. Constant runs are compressed to their end keys. Readback confirms the eased values arrive, e.g. Department on V4 at frames 97…111: scale 64.13 → 67.6 → 72.5 → 76.49 → 79.1 → 80; opacity 70.9 → 77.3 → 86.2 → 93.6 → 98.3 → 100.

Sample states (x, scale, opacity) for Student / Department / TPO:

| Frame | Student | Department | TPO |
|---|---|---|---|
| 0 | 960, 70, 0 | 1540, 50, 0 | 2240, 50, 0 |
| 12 | 960, 80, 100 | 1540, 50, 45 | 2240, 50, 0 |
| 67 (mid-step 1) | 686.9, 65.87, 74.1 | 1266.9, 64.13, 70.9 | 1910.4, 50, 21.2 |
| 81 | 380, 50, 45 | 960, 80, 100 | 1540, 50, 45 |
| 136 (mid-step 2) | 50.4, 50, 23.8 | 686.9, 65.87, 74.1 | 1266.9, 64.13, 70.9 |
| 150–215 | −320, 50, 0 | 380, 50, 45 | 960, 80, 100 |

**Not done:** the optional Gaussian Blur on the side cards. `build-xml.py` has no blur filter, and adding one would mean patching the timeline by hand.

**Checks:**
- **Checkpoints:** `[checkpoint] S15_close - pre-carousel - 20261203-174500Z` and `[checkpoint] CAMPUSHIRE_FINAL - v1 split-screen S15 - 20261203-174656Z`.
- **S15_close readback:** 21 clips and 1 marker.
- **Review frames:** `exports\review_S15\carousel_*.png`, every 0.5 s plus 2.25 s and 4.55 s (mid-step); contact sheet `carousel_sheet.jpg`; 1:1 centre crops `carousel_1.5_centre_1to1.png` and `carousel_6.0_centre_1to1.png`. The centre card is on top in every hold and its text reads cleanly at 1:1; the side cards are 45 % and tucked behind it.
- **Mid-step:** the two crossing cards are both ~70 % opacity for a few frames, so they show through each other.
- **CAMPUSHIRE_FINAL:** rebuilt with `assemble-final.py --gain-db 2.3`. The diff against v1 shows only the S15 opening: the three split clips became nine carousel clips. Readback compare: V1 46, V2 16, V3 10, V4 5, A1 40, all matching. 17 markers at the same frames. 7267 frames = 4:02.23. V1 gaps 0; offline 0.
- **Validation:** `validate_project_for_export` ready (same dead-air warning as before); `audit_timeline_health` 0 errors, 26 warnings, the same kinds as v1.
- New media items (the 3 panels, imported under carousel clip names) moved to `02 Footage/S15` and `05 Master/FINAL media`.
- **Export:** `E:\Adobe creation save\campusvid-assets\exports\CampusHire_demo_v2.mp4`, 107.6 MB, sha256 `f01afb97…fd0cf0c2`, same preset (`YouTube 1080p HD.epr`). v1 is kept.
- **mp4info:** H.264 (avc1) 1920×1080, 7267 frames / 242.233 s = 30.0 fps; AAC stereo 48 kHz, 317 kbps. The audio track is byte-for-byte the same size as v1 (9,610,281 bytes); video averages 3.2 Mbps.

---

## Sound effects library (2026-12-03) · files made, not placed

No SFX files existed, so `video/tools/make-sfx.py` synthesizes them (numpy/scipy, fixed seed, no samples or licences) into `E:\Adobe creation save\campusvid-assets\sfx\`: 48 kHz, 16-bit stereo, pre-levelled so they go on the timeline at 0 dB clip gain.

| File | Length | Peak | Loudest point | Sync rule |
|---|---|---|---|---|
| `click.wav` | 0.08 s | −24 dBFS | frame 0 | clip start on the first ripple frame |
| `tick.wav` | 0.04 s | −30 dBFS | frame 0 | clip start on the selection frame |
| `success.wav` | 0.90 s | −24 dBFS | 1st note frame 0, 2nd note +0.09 s | clip start on the frame the state appears |
| `whoosh.wav` | 0.60 s | −26 dBFS | 0.29 s (~9 frames), pans right → left | start 9 frames before the cut or the step's midpoint |
| `swell.wav` | 0.50 s | −30 dBFS | 0.36 s (~11 frames) | start on the first frame of the scale ramp |

| `intro_sting.wav` | 2.00 s | −5 dBFS (−19.4 LUFS) | hit at 0.70 s (frame 21) | clip start at timeline 0; the hit lands when the gold mark lands. Silent by 2.0 s, before the narration |
| `outro_sting.wav` | 3.00 s | −6 dBFS (−21.3 LUFS) | hit at 0.70 s (frame 21) | clip start at S16 (frame 7177); silent by 4:02.23 |

The stings are a riser into a D major add9 chord hit with a soft sub boom, bell tones and a short sparkle arpeggio. They are made in the same script and need no licence.

Checked by numbers only (format, peaks, timing, loudness with `loudness.py`, no NaNs), not by listening. Placing them on the timeline is the next prompt.

---

## Prompt 13 — S15 closing: landing-page scroll (2026-12-03) · done

**What changed:** S15 18.3–24.9 s (`CAMPUSHIRE_FINAL` 3:52.63–3:59.23) now shows the landing page (/), recorded signed out, full screen, scrolling. It replaces the closing three-panel split. That section starts exactly on "this isn't just software" (aud-04 19.24 s), runs through "…40 million college students. Thank you." and cuts to the end card. Everything else is unchanged: the opening carousel, the badge, Approvals and Institutions shots, the narration, markers, the end card, and the length (7267 frames, 4:02.23).

**Recording** (`video/capture/scenes/S15.mjs`, shot `landing`):
- New role `public` in `record.mjs`: no demo-tour sign-in, so the landing page shows "Login" rather than "Go to dashboard".
- The scroll is a per-frame window scroll at ~700 px/s (a bit faster than reading speed), with a 0.5 s ease-in after a 0.7 s hold on the hero.
- take01 and take02 did not scroll: the overlay's `html { scroll-behavior: smooth !important }` restarted a smooth scroll on every frame's `scrollTop` write. take01 also targeted the product mock-up's inner scroll box. Fixed with `window.scrollTo({ behavior: "instant" })`.
- take03 is good: 10.07 s, no console errors.
- Converted in AE as `CONV_S15_landing` → `footage\S15\S15_landing_take03.mov` (High Quality).

**Edit:** `S15_close.json` uses the `landing` media, source frames 15–213 (0.5–7.1 s), on V1 at 549. It covers the hero → "Placements shouldn't live in 10 different places" → "…into one connected system" → Chapter 02 "One profile. Seven sections." The take runs on to "The right opportunities, without the noise" if the section is ever longer.

**Checks:**
- Checkpoints: `[checkpoint] S15_close - pre-landing - 20261203-180410Z` and `[checkpoint] CAMPUSHIRE_FINAL - v2 carousel - 20261203-180526Z`.
- Review stills `exports\review_S15\landing_*.png` (18.0–24.8 s) and `landing_sheet.jpg`: clean cut from Institutions to the hero, smooth scroll.
- `CAMPUSHIRE_FINAL` rebuilt with `assemble-final.py --gain-db 2.3`. The diff against v2 shows only the S15 closing (BG navy + 3 panels → 1 landing clip).
- Readback: V1 46, V2 15, V3 9, V4 4, A1 40, all matching. 17 markers OK; 7267 frames; V1 gaps 0; offline 0; `validate_project_for_export` ready (same dead-air warning as before).
- Tooling: Premiere had closed during the checkpoint (recovery acknowledged, project reopened from its last save).
- **Export:** `E:\Adobe creation save\campusvid-assets\exports\CampusHire_demo_v3.mp4` (113.8 MB, same `YouTube 1080p HD.epr` preset; v1/v2 kept). mp4info: H.264 1920×1080, 7267 frames / 242.233 s = 30.0 fps; AAC stereo 48 kHz 317 kbps.
- **Not saved in AE:** After Effects closed before the project could be saved, so the `CONV_S15_landing` comp isn't in `campusvid-graphics.aep`. The rendered .mov is on disk and is what the edit uses. To rebuild it: import `footage\S15\landing_take03\` as a 30 fps sequence and render High Quality.

---

## Prompt 14 — landing scroll over the end card (2026-12-03) · done

**What changed:** the landing-page scroll now runs 9.6 s, from "this isn't just software" (3:52.63) to the end of the video (4:02.23). It replaces the 3 s `GFX_S16_EndCard`, so the video no longer ends on the logo card. It ends on "The right opportunities, without the noise" (drive cards) with the usual 10-frame fade-out.

**How:**
- `S15_close.json`: landing source moved one frame earlier, in/out 14–212 (was 15–213), so the continuation fits the take's 302 frames.
- `assemble-final.py`: new `LANDING_OVER_ENDCARD = True`. S16 (7177–7267) is the same landing media continuing at source 212–302. Set it to False to bring the end card back.
- Narration, markers (S16 marker still at 7177), every other scene and the length (7267 frames) are unchanged.

**Checks:**
- Checkpoint `[checkpoint] CAMPUSHIRE_FINAL - v3 landing + endcard - 20261203-181027Z`.
- `S15_close` and `CAMPUSHIRE_FINAL` re-imported with no new media items.
- Readback: V1 46, V2 15, V3 9, V4 4, A1 40, all matching; 17 markers OK; V1 tail (6979–7177, src 14–212) + (7177–7267, src 212–302).
- `validate_project_for_export` ready, offline 0.
- Stills `exports\review_S15\v4_end_*.png` / `v4_end_sheet.jpg`: continuous across 3:59.23.
- **Export:** `E:\Adobe creation save\campusvid-assets\exports\CampusHire_demo_v4.mp4` (117.4 MB, same preset; v1–v3 kept). mp4info: H.264 1920×1080, 7267 frames / 242.233 s = 30.0 fps; AAC stereo 48 kHz 317 kbps.

---

## Prompt 15 — end card removed + sound design (2026-12-03/04) · done

**1. End card removed.** `assemble-final.py` has `S16_MODE = "none"`: no S16 clip, no S16 marker, and the sequence ends on S15's last frame. **7177 frames = 3:59.23** (was 7267). The 10-frame fade-out moved onto the last frames of the S15 landing clip (keys clip-relative 187→197).
- The fade is picture-only (Opacity on V1); A1 has no fade.
- "Thank you" (aud-04 25.56 s → timeline 238.96 s, frame 7169) ends 8 frames before the end.
- WAV check: the last 0.26 s after the word sit at −37 dBFS RMS (room tone and the word's tail), so the word is never cut.
- Docs updated: PRODUCTION.md (length, end-card text no longer needed, ending), the script (length, S16 removed, open question 4 closed), and the scene table above (S16 struck).

**2. Sound design.** Cues live in `video/data/sfx-cues.json` (type, file, track, frame, length, gain, fade, what it marks). `assemble-final.py` reads it into A2–A4, so a rebuild keeps them.
- `build-xml.py` now supports `fade: [in, out]` on audio clips as Audio Levels keyframes.
- Files are imported from `sfx\` into the new bin **06 SFX** (click/tick/success/whoosh/swell/intro_sting). `outro_sting.wav` is not used.
- Tracks: A1 narration (unchanged, +2.3 dB as before), A2 clicks/ticks/success, A3 whooshes/swells, A4 intro sting.
- Gain: 0 dB everywhere except the optional landing-cut whoosh (−3 dB).
- Fades: 2-frame in/out on whoosh, swell and success.

**How the cues were synced:**
- **Clicks:** `video/tools/find-ripples.py` scans the source PNGs of every take in the final cut. It finds the capture cursor dot (round gold blob), then the first frame where the ring of pixels around a dot that has been still for 4 frames suddenly changes. Each hit was checked on before/after frame strips (`exportseview_sfxipple_strips.png`).
- **What the strips showed:** the page reacts to the click on that frame, and the gold ring itself only emerges from under the dot 2–3 frames later (the ripple starts at scale 0.6, smaller than the dot, and is semi-transparent). So each click sits on the frame the click takes effect, which is the frame the ripple is created.
- **Rejected candidates:** 1946, 2779, 2885, 2965, 3021, 5446 and 5701 were page changes without a ripple. The S05 inset approve (1595) is a small picture-in-picture, so it was left out.
- **S13 Approve:** the click frame (approvals_take01 src 176) is inside the cut, so its click goes on 5843, the first frame of the result.
- **Ticks:** frame-difference spikes in the mock-drive take (src 184, 236 → 3750, 3802).
- **Swells:** first frame of each Motion Scale ramp in `CAMPUSHIRE_FINAL.json` (carousel keys excluded).
- **Sting:** the gold mark in `GFX_S00_Open` stops changing at frame 21 (13,445 gold px at 20, 13,332 from 21 on), which is the sting's hit, so the sting starts at 0 unshifted. Measured silent (−69 dBFS) at 1.9–2.0 s, before the narration at frame 60.

| # | Frame | Time | Type | Track | Gain | Fades | Marks |
|---|---|---|---|---|---|---|---|
| 1 | 0 | 0:00.00 | intro_sting | A4 | +0 dB | — | S00 logo open: hit (sting frame 21) on frame 21, where the gold mark finishes landing (checked: mark size constant from frame 21) |
| 2 | 1102 | 0:36.73 | whoosh | A3 | +0 dB | 2/2 fr | dip into S05 (peak on the dip at 1111) |
| 3 | 1926 | 1:04.20 | click | A2 | +0 dB | — | S05 demo tour: 'Explore as student' (demo-tour_take01 src 74) |
| 4 | 1945 | 1:04.83 | whoosh | A3 | +0 dB | 2/2 fr | dip into S06 (peak on the dip at 1954) |
| 5 | 2324 | 1:17.47 | click | A2 | +0 dB | — | S06 connected accounts: 'Agree & connect' (connected-accounts_take02 src 199) |
| 6 | 2437 | 1:21.23 | swell | A3 | +0 dB | 2/2 fr | punch-in: first frame of the scale ramp, S06 skill-graph 'verified by' zoom |
| 7 | 2561 | 1:25.37 | click | A2 | +0 dB | — | S06 verification: 'Verify' (verification_take01 src 131) |
| 8 | 2975 | 1:39.17 | swell | A3 | +0 dB | 2/2 fr | punch-in: first frame of the scale ramp, S07 met/unmet zoom |
| 9 | 3381 | 1:52.70 | swell | A3 | +0 dB | 2/2 fr | punch-in: first frame of the scale ramp, S08 PostgreSQL step zoom |
| 10 | 3653 | 2:01.77 | click | A2 | +0 dB | — | S09 'Start mock drive' (mock-drive_take01 src 87) |
| 11 | 3750 | 2:05.00 | tick | A2 | +0 dB | — | S09 answer selected (mock-drive_take01 src 184) |
| 12 | 3802 | 2:06.73 | tick | A2 | +0 dB | — | S09 answer selected (mock-drive_take01 src 236) |
| 13 | 3888 | 2:09.60 | click | A2 | +0 dB | — | S09 'Submit' (mock-drive_take01 src 322) |
| 14 | 3891 | 2:09.70 | success | A2 | +0 dB | 2/2 fr | S09 report shown (appears 3888 with the Submit click; placed after the click clip) |
| 15 | 3926 | 2:10.87 | swell | A3 | +0 dB | 2/2 fr | punch-in: first frame of the scale ramp, S09 explanation zoom |
| 16 | 4175 | 2:19.17 | whoosh | A3 | +0 dB | 2/2 fr | dip into S10 (peak on the dip at 4184) |
| 17 | 4204 | 2:20.13 | click | A2 | +0 dB | — | S10 demo tour: 'Explore as TPO' (tpo-switch_take01 src 62) |
| 18 | 4628 | 2:34.27 | click | A2 | +0 dB | — | S10 'Create & assign' SQL workshop (interventions_take01 src 396) |
| 19 | 4658 | 2:35.27 | swell | A3 | +0 dB | 2/2 fr | punch-in: first frame of the scale ramp, S10 before/after 9→24 zoom |
| 20 | 4736 | 2:37.87 | swell | A3 | +0 dB | 2/2 fr | punch-in: first frame of the scale ramp, S11 Docker mapping zoom |
| 21 | 4911 | 2:43.70 | click | A2 | +0 dB | — | S11 'Approve' Docker mapping (skill-demand_take01 src 255) |
| 22 | 5385 | 2:59.50 | click | A2 | +0 dB | — | S12 'Create & assign' mentor group (mentor_take01 src 279) |
| 23 | 5634 | 3:07.80 | swell | A3 | +0 dB | 2/2 fr | punch-in: first frame of the scale ramp, S13 lateral-entry gap zoom |
| 24 | 5737 | 3:11.23 | click | A2 | +0 dB | — | S13 'Open review' (fairness_take01 src 421) |
| 25 | 5740 | 3:11.33 | success | A2 | +0 dB | 2/2 fr | S13 'Review case open' (appears 5737 with the click) |
| 26 | 5843 | 3:14.77 | click | A2 | +0 dB | — | S13 'Approve' (approvals_take01: click at src 176 is in the cut; first frame of the result, src 185) |
| 27 | 5846 | 3:14.87 | success | A2 | +0 dB | 2/2 fr | S13 'Approved' (appears 5843) |
| 28 | 5901 | 3:16.70 | click | A2 | +0 dB | — | S13 audit log 'Details' (audit_take01 src 148) |
| 29 | 5926 | 3:17.53 | whoosh | A3 | +0 dB | 2/2 fr | dip into S14 (peak on the dip at 5935) |
| 30 | 5967 | 3:18.90 | click | A2 | +0 dB | — | S14 'Read job description' (post-drive_take01 src 161) |
| 31 | 6113 | 3:23.77 | click | A2 | +0 dB | — | S14 Applications 'Promote students' (applications_take01 src 67) |
| 32 | 6295 | 3:29.83 | swell | A3 | +0 dB | 2/2 fr | punch-in: first frame of the scale ramp, S14 eligibility reasons zoom |
| 33 | 6421 | 3:34.03 | whoosh | A3 | +0 dB | 2/2 fr | dip into S15 (peak on the dip at 6430) |
| 34 | 6488 | 3:36.27 | whoosh | A3 | +0 dB | 2/2 fr | S15 carousel step 1, peak on its midpoint (S15 frame 67) |
| 35 | 6557 | 3:38.57 | whoosh | A3 | +0 dB | 2/2 fr | S15 carousel step 2, peak on its midpoint (S15 frame 136) |
| 36 | 6646 | 3:41.53 | swell | A3 | +0 dB | 2/2 fr | punch-in: first frame of the scale ramp, S15 Verified badge zoom |
| 37 | 6793 | 3:46.43 | click | A2 | +0 dB | — | S15 'Approve' (approve_take01 src 106) |
| 38 | 6796 | 3:46.53 | success | A2 | +0 dB | 2/2 fr | S15 'Approved' (appears 6794, the frame after the click) |
| 39 | 6970 | 3:52.33 | whoosh | A3 | -3 dB | 2/2 fr | cut from Institutions to the landing page (peak on the cut, 6979) |

**Deviations / skipped:**
- **Click and tick get no added fades.** They are 2.4 and 1.2 frames long, shorter than a 2-frame fade in plus out, and a fade-in would remove the transient. Both files already have 1 ms / 5 ms edge fades. The sting has its own fades.
- **Clip lengths:** click clips are declared 3 frames and ticks 2, rounding up the 2.4- and 1.2-frame files. Premiere accepted them and plays to the end of the file.
- **Click→success pairs:** the four pairs (S09 report, S13 review case, S13 approved, S15 approved) are 3 frames apart. That's the one exception to "one sound per 0.3 s", because the brief asks for both. Each success starts right after its click clip ends so they don't overlap on A2 (1–2 frames after the state appears).
- **Optional landing-cut whoosh:** used (6970, −3 dB). No sound on the landing scroll or the ending.
- **Not cued:** scrolls, cursor moves, the S05 inset approve, and the S07 role switch (no ripple).

**Checks:**
- Checkpoint `[checkpoint] CAMPUSHIRE_FINAL - v4 landing over S16, pre-SFX - 20261203-183622Z`.
- Readback (`readback_CAMPUSHIRE_FINAL_v5.xml`): V1 45, V2 15, V3 9, V4 4, A1 40, A2 21, A3 17, A4 1, all matching the spec. 16 markers OK; 7177 frames; level keyframes present (e.g. whoosh 1102: 0→1→1→0 at 0/2/16/18; the 6970 whoosh at 0.708 = −3 dB).
- `validate_project_for_export` ready; no gaps on any track (no silent tail); offline 0.
- `audit_timeline_health`: 0 errors. The 196 warnings are repeated-source on reused SFX (A2/A3), gaps on overlay tracks, the reused black filler and the old 1-frame A1 overlap; the earlier silent-end-card warnings are gone.
- **Loudness** (`loudness_check_v5.wav`): **−14.35 LUFS, −1.09 dBTP**, unchanged from before the SFX. The loudest true-peak windows are all narration.
- **Whisper** (local base.en, from the earlier session's venv, offline): every sentence is present, including "Thank you" at 238.48–239.08. The few slips ("manual cows", "vlogged", "Students based") are identical when the same windows are transcribed from the SFX-free `loudness_check_v1.wav`, so they are the model's, not masking by the SFX.
- **Not done:** no listening pass. Everything was checked by numbers, frames and transcripts only.
- **Export:** `E:\Adobe creation save\campusvid-assets\exports\CampusHire_demo_v5.mp4` (113.5 MB, `YouTube 1080p HD.epr`). It's named **v5** because v4 already existed (prompt 14, landing over the end card); v1–v4 are kept. mp4info: H.264 1920×1080, **7177 frames / 239.233 s = 30.0 fps**; AAC stereo 48 kHz 317 kbps.

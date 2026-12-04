# CampusHire video — prompt set

Run these **one at a time, in order**, each in a **new session** in this repo, with Premiere Pro open on `campusvid` (and After Effects open, started normally, for every prompt except 1 and 11: it renders graphics, captions and the .mov conversions). Premiere and the demo app are shared, so two sessions at once would collide.

Before prompt 1, check the decisions table in `video/PRODUCTION.md` §0.

Every prompt reads the same two files, so it starts with the full context:
`video/PRODUCTION.md` (rules, paths, names, look) and `video/campushire-video-script.md` (the approved script).
Each session logs its result in `video/progress.md`. If a prompt stops partway, rerun it: it picks up from the log.

| # | Prompt | Makes | Status |
|---|---|---|---|
| 1 | Setup, narration and pilot | bins, `VO_MASTER`, `timeline.json`, capture tool, a 10 s proof | done |
| 2 | Graphics kit (After Effects) | caption template, S0–S4 problem graphics, 4-tile card, stat card, end card | done |
| 3 | S5 Three innovations | `S05_innovations` (+ the S3 calendar shot) | done |
| 3b | Catch-up: convert S00–S05 to timeline files | specs for `S00_S04_problem`, `S05_innovations`, `VO_MASTER` | done (2026-12-03) |
| 4 | S6 Verified skill profile | `S06_skill_profile` | done (also wrote `build-xml.py` and the import recipe) |
| 5 | S7–S8 Target roles and learning path | `S07_S08_learning_path` | done |
| 6 | S9 Mock drive | `S09_mock_drive` | done |
| 7 | S10–S12 Officer intelligence | `S10_S12_officer` | done |
| 8 | S13 Agents and fairness | `S13_fairness` | done |
| 9 | S14 Drives montage | `S14_drives_montage` | done |
| 10 | S15 Close | `S15_close` | done (2026-12-03) |
| 11 | Final assembly, polish and export | `CAMPUSHIRE_FINAL`, the MP4 | done (2026-12-03) |

**Option 2 (chosen 2026-12-02):** every edit is written as a spec (`video/edits/<sequence>.json`), turned into a Final Cut Pro XML timeline file, and imported into `campusvid`. Prompts 2–3 built their sequences directly; 3b converts them. Rules: `video/PRODUCTION.md` §2.

---

## Prompt 1 — Setup, narration and pilot

```
We're making the CampusHire demo video. Read video/PRODUCTION.md and video/campushire-video-script.md first and follow them exactly.

This session: set everything up and prove the pipeline. Don't record or edit any real scene yet.

1. Check connections: verify_premiere_connection (Premiere should have campusvid.prproj open). Confirm the open project is E:\Adobe creation save\Pr\campusvid.prproj before changing anything.
2. Create the media workspace folders from PRODUCTION.md §1 and the Premiere bins from §2. Move the four aud clips into "01 Audio".
3. Extend video/tools/cut-plan.py so it writes video/data/timeline.json as described in PRODUCTION.md §3, applying the audio cuts in §0. Print the scene table and total; it should be about 3:58 with the open and end card.
4. Build the VO_MASTER sequence from timeline.json: every kept range placed back to back with the stated gaps, cut on word boundaries. Add a marker at every scene's start named with the scene id. Play back or export review audio to check no word is clipped at any cut; fix any that are.
5. Build the capture tool in video/capture/ (recorder module + one scene script per scene, as PRODUCTION.md §4 describes). Ask me before installing anything that isn't the playwright npm package.
6. Pilot: start the demo app, record 10 s of the student dashboard, import the PNG sequence with import_image_sequence into "02 Footage/PILOT", place it on a test sequence over 10 s of VO_MASTER, export 3 review frames and check them. Then delete the test sequence (keep VO_MASTER).
7. Save the project, checkpoint VO_MASTER, and write video/progress.md: what works, timings per scene, anything that failed and the workaround.

Stop and tell me if any tool family needed later (image sequence import, keyframes, export) does not work with this Premiere version.
```

---

## Prompt 2 — Graphics kit in After Effects

```
CampusHire video. Read video/PRODUCTION.md, video/campushire-video-script.md and video/progress.md first.

This session: build every motion graphic in After Effects (open, started normally), render them, and bring them into Premiere bin "03 Graphics". No app recording.

Make these comps in ae\campusvid-graphics.aep, styled per PRODUCTION.md §5, timed to the scene lengths in video/data/timeline.json:
- GFX_Caption: the reusable caption pill (text editable). Also render one test caption.
- GFX_S00_Open: logo build, 2 s.
- GFX_S01_Hook: three numbered cards sliding in, caption "3 problems".
- GFX_S02_Resume: a generic PDF resume filling with skills, each tagged "no proof", then the "56% employable" stat card with the source line from the narration. Generic content only, no real person.
- GFX_S03_TooLate: overlay for the calendar shot: "Docker" and "React" chips turning red, caption "Found out too late". (The calendar footage itself is recorded in prompt 3; build this as an overlay with alpha.)
- GFX_S04_Chaos: stylised spreadsheet and email threads multiplying, caption "Zero transparency".
- GFX_S05_Cards: three innovation cards that fill one by one, with empty frames where prompt 3 drops footage.
- GFX_S10_FourTiles: "Skills · Industry trends · Predictions · Agents".
- GFX_S16_EndCard: from PRODUCTION.md §0, 3 s.

Render each to renders\GFX_<name>\ as PNG sequences with alpha, import into Premiere "03 Graphics", and build S00_S04_problem (S0–S4 on one sequence, narration on A1 from VO_MASTER) with the graphics laid on the narration beats; S3 leaves V1 empty for the calendar shot. Export review frames, check them, save, log in video/progress.md.
```

---

## Prompt 3b — Catch-up: convert S00–S05 to timeline files

Skipped the first time; prompts 4–9 already wrote `build-xml.py` and found the import recipe, so this version only converts what prompts 2–3 built directly.

```
CampusHire video: catch-up for prompt 3b, which was skipped. Read video/PRODUCTION.md (especially §2 "How edits are made" and its "Recipe facts"), video/campushire-video-script.md and video/progress.md first. Don't record anything new and don't change S06–S14 or their specs.

Situation: prompts 4–9 built their scenes from specs with video/tools/build-xml.py (written in prompt 4). S00_S04_problem and S05_innovations (with its nested S05_inset_footage) were built directly in prompts 2–3, from PNG/TIFF image sequences that XML import reads as stills. VO_MASTER has no spec. The final assembly (prompt 11) needs every scene as a spec.

1. Check the connection, that E:\Adobe creation save\Pr\campusvid.prproj is open, and that After Effects is running with ae\campusvid-graphics.aep.
2. Read S00_S04_problem, S05_innovations and S05_inset_footage clip by clip (get_full_sequence_info), including scale/position keyframes, opacity and markers. Checkpoint all three.
3. Turn every image-sequence medium they use into a movie, following the recipe facts: GFX comps (S00_Open, S01_Hook, S02_Resume, S03_TooLate, S04_Chaos, S05_Cards) rendered from After Effects as .mov, with alpha where the comp has transparency (S03_TooLate, S05_Cards); the S03 calendar take and the four S05 takes (including the pre-cropped insets) wrapped in CONV_ comps and rendered as .mov. Before rendering GFX_S03_TooLate, check that its Docker/React chips sit on the calendar's first drive (the fix noted in progress.md); render the fixed version.
4. Write video/edits/S00_S04_problem.json and video/edits/S05_innovations.json that reproduce the current edits exactly, flattening S05_inset_footage into S05_innovations (insets at their scale and centres on V1 under GFX_S05_Cards on V3). Use build-xml.py as it is; extend it only if something can't be expressed, without changing how existing specs build.
5. Generate, inspect_fcpxml_interchange, import each as <name>_xml into_open_project, and compare with the originals: clip by clip (get_full_sequence_info) and review frames with export_frame every 2 s at the same times from both. Keep Premiere's active sequence on the one you are exporting.
6. When they match, checkpoint the originals, delete S00_S04_problem, S05_innovations and S05_inset_footage, rename the imports to the original names, move them to "04 Scenes" and remove duplicate items (keep anything still used).
7. Write video/edits/VO_MASTER.json from timeline.json (the narration as the spec format expresses it). Generate and import it as VO_MASTER_xml, check it against VO_MASTER piece by piece, then delete VO_MASTER_xml. Keep the original VO_MASTER sequence: it is the reference for the final alignment check.
8. Save both projects. Log in video/progress.md and set this prompt's row in video/PROMPTS.md to done.
Stop and tell me if a converted scene can't be made to match the original.
```

---

## Prompts 4–10 — one per scene group

Each uses the same steps; only the first paragraph changes. Paste the shared steps after the scene paragraph.

**Shared steps (paste after each scene paragraph below):**

```
Steps:
1. Read video/PRODUCTION.md (§2 "How edits are made"), video/campushire-video-script.md and video/progress.md. Take this scene's exact in/out, narration and visuals from the script and video/data/timeline.json.
2. Start the demo app if it isn't running. Write the scene's capture script in video/capture/scenes/ using the recorder, and record each shot the script lists, longer than needed, with the pacing rules in PRODUCTION.md §4.
3. Review every take from still frames before importing; retake anything with spinners, errors, dev overlays or half-loaded pages.
4. Bring the media in as PRODUCTION.md §2 says (into "02 Footage/<scene id>", 30 fps interpretation, any conversion the recipe needs). Make the scene's captions in After Effects from GFX_Caption, render them and import them into "03 Graphics".
5. Write the edit as video/edits/<sequence>.json: narration on A1 from the aud clips at this scene's ranges in timeline.json, footage on V1 cut to the narration beats, punch-ins as scale keyframes where the narration names something, captions on V2 with the script's caption text, graphics on V3. The sequence must be exactly the scene's duration.
6. Generate it with python video/tools/build-xml.py <sequence>, check it with inspect_fcpxml_interchange, import it with import_fcp_xml into_open_project, move the sequence into "04 Scenes" and remove duplicate items. Verify it against the spec with get_full_sequence_info.
7. Export review frames with export_frame (one every 2 s plus every caption) and check them against the script. To fix anything: change the spec, regenerate, delete the old sequence and import again. Never patch the timeline by hand.
8. Save. Append to video/progress.md: shots recorded, takes used, anything off-script and why.
Don't change other scenes' sequences, specs or footage.
```

**Prompt 3 — S5 Three innovations (and the S3 calendar shot)** — done; kept for the record
```
CampusHire video, scene S5 "Three innovations" (sequence S05_innovations). Record: Skill Evidence with a skill going from Claimed to Verified; Skill Demand with a job-description phrase mapped to a skill; a student's drive card with its eligibility reason; the demo-tour page with a click on "Explore as student". Place the three clips on V1 under GFX_S05_Cards (V3), scaled and positioned so each shows through its card's empty frame. Also record the Drive Calendar scrolling into placement season for S3 and place it on V1 of S00_S04_problem under GFX_S03_TooLate.
```

**Prompt 4 — S6 Verified skill profile**
```
CampusHire video, scene S6 "Verified skill profile" (sequence S06_skill_profile). As student: dashboard (1 s), Skill Graph with state badges and a zoom on "verified by" and "recheck by", Connected Accounts with a GitHub import shown as suggestions. As department admin: the Skill Verification queue approving one item (about 2 s). Captions: "Claimed → Observed → Verified", "Expires & rechecks".
```

**Prompt 5 — S7–S8 Target roles and learning path**
```
CampusHire video, scenes S7 "Target companies" and S8 "Learning path" (one sequence, S07_S08_learning_path). As student on Learning Path: switch the target role across three company roles so the "% of requirements met" changes each time, zoom on the met and unmet list; then the steps, highlighting the SQL step and its evidence tag. Caption for S8: "Every step = new evidence".
```

**Prompt 6 — S9 Mock drive**
```
CampusHire video, scene S9 "Mock drive" (sequence S09_mock_drive). As student on Self Assessment: Start mock drive, the timer running, two answers chosen quickly, Submit, the report by round and topic, a zoom on a weak topic's explanation and the link to the learning path. Caption: "6 months early".
```

**Prompt 7 — S10–S12 Officer intelligence**
```
CampusHire video, scenes S10 "Cohort skills", S11 "Industry trends", S12 "Predictions" (one sequence, S10_S12_officer). Switch to the TPO through the demo tour (1 s), then GFX_S10_FourTiles. Interventions: "Biggest cohort gaps", creating a SQL workshop, before/after figures (caption "Before vs after"). Skill Demand: "containerisation (Docker/K8s)" mapped to Docker, Approve, the rising Docker trend (caption "Officer approves every mapping"). Placement Forecast: department ranges with uncertainty, the baseline comparison (1 s), then creating a mentor group in Interventions (caption "Ranges, not labels"). Interventions is a department-admin page: switch roles where needed and keep the switch off-screen.
```

**Prompt 8 — S13 Agents and fairness**
```
CampusHire video, scene S13 "Agents and fairness" (sequence S13_fairness). As TPO: Fairness Monitoring, selection rates with sample sizes and a gap opening a review. As department admin: Approvals with an AI recommendation waiting, then Approve. As TPO: the Audit Log scrolling. Captions: "Human in the loop", "Logged".
```

**Prompt 9 — S14 Drives montage**
```
CampusHire video, scene S14 "Drives end to end" (sequence S14_drives_montage). This scene changes data: run npm run demo:reset, then npm run demo, before recording. If a demo server is already running on port 3000, ask me before stopping it. Shots, about 1.2 s each in the edit: Post Drive with a pasted job description and the JD reader filling suggestions; Central Drives assigning departments; a department drive's eligibility checklist; Applications and Promote students; the Placement tab; the TPO Placements page; Reports. End by holding 2 s on a student's drive card showing the eligibility reason in the app's own words. Fastest cuts of the video; no captions except a final "Every decision explained".
```

**Prompt 10 — S15 Close** — not done yet; run after 3b
```
CampusHire video, scene S15 "Close" (sequence S15_close). Record: the three dashboards (student, department admin, TPO) for a three-way split screen; a verified skill badge close-up; an Approve click in Approvals; the Institutions page timed to "multi-tenant". Build the split screen in Premiere with crop and position keyframes. GFX_S16_EndCard follows in the final assembly, not here.
```

---

## Prompt 11 — Final assembly, polish and export

```
CampusHire video, final assembly (timeline-file route). Read video/PRODUCTION.md, video/campushire-video-script.md, video/progress.md and video/data/timeline.json first. Every scene spec in video/edits/ should exist and be imported; if one is missing, stop and tell me which.

1. Write video/edits/CAMPUSHIRE_FINAL.json from the scene specs: every scene's clips shifted to its timeline.json start (flattened, not nested), the narration once on A1 from the VO_MASTER spec, GFX_S00_Open at 0 and GFX_S16_EndCard after S15 (with the final end-card text if PRODUCTION.md §0 has it), a 6-frame dip only between parts (PRODUCTION.md §5), a 10-frame fade in and out, markers S00–S16.
2. Generate video/xml/CAMPUSHIRE_FINAL.xml, check it, import it into_open_project, move it to "05 Master", remove duplicate items.
3. Check it clip by clip against the spec; every scene marker within 1 frame of the same marker in the original VO_MASTER sequence; no gaps in V1 (get_timeline_gaps); no offline media.
4. Audio: analyze_loudness on the sequence. Put the gain that brings the narration to -14 LUFS integrated, true peak below -1 dBTP, into the spec's audio level; regenerate, delete the previous import, import again and measure again.
5. Run audit_timeline_health and validate_project_for_export. Export review frames with export_frame every 5 s plus each scene start, and check them against the script.
6. Export H.264 MP4 1920×1080 30 fps, about 16 Mbps, AAC 320 kbps, to E:\Adobe creation save\campusvid-assets\exports\CampusHire_demo_v1.mp4. Verify the file (duration about 4:02, 1920×1080, 30 fps, audio present) with verify_delivery_file, or in Python if that tool needs ffprobe (blocked by Smart App Control).
7. Save. Write a final entry in video/progress.md with the export path, duration and anything I should look at, and send me the file location.
```

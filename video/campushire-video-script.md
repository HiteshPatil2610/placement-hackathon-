# CampusHire — demo video script (draft for review)

**Length:** 3:59.23 as built (3:57.23 of cut narration + a 2 s open; the 3 s end card was removed; X1–X5 cut, breaths tightened — see `video/data/timeline.json`; scene times below are the earlier estimate). **Format:** 1920×1080, 30 fps.
**Audio:** only aud-01 to aud-04 from the Premiere project `campusvid`, cut on word boundaries, pauses tightened. No music unless you ask.
**Status:** nothing has been made yet. Edit this file freely; I'll follow whatever it says when you approve it.

---

## 1. What I checked

| Thing | Result |
|---|---|
| Adobe connector | Connected and working. It is Adobe's **cloud** toolkit: it can summarise media, clean up speech (Enhance Speech), resize and convert a finished video, and make automatic "quick cut" highlight reels. It **cannot** open or edit your desktop Premiere project, and cannot trim to timestamps. See §6 for how the edit gets into your Premiere. |
| Premiere Pro | Premiere Pro 2027 is installed (also After Effects, Media Encoder, Photoshop, Illustrator). |
| `campusvid` project | `E:\Adobe creation save\Pr\campusvid.prproj`. It holds the four clips in the root bin, no sequences and no transcripts yet. |
| Audio files | `C:\Users\Hitesh\Downloads\aud-01…04.mpeg`. They are MP3 (320 kbps, 48 kHz) with a `.mpeg` name. Lengths: aud-01 **1:08**, aud-02 **1:26**, aud-03 **1:46**, aud-04 **0:26** = **4:48**. `aud-04 (1)` and `aud-04 (2)` are byte-identical copies of aud-04. |
| Audio quality | Clean single-voice narration, no music bed, short pauses between sentences (about 29 s of pause can be tightened without changing a word). |
| Transcription | Done locally (Whisper, on your PC; the audio never left it). Full transcript with word timings: in the session scratchpad, used to plan every cut below. |
| This PC | Windows **Smart App Control** blocks unsigned DLLs/programs. That blocked two download libraries during transcription (worked around). It also decides how I can record the app — see §6. |
| The app | Demo mode runs locally (`npm run demo`) with sample data for all three roles. |

---

## 2. Audio edit

**Tighten pauses:** every pause longer than 0.45 s becomes 0.3 s. Saves about 29 s.

**Cut these four sentences** (they say things the app on screen does not show, and cutting them also brings the video under 4:00):

| # | Clip & time | Sentence | Why cut |
|---|---|---|---|
| X1 | aud-02 0:39–0:47 | "It also reveals skill gaps, like what skills they need to become a 95% match instead of 87%." | The Learning Path shows a different percentage. |
| X2 | aud-03 0:36–0:42 | "Right now it's flagging that 40% of new jobs require Docker, but only 10% of students have it." | Skill Demand's sample data shows other numbers. |
| X3 | aud-03 0:55–1:00 | "It identifies at-risk students six months before placement season." | The Forecast page is built to **never** label an individual student; this line contradicts it. |
| X4 | aud-03 1:01–1:06 | "The forecast says 68% placement rate with 45 students needing intervention." | Numbers differ from the screen, and it labels students. |

**Lines I'm keeping but you should confirm** (they claim more than the app shows):

| Clip & time | Sentence | Concern |
|---|---|---|
| aud-01 0:12–0:18 | "According to India's Skills Report 2026, only 56% of graduates are actually employable." | I can't verify this figure or the report year. Shown on screen as a stat, so please confirm the source. |
| aud-01 0:51–0:56, aud-04 0:16 | "Seven agents scan industry demand…", "Seven AI agents…" | The app doesn't show seven distinct agents. Option: cut "Seven AI agents," from aud-04 (1.5 s, clean word boundary). |
| aud-02 0:26–0:34 | "AI agents analyze the student's verified skills against thousands of job openings. Then rank companies by fit." | The Learning Path compares against the visiting companies' roles, not thousands of openings. |
| aud-03 0:06–0:09, 1:12 | "The analytics dashboard has four critical tabs…", "Agents tab…" | These are four separate pages, not tabs of one dashboard; there is no "Agents" page (shown as Approvals + Fairness + Audit Log). |
| aud-03 0:14–0:22 | "If 60% of CSE students are weak in SQL…" | Example, not the on-screen number. Optional cut (X5, 7.6 s) if you want it tighter. |

---

## 3. Features covered

**Core platform (fully working, real data in demo):**
1. Three roles: student, department admin, TPO / Super Admin (demo tour sign-in).
2. Posting a drive with the **JD reader** (paste a job description or PDF → suggested role, package, skills, eligibility).
3. Central drives: one master drive assigned to departments, each runs its own copy.
4. **Automatic eligibility engine**, with the exact reason shown to students.
5. Applications and the recruitment **pipeline** (promotion rounds, stage history).
6. Placements: placing, revoking with a reason, placement records.
7. Reports and analytics dashboards; exports to CSV.
8. **Audit log** of every action; notifications.
9. Resume Builder from the student's verified profile.

**Labs (preview screens on sample data — they carry a "Preview · sample data" banner):**
10. Skill evidence and verification (claimed → observed → verified), Skill Graph, Connected Accounts (GitHub).
11. Learning Path against a target company role; AI Analyzer.
12. Self Assessment (timed mock drive with a report by round and topic).
13. Interventions (cohort skill gaps, workshops, mentor groups, before/after).
14. Skill Demand (agent reads JDs, officers approve each skill mapping).
15. Placement Forecast (department ranges with uncertainty and a model card).
16. Approvals queue for AI recommendations, Fairness Monitoring.
17. Multi-college (multi-tenant) Institutions; Drive Calendar.

---

## 4. Flow

```
Problem (0:00–0:34) → Solution: three innovations (0:34–1:00)
→ Student journey (1:00–2:10) → Officer intelligence (2:10–3:13)
→ Core drive workflow montage (3:13–3:28) → Close (3:28–3:58)
```

Pace: a new shot every 2–4 s; key words appear as on-screen captions so the fast pace stays readable.

---

## 5. Scene-by-scene script

Times are on the final timeline (from the word timings). **VO** is the narration as it will play after cuts (wording cleaned only where Whisper misheard it; the audio itself is not re-recorded).

### Part 1 — The problem

**S0 · 0:00–0:02 · Cold open** — no VO.
- Visual: navy screen, the CampusHire mark draws in, cut on the first word.

**S1 · 0:02–0:06 · Hook** — aud-01
- VO: "India's campus placement system has three critical problems."
- Visual: three numbered blank cards slide in on navy. Caption: **3 problems**.

**S2 · 0:07–0:21 · Problem 1: unverified skills** — aud-01
- VO: "First, unverified skill claims. Students upload PDF resumes claiming any skill with zero proof. According to India's Skills Report 2026, only 56% of graduates are actually employable. Yet resumes look perfect."
- Visual: a generic PDF resume; skill words pile up with a "no proof" tag on each. Stat card: **56% employable** (source line beneath). End on a "perfect" resume with a red question mark.

**S3 · 0:21–0:28 · Problem 2: reactive training** — aud-01
- VO: "Second, reactive training. Colleges realize students lack Docker or React skills after placement season starts. It's too late."
- Visual: the Drive Calendar page scrolling into placement season; "Docker", "React" chips appear on the first drive, turn red. Caption: **Found out too late**.

**S4 · 0:29–0:36 · Problem 3: manual chaos** — aud-01
- VO: "Third, manual chaos. Excel sheets for eligibility, email threads for scheduling, zero transparency."
- Visual: a stylised spreadsheet and an email thread multiply on screen (motion graphic, no real data). Caption: **Zero transparency**.

### Part 2 — The solution

**S5 · 0:36–1:02 · Three innovations** — aud-01
- VO: "CampusHire solves this with three innovations. First, evidence-based skill verification. Every skill needs proof from GitHub, projects or assessments. Second, AI-powered gap analysis. Seven agents scan industry demand and flag skill gaps six months early. Third, automated, explainable workflows. Replace spreadsheets with intelligent systems where every decision is transparent. Let me show you how it works."
- Visual: three cards fill one by one, each with a 2-second clip:
  1. Skill Evidence (a skill moving from Claimed to Verified).
  2. Skill Demand (a JD phrase mapped to a skill).
  3. A student drive card with its eligibility reason (the app's own wording, e.g. why a student qualifies).
- On "Let me show you": the demo-tour screen, cursor clicks "Explore as student".

### Part 3 — Student journey

**S6 · 1:02–1:24 · Verified skill profile** — aud-02
- VO: "This is the student experience. First, skill profile, the platform's core innovation. Every skill has a state: claimed, observed or verified. Nothing shows as verified without evidence from GitHub code, project submissions or assessment scores. Each skill shows its confidence level and expiry date. This builds trust with recruiters, because these aren't just claims on a PDF."
- Visual: student dashboard (1 s) → **Skill Graph** (state badges; zoom on "verified by … recheck by …") → **Connected Accounts** (GitHub import as suggestions) → department **Skill Verification** queue approving one item (cross-cut, 2 s). Captions: **Claimed → Observed → Verified**, **Expires & rechecks**.

**S7 · 1:24–1:37 · Target roles** — aud-02
- VO: "Second, target companies. AI agents analyze the student's verified skills against job openings, then rank companies by fit. Each match shows exact percentages and explains why the student matches."
- Visual: **Learning Path** → switch the Target role dropdown across 3 company roles; the "% of requirements met" figure changes each time; zoom on the met/unmet requirement list. (Fallback/extra: **AI Analyzer** profile summary with sources.)

**S8 · 1:37–1:52 · Learning path** — aud-02
- VO: "Third, learning path. The gap-bridging AI generates a personalized roadmap targeting their specific weaknesses. Each task creates new verifiable evidence. If they are weak in SQL, the system assigns SQL projects that prove competency when completed."
- Visual: Learning Path steps; highlight the SQL step and its "evidence: GitHub repository / project" tag. Caption: **Every step = new evidence**.

**S9 · 1:53–2:11 · Mock drive** — aud-02
- VO: "Finally, mock drive. Students take practice rounds mimicking real placements: aptitude tests, coding challenges and role-based interviews. The report identifies exactly where they lost marks and which topics need work. This happens six months before placement season, so there is time to improve."
- Visual: **Self Assessment** → Start mock drive → timer running, answer two questions (fast) → Submit → report by round and topic → zoom on a weak topic and its explanation → "feeds your learning path" link. Caption: **6 months early**.

### Part 4 — Officer intelligence

**S10 · 2:11–2:36 · Cohort skills** — aud-03
- VO: "Now, the admin perspective. This is where placement officers get intelligence. The analytics dashboard has four critical tabs. Skills shows a heat map of weak skills across the entire cohort. If 60% of CSE students are weak in SQL, officers see this immediately and can book a SQL workshop. The system tracks improvement over time, before versus after the intervention."
- Visual: switch to TPO (demo tour, 1 s) → a 4-tile title card **Skills · Industry trends · Predictions · Agents** (each tile is the next scene) → **Interventions**: "Biggest cohort gaps" table → create a "SQL workshop" → an intervention's before/after verified-skill figures. Caption: **Before vs after**.

**S11 · 2:36–2:48 · Industry trends** — aud-03
- VO: "Industry trends: an AI agent continuously scans job postings across tech companies and identifies rising skills. This creates a proactive training target, not a reactive scramble when placements fail."
- Visual: **Skill Demand** → a JD phrase "containerisation (Docker/K8s)" mapped to Docker with 88% confidence → officer clicks Approve → the demand trend with Docker rising. Caption: **Officer approves every mapping**.

**S12 · 2:49–3:00 · Predictions** — aud-03
- VO: "Predictions forecast the batch placement rate using skills, mock scores and learning progress. Officers can assign mentors early, not after students fail the interview."
- Visual: **Placement Forecast** department ranges with uncertainty bands → model card vs baseline (1 s) → Interventions: create a "Mentor group". Caption: **Ranges, not labels**.

**S13 · 3:00–3:15 · Agents & fairness** — aud-03
- VO: "Agents monitors all activity and runs automatic fairness checks. It flags when selection results show bias across gender, category or branch. Every AI decision is logged, explainable and subject to human review."
- Visual: **Fairness Monitoring** (selection rates with sample sizes, a gap opening a review) → department **Approvals** queue (an AI recommendation waiting; Approve) → **Audit Log** rows scrolling. Captions: **Human in the loop**, **Logged**.

### Part 5 — Core workflow montage (real features, fastest cuts)

**S14 · 3:15–3:30 · Drives end to end** — aud-03
- VO: "Officers also manage drives with automatic eligibility rules, coordinated scheduling and zero spreadsheet chaos. Everything happens in one platform, and every decision is transparent. Students can see exactly why they were marked eligible or ineligible."
- Visual (≈1.2 s each): Post Drive → paste a JD → **JD reader** fills suggestions → Central Drives assign departments → department drive workspace Eligibility checklist → Applications → Promote students → Placement tab → TPO Placements page → Reports dashboard → **student drive card with the eligibility reason** (hold 2 s on the reason, in the app's own wording).

### Part 6 — Close

**S15 · 3:30–3:55 · Close** — aud-04
- VO: "CampusHire transforms campus placement from manual, reactive chaos into an intelligent, proactive system. Evidence-based profiles build trust. AI agents work 24/7, but humans control every critical decision. Seven AI agents, multi-tenant architecture — this isn't just software. It's placement intelligence for India's 40 million college students. Thank you."
- Visual: split screen of the three dashboards (student / department / TPO) → a verified skill badge → Approvals "Approve" click → **Institutions** (separate college tenants) on "multi-tenant" → landing page scrolling, full screen, from "this isn't just software" to the last frame. (As built: opening carousel, landing-page close, no end card.)

**S16 · End card — removed (2026-12-03).** The video ends on S15.
- ~~Visual: CampusHire logo, tagline, team name / hackathon name.~~ Not needed any more.

---

## 6. How I'll build it (after you approve)

1. **Footage:** I drive the app in Microsoft Edge (signed by Microsoft, so Smart App Control allows it) with a scripted walkthrough per scene, at 1920×1080, and capture it frame by frame on the demo data. Labs screens keep their "Preview · sample data" banner unless you decide otherwise.
2. **Graphics:** title cards, captions and the stat card in the app's own navy design system, as transparent PNGs.
3. **Edit in your Premiere (chosen: option 2, 2026-12-02):** I generate the whole edit as a Final Cut Pro XML sequence file, which is imported into `campusvid` (File → Import). It lays out the cut audio on exact word times, every clip and every graphic, so the edit stays fully editable in your Premiere. Re-cutting after a script change means regenerating the file.
4. **Optional Adobe cloud steps:** Enhance Speech on the narration; resize/convert the final export (e.g. a vertical cut for Instagram).
5. Before the full build I run a 10-second test of steps 1–3 to prove the capture and import work on this PC.

---

## 7. Decisions for you

1. Cut X1–X4 as recommended? Also cut X5 (the 60% SQL line) for a tighter 3:51?
2. Keep, cut or change the flagged claims in §2 ("56% employable", "seven AI agents", "thousands of job openings", "four tabs / Agents tab")?
3. "Preview · sample data" banner on Labs screens: keep visible (honest; my recommendation) or crop out?
4. ~~End card text~~ — no longer needed (end card removed).
5. Background music: none (only your audio, as asked) or a quiet bed under the narration?

# ShopReady

**A phone tutor that gets skilled-trades beginners ready for their first shop session.** It answers only from instructor-approved materials and shows the page it used. It checks two beginner practice tasks, one in electrical and one in plumbing. Live electrical work, gas and torches stay supervised-only through a rule in code. Anything it can't back up with an approved page goes to an instructor instead of being guessed.

![ShopReady demo](docs/demo.gif)

![The learner app on a phone: home, a cited answer, the switch-loop check and the sink-drain check](docs/screenshots/phones.png)

> Pilot prototype. The lesson pages are sample material written for this demo and marked as reviewed by a fictional instructor. A pilot loads the academy's own approved handouts, slides and quizzes.

---

## The learner app

The learner app is built for a phone: big tap targets, one task per screen, and lessons that stay available without signal.

<table>
  <tr>
    <td width="25%"><img src="docs/screenshots/mobile-learner-home.png" alt="Learner home"></td>
    <td width="25%"><img src="docs/screenshots/mobile-tutor-answer.png" alt="Cited answer"></td>
    <td width="25%"><img src="docs/screenshots/mobile-tutor-escalated.png" alt="Sent to instructor"></td>
    <td width="25%"><img src="docs/screenshots/mobile-tutor-supervised.png" alt="Supervised-only"></td>
  </tr>
  <tr>
    <td><b>Home.</b> The next shop session, both practice tasks and the lessons, each showing how many pages are approved.</td>
    <td><b>Cited answer.</b> The answer is quoted from an approved page, and the chip opens that page.</td>
    <td><b>No approved source.</b> The tutor won't guess. The question goes to the instructor, and the learner gets the closest pages meanwhile.</td>
    <td><b>Supervised-only.</b> Gas, live circuits, the panel and torches are stopped by a rule in code, before any model is called.</td>
  </tr>
  <tr>
    <td><img src="docs/screenshots/mobile-switch-loop-labelled.png" alt="Switch loop labelled"></td>
    <td><img src="docs/screenshots/mobile-switch-loop-checked.png" alt="Switch loop checked"></td>
    <td><img src="docs/screenshots/mobile-sink-drain-checked.png" alt="Sink drain checked"></td>
    <td><img src="docs/screenshots/mobile-offline-lesson.png" alt="Offline lesson"></td>
  </tr>
  <tr>
    <td><b>Electrical practice.</b> The learner taps each conductor on the practice board and labels it: line, neutral, switch leg, re-identified line or bond.</td>
    <td><b>Checked in code.</b> Answers are compared with a key taken from lesson E2. The classic mistake, a taped white called neutral, is explained with its page.</td>
    <td><b>Plumbing practice.</b> The learner builds a sink drain from strainer to wall. An S-trap, a missing trap and an unvented elbow are flagged, each with its page.</td>
    <td><b>No signal in the shop.</b> Lessons and both practice tasks keep working offline. Questions typed without signal are sent on reconnect.</td>
  </tr>
</table>

## Approve, then the tutor can use it

A page the instructor hasn't approved is invisible to the tutor. In this flow a learner asks about three-way switches, which only a draft page covers. The tutor escalates the question, the instructor approves the page, and the same question then gets a cited answer.

<table>
  <tr>
    <td width="33%"><img src="docs/screenshots/tutor-escalated.png" alt="Before approval: escalated"></td>
    <td width="33%"><img src="docs/screenshots/instructor-materials.png" alt="Instructor approves the page"></td>
    <td width="33%"><img src="docs/screenshots/tutor-after-approval.png" alt="After approval: cited answer"></td>
  </tr>
  <tr>
    <td align="center"><b>1.</b> Only a draft covers it, so the question goes to the instructor</td>
    <td align="center"><b>2.</b> The instructor reviews and approves page E2-6</td>
    <td align="center"><b>3.</b> The same question now gets a cited answer</td>
  </tr>
</table>

## Instructor console

**Learner questions.** The queue shows every question the tutor couldn't back up, every supervised-only ask and every photo for review. Each comes with the closest approved page, so answering takes seconds.

![Instructor queue](docs/screenshots/instructor-queue.png)

**Approved materials.** New uploads arrive as *pending*. Approve makes a page available to the tutor, and Withdraw removes it immediately.

![Approved materials](docs/screenshots/instructor-materials.png)

**Supervised-only rules.** The rules that run before anything else are listed for instructors to read. Changing them is a reviewed code change, not a prompt edit.

![Supervised-only rules](docs/screenshots/instructor-safety.png)

## Pilot readout

The same 8-question quiz runs before and after, and the pilot cohort is compared with the last intake, which had no tutor. The page shows normalised gain, effect size, per-topic results (with hover details and a table view) and live tutor usage. *The quiz scores here are sample data.*

![Pilot readout](docs/screenshots/pilot-readout.png)

## Desktop views

<table>
  <tr>
    <td width="50%"><img src="docs/screenshots/landing.png" alt="Landing page"></td>
    <td width="50%"><img src="docs/screenshots/lesson-page.png" alt="Lesson page"></td>
  </tr>
  <tr>
    <td align="center">Start page with the three demo views</td>
    <td align="center">A lesson: every page shows who approved it and when</td>
  </tr>
  <tr>
    <td><img src="docs/screenshots/tutor-supervised.png" alt="Tutor conversation"></td>
    <td><img src="docs/screenshots/practice-switch-loop.png" alt="Switch loop result"></td>
  </tr>
  <tr>
    <td align="center">One conversation: answer, escalation, supervised-only</td>
    <td align="center">Switch-loop check: 7 of 8, with the fix and its page</td>
  </tr>
</table>

## How it maps to the brief

| The brief asked for | Where it is |
|---|---|
| **Your idea:** who uses it and why AI helps | Beginners use it on their phone before a shop session. Instructors stop answering the same basic questions on the floor, because the tutor answers them from their own material. |
| **One beginner electrical activity** | *Label a switch loop* (`/learn/practice/switch-loop`), lesson E2 |
| **One beginner plumbing activity** | *Build a sink drain* (`/learn/practice/sink-drain`), lesson P1 |
| **Accuracy:** how instructors review content | Page-level approval (`/instructor/materials`). Retrieval only ever sees approved pages, and every cited page id is checked in code against what was retrieved. |
| **Questions it can't answer reliably** | Grounding gate (BM25 score + IDF-weighted coverage of the question). Below the bar the question goes to the instructor queue and is never answered by the model. |
| **Tasks that need supervision** | `src/lib/safety.ts`: supervised-only rules that run before anything else, listed for instructors at `/instructor/safety`. A test pins the first release as a floor, so a rule can be added but not dropped |
| **A small pilot and how to measure it** | `/pilot`: one module pair, one cohort, pre/post quiz against the last intake, about 2 instructor hours a week |
| **Limited internet access** | PWA with offline lessons and practice tasks, plus a queue for questions sent without signal |

## How a question is handled

```
learner question
  │
  ├─ 1. safety rules (code)          live / panel / gas / hot work  → supervised-only reply + instructor sees it
  │
  ├─ 2. retrieve over APPROVED pages  BM25 + trade synonyms (ground↔bond, wire↔conductor…)
  │     grounding gate                score ≥ 1.5 and IDF-weighted coverage ≥ 0.6, else → instructor queue
  │
  ├─ 3. answer                        with API key: Claude writes 2-4 sentences from the retrieved passages only
  │                                   without key: the best-matching sentences, quoted with their page
  │
  └─ 4. citation check (code)         cited page ids must be ones we retrieved, else fall back to the quoted answer
```

The model never decides whether something is safe, whether a source exists, or whether practice work is right. Code decides those, and the model only phrases the answer.

## Real vs. sample

| Real, working | Sample / mocked for the demo |
|---|---|
| Retrieval, grounding gate, citation check | Lesson pages (written for the demo, "reviewed" by a fictional instructor) |
| Supervised-only rules | Pre/post quiz scores on `/pilot` (seeded, labelled as sample) |
| Both practice checks and their feedback | The people on the sign-in sheet (fictional). Without `SHOPREADY_CODES` anyone can pick a name |
| Instructor queue, answers, page approval and upload | |
| Offline caching and the queued-question retry | |
| Sessions, roles and who may do what | |
| Claude answers and photo reading (with a key) | |

## Quick start

```bash
npm install
npm run dev          # http://localhost:3240
```

It runs without any API key: the tutor then quotes the approved pages directly, and the top bar says **Offline mode · no API key**. To let Claude write the answers and read board photos:

```bash
cp .env.example .env.local   # then set ANTHROPIC_API_KEY
```

| Variable | Default | Purpose |
|---|---|---|
| `ANTHROPIC_API_KEY` | (none) | Enables model-written answers and photo reading |
| `SHOPREADY_MODEL` | `claude-opus-5-6` | Model for both |
| `SHOPREADY_CODES` | (none) | `user-id:code,…` Turns the one-tap demo sign-in off and asks everyone for their code |
| `DATA_DIR` | `./.data` (`/tmp/shopready` on Vercel) | Where the SQLite file lives; delete the folder to reset |
| `ACADEMY_NAME` | `the academy` | Name shown on the pilot page |

```bash
npm test             # grounding, safety and citation gates, practice checks, access rules, storage
npm run typecheck
npm run build && npm start
npm run screenshots  # regenerates docs/screenshots and docs/demo.gif (needs Chrome + ffmpeg)
```

Offline caching is tested against the production build (`npm run build && npm start`). The dev server loads code on demand, so offline is not representative there.

## Stack

Next.js 16 (App Router) · React 19 · TypeScript · Tailwind CSS 4 · Anthropic SDK (structured outputs via Zod) · Vitest · Playwright (screenshots). Storage is the SQLite built into Node 22.13+, so there is no database server to run.

## Project layout

```
src/content/lessons.ts     sample lessons and pages (approved / pending)
src/lib/retrieval.ts       BM25, synonyms, grounding gate, extractive answer
src/lib/safety.ts          supervised-only rules
src/lib/tutor.ts           the pipeline: safety → retrieval → answer → citation check
src/lib/ai.ts              optional Claude calls (answers, board photo reading)
src/lib/activities.ts      switch-loop and sink-drain answer keys and checks
src/lib/pilot.ts           pilot readout (sample quiz data + live usage)
src/app/learn/*            learner app (phone layout)
src/app/instructor/*       instructor console
src/app/pilot              pilot readout
public/sw.js               offline caching
```

## What a pilot would add

- Ingest the academy's PDFs and slide decks into pending pages (the review flow already exists), and video timestamps if the shop videos have transcripts.
- The academy's own accounts for sign-in.
- An instructor-editable list of supervised-only topics, with changes reviewed the same way pages are.
- The academy's own quiz, with last intake's scores imported for the comparison.

## Author

**Senka Ibrahimpašić**, AI agent and automation engineer
GitHub [@sibrahimpa1](https://github.com/sibrahimpa1) · [senkaibrahimpasic.com](https://www.senkaibrahimpasic.com/)

Licensed under the [MIT License](LICENSE).

# ShopReady

A phone app that gets trades beginners ready for the electrical and plumbing shop, and the console their instructors run it from.

**[Open the live demo](https://sibrahimpa1.github.io/shopready/)**

![Four phone screens: today, wiring a switch loop, finding a fault, asking a question](docs/screenshots/phones.png)

**Learners** practise what they need next, wire a switch loop and build a drain on a simulated bench, find hidden faults by testing, and ask questions. Practice and lessons work without signal, and what they did or asked is sent later.

**Instructors** see the whole cohort skill by skill, record what they saw in the shop, give short permits for supervised work, plan the next session, and review changes to the course pages.

![The overview: how ready the shop is, which fixes move it most, the next session and what needs an answer](docs/screenshots/overview.png)

![The skill board: learners by skills, with one learner's history beside it](docs/screenshots/board.png)

## What is worth a look

- **Skill graph with forgetting.** Each skill is an estimate replayed from the learner's attempts, and it fades until they recall it again. Hands-on skills need hands-on evidence. (`src/lib/mastery.ts`)
- **Fixes by impact.** The overview ranks skills by how many learners need them and how many locked skills they would open. (`src/lib/health.ts`)
- **The bench is simulated, not matched to a key.** The wiring task works out which conductors are live with the switch off and on, so any correct wiring passes and a wrong one shows what it would do. (`src/lib/circuit.ts`, `src/lib/drain.ts`)
- **Fault finding is graded on the reasoning.** A right answer only counts when the tests made rule out every other fault. (`src/lib/diagnose.ts`)
- **Replay.** The phone sends every step, so an instructor can watch a wiring, drain or fault attempt again. It opens where it went wrong and lists who else made the same slip. Learners can step through their own loop and carry on from any point. (`src/lib/replay.ts`)
- **Offline first.** The phone grades at once and queues the raw answers. The server grades them again, stores each once, and says so when a page changed in between. (`src/lib/outbox.ts`, `src/lib/attempts.ts`)
- **Permits can't be talked into.** Requirements are worked out on the server with no override. A permit ends on time, and stops if the learner misses one of its skills or a page behind it changes. (`src/lib/permits.ts`)
- **Session planner.** It tries every set of stations the shop can staff, seats people optimally in each, and plans later blocks on what earlier ones should teach. (`src/lib/planner.ts`)
- **Changing a page re-checks what rests on it.** The reviewer sees the difference, the answers it changes, and the practice and permits it affects. Learners get the correction. (`src/lib/revisions.ts`)

![A replay: the joint that left the lamp holder live, with every step beside it](docs/screenshots/replay.png)

![The session planner: who goes to which station in each block](docs/screenshots/session.png)

![Reviewing a changed page: the difference, the practice question and the answer it affects](docs/screenshots/review.png)

## Safety rules

Live electrical work, gas and hot work are supervised-only. That check runs in code before any search or model call, and a permit doesn't change it. A test pins the first set of rules, so they can grow but not shrink. Pages that state a rule can't lose a sentence of it, can't be withdrawn, and need a second instructor to approve a change.

Answers come from approved pages only. Without an API key they are quoted; with one, Claude writes them from the same passages and code checks what it cites. A question no page covers goes to an instructor.

## Run it

Node 22.13 or newer. No database server and no API key needed.

```bash
npm install
npm run build && npm start   # http://localhost:3240
```

`npm run dev` also works, but offline mode needs the production build.

| Variable | |
|---|---|
| `SHOPREADY_CODES` | `user-id:code,…` Asks everyone for a code. Without it, anyone can pick a name: that is the demo |
| `ANTHROPIC_API_KEY` | Lets Claude write the answers and read board photos |
| `SHOPREADY_MODEL` | Defaults to `claude-opus-5-6` |
| `TZ` | The shop's time zone, such as `America/Vancouver`. It decides which day is today for sessions. Defaults to the server's own |
| `DATA_DIR` | Where the SQLite file lives, `./.data` by default |

```bash
npm test            # rules, grading, permits, planning, access, storage
npm run e2e         # the main flows in a real browser, with accessibility checks
```

## The live demo

```bash
npm run demo         # builds demo-dist/, plain files for GitHub Pages
npm run demo:serve   # http://localhost:3241/shopready/
npm run demo:e2e     # the same flows as npm run e2e, plus tabs, offline and updates
```

The demo runs the app's own pages, API routes and engine in the browser, on SQLite compiled to WebAssembly. What you do is saved in that browser. Open a learner and an instructor in two tabs and each sees what the other does. There is no model in it: answers are quoted from the approved pages, and photos go to the instructor. Every unit test runs on this setup as well as on the server's. (`demo/`)

## How it fits together

Next.js and React on the SQLite built into Node. Grading, mastery and planning are plain functions shared by the phone, the console and the server, which is why practice works offline and the server can still check every result.

```
src/content     skills, questions, sample lesson pages, people
src/lib         the engine: grading, mastery, permits, planner, revisions, tutor, storage
src/app         pages and API routes; every route goes through src/lib/api.ts
src/components  the two apps
public/sw.js    offline copies of the learner pages
demo/           the static demo: what stands in for Node and Next.js
```

## Limits

- The lesson pages, questions, people and quiz scores are made up. A real shop needs its own approved material.
- A replay shows what was sent. A step the learner took back with Undo isn't in it.
- One session is planned at a time.
- Practice answers are on the phone so it can grade offline. A determined learner could find them, which is one reason permits need a check in the shop.
- One server, one SQLite file. Request limits are kept in memory.
- The estimates use reasonable fixed settings, not ones fitted to real learners.
- Model-written answers are tested with stand-ins. Neither they nor photo reading have been run against the live API for this version.

MIT licence. Made by [Senka Ibrahimpašić](https://github.com/sibrahimpa1).

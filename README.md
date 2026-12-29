# ApplyKit

A job posting goes in. A tailored application kit comes out: a cover note, the order to put your resume lines in, a skills line, and answers to the screening questions that posting actually asks. Every sentence in the kit traces back to a line on the resume it came from.

Built as the working MVP for the MySivi Entrepreneur-in-Residence assignment (Dec 2026).

Live: https://adarsh-reddy-y.github.io/applykit/

## Why this, and not an auto-applier

The obvious version of this product is a Chrome extension that fills in LinkedIn's Easy Apply and submits for you. It is also the version that makes the problem worse: it raises the volume of applications without raising their quality, it breaks LinkedIn's terms, and the letters it produces are the ones recruiters have learned to skip.

The part of the job that is actually hard is not the clicking. It is knowing which four lines of your resume this particular posting cares about, and being able to defend every sentence you send. So ApplyKit does that part, and leaves submission with the candidate.

The design constraint follows from that: **the engine may not invent.** It selects, orders and quotes resume lines. Anything the posting asks for that no resume line supports is reported as a gap, not written around. That is a product position, not a limitation: a kit you can defend in the interview is worth more than a letter that reads well and falls apart when someone asks about it.

## How it works

```
posting text ──► parse ──► requirements (must / responsibility / nice-to-have)
                             │
resume (structured) ──► atoms (bullets, projects, positions, education, skills)
                             │
                             ▼
                      match: skills + lexical overlap, per requirement
                             │
              ┌──────────────┼───────────────┐
              ▼              ▼               ▼
          fit score      cover note      gaps & flags
        (smoothed)    (quotes atoms)   (named, not hidden)
```

- **`src/lexicon.js`** - 26 canonical skills with the phrases postings and resumes actually use, plus a stopword list for lexical matching.
- **`src/resume.js`** - the demo resume as structured data. Every bullet is verbatim from the PDF.
- **`src/engine.js`** - parsing, matching, scoring and composition. Pure functions, no I/O, no model calls.
- **`src/samples.js`** - three real postings, fetched 29 Dec 2026, stored verbatim so the demo runs offline and reproduces exactly.
- **`src/app.js`** - the UI. Plain ES modules, no build step, no dependencies.

Three deliberate choices in the scoring:

1. **Responsibilities count, at lower weight.** A posting's "what you'll do" bullets are where the real skills usually sit (the Definitive Healthcare posting puts Python and SQL there), so they score, but they cannot carry a kit on their own.
2. **Small-sample smoothing.** A posting with two checkable lines and two matches does not score 100. One and a half pseudo-requirements at 50% keep thin postings honest.
3. **"Unscored" is not "missing".** A line like "comfortable in a fast-paced startup environment" is a real thing to assess, but no resume can prove it. It is marked unscored and left out of the fit score rather than counted as a gap.

## Honesty guards

`test/engine.test.mjs` enforces the product claim rather than trusting it:

- every cited source id must exist on the resume;
- no number may appear in the kit that is not already in the resume, the posting, or the candidate's own profile answers;
- a requirement written for enrolled students must come out as a gap, not as covered;
- the same posting must produce a byte-identical kit on a second run.

```
node --test test/engine.test.mjs
```

## Run it

No build, no dependencies, no keys:

```
python3 -m http.server 8000
# open http://localhost:8000
```

## What it does not do yet

- **It does not submit anything.** The kit is copied or downloaded and the candidate sends it. That is the deliberate scope cut, not an oversight.
- **Parsing is rule-based.** It handles the structure real postings use (headings, bullets, "is a must" buried in prose), and it degrades to a flat requirement list when a posting has no structure at all. It will misread a badly formatted posting; the Fit tab shows exactly what it read, so the failure is visible instead of silent.
- **No LLM in the loop.** That keeps it deterministic and free, and it removes the failure mode this product exists to avoid. The next step is an optional rewrite pass that must keep the same citation contract: a model may rephrase a cited line, never introduce one.
- **One resume, one candidate.** Multi-resume and history are the obvious next features; the demo deliberately stays on the single path so the whole thing is inspectable in one sitting.
- **No accounts, no storage.** The profile lives in `localStorage`.

## Demo data

| Posting | Source |
| --- | --- |
| RZR Global - Associate Analyst | https://job-boards.greenhouse.io/rzr/jobs/4383242009 |
| Definitive Healthcare - Analyst | https://job-boards.greenhouse.io/definitivehcindia/jobs/6222293004 |
| Omozing - Associate Product Management Intern | https://www.omozing.com/associate-product-management-intern-jd/ |

Resume: Y Adarsh Reddy, B.Tech, IIT Hyderabad 2026 (the PDF submitted with the demo applications).

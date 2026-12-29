# ApplyKit — product thesis

**One line.** A tailored application kit for any job posting: the note, the resume lines this posting cares about in order, the answers to its screening questions — and every sentence traceable to a line on your own resume.

## The problem

Applying is a volume game with a quality tax. A fresher in India sends dozens of applications a month, and each needs a slightly different letter, a different resume order, a different set of screening answers. The work is repetitive but not trivial: you have to work out which four lines of your resume this posting cares about, then write something you can defend in an interview.

AI made sending cheap, so everyone sends more, so recruiters read less. A generic letter is now worse than no letter, and a fabricated one is a trap that springs in the interview. The candidate is stuck between two hours per application and sounding like everyone else.

## Who has it

Freshers and career-switchers applying to 20+ roles a month, plus the placement cells that coach them. They already pay for aptitude prep, resume reviews and LinkedIn Premium. They are not short of advice; they are short of a finished artifact.

## What exists, and why it fails

- **A chat model with a prompt.** Fluent, fast, unaccountable. It invents metrics, titles and tools, and nothing checks the output against the resume. The failure is silent until the interview.
- **Auto-appliers.** They optimise volume, break the platform's terms, and produce the generic text recruiters skip. More applications, lower average quality.
- **ATS keyword checkers.** A match percentage, and nothing about what to send.
- **Resume builders.** Template work; no per-posting judgement.

The gap is not "write my cover letter". It is: produce the artifact the candidate actually sends, from their own material, and be honest about what is missing.

## The wedge

**Grounded tailoring.** Every generated line carries the resume line it came from. A requirement with no supporting line is reported as a gap, not written around. The engine is deterministic — no model call — so it cannot invent a claim about you. That buys three things the alternatives cannot:

1. **Trust.** You can check the kit before sending and defend every sentence after.
2. **Speed.** Instant and free, because the work is matching, not generating.
3. **A second product for free.** The same match yields a fit score, which tells you which postings to skip. For someone applying to 40 roles, the skip decision may be worth more than the letter.

## How it could make money

- **Consumer subscription.** Free at 3 kits a month; ₹199/month unlimited or ₹99 for ten. India is price-sensitive, so the paid tier sells time saved, not volume. Cheap to run: no inference cost.
- **Colleges and placement cells.** Per-student seats. They already buy aptitude prep, and their metric is placement rate, which this improves. Faster revenue path in India, and the first sales conversation I would have.
- **Employers, later and last.** Verified candidate evidence is valuable on the hiring side, but selling it there conflicts with the candidate's interest. Only once the candidate side has trust to spend.

## What I would test in week one

Twenty freshers, three real postings each, one week.

| Measure | Bar | What it tells you |
| --- | --- | --- |
| Time per application | under 5 min | Whether the kit removes real work |
| Keep rate: kit lines sent unedited | above 50% | Whether the tailoring is good enough. Below this the wedge fails on quality, not marketing |
| Callbacks vs their last 10 generic applications | any lift | Slow and noisy, so it runs alongside rather than as the gate |
| "Would you send this without checking every line?" | yes from most | Whether the provenance claim is felt or only displayed |

If keep rate is high but callbacks do not move in three weeks, the letter is not the bottleneck and the product should pivot to the fit-and-skip decision, which is cheaper to prove.

## What would kill it

**Commoditisation** — a frontier lab ships "tailor my resume" as a button; the defence is the citation contract and the resume data model, which a generic model does not have. **Demand, not quality** — if there are too few entry-level roles, better letters move nothing. The week-one callback measure exists to find that out early rather than after a build.

## What I built in the two days

A working app, not a mock: three real postings, the real resume, and eight tests that enforce the honesty claim (no invented numbers, every citation resolves, the same posting always produces the same kit). No dependencies, no build step, no API keys.

Live: adarsh-reddy-y.github.io/applykit · Source: github.com/adarsh-reddy-y/applykit

**Why this brief over the other two.** The expense app cannot be demoed honestly in two days — its value sits in OS-level message access and a categorisation model, and a web shell would be a mock. The AI companion is judged on taste, and a weekend version has no defensible wedge. This one has a real user I could sit with: me, applying to sixty-odd roles in three months, with the spreadsheet to prove it.

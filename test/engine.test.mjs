// Engine tests. Run with: node --test test/
//
// The first two tests are the ones that matter: the kit may only be built from
// real resume lines, and it may never carry a number the resume or the posting
// did not already contain.

import test from 'node:test';
import assert from 'node:assert/strict';

import { buildKit, parsePosting, condense, fitScore, matchRequirements, indexAtoms } from '../src/engine.js';
import { resume, atomsOf } from '../src/resume.js';
import { samples } from '../src/samples.js';

const profile = {
  location: 'Bengaluru',
  noticePeriod: 'Immediate',
  expectedCtc: 'Rs 6 LPA',
  yearsExperience: '0 years, plus a 2-month internship',
  relocation: 'Bengaluru only',
  workMode: 'In office',
  shifts: 'Yes',
  sixDayWeek: 'Yes',
  sqlComfort: 'Comfortable',
  closing: "I'm a 2026 IIT Hyderabad graduate, based in Bengaluru, and can join immediately.",
};

const build = (i) => buildKit({ postingText: samples[i].text, meta: samples[i], resumeData: resume, profile });
const atomIds = new Set(atomsOf(resume).map((a) => a.id));

test('every sample posting parses into requirements with a title and company', () => {
  for (const s of samples) {
    const parsed = parsePosting(s.text, s);
    assert.ok(parsed.requirements.length >= 3, `${s.company}: expected requirements`);
    assert.equal(parsed.title, s.title);
    assert.equal(parsed.company, s.company);
  }
});

test('every generated sentence cites resume lines that exist', () => {
  for (let i = 0; i < samples.length; i++) {
    const kit = build(i);
    const ids = [
      ...kit.coverNote.sentences.flatMap((s) => s.sources),
      ...kit.coverNote.bullets.map((b) => b.atomId),
      ...kit.answers.filter((a) => a.source !== 'profile').map((a) => a.source),
    ];
    assert.ok(ids.length > 0, `${samples[i].company}: kit should cite something`);
    for (const id of ids) {
      assert.ok(atomIds.has(id), `unknown atom id ${id} in ${samples[i].company} kit`);
    }
  }
});

test('the kit introduces no number the resume and posting did not already contain', () => {
  const numbers = (s) => (String(s).match(/\d[\d,.]*/g) || []).map((n) => n.replace(/[,.]$/, ''));
  for (let i = 0; i < samples.length; i++) {
    const kit = build(i);
    const allowed = new Set([...numbers(samples[i].text)]);
    for (const a of kit.atoms) for (const n of numbers(a.text)) allowed.add(n);
    // Standing profile answers are the candidate's own words, so their numbers
    // (expected CTC, graduation year) are allowed too.
    for (const v of Object.values(profile)) for (const n of numbers(v)) allowed.add(n);

    const generated = [
      ...kit.coverNote.sentences.map((s) => s.text),
      ...kit.coverNote.bullets.map((b) => b.text),
      kit.coverNote.closing,
    ].join(' ');

    for (const n of numbers(generated)) {
      assert.ok(allowed.has(n), `${samples[i].company}: invented number "${n}" in kit`);
    }
  }
});

test('a posting written for enrolled students is reported as a gap, not covered', () => {
  const kit = build(2); // Omozing APM intern
  const studentReq = kit.matched.find((r) => /currently pursuing/i.test(r.text));
  assert.ok(studentReq, 'expected the student-only requirement to be parsed');
  assert.equal(studentReq.coverage, 'none');
  assert.ok(kit.gaps.some((g) => /currently pursuing/i.test(g.requirement)));
  assert.ok(kit.flags.some((f) => /currently enrolled/i.test(f.text)));
});

test('a requirement with no supporting line is a gap, and is not counted as covered', () => {
  const kit = build(1); // Definitive Healthcare, OOPS concepts
  const oops = kit.matched.find((r) => /OOPS/i.test(r.text));
  assert.ok(oops, 'expected the OOPS requirement to be parsed');
  assert.notEqual(oops.coverage, 'covered');
});

test('fit scores stay in range and thin postings are not scored as perfect', () => {
  const thin = parsePosting('- Python\n- SQL', { title: 'Analyst', company: 'Thin Co' });
  const matched = matchRequirements(thin, indexAtoms(atomsOf(resume)));
  const fit = fitScore(matched, thin);
  assert.ok(fit.score >= 0 && fit.score <= 100);
  assert.equal(fit.confidence, 'low');
  assert.ok(fit.score < 95, `thin posting scored ${fit.score}`);
});

test('condense keeps numbers and never grows a line', () => {
  const text = resume.experience[0].bullets[0].text;
  const out = condense(text, 12);
  assert.ok(out.length <= text.length);
  assert.match(out, /80%/);
});

test('building the same kit twice gives identical output', () => {
  const a = build(0);
  const b = build(0);
  assert.deepEqual(JSON.parse(JSON.stringify(a)), JSON.parse(JSON.stringify(b)));
});

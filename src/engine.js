// ApplyKit engine.
//
// Input: a job posting (plain text) + a structured resume + a profile of
// standing answers.
// Output: a kit whose every generated sentence carries the resume atom ids it
// came from, so a candidate can check the work before sending it.
//
// Design rule: this file never invents a claim. It selects resume atoms,
// quotes them, orders them and joins them with connective text. Anything the
// posting asks for that no atom supports is reported as a gap instead of being
// papered over.

import { detectSkills, contentTokens, stem, SKILL_LABEL } from './lexicon.js';
import { atomsOf, KIND_LABEL } from './resume.js';

const COVERED = 0.5;
const PARTIAL = 0.28;

// Skills that say little on their own: a requirement resting only on these is
// real, but it should not be the headline of a cover note.
const GENERIC = new Set(['analytics', 'comms', 'stakeholder', 'ownership', 'degree', 'agile', 'metrics']);

// ---------------------------------------------------------------- parsing ---

const SECTION_PATTERNS = [
  { kind: 'responsibilities', re: /(what (you.?ll|will you|you can) do|responsibilit|the role|day to day|your job|key duties)/i },
  { kind: 'must', re: /(what (we.?re|are we) looking for|requirements|qualifications|you.?ll need|must have|who you are|skills (and|&) experience|what you bring|about you|technical skill)/i },
  { kind: 'nice', re: /(nice to have|bonus|good to have|preferred|desirable|extra credit)/i },
  { kind: 'ignore', re: /(benefit|perks|why join|about (us|the company)|how to apply|equal opportunity|our values|interview process)/i },
];

const NICE_PREFIX = /^(plus|bonus|nice to have|good to have|preferred)\b[:\s]*/i;
// Structured metadata that boards print as bullets. Not requirements.
const METADATA = /^(company|location|department|published|job id|employment type|seniority|salary|experience level|team|function|workplace type)\s*:/i;
// Postings written for students who are still enrolled.
const STUDENT_ONLY = /currently pursuing|currently enrolled|final.year student|students? only/i;
const REQUIREMENT_CUE = /(experience|skills?|skill set|proficien|comfortable|familiar|ability|knowledge|degree|years?|exposure|must|required|recommended|understanding|versed|responsible for)/i;

const BULLET_RE = /^\s*([-–•*]\s+|\d+[.)]\s+)/;

// A markdown bullet, including the tight "-Text" form boards sometimes emit.
// Bold markers ("**Heading**") are headings, not bullets.
export function isBullet(line) {
  return BULLET_RE.test(line) || /^[-–•](?=\S)/.test(line);
}

function splitSentences(line) {
  return line.split(/(?<=[.!?])\s+/).map((x) => x.trim()).filter(Boolean);
}

export function clean(line) {
  return line
    .replace(/\*\*/g, '')
    .replace(/^[#\s]+/, '')
    .replace(/^[-–•]\s*/, '')
    .replace(/^\d+[.)]\s+/, '')
    .trim();
}

export function sectionFor(line) {
  if (line.length > 90 || line.endsWith('.')) return null;
  for (const p of SECTION_PATTERNS) {
    if (p.re.test(line)) return p.kind;
  }
  return null;
}

export function parsePosting(text, meta = {}) {
  const lines = (text || '').split(/\r?\n/);
  // When a posting has recognisable headings, anything before the first one is
  // company blurb and is ignored. When it has none, the whole text is treated
  // as one requirements list.
  const hasHeadings = lines.some((l) => sectionFor(clean(l)));
  let section = hasHeadings ? 'ignore' : 'must';
  const requirements = [];
  const seen = new Set();

  const push = (raw, bucketHint) => {
    if (METADATA.test(clean(raw))) return;
    const body = clean(raw).replace(NICE_PREFIX, '').replace(/\s+/g, ' ').trim();
    if (body.length < 12) return;
    const key = body.toLowerCase().slice(0, 80);
    if (seen.has(key)) return;
    seen.add(key);
    let bucket = bucketHint || (section === 'responsibilities' ? 'responsibility' : section === 'nice' ? 'nice' : 'must');
    if (NICE_PREFIX.test(clean(raw))) bucket = 'nice';
    requirements.push({
      id: 'r' + (requirements.length + 1),
      text: body,
      bucket,
      skills: [...detectSkills(body)],
    });
  };

  for (const raw of lines) {
    const line = raw.trim();
    if (!line) continue;

    const head = sectionFor(clean(line));
    if (head && !isBullet(line)) {
      section = head;
      continue;
    }
    if (section === 'ignore') continue;

    if (isBullet(line)) {
      push(line);
      continue;
    }
    // Prose: sentence by sentence, so one "is a must" buried in a paragraph is
    // not lost. Long sentences are the company blurb and get dropped.
    for (const sentence of splitSentences(line)) {
      if (sentence.length <= 220 && REQUIREMENT_CUE.test(sentence)) push(sentence);
    }
  }

  return {
    title: meta.title || guessTitle(text),
    company: meta.company || guessCompany(text),
    location: meta.location || guessLocation(text),
    url: meta.url || '',
    requirements,
    mustCount: requirements.filter((r) => r.bucket === 'must').length,
    allSkills: [...detectSkills(text)],
    years: guessYears(text),
    wantsStudent: /currently pursuing|students? only|final year student|currently enrolled/i.test(text),
    text,
  };
}

function guessTitle(text) {
  const first = (text || '').split(/\r?\n/).map((l) => l.trim()).find(Boolean) || '';
  const m = first.match(/job application for (.+?) at /i);
  const raw = m ? m[1].trim() : clean(first);
  // "Business Analyst - Growth (Bangalore, on-site)" is a headline, not a title.
  return raw.replace(/\s*\([^)]*\)\s*$/, '').slice(0, 70) || 'this role';
}

function guessCompany(text) {
  const at = (text || '').match(/\bat ([A-Z][\w&.'-]*(?: [A-Z][\w&.'-]*){0,3})\s*(?:\n|,|$)/);
  if (at) return at[1].trim();
  const named = (text || '').match(/^(?:company|organisation|organization)\s*:\s*(.+)$/im);
  if (named) return named[1].trim();
  const hiring = (text || '').match(/^([A-Z][\w&.'-]*(?: [A-Z][\w&.'-]*){0,3}) is (?:a |an )?(?:hiring|looking)/m);
  if (hiring) return hiring[1].trim();
  return 'the company';
}

function guessLocation(text) {
  const m = (text || '').match(/\b(Bengaluru|Bangalore|Hyderabad|Mumbai|Pune|Delhi|Gurugram|Noida|Chennai|Remote)\b/i);
  return m ? m[1] : '';
}

function guessYears(text) {
  const m = (text || '').match(/(\d+)\s*(?:\+|to|-|–)\s*(\d+)?\s*years?/i);
  if (!m) return null;
  return { min: Number(m[1]), max: m[2] ? Number(m[2]) : null };
}

// --------------------------------------------------------------- matching ---

export function indexAtoms(atoms) {
  return atoms.map((a) => ({
    ...a,
    skillSet: new Set([...(a.tags || []), ...detectSkills(a.text)]),
    tokens: new Set(contentTokens(a.text).map(stem)),
    hasMetric: /\d/.test(a.text),
  }));
}

function scorePair(req, atom) {
  const reqSkills = req.skills;
  let skillScore = 0;
  if (reqSkills.length) {
    const hit = reqSkills.filter((s) => atom.skillSet.has(s)).length;
    skillScore = hit / reqSkills.length;
  }
  const reqTokens = contentTokens(req.text).map(stem);
  let lexScore = 0;
  if (reqTokens.length) {
    const hit = reqTokens.filter((t) => atom.tokens.has(t)).length;
    lexScore = hit / reqTokens.length;
  }
  let score = 0.72 * skillScore + 0.28 * Math.min(1, lexScore * 1.7);
  if (atom.kind === 'experience') score += 0.06;
  if (atom.hasMetric) score += 0.04;
  // A bare skills line can support a requirement but never fully carry it.
  if (atom.kind === 'skill') score = Math.min(score, 0.42);
  // A degree requirement is met by an actual degree, whatever else the sentence
  // also asks for.
  if (atom.kind === 'education' && reqSkills.includes('degree')) score = Math.max(score, 0.62);
  return Math.min(1, score);
}

const YEARS_REQ = /(\d+)\s*(?:\+|-|to|–)\s*(\d+)?\s*years?|(\d+)\+?\s*years? of experience|years? of experience/i;

export function matchRequirements(parsed, indexedAtoms) {
  return parsed.requirements.map((req) => {
    // Years of experience is a fact about the candidate, not a line a resume
    // can be scored on.
    if (YEARS_REQ.test(req.text) && !/fresher/i.test(req.text)) {
      const min = parsed.years ? parsed.years.min : null;
      const coverage = min === null || min === 0 ? 'covered' : min <= 2 ? 'partial' : 'none';
      return {
        ...req,
        coverage,
        score: 0,
        bestAtom: null,
        note:
          min === null || min === 0
            ? 'Open to freshers. Answer with your real experience, including the internship.'
            : `The posting asks for ${min}+ years. Your resume shows an internship and projects: put the honest number in the form and expect this to be the first filter.`,
      };
    }
    const scored = indexedAtoms
      .map((a) => ({ atom: a, score: scorePair(req, a) }))
      .sort((x, y) => y.score - x.score);
    const best = scored[0];
    const coverage = best.score >= COVERED ? 'covered' : best.score >= PARTIAL ? 'partial' : 'none';
    const checkable = req.skills.length > 0 || best.score >= PARTIAL;
    // A resume cannot satisfy "currently enrolled" after graduating, however
    // well the words overlap.
    if (STUDENT_ONLY.test(req.text)) {
      return {
        ...req,
        coverage: 'none',
        score: 0,
        bestAtom: null,
        note: 'Written for students still enrolled. You graduated in 2026, so this one is an eligibility question, not an experience gap.',
      };
    }
    return {
      ...req,
      coverage: checkable ? coverage : 'unscored',
      score: Number(best.score.toFixed(3)),
      bestAtom: checkable ? best.atom : null,
    };
  });
}

export function fitScore(matched, parsed) {
  const byBucket = (b) => matched.filter((r) => r.bucket === b && r.coverage !== 'unscored');
  const pts = (rows) => rows.reduce((n, r) => n + (r.coverage === 'covered' ? 1 : r.coverage === 'partial' ? 0.5 : 0), 0);
  const pct = (rows) => (rows.length ? pts(rows) / rows.length : null);

  const must = byBucket('must');
  const resp = byBucket('responsibility');
  const nice = byBucket('nice');

  const parts = [
    { rows: must, weight: 0.6 },
    { rows: resp, weight: 0.25 },
    { rows: nice, weight: 0.15 },
  ].filter((p) => p.rows.length);

  const totalWeight = parts.reduce((n, p) => n + p.weight, 0) || 1;
  const weighted = parts.reduce((n, p) => n + p.weight * pct(p.rows), 0) / totalWeight;
  // Small-sample smoothing: a posting with two checkable lines should not score
  // 100 just because both matched. One and a half pseudo-requirements at 50%
  // keep thin postings honest.
  const checkableCount = parts.reduce((n, p) => n + p.rows.length, 0);
  const K = 1.5;
  let score = 100 * (weighted * checkableCount + 0.5 * K) / (checkableCount + K);

  const flags = [];
  if (parsed.years && parsed.years.min >= 2) {
    score *= 0.85;
    flags.push({
      level: 'warn',
      text: `The posting asks for ${parsed.years.min}+ years of experience. The resume shows an internship and projects, so this is a stretch.`,
    });
  }
  if (parsed.wantsStudent) {
    score *= 0.9;
    flags.push({
      level: 'warn',
      text: 'The posting is written for students who are currently enrolled. This candidate graduated in 2026, so confirm eligibility before spending time on it.',
    });
  }
  score = Math.round(Math.max(0, Math.min(100, score)));

  const band = score >= 78 ? 'Strong fit' : score >= 62 ? 'Worth applying' : score >= 45 ? 'Stretch' : 'Skip';
  const checkable = must.length + resp.length + nice.length;
  return {
    score,
    band,
    confidence: checkable >= 5 ? 'high' : checkable >= 3 ? 'medium' : 'low',
    checkable,
    mustTotal: must.length,
    mustCovered: must.filter((r) => r.coverage === 'covered').length,
    mustPartial: must.filter((r) => r.coverage === 'partial').length,
    mustMissing: must.filter((r) => r.coverage === 'none').length,
    respTotal: resp.length,
    respCovered: resp.filter((r) => r.coverage === 'covered').length,
    niceTotal: nice.length,
    niceCovered: nice.filter((r) => r.coverage === 'covered').length,
    flags,
  };
}

// ------------------------------------------------------------- composing ---

function listLabels(ids) {
  const labels = ids.map((id) => SKILL_LABEL[id] || id);
  if (labels.length <= 1) return labels.join('');
  return labels.slice(0, -1).join(', ') + ' and ' + labels[labels.length - 1];
}

export function condense(text, maxWords = 26) {
  const t = (text || '').trim().replace(/\s+/g, ' ');
  const words = t.split(' ');
  if (words.length <= maxWords) return t.replace(/\.$/, '');
  const window = words.slice(0, maxWords).join(' ');
  const comma = window.lastIndexOf(',');
  const and = window.lastIndexOf(' and ');
  const cut = Math.max(comma, and);
  if (cut > window.length * 0.45) {
    return window.slice(0, cut).replace(/[,;]$/, '').trim();
  }
  return t.replace(/\.$/, '');
}

function sentenceCase(s) {
  return s ? s.charAt(0).toUpperCase() + s.slice(1) : s;
}

function lowerFirst(s) {
  if (!s) return s;
  if (/^[A-Z]{2,}/.test(s)) return s;
  return s.charAt(0).toLowerCase() + s.slice(1);
}

// Resume bullets are past-tense and verb-first, so "I " + the bullet reads as a
// sentence without rewriting a word of it. Anything that does not start with a
// verb is left as a quoted fragment instead.
const VERB_START = /^(Designed|Developed|Built|Analyzed|Analysed|Performed|Created|Directed|Managed|Spearheaded|Secured|Contributed|Utilized|Utilised|Documented|Automated|Delivered|Designed|Led|Owned|Ran|Drove|Wrote|Shipped|Launched)\b/;

function asFirstPerson(text) {
  const t = text.trim();
  if (VERB_START.test(t)) return 'I ' + lowerFirst(t);
  return t;
}

// Best score each atom reaches across every requirement, highest first. This is
// the fallback pool for filling a kit when several requirements point at the
// same line.
function atomRanking(matched, indexedAtoms, floor = 0.34) {
  const best = new Map();
  for (const req of matched) {
    for (const atom of indexedAtoms) {
      const s = scorePair(req, atom);
      if (s < floor) continue;
      const prev = best.get(atom.id);
      if (!prev || s > prev.score) best.set(atom.id, { atom, score: s, req });
    }
  }
  return [...best.values()].sort((a, b) => b.score - a.score);
}

// The headline requirement: a must-have that rests on at least one specific
// skill and has evidence behind it.
function headlineRequirement(matched) {
  const scored = matched.filter((r) => r.bestAtom && r.skills.length && r.coverage !== 'none');
  const specific = scored.filter((r) => r.skills.some((s) => !GENERIC.has(s)));
  const pool = specific.length ? specific : scored;
  const rank = (r) => (r.bucket === 'must' ? 0 : r.bucket === 'responsibility' ? 1 : 2);
  pool.sort((a, b) => rank(a) - rank(b) || b.score - a.score || b.skills.length - a.skills.length);
  return pool[0] || null;
}

export function composeCoverNote({ parsed, matched, atoms, profile }) {
  const head = headlineRequirement(matched);
  const sentences = [];

  const atCompany = parsed.company && parsed.company !== 'the company' ? ` at ${parsed.company}` : '';
  sentences.push({
    text: `I'm applying for the ${parsed.title} role${atCompany}.`,
    sources: [],
  });

  if (head) {
    const skills = listLabels(head.skills.filter((s) => !GENERIC.has(s)).slice(0, 3)) || listLabels(head.skills.slice(0, 2));
    const claim = condense(head.bestAtom.text, 30);
    const lead = head.skills.length ? `Your posting asks for ${skills}. ` : '';
    sentences.push({ text: `${lead}${sentenceCase(asFirstPerson(claim))}.`, sources: [head.bestAtom.id] });
  }

  const used = new Set(head ? [head.bestAtom.id] : []);
  const bullets = [];
  for (const req of matched) {
    if (bullets.length >= 3) break;
    if (!req.bestAtom || req.coverage === 'none' || req.coverage === 'unscored') continue;
    if (used.has(req.bestAtom.id)) continue;
    if (req.bestAtom.kind === 'skill' || req.bestAtom.kind === 'education') continue;
    used.add(req.bestAtom.id);
    bullets.push({
      text: condense(req.bestAtom.text, 30),
      atomId: req.bestAtom.id,
      forRequirement: req.text,
    });
  }

  // Fill to three bullets with the strongest remaining evidence, so a posting
  // whose requirements all point at the same line still gets a full kit.
  if (bullets.length < 3) {
    const ranked = atomRanking(matched, atoms).filter(
      (row) => !used.has(row.atom.id) && row.atom.kind !== 'skill' && row.atom.kind !== 'education'
    );
    for (const row of ranked) {
      if (bullets.length >= 3) break;
      used.add(row.atom.id);
      bullets.push({ text: condense(row.atom.text, 30), atomId: row.atom.id, forRequirement: row.req.text });
    }
  }

  const closing = profile.closing;
  const all = [...sentences.map((s) => s.text), ...bullets.map((b) => b.text), closing].join(' ');
  return {
    sentences,
    bullets,
    closing,
    wordCount: all.split(/\s+/).filter(Boolean).length,
  };
}

const ANSWER_RULES = [
  { key: 'noticePeriod', label: 'Notice period', re: /notice period|joining date|when can you (join|start)|availability to join/i },
  { key: 'expectedCtc', label: 'Expected CTC', re: /ctc|compensation|expected salary|salary expectation|expected package|remuneration/i },
  { key: 'yearsExperience', label: 'Years of experience', re: /years? of experience|experience required|freshers?|0\s*-\s*1\s*year/i },
  { key: 'location', label: 'Current location', re: /current location|base location|where are you based/i },
  { key: 'relocation', label: 'Relocation', re: /relocat|willing to move|open to moving/i },
  { key: 'workMode', label: 'Work mode', re: /in.office|on-?site|work from office|hybrid/i },
  { key: 'shifts', label: 'Shifts', re: /night shift|us shift|rotational shift|shifts?/i },
  { key: 'sixDayWeek', label: 'Six-day week', re: /6 day|six day|six-day|working days/i },
  { key: 'sqlComfort', label: 'SQL comfort', re: /\bsql\b/i },
];

const VERB_FRAME = /^(Build|Run|Own|Drive|Design|Develop|Analy[sz]e|Create|Lead|Manage|Support|Help|Deliver|Work|Collaborate|Write|Maintain|Improve|Track|Partner|Translate|Define|Ship)\b/i;

export function composeAnswers({ parsed, matched, profile }) {
  const out = [];
  for (const rule of ANSWER_RULES) {
    if (!rule.re.test(parsed.text)) continue;
    const value = profile[rule.key];
    if (!value) continue;
    out.push({ label: rule.label, value, source: 'profile' });
  }
  const head = headlineRequirement(matched);
  if (head) {
    const ask = condense(head.text, 20);
    const frame = VERB_FRAME.test(ask)
      ? `The role asks you to ${lowerFirst(ask)}.`
      : `The posting's main requirement is "${ask}".`;
    out.push({
      label: 'Why this role',
      value: `${sentenceCase(condense(head.bestAtom.text, 24))}. ${frame}`,
      source: head.bestAtom.id,
    });
  }
  return out;
}

export function composeGaps(matched, fit) {
  const gaps = [];
  for (const r of matched) {
    if (r.bucket === 'nice') continue;
    if (r.coverage === 'none') {
      gaps.push({
        requirement: r.text,
        kind: 'no evidence',
        advice: 'Nothing in the resume supports this line. Do not claim it: if it is a hard requirement, skip the application; if it is soft, say in the interview that it is new to you.',
      });
    }
  }
  const cited = new Set();
  for (const r of matched) {
    if (r.bucket === 'nice') continue;
    if (r.coverage === 'partial') {
      if (!r.bestAtom) {
        gaps.push({ requirement: r.text, kind: 'partial evidence', advice: r.note || 'Partly met. Be precise about the depth.' });
        continue;
      }
      const id = r.bestAtom.id;
      const advice = cited.has(id)
        ? 'Same closest line as the gap above. Lead with it once, then move on.'
        : `Closest line: "${condense(r.bestAtom.text, 18)}". Lead with it and be precise about the depth.`;
      cited.add(id);
      gaps.push({ requirement: r.text, kind: 'partial evidence', advice, atomId: id });
    }
  }
  return { gaps, flags: fit.flags };
}

export function composeOrder(matched, indexedAtoms) {
  const order = [];
  const seen = new Set();
  const rank = (r) => (r.bucket === 'must' ? 0 : r.bucket === 'responsibility' ? 1 : 2);
  const rows = [...matched].sort((a, b) => rank(a) - rank(b));
  for (const req of rows) {
    if (!req.bestAtom || seen.has(req.bestAtom.id)) continue;
    if (req.bestAtom.kind === 'skill' || req.bestAtom.kind === 'education') continue;
    seen.add(req.bestAtom.id);
    order.push({
      atomId: req.bestAtom.id,
      text: req.bestAtom.text,
      kind: KIND_LABEL[req.bestAtom.kind],
      org: req.bestAtom.org,
      forRequirement: req.text,
      coverage: req.coverage,
    });
    if (order.length >= 5) break;
  }

  // A line is "weak" for this posting when no requirement scores on it at all.
  const bestFor = new Map();
  for (const req of matched) {
    for (const a of indexedAtoms) {
      const s = req.bestAtom && req.bestAtom.id === a.id ? req.score : 0;
      bestFor.set(a.id, Math.max(bestFor.get(a.id) || 0, s));
    }
  }
  const drop = indexedAtoms
    .filter((a) => a.kind !== 'skill' && a.kind !== 'education')
    .filter((a) => !seen.has(a.id) && (bestFor.get(a.id) || 0) < 0.2)
    .slice(0, 5)
    .map((a) => ({ atomId: a.id, text: a.text, org: a.org }));
  return { order, drop };
}

export function composeSkillsLine(matched, indexedAtoms) {
  const EXCLUDE = new Set(['degree', 'ownership', 'comms', 'stakeholder']);
  const wanted = new Map();
  for (const r of matched) {
    for (const s of r.skills) {
      if (EXCLUDE.has(s)) continue;
      wanted.set(s, (wanted.get(s) || 0) + (r.bucket === 'must' ? 2 : 1));
    }
  }
  const have = new Set();
  for (const a of indexedAtoms) for (const s of a.skillSet) have.add(s);
  const SOFT = new Set(['documentation', 'testing', 'metrics', 'comms', 'stakeholder', 'ownership', 'analytics']);
  const listed = [...wanted.entries()]
    .filter(([s]) => have.has(s) && SKILL_LABEL[s])
    .sort((a, b) => (SOFT.has(a[0]) ? 1 : 0) - (SOFT.has(b[0]) ? 1 : 0) || b[1] - a[1])
    .map(([s]) => SKILL_LABEL[s]);
  // Top up with the candidate's core tools so the line is never thinner than a
  // resume skills line should be.
  const CORE = ['sql', 'python', 'bi', 'excel', 'dashboard'];
  for (const s of CORE) {
    if (listed.length >= 5) break;
    if (have.has(s) && SKILL_LABEL[s] && !listed.includes(SKILL_LABEL[s])) listed.push(SKILL_LABEL[s]);
  }
  return listed.slice(0, 5);
}

// ---------------------------------------------------------------- facade ---

export function buildKit({ postingText, meta, resumeData, profile }) {
  const parsed = parsePosting(postingText, meta);
  const atoms = atomsOf(resumeData);
  const indexed = indexAtoms(atoms);
  const matched = matchRequirements(parsed, indexed);
  const fit = fitScore(matched, parsed);
  const coverNote = composeCoverNote({ parsed, matched, atoms: indexed, profile });
  const answers = composeAnswers({ parsed, matched, profile });
  const { gaps, flags } = composeGaps(matched, fit);
  const { order, drop } = composeOrder(matched, indexed);
  const skillsLine = composeSkillsLine(matched, indexed);

  return { posting: parsed, atoms: indexed, matched, fit, coverNote, answers, gaps, flags, order, drop, skillsLine };
}

export { KIND_LABEL, SKILL_LABEL };

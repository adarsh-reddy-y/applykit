import { buildKit, KIND_LABEL } from './engine.js';
import { resume } from './resume.js';
import { samples } from './samples.js';

// ---------------------------------------------------------------- profile ---

const DEFAULT_PROFILE = {
  location: 'Bengaluru',
  noticePeriod: 'Immediate',
  expectedCtc: 'Rs 6 LPA',
  yearsExperience: '0 years, plus a 2-month SDE internship at People Tech Group',
  relocation: 'Bengaluru only',
  workMode: 'Yes, in office in Bengaluru',
  shifts: 'Yes, comfortable with night and US shifts',
  sixDayWeek: 'Yes',
  sqlComfort: 'Comfortable. Used in a churn analysis and in SQL-driven dashboards',
  closing: "I'm a 2026 IIT Hyderabad graduate, based in Bengaluru, and can join immediately.",
};

const FIELDS = [
  ['location', 'Location'],
  ['noticePeriod', 'Notice period'],
  ['expectedCtc', 'Expected CTC'],
  ['yearsExperience', 'Experience'],
  ['relocation', 'Relocation'],
  ['workMode', 'Work mode'],
  ['shifts', 'Shifts'],
  ['sixDayWeek', 'Six-day week'],
  ['sqlComfort', 'SQL comfort'],
  ['closing', 'Closing line'],
];

const STORE_KEY = 'applykit.profile.v1';

function loadProfile() {
  try {
    const raw = localStorage.getItem(STORE_KEY);
    if (!raw) return { ...DEFAULT_PROFILE };
    return { ...DEFAULT_PROFILE, ...JSON.parse(raw) };
  } catch {
    return { ...DEFAULT_PROFILE };
  }
}

const VALID_TABS = ['kit', 'fit', 'order', 'sources'];
const hashTab = (location.hash || '').replace('#', '');
const state = {
  profile: loadProfile(),
  text: '',
  meta: null,
  tab: VALID_TABS.includes(hashTab) ? hashTab : 'kit',
  showSources: false,
  kit: null,
};

// ------------------------------------------------------------------ utils ---

const $ = (sel) => document.querySelector(sel);

function esc(s) {
  return String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function cite(ids) {
  if (!state.showSources || !ids || !ids.length) return '';
  return ids.map((id) => `<span class="cite" title="resume line ${esc(id)}">${esc(id)}</span>`).join('');
}

let toastTimer;
function toast(msg) {
  let el = $('.toast');
  if (!el) {
    el = document.createElement('div');
    el.className = 'toast';
    document.body.appendChild(el);
  }
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), 1600);
}

async function copy(text, label = 'Copied') {
  try {
    await navigator.clipboard.writeText(text);
    toast(label);
  } catch {
    const ta = document.createElement('textarea');
    ta.value = text;
    document.body.appendChild(ta);
    ta.select();
    document.execCommand('copy');
    ta.remove();
    toast(label);
  }
}

// -------------------------------------------------------------- rendering ---

function renderSamples() {
  const host = $('#samples');
  host.innerHTML = samples
    .map(
      (s, i) =>
        `<button class="chip" type="button" data-sample="${i}" title="${esc(s.note)}">${esc(s.company)} · ${esc(
          s.title
        )}</button>`
    )
    .join('');
  host.querySelectorAll('[data-sample]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const s = samples[Number(btn.dataset.sample)];
      state.meta = { title: s.title, company: s.company, location: s.location, url: s.url };
      state.text = s.text;
      $('#posting').value = s.text;
      host.querySelectorAll('.chip').forEach((c) => c.classList.remove('active'));
      btn.classList.add('active');
      rebuild();
    });
  });
}

function renderProfileForm() {
  const host = $('#profile-form');
  host.innerHTML = FIELDS.map(
    ([key, label]) => `
    <div class="field">
      <label for="p-${key}">${esc(label)}</label>
      <input id="p-${key}" data-key="${key}" value="${esc(state.profile[key] || '')}" />
    </div>`
  ).join('');
  host.querySelectorAll('input').forEach((input) => {
    input.addEventListener('input', () => {
      state.profile[input.dataset.key] = input.value;
      localStorage.setItem(STORE_KEY, JSON.stringify(state.profile));
      scheduleRebuild();
    });
  });
}

function renderDetected(kit) {
  const p = kit.posting;
  const bits = [];
  bits.push(`<b>${esc(p.title)}</b>${p.company && p.company !== 'the company' ? ` at <b>${esc(p.company)}</b>` : ''}`);
  const counts = { must: 0, responsibility: 0, nice: 0 };
  for (const r of kit.matched) counts[r.bucket]++;
  const parts = [];
  if (counts.must) parts.push(`${counts.must} must-have${counts.must === 1 ? '' : 's'}`);
  if (counts.responsibility) parts.push(`${counts.responsibility} ${counts.responsibility === 1 ? 'responsibility' : 'responsibilities'}`);
  if (counts.nice) parts.push(`${counts.nice} nice-to-have${counts.nice === 1 ? '' : 's'}`);
  if (parts.length) bits.push(parts.join(', '));
  if (p.years) bits.push(`${p.years.min}-${p.years.max ?? '+'} years asked`);
  $('#detected').innerHTML = 'Read as: ' + bits.join(' · ');
}

function scoreColor(score) {
  if (score >= 78) return 'var(--good)';
  if (score >= 62) return 'var(--accent)';
  if (score >= 45) return 'var(--warn)';
  return 'var(--bad)';
}

function renderHead(kit) {
  const f = kit.fit;
  const p = kit.posting;
  const link = p.url ? `<a href="${esc(p.url)}" target="_blank" rel="noopener">original posting</a>` : '';
  const named = p.company && p.company !== 'the company';
  return `
  <section class="kithead">
    <div>
      <h1>${esc(p.title)}${named ? ` <span style="color:var(--muted);font-weight:400">at</span> ${esc(p.company)}` : ''}</h1>
      <div class="sub">${[p.location, link].filter(Boolean).join(' · ')}</div>
    </div>
    <div class="score">
      <div class="ring" style="--pct:${f.score};--ringcolor:${scoreColor(f.score)}"><span>${f.score}</span></div>
      <div class="score-meta">
        <span class="band" style="color:${scoreColor(f.score)}">${esc(f.band)}</span>
        <small>${f.mustCovered}/${f.mustTotal} must-haves evidenced</small>
        <small>${f.confidence} confidence · ${f.checkable} checkable lines</small>
      </div>
    </div>
  </section>`;
}

function renderTabs() {
  const tabs = [
    ['kit', 'The kit'],
    ['fit', 'Fit and gaps'],
    ['order', 'Resume order'],
    ['sources', 'Sources'],
  ];
  return `<div class="tabs">${tabs
    .map(
      ([id, label]) =>
        `<button class="tab ${state.tab === id ? 'active' : ''}" type="button" data-tab="${id}">${label}</button>`
    )
    .join('')}</div>`;
}

function coverNoteText(kit) {
  const k = kit.coverNote;
  const lines = [];
  lines.push(k.sentences.map((s) => s.text).join(' '));
  lines.push('');
  lines.push("Here's what I've built:");
  for (const b of k.bullets) lines.push('- ' + b.text);
  lines.push('');
  lines.push(k.closing);
  return lines.join('\n');
}

function renderKitTab(kit) {
  const k = kit.coverNote;
  const sentences = k.sentences
    .map((s) => `${esc(s.text)}${cite(s.sources)}`)
    .join(' ');
  const bullets = k.bullets
    .map((b) => `<li>${esc(b.text)}${cite([b.atomId])}</li>`)
    .join('');
  const answers = kit.answers
    .map(
      (a) =>
        `<div class="answer"><dt>${esc(a.label)}</dt><dd>${esc(a.value)}${cite(
          a.source === 'profile' ? [] : [a.source]
        )}</dd></div>`
    )
    .join('');
  const flags = kit.flags
    .map((f) => `<div class="flag"><span>!</span><span>${esc(f.text)}</span></div>`)
    .join('');
  const topGaps = kit.gaps
    .slice(0, 3)
    .map(
      (g) =>
        `<div class="gap"><p class="reqtext"><span class="pill ${
          g.kind === 'no evidence' ? 'none' : 'partial'
        }">${esc(g.kind)}</span> ${esc(g.requirement)}</p><p class="advice">${esc(g.advice)}</p></div>`
    )
    .join('');

  return `
  <div class="toolbar">
    <label class="toggle"><input type="checkbox" id="src-toggle" ${state.showSources ? 'checked' : ''}/> show sources</label>
    <div class="actions">
      <button class="btn secondary" type="button" id="copy-note">Copy cover note</button>
      <button class="btn" type="button" id="download">Download kit</button>
    </div>
  </div>

  <div class="card" style="margin-top:14px">
    <h3>Cover note <span class="right">${k.wordCount} words · ${k.bullets.length + k.sentences.length} traced lines</span></h3>
    <p class="note">${sentences}</p>
    <p class="note" style="margin-bottom:6px"><strong>Here's what I've built:</strong></p>
    <ul class="bullets">${bullets}</ul>
    <p class="note" style="margin-bottom:0">${esc(k.closing)}</p>
  </div>

  <div class="card">
    <h3>Lead your resume with
      <span class="right"><button class="linkbtn" type="button" id="copy-skills">copy</button></span>
    </h3>
    <p class="skillline">${esc(kit.skillsLine.join(' · '))}</p>
    <p class="hint" style="margin-bottom:0">Ordered by how often the posting asks for each, and limited to skills your resume already proves.</p>
  </div>

  <div class="card">
    <h3>Screening answers <span class="right">${kit.answers.length} this posting asks for</span></h3>
    ${answers || '<p class="hint">This posting does not ask any of your standing questions.</p>'}
  </div>

  ${
    flags || topGaps
      ? `<div class="card"><h3>Read before you send</h3>${flags}${topGaps}</div>`
      : ''
  }`;
}

function renderFitTab(kit) {
  const groups = [
    ['must', 'What the posting requires'],
    ['responsibility', 'What you would be doing'],
    ['nice', 'Nice to have'],
  ];
  const rows = (bucket) =>
    kit.matched
      .filter((r) => r.bucket === bucket)
      .map((r) => {
        const ev = r.bestAtom
          ? `<p class="ev"><b>${esc(KIND_LABEL[r.bestAtom.kind] || '')}${
              r.bestAtom.org ? ' · ' + esc(r.bestAtom.org) : ''
            }</b> — ${esc(r.bestAtom.text)}</p>`
          : r.note
          ? `<p class="ev">${esc(r.note)}</p>`
          : r.coverage === 'unscored'
          ? `<p class="ev">A resume cannot answer this one. Expect it as an interview question.</p>`
          : `<p class="ev">No line in the resume supports this.</p>`;
        return `<div class="req"><div><p>${esc(r.text)}</p>${ev}</div><div><span class="pill ${r.coverage}">${esc(
          r.coverage
        )}</span></div></div>`;
      })
      .join('');

  const body = groups
    .filter(([b]) => kit.matched.some((r) => r.bucket === b))
    .map(([b, label]) => `<div class="group-title">${label}</div>${rows(b)}`)
    .join('');

  const flags = kit.flags.map((f) => `<div class="flag"><span>!</span><span>${esc(f.text)}</span></div>`).join('');
  const gaps = kit.gaps
    .map(
      (g) =>
        `<div class="gap"><p class="reqtext"><span class="pill ${
          g.kind === 'no evidence' ? 'none' : 'partial'
        }">${esc(g.kind)}</span> ${esc(g.requirement)}</p><p class="advice">${esc(g.advice)}</p></div>`
    )
    .join('');

  return `
  <div class="card" style="margin-top:14px">
    <h3>Score breakdown <span class="right">${kit.fit.score}/100 · ${esc(kit.fit.band)}</span></h3>
    <p class="note" style="margin-bottom:6px">${kit.fit.mustCovered} of ${kit.fit.mustTotal} must-haves evidenced, ${
    kit.fit.mustPartial
  } partial, ${kit.fit.mustMissing} with nothing behind them. ${
    kit.fit.respTotal ? `${kit.fit.respCovered} of ${kit.fit.respTotal} responsibilities already look familiar.` : ''
  }</p>
    <p class="hint" style="margin-bottom:0">A posting with only a few checkable lines is scored conservatively, so a thin posting cannot read as a perfect match.</p>
    ${flags}
  </div>
  <div class="card"><h3>Requirement by requirement</h3>${body}</div>
  <div class="card"><h3>Gaps <span class="right">${kit.gaps.length}</span></h3>${
    gaps || '<p class="hint">Nothing unaccounted for. Rare, and worth a second read.</p>'
  }</div>`;
}

function renderOrderTab(kit) {
  const order = kit.order
    .map(
      (o, i) => `<div class="req"><div><p><b>${i + 1}.</b> ${esc(o.text)}</p>
      <p class="ev">${esc(o.kind)}${o.org ? ' · ' + esc(o.org) : ''} — for: ${esc(o.forRequirement)}</p></div>
      <div><span class="pill ${o.coverage}">${esc(o.coverage)}</span></div></div>`
    )
    .join('');
  const drop = kit.drop
    .map((d) => `<li>${esc(d.text)} <span class="cite">${esc(d.atomId)}</span></li>`)
    .join('');
  return `
  <div class="card" style="margin-top:14px">
    <h3>Put these first, in this order</h3>
    <p class="hint">Same lines, reordered for this posting. The engine does not rewrite them, so nothing here can drift from your resume.</p>
    ${order || '<p class="hint">No line cleared the bar for this posting.</p>'}
  </div>
  <div class="card">
    <h3>Trim if you need one page <span class="right">${kit.drop.length} lines</span></h3>
    <p class="hint">Nothing in the posting scores on these.</p>
    <ul class="bullets">${drop || '<li class="hint">Nothing to trim.</li>'}</ul>
  </div>`;
}

function renderSourcesTab(kit) {
  const used = new Set();
  for (const s of kit.coverNote.sentences) for (const id of s.sources) used.add(id);
  for (const b of kit.coverNote.bullets) used.add(b.atomId);
  for (const a of kit.answers) if (a.source !== 'profile') used.add(a.source);

  const rows = [...used]
    .map((id) => kit.atoms.find((a) => a.id === id))
    .filter(Boolean)
    .map(
      (a) =>
        `<tr><td class="id">${esc(a.id)}</td><td class="kind">${esc(KIND_LABEL[a.kind] || '')}</td><td>${
          a.org ? esc(a.org) + ' — ' : ''
        }${esc(a.text)}</td></tr>`
    )
    .join('');

  return `
  <div class="card" style="margin-top:14px">
    <h3>Every line the kit uses <span class="right">${used.size} of ${kit.atoms.length} resume lines</span></h3>
    <p class="hint">These are the only inputs to the text above. If a sentence is not built from one of them, it is not in the kit.</p>
    <table class="src"><thead><tr><th>id</th><th>kind</th><th>original line</th></tr></thead><tbody>${
      rows || '<tr><td colspan="3" class="hint">Nothing cited yet.</td></tr>'
    }</tbody></table>
  </div>`;
}

function render() {
  const stage = $('#stage');
  if (!state.kit) {
    stage.innerHTML = `<div class="empty"><h2>Paste a posting to build a kit</h2>
      <p>Or load one of the three real postings on the left. The kit appears here, ready to copy into an application.</p></div>`;
    return;
  }
  const kit = state.kit;
  const tabBody =
    state.tab === 'fit'
      ? renderFitTab(kit)
      : state.tab === 'order'
      ? renderOrderTab(kit)
      : state.tab === 'sources'
      ? renderSourcesTab(kit)
      : renderKitTab(kit);

  stage.innerHTML = renderHead(kit) + renderTabs() + tabBody;

  stage.querySelectorAll('[data-tab]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.tab = btn.dataset.tab;
      history.replaceState(null, '', '#' + state.tab);
      render();
    });
  });

  const srcToggle = $('#src-toggle');
  if (srcToggle) {
    srcToggle.addEventListener('change', () => {
      state.showSources = srcToggle.checked;
      render();
    });
  }

  const copyNote = $('#copy-note');
  if (copyNote) copyNote.addEventListener('click', () => copy(coverNoteText(kit), 'Cover note copied'));

  const copySkills = $('#copy-skills');
  if (copySkills) copySkills.addEventListener('click', () => copy(kit.skillsLine.join(', '), 'Skills copied'));

  const dl = $('#download');
  if (dl) dl.addEventListener('click', () => downloadKit(kit));
}

function downloadKit(kit) {
  const md = [];
  md.push(`# Application kit — ${kit.posting.title} at ${kit.posting.company}`);
  if (kit.posting.url) md.push(`Posting: ${kit.posting.url}`);
  md.push(`Fit: ${kit.fit.score}/100 (${kit.fit.band}) · ${kit.fit.mustCovered}/${kit.fit.mustTotal} must-haves evidenced`);
  md.push('');
  md.push('## Cover note');
  md.push(coverNoteText(kit));
  md.push('');
  md.push('## Lead your resume with');
  md.push(kit.skillsLine.join(', '));
  md.push('');
  md.push('## Screening answers');
  for (const a of kit.answers) md.push(`- **${a.label}:** ${a.value}`);
  md.push('');
  md.push('## Resume order');
  kit.order.forEach((o, i) => md.push(`${i + 1}. ${o.text}  \n   _for: ${o.forRequirement}_`));
  md.push('');
  md.push('## Gaps and flags');
  for (const f of kit.flags) md.push(`- FLAG: ${f.text}`);
  for (const g of kit.gaps) md.push(`- ${g.kind}: ${g.requirement} — ${g.advice}`);
  md.push('');
  md.push('## Sources (every line above comes from one of these)');
  const used = new Set();
  for (const s of kit.coverNote.sentences) for (const id of s.sources) used.add(id);
  for (const b of kit.coverNote.bullets) used.add(b.atomId);
  for (const id of used) {
    const a = kit.atoms.find((x) => x.id === id);
    if (a) md.push(`- [${a.id}] ${a.text}`);
  }
  const blob = new Blob([md.join('\n')], { type: 'text/markdown' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  const slug = (kit.posting.company === 'the company' ? kit.posting.title : kit.posting.company)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
  a.download = `applykit-${slug}.md`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
  toast('Kit downloaded');
}

// ------------------------------------------------------------------- run ---

let timer;
function scheduleRebuild() {
  clearTimeout(timer);
  timer = setTimeout(rebuild, 220);
}

function rebuild() {
  state.text = $('#posting').value;
  if (!state.text.trim()) {
    state.kit = null;
    $('#detected').innerHTML = '';
    render();
    return;
  }
  // Metadata belongs to a sample only while its exact text is in the box.
  // Anything pasted or edited is parsed from its own words, so a stale company
  // name can never leak into a different posting's kit.
  const active = samples.find((s) => s.text.trim() === state.text.trim());
  const meta = active ? { title: active.title, company: active.company, location: active.location, url: active.url } : null;
  state.kit = buildKit({
    postingText: state.text,
    meta: meta || {},
    resumeData: resume,
    profile: state.profile,
  });
  renderDetected(state.kit);
  render();
}

function init() {
  renderSamples();
  renderProfileForm();

  const toggle = $('#profile-toggle');
  toggle.addEventListener('click', () => {
    const form = $('#profile-form');
    const hidden = form.style.display === 'none';
    form.style.display = hidden ? '' : 'none';
    toggle.textContent = hidden ? 'hide' : 'show';
  });

  $('#profile-reset').addEventListener('click', () => {
    state.profile = { ...DEFAULT_PROFILE };
    localStorage.setItem(STORE_KEY, JSON.stringify(state.profile));
    renderProfileForm();
    rebuild();
  });

  $('#posting').addEventListener('input', scheduleRebuild);

  // A phone screen should show the kit, not ten settings fields.
  if (window.innerWidth < 720) {
    $('#profile-form').style.display = 'none';
    toggle.textContent = 'show';
  }

  // Start on the first real posting so the page is never empty for a reviewer.
  const first = samples[0];
  state.meta = { title: first.title, company: first.company, location: first.location, url: first.url };
  state.text = first.text;
  $('#posting').value = first.text;
  document.querySelector('[data-sample="0"]')?.classList.add('active');
  rebuild();
}

init();

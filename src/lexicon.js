// Skill lexicon. Each entry maps a canonical skill to the phrases a job posting
// or a resume bullet might use for it. Matching is word-boundary aware, so
// "C++" does not fire inside "C++11" wrongly and "R" is deliberately absent
// because a single letter matches too much to be trustworthy.

export const SKILLS = [
  { id: 'sql', label: 'SQL', aliases: ['sql', 'mysql', 'postgres', 'postgresql', 'bigquery', 'redshift', 'snowflake', 'sql queries'] },
  { id: 'python', label: 'Python', aliases: ['python', 'pandas', 'numpy'] },
  { id: 'excel', label: 'Excel', aliases: ['excel', 'spreadsheet', 'spreadsheets', 'google sheets', 'vlookup'] },
  { id: 'bi', label: 'BI tools', aliases: ['power bi', 'powerbi', 'tableau', 'looker', 'sisense', 'metabase', 'qlik', 'superset'] },
  { id: 'dashboard', label: 'dashboards', aliases: ['dashboard', 'dashboards', 'reporting suite', 'visualization', 'visualisation'] },
  { id: 'analytics', label: 'data analysis', aliases: ['analytics', 'data analysis', 'data analyst', 'analytical', 'analysis', 'insights', 'exploratory data', 'eda'] },
  { id: 'stats', label: 'statistics', aliases: ['statistics', 'statistical', 'a/b test', 'a/b tests', 'a/b testing', 'ab test', 'ab tests', 'ab testing', 'experimentation', 'hypothesis testing', 'regression', 'significance'] },
  { id: 'metrics', label: 'metrics', aliases: ['kpi', 'kpis', 'metrics', 'measurement', 'north star'] },
  { id: 'churn', label: 'churn and retention', aliases: ['churn', 'retention', 'cohort', 'cohorts', 'customer lifetime'] },
  { id: 'stakeholder', label: 'stakeholder work', aliases: ['stakeholder', 'stakeholders', 'cross-functional', 'cross functional', 'collaborate', 'collaboration', 'partner with'] },
  { id: 'comms', label: 'communication', aliases: ['communication', 'communicate', 'present', 'presenting', 'storytelling', 'written'] },
  { id: 'product', label: 'product management', aliases: ['product management', 'product manager', 'prd', 'prds', 'product requirements', 'user stories', 'roadmap', 'roadmaps', 'feature prioritization', 'prioritisation', 'product strategy'] },
  { id: 'user-research', label: 'user research', aliases: ['user research', 'user interviews', 'user feedback', 'usability', 'customer interviews', 'discovery'] },
  { id: 'market-research', label: 'market research', aliases: ['market research', 'competitor', 'competitors', 'competitive analysis', 'market trends', 'market sizing', 'benchmarking'] },
  { id: 'gtm', label: 'go-to-market', aliases: ['go-to-market', 'gtm', 'positioning', 'launch plan', 'pricing strategy'] },
  { id: 'agile', label: 'agile delivery', aliases: ['agile', 'scrum', 'sprint', 'sprints', 'jira', 'trello', 'kanban'] },
  { id: 'git', label: 'Git', aliases: ['git', 'github', 'version control'] },
  { id: 'docker', label: 'Docker', aliases: ['docker', 'container', 'containers', 'kubernetes'] },
  { id: 'cpp', label: 'C++', aliases: ['c++', 'cpp'] },
  { id: 'automation', label: 'automation', aliases: ['automation', 'automate', 'automated', 'workflow', 'workflows', 'n8n', 'scripting', 'pipeline', 'pipelines'] },
  { id: 'llm', label: 'AI and LLMs', aliases: ['llm', 'llms', 'gpt', 'openai', 'genai', 'generative ai', 'ai tools', 'machine learning', 'ml', 'claude', 'prompt'] },
  { id: 'ads', label: 'advertising', aliases: ['advertising', 'ad tech', 'adtech', 'programmatic', 'campaign', 'campaigns', 'media buying', 'audience'] },
  { id: 'fintech', label: 'banking and fintech', aliases: ['banking', 'fintech', 'financial services', 'nbfc', 'lending', 'payments'] },
  { id: 'testing', label: 'QA and testing', aliases: ['qa', 'quality assurance', 'testing', 'test cases', 'regression testing'] },
  { id: 'docs', label: 'documentation', aliases: ['documentation', 'documented', 'specification', 'specifications', 'runbook'] },
  { id: 'degree', label: 'a degree in an analytical field', aliases: ['degree', 'b.tech', 'btech', 'b.e', 'graduate', 'graduation', 'computer science', 'economics', 'bachelor'] },
  { id: 'ownership', label: 'ownership', aliases: ['ownership', 'independently', 'self-starter', 'autonomy', 'end to end', 'end-to-end', 'bias for action'] },
];

// Stopwords used for the lexical part of the match. Kept short on purpose:
// removing too much hides real overlap.
export const STOPWORDS = new Set([
  'the', 'and', 'for', 'with', 'you', 'your', 'our', 'are', 'will', 'have', 'has', 'that', 'this',
  'from', 'they', 'their', 'them', 'who', 'what', 'when', 'where', 'how', 'all', 'any', 'can',
  'able', 'about', 'into', 'over', 'such', 'than', 'then', 'there', 'these', 'those', 'was',
  'were', 'would', 'should', 'could', 'must', 'may', 'not', 'but', 'out', 'use', 'using', 'used',
  'work', 'working', 'works', 'role', 'job', 'team', 'teams', 'company', 'business', 'years',
  'year', 'experience', 'strong', 'good', 'great', 'excellent', 'plus', 'etc', 'across', 'within',
  'including', 'include', 'includes', 'other', 'more', 'most', 'also', 'well', 'very', 'high',
  'new', 'own', 'one', 'two', 'three', 'like', 'need', 'needs', 'help', 'helping', 'make',
  'making', 'build', 'building', 'built', 'day', 'days', 'time', 'full', 'part', 'join', 'looking',
]);

function escapeRe(s) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

// Precompiled matchers, one per alias.
const MATCHERS = [];
for (const skill of SKILLS) {
  for (const alias of skill.aliases) {
    const body = escapeRe(alias).replace(/\s+/g, '\\s+');
    MATCHERS.push({ skill: skill.id, re: new RegExp('(^|[^a-z0-9+#])' + body + '($|[^a-z0-9+#])', 'i') });
  }
}

export const SKILL_LABEL = Object.fromEntries(SKILLS.map((s) => [s.id, s.label]));

// Returns the set of canonical skill ids mentioned in a piece of text.
export function detectSkills(text) {
  const found = new Set();
  if (!text) return found;
  const t = ' ' + text.toLowerCase() + ' ';
  for (const m of MATCHERS) {
    if (m.re.test(t)) found.add(m.skill);
  }
  return found;
}

export function contentTokens(text) {
  return (text || '')
    .toLowerCase()
    .replace(/[^a-z0-9+#\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length > 2 && !STOPWORDS.has(w));
}

export function stem(w) {
  return w.replace(/(ies)$/, 'y').replace(/(ing|ed|es|s)$/, '');
}

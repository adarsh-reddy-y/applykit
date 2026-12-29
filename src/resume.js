// The candidate's resume, as structured data.
//
// This is a real resume (Y Adarsh Reddy, IIT Hyderabad 2026) transcribed from
// the PDF that was submitted with the demo applications. Every string under
// `bullets` is verbatim from that PDF: the engine is only allowed to select,
// order and quote these lines, never to invent a new one. That constraint is
// what makes the "sources" panel in the UI honest.

export const resume = {
  name: 'Y Adarsh Reddy',
  headline: 'B.Tech, IIT Hyderabad, 2026',
  location: 'Bengaluru',
  // Contact details in this public demo copy are placeholders. The resume used
  // for real applications carries the real ones and is not in this repository.
  email: 'you@example.com',
  phone: '+91 00000 00000',
  education: [
    {
      id: 'edu-iith',
      org: 'Indian Institute of Technology Hyderabad',
      detail: 'B.Tech in Chemical Engineering, CGPA 7.25',
      dates: '2022 - 2026',
      tags: ['degree'],
    },
    {
      id: 'edu-puc',
      org: 'Pupil Tree PU College',
      detail: 'XII, Karnataka Secondary Education Examination Board, 96.00%',
      dates: '2022',
      tags: ['degree'],
    },
  ],
  experience: [
    {
      id: 'exp-peopletech',
      org: 'People Tech Group Inc',
      role: 'SDE Intern',
      dates: 'June 2025 - July 2025',
      bullets: [
        {
          id: 'e1',
          text: 'Designed and developed a conversion tool to automate file transformations between ARXML and JSON formats, and further from JSON to VSS (Vehicle Signal Specification), reducing manual conversion effort by 80% and improving overall developer productivity.',
          tags: ['automation', 'python', 'cpp'],
        },
        {
          id: 'e2',
          text: 'Contributed to the design and implementation of a Franca-based tool, enabling faster interface definition and ensuring seamless communication across distributed automotive software systems.',
          tags: ['automation', 'docs'],
        },
        {
          id: 'e3',
          text: 'Utilized Python and C++ for backend logic and parsing, integrating JSON schema validation that cut down runtime errors by 30% and improved tool reliability.',
          tags: ['python', 'cpp', 'testing'],
        },
        {
          id: 'e4',
          text: 'Documented system workflows, collaborated in Agile development cycles, and contributed to code reviews and version control using Git.',
          tags: ['docs', 'agile', 'git', 'stakeholder'],
        },
      ],
    },
  ],
  projects: [
    {
      id: 'pr-chatbot',
      org: 'AI Workflow Developer, Company Knowledge Chatbot',
      role: 'n8n, OpenAI GPT',
      bullets: [
        {
          id: 'p1',
          text: 'Built a lightweight AI chatbot using n8n that answers company-specific queries by pulling responses from integrated internal data.',
          tags: ['llm', 'automation'],
        },
        {
          id: 'p2',
          text: 'Designed clean logic flows for handling user messages, context retention, and fallback responses to keep interactions smooth.',
          tags: ['automation', 'product'],
        },
        {
          id: 'p3',
          text: 'Delivered a plug-and-play chatbot that helps users get instant answers, reducing support load and improving information accessibility.',
          tags: ['llm', 'ownership'],
        },
      ],
    },
    {
      id: 'pr-churn',
      org: 'Banking Customer Churn Analysis',
      role: 'Python, SQL, Power BI, Pandas',
      bullets: [
        {
          id: 'c1',
          text: 'Analyzed customer transaction and account data from 10,000+ banking customers to identify factors contributing to customer churn.',
          tags: ['analytics', 'sql', 'python', 'churn', 'fintech'],
        },
        {
          id: 'c2',
          text: 'Performed data cleaning, feature engineering, and exploratory data analysis using Python (Pandas, NumPy).',
          tags: ['python', 'analytics'],
        },
        {
          id: 'c3',
          text: 'Built an interactive Power BI dashboard tracking churn rate, customer demographics, account balance, and product usage.',
          tags: ['bi', 'dashboard', 'metrics', 'churn'],
        },
      ],
    },
    {
      id: 'pr-sales',
      org: 'Retail Banking Sales Dashboard',
      role: 'Power BI, SQL, Excel',
      bullets: [
        {
          id: 's1',
          text: 'Developed an executive dashboard visualizing loan approvals, deposits, credit card sales, and monthly branch performance.',
          tags: ['bi', 'dashboard', 'fintech', 'metrics'],
        },
        {
          id: 's2',
          text: 'Automated KPI reporting using SQL queries and Power BI visualizations.',
          tags: ['sql', 'bi', 'automation', 'metrics'],
        },
        {
          id: 's3',
          text: 'Created dynamic filters for branch, region, customer segment, and product category.',
          tags: ['bi', 'dashboard'],
        },
      ],
    },
  ],
  positions: [
    {
      id: 'pos-milan',
      org: 'Milan Overall Coordinator',
      role: 'IIT Hyderabad annual festival',
      dates: '2024-25',
      bullets: [
        {
          id: 'm1',
          text: 'Spearheaded a 10-day championship with 65 events, engaging 4,500+ students across cultural, technical, and sports competitions.',
          tags: ['ownership', 'stakeholder'],
        },
        {
          id: 'm2',
          text: 'Directed a 100-member team over 6 months, managing logistics, planning, and communication with authorities and sponsors.',
          tags: ['ownership', 'stakeholder', 'comms'],
        },
        {
          id: 'm3',
          text: 'Managed a Rs. 20 lakh budget, securing Rs. 10 lakh through sponsorships and industry partnerships.',
          tags: ['ownership', 'gtm'],
        },
        {
          id: 'm4',
          text: 'Secured two corporate sponsors, contributing Rs. 1.5 lakh to the event budget through effective sponsorship pitches and on-field negotiations.',
          tags: ['gtm', 'comms'],
        },
      ],
    },
  ],
  skills: [
    { id: 'sk-lang', label: 'C, C++, Python, MATLAB, SQL', tags: ['cpp', 'python', 'sql'] },
    { id: 'sk-db', label: 'MySQL', tags: ['sql'] },
    { id: 'sk-bi', label: 'Power BI, Tableau, Excel', tags: ['bi', 'excel', 'dashboard'] },
    { id: 'sk-tools', label: 'Git, GitHub, Docker, VS Code, Jira', tags: ['git', 'docker', 'agile'] },
    { id: 'sk-web', label: 'HTML, CSS', tags: [] },
  ],
};

// Flatten the resume into atoms: the unit of evidence the engine reasons about.
export function atomsOf(resumeData = resume) {
  const atoms = [];
  for (const job of resumeData.experience) {
    for (const b of job.bullets) {
      atoms.push({ ...b, kind: 'experience', org: job.org, role: job.role });
    }
  }
  for (const proj of resumeData.projects) {
    for (const b of proj.bullets) {
      atoms.push({ ...b, kind: 'project', org: proj.org, role: proj.role });
    }
  }
  for (const pos of resumeData.positions) {
    for (const b of pos.bullets) {
      atoms.push({ ...b, kind: 'position', org: pos.org, role: pos.role });
    }
  }
  for (const edu of resumeData.education) {
    atoms.push({ id: edu.id, text: `${edu.detail}, ${edu.org}`, tags: edu.tags, kind: 'education', org: edu.org, role: edu.detail });
  }
  for (const sk of resumeData.skills) {
    atoms.push({ id: sk.id, text: sk.label, tags: sk.tags, kind: 'skill', org: 'Skills', role: '' });
  }
  return atoms;
}

export const KIND_LABEL = {
  experience: 'Experience',
  project: 'Project',
  position: 'Position of responsibility',
  education: 'Education',
  skill: 'Skills line',
};

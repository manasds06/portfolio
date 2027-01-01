/**
 * ─────────────────────────────────────────────────────────────────
 *  Everything the site says about Manas lives here, taken from his
 *  resume. Every section of the page reads from this file.
 * ─────────────────────────────────────────────────────────────────
 */

export const SITE = {
  name: "Manas Shrestha",
  first: "Manas",
  title: "Manas Shrestha · Software Engineer",
  tagline: "Software engineering student building AI tools, full-stack apps and a chess bot that plays like a person.",
  description:
    "Manas Shrestha's portfolio: AI agents, an MCP server, a chess trainer and more. Slice the blob to get around.",
  location: "Toronto, ON",
  email: "manasds06@gmail.com",
  github: "https://github.com/manasds06",
  linkedin: "https://linkedin.com/in/manas-shrestha",
  resume: "/resume.pdf",
};

/* ───────────────────────── About ───────────────────────── */

export const ABOUT = {
  bio: [
    "I'm a Software Engineering student at McMaster University. I was most recently a software engineering intern at Palladium Security, where I worked on a security operations dashboard deployed to five clients.",
    "Most of what I build puts AI inside ordinary software: agents that gather the context of a security case, search that cites its sources, and a chess bot trained to play like a person.",
  ],
  facts: [
    { label: "Studying", value: "B.Eng. Software Engineering, McMaster" },
    { label: "Graduating", value: "April 2029" },
    { label: "Based in", value: "Toronto, ON" },
    { label: "Speaks", value: "English, French (Extended French)" },
  ],
  awards: ["Engineering Award of Excellence", "Bilingual Proficiency (Extended French)", "Honor Roll"],
  coursework: ["Data Structures & Algorithms", "Software Design", "Databases", "Concurrent Systems"],
};

export const SKILLS: { group: string; items: string[] }[] = [
  { group: "Languages", items: ["Python", "TypeScript", "JavaScript", "Java", "C/C++", "SQL (PostgreSQL)", "HTML/CSS"] },
  { group: "ML and AI", items: ["PyTorch", "ONNX", "MCP", "RAG (pgvector)", "Google ADK", "Gemini / Vertex AI", "OpenAI API"] },
  { group: "Frameworks", items: ["FastAPI", "React", "Next.js", "pandas", "SQLAlchemy", "Pydantic", "Prisma", "Playwright", "pytest"] },
  { group: "Developer tools", items: ["Git", "GitHub Actions (CI/CD)", "Terraform", "Docker", "Redis", "Google Cloud (Cloud Run)", "Supabase", "n8n"] },
];

/* ───────────────────────── Projects ───────────────────────── */

export interface Project {
  id: string;
  title: string;
  kind: string;
  summary: string;
  points: string[];
  stack: string[];
  stats: { label: string; value: string }[];
  link?: string;
  /** The ground its picture is drawn on, and an accent. */
  art: [string, string];
}

export const PROJECTS: Project[] = [
  {
    id: "blunder",
    title: "Blunder Guard",
    kind: "Personal project",
    summary: "A chess training app with a live blunder coach, puzzles and a bot trained to play like real people.",
    points: [
      "Trained a 0.5M-parameter PyTorch ResNet on 3.2M Lichess moves to predict human moves by Elo.",
      "Its top choice matches the real player's move 40.9% of the time, against 36.8% for Stockfish, on held-out games from a later month.",
      "Exported to ONNX, it runs in the browser at about 1.3 ms per move as a human-like opponent.",
      "An LLM blunder coach grounded in Stockfish evals, with an LRU cache and a cap of 20 LLM calls per session.",
      "50,000 Lichess puzzles with Elo-matched spaced repetition, covered by unit and end-to-end tests.",
    ],
    stack: ["PyTorch", "ONNX", "TypeScript", "Next.js", "Stockfish", "Prisma", "Playwright"],
    stats: [
      { label: "Human moves matched", value: "40.9%" },
      { label: "Moves trained on", value: "3.2M" },
      { label: "Per move, in browser", value: "1.3 ms" },
    ],
    link: "https://github.com/manasds06/blunder-guard",
    art: ["#dfdbd8", "#5b7cfa"],
  },
  {
    id: "a2l",
    title: "Avenue to Learn (D2L) MCP Server",
    kind: "Team project · 4 people",
    summary: "Connects AI assistants like Claude to McMaster's course site, so students can ask about deadlines, grades and files.",
    points: [
      "Used by 20+ McMaster students for coursework.",
      "Python MCP server with 18 tools, co-built in a team of four. Each student uses their own login.",
      "Search fuses BM25 keywords with embeddings via reciprocal rank fusion, and cites the file and page.",
      "Halved search misses from 6 to 3 on a 97-question retrieval eval, and raised MRR from 0.805 to 0.842, by indexing document headings.",
    ],
    stack: ["Python", "MCP", "SQLite (FTS5)", "Playwright", "pytest"],
    stats: [
      { label: "Students", value: "20+" },
      { label: "Tools", value: "18" },
      { label: "Search misses", value: "6 → 3" },
    ],
    link: "https://github.com/manasds06/avenue2learn_mcp",
    art: ["#1a1a1a", "#fdbf57"],
  },
  {
    id: "clarity",
    title: "Security Operations Dashboard",
    kind: "Palladium Security · internship",
    summary: "A full-stack dashboard for security analysts, deployed to 5 clients by a 5-person team.",
    points: [
      "Python pipeline that loads nearly 2,000 SOAR case records into a FastAPI and React dashboard.",
      "Multi-agent Google ADK system: a manager agent delegates to 3 specialist agents, so one question returns a case's full context.",
      "Prevented 503 errors at 20+ concurrent requests: Google's original summary shows instantly while 5 background workers write a shorter one and cache it in Redis.",
      "Terraform and GitHub Actions deploys, co-built, with separate production and sandbox environments.",
      "React case-feed search, a side panel and a risk radar chart for analysts.",
    ],
    stack: ["Python", "FastAPI", "React", "Google ADK", "Vertex AI", "Redis", "Cloud Run", "Terraform"],
    stats: [
      { label: "Clients", value: "5" },
      { label: "Case records", value: "Nearly 2,000" },
      { label: "Specialist agents", value: "3" },
    ],
    art: ["#050506", "#f4f4f7"],
  },
  {
    id: "ledger",
    title: "Transfer Ledger",
    kind: "Personal project",
    summary: "Simulates moving an investment account between two brokerages, then finds and fixes what goes wrong.",
    points: [
      "Double-entry ledger in TypeScript and PostgreSQL. Entries always balance and are never edited, and the database enforces both.",
      "Noticed 97.4% of 1,783 injected faults, such as lost deliveries and trades booked twice.",
      "Proposes a correction for each problem. From $5,000 up, two different people have to approve it.",
      "Every record is hashed with the one before it, so tampering shows up even if someone has full database access.",
      "Loaded with 50,000 simulated transfers, 95% of work queue loads finish in under 28 ms.",
    ],
    stack: ["TypeScript", "Node.js", "PostgreSQL", "Express", "React", "Vitest", "Docker"],
    stats: [
      { label: "Faults noticed", value: "97.4%" },
      { label: "Books right after fixes", value: "1,500 / 1,500" },
      { label: "Ledger entries", value: "1 million" },
    ],
    link: "https://github.com/manasds06/transfer-ledger",
    art: ["#f2f2f0", "#fae26a"],
  },
  {
    id: "genestate",
    title: "GenEstate AI Platform",
    kind: "Personal project",
    summary: "Writes and fact-checks listing copy for Ontario real estate agents, and virtually stages room photos.",
    points: [
      "Cut unsupported claims in generated listing copy from 5.0% to 1.6% across 1,100+ LLM-judged claims, with one prompt rule against copying facts from retrieved examples.",
      "One property in, three pieces out: an MLS description, an Instagram caption and an outreach email.",
      "Retrieval from PostgreSQL (pgvector) supplies example listings that guide the style.",
      "Bank of Canada, CREA and TRREB scrapers with per-source TTLs, in a Dockerized FastAPI backend.",
      "AI virtual staging: a vision model detects the room type, then restages the photo in any of 10 styles.",
    ],
    stack: ["Python", "FastAPI", "PostgreSQL (pgvector)", "Gemini", "Supabase", "Docker"],
    stats: [
      { label: "Unsupported claims", value: "5.0% → 1.6%" },
      { label: "Claims judged", value: "1,100+" },
      { label: "Staging styles", value: "10" },
    ],
    link: "https://github.com/manasds06/GenEstate",
    art: ["#55585a", "#e86fb0"],
  },
  {
    id: "council",
    title: "AI Hedge Fund Council",
    kind: "Personal project",
    summary: "Three AI reviewers judge every stock trade. They can shrink it or refuse it, but never make one up.",
    points: [
      "Python pipeline that records the US stock market each evening and works out trades from fixed rules.",
      "One reviewer reads company figures, one reads the news, and a critic looks for reasons not to trade.",
      "The reviewers run on a local model, and a risk gate written in plain code has the last word.",
      "Paper money only: the app refuses live trading keys.",
      "Compares results with and without the council. A practice test on 814 past ideas could not tell them apart, so a longer test on new data comes next.",
    ],
    stack: ["Python", "PostgreSQL", "llama.cpp", "gpt-oss-20b", "Alpaca API", "pytest"],
    stats: [
      { label: "AI reviewers", value: "3" },
      { label: "Past ideas tested", value: "814" },
      { label: "Automated tests", value: "370+" },
    ],
    art: ["#ffffff", "#e0763f"],
  },
  {
    id: "rentbook",
    title: "RentBook",
    kind: "Personal project",
    summary: "One place for a small landlord to handle rent, leases, repairs and messages with tenants.",
    points: [
      "Next.js and Supabase app with separate sides for the landlord and the tenants.",
      "Built around Interac e-Transfer: a tenant marks rent as paid, and the landlord confirms it arrived.",
      "Row-level security keeps tenants to their own records, with tests for what a tenant can and cannot reach.",
      "Rent schedules handle mid-month starts, part payments and leases that end early.",
    ],
    stack: ["TypeScript", "Next.js", "React", "Supabase", "PostgreSQL", "Tailwind CSS"],
    stats: [
      { label: "Tables, all access-controlled", value: "10" },
      { label: "Automated tests", value: "41" },
      { label: "Rent paid by", value: "e-Transfer" },
    ],
    link: "https://github.com/manasds06/RentBook",
    art: ["#f9f6f1", "#b96a3b"],
  },
  {
    id: "outreach",
    title: "Outreach Email Workflows",
    kind: "Fiscal Elevate · internship",
    summary: "Three n8n workflows that write a personalized 3-email outreach sequence from Airtable contacts.",
    points: [
      "One workflow for each email in the sequence, with every draft logged to Google Sheets for review.",
      "A prompt QA loop graded the emails on 10 rubric criteria across six prompt versions.",
      "The LLM sees only vetted contact fields, which keeps it from inventing details, and returns JSON under 60 words.",
    ],
    stack: ["n8n", "OpenAI API", "Airtable", "Google Sheets"],
    stats: [
      { label: "Workflows", value: "3" },
      { label: "Rubric criteria", value: "10" },
      { label: "Prompt versions", value: "6" },
    ],
    art: ["#19191a", "#2fae72"],
  },
];

/* ───────────────────────── Experience ───────────────────────── */

export interface TimelineEntry {
  period: string;
  title: string;
  org: string;
  where: string;
  kind: "work" | "education";
  points: string[];
}

export const EXPERIENCE: TimelineEntry[] = [
  {
    period: "Nov 2025 – Aug 2026",
    title: "Software Engineering Intern",
    org: "Palladium Security",
    where: "Google Cloud Partner · Remote",
    kind: "work",
    points: [
      "Built a Python pipeline that loads nearly 2,000 SOAR case records into a full-stack FastAPI/React dashboard, which a 5-person team deployed to 5 clients.",
      "Gave analysts a case's full context from one question instead of checking each tool, via a multi-agent Google ADK system where a manager agent delegates to 3 specialist agents.",
      "Prevented 503 errors at 20+ concurrent requests by serving Google's original summary instantly while a pool of 5 workers writes a shorter one in the background and caches it in Redis.",
      "Scored Chrome org units against 57 CIS benchmark controls, linking each failure to the policy that fixes it, in a team fork of Google's open-source Chrome Enterprise MCP server.",
      "Co-built Terraform and GitHub Actions deploys that provision Cloud Run, Secret Manager, Firestore and IAM, with branch-based deploys to separate production and sandbox environments.",
    ],
  },
  {
    period: "Jan 2026 – Apr 2026",
    title: "Software Engineering Intern",
    org: "Fiscal Elevate",
    where: "Remote",
    kind: "work",
    points: [
      "Built 3 n8n workflows that write a personalized 3-email outreach sequence from Airtable contacts.",
      "Built a prompt QA loop that graded LLM outreach emails on 10 rubric criteria across six prompt versions.",
      "Kept the LLM from inventing details by passing only vetted contact fields, with JSON output under 60 words.",
    ],
  },
  {
    period: "Sep 2024 – Apr 2029",
    title: "B.Eng. Software Engineering (Co-op)",
    org: "McMaster University",
    where: "Hamilton, ON",
    kind: "education",
    points: [
      "Coursework: Data Structures & Algorithms, Software Design, Databases, Concurrent Systems.",
      "Engineering Award of Excellence, Bilingual Proficiency (Extended French), Honor Roll.",
    ],
  },
];

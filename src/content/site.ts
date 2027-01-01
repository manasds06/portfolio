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
  tagline: "Software engineering student building AI systems that hold up in production.",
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
    "I'm a Software Engineering student at McMaster University and was a software engineering intern at Palladium Security, where I built Clarity, a security operations dashboard deployed to five clients.",
    "Most of what I build puts AI inside software people depend on: multi-agent pipelines that investigate security cases, retrieval that cites its sources, and LLM features that fail safely when the model or the cloud does not cooperate.",
  ],
  facts: [
    { label: "Studying", value: "B.Eng. Software Engineering (Co-op), McMaster" },
    { label: "Graduating", value: "April 2029" },
    { label: "Based in", value: "Toronto, ON" },
    { label: "Speaks", value: "English, French (Extended French)" },
  ],
  awards: ["Engineering Award of Excellence", "Bilingual Proficiency (Extended French)", "Honor Roll"],
  coursework: ["Data Structures & Algorithms", "Software Design", "Databases", "Concurrent Systems"],
};

export const SKILLS: { group: string; items: string[] }[] = [
  { group: "Languages", items: ["Python", "TypeScript", "JavaScript", "Java", "C/C++", "SQL (PostgreSQL)", "HTML", "CSS"] },
  { group: "AI and LLM", items: ["RAG", "Model Context Protocol", "Google ADK", "PyTorch", "ONNX", "Gemini API", "Vertex AI", "OpenAI API", "Ollama"] },
  { group: "Frameworks", items: ["FastAPI", "React", "Next.js", "pandas", "SQLAlchemy", "Pydantic", "Prisma", "Playwright"] },
  { group: "Infrastructure", items: ["Docker", "Redis", "Cloud Run", "Supabase (pgvector)", "SQLite", "GitHub Actions", "Terraform", "Linux"] },
  { group: "Workflow", items: ["Git", "n8n", "Airtable", "Jira", "Confluence", "Postman"] },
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
    summary: "A chess trainer whose bots blunder the way real people do.",
    points: [
      "A 0.5M-parameter PyTorch ResNet trained on 3.2M Lichess moves matches real players 40.9% of the time vs 36.8% for Stockfish, on held-out games from a later month.",
      "Exported to ONNX, it runs in the browser at 1.3 ms per move as a new human-like opponent.",
      "Next.js trainer with 400 to 2000 Elo Stockfish bots running in a Web Worker.",
      "Weighted multi-line move sampling makes low-rated bots miss tactics like humans.",
      "An LLM blunder coach grounded in Stockfish evals, swappable across Ollama, Claude and Gemini.",
      "Explanations cached in IndexedDB and a 200-entry server LRU, capped at 20 LLM calls per session.",
      "50,000 Lichess puzzles with Elo-matched spaced repetition, covered by unit and Playwright tests.",
    ],
    stack: ["PyTorch", "ONNX", "TypeScript", "Next.js", "React", "Stockfish", "Prisma", "Playwright"],
    stats: [
      { label: "Human moves matched", value: "40.9%" },
      { label: "Puzzles", value: "50,000" },
      { label: "LLM cap", value: "20 / session" },
    ],
    link: "https://github.com/manasds06/blunder-guard",
    art: ["#dfdbd8", "#5b7cfa"],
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
    id: "clarity",
    title: "Clarity",
    kind: "Palladium Security · internship",
    summary: "A full-stack security operations dashboard, deployed to 5 clients.",
    points: [
      "FastAPI and React dashboard for security operations teams.",
      "Python SOAR integrations with Gemini on Vertex AI that auto-investigate cases and flag failed LLM runs.",
      "Google ADK multi-agent system: a manager agent delegates to 3 specialist agents.",
      "Prevents 503 errors at 20+ concurrent requests by serving Google's original summary instantly while 5 workers write a shorter one in the background and cache it in Redis.",
      "A Python pipeline loads nearly 2,000 SOAR case records into the dashboard, deployed to 5 clients by a 5-person team.",
      "Co-built Terraform and GitHub Actions deploys for Cloud Run, Secret Manager, Firestore and IAM, with separate production and sandbox environments.",
    ],
    stack: ["Python", "FastAPI", "React", "Google ADK", "Vertex AI", "Redis", "Cloud Run", "Terraform"],
    stats: [
      { label: "Clients", value: "5" },
      { label: "Concurrent requests", value: "20+" },
      { label: "Case records", value: "~2,000" },
    ],
    art: ["#33415c", "#7d8597"],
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
    id: "genestate",
    title: "GenEstate AI Platform",
    kind: "Personal project",
    summary: "One property in, a full set of listing copy and staged photos out.",
    points: [
      "FastAPI REST API with RAG grounding Gemini output in PostgreSQL (pgvector).",
      "Cut unsupported claims in generated listing copy from 5.0% to 1.6% across 1,100+ LLM-judged claims.",
      "Generates MLS listings, Instagram captions and cold-email copy from a single property input.",
      "Bank of Canada, CREA and TRREB scrapers with per-source TTLs, in a Dockerized backend.",
      "AI virtual staging: Gemini Vision detects the room type, then restages photos in 10 styles.",
    ],
    stack: ["Python", "FastAPI", "Gemini", "Supabase", "pgvector", "Docker"],
    stats: [
      { label: "Staging styles", value: "10" },
      { label: "Data sources", value: "3 scrapers" },
      { label: "Unsupported claims", value: "5.0% → 1.6%" },
    ],
    link: "https://github.com/manasds06/GenEstate",
    art: ["#55585a", "#e86fb0"],
  },
  {
    id: "a2l",
    title: "Avenue to Learn (D2L) MCP Server",
    kind: "Team project (4 people)",
    summary: "Lets AI agents query McMaster's D2L Brightspace through 18 tools.",
    points: [
      "Co-built a Python MCP server with 18 tools over Brightspace, used by 20+ McMaster students for coursework.",
      "Hybrid search fuses local embeddings with FTS5 BM25 via reciprocal rank fusion, and cites the file and page.",
      "Indexing document headings halved search misses from 6 to 3 and raised MRR from 0.805 to 0.842 on a 97-question retrieval test.",
      "Backed by pytest integration tests.",
    ],
    stack: ["Python", "MCP", "Playwright", "SQLite (FTS5)", "pytest"],
    stats: [
      { label: "Tools", value: "18" },
      { label: "Search", value: "Hybrid + RRF" },
      { label: "Citations", value: "File + page" },
    ],
    link: "https://github.com/manasds06/avenue2learn_mcp",
    art: ["#1a1a1a", "#fdbf57"],
  },
  {
    id: "rentbook",
    title: "RentBook",
    kind: "Personal project",
    summary: "One place for a small landlord to handle rent, leases, repairs and messages with tenants.",
    points: [
      "Next.js and Supabase app with separate sides for the landlord and the tenants.",
      "Built around Interac e-Transfer: a tenant marks rent as paid, and the landlord confirms it arrived.",
      "58 row-level security policies across 13 migrations keep tenants to their own records, with tests for what a tenant can and cannot reach.",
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
    title: "Lead Outreach Pipeline",
    kind: "Fiscal Elevate · internship",
    summary: "Cold outreach for a real estate AI startup, from raw leads to personalised emails.",
    points: [
      "n8n pipeline ingesting 1,000 to 2,000 lead batches into Airtable.",
      "A prompt-tuned OpenAI GPT model turns each batch into 100 to 200 personalised emails to realtors.",
      "Airtable and Google Sheets kept in sync through n8n loops, ending manual entry.",
    ],
    stack: ["n8n", "OpenAI API", "Airtable", "Google Sheets"],
    stats: [
      { label: "Leads / batch", value: "1,000–2,000" },
      { label: "Emails / batch", value: "100–200" },
      { label: "Manual entry", value: "None" },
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
    where: "Brampton, ON · Remote",
    kind: "work",
    points: [
      "Developed Clarity, a full-stack FastAPI/React security operations (SOC) dashboard, deployed to 5 clients.",
      "Built Python SOAR integrations with Gemini on Vertex AI that auto-investigate cases and flag failed LLM runs.",
      "Prevented 503 errors at 20+ concurrent requests by serving Google's original summary instantly while a pool of 5 workers writes a shorter one in the background and caches it in Redis.",
      "Built a multi-agent Google ADK system where a manager agent delegates to 3 specialist agents.",
      "Built a Python pipeline that loads nearly 2,000 SOAR case records into the dashboard, deployed to 5 clients by a 5-person team.",
      "Co-built Terraform and GitHub Actions deploys that provision Cloud Run, Secret Manager, Firestore and IAM, with separate production and sandbox environments.",
      "Designed Clarity's threat-risk radar chart from Vertex AI confidence scores and added live case-feed search.",
    ],
  },
  {
    period: "Jan 2026 – Apr 2026",
    title: "Software Engineering Intern",
    org: "Fiscal Elevate",
    where: "Remote",
    kind: "work",
    points: [
      "Built an n8n cold-outreach pipeline for a real estate AI startup, ingesting 1,000–2,000 lead batches into Airtable.",
      "Prompt-tuned an OpenAI GPT model to turn each lead batch into 100–200 personalized emails to realtors.",
      "Synced Airtable and Google Sheets by routing multi-field contact data through n8n loops, ending manual entry.",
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

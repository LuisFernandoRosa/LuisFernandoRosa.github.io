/* ============================================================
   NOTEBOOK CONTENT — everything written in the notebook lives here.
   The engine (notebook.js) lays it onto 7mm-ruled pages and turns
   them; you never place anything on a page by hand.

   Block types (each is one object in a `blocks` list):
     {t:'h1', text}            big hand-lettered title (2 lines)
     {t:'h2', text}            section heading, underlined
     {t:'h3', text}            small heading
     {t:'meta', text}          pencil line (dates, places)
     {t:'p', text}             paragraph — **bold**, *italic*, `code`, [link](url)
     {t:'md', text}            several paragraphs at once (blank line = new
                               paragraph, "> " = quote, "- " = list item)
     {t:'li', text}            one list item
     {t:'quote', text}         pulled quote
     {t:'note', text, align}   red-pen annotation (align: 'right' | 'center')
     {t:'job', org, when, role} CV entry header (follow with li items)
     {t:'kv', k, v}            label | value row
     {t:'tags', items:[...]}   boxed technology tags
     {t:'links', items:[[label, url], ...]}  url '#id' points inside the notebook
     {t:'sketch', lines, draw: s => {...}}   pen drawing, `lines` rows tall
     {t:'photo', lines, src?, caption}       photo taped in (no src = placeholder)
     {t:'gap', n}              n empty lines
     {t:'break'}               continue on a new page
     {t:'anchor', id}          a place the index can turn to

   Sketch pen (coordinates in px; the page is 456 wide, one line = 36):
     s.box(x,y,w,h,label?)  s.line(x1,y1,x2,y2)  s.arrow(x1,y1,x2,y2)
     s.hatch(x,y,w,h)  s.circle(cx,cy,r)  s.text(x,y,str,size?,anchor?)
     s.dash(x1,y1,x2,y2)

   Blog posts are not copied here: each entry names a slug and the
   engine reads writing/<slug>.md, so a post is written once.
   ============================================================ */

window.NOTEBOOK = {

  owner: {
    name: 'Luis Fernando da Rosa',
    role: 'AI / ML Engineer',
    place: 'Paraná, Brazil',
    started: '1999',
    github: 'https://github.com/LuisFernandoRosa',
    linkedin: 'https://www.linkedin.com/in/luisfernandodarosa',
    portrait: 'assets/img/portrait.jpg',
    hello: "Hi, I'm an AI Engineer with 6+ years of experience. Over the past few years, I've been working with international companies. This is my blog, my corner of the internet, where I share my thoughts and experiences.",
  },

  sections: [

  /* ───────────────────────── I · CV ───────────────────────── */
  {
    id: 'cv', numeral: 'I', title: 'Curriculum Vitae',
    subtitle: 'AI/ML Engineer · Agentic Systems · Production AI from 0→1',
    date: '13 · 12 · 26',
    items: [
      { id: 'cv-intro', title: 'Introduction' },
      { id: 'cv-exp', title: 'Professional experience' },
      { id: 'cv-edu', title: 'Education' },
      { id: 'cv-skills', title: 'Technical skills' },
      { id: 'cv-ach', title: 'Achievements' },
    ],
    blocks: [
      { t: 'anchor', id: 'cv-intro' },
      { t: 'h2', text: 'Introduction' },
      { t: 'p', text: 'I build AI systems that ship, not prototypes that stall. Six years across agentic systems, LLM pipelines, and computer vision.' },
      { t: 'p', text: 'I design multi-agent architectures, own the technical decisions end to end, and work through the constraints that actually decide whether AI reaches production: cost, latency, security, and messy data.' },
      { t: 'gap', n: 1 },
      { t: 'kv', k: 'based in', v: 'Paraná, Brazil' },
      { t: 'kv', k: 'focus', v: 'agentic systems · LLM pipelines · computer vision' },
      { t: 'kv', k: 'elsewhere', v: '[GitHub](https://github.com/LuisFernandoRosa) · [LinkedIn](https://www.linkedin.com/in/luisfernandodarosa) · [PDF résumé](assets/Luis-Fernando-Rosa-Resume.pdf)' },
      { t: 'note', text: 'production > prototypes', align: 'right' },

      { t: 'break' },
      { t: 'anchor', id: 'cv-exp' },
      { t: 'h2', text: 'Professional experience' },
      { t: 'job', org: 'Golabs Tech', when: 'Jun 2026 — now', role: 'AI Engineer' },
      { t: 'li', text: 'Architected a multi-agent engineering system inside a private payments codebase, with specialist agents for planning, backend, frontend, API, and documentation. A router classifies each request and dispatches it to the right agent.' },
      { t: 'li', text: 'Built the shared framework that standardizes tooling, state, and execution contracts, so adding a new agent no longer means rebuilding the scaffolding.' },
      { t: 'li', text: "Designed the eval harness that scores every agent on correctness, run-to-run consistency, and cost per task, then used those numbers to choose each agent's backing model. Added end-to-end tracing so a failure points to the exact step that broke." },
      { t: 'job', org: 'Arionkoder', when: 'Jun 2025 — May 2026', role: 'AI Engineer' },
      { t: 'li', text: 'Invented a `bot_id` HTML-injection technique that lets LLMs identify semantic regions without hand-crafted selectors. It became the core IP of the extraction product and generalized across more than 10 structurally diverse site templates.' },
      { t: 'li', text: 'Designed a 4-stage pipeline (region discovery → extraction → structuring → LLM-as-judge) that automated CMS population, cutting manual entry from hours to minutes per page while lowering per-run token cost.' },
      { t: 'job', org: 'Flow+', when: 'Nov 2023 — May 2025', role: 'AI Engineer' },
      { t: 'li', text: "Led the company's flagship AI product, a developer-burnout detector that reads Bitbucket and Jira telemetry and surfaces risk signals two to three weeks earlier than traditional indicators." },
      { t: 'li', text: 'Owned AI delivery across healthcare and productivity domains, from architecture through deployment, with full technical ownership and no dedicated engineering manager.' },
      { t: 'job', org: 'Freelance', when: 'Oct 2024 — Jan 2025', role: 'AI Engineer' },
      { t: 'li', text: 'Delivered a RAG pipeline (ChromaDB, LangChain) over financial and inventory corpora, turning hours of manual review into queries that answer in seconds. Automated classification, entity extraction, and summarization.' },
      { t: 'job', org: 'Pix Force', when: 'Feb 2023 — Dec 2023', role: 'Computer Vision Engineer' },
      { t: 'li', text: 'Shipped a LiDAR point-cloud system (Open3D, Trimesh) for coal-silo volume at <5% error, replacing a dangerous manual survey.' },
      { t: 'li', text: 'Built and deployed an OCR and GPT document-analysis system in Docker, cutting processing time by about 70% and letting a client handle three times the volume at the same headcount.' },
      { t: 'job', org: 'GETTER', when: 'May 2022 — Jan 2023', role: 'Computer Vision Engineer' },
      { t: 'li', text: 'Deployed vision models to IoT edge devices at <200ms latency on resource-constrained hardware, enabling a use case previously impossible on-device.' },
      { t: 'li', text: "Standardized the team's model delivery with Docker pipelines, eliminating ad-hoc deployment failures." },
      { t: 'job', org: 'LAMIA · UTFPR', when: 'Sep 2020 — Sep 2022', role: 'Computer Vision Lead & Researcher' },
      { t: 'li', text: 'Led a five-person CV research team across three projects, including Wood-Inspector, a patent-documented wood-quality inspection system built for the Amazon basin.' },
      { t: 'li', text: 'Managed a bare-metal Kubernetes cluster that supported concurrent training workloads on a budget of zero for managed infrastructure.' },
      { t: 'job', org: 'Silicon Village', when: 'Jul 2021 — Apr 2022', role: 'Software Engineer' },
      { t: 'li', text: 'Built an event-driven serverless backend (TypeScript, AWS Lambda, Firebase Functions) that absorbed traffic spikes without any infrastructure to manage, and automated its deployments with Docker and Kubernetes.' },

      { t: 'break' },
      { t: 'anchor', id: 'cv-edu' },
      { t: 'h2', text: 'Education' },
      { t: 'job', org: 'UTFPR', when: '', role: 'Bachelor in Computer Science' },
      { t: 'meta', text: 'Universidade Tecnológica Federal do Paraná' },
      { t: 'li', text: 'Research at LAMIA, the university\'s machine-intelligence lab (2020–2022): computer-vision lead on three projects.' },
      { t: 'gap', n: 1 },

      { t: 'anchor', id: 'cv-skills' },
      { t: 'h2', text: 'Technical skills' },
      { t: 'kv', k: 'agents & LLMs', v: 'LangGraph, LangChain, OpenAI & Azure OpenAI, Gemini, Claude / Claude Code, RAG, LLM-as-judge, structured outputs, prompt engineering' },
      { t: 'kv', k: 'reliability', v: 'Multi-agent orchestration, request routing, eval harnesses (accuracy / consistency / cost), end-to-end tracing, model selection' },
      { t: 'kv', k: 'ML & CV', v: 'TensorFlow, PyTorch, Keras, OpenCV, ONNX, Open3D & Trimesh, Tesseract OCR' },
      { t: 'kv', k: 'data', v: 'Pandas, NumPy, scikit-learn, ChromaDB, vector search, Firebase' },
      { t: 'kv', k: 'infra', v: 'Docker, Kubernetes (bare-metal), AWS Lambda, Azure, Linux, Git/GitHub automation · Python, TypeScript, Node.js' },

      { t: 'break' },
      { t: 'anchor', id: 'cv-ach' },
      { t: 'h2', text: 'Achievements' },
      { t: 'li', text: '**Wood-Inspector Amazônia** — computer-vision wood grading deployed in the Amazon basin and documented in a patent.' },
      { t: 'li', text: 'The `bot_id` technique became the core IP of an extraction product across 10+ site templates.' },
      { t: 'li', text: 'Coal-silo volume from LiDAR at under 5% error, replacing a dangerous manual survey.' },
      { t: 'li', text: 'Vision models on IoT edge devices under 200 ms.' },
      { t: 'note', text: 'patent ✓', align: 'right' },
    ],
  },

  /* ───────────────────────── II · PROJECTS ───────────────────────── */
  {
    id: 'projects', numeral: 'II', title: 'Projects',
    subtitle: 'What I built, how it fits together, what it ran on',
    date: '13 · 12 · 26',
    items: [
      { id: 'p-agents', title: 'Multi-agent engineering system', meta: '2026' },
      { id: 'p-extract', title: 'LLM extraction pipeline', meta: '2025' },
      { id: 'p-wood', title: 'Wood-Inspector Amazônia', meta: '2020' },
    ],
    blocks: [
      /* — project 1 — */
      { t: 'anchor', id: 'p-agents' },
      { t: 'meta', text: 'Golabs Tech · 2026 — now' },
      { t: 'h1', text: 'Multi-agent engineering system' },
      { t: 'p', text: 'Specialist agents for planning, backend, frontend, API and documentation, working inside a private payments codebase. A router classifies each incoming request and hands it to the agent that should own it.' },
      { t: 'sketch', lines: 7, draw: s => {
        s.box(0, 0, 108, 36, 'request'); s.arrow(110, 18, 164, 18);
        s.box(168, 0, 120, 36, 'router'); s.hatch(170, 2, 22, 32);
        s.arrow(292, 18, 346, 18); s.box(350, 0, 106, 36, 'tracing');
        const names = ['plan', 'backend', 'frontend', 'API', 'docs'];
        names.forEach((n, i) => { const x = i * 93; s.box(x, 90, 84, 36, n); s.arrow(228, 38, x + 42, 88); s.line(x + 42, 126, x + 42, 162); });
        s.box(0, 162, 456, 36, 'shared framework — tools · state · contracts');
        s.text(0, 238, 'eval harness:  correctness · consistency · cost / task', 17);
      } },
      { t: 'p', text: 'The shared framework standardizes tooling, state and execution contracts, so a new agent is a new specialist, not new scaffolding. An eval harness scores every agent on correctness, run-to-run consistency and cost per task — those numbers chose each agent\'s model.' },
      { t: 'tags', items: ['LangGraph', 'Claude', 'evals', 'tracing', 'Python'] },
      { t: 'stickers', lines: 5, items: [
        { shape: 'round', text: '5 agents', sub: '1 router', x: 26, y: 22, tilt: -9 },
        { shape: 'tag', text: 'evals ✓', sub: 'all green', x: 196, y: 40, tilt: 6, color: '#3e8d7e' },
        { shape: 'star', text: 'ship it', x: 340, y: 14, tilt: 12, color: '#d9a441' },
      ] },
      { t: 'note', text: 'private codebase: no public link', align: 'right' },

      /* — project 2 — */
      { t: 'break' },
      { t: 'anchor', id: 'p-extract' },
      { t: 'meta', text: 'Arionkoder · 2025 — 2026' },
      { t: 'h1', text: 'LLM extraction pipeline' },
      { t: 'p', text: 'Automated CMS population from existing websites. The trick is a `bot_id` injected into the HTML, so the model can name semantic regions without anyone writing selectors.' },
      { t: 'sketch', lines: 5, draw: s => {
        s.box(0, 0, 70, 36); s.box(8, 8, 70, 36); s.box(16, 16, 70, 36, 'HTML');
        s.text(100, 30, '+ bot_id on every region', 17);
        const st = ['regions', 'extract', 'structure', 'judge'];
        st.forEach((n, i) => { const x = i * 122; s.box(x, 90, 90, 36, n); if (i) s.arrow(x - 30, 108, x - 2, 108); });
        s.hatch(368, 92, 20, 32);
        s.line(411, 128, 411, 160); s.line(411, 160, 167, 160); s.arrow(167, 160, 167, 130);
        s.text(290, 154, 'retry', 15, 'middle');
        s.line(45, 54, 45, 88);
      } },
      { t: 'p', text: 'Four stages — region discovery, extraction, structuring, and an LLM-as-judge that sends weak results back. Manual entry went from hours to minutes per page, at a lower token cost per run, across 10+ structurally different templates.' },
      { t: 'tags', items: ['LLMs', 'LLM-as-judge', 'structured outputs', 'Python'] },

      /* — project 3 — */
      { t: 'break' },
      { t: 'anchor', id: 'p-wood' },
      { t: 'meta', text: 'LAMIA · UTFPR · 2020 — 2022' },
      { t: 'h1', text: 'Wood-Inspector Amazônia' },
      { t: 'p', text: 'A computer-vision system for wood quality inspection and classification, deployed in the Amazon basin and documented in a patent. I led the five-person research team behind it.' },
      { t: 'sketch', lines: 4, draw: s => {
        s.box(0, 18, 64, 44); s.circle(32, 40, 12); s.box(20, 8, 24, 10);
        s.text(32, 88, 'camera', 15, 'middle');
        s.arrow(70, 40, 112, 40);
        s.box(116, 18, 130, 44); s.hatch(118, 20, 126, 40);
        s.text(181, 88, 'board', 15, 'middle');
        s.arrow(252, 40, 294, 40);
        s.box(298, 18, 84, 44, 'model');
        s.arrow(386, 40, 412, 40);
        s.text(416, 30, 'A', 18); s.text(416, 50, 'B', 18); s.text(416, 70, 'C', 18);
      } },
      { t: 'p', text: 'Training ran on a bare-metal Kubernetes cluster we managed ourselves — concurrent workloads on a budget of zero for managed infrastructure.' },
      { t: 'tags', items: ['OpenCV', 'TensorFlow', 'Kubernetes', 'Python'] },
      { t: 'break' },
      { t: 'gap', n: 3, keep: true },
      { t: 'photo', lines: 8, wide: true, tilt: -1.2, src: 'notebook/img/wood-inspector.webp', alt: 'The Wood-Inspector classifier web app identifying a wood sample as Araucaria at 98.32%', caption: 'the classifier at work — Araucaria, 98.32%' },
      { t: 'gap', n: 1 },
      { t: 'note', text: 'patent-documented', align: 'right' },
    ],
  },

  /* ───────────────────────── III · BLOG ───────────────────────── */
  {
    id: 'blog', numeral: 'III', title: 'Blog',
    subtitle: 'Technical notes, personal thoughts, publications',
    date: '13 · 12 · 26',
    /* newest first. Each reads writing/<slug>.md (front matter + body).
       `sketch` is an optional drawing shown under the title. */
    posts: [
      { slug: 'symbiotic-relationship', sketch: { lines: 4, draw: s => {
        s.circle(178, 72, 62); s.circle(278, 72, 62);
        s.hatch(216, 22, 24, 100);
        s.text(150, 78, 'us', 18, 'middle'); s.text(306, 78, 'AI', 18, 'middle');
        s.text(420, 30, '?', 26, 'middle');
      } } },
      { slug: 'agent-sandbox-vm-history', sketch: { lines: 4, draw: s => {
        s.box(0, 10, 140, 110); s.text(70, 36, 'my mac', 15, 'middle');
        s.box(30, 54, 80, 44, 'folder');
        s.arrow(150, 66, 286, 66); s.arrow(286, 82, 150, 82);
        s.box(296, 10, 160, 110); s.hatch(298, 12, 156, 12);
        s.text(376, 58, 'VM', 20, 'middle'); s.text(376, 90, 'agent lives here', 14, 'middle');
      } } },
    ],
  },
  ],
};

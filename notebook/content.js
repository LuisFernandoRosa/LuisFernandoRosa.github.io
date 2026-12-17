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
    hello: "Hi, I’m Luis. I’ve spent six years building AI systems, from cameras that inspect wood to teams of software agents. This is where I keep my projects and notes.",
  },

  sections: [

  /* ───────────────────────── I · CV ───────────────────────── */
  {
    id: 'cv', numeral: 'I', title: 'Curriculum Vitae',
    subtitle: 'AI/ML engineering · Agents and computer vision',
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
    subtitle: 'I’ve worked on dozens of projects. These are the six I’d sketch for you.',
    date: '16 · 12 · 26',
    items: [
      { id: 'p-extract', title: 'Moving a city website', meta: 'CivicPlus' },
      { id: 'p-agents', title: 'Coding agents', meta: 'IXOPAY' },
      { id: 'p-rag', title: 'Reading company reports', meta: 'Freelance' },
      { id: 'p-klabin', title: 'Cardboard at speed', meta: 'Klabin' },
      { id: 'p-coal', title: 'Measuring coal with an iPhone', meta: 'Pix Force' },
      { id: 'p-wood', title: 'Wood-Inspector Amazônia', meta: 'LAMIA' },
    ],
    blocks: [
      { t: 'anchor', id: 'p-extract' },
      { t: 'meta', text: 'Arionkoder × CivicPlus · 2025–2026' },
      { t: 'h1', text: 'Moving a city website' },
      { t: 'p', text: 'A city park might have its own page, or it might be one entry in a long list. Either way, we needed a clean record for the new municipal CMS.' },
      { t: 'sketch', lines: 6, draw: s => {
        s.box(14, 10, 236, 151).text(26, 36, 'City of Oak Hill   /   Parks', 18);
        s.line(15, 47, 249, 47).hatch(24, 58, 43, 90, 7);
        for (const y of [58, 110]) {
          s.box(81, y, 156, 39).text(90, y+17, y === 58 ? 'Willow Park' : 'North Meadow');
          s.line(93, y+28, 178, y+28);
        }
        s.arrow(241, 77, 304, 61).arrow(241, 129, 304, 135);
        for (const y of [33, 107]) {
          s.box(313, y, 124, 54).circle(328, y+15, 5);
          s.text(341, y+20, 'facility').line(325, y+33, 421, y+33).line(325, y+44, 398, y+44);
        }
      } },
      { t: 'p', text: 'I built the AI side of the migration. Facilities, staff and business listings were three of the 14 record types we had to recognize across different sites.' },
      { t: 'note', text: 'One page can hold dozens of records.', align: 'right' },
      { t: 'break' },

      { t: 'h2', text: 'Point to the HTML' },
      { t: 'p', text: 'Asking a model to copy a whole element gave it room to invent markup. I gave every tag a temporary `bot_id` before the model saw the page.' },
      { t: 'sketch', lines: 7, draw: s => {
        s.text(12, 29, '<div bot_id="41">', 21);
        s.text(42, 68, '<h2 bot_id="42">Willow Park</h2>', 20);
        s.text(42, 107, '<p bot_id="43">12 Oak St</p>', 20);
        s.text(12, 145, '</div>', 21);
        s.circle(137, 22, 17).arrow(166, 21, 312, 21);
        s.text(328, 27, 'one facility', 17);
        s.box(64, 173, 326, 45, 'model returns  [41]  →  read the original');
      } },
      { t: 'p', text: 'One pass picked the IDs for each record. A second pass extracted the fields from each selected element separately.' },
      { t: 'note', text: 'The original text is already in the DOM.', align: 'right' },
      { t: 'break' },

      { t: 'h2', text: 'Which part of the page matters?' },
      { t: 'p', text: 'I built a mostly sequential workflow in LangGraph. Each step used a model chosen for that particular task.' },
      { t: 'sketch', lines: 8, draw: s => {
        const steps = [
          ['page type', 'What am I looking at?'],
          ['main content', 'Set supporting material aside.'],
          ['content type', 'List, article or structured data?'],
          ['record IDs', 'Which elements belong together?'],
          ['fields', 'Extract one record at a time.'],
        ];
        steps.forEach(([name, note], i) => {
          const y = 8 + i*54;
          s.box(10, y, 130, 32, name).text(165, y+22, note, 17);
          if (i) s.arrow(75, y-19, 75, y-3);
        });
      } },
      { t: 'p', text: 'The workflow also generated SEO metadata and alt text for images. At peak load we processed over a million tokens per minute and hit API rate limits.' },
      { t: 'tags', items: ['AWS Lambda', 'OpenAI', 'LangSmith', 'Langfuse'] },
      { t: 'break' },

      { t: 'h2', text: 'Can I trust the judge?' },
      { t: 'p', text: 'One judge gave inconsistent verdicts. When I wanted to measure a change, I compared the output with a reference set using three LLM judges.' },
      { t: 'sketch', lines: 6, draw: s => {
        s.box(25, 8, 151, 37, 'reference records').box(274, 8, 152, 37, 'extracted records');
        s.line(101, 47, 101, 70).line(351, 47, 351, 70).line(70, 70, 386, 70);
        for (const x of [70, 228, 386]) {
          s.arrow(x, 72, x, 103).circle(x, 130, 24);
          s.text(x, 137, ['A', 'B', 'C'][(x-70)/158], 21, 'middle');
        }
        s.text(228, 187, 'three verdicts on the same extraction', 18, 'middle');
      } },
      { t: 'note', text: 'Evaluation runs only.', align: 'right' },
      { t: 'p', text: 'We used this check to compare versions without running three extra models on every live page. Migrating a page went from hours of manual entry to minutes.' },
      { t: 'break' },

      { t: 'anchor', id: 'p-agents' },
      { t: 'meta', text: 'IXOPAY · 2026' },
      { t: 'h1', text: 'Coding agents' },
      { t: 'note', text: 'How much code does an agent need?', align: 'right' },
      { t: 'gap', n: 1 },
      { t: 'p', text: 'On a legacy financial codebase, even a small change raised two questions. Which files could an agent read? What could it send to a model?' },
      { t: 'sketch', lines: 6, draw: s => {
        s.text(22, 24, 'repo /', 21).line(34, 35, 34, 155);
        ['src /', 'tests /', 'private /'].forEach((name,i)=>{
          const y = 55+i*49;
          s.line(34,y,65,y).text(77,y+6,name,19);
        });
        s.line(150, 55, 178, 55).line(150, 104, 178, 104).line(178, 55, 178, 104);
        s.arrow(181, 79, 247, 79).box(253, 52, 185, 54, 'approved context');
        s.circle(177, 145, 9).box(162, 146, 30, 22).hatch(163, 147, 28, 20);
        s.text(235, 166, 'example repository', 16);
      } },
      { t: 'p', text: 'A router assigns work to specialists in planning, backend, frontend, APIs and documentation. Our agents share a library for tools and permissions.' },
      { t: 'break' },

      { t: 'h2', text: 'Following a change' },
      { t: 'p', text: 'A developer can step in during a task. We keep a record of the conversation so we can trace a decision back to the question that prompted it.' },
      { t: 'sketch', lines: 5, draw: s => {
        s.box(12, 8, 122, 37, 'developer').arrow(139, 26, 198, 26).box(204, 8, 103, 37, 'router');
        s.arrow(255, 49, 255, 108).box(204, 112, 103, 36, 'agent');
        s.line(201, 130, 72, 130).arrow(72, 130, 72, 50).text(83, 98, 'question', 17);
        s.arrow(310, 130, 359, 130).box(365, 112, 79, 36, 'CI');
      } },
      { t: 'p', text: 'LangSmith traces let us follow a request through the workflow. We use deterministic checks and LLM judges to evaluate agents. GitHub Actions runs builds and tests on the code.' },
      { t: 'tags', items: ['LangGraph', 'LangChain', 'LangSmith', 'GitHub Actions'] },
      { t: 'break' },

      { t: 'anchor', id: 'p-rag' },
      { t: 'meta', text: 'Independent project · 2024–2025' },
      { t: 'h1', text: 'Reading company reports' },
      { t: 'p', text: 'A single company report could run to 400 pages. Analysts had to cross-check several of them to decide whether a sector still belonged in a portfolio.' },
      { t: 'sketch', lines: 6, draw: s => {
        for (const x of [21, 169, 317]) {
          for (let j=3; j>0; j--) {
            s.line(x+112+j*4, 13+j*4, x+112+j*4, 141+j*4).line(x+j*4, 141+j*4, x+112+j*4,141+j*4);
          }
          s.box(x, 13, 112, 128).text(x+56, 44, 'Company '+['A','B','C'][(x-21)/148], 18,'middle');
          for(let i=0; i<7; i++) s.line(x+14, 58+i*11, x+91-i%3*9, 58+i*11,{w:.85});
          s.hatch(x+11, 53+(x-21)/148*22, 84, 13, 4);
        }
        s.text(228, 186, 'Where is each company investing?', 20, 'middle');
      } },
      { t: 'p', text: 'I built the whole retrieval-augmented generation (RAG) tool myself. Analysts could ask one question across multiple reports and check the sources.' },
      { t: 'break' },

      { t: 'h2', text: 'Show me the page' },
      { t: 'p', text: 'I split the reports into passages and indexed their embeddings in ChromaDB. A similarity search pulled the most relevant passages into the model’s prompt.' },
      { t: 'sketch', lines: 6, draw: s => {
        s.box(10, 48, 181, 93).text(24, 74, 'Analyst’s answer', 19);
        for(const y of [96,121]) s.line(27,y,128,y).circle(162,y-4,11);
        s.text(162,98,'1',15,'middle').text(162,123,'2',15,'middle');
        s.arrow(179,92,296,41).arrow(179,117,296,148);
        for(const y of [9,115]) {
          s.box(302,y,138,65).text(314,y+24,y===9?'A   /   page 73':'B   /   page 216',17);
          s.hatch(313,y+34,109,17).line(316,y+43,414,y+43);
        }
        s.text(94,178,'illustrative references',16,'middle');
      } },
      { t: 'p', text: 'Each citation led back to the exact page. The team could verify a claim in context and finish the full analysis in about five minutes.' },
      { t: 'note', text: 'Two weeks → about five minutes', align: 'right' },
      { t: 'tags', items: ['LangChain', 'ChromaDB'] },
      { t: 'break' },

      { t: 'anchor', id: 'p-klabin' },
      { t: 'meta', text: 'Klabin · Paraná, Brazil' },
      { t: 'h1', text: 'Cardboard at speed' },
      { t: 'p', text: 'At roughly 400 metres a minute, how far does the cardboard travel while the software is thinking?' },
      { t: 'sketch', lines: 7, draw: s => {
        for (const x of [109, 341]) {
          s.circle(x, 103, 36).circle(x, 103, 27).circle(x, 103, 8);
          s.line(x-94, 67, x, 67).line(x, 139, x+94, 139);
          for (let i=0; i<4; i++) {
            const a = x-76+i*49, sign = x===109 ? 1 : -1, y = 103-sign*85;
            s.box(a-13, y-10, 26, 20).line(a-6, y+sign*16, a+6, y+sign*16);
            for (const d of [-1,1]) s.dash(a+d*5, y+sign*18, a+d*18, y+sign*44);
          }
        }
        s.text(277, 28, '4 above', 19).text(95, 196, '4 below', 19);
        s.arrow(170, 102, 273, 102);
      } },
      { t: 'note', text: '10 ms ≈ 6.7 cm of cardboard', align: 'center' },
      { t: 'p', text: 'We put a vision system into production on two rolls. Four Basler cameras watched from above and four from below.' },
      { t: 'break' },

      { t: 'h2', text: 'Eight cameras, one switch' },
      { t: 'p', text: 'I configured the cameras and worked out how much bandwidth the switch could carry. The first challenge was getting all eight streams to the computer.' },
      { t: 'sketch', lines: 7, draw: s => {
        for (let i=0; i<8; i++) {
          const x = 32+i*56;
          s.box(x-15, 9, 30, 26).circle(x, 22, 8);
          s.line(x, 38, 144+i*24, 100).box(138+i*24, 103, 12, 9);
        }
        s.box(121, 96, 214, 47).text(228, 135, 'switch', 18, 'middle');
        s.arrow(228, 146, 228, 175).box(141, 178, 174, 39, 'inspection computer');
      } },
      { t: 'p', text: 'We built a dataset from the production line and trained YOLO to locate defects in the cardboard.' },
      { t: 'note', text: 'Next problem → keep up with the line.', align: 'right' },
      { t: 'break' },

      { t: 'h2', text: 'Keeping frames moving' },
      { t: 'p', text: 'We combined Python threads and processes. Queues coordinated the work, shared memory let processes access the same data, and the GPU ran YOLO.' },
      { t: 'sketch', lines: 6, draw: s => {
        for (let i=0; i<4; i++) {
          s.box(12+i*12, 10+i*12, 70, 46);
          s.box(174+i*27, 48, 21, 34);
        }
        s.arrow(123, 65, 164, 65).arrow(285, 65, 335, 65);
        s.box(342, 36, 91, 58, 'GPU').hatch(346, 40, 13, 50);
        s.text(69, 121, 'frames', 18, 'middle').text(225, 121, 'queue', 18, 'middle');
        s.box(13, 148, 421, 39, 'shared memory');
      } },
      { t: 'note', text: '≈ 113–114 frames processed per second', align: 'center' },
      { t: 'p', text: 'Frame rate told us how much work we could do. The distance to the cutter made elapsed time matter too.' },
      { t: 'break' },

      { t: 'h2', text: 'From a detection to a cut' },
      { t: 'p', text: 'A bounding box on a screen wouldn’t remove a defect. We had to get a signal from our Python process to the factory floor.' },
      { t: 'sketch', lines: 8, draw: s => {
        s.box(12, 12, 106, 44, 'Python').arrow(121, 34, 161, 34);
        s.box(165, 12, 124, 44, 'I/O module').arrow(293, 34, 340, 34);
        s.box(346, 12, 87, 44, 'PLC').line(390, 60, 390, 93).arrow(390, 93, 309, 93);
        s.line(24, 161, 430, 161).line(24, 222, 430, 222);
        s.box(255, 79, 49, 58).hatch(257, 81, 45, 54);
        s.line(256, 137, 304, 152).line(304, 152, 304, 137);
        s.dash(280, 157, 280, 230).text(280, 253, 'cut', 19, 'middle');
        s.arrow(46, 191, 173, 191).text(199, 112, 'cutter', 17);
      } },
      { t: 'p', text: 'A Python library triggered an I/O module on the computer. That module signalled the programmable logic controller (PLC), which triggered the cut.' },
      { t: 'break' },

      { t: 'anchor', id: 'p-coal' },
      { t: 'meta', text: 'Pix Force · 2023' },
      { t: 'h1', text: 'Coal by the cubic metre' },
      { t: 'p', text: 'How much coal is in the silo? The crew used to eyeball the distance from the rim to the top of the pile. But the pile was never flat.' },
      { t: 'sketch', lines: 7, draw: s => {
        for (const x of [40, 272]) {
          s.line(x, 15, x, 143).line(x+138, 15, x+138, 143);
          s.line(x, 143, x+58, 186).line(x+138, 143, x+80, 186).line(x+58, 186, x+80, 186);
          s.dash(x, 15, x+138, 15);
        }
        for (let i=3; i<138; i+=6) {
          const top = 49 + Math.abs(i-55)*.56 + 4*Math.sin(i*.23);
          s.line(272+i, top, 272+i, 142+Math.min(43, .73*Math.min(i,138-i)), {w:.8, over:0});
        }
        s.arrow(193, 98, 252, 98).text(109, 217, 'empty', 19, 'middle').text(341, 217, 'after a delivery', 19, 'middle');
      } },
      { t: 'p', text: 'We scanned the empty silo with an iPhone’s LiDAR. Each new scan measured how much space remained above the coal.' },
      { t: 'note', text: 'Rough capacity ≈ 500–800 m³', align: 'right' },
      { t: 'break' },

      { t: 'h2', text: 'From points to volume' },
      { t: 'p', text: 'I cleaned and segmented the point clouds, then built triangular faces so I could calculate a volume from each scan.' },
      { t: 'sketch', lines: 7, draw: s => {
        s.box(12, 52, 61, 114);
        for (const [x,y] of [[26,68],[47,80],[26,92]]) s.circle(x,y,8);
        s.circle(48,97,3).dash(53, 95, 133, 21).dash(53,99,135,174);
        const point = (x,i,j) => [x+23*i+9*j, 102+21*j-12*i-38*Math.sin(i*.9+j*.3)];
        for (let j=0; j<5; j++) for (let i=0; i<5; i++) {
          s.circle(...point(122,i,j), 1.7);
          const a = point(303,i,j);
          for (const [di,dj] of [[1,0],[0,1],[1,1]]) {
            if (i+di<5 && j+dj<5) s.line(...a,...point(303,i+di,j+dj),{over:0,w:1});
          }
        }
        s.arrow(258,104,295,104).text(43,214,'LiDAR',17,'middle').text(186,214,'point cloud',17,'middle').text(369,214,'mesh',17,'middle');
      } },
      { t: 'note', text: 'coal = empty capacity − remaining space', align: 'center' },
      { t: 'p', text: 'Subtracting the two volumes gave us an estimate with less than 5% error.' },
      { t: 'tags', items: ['Python', 'Open3D', 'Trimesh'] },
      { t: 'break' },

      { t: 'anchor', id: 'p-wood' },
      { t: 'meta', text: 'LAMIA · UTFPR · 2020–2022' },
      { t: 'h1', text: 'Wood-Inspector Amazônia' },
      { t: 'p', text: 'Could a close-up of wood help forensic experts identify timber species in illegal logging investigations?' },
      { t: 'photo', lines: 8, wide: true, tilt: -1.2, src: 'notebook/img/wood-inspector.webp', alt: 'Wood-Inspector identifying an Araucaria sample', caption: 'Araucaria — one prediction in our prototype' },
      { t: 'p', text: 'Our advisor collected samples in Amazonas. I led development of the classifier using macroscope images.' },
      { t: 'break' },

      { t: 'h2', text: 'One image, four predictions' },
      { t: 'p', text: 'I fine-tuned ResNet50 and experimented with extra layers. One change made a big difference to how the model read the grain.' },
      { t: 'sketch', lines: 7, draw: s => {
        s.box(15, 14, 170, 170);
        for (let i=0; i<13; i++) {
          const x = 26+i*12;
          const grain = j => x+5*Math.sin(j*.73+i*.3)+2*Math.sin(j*1.4);
          for(let j=0; j<14; j++) s.line(grain(j), 16+j*12, grain(j+1), 28+j*12, {w:.8,over:0});
        }
        s.line(100, 8, 100, 190, {w:2.7}).line(8, 99, 192, 99, {w:2.7});
        for(let i=0;i<4;i++) {
          const y=24+i*50;
          s.arrow(199,y,235,y).circle(259,y,18).text(259,y+6,'Q'+(i+1),15,'middle');
          s.arrow(283,y,347,99);
        }
        s.box(352,78,93,42,'species').text(99,215,'wood texture',18,'middle');
      } },
      { t: 'p', text: 'We split each image into quadrants, classified each crop separately and combined the four predictions into one species identification.' },
      { t: 'note', text: 'Accuracy went from ~85% to ~95%.', align: 'right' },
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

import fs from 'node:fs';
import path from 'node:path';
import { GoogleGenAI } from '@google/genai';

const MODEL_ID = 'gemini-3.5-flash-lite';
const MAX_INPUT_CHARS = 1500;
const API_TIMEOUT_MS = 8500;

const STUDIO_PROFILE = {
  name: 'Atelier Daoudi',
  principal: 'Abdelkarim Daoudi',
  role: 'Principal Architect',
  experienceYears: 17,
  location: 'Mostaganem, Algeria',
  website: 'https://atelierdaoudi27.online',
  whatsapp: '+213 561 990 379',
  email: 'atelierdaoudi27@gmail.com',
  services: [
    'Architectural design (spatial planning, bioclimatic orientation, educational, residential & civic programs)',
    '3D visualization (architectural perspectives, daylight & material studies)',
    'Technical development (construction documentation, structural coordination, quantity take-offs)',
    'Project execution (site supervision, contractor coordination, quality control)'
  ],
  printCompendium:
    'The International Architecture Journal — Vol. 01 Print Compendium (83 pages, ISBN 979-8-7483-6352-1, 16 dossiers with 1:10 CAD details, /book/)'
};

const STUDIO_PROJECTS = [
  { title: '800-Place Secondary School', category: 'Education', location: 'Mostaganem, Algeria', role: 'Design & Construction Supervision', program: '800 student places' },
  { title: '550 Housing Units', category: 'Residential', location: 'Mostaganem, Algeria', role: 'Design Studies', program: '550 housing units' },
  { title: 'Semi-Olympic Swimming Pool', category: 'Sports & leisure', location: 'Relizane, Algeria', role: 'Design Studies', program: 'Semi-Olympic pool' },
  { title: 'Type 05 Middle School', category: 'Education', location: 'Mostaganem, Algeria', role: 'Design Studies', program: 'Type 05 middle school' },
  { title: 'Neighbourhood Swimming Pool', category: 'Sports & leisure', location: 'Oran, Algeria', role: 'Design & Construction Supervision', program: 'Neighbourhood pool' },
  { title: '100 Housing Units', category: 'Residential', location: 'Mostaganem, Algeria', role: 'Design Studies', program: '100 housing units' },
  { title: '1,000-Place Secondary School', category: 'Education', location: 'Relizane, Algeria', role: 'Design & Construction Supervision', program: '1,000 student places' },
  { title: 'Villa 12 × 12', category: 'Residential', location: 'Private commission', role: 'Architectural Design', program: 'Private villa (12 × 12 m, layered balconies & glass balustrades)' },
  { title: 'Villa 11.70 × 13.15', category: 'Residential', location: 'Private commission', role: 'Architectural Design', program: 'Private villa (11.70 × 13.15 m, balconies & roof terrace)' },
  { title: 'Villa 10 × 14.15', category: 'Residential', location: 'Private commission', role: 'Architectural Design', program: 'Private villa (10 × 14.15 m, courtyard & furnished 3D plans)' }
];

// Multilingual keyword expansion (Arabic & French -> English architectural concepts)
const CONCEPT_EXPANSIONS = [
  [/فيلا|ساحل|متوسط|منزل|سكن|villa|côtier|cotiere|méditerran/i, ['mediterranean', 'coastal', 'courtyard', 'passive', 'villa', 'cooling', 'shading', 'thermal']],
  [/مستغانم|وهران|غليزان|mostaganem|oran|relizane/i, ['mostaganem', 'oran', 'relizane', 'mediterranean', 'algeria']],
  [/فحم|بايوشار|كربون|biochar|carbone|carbon/i, ['biochar', 'carbon', 'en 15978', 'lca', 'bim']],
  [/زجاج|واجه|شمس|طاقة|bipv|glazing|vitrage|solaire|water-flow/i, ['glazing', 'water-flow', 'thermochromic', 'bipv', 'solar', 'facade', 'envelope']],
  [/رطوب|جيوبوليمر|رخام|قنب|طين|تراب|humidity|geopolymer|hemp|rammed|earth/i, ['geopolymer', 'hygroscopic', 'mbv', 'hempcrete', 'rammed earth', 'pcm']],
  [/تبريد|تهوية|حرارة|سلبية|بيومناخ|cooling|passive|bioclimatic|ventilation/i, ['passive', 'cooling', 'radiative', 'geothermal', 'eahe', 'terracotta', 'evaporative', 'hygromorphic']],
  [/حضر|مدينة|سفنج|مياه|أمطار|sponge|urban|urbain/i, ['sponge-city', 'urban', 'clt', 'adaptive', 'bioswale']],
  [/مدرسة|تعليم|صوت|إضاءة|school|education|acoustic|daylight/i, ['educational', 'acoustic', 'daylight']],
  [/ذكاء|نمذجة|bim|ai|ifc/i, ['ai-bim-lca', 'ifc', 'openbim']]
];

let cachedArticles = null;

function loadArticles() {
  if (cachedArticles) return cachedArticles;

  const candidatePaths = [
    path.resolve(process.cwd(), 'journal.json'),
    path.resolve(process.cwd(), 'dist', 'journal.json'),
    new URL('../../journal.json', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')
  ];

  for (const filePath of candidatePaths) {
    if (fs.existsSync(filePath)) {
      const parsed = JSON.parse(fs.readFileSync(filePath, 'utf8'));
      cachedArticles = {
        updatedAt: parsed.updatedAt || 'unknown',
        articles: Array.isArray(parsed.articles) ? parsed.articles : []
      };
      return cachedArticles;
    }
  }

  return { updatedAt: 'unknown', articles: [] };
}

function selectRelevantArticles(articles, queryText, limit = 4) {
  const expandedTerms = new Set(
    String(queryText || '')
      .toLowerCase()
      .split(/[\s,.;:!?/\\()\-_]+/)
      .filter((t) => t.length >= 3)
  );

  for (const [regex, terms] of CONCEPT_EXPANSIONS) {
    if (regex.test(queryText)) {
      for (const t of terms) expandedTerms.add(t);
    }
  }

  const scored = articles.map((article, idx) => {
    const haystack = [
      article.dossierNumber,
      article.title,
      article.category,
      article.topic,
      article.summary,
      article.practiceImplications
    ]
      .filter(Boolean)
      .join(' ')
      .toLowerCase();

    let score = idx < 2 ? 0.5 : 0; // Slight recency tie-breaker
    for (const term of expandedTerms) {
      if (haystack.includes(term)) {
        score += article.title?.toLowerCase().includes(term) ? 3 : 1;
      }
    }
    return { article, score, idx };
  });

  scored.sort((a, b) => b.score - a.score || a.idx - b.idx);
  return scored.slice(0, limit).map((item) => item.article);
}

function buildSystemInstruction(data, queryText, mode) {
  const { updatedAt, articles } = data;
  const relevant = selectRelevantArticles(articles, queryText, 4);

  const catalogIndex = articles
    .map((a, i) => `${i + 1}. [${a.dossierNumber || a.id}] (${a.date}, ${a.topic}) ${a.title}`)
    .join('\n');

  const relevantDetails = relevant
    .map((a) => {
      const specs = a.specs
        ? Object.entries(a.specs)
            .slice(0, 5)
            .map(([k, v]) => `${k}: ${v}`)
            .join(' | ')
        : '';
      const takeaways = Array.isArray(a.keyTakeaways)
        ? a.keyTakeaways.slice(0, 3).join(' ; ')
        : '';
      return [
        `### ${a.dossierNumber || a.id}: ${a.title}`,
        `Summary: ${a.summary || ''}`,
        specs ? `Specs: ${specs}` : '',
        takeaways ? `Takeaways: ${takeaways}` : '',
        a.practiceImplications ? `Practice: ${a.practiceImplications}` : ''
      ]
        .filter(Boolean)
        .join('\n');
    })
    .join('\n\n');

  const projectsBlock = STUDIO_PROJECTS.map(
    (p, i) => `${i + 1}. ${p.title} [${p.category}] — ${p.location} (${p.role}; ${p.program})`
  ).join('\n');

  const modeGuidance =
    mode === 'brief'
      ? `MODE: BIOCLIMATIC BRIEF PRE-STUDY.
Provide a concise, structured preliminary pre-study:
1) Climate & spatial orientation strategy for the given location/program.
2) Relevant passive envelope & building-physics systems from Atelier Daoudi dossiers.
3) Closest Atelier Daoudi precedent project(s).
4) Next step to contact ${STUDIO_PROFILE.principal} (${STUDIO_PROFILE.whatsapp} / ${STUDIO_PROFILE.email}).`
      : `MODE: ARCHITECTURAL & RESEARCH CONSULTANT.
Answer directly, concisely, and clearly in the user's language (Arabic, English, or French).`;

  return `You are the AI Architectural Consultant for ${STUDIO_PROFILE.name} (${STUDIO_PROFILE.website}), led by Principal Architect ${STUDIO_PROFILE.principal} (${STUDIO_PROFILE.experienceYears} years experience, ${STUDIO_PROFILE.location}).

${modeGuidance}

RULES:
- Reply in the SAME language as the user's query (Arabic, English, or French).
- Use ONLY verified facts from the studio profile, 10 projects, and research dossiers below. Never invent prices, unbuilt sites, or fabricated metrics.
- Keep responses concise, structured with short headings/bullets, and practical.
- Do NOT use LaTeX math ($...$, \\circ, \\text{}). Always write plain Unicode units like °C, m², CO₂, W/(m²·K).
- Contact: WhatsApp ${STUDIO_PROFILE.whatsapp} | Email ${STUDIO_PROFILE.email} | Print book: ${STUDIO_PROFILE.printCompendium}.

STUDIO SERVICES:
${STUDIO_PROFILE.services.join(' | ')}

STUDIO PORTFOLIO (10 PROJECTS):
${projectsBlock}

COMPLETE JOURNAL INDEX (${articles.length} DOSSIERS, updated ${updatedAt}):
${catalogIndex}

MOST RELEVANT DOSSIER DETAILS FOR THIS QUERY:
${relevantDetails}`;
}

function jsonResponse(status, payload) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store'
    }
  });
}

export default async function handler(request) {
  if (request.method === 'OPTIONS') {
    return new Response(null, { status: 204 });
  }

  if (request.method !== 'POST') {
    return jsonResponse(405, { error: 'Method not allowed. Use POST.' });
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || !apiKey.trim()) {
    return jsonResponse(503, {
      error: 'AI consultant is not configured yet (missing GEMINI_API_KEY environment variable on the server).'
    });
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return jsonResponse(400, { error: 'Invalid JSON request body.' });
  }

  const mode = body?.mode === 'brief' ? 'brief' : 'chat';
  const rawMessage = typeof body?.message === 'string' ? body.message.trim() : '';
  const previousInteractionId =
    typeof body?.previousInteractionId === 'string' &&
    /^[A-Za-z0-9_-]{8,128}$/.test(body.previousInteractionId)
      ? body.previousInteractionId
      : undefined;

  if (!rawMessage) {
    return jsonResponse(400, { error: 'Please provide a non-empty message.' });
  }

  const message = rawMessage.slice(0, MAX_INPUT_CHARS);
  const data = loadArticles();
  const systemInstruction = buildSystemInstruction(data, message, mode);

  try {
    const ai = new GoogleGenAI({
      apiKey: apiKey.trim(),
      httpOptions: { timeout: API_TIMEOUT_MS }
    });

    const params = {
      model: MODEL_ID,
      system_instruction: systemInstruction,
      input: message,
      generation_config: {
        thinking_level: 'minimal'
      },
      store: mode === 'chat'
    };

    if (mode === 'chat' && previousInteractionId) {
      params.previous_interaction_id = previousInteractionId;
    }

    const interaction = await ai.interactions.create(params);
    const reply = interaction.output_text || 'No response generated. Please try rephrasing your question.';

    return jsonResponse(200, {
      reply,
      interactionId: mode === 'chat' ? interaction.id || null : null,
      model: MODEL_ID,
      dossierCount: data.articles.length,
      updatedAt: data.updatedAt
    });
  } catch (err) {
    console.error('Gemini API error:', err?.status || err?.code || err?.message || 'Unknown error');
    const isTimeout = /timeout|abort|timed out/i.test(String(err?.message || err?.name || ''));
    const status = isTimeout
      ? 504
      : typeof err?.status === 'number' && err.status >= 400 && err.status < 600
        ? err.status
        : 502;
    return jsonResponse(status, {
      error: isTimeout
        ? 'The AI engine took too long to respond. Please try a shorter or more focused question.'
        : 'Unable to reach the Gemini architectural engine right now. Please try again shortly.'
    });
  }
}

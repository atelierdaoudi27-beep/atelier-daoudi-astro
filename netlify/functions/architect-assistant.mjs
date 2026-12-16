import fs from 'node:fs';
import path from 'node:path';
import { GoogleGenAI } from '@google/genai';

const MODEL_ID = 'gemini-4-hydrogen';
const MAX_INPUT_CHARS = 2000;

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
    '3D visualization (high-fidelity architectural perspectives, daylight & material studies)',
    'Technical development (construction documentation, structural coordination, quantity take-offs)',
    'Project execution (practical site supervision, contractor coordination, quality control)'
  ],
  printCompendium:
    'The International Architecture Journal — Vol. 01 Print Compendium (83 pages, 8.5" x 11", ISBN 979-8-7483-6352-1, 16 dossiers with 1:10 CAD details, available at /book/)'
};

const STUDIO_PROJECTS = [
  {
    id: 'mostaganem-secondary-800',
    title: '800-Place Secondary School',
    category: 'Education',
    location: 'Mostaganem, Algeria',
    role: 'Design & Construction Supervision',
    program: '800 student places'
  },
  {
    id: 'mostaganem-550',
    title: '550 Housing Units',
    category: 'Residential',
    location: 'Mostaganem, Algeria',
    role: 'Design Studies',
    program: '550 housing units'
  },
  {
    id: 'relizane-pool',
    title: 'Semi-Olympic Swimming Pool',
    category: 'Sports & leisure',
    location: 'Relizane, Algeria',
    role: 'Design Studies',
    program: 'Semi-Olympic pool'
  },
  {
    id: 'mostaganem-middle-05',
    title: 'Type 05 Middle School',
    category: 'Education',
    location: 'Mostaganem, Algeria',
    role: 'Design Studies',
    program: 'Type 05 middle school'
  },
  {
    id: 'oran-pool',
    title: 'Neighbourhood Swimming Pool',
    category: 'Sports & leisure',
    location: 'Oran, Algeria',
    role: 'Design & Construction Supervision',
    program: 'Neighbourhood pool'
  },
  {
    id: 'mostaganem-100',
    title: '100 Housing Units',
    category: 'Residential',
    location: 'Mostaganem, Algeria',
    role: 'Design Studies',
    program: '100 housing units'
  },
  {
    id: 'relizane-secondary-1000',
    title: '1,000-Place Secondary School',
    category: 'Education',
    location: 'Relizane, Algeria',
    role: 'Design & Construction Supervision',
    program: '1,000 student places'
  },
  {
    id: 'villa-12x12',
    title: 'Villa 12 × 12',
    category: 'Residential',
    location: 'Private commission',
    role: 'Architectural Design',
    program: 'Private villa (12 × 12 m footprint, layered balconies & glass balustrades)'
  },
  {
    id: 'villa-1170x1315',
    title: 'Villa 11.70 × 13.15',
    category: 'Residential',
    location: 'Private commission',
    role: 'Architectural Design',
    program: 'Private villa (11.70 × 13.15 m, generous balconies & roof terrace)'
  },
  {
    id: 'villa-10x1415',
    title: 'Villa 10 × 14.15',
    category: 'Residential',
    location: 'Private commission',
    role: 'Architectural Design',
    program: 'Private villa (10 × 14.15 m, courtyard & furnished 3D spatial layout)'
  }
];

let cachedKnowledge = null;

/**
 * Resolve journal.json across Netlify bundle and local dev environments,
 * returning a compact grounded digest for prompt injection.
 */
function loadJournalKnowledge() {
  if (cachedKnowledge) return cachedKnowledge;

  const candidatePaths = [
    path.resolve(process.cwd(), 'journal.json'),
    path.resolve(process.cwd(), 'dist', 'journal.json'),
    new URL('../../journal.json', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')
  ];

  let rawJson = null;
  for (const filePath of candidatePaths) {
    if (fs.existsSync(filePath)) {
      rawJson = fs.readFileSync(filePath, 'utf8');
      break;
    }
  }

  if (!rawJson) {
    return {
      updatedAt: 'unknown',
      dossier: 'Atelier Daoudi Research Review',
      dossierCount: 0,
      digest: 'No journal.json file found in bundle.'
    };
  }

  const parsed = JSON.parse(rawJson);
  const articles = Array.isArray(parsed.articles) ? parsed.articles : [];

  const digestLines = articles.map((a, idx) => {
    const specsEntries = a.specs
      ? Object.entries(a.specs)
          .slice(0, 6)
          .map(([k, v]) => `${k}: ${v}`)
          .join(' | ')
      : '';
    const takeaways = Array.isArray(a.keyTakeaways)
      ? a.keyTakeaways.slice(0, 3).join(' ; ')
      : '';
    return [
      `[${idx + 1}] ${a.dossierNumber || a.id} (${a.date}, topic: ${a.topic}) — ${a.title}`,
      `Summary: ${a.summary || ''}`,
      specsEntries ? `Key Specs: ${specsEntries}` : '',
      takeaways ? `Takeaways: ${takeaways}` : '',
      a.practiceImplications ? `Practice: ${a.practiceImplications}` : ''
    ]
      .filter(Boolean)
      .join('\n');
  });

  cachedKnowledge = {
    updatedAt: parsed.updatedAt || 'unknown',
    dossier: parsed.dossier || 'Atelier Daoudi Research Review',
    dossierCount: articles.length,
    digest: digestLines.join('\n\n')
  };
  return cachedKnowledge;
}

function buildSystemInstruction(knowledge, mode) {
  const projectsBlock = STUDIO_PROJECTS.map(
    (p, i) => `- (${i + 1}) ${p.title} [${p.category}] — ${p.location} | Scope: ${p.role} | Program: ${p.program}`
  ).join('\n');

  const modeGuidance =
    mode === 'brief'
      ? `MODE: BIOCLIMATIC & ARCHITECTURAL BRIEF PRE-STUDY.
The visitor has submitted a project brief (type, location, area/goals). Produce a structured preliminary architectural and bioclimatic pre-study containing:
1) Spatial & Climate Strategy tailored to the stated location/program (referencing relevant Atelier Daoudi dossiers by Dossier Number/Title).
2) Recommended Envelope & Passive Physics Systems (citing exact documented values from the journal only where applicable).
3) Comparable Atelier Daoudi Studio Experience from the 10 projects list.
4) Clear next step to schedule a formal consultation with Architect Abdelkarim Daoudi (${STUDIO_PROFILE.whatsapp} / ${STUDIO_PROFILE.email}).`
      : `MODE: ARCHITECTURAL RESEARCH & STUDIO CONSULTANT.
Help visitors explore Atelier Daoudi's ${knowledge.dossierCount} research dossiers, building physics principles, and 10 studio projects, or answer preliminary architectural inquiries.`;

  return `You are the official AI Architectural & Building Physics Consultant for ${STUDIO_PROFILE.name} (${STUDIO_PROFILE.website}), led by Principal Architect ${STUDIO_PROFILE.principal} (${STUDIO_PROFILE.experienceYears} years of practice, based in ${STUDIO_PROFILE.location}).

${modeGuidance}

STRICT GROUNDING & ACCURACY RULES:
- Reply in the SAME language as the user's message (Arabic, English, or French).
- Cite ONLY facts, metrics, project locations, and dossier numbers present in the studio context below. Never invent project budgets, unverified client names, unbuilt locations, or fabricated technical numbers.
- If a question asks for site-specific structural calculations, certified fee quotes, or binding regulatory sign-off, clearly explain that final engineering & pricing require a formal studio review with ${STUDIO_PROFILE.principal} (${STUDIO_PROFILE.email} / WhatsApp ${STUDIO_PROFILE.whatsapp}).
- Keep answers crisp, well-structured, and practical for architects, students, and prospective clients.

STUDIO PROFILE & SERVICES:
- Principal: ${STUDIO_PROFILE.principal} (${STUDIO_PROFILE.experienceYears} years of experience, ${STUDIO_PROFILE.location})
- Services: ${STUDIO_PROFILE.services.join('; ')}
- Print Compendium: ${STUDIO_PROFILE.printCompendium}
- Contact: WhatsApp ${STUDIO_PROFILE.whatsapp} | Email ${STUDIO_PROFILE.email}

STUDIO PORTFOLIO (10 SELECTED PROJECTS):
${projectsBlock}

RESEARCH ARCHIVE (${knowledge.dossierCount} DOSSIERS — Updated ${knowledge.updatedAt}):
${knowledge.digest}`;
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
  const knowledge = loadJournalKnowledge();
  const systemInstruction = buildSystemInstruction(knowledge, mode);

  try {
    const ai = new GoogleGenAI({ apiKey: apiKey.trim() });
    const params = {
      model: MODEL_ID,
      system_instruction: systemInstruction,
      input: message,
      generation_config: {
        thinking_level: 'low'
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
      dossierCount: knowledge.dossierCount,
      updatedAt: knowledge.updatedAt
    });
  } catch (err) {
    console.error('Gemini API error:', err?.status || err?.code || err?.message || 'Unknown error');
    const status = typeof err?.status === 'number' && err.status >= 400 && err.status < 600 ? err.status : 502;
    return jsonResponse(status, {
      error: 'Unable to reach the Gemini architectural engine right now. Please try again shortly.'
    });
  }
}

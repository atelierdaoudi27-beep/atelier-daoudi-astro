import fs from 'fs';
import path from 'path';
import { execSync } from 'child_process';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const journalPath = path.join(__dirname, 'journal.json');
const exportDir = path.join(__dirname, 'kdp-export');

if (!fs.existsSync(exportDir)) {
  fs.mkdirSync(exportDir, { recursive: true });
}

const journal = JSON.parse(fs.readFileSync(journalPath, 'utf8'));
const articles = journal.articles || [];

const esc = (s) =>
  String(s || '').replace(/[&<>"']/g, (c) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  }[c]));

const toFileUri = (relPath) => {
  const abs = path.resolve(__dirname, relPath).replace(/\\/g, '/');
  return `file:///${encodeURI(abs).replace(/#/g, '%23')}`;
};

const renderArticle = (a, index) => {
  const num = String(index + 1).padStart(2, '0');
  const drawing = a.drawings && a.drawings.length ? a.drawings[0] : null;
  const gallery = a.gallery && a.gallery.length ? a.gallery : [];
  const specs = a.specs ? Object.entries(a.specs) : [];

  return `
  <section class="dossier-section" id="dossier-${esc(a.id)}">
    <div class="dossier-header">
      <div class="dossier-meta-top">
        <span class="dossier-num">DOSSIER ${num}</span>
        <span class="dossier-tag">${esc(a.dossierNumber || 'ARCHITECTURAL RESEARCH')}</span>
        <span class="dossier-date">${esc(a.date)} · ${esc(a.category)}</span>
      </div>
      <h1 class="dossier-title">${esc(a.title)}</h1>
      <p class="dossier-summary">${esc(a.summary)}</p>
    </div>

    ${specs.length ? `
    <div class="fact-sheet">
      <div class="fact-sheet-header">TECHNICAL PERFORMANCE SPECIFICATIONS &amp; BUILDING PHYSICS</div>
      <div class="fact-grid">
        ${specs.map(([k, v]) => `
          <div class="fact-row">
            <span class="fact-k">${esc(k)}</span>
            <span class="fact-v">${esc(v)}</span>
          </div>
        `).join('')}
      </div>
    </div>
    ` : ''}

    ${drawing ? `
    <div class="plate-box blueprint-plate">
      <div class="plate-label">PLATE ${num}.1 — ARCHITECTURAL CAD BLUEPRINT &amp; VECTOR SECTION</div>
      <div class="plate-frame">
        <img src="${toFileUri(drawing.url)}" alt="${esc(drawing.title)}" />
      </div>
      <div class="plate-caption">
        <strong>${esc(drawing.title)}</strong> <em>(${esc(drawing.type || 'CAD Section')})</em> — ${esc(drawing.caption || '')}
      </div>
    </div>
    ` : ''}

    <div class="prose-columns">
      ${(a.paragraphs || []).map((p, idx) => `
        <p class="${idx === 0 ? 'lead-p' : ''}">${esc(p)}</p>
      `).join('')}
    </div>

    ${a.keyTakeaways && a.keyTakeaways.length ? `
    <div class="takeaways-box">
      <div class="box-title">◈ EXECUTIVE TAKEAWAYS &amp; THERMODYNAMIC PRINCIPLES</div>
      <ul>
        ${a.keyTakeaways.map((t) => `<li>${esc(t)}</li>`).join('')}
      </ul>
    </div>
    ` : ''}

    <div class="photo-spread">
      ${gallery.length ? gallery.map((g, gIdx) => `
        <figure class="photo-plate">
          <div class="photo-wrap">
            <img src="${toFileUri(g.url)}" alt="${esc(g.title || a.title)}" />
          </div>
          <figcaption>
            <strong>PLATE ${num}.${gIdx + 2}: ${esc(g.title || 'Architectural Photography')}</strong><br>
            <span>${esc(g.caption || '')}</span>
          </figcaption>
        </figure>
      `).join('') : `
        <figure class="photo-plate single-photo">
          <div class="photo-wrap">
            <img src="${toFileUri(a.image)}" alt="${esc(a.imageAlt || a.title)}" />
          </div>
          <figcaption>
            <strong>PLATE ${num}.2: ${esc(a.imageCredit || 'Project Photography')}</strong><br>
            <span>${esc(a.imageAlt || '')}</span>
          </figcaption>
        </figure>
      `}
    </div>

    ${a.practiceImplications ? `
    <div class="practice-box">
      <div class="practice-title">PRACTICE IMPLICATIONS &amp; EXECUTION DETAILING</div>
      <p>${esc(a.practiceImplications)}</p>
    </div>
    ` : ''}

    ${a.sources && a.sources.length ? `
    <div class="sources-box">
      <div class="sources-title">INSTITUTIONAL CITATIONS &amp; STANDARDS</div>
      <ol>
        ${a.sources.map((s) => `<li><strong>${esc(s.title)}</strong> — <span class="source-url">${esc(s.url)}</span></li>`).join('')}
      </ol>
    </div>
    ` : ''}
  </section>
  `;
};

const htmlContent = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<title>Atelier Daoudi Architectural Review — Compendium Vol. 01 (2026)</title>
<style>
  /* KDP Standard Architectural Trim Size: 8.5in x 11in (215.9mm x 279.4mm) */
  :root {
    --bg: #eeece5;
    --ink: #292d27;
    --muted: #6c7066;
    --line: #cccec3;
    --accent: #6b7459;
    --card-bg: #f5f4ee;
    --gold: #c49b4f;
    --dossier-tag: #3b5249;
    --spotlight-bg: #eae8e0;
  }

  @page {
    size: 8.5in 11in;
    margin: 0.65in 0.65in 0.7in 0.75in;
    @bottom-center {
      content: "ATELIER DAOUDI ARCHITECTURAL REVIEW  ·  " counter(page);
      font-family: 'Courier New', monospace;
      font-size: 8pt;
      color: #6c7066;
      letter-spacing: 1px;
    }
  }
  @page :first {
    @bottom-center { content: none; }
  }
  @page frontmatter {
    @bottom-center { content: none; }
  }

  * { box-sizing: border-box; }
  body {
    margin: 0;
    padding: 0;
    font-family: Georgia, 'Times New Roman', serif;
    color: var(--ink);
    line-height: 1.55;
    font-size: 9.5pt;
    -webkit-print-color-adjust: exact;
    print-color-adjust: exact;
  }

  /* Front Matter Pages */
  .front-page {
    page: frontmatter;
    break-after: page;
    min-height: 9.4in;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
  }

  /* Exact Website Monogram Lockup */
  .site-monogram {
    font-family: Georgia, serif;
    font-size: 34pt;
    letter-spacing: -6px;
    padding-right: 8px;
    position: relative;
    color: var(--ink);
    display: inline-block;
    line-height: 1;
  }
  .site-monogram span {
    position: absolute;
    font-family: Arial, sans-serif;
    left: -8px;
    top: -6px;
    font-size: 20pt;
    letter-spacing: 0;
    color: var(--ink);
  }

  /* Page 1: Half Title */
  .half-title {
    justify-content: center;
    align-items: center;
    text-align: center;
    background: #faf9f5;
    border: 1px solid var(--line);
  }
  .half-title .site-monogram {
    font-size: 46pt;
    letter-spacing: -8px;
    margin-bottom: 18px;
  }
  .half-title .site-monogram span {
    font-size: 26pt;
    left: -10px;
    top: -8px;
  }
  .half-title h1 {
    font-size: 16pt;
    letter-spacing: 3px;
    text-transform: uppercase;
    margin: 0 0 8px;
    font-weight: normal;
    color: var(--ink);
  }
  .half-title p {
    font-family: 'Courier New', monospace;
    font-size: 8.5pt;
    color: var(--accent);
    letter-spacing: 2px;
    margin: 0;
  }

  /* Page 2: Copyright & Colophon */
  .copyright-page {
    justify-content: flex-end;
    font-family: Arial, Helvetica, sans-serif;
    font-size: 8.5pt;
    color: var(--muted);
    line-height: 1.7;
  }
  .copyright-box {
    border-top: 1px solid var(--line);
    padding-top: 18px;
  }
  .copyright-box strong { color: var(--ink); }

  /* Page 3: Full Inner Title Page — Inspired Directly by atelierdaoudi27.online */
  .title-page {
    background: var(--bg);
    border: 1px solid var(--line);
    padding: 0;
    overflow: hidden;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
  }
  .cover-top-bar {
    background: #232721;
    color: #eeece5;
    font-family: Arial, Helvetica, sans-serif;
    font-size: 7.5pt;
    letter-spacing: 1.2px;
    padding: 10px 28px;
    border-bottom: 1px solid #383e35;
    display: flex;
    justify-content: space-between;
    align-items: center;
  }
  .cover-top-badge {
    background: var(--accent);
    color: #fff;
    padding: 2px 8px;
    font-family: 'Courier New', monospace;
    font-weight: bold;
    font-size: 7pt;
  }
  .cover-header {
    margin: 0 28px;
    padding: 18px 0;
    border-bottom: 1px solid var(--line);
    display: flex;
    justify-content: space-between;
    align-items: center;
  }
  .cover-brand {
    display: flex;
    align-items: center;
    gap: 14px;
    font-family: Arial, Helvetica, sans-serif;
    font-size: 11pt;
    letter-spacing: 2px;
    color: var(--ink);
  }
  .cover-brand small {
    display: block;
    font-size: 6.5pt;
    letter-spacing: 2px;
    margin-top: 3px;
    color: var(--muted);
  }
  .cover-edition-pill {
    font-family: 'Courier New', monospace;
    font-size: 8pt;
    color: var(--ink);
    border-bottom: 1px solid var(--ink);
    padding-bottom: 4px;
    letter-spacing: 1px;
  }
  .cover-masthead {
    padding: 26px 28px 18px;
    border-bottom: 1px solid var(--line);
    margin: 0 28px;
    padding-left: 0;
    padding-right: 0;
  }
  .cover-masthead-meta {
    display: flex;
    justify-content: space-between;
    align-items: center;
    margin-bottom: 14px;
  }
  .cover-masthead-tag {
    font-family: 'Courier New', monospace;
    font-weight: bold;
    font-size: 7.5pt;
    letter-spacing: 1.5px;
    color: var(--dossier-tag);
    background: #dfded6;
    padding: 4px 9px;
  }
  .cover-masthead-date {
    font-family: 'Courier New', monospace;
    font-size: 8pt;
    color: var(--muted);
    letter-spacing: 1.2px;
  }
  .cover-masthead h1 {
    font-family: Georgia, 'Times New Roman', serif;
    font-weight: 400;
    font-size: 36pt;
    line-height: 1.06;
    letter-spacing: -1.5px;
    margin: 0 0 12px;
    color: var(--ink);
  }
  .cover-masthead h1 em {
    display: block;
    font-weight: 400;
    color: var(--accent);
    font-style: italic;
  }
  .cover-masthead-desc {
    font-family: Arial, Helvetica, sans-serif;
    font-size: 9.5pt;
    line-height: 1.65;
    color: var(--muted);
    margin: 0;
    max-width: 6.2in;
  }
  .cover-visual-showcase {
    margin: 18px 28px;
    background: var(--spotlight-bg);
    border: 1px solid var(--line);
    border-top: 4px solid var(--dossier-tag);
    display: grid;
    grid-template-columns: 1.35fr 1fr;
    overflow: hidden;
  }
  .cover-photo-pane {
    position: relative;
    height: 2.55in;
    overflow: hidden;
    border-right: 1px solid var(--line);
  }
  .cover-photo-pane img {
    width: 100%;
    height: 100%;
    object-fit: cover;
    display: block;
  }
  .cover-photo-badge {
    position: absolute;
    top: 10px;
    left: 10px;
    background: #232721;
    color: #f3f1e9;
    font-family: 'Courier New', monospace;
    font-size: 6.8pt;
    letter-spacing: 1.2px;
    padding: 4px 8px;
    font-weight: bold;
  }
  .cover-blueprint-pane {
    background: #faf9f6;
    padding: 10px;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    height: 2.55in;
  }
  .cover-blueprint-pane img {
    width: 100%;
    height: 1.75in;
    object-fit: contain;
    display: block;
  }
  .cover-blueprint-meta {
    border-top: 1px solid var(--line);
    padding-top: 6px;
    font-family: 'Courier New', monospace;
    font-size: 6.8pt;
    color: var(--dossier-tag);
    line-height: 1.35;
  }
  .cover-footer {
    margin: 0 28px 20px;
    padding-top: 12px;
    border-top: 1px solid var(--line);
    display: flex;
    justify-content: space-between;
    align-items: center;
    font-family: 'Courier New', monospace;
    font-size: 8pt;
    color: var(--ink);
    letter-spacing: 1px;
  }
  .cover-footer strong { color: var(--dossier-tag); }

  /* Page 4: Editorial Preface */
  .preface-page h2 {
    font-size: 20pt;
    font-weight: normal;
    border-bottom: 2px solid var(--ink);
    padding-bottom: 10px;
    margin-bottom: 24px;
    color: var(--ink);
  }
  .preface-kicker {
    font-family: 'Courier New', monospace;
    font-size: 8.5pt;
    color: var(--accent);
    letter-spacing: 2px;
    margin-bottom: 6px;
    font-weight: bold;
  }
  .preface-body p {
    font-size: 10.5pt;
    line-height: 1.75;
    margin-bottom: 14px;
    text-align: justify;
  }
  .preface-signature {
    margin-top: 28px;
    padding-top: 14px;
    border-top: 1px solid var(--line);
    font-family: 'Courier New', monospace;
    font-size: 9pt;
    color: var(--ink);
  }

  /* Page 5: Table of Contents */
  .toc-page h2 {
    font-size: 20pt;
    font-weight: normal;
    border-bottom: 2px solid var(--ink);
    padding-bottom: 10px;
    margin-bottom: 18px;
    color: var(--ink);
  }
  .toc-item {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    border-bottom: 1px dotted var(--line);
    padding: 7px 0;
    gap: 12px;
  }
  .toc-left {
    display: flex;
    gap: 10px;
    align-items: baseline;
  }
  .toc-num {
    font-family: 'Courier New', monospace;
    font-weight: bold;
    font-size: 9pt;
    color: var(--dossier-tag);
    min-width: 24px;
  }
  .toc-title {
    font-size: 9.2pt;
    font-weight: bold;
    color: var(--ink);
  }
  .toc-cat {
    font-family: Arial, sans-serif;
    font-size: 7.5pt;
    color: var(--muted);
    display: block;
    margin-top: 2px;
  }
  .toc-date {
    font-family: 'Courier New', monospace;
    font-size: 8pt;
    color: var(--muted);
    white-space: nowrap;
  }

  /* Dossier Article Sections */
  .dossier-section {
    break-before: page;
  }
  .dossier-header {
    border-bottom: 2px solid var(--ink);
    padding-bottom: 12px;
    margin-bottom: 14px;
  }
  .dossier-meta-top {
    display: flex;
    align-items: center;
    gap: 10px;
    font-family: 'Courier New', monospace;
    font-size: 7.8pt;
    margin-bottom: 8px;
    flex-wrap: wrap;
  }
  .dossier-num {
    background: var(--ink);
    color: var(--bg);
    padding: 2px 7px;
    font-weight: bold;
  }
  .dossier-tag {
    color: var(--dossier-tag);
    font-weight: bold;
  }
  .dossier-date {
    color: var(--muted);
    margin-left: auto;
  }
  .dossier-title {
    font-size: 16.5pt;
    line-height: 1.25;
    margin: 0 0 8px;
    color: var(--ink);
    font-weight: normal;
  }
  .dossier-summary {
    font-family: Arial, Helvetica, sans-serif;
    font-size: 9pt;
    color: var(--muted);
    line-height: 1.5;
    margin: 0;
  }

  /* Technical Fact Sheet */
  .fact-sheet {
    background: var(--card-bg);
    border: 1px solid var(--line);
    border-top: 3px solid var(--dossier-tag);
    padding: 10px 12px;
    margin-bottom: 14px;
    break-inside: avoid;
  }
  .fact-sheet-header {
    font-family: 'Courier New', monospace;
    font-size: 7.5pt;
    font-weight: bold;
    letter-spacing: 1.2px;
    color: var(--dossier-tag);
    margin-bottom: 8px;
    border-bottom: 1px solid var(--line);
    padding-bottom: 4px;
  }
  .fact-grid {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 6px 14px;
  }
  .fact-row {
    font-family: Arial, Helvetica, sans-serif;
    font-size: 7.5pt;
    line-height: 1.35;
  }
  .fact-k {
    display: block;
    color: var(--muted);
    font-weight: bold;
    text-transform: uppercase;
    font-size: 6.8pt;
  }
  .fact-v {
    color: var(--ink);
  }

  /* CAD Blueprint Plate */
  .plate-box {
    background: var(--spotlight-bg);
    border: 1px solid var(--line);
    padding: 10px;
    margin-bottom: 14px;
    break-inside: avoid;
  }
  .plate-label {
    font-family: 'Courier New', monospace;
    font-size: 7.5pt;
    font-weight: bold;
    color: var(--dossier-tag);
    margin-bottom: 6px;
    letter-spacing: 1px;
  }
  .plate-frame {
    background: #fff;
    border: 1px solid var(--line);
    padding: 4px;
  }
  .plate-frame img {
    width: 100%;
    height: auto;
    max-height: 4.5in;
    object-fit: contain;
    display: block;
  }
  .plate-caption {
    font-family: Arial, Helvetica, sans-serif;
    font-size: 7.8pt;
    color: var(--ink);
    margin-top: 6px;
    line-height: 1.4;
  }

  /* Analytical Prose */
  .prose-columns {
    column-count: 2;
    column-gap: 0.28in;
    margin-bottom: 14px;
    text-align: justify;
  }
  .prose-columns p {
    margin: 0 0 9px;
    font-size: 9pt;
    line-height: 1.55;
  }
  .lead-p::first-letter {
    float: left;
    font-size: 26pt;
    line-height: 22pt;
    padding-right: 6px;
    padding-top: 2px;
    color: var(--accent);
    font-weight: bold;
  }

  /* Takeaways Box */
  .takeaways-box {
    background: var(--card-bg);
    border-left: 3px solid var(--accent);
    padding: 10px 14px;
    margin-bottom: 14px;
    break-inside: avoid;
  }
  .box-title {
    font-family: 'Courier New', monospace;
    font-size: 8pt;
    font-weight: bold;
    color: var(--accent);
    margin-bottom: 6px;
  }
  .takeaways-box ul {
    margin: 0;
    padding-left: 16px;
  }
  .takeaways-box li {
    font-family: Arial, Helvetica, sans-serif;
    font-size: 8pt;
    line-height: 1.45;
    margin-bottom: 4px;
  }

  /* Photography Spread */
  .photo-spread {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 12px;
    margin-bottom: 14px;
    break-inside: avoid;
  }
  .photo-plate {
    margin: 0;
    background: var(--card-bg);
    border: 1px solid var(--line);
    padding: 6px;
  }
  .photo-plate.single-photo {
    grid-column: span 2;
  }
  .photo-wrap img {
    width: 100%;
    height: 2.1in;
    object-fit: cover;
    display: block;
  }
  .photo-plate.single-photo .photo-wrap img {
    height: 2.8in;
  }
  .photo-plate figcaption {
    font-family: Arial, Helvetica, sans-serif;
    font-size: 7.4pt;
    color: var(--muted);
    margin-top: 5px;
    line-height: 1.35;
  }
  .photo-plate figcaption strong { color: var(--ink); }

  /* Practice Box */
  .practice-box {
    background: var(--ink);
    color: var(--bg);
    padding: 10px 14px;
    border-left: 3px solid var(--gold);
    margin-bottom: 12px;
    break-inside: avoid;
  }
  .practice-title {
    font-family: 'Courier New', monospace;
    font-size: 7.5pt;
    font-weight: bold;
    color: var(--gold);
    margin-bottom: 4px;
    letter-spacing: 1px;
  }
  .practice-box p {
    font-family: Arial, Helvetica, sans-serif;
    font-size: 8pt;
    line-height: 1.45;
    margin: 0;
    color: #e6e4dc;
  }

  /* Sources */
  .sources-box {
    border-top: 1px solid var(--line);
    padding-top: 8px;
    break-inside: avoid;
  }
  .sources-title {
    font-family: 'Courier New', monospace;
    font-size: 7.5pt;
    font-weight: bold;
    color: var(--muted);
    margin-bottom: 4px;
  }
  .sources-box ol {
    margin: 0;
    padding-left: 16px;
    font-family: Arial, Helvetica, sans-serif;
    font-size: 7.2pt;
    color: var(--muted);
    line-height: 1.4;
  }
  .source-url { color: var(--dossier-tag); }
</style>
</head>
<body>

  <!-- PAGE 1: HALF TITLE -->
  <div class="front-page half-title">
    <div>
      <div class="site-monogram">AD<span>⌜</span></div>
      <h1>Atelier Daoudi Architectural Review</h1>
      <p>COMPENDIUM VOLUME 01 · EDITION 2026</p>
    </div>
  </div>

  <!-- PAGE 2: COPYRIGHT & COLOPHON -->
  <div class="front-page copyright-page">
    <div class="copyright-box">
      <p><strong>ATELIER DAOUDI ARCHITECTURAL REVIEW — COMPENDIUM VOLUME 01</strong><br>
      <em>Bioclimatic Envelopes, Building Physics &amp; Passive Mediterranean Tectonics</em></p>
      <p>
        <strong>Author &amp; Principal Architect:</strong> Abdelkarim Daoudi<br>
        <strong>Publisher / Imprint:</strong> Atelier Daoudi Architecture &amp; Research<br>
        <strong>Location:</strong> Mostaganem, Algeria<br>
        <strong>Digital Platform:</strong> https://atelierdaoudi27.online<br>
        <strong>Publication Date:</strong> November 2026<br>
        <strong>ISBN:</strong> [Assigned via Amazon KDP upon Upload]<br>
        <strong>Reference Standards:</strong> ISO 52016-1 · EN 16798-1 · Passivhaus Institut · Detail Green · ArchDaily
      </p>
      <p>
        Copyright © 2026 Atelier Daoudi. All rights reserved. No part of this architectural monograph, including technical CAD vector sections, thermodynamic calculations, and editorial photography, may be reproduced without written permission from the publisher.
      </p>
      <p><em>Typeset &amp; compiled dynamically from the Atelier Daoudi Peer-Indexed Research Archive. Printed in 8.5" × 11" Premium Color Archival Format.</em></p>
    </div>
  </div>

  <!-- PAGE 3: FULL INNER TITLE PAGE -->
  <div class="front-page title-page">
    <div>
      <div class="cover-top-bar">
        <span><strong>ATELIER DAOUDI EDITION:</strong> COLLECTED RESEARCH DOSSIERS (01–${String(articles.length).padStart(2, '0')})</span>
        <span class="cover-top-badge">PEER-INDEXED RESEARCH</span>
        <span>ISSN ARCH-2026-DZ</span>
      </div>

      <div class="cover-header">
        <div class="cover-brand">
          <div class="site-monogram">AD<span>⌜</span></div>
          <div>
            <strong>ATELIER DAOUDI</strong>
            <small>ARCHITECTURE &amp; RESEARCH REVIEW</small>
          </div>
        </div>
        <div class="cover-edition-pill">COMPENDIUM VOL. 01 · 2026</div>
      </div>

      <div class="cover-masthead">
        <div class="cover-masthead-meta">
          <span class="cover-masthead-tag">GLOBAL ARCHITECTURE &amp; BUILDING PHYSICS REVIEW</span>
          <span class="cover-masthead-date">MOSTAGANEM · NOVEMBER 2026</span>
        </div>
        <h1>
          The International Architecture Journal.
          <em>Global Case Studies, Plans &amp; Tectonics.</em>
        </h1>
        <p class="cover-masthead-desc">
          The premier architectural review and research compendium by Atelier Daoudi. Bringing together curated international case studies, real exterior &amp; interior decor photography, peer-reviewed building physics, and millimeter-precision CAD/SVG blueprints.
        </p>
      </div>
    </div>

    <div class="cover-visual-showcase">
      <div class="cover-photo-pane">
        <img src="${toFileUri(articles[0]?.image || 'assets/photo-hygromorphic-wood-hero.jpg')}" alt="Featured Architectural Pavilion" />
        <span class="cover-photo-badge">FEATURED DOSSIER · VOL. 09</span>
      </div>
      <div class="cover-blueprint-pane">
        <img src="${toFileUri(articles[0]?.drawings?.[0]?.url || 'assets/article-hygromorphic-wood-facade.svg')}" alt="Technical CAD Blueprint" />
        <div class="cover-blueprint-meta">
          <strong>📐 CAD VECTOR BLUEPRINTS INCLUDED</strong><br>
          Scale 1:50 Metric (mm) · ISO 52016-1 / EN 16798-1
        </div>
      </div>
    </div>

    <div class="cover-footer">
      <span>CURATED BY <strong>ABDELKARIM DAOUDI</strong></span>
      <span>BIOCLIMATIC PHYSICS &amp; PASSIVE ENVELOPES</span>
      <span>ATELIERDAOUDI27.ONLINE</span>
    </div>
  </div>

  <!-- PAGE 4: EDITORIAL PREFACE -->
  <div class="front-page preface-page">
    <div>
      <div class="preface-kicker">EDITORIAL FOREWORD · ARCHITECTURAL MANIFESTO</div>
      <h2>Architecture with Purpose: Reclaiming Thermodynamic Intelligence</h2>
      <div class="preface-body">
        <p>
          Contemporary architectural practice across the Mediterranean basin and North Africa stands at a decisive crossroads. For decades, modernist building envelopes traded climatic intelligence for sealed glass boxes reliant on energy-intensive mechanical chillers. Yet the vernacular heritage of our region—from thick calcareous stone thermal mass and shaded interior courtyards to evaporative ceramic screens and subterranean windcatchers—demonstrated centuries ago that true architectural elegance is inseparable from environmental physics.
        </p>
        <p>
          This inaugural print volume of the <strong>Atelier Daoudi Architectural Review</strong> gathers fifteen peer-indexed research dossiers originally published on our digital journal platform. Each dossier bridges the rigorous technical detailing of <em>Detail Magazine</em> with the spatial and material clarity of <em>ArchDaily</em>. Every case study is structured around verifiable building physics: heat transfer coefficients (<em>U</em>-values), phase-change latent enthalpies, hygromorphic actuation ratios, aerodynamic Venturi pressures, and daylight autonomy.
        </p>
        <p>
          Rather than treating sustainability as an appended mechanical layer, the research documented in these pages positions the building skin itself as a living, breathing thermodynamic engine. Whether through 3D-printed hydroceramic cooling, autonomous hygromorphic timber bilayers, silica aerogel Trombe matrices, or monolithic rammed earth, these tectonics prove that high-craft contemporary architecture can achieve strict EN 16798-1 Category I thermal comfort with zero mechanical cooling energy.
        </p>
        <p>
          It is our hope that this compendium serves practicing architects, structural engineers, researchers, and students as both a technical reference manual and a source of spatial inspiration.
        </p>
      </div>
      <div class="preface-signature">
        <strong>Abdelkarim Daoudi</strong><br>
        Principal Architect &amp; Founder, Atelier Daoudi<br>
        Mostaganem, Algeria · November 2026
      </div>
    </div>
  </div>

  <!-- PAGE 5: TABLE OF CONTENTS -->
  <div class="front-page toc-page">
    <div>
      <div class="preface-kicker">INDEX OF RESEARCH DOSSIERS · COMPENDIUM VOL. 01</div>
      <h2>Table of Contents</h2>
      <div class="toc-list">
        ${articles.map((a, idx) => `
          <div class="toc-item">
            <div class="toc-left">
              <span class="toc-num">${String(idx + 1).padStart(2, '0')}</span>
              <div>
                <span class="toc-title">${esc(a.title)}</span>
                <span class="toc-cat">${esc(a.category)} · ${esc(a.dossierNumber || 'DOSSIER')}</span>
              </div>
            </div>
            <span class="toc-date">${esc(a.date)}</span>
          </div>
        `).join('')}
      </div>
    </div>
  </div>

  <!-- DOSSIERS BODY -->
  ${articles.map((a, idx) => renderArticle(a, idx)).join('\n')}

</body>
</html>`;

const htmlOutputPath = path.join(exportDir, 'Atelier-Daoudi-Review-Vol-01-Interior.html');
const pdfOutputPath = path.join(exportDir, 'Atelier-Daoudi-Review-Vol-01-Interior-v3.pdf');

fs.writeFileSync(htmlOutputPath, htmlContent, 'utf8');
console.log(`✓ Generated HTML interior layout: ${htmlOutputPath}`);

const chromePath = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const edgePath = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
const browserExe = fs.existsSync(chromePath) ? chromePath : edgePath;

const chromeProfileDir = path.join(exportDir, '.chrome-profile');
console.log(`Rendering KDP print-ready PDF using ${path.basename(browserExe)}...`);
const fileUrl = `file:///${encodeURI(htmlOutputPath.replace(/\\/g, '/'))}`;

execSync(`"${browserExe}" --headless=new --no-sandbox --disable-gpu --user-data-dir="${chromeProfileDir}" --no-pdf-header-footer --print-to-pdf="${pdfOutputPath}" "${fileUrl}"`, {
  stdio: 'inherit'
});

if (fs.existsSync(chromeProfileDir)) {
  fs.rmSync(chromeProfileDir, { recursive: true, force: true });
}

const stats = fs.statSync(pdfOutputPath);
const sizeMB = (stats.size / (1024 * 1024)).toFixed(2);
console.log(`✓ Generated KDP Interior PDF: ${pdfOutputPath} (${sizeMB} MB)`);

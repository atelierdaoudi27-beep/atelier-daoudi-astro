import fs from 'fs';
import path from 'path';
import { execSync } from 'child_process';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const exportDir = path.join(__dirname, 'kdp-export');
if (!fs.existsSync(exportDir)) {
  fs.mkdirSync(exportDir, { recursive: true });
}

// KDP Paperback Cover Exact Math for 8.5" x 11", 81 pages, Premium Color (White Paper)
const PAGE_COUNT = 81;
const PAPER_CALIPER_IN = 0.002347; // KDP Premium Color paper thickness per page
const TRIM_W = 8.5;
const TRIM_H = 11.0;
const BLEED = 0.125;
const SPINE_W = Number((PAGE_COUNT * PAPER_CALIPER_IN).toFixed(4)); // 0.1901 in
const TOTAL_W = Number((BLEED + TRIM_W + SPINE_W + TRIM_W + BLEED).toFixed(4)); // 17.4401 in
const TOTAL_H = Number((BLEED + TRIM_H + BLEED).toFixed(4)); // 11.25 in

const toFileUri = (relPath) => {
  const abs = path.resolve(__dirname, relPath).replace(/\\/g, '/');
  return `file:///${encodeURI(abs).replace(/#/g, '%23')}`;
};

const htmlContent = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<title>Atelier Daoudi Architectural Review — KDP Full-Wrap Cover</title>
<style>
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
    size: ${TOTAL_W}in ${TOTAL_H}in;
    margin: 0;
  }

  * { box-sizing: border-box; }
  html, body {
    margin: 0;
    padding: 0;
    width: ${TOTAL_W}in;
    height: ${TOTAL_H}in;
    overflow: hidden;
    background: var(--bg);
    font-family: Georgia, 'Times New Roman', serif;
    color: var(--ink);
    -webkit-print-color-adjust: exact;
    print-color-adjust: exact;
  }

  .wrap-grid {
    display: grid;
    grid-template-columns: ${BLEED + TRIM_W}in ${SPINE_W}in ${TRIM_W + BLEED}in;
    width: ${TOTAL_W}in;
    height: ${TOTAL_H}in;
  }

  /* ================= BACK COVER (LEFT) ================= */
  .back-cover {
    background: #232721;
    color: #eeece5;
    padding: ${BLEED + 0.65}in 0.65in ${BLEED + 0.6}in ${BLEED + 0.65}in;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
  }
  .back-top-brand {
    display: flex;
    align-items: center;
    gap: 14px;
    border-bottom: 1px solid #383e35;
    padding-bottom: 18px;
  }
  .monogram-light {
    font-family: Georgia, serif;
    font-size: 32pt;
    letter-spacing: -6px;
    padding-right: 8px;
    position: relative;
    color: #eeece5;
    line-height: 1;
  }
  .monogram-light span {
    position: absolute;
    font-family: Arial, sans-serif;
    left: -8px;
    top: -6px;
    font-size: 18pt;
    letter-spacing: 0;
    color: var(--gold);
  }
  .back-brand-text {
    font-family: Arial, Helvetica, sans-serif;
    font-size: 10.5pt;
    letter-spacing: 2px;
  }
  .back-brand-text small {
    display: block;
    font-size: 6.5pt;
    letter-spacing: 2px;
    color: #a3a89d;
    margin-top: 3px;
  }

  .back-synopsis {
    margin: 0.35in 0 auto;
  }
  .back-kicker {
    font-family: 'Courier New', monospace;
    font-size: 8pt;
    letter-spacing: 2px;
    color: var(--gold);
    margin-bottom: 12px;
    font-weight: bold;
  }
  .back-synopsis h2 {
    font-size: 20pt;
    font-weight: normal;
    line-height: 1.25;
    margin: 0 0 16px;
    color: #eeece5;
  }
  .back-synopsis p {
    font-family: Arial, Helvetica, sans-serif;
    font-size: 9.5pt;
    line-height: 1.7;
    color: #d2d4cc;
    margin: 0 0 14px;
    text-align: justify;
  }
  .back-pillars {
    margin-top: 22px;
    border-left: 3px solid var(--accent);
    padding-left: 16px;
  }
  .back-pillars div {
    font-family: 'Courier New', monospace;
    font-size: 8.2pt;
    line-height: 1.7;
    color: #eeece5;
  }
  .back-pillars strong { color: var(--gold); }

  .back-bottom {
    display: flex;
    justify-content: space-between;
    align-items: flex-end;
    border-top: 1px solid #383e35;
    padding-top: 18px;
    gap: 20px;
  }
  .author-bio {
    font-family: Arial, Helvetica, sans-serif;
    font-size: 8.2pt;
    line-height: 1.55;
    color: #a3a89d;
    max-width: 4.5in;
  }
  .author-bio strong {
    color: #eeece5;
    display: block;
    font-size: 9pt;
    margin-bottom: 4px;
  }
  /* Dedicated clean reserved space (2.1" x 1.3") for KDP Automatic ISBN Barcode */
  .barcode-safe-zone {
    width: 2.1in;
    height: 1.3in;
    flex-shrink: 0;
  }

  /* ================= SPINE (CENTER) ================= */
  /* Note: KDP requires NO spine text for books under 79 pages */
  .spine {
    background: var(--dossier-tag);
    height: ${TOTAL_H}in;
  }

  /* ================= FRONT COVER (RIGHT) ================= */
  .front-cover {
    background: var(--bg);
    padding: ${BLEED}in ${BLEED}in ${BLEED}in 0;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
  }
  .front-top-bar {
    background: #232721;
    color: #eeece5;
    font-family: Arial, Helvetica, sans-serif;
    font-size: 8pt;
    letter-spacing: 1.2px;
    padding: 12px 0.55in;
    border-bottom: 1px solid #383e35;
    display: flex;
    justify-content: space-between;
    align-items: center;
  }
  .front-top-badge {
    background: var(--accent);
    color: #fff;
    padding: 3px 9px;
    font-family: 'Courier New', monospace;
    font-weight: bold;
    font-size: 7.2pt;
  }

  .front-header {
    margin: 0 0.55in;
    padding: 20px 0;
    border-bottom: 1px solid var(--line);
    display: flex;
    justify-content: space-between;
    align-items: center;
  }
  .front-brand {
    display: flex;
    align-items: center;
    gap: 14px;
    font-family: Arial, Helvetica, sans-serif;
    font-size: 11.5pt;
    letter-spacing: 2px;
    color: var(--ink);
  }
  .front-brand small {
    display: block;
    font-size: 6.8pt;
    letter-spacing: 2px;
    margin-top: 3px;
    color: var(--muted);
  }
  .monogram-dark {
    font-family: Georgia, serif;
    font-size: 36pt;
    letter-spacing: -7px;
    padding-right: 8px;
    position: relative;
    color: var(--ink);
    line-height: 1;
  }
  .monogram-dark span {
    position: absolute;
    font-family: Arial, sans-serif;
    left: -8px;
    top: -6px;
    font-size: 20pt;
    letter-spacing: 0;
    color: var(--ink);
  }
  .front-vol-tag {
    font-family: 'Courier New', monospace;
    font-size: 8.5pt;
    font-weight: bold;
    color: var(--dossier-tag);
    border-bottom: 1.5px solid var(--ink);
    padding-bottom: 4px;
    letter-spacing: 1px;
  }

  .front-masthead {
    margin: 0 0.55in;
    padding: 22px 0 18px;
  }
  .front-tag-pill {
    display: inline-block;
    font-family: 'Courier New', monospace;
    font-weight: bold;
    font-size: 7.5pt;
    letter-spacing: 1.5px;
    color: var(--dossier-tag);
    background: #dfded6;
    padding: 4px 10px;
    margin-bottom: 14px;
  }
  .front-masthead h1 {
    font-family: Georgia, 'Times New Roman', serif;
    font-weight: 400;
    font-size: 38pt;
    line-height: 1.05;
    letter-spacing: -1.5px;
    margin: 0 0 12px;
    color: var(--ink);
  }
  .front-masthead h1 em {
    display: block;
    font-weight: 400;
    color: var(--accent);
    font-style: italic;
  }
  .front-subtitle {
    font-family: Arial, Helvetica, sans-serif;
    font-size: 9.8pt;
    line-height: 1.6;
    color: var(--muted);
    margin: 0;
  }

  .front-visual-card {
    margin: 0 0.55in;
    background: var(--spotlight-bg);
    border: 1px solid var(--line);
    border-top: 5px solid var(--dossier-tag);
    display: grid;
    grid-template-columns: 1.4fr 1fr;
    overflow: hidden;
    box-shadow: 0 6px 18px rgba(0,0,0,0.04);
  }
  .front-photo-box {
    position: relative;
    height: 3.35in;
    border-right: 1px solid var(--line);
    overflow: hidden;
  }
  .front-photo-box img {
    width: 100%;
    height: 100%;
    object-fit: cover;
    display: block;
  }
  .front-photo-label {
    position: absolute;
    top: 12px;
    left: 12px;
    background: #232721;
    color: #eeece5;
    font-family: 'Courier New', monospace;
    font-size: 7pt;
    letter-spacing: 1.2px;
    padding: 4px 9px;
    font-weight: bold;
  }
  .front-cad-box {
    background: #faf9f6;
    padding: 12px;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    height: 3.35in;
  }
  .front-cad-box img {
    width: 100%;
    height: 2.35in;
    object-fit: contain;
    display: block;
  }
  .front-cad-caption {
    border-top: 1px solid var(--line);
    padding-top: 8px;
    font-family: 'Courier New', monospace;
    font-size: 7pt;
    color: var(--dossier-tag);
    line-height: 1.4;
  }

  .front-footer {
    margin: 18px 0.55in 0.45in;
    padding-top: 14px;
    border-top: 1px solid var(--line);
    display: flex;
    justify-content: space-between;
    align-items: center;
    font-family: 'Courier New', monospace;
    font-size: 8.5pt;
    color: var(--ink);
    letter-spacing: 1px;
  }
  .front-footer strong { color: var(--dossier-tag); }
</style>
</head>
<body>
  <div class="wrap-grid">
    <!-- BACK COVER -->
    <div class="back-cover">
      <div>
        <div class="back-top-brand">
          <div class="monogram-light">AD<span>⌜</span></div>
          <div class="back-brand-text">
            <strong>ATELIER DAOUDI</strong>
            <small>ARCHITECTURAL REVIEW &amp; RESEARCH COMPENDIUM</small>
          </div>
        </div>

        <div class="back-synopsis">
          <div class="back-kicker">ABOUT THIS VOLUME · EDITION 2026</div>
          <h2>Reclaiming Thermodynamic Intelligence in Contemporary Architecture</h2>
          <p>
            Compiled from the peer-indexed research archive of Atelier Daoudi, this inaugural compendium unites sixteen rigorous architectural dossiers spanning passive Mediterranean bioclimatism, hemp-lime thermochromic envelopes, hygromorphic wood facades, 3D-printed hydroceramic cooling, and silica aerogel Trombe matrices.
          </p>
          <p>
            Structured to bridge the technical precision of <em>Detail Magazine</em> with the spatial clarity of <em>ArchDaily</em>, each dossier pairs empirical building physics and 1:50 &amp; 1:10 CAD vector sections with international precedent studies and architectural photography.
          </p>

          <div class="back-pillars">
            <div><strong>01.</strong> 16 Peer-Indexed Bioclimatic Research Dossiers</div>
            <div><strong>02.</strong> 1:50 Sections &amp; Exclusive 1:10 Construction Details</div>
            <div><strong>03.</strong> Exclusive: Equations, Millimeter Assemblies &amp; Precedents</div>
            <div><strong>04.</strong> Exclusive: Mediterranean Climate Calibration &amp; Appendix</div>
          </div>
        </div>
      </div>

      <div class="back-bottom">
        <div class="author-bio">
          <strong>ABDELKARIM DAOUDI — PRINCIPAL ARCHITECT</strong>
          Founder of Atelier Daoudi (Mostaganem, Algeria). Specializing in bioclimatic residential design, passive Mediterranean building physics, and computational tectonic envelopes.<br>
          Digital Journal: <em>https://atelierdaoudi27.online</em>
        </div>
        <div class="barcode-safe-zone"></div>
      </div>
    </div>

    <!-- SPINE -->
    <div class="spine"></div>

    <!-- FRONT COVER -->
    <div class="front-cover">
      <div>
        <div class="front-top-bar">
          <span><strong>ATELIER DAOUDI:</strong> COMPENDIUM VOLUME 01</span>
          <span class="front-top-badge">PEER-INDEXED RESEARCH</span>
        </div>

        <div class="front-header">
          <div class="front-brand">
            <div class="monogram-dark">AD<span>⌜</span></div>
            <div>
              <strong>ATELIER DAOUDI</strong>
              <small>ARCHITECTURE &amp; RESEARCH REVIEW</small>
            </div>
          </div>
          <div class="front-vol-tag">VOL. 01 · 2026</div>
        </div>

        <div class="front-masthead">
          <span class="front-tag-pill">GLOBAL ARCHITECTURE &amp; BUILDING PHYSICS REVIEW</span>
          <h1>
            The International Architecture Journal.
            <em>Global Case Studies, Plans &amp; Tectonics.</em>
          </h1>
          <p class="front-subtitle">
            Curated international case studies, exterior &amp; interior photography, empirical building physics, and millimeter-dimensioned CAD/SVG blueprints.
          </p>
        </div>
      </div>

      <div class="front-visual-card">
        <div class="front-photo-box">
          <img src="${toFileUri('assets/photo-hygromorphic-wood-hero.jpg')}" alt="Bioclimatic Pavilion" />
          <span class="front-photo-label">BIOCLIMATIC TECTONICS</span>
        </div>
        <div class="front-cad-box">
          <img src="${toFileUri('assets/article-hygromorphic-wood-facade.svg')}" alt="Architectural CAD Blueprint" />
          <div class="front-cad-caption">
            <strong>TECHNICAL CAD SECTIONS</strong><br>
            Scale 1:50 Metric (mm)<br>
            ISO 52016-1 / EN 16798-1
          </div>
        </div>
      </div>

      <div class="front-footer">
        <span>BY <strong>ABDELKARIM DAOUDI</strong></span>
        <span>ATELIERDAOUDI27.ONLINE</span>
      </div>
    </div>
  </div>
</body>
</html>`;

const htmlOutputPath = path.join(exportDir, 'Atelier-Daoudi-Review-Vol-01-Cover.html');
const pdfOutputPath = path.join(exportDir, 'Atelier-Daoudi-Review-Vol-01-Cover-Expanded.pdf');

fs.writeFileSync(htmlOutputPath, htmlContent, 'utf8');
console.log(`✓ Generated Cover HTML: ${htmlOutputPath}`);
console.log(`✓ Exact KDP Cover Dimensions: ${TOTAL_W}" × ${TOTAL_H}" (Spine: ${SPINE_W}" for ${PAGE_COUNT} pages)`);

const chromePath = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const edgePath = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
const browserExe = fs.existsSync(chromePath) ? chromePath : edgePath;
const chromeProfileDir = path.join(exportDir, '.chrome-cover-profile');
const fileUrl = `file:///${encodeURI(htmlOutputPath.replace(/\\/g, '/'))}`;

execSync(`"${browserExe}" --headless=new --no-sandbox --disable-gpu --user-data-dir="${chromeProfileDir}" --no-pdf-header-footer --print-to-pdf="${pdfOutputPath}" "${fileUrl}"`, {
  stdio: 'ignore'
});

try {
  if (fs.existsSync(chromeProfileDir)) {
    fs.rmSync(chromeProfileDir, { recursive: true, force: true });
  }
} catch (e) {}

const stats = fs.statSync(pdfOutputPath);
const sizeMB = (stats.size / (1024 * 1024)).toFixed(2);
console.log(`✓ Generated KDP Full-Wrap Cover PDF: ${pdfOutputPath} (${sizeMB} MB)`);

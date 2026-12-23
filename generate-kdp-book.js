import fs from 'fs';
import path from 'path';
import { execSync } from 'child_process';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const journalPath = path.join(__dirname, 'journal.json');
const expansionsPath = path.join(__dirname, 'kdp-exclusive-expansions.json');
const exportDir = path.join(__dirname, 'kdp-export');

if (!fs.existsSync(exportDir)) {
  fs.mkdirSync(exportDir, { recursive: true });
}

const journal = JSON.parse(fs.readFileSync(journalPath, 'utf8'));
const expansions = fs.existsSync(expansionsPath)
  ? JSON.parse(fs.readFileSync(expansionsPath, 'utf8'))
  : {};
const articles = (journal.articles || []).filter(a => Boolean(expansions[a.id]));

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

const svgExportDir = path.join(exportDir, 'svgs');
if (!fs.existsSync(svgExportDir)) {
  fs.mkdirSync(svgExportDir, { recursive: true });
}

const sanitizeSvgForKdp = (relPath) => {
  const srcPath = path.resolve(__dirname, relPath);
  if (!fs.existsSync(srcPath)) return toFileUri(relPath);
  let svg = fs.readFileSync(srcPath, 'utf8');

  // 1. Remove third-party magazine trademarks from SVG headers & footers
  svg = svg.replace(/ATELIER DAOUDI ARCHITECTURAL RESEARCH\s*·\s*DETAIL\s*&amp;\s*ARCHDAILY CASE STUDY DOSSIER/gi, 'ATELIER DAOUDI ARCHITECTURAL REVIEW · BUILDING PHYSICS DOSSIER');
  svg = svg.replace(/ATELIER DAOUDI ARCHITECTURAL REVIEW\s*·\s*DETAIL\s*&amp;\s*ARCHDAILY RESEARCH DOSSIER/gi, 'ATELIER DAOUDI ARCHITECTURAL REVIEW · BUILDING PHYSICS DOSSIER');
  svg = svg.replace(/ARCHDAILY RESEARCH DOSSIER/gi, 'ATELIER DAOUDI RESEARCH DOSSIER');
  svg = svg.replace(/Detail Magazine\s*\/\s*ArchDaily Standards/gi, 'ISO 6946 / EN 16798-1 Reference Standards');
  svg = svg.replace(/ArchDaily\s*&amp;\s*DETAIL Bio-Envelope Cases/gi, 'Bioclimatic Envelope Case Studies');
  svg = svg.replace(/\s*\/\s*DETAIL GREEN/gi, '');
  svg = svg.replace(/DETAIL Green Porous Ceramic Standards/gi, 'Porous Ceramic Building Physics Standards');

  // 2. Remove DRAFT / PROPOSED status labels
  svg = svg.replace(/STATUS:\s*DRAFT FOR REVIEW/gi, 'STATUS: EDITION 2026');
  svg = svg.replace(/STATUS:\s*DRAFT FOR APPROVAL/gi, 'STATUS: EDITION 2026');
  svg = svg.replace(/STATUS:\s*PROPOSED FOR APPROVAL/gi, 'STATUS: EDITION 2026');
  svg = svg.replace(/STATUS:\s*PUBLISHED\s*\/\s*PEER-INDEXED/gi, 'STATUS: EDITION 2026');

  // 3. Prevent masthead text from colliding with right-side Meta Box (x >= 950)
  svg = svg.replace(/letter-spacing="3" font-weight="bold">ATELIER DAOUDI ARCHITECTURAL REVIEW · BUILDING PHYSICS DOSSIER/g,
    'letter-spacing="1.2" font-weight="bold">ATELIER DAOUDI ARCHITECTURAL REVIEW · BUILDING PHYSICS DOSSIER');
  svg = svg.replace(/(<text x="55" y="9[04]"[^>]*font-size=")(21|22|24)(")/g, '$115$3');
  svg = svg.replace(/(<text x="55" y="11[37]"[^>]*font-size=")12(")/g, '$19.5$2');

  // 4. Specific CAD plate overlap fixes (Plates 06.1, 07.1, 09.1)
  if (path.basename(relPath) === 'article-radiative-cooling-vault.svg') {
    svg = svg.replace(
      '<text x="60" y="178" fill="#dcdde1" font-family="Arial, sans-serif" font-size="10">Atmospheric Transparency Window: λ = 8.0 µm to 13.0 µm · Unimpeded Longwave Infrared (LWIR) Transmission</text>',
      '<text x="60" y="178" fill="#dcdde1" font-family="Arial, sans-serif" font-size="9">Atmospheric Window: λ = 8.0–13.0 µm · Unimpeded LWIR Transmission</text>'
    );
    svg = svg.replace(
      '<text x="60" y="195" fill="#f5cd79" font-family="\'Courier New\', monospace" font-size="10">Net Radiative Flux: q_rad = -118 W/m² (Sub-Ambient Depression ΔT_surf = -6.8 K under full sun)</text>',
      '<text x="60" y="195" fill="#f5cd79" font-family="\'Courier New\', monospace" font-size="9">Net Radiative Flux: q_rad = -118 W/m² (ΔT_surf = -6.8 K)</text>'
    );
    svg = svg.replace('<line x1="520" y1="245" x2="520" y2="155"', '<line x1="580" y1="245" x2="580" y2="155"');
    svg = svg.replace('<line x1="620" y1="245" x2="620" y2="155"', '<line x1="640" y1="245" x2="640" y2="155"');
    svg = svg.replace('<line x1="720" y1="245" x2="720" y2="155"', '<line x1="700" y1="245" x2="700" y2="155"');
    svg = svg.replace('<text x="545" y="175"', '<text x="725" y="175"');
    svg = svg.replace('<text x="545" y="192"', '<text x="725" y="192"');
  }

  if (path.basename(relPath) === 'article-geothermal-eahe.svg') {
    svg = svg.replace('<text x="35" y="305"', '<text x="35" y="282"');
    svg = svg.replace('<text x="35" y="320"', '<text x="35" y="297"');
    svg = svg.replace('<text x="35" y="333"', '<text x="35" y="310"');
    // Narrow masthead bar so Solar Chimney cowl (x=965..1090) sits in open sky, and move Meta Box to open left sky (x=45, y=145)
    svg = svg.replace('<rect x="35" y="35" width="1130" height="95"', '<rect x="35" y="35" width="895" height="92"');
    svg = svg.replace('<rect x="990" y="45" width="160" height="75"', '<rect x="45" y="145" width="190" height="75"');
    svg = svg.replace('<text x="1000" y="65"', '<text x="55" y="165"');
    svg = svg.replace('<text x="1000" y="82"', '<text x="55" y="182"');
    svg = svg.replace('<text x="1000" y="97"', '<text x="55" y="197"');
    svg = svg.replace('<text x="1000" y="112"', '<text x="55" y="212"');
  }

  if (path.basename(relPath) === 'article-kinetic-shading.svg') {
    svg = svg.replace(
      'font-size="18" font-weight="bold">01. Solar Incident Ray Vectors (Altitude 72° Summer vs 28° Winter)</text>',
      'font-size="13.5" font-weight="bold">01. Solar Incident Ray Vectors (72° Summer vs 28° Winter)</text>'
    );
    svg = svg.replace(
      'font-size="18" font-weight="bold">02. Parametric Origami Tessellation &amp; Pneumatic Actuation Node</text>',
      'font-size="13.5" font-weight="bold">02. Parametric Origami Tessellation &amp; Actuation Node</text>'
    );
  }

  // 5. v2 technical & standards corrections for KDP-sanitized CAD plates
  svg = svg.replace(/ISO 52016-1/g, 'ISO 6946');
  const svgBase = path.basename(relPath);
  if (svgBase === 'article-aerogel-trombe-wall.svg') {
    svg = svg.replace('λ = 0.017 W/m·K', 'λ = 0.016 W/m·K');
  } else if (svgBase === 'article-geothermal-eahe.svg') {
    svg = svg
      .replace('T_soil = +18.2°C (STABLE YEAR-ROUND AT -3000 mm)', 'T_soil = +18.5°C (STABLE YEAR-ROUND AT -3200 mm)')
      .replace('down to -3000 mm', 'down to -3200 mm')
      .replace('Depth -3000 mm', 'Depth -3200 mm')
      .replace('>+23.5°C<', '>+21.4°C<')
      .replace('PRE-COOLED AIR (+23.5°C, ΔT = -16.0°C)', 'PRE-COOLED AIR (+21.4°C, ΔT = -18.1°C)')
      .replace('SOLAR CHIMNEY EXHAUST (ACH = 7.4 h⁻¹)', 'SOLAR CHIMNEY EXHAUST (ACH = 4.8 h⁻¹)')
      .replace('3 000 mm DEPTH', '3 200 mm DEPTH')
      .replace('50 000 mm (Not to scale abbreviation)', '35 000 mm (Not to scale abbreviation)')
      .replace('50 000 mm PIPE RUN (SLOPE 2% / 20 mm/m)', '35 000 mm PIPE RUN (SLOPE 2% / 20 mm/m)')
      .replace('Ø 250 mm PP-R PIPE (SILVER-ION LINER)', 'Ø 250 mm HDPE PIPE (SILVER-ION LINER)')
      .replace('8 500 mm CHIMNEY SHAFT', '6 200 mm CHIMNEY SHAFT')
      .replace('ΔT = -16.0 K', 'ΔT = -18.1 K')
      .replace('Buoyancy head across 8.5m cavity', 'Buoyancy head across 6.2m cavity')
      .replace('7.4 h⁻¹ Natural ACH', '4.8 h⁻¹ Natural ACH')
      .replace('η_EAHE = 75.1%', 'η_EAHE = 86.2%');
  } else if (svgBase === 'article-hempcrete-thermochromic.svg') {
    // Note: keep +4,900mm (v2 had a "+4,1,200mm" find-replace typo)
    svg = svg.replace(/U = 0\.18 W\/m²·K/g, 'U = 0.21 W/m²·K');
  } else if (svgBase === 'article-hygromorphic-wood-facade.svg') {
    svg = svg.replace(/1\.15 L\/m²·night/g, '0.75 L/m²·night');
  } else if (svgBase === 'article-kinetic-shading.svg') {
    svg = svg.replace(/700mm CAVITY AIR BUFFER/g, '400mm CAVITY AIR BUFFER')
             .replace(/The 700mm ventilated air gap/g, 'The 400mm ventilated air gap');
  } else if (svgBase === 'article-mass-timber-clt.svg') {
    svg = svg.replace('5-PLY CLT FLOOR SLAB (200mm,', '5-PLY CLT FLOOR SLAB (180mm,')
             .replace('Width: 900mm', 'Width: 1,200mm')
             .replace('BIOCLIMATIC GREENHOUSE BUFFER (900mm)', 'BIOCLIMATIC GREENHOUSE BUFFER (1,200mm)')
             .replace('>900mm<', '>1,200mm<');
  } else if (svgBase === 'article-radiative-cooling-vault.svg') {
    svg = svg.replace('q_rad = -118 W/m²', 'q_rad = -92 W/m²')
             .replace('q_net = 118 W/m²', 'q_net = 92 W/m²')
             .replace('net q = -118 W/m²', 'net q = -92 W/m²')
             .replace(/R_solar = 97\.2%/g, 'R_solar = 96.0%')
             .replace('Reflected (991 W/m²)', 'Reflected (979 W/m²)')
             .replace('R_sol = 0.972', 'R_sol = 0.960')
             .replace('Vault t = 250 mm', 'Vault t = 120 mm');
  } else if (svgBase === 'article-terracotta-evaporative-cooling.svg') {
    svg = svg.replace(/Cantilever = 2,000 mm/g, 'Cantilever = 1,800 mm')
             .replace(/OVERHANG CANTILEVER: 2,000 mm/g, 'OVERHANG CANTILEVER: 1,800 mm')
             .replace('extracting 320 W/m²', 'extracting 286 W/m²');
  } else if (svgBase === 'journal-facade-shading.svg') {
    svg = svg.replace('RIGID INSULATION (100mm, λ = 0.034)', 'RIGID INSULATION (120mm, λ = 0.034)')
             .replace('U = 0.28 W/m²K', 'U = 0.26 W/m²·K');
  } else if (svgBase === 'journal-passive-physics.svg') {
    svg = svg.replace('U = 0.22 W/m²K', 'U = 0.24 W/m²·K');
  } else if (svgBase === 'journal-solar-performance.svg') {
    svg = svg.replace('150mm AIRFLOW', '100mm AIRFLOW');
  }

  const outPath = path.join(svgExportDir, path.basename(relPath));
  fs.writeFileSync(outPath, svg, 'utf8');
  return toFileUri(path.relative(__dirname, outPath));
};

const wrapSvgWords = (str, maxChars) => {
  const words = String(str || '').split(/\s+/).filter(Boolean);
  const lines = [];
  let current = '';
  for (const w of words) {
    if (!current) {
      current = w;
    } else if ((current + ' ' + w).length <= maxChars) {
      current += ' ' + w;
    } else {
      lines.push(current);
      current = w;
    }
  }
  if (current) lines.push(current);
  return lines.slice(0, 3);
};

const renderDetail1to10Svg = (exp, num) => {
  const layers = exp.assembly || [];
  if (!layers.length) return '';
  const colors = ['#f5ebe0', '#e0f2fe', '#fef3c7', '#f1f5f9'];
  const strokes = ['#9a3412', '#0284c7', '#b45309', '#475569'];
  const xStart = 104;
  const layerW = 128;

  return `
  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 760 295" width="100%" style="display:block;background:#faf9f6;border:1px solid #cccec3;">
    <defs>
      <pattern id="grid10_${num}" width="20" height="20" patternUnits="userSpaceOnUse">
        <path d="M 20 0 L 0 0 0 20" fill="none" stroke="#e5e2d9" stroke-width="0.6"/>
      </pattern>
      <pattern id="hatchDiag_${num}" width="10" height="10" patternUnits="userSpaceOnUse">
        <path d="M 0 10 L 10 0" fill="none" stroke="#94a3b8" stroke-width="0.6" stroke-opacity="0.5"/>
      </pattern>
    </defs>
    <rect width="760" height="295" fill="url(#grid10_${num})"/>
    <rect x="8" y="8" width="744" height="279" fill="none" stroke="#292d27" stroke-width="1.2"/>

    <!-- Header -->
    <rect x="12" y="12" width="736" height="32" fill="#232721"/>
    <text x="22" y="32" fill="#eeece5" font-family="'Courier New', monospace" font-size="10" font-weight="bold">SCHEMATIC ENVELOPE ASSEMBLY &amp; JUNCTION DIAGRAM (DOSSIER ${num})</text>
    <text x="738" y="32" fill="#c49b4f" font-family="'Courier New', monospace" font-size="9" text-anchor="end">METRIC (mm) · ISO 6946</text>

    <!-- Exterior Zone -->
    <text x="54" y="85" fill="#9a3412" font-family="'Courier New', monospace" font-size="9" font-weight="bold" text-anchor="middle">EXTERIOR</text>
    <text x="54" y="98" fill="#6c7066" font-family="'Courier New', monospace" font-size="7.5" text-anchor="middle">Solar &amp; Wind</text>
    <line x1="22" y1="125" x2="92" y2="145" stroke="#d97706" stroke-width="2"/>
    <polygon points="92,145 84,140 86,147" fill="#d97706"/>
    <line x1="22" y1="165" x2="92" y2="165" stroke="#0284c7" stroke-width="1.5" stroke-dasharray="4,3"/>
    <polygon points="92,165 85,162 85,168" fill="#0284c7"/>

    <!-- 4 Assembly Layers (Full Word-Wrapped Labels, Zero Truncation) -->
    ${layers.slice(0, 4).map((row, idx) => {
      const x = xStart + idx * layerW;
      const cx = x + (layerW - 6) / 2;
      const fillCol = colors[idx % colors.length];
      const strkCol = strokes[idx % strokes.length];
      const layerLines = wrapSvgWords(row.layer, 17);
      const matLines = wrapSvgWords(row.material, 18);
      return `
        <rect x="${x}" y="58" width="${layerW - 6}" height="156" fill="${fillCol}" stroke="${strkCol}" stroke-width="1.5"/>
        <rect x="${x}" y="58" width="${layerW - 6}" height="156" fill="url(#hatchDiag_${num})"/>
        <text x="${cx}" y="72" fill="#292d27" font-family="'Courier New', monospace" font-size="7.2" font-weight="bold" text-anchor="middle">
          ${layerLines.map((l, li) => `<tspan x="${cx}" dy="${li === 0 ? 0 : 9}">${esc(l)}</tspan>`).join('')}
        </text>
        <text x="${cx}" y="108" fill="#0f172a" font-family="Arial, sans-serif" font-size="7.2" text-anchor="middle">
          ${matLines.map((l, li) => `<tspan x="${cx}" dy="${li === 0 ? 0 : 9.5}">${esc(l)}</tspan>`).join('')}
        </text>
        <text x="${cx}" y="148" fill="${strkCol}" font-family="'Courier New', monospace" font-size="7.3" font-weight="bold" text-anchor="middle">λ = ${esc(row.lambda)}</text>
        <text x="${cx}" y="161" fill="#3b5249" font-family="'Courier New', monospace" font-size="7.3" text-anchor="middle">R = ${esc(row.rValue)}</text>
        <!-- Millimeter Dimension Chain -->
        <line x1="${x}" y1="230" x2="${x + layerW - 6}" y2="230" stroke="#292d27" stroke-width="1"/>
        <line x1="${x}" y1="225" x2="${x}" y2="235" stroke="#292d27" stroke-width="1"/>
        <line x1="${x + layerW - 6}" y1="225" x2="${x + layerW - 6}" y2="235" stroke="#292d27" stroke-width="1"/>
        <text x="${cx}" y="244" fill="#292d27" font-family="'Courier New', monospace" font-size="8" font-weight="bold" text-anchor="middle">${/^\d|^Ø/.test(String(row.thicknessMm || '').trim()) ? `${esc(row.thicknessMm)} mm` : esc(row.thicknessMm)}</text>
      `;
    }).join('')}

    <!-- Thermal Break Fastener Callout -->
    <line x1="${xStart + 20}" y1="190" x2="${xStart + 380}" y2="190" stroke="#334155" stroke-width="2.5" stroke-dasharray="6,2"/>
    <rect x="${xStart + 120}" y="185" width="12" height="10" fill="#1e293b"/>
    <text x="${xStart + 195}" y="203" fill="#1e293b" font-family="'Courier New', monospace" font-size="7.2" font-weight="bold">THERMALLY BROKEN ENVELOPE JUNCTION · ISO 6946</text>

    <!-- Interior Zone -->
    <text x="684" y="85" fill="#3b5249" font-family="'Courier New', monospace" font-size="9" font-weight="bold" text-anchor="middle">INTERIOR</text>
    <text x="684" y="98" fill="#6c7066" font-family="'Courier New', monospace" font-size="7.5" text-anchor="middle">EN 16798 Cat. I</text>
    <rect x="628" y="115" width="112" height="55" fill="#f5f4ee" stroke="#3b5249" stroke-width="1"/>
    <text x="684" y="136" fill="#3b5249" font-family="'Courier New', monospace" font-size="8" font-weight="bold" text-anchor="middle">T_op = 23.5–24.5°C</text>
    <text x="684" y="150" fill="#6c7066" font-family="'Courier New', monospace" font-size="7.2" text-anchor="middle">RH 45–55% · PPD &lt; 5%</text>

    <!-- Footer Note -->
    <text x="20" y="272" fill="#6c7066" font-family="'Courier New', monospace" font-size="7.5">SCHEMATIC LAYER DIAGRAM (NOT TO SCALE) · CALCULATED PER ISO 6946 · ATELIER DAOUDI ARCHITECTURAL REVIEW</text>
  </svg>
  `;
};

const renderExclusiveEngineering = (id, num) => {
  const exp = expansions[id];
  if (!exp) return '';
  return `
  <div class="exclusive-manual-block">
    <div class="exclusive-banner">
      <span>PRINT EDITION EXCLUSIVE · ENGINEERING &amp; EXECUTION MANUAL (DOSSIER ${num})</span>
      <span class="exclusive-pill">NOT PUBLISHED ONLINE</span>
    </div>

    ${exp.equations && exp.equations.length ? `
    <div class="eq-section">
      <div class="sub-block-title">A. GOVERNING THERMODYNAMIC &amp; BUILDING PHYSICS EQUATIONS</div>
      <div class="eq-grid">
        ${exp.equations.map((eq) => `
          <div class="eq-card">
            <div class="eq-name">${esc(eq.name)}</div>
            <div class="eq-formula">${eq.formula}</div>
            <div class="eq-vars">${eq.variables}</div>
          </div>
        `).join('')}
      </div>
    </div>
    ` : ''}

    ${exp.assembly && exp.assembly.length ? `
    <div class="table-section">
      <div class="sub-block-title">B. LAYER-BY-LAYER MILLIMETER ENVELOPE ASSEMBLY SCHEDULE</div>
      <table class="eng-table">
        <thead>
          <tr>
            <th>Layer Sequence</th>
            <th>Material Specification</th>
            <th>Thickness (mm)</th>
            <th>λ (W/m·K)</th>
            <th>R-Value (m²·K/W)</th>
          </tr>
        </thead>
        <tbody>
          ${exp.assembly.map((row) => `
            <tr>
              <td><strong>${esc(row.layer)}</strong></td>
              <td>${esc(row.material)}</td>
              <td><code>${esc(row.thicknessMm)}</code></td>
              <td><code>${esc(row.lambda)}</code></td>
              <td><code>${esc(row.rValue)}</code></td>
            </tr>
          `).join('')}
        </tbody>
      </table>
    </div>
    ` : ''}

    ${exp.climateCalibration && exp.climateCalibration.length ? `
    <div class="table-section">
      <div class="sub-block-title">C. MEDITERRANEAN &amp; ALGERIAN CLIMATE ZONE CALIBRATION MATRIX</div>
      <table class="eng-table">
        <thead>
          <tr>
            <th>Climate Zone</th>
            <th>Reference Territory</th>
            <th>Calibrated Architectural Adaptation</th>
            <th>Target Metric</th>
          </tr>
        </thead>
        <tbody>
          ${exp.climateCalibration.map((c) => `
            <tr>
              <td><strong>${esc(c.zone)}</strong></td>
              <td>${esc(c.location)}</td>
              <td>${c.recommendation}</td>
              <td><code>${c.targetMetric}</code></td>
            </tr>
          `).join('')}
        </tbody>
      </table>
    </div>
    ` : ''}

    ${exp.designChecklist && exp.designChecklist.length ? `
    <div class="checklist-section">
      <div class="sub-block-title">D. STUDIO &amp; SITE EXECUTION VERIFICATION CHECKLIST</div>
      <ul class="checklist-ul">
        ${exp.designChecklist.map((item) => `<li><span class="chk-box">☐</span> ${item}</li>`).join('')}
      </ul>
    </div>
    ` : ''}

    <div class="visual-support-section">
      <div class="sub-block-title">E. SCHEMATIC ENVELOPE ASSEMBLY &amp; COMPARABLE PRECEDENT</div>
      <div class="detail-svg-wrap">
        ${renderDetail1to10Svg(exp, num)}
      </div>

      ${exp.precedent ? `
      <div class="precedent-card ${exp.precedent.photo ? '' : 'precedent-no-photo'}">
        ${exp.precedent.photo ? `
        <!-- Precedent photo omitted per KDP policy against illustrative renders beside real building names -->
        ` : ''}
        <div class="precedent-info">
          <div class="precedent-badge">COMPARABLE INTERNATIONAL PRECEDENT</div>
          <h4>${esc(exp.precedent.name || exp.precedent.project)}</h4>
          <div class="precedent-meta"><strong>Architect / Body:</strong> ${esc(exp.precedent.architect)} · <strong>Location:</strong> ${esc(exp.precedent.location)}</div>
          <p>${esc(exp.precedent.summary || exp.precedent.comparison)}</p>
        </div>
      </div>
      ` : ''}
    </div>
  </div>
  `;
};

const sanitizeBookProse = (s) =>
  String(s || '')
    .replace(/ArchDaily['’]s recent hemp-construction reviews/gi, 'recent international architectural reviews')
    .replace(/DETAIL Magazine['’]s technical monographs/gi, 'technical monographs in contemporary building literature')
    .replace(/In leading international publications like ArchDaily and Detail,/gi, 'Across leading international architectural publications,')
    .replace(/In leading international publications like ArchDaily,/gi, 'Across leading international architectural journals,')
    .replace(/ArchDaily['’]s technical facade showcases frequently highlight/gi, 'International architectural reviews frequently highlight in their technical facade showcases')
    .replace(/In global urban design platforms like ArchDaily,/gi, 'In contemporary global urban design discourse,')
    .replace(/across Detail and ArchDaily/gi, 'across contemporary architectural publications')
    .replace(/across Detail Green and ArchDaily/gi, 'across contemporary building physics literature')
    .replace(/Detail Green and ArchDaily/gi, 'contemporary building physics literature')
    .replace(/Detail Magazine and ArchDaily/gi, 'contemporary architectural publications')
    .replace(/ArchDaily and Detail/gi, 'contemporary architectural publications')
    .replace(/Detail Green/gi, 'contemporary building physics literature')
    .replace(/Detail Magazine/gi, 'contemporary architectural literature')
    .replace(/ArchDaily['’]s/gi, 'international architectural reviews’')
    .replace(/\bArchDaily\b/gi, 'contemporary architectural publications')
    .replace(/\bpublished across Detail\b/gi, 'published across contemporary architectural literature')
    .replace(/\bDetail\b(?=\s+(?:and|or|publications|standards))/gi, 'contemporary building physics literature');

const sanitizeBookSpecs = (s) =>
  String(s || '')
    .replace(/DETAIL Green[^/]*/gi, 'Bioclimatic Envelope Standards')
    .replace(/\bDetail\s+Bioclimatic\s+Protocols\b/gi, 'Bioclimatic Envelope Protocols')
    .replace(/Detail Standards/gi, 'Bioclimatic Envelope Standards')
    .replace(/Detail\s*\/\s*ArchDaily/gi, 'Bioclimatic Envelope Standards');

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
            <span class="fact-v">${esc(sanitizeBookSpecs(v))}</span>
          </div>
        `).join('')}
      </div>
    </div>
    ` : ''}

    ${drawing ? `
    <div class="plate-box blueprint-plate">
      <div class="plate-label">PLATE ${num}.1 — ARCHITECTURAL CAD BLUEPRINT &amp; VECTOR SECTION</div>
      <div class="plate-frame">
        <img src="${sanitizeSvgForKdp(drawing.url)}" alt="${esc(drawing.title)}" />
      </div>
      <div class="plate-caption">
        <strong>${esc(drawing.title)}</strong> <em>(${esc(drawing.type || 'CAD Section')})</em> — ${esc(drawing.caption || '')}
      </div>
    </div>
    ` : ''}

    <div class="prose-columns">
      ${(a.paragraphs || []).map((p, idx) => `
        <p class="${idx === 0 ? 'lead-p' : ''}">${esc(sanitizeBookProse(p))}</p>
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
            <strong>PLATE ${num}.${gIdx + 2}: ${esc(g.title || 'Illustrative Architectural Visualization')}</strong><br>
            <span>${esc(g.caption || '')}</span>
          </figcaption>
        </figure>
      `).join('') : `
        <figure class="photo-plate single-photo">
          <div class="photo-wrap">
            <img src="${toFileUri((expansions[a.id] && expansions[a.id].heroOverride) || a.image)}" alt="${esc(a.imageAlt || a.title)}" />
          </div>
          <figcaption>
            <strong>PLATE ${num}.2: ${esc(a.imageCredit || 'Illustrative Visualization')}</strong><br>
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

    ${renderExclusiveEngineering(a.id, num)}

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
    font-size: 18pt;
    font-weight: normal;
    border-bottom: 2px solid var(--ink);
    padding-bottom: 8px;
    margin-bottom: 12px;
    color: var(--ink);
  }
  .toc-item {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    border-bottom: 1px dotted var(--line);
    padding: 4.5px 0;
    gap: 10px;
  }
  .toc-left {
    display: flex;
    gap: 8px;
    align-items: baseline;
  }
  .toc-num {
    font-family: 'Courier New', monospace;
    font-weight: bold;
    font-size: 8.5pt;
    color: var(--dossier-tag);
    min-width: 24px;
  }
  .toc-title {
    font-size: 8.4pt;
    font-weight: bold;
    color: var(--ink);
    line-height: 1.25;
    display: block;
  }
  .toc-cat {
    font-family: Arial, sans-serif;
    font-size: 6.9pt;
    color: var(--muted);
    display: block;
    margin-top: 1px;
  }
  .toc-date {
    font-family: 'Courier New', monospace;
    font-size: 7.5pt;
    color: var(--muted);
    white-space: nowrap;
  }
  .toc-link {
    text-decoration: none;
    color: inherit;
    display: block;
  }
  .toc-right {
    display: flex;
    align-items: baseline;
    gap: 12px;
    flex-shrink: 0;
  }
  .toc-page-num {
    font-family: 'Courier New', monospace;
    font-size: 8.5pt;
    font-weight: bold;
    color: var(--dossier-tag);
    min-width: 44px;
    text-align: right;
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

  /* Print-Exclusive Engineering & Execution Manual Block */
  .exclusive-manual-block {
    margin: 0 0 14px;
    border: 1.5px solid var(--dossier-tag);
    background: #faf9f5;
    padding: 12px 14px;
    page-break-before: always;
    break-before: page;
  }
  .eq-section, .table-section, .checklist-section {
    break-inside: avoid;
  }
  .exclusive-banner {
    background: var(--dossier-tag);
    color: #eeece5;
    font-family: 'Courier New', monospace;
    font-size: 7.5pt;
    font-weight: bold;
    letter-spacing: 1px;
    padding: 6px 10px;
    margin: -12px -14px 12px;
    display: flex;
    justify-content: space-between;
    align-items: center;
    page-break-after: avoid;
    break-after: avoid;
  }
  .exclusive-pill {
    background: var(--gold);
    color: #1a1d19;
    padding: 2px 6px;
    font-size: 6.5pt;
    letter-spacing: 1px;
  }
  .sub-block-title {
    font-family: 'Courier New', monospace;
    font-size: 7.6pt;
    font-weight: bold;
    color: var(--dossier-tag);
    letter-spacing: 0.8px;
    margin: 10px 0 6px;
    border-bottom: 1px solid var(--line);
    padding-bottom: 3px;
  }
  .eq-grid {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 10px;
    margin-bottom: 10px;
  }
  .eq-card {
    background: #fff;
    border: 1px solid var(--line);
    border-left: 3px solid var(--accent);
    padding: 8px 10px;
  }
  .eq-name {
    font-family: Arial, Helvetica, sans-serif;
    font-size: 7.5pt;
    font-weight: bold;
    color: var(--ink);
    margin-bottom: 4px;
  }
  .eq-formula {
    font-family: Georgia, serif;
    font-size: 8.8pt;
    color: var(--dossier-tag);
    background: #f5f4ee;
    padding: 5px 7px;
    margin-bottom: 4px;
    border: 1px solid #e5e4dc;
  }
  .eq-vars {
    font-family: Arial, Helvetica, sans-serif;
    font-size: 7pt;
    color: var(--muted);
    line-height: 1.35;
  }
  .eng-table {
    width: 100%;
    border-collapse: collapse;
    margin-bottom: 10px;
    font-family: Arial, Helvetica, sans-serif;
    font-size: 7.3pt;
  }
  .eng-table th {
    background: #eae8e0;
    color: var(--ink);
    text-align: left;
    padding: 5px 7px;
    border: 1px solid var(--line);
    font-family: 'Courier New', monospace;
    font-size: 6.8pt;
    text-transform: uppercase;
  }
  .eng-table td {
    padding: 4.5px 7px;
    border: 1px solid var(--line);
    color: var(--ink);
    vertical-align: top;
    line-height: 1.35;
  }
  .eng-table code {
    font-family: 'Courier New', monospace;
    font-size: 7.2pt;
    color: var(--dossier-tag);
    font-weight: bold;
  }
  .checklist-ul {
    margin: 0;
    padding: 0;
    list-style: none;
    font-family: Arial, Helvetica, sans-serif;
    font-size: 7.6pt;
    line-height: 1.45;
  }
  .checklist-ul li {
    margin-bottom: 3.5px;
    color: var(--ink);
  }
  .chk-box {
    font-family: 'Courier New', monospace;
    color: var(--dossier-tag);
    font-weight: bold;
    margin-right: 4px;
  }

  /* Technical Appendix */
  .appendix-section {
    break-before: page;
  }
  .appendix-header {
    border-bottom: 2px solid var(--ink);
    padding-bottom: 10px;
    margin-bottom: 16px;
  }
  .appendix-header h1 {
    font-size: 18pt;
    font-weight: normal;
    margin: 4px 0 6px;
    color: var(--ink);
  }

  /* 1:10 Detail & Precedent Visual Support */
  .visual-support-section {
    margin-top: 12px;
    break-inside: avoid;
  }
  .detail-svg-wrap {
    margin-bottom: 10px;
  }
  .precedent-card {
    display: grid;
    grid-template-columns: 1.1fr 1.4fr;
    gap: 12px;
    background: #fff;
    border: 1px solid var(--line);
    border-left: 4px solid var(--gold);
    padding: 8px;
    align-items: center;
  }
  .precedent-card.precedent-no-photo {
    grid-template-columns: 1fr;
    padding: 10px 12px;
  }
  .precedent-photo img {
    width: 100%;
    height: 1.55in;
    object-fit: cover;
    display: block;
  }
  .precedent-badge {
    font-family: 'Courier New', monospace;
    font-size: 6.8pt;
    font-weight: bold;
    color: var(--dossier-tag);
    letter-spacing: 1px;
    margin-bottom: 4px;
  }
  .precedent-info h4 {
    font-family: Georgia, serif;
    font-size: 10pt;
    margin: 0 0 4px;
    color: var(--ink);
    font-weight: normal;
  }
  .precedent-meta {
    font-family: Arial, Helvetica, sans-serif;
    font-size: 7.2pt;
    color: var(--muted);
    margin-bottom: 6px;
  }
  .precedent-info p {
    font-family: Arial, Helvetica, sans-serif;
    font-size: 7.6pt;
    line-height: 1.45;
    color: var(--ink);
    margin: 0;
  }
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
        <strong>Edition:</strong> First Print Edition · ISBN 979-8-14836-352-1<br>
        <strong>Reference Standards:</strong> ISO 6946 · EN 16798-1 · DIN 4108-3 · Passivhaus Institut
      </p>
      <p>
        Copyright © 2026 Atelier Daoudi. All rights reserved. No part of this architectural monograph, including technical CAD vector sections, thermodynamic calculations, and editorial photography, may be reproduced without written permission from the publisher.
      </p>
      <p>
        <strong>Visual Documentation Note:</strong> Architectural photographs of comparable international precedents are representative architectural visualizations created for analytical and educational comparison; all technical CAD sections (1:50 &amp; 1:10), thermodynamic formulas, and building physics schedules are original works by Atelier Daoudi.
      </p>
      <p><em>Typeset &amp; compiled dynamically from the Atelier Daoudi Architecture &amp; Research Archive.</em><br>
      <strong>Print Format:</strong> 8.5" × 11" (215.9 × 279.4 mm) Premium Color Paperback Edition.</p>
    </div>
  </div>

  <!-- PAGE 3: FULL INNER TITLE PAGE -->
  <div class="front-page title-page">
    <div>
      <div class="cover-top-bar">
        <span><strong>ATELIER DAOUDI EDITION:</strong> COLLECTED RESEARCH DOSSIERS (01–${String(articles.length).padStart(2, '0')})</span>
        <span class="cover-top-badge">BIOCLIMATIC RESEARCH</span>
        <span>FIRST PRINT EDITION · 2026</span>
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
          <strong>Expanded Print Engineering Edition:</strong> Curated international case studies, illustrative architectural visualizations, millimeter-precision CAD/SVG blueprints, plus <em>print-exclusive</em> thermodynamic governing equations, layer-by-layer envelope assemblies, and Mediterranean climate calibration matrices.
        </p>
      </div>
    </div>

    <div class="cover-visual-showcase">
      <div class="cover-photo-pane">
        <img src="${toFileUri(articles[0]?.image || 'assets/photo-hygromorphic-wood-hero.jpg')}" alt="Featured Architectural Pavilion" />
        <span class="cover-photo-badge">FEATURED DOSSIER · VOL. 10</span>
      </div>
      <div class="cover-blueprint-pane">
        <img src="${sanitizeSvgForKdp(articles[0]?.drawings?.[0]?.url || 'assets/article-hygromorphic-wood-facade.svg')}" alt="Technical CAD Blueprint" />
        <div class="cover-blueprint-meta">
          <strong>📐 CAD VECTOR BLUEPRINTS INCLUDED</strong><br>
          Schematic Architectural Diagram · ISO 6946 / EN 16798-1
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
          This inaugural print volume of the <strong>Atelier Daoudi Architectural Review</strong> gathers sixteen independent bioclimatic research dossiers originally published on our digital journal platform. Each dossier bridges rigorous international building physics detailing with contemporary spatial and material clarity. Every case study is structured around verifiable environmental parameters: heat transfer coefficients (<em>U</em>-values), phase-change latent enthalpies, hygromorphic actuation ratios, aerodynamic Venturi pressures, and daylight autonomy.
        </p>
        <p>
          Rather than treating sustainability as an appended mechanical layer, the research documented in these pages positions the building skin itself as a living, breathing thermodynamic engine. Whether through 3D-printed hydroceramic cooling, autonomous hygromorphic timber bilayers, silica aerogel Trombe matrices, or monolithic rammed earth, these tectonics prove that high-craft contemporary architecture can achieve strict EN 16798-1 Category I thermal comfort with passive-first strategies designed to minimize mechanical cooling loads.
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
          <a href="#dossier-${esc(a.id)}" class="toc-link">
            <div class="toc-item">
              <div class="toc-left">
                <span class="toc-num">${String(idx + 1).padStart(2, '0')}</span>
                <div>
                  <span class="toc-title">${esc(a.title)}</span>
                  <span class="toc-cat">${esc(a.category)} · ${esc(a.dossierNumber || 'DOSSIER')}</span>
                </div>
              </div>
              <div class="toc-right">
                <span class="toc-date">${esc(a.date)}</span>
                <span class="toc-page-num">[[PAGE:dossier-${esc(a.id)}]]</span>
              </div>
            </div>
          </a>
        `).join('')}
        <a href="#appendix-a" class="toc-link">
          <div class="toc-item">
            <div class="toc-left">
              <span class="toc-num">APP</span>
              <div>
                <span class="toc-title">Technical Appendix: Mediterranean Solar Geometry &amp; Hygrothermal Constants</span>
                <span class="toc-cat">Print-Exclusive Engineering Reference Tables · ISO 6946 / EN 16798-1</span>
              </div>
            </div>
            <div class="toc-right">
              <span class="toc-date">REFERENCE</span>
              <span class="toc-page-num">[[PAGE:appendix-a]]</span>
            </div>
          </div>
        </a>
      </div>
    </div>
  </div>

  <!-- DOSSIERS BODY -->
  ${articles.map((a, idx) => renderArticle(a, idx)).join('\n')}

  <!-- TECHNICAL APPENDIX A: PRINT EXCLUSIVE -->
  <section class="appendix-section" id="appendix-a">
    <div class="appendix-header">
      <div class="preface-kicker">PRINT EDITION EXCLUSIVE · TECHNICAL REFERENCE MANUAL</div>
      <h1>Appendix A: Mediterranean Solar Geometry &amp; Hygrothermal Material Constants</h1>
      <p class="dossier-summary">
        Consolidated field reference tables calibrated for North African &amp; Mediterranean architectural practice (Latitudes 28°N–37°N), complementing the sixteen research dossiers in this compendium.
      </p>
    </div>

    <div class="sub-block-title">TABLE A.1 — SOLAR ALTITUDE &amp; OPTIMAL SOUTH OVERHANG CALIBRATION (LATITUDES 28°N TO 37°N)</div>
    <table class="eng-table">
      <thead>
        <tr>
          <th>Reference City / Territory</th>
          <th>Latitude</th>
          <th>Summer Solstice Noon (α<sub>s</sub>)</th>
          <th>Winter Solstice Noon (α<sub>w</sub>)</th>
          <th>Recommended South Overhang Ratio (L/H)</th>
          <th>Target Wall U-Value</th>
        </tr>
      </thead>
      <tbody>
        <tr><td><strong>Algiers / Tipaza / Béjaïa</strong></td><td>36.7° N</td><td>76.8°</td><td>29.9°</td><td><code>0.24 – 0.32</code></td><td><code>≤ 0.35 W/m²·K</code></td></tr>
        <tr><td><strong>Mostaganem / Oran / Tlemcen</strong></td><td>35.9° N</td><td>77.6°</td><td>30.7°</td><td><code>0.22 – 0.30</code></td><td><code>≤ 0.35 W/m²·K</code></td></tr>
        <tr><td><strong>Sétif / Constantine / Batna</strong></td><td>36.2° N</td><td>77.3°</td><td>30.4°</td><td><code>0.23 – 0.30</code></td><td><code>≤ 0.24 W/m²·K</code></td></tr>
        <tr><td><strong>Biskra / Laghouat / Djelfa</strong></td><td>34.8° N</td><td>78.7°</td><td>31.8°</td><td><code>0.20 – 0.28 + Vertical Fins</code></td><td><code>≤ 0.28 W/m²·K</code></td></tr>
        <tr><td><strong>Ghardaïa / Béchar / Ouargla</strong></td><td>32.5° N</td><td>81.0°</td><td>34.1°</td><td><code>0.16 – 0.25 + Deep Arcades</code></td><td><code>≤ 0.22 W/m²·K</code></td></tr>
      </tbody>
    </table>

    <div class="sub-block-title">TABLE A.2 — HYGROTHERMAL &amp; RADIATIVE MATERIAL CONSTANTS FOR BIOCLIMATIC ENVELOPES</div>
    <table class="eng-table">
      <thead>
        <tr>
          <th>Material / Tectonic Layer</th>
          <th>Density ρ (kg/m³)</th>
          <th>Conductivity λ (W/m·K)</th>
          <th>Specific Heat c<sub>p</sub> (J/kg·K)</th>
          <th>Vapor Diffusion μ</th>
          <th>Primary Bioclimatic Role</th>
        </tr>
      </thead>
      <tbody>
        <tr><td><strong>Monolithic Silica Aerogel</strong></td><td>120</td><td><code>0.015</code></td><td>1,000</td><td>5</td><td>Translucent ultra-insulation</td></tr>
        <tr><td><strong>Cellular Glass Insulation</strong></td><td>115</td><td><code>0.038</code></td><td>1,000</td><td>∞</td><td>Sub-grade thermal break</td></tr>
        <tr><td><strong>Expanded Cork Board (ICB)</strong></td><td>110</td><td><code>0.039</code></td><td>1,670</td><td>10</td><td>Breathable carbon-negative ITE</td></tr>
        <tr><td><strong>Wood-Fiber High-Density</strong></td><td>160</td><td><code>0.038</code></td><td>2,100</td><td>5</td><td>Summer decrement &amp; phase lag</td></tr>
        <tr><td><strong>5-Ply CLT Timber (Spruce)</strong></td><td>470</td><td><code>0.120</code></td><td>1,600</td><td>40</td><td>Carbon-sequestering structure</td></tr>
        <tr><td><strong>Porous 3D Terracotta (ε=28.5%)</strong></td><td>1,450</td><td><code>0.420</code></td><td>880</td><td>8</td><td>Evaporative capillary matrix</td></tr>
        <tr><td><strong>Stabilized Rammed Earth</strong></td><td>2,100</td><td><code>0.950</code></td><td>1,000</td><td>10</td><td>14h thermal lag &amp; MBV buffer</td></tr>
        <tr><td><strong>Honed Roman Travertine</strong></td><td>2,400</td><td><code>1.650</code></td><td>840</td><td>35</td><td>Interior radiant mass slab</td></tr>
        <tr><td><strong>Calcareous Limestone Ashlar</strong></td><td>2,300</td><td><code>1.450</code></td><td>900</td><td>30</td><td>Exterior thermal mass &amp; albedo</td></tr>
      </tbody>
    </table>

    <div class="sub-block-title">TABLE A.3 — INDOOR ENVIRONMENTAL QUALITY THRESHOLDS (EN 16798-1 CATEGORY I)</div>
    <table class="eng-table">
      <thead>
        <tr>
          <th>Parameter</th>
          <th>Symbol</th>
          <th>Category I Target (High Expectation)</th>
          <th>Verification Standard</th>
        </tr>
      </thead>
      <tbody>
        <tr><td><strong>Summer Operative Temperature</strong></td><td><code>T<sub>op</sub></code></td><td>23.5°C – 25.5°C (± 0.6°C stability)</td><td>EN 16798-1 / ISO 7730</td></tr>
        <tr><td><strong>Predicted Mean Vote / Dissatisfied</strong></td><td><code>PMV / PPD</code></td><td>−0.2 ≤ PMV ≤ +0.2  |  PPD &lt; 6%</td><td>ISO 7730 Thermal Comfort</td></tr>
        <tr><td><strong>Indoor Relative Humidity</strong></td><td><code>RH</code></td><td>30% – 55% (buffered via hygroscopic mass)</td><td>DIN 4108-3 / EN 16798-1</td></tr>
        <tr><td><strong>Daylight Glare Probability</strong></td><td><code>DGP</code></td><td>DGP &lt; 0.35 (Imperceptible Glare &lt; 0.20)</td><td>EN 17037 Daylight in Buildings</td></tr>
        <tr><td><strong>Classroom Reverberation Time</strong></td><td><code>RT<sub>60</sub></code></td><td>≤ 0.45 s (Speech Transmission Index ≥ 0.70)</td><td>ISO 3382-2 / BB93 Acoustics</td></tr>
      </tbody>
    </table>
  </section>

</body>
</html>`;

const htmlOutputPath = path.join(exportDir, 'Atelier-Daoudi-Review-Vol-01-Interior.html');
const tmpPdfPath = path.join(exportDir, '.tmp-pass1.pdf');
const pdfOutputPath = path.join(exportDir, 'Atelier-Daoudi-Review-Vol-01-Interior-Final.pdf');

const chromePath = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const edgePath = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
const browserExe = fs.existsSync(chromePath) ? chromePath : edgePath;
const chromeProfileDir1 = path.join(exportDir, '.chrome-profile-p1');
const chromeProfileDir2 = path.join(exportDir, '.chrome-profile-p2');
const fileUrl = `file:///${encodeURI(htmlOutputPath.replace(/\\/g, '/'))}`;

// Helper: traverse PDF /Pages tree & extract /Dests -> Page Number map
function extractPageMapFromPdf(pdfFile) {
  const raw = fs.readFileSync(pdfFile).toString('latin1');
  const objs = {};
  const objRegex = /(\d+)\s+0\s+obj\b([\s\S]*?)endobj/g;
  let m;
  while ((m = objRegex.exec(raw)) !== null) {
    objs[m[1]] = m[2];
  }

  // Find root /Catalog -> /Pages
  const catalog = Object.values(objs).find((v) => /\/Type\s*\/Catalog\b/.test(v));
  const pagesRef = catalog && catalog.match(/\/Pages\s+(\d+)\s+0\s+R/);
  const orderedPageIds = [];

  function collectPages(nodeId) {
    const body = objs[nodeId] || '';
    if (/\/Type\s*\/Page\b/.test(body) && !/\/Type\s*\/Pages\b/.test(body)) {
      orderedPageIds.push(nodeId);
      return;
    }
    const kidsMatch = body.match(/\/Kids\s*\[([\s\S]*?)\]/);
    if (kidsMatch) {
      const refs = kidsMatch[1].match(/(\d+)\s+0\s+R/g) || [];
      for (const r of refs) {
        collectPages(r.split(/\s+/)[0]);
      }
    }
  }
  if (pagesRef) collectPages(pagesRef[1]);

  const pageIndexByObjId = {};
  orderedPageIds.forEach((id, idx) => {
    pageIndexByObjId[id] = idx + 1;
  });

  // Extract Chrome PDF Name destinations: /dossier-... [ <pageObjId> 0 R /XYZ ... ]
  const destMap = {};
  const nameDestRegex = /\/([a-z0-9-]+)\s*\[\s*(\d+)\s+0\s+R/gi;
  let nm;
  while ((nm = nameDestRegex.exec(raw)) !== null) {
    const name = nm[1];
    if (pageIndexByObjId[nm[2]]) {
      destMap[name] = pageIndexByObjId[nm[2]];
    }
  }
  return { totalPages: orderedPageIds.length, destMap };
}

// Pass 1: Render with placeholder markers to compute exact page numbers
const pass1Html = htmlContent.replace(/\[\[PAGE:[^\]]+\]\]/g, 'p. --');
fs.writeFileSync(htmlOutputPath, pass1Html, 'utf8');
console.log(`Pass 1: Calculating exact pagination using ${path.basename(browserExe)}...`);
execSync(`"${browserExe}" --headless=new --no-sandbox --disable-gpu --user-data-dir="${chromeProfileDir1}" --no-pdf-header-footer --print-to-pdf="${tmpPdfPath}" "${fileUrl}"`, {
  stdio: 'ignore'
});

const { totalPages, destMap } = extractPageMapFromPdf(tmpPdfPath);
console.log(`✓ Pass 1 complete: ${totalPages} pages, mapped ${Object.keys(destMap).length} TOC destinations.`);
if (fs.existsSync(tmpPdfPath)) fs.unlinkSync(tmpPdfPath);

// Pass 2: Inject exact page numbers into TOC and render Final PDF
const finalHtml = htmlContent.replace(/\[\[PAGE:([^\]]+)\]\]/g, (_, key) => {
  return destMap[key] ? `p. ${String(destMap[key]).padStart(2, '0')}` : '—';
});
fs.writeFileSync(htmlOutputPath, finalHtml, 'utf8');
console.log(`Pass 2: Rendering final KDP print-ready PDF with live TOC page numbers...`);
execSync(`"${browserExe}" --headless=new --no-sandbox --disable-gpu --user-data-dir="${chromeProfileDir2}" --no-pdf-header-footer --print-to-pdf="${pdfOutputPath}" "${fileUrl}"`, {
  stdio: 'ignore'
});

for (const dir of [chromeProfileDir1, chromeProfileDir2]) {
  try {
    if (fs.existsSync(dir)) {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  } catch (e) {}
}

const stats = fs.statSync(pdfOutputPath);
const sizeMB = (stats.size / (1024 * 1024)).toFixed(2);
console.log(`✓ Generated KDP Interior PDF: ${pdfOutputPath} (${sizeMB} MB, ${totalPages} pages)`);

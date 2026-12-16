(() => {
  const ENDPOINT = '/.netlify/functions/architect-assistant';

  const dialog = document.querySelector('#ai-consultant-dialog');
  const fabBtn = document.querySelector('#ai-consultant-fab');
  const navBtn = document.querySelector('#ai-nav-open');
  const messagesBox = document.querySelector('#ai-messages');
  const form = document.querySelector('#ai-chat-form');
  const input = document.querySelector('#ai-chat-input');
  const sendBtn = document.querySelector('#ai-chat-send');
  const resetBtn = document.querySelector('#ai-chat-reset');
  const statusEl = document.querySelector('#ai-chat-status');
  const promptChips = document.querySelectorAll('.ai-prompt-chip');

  // Brief AI pre-study elements
  const briefForm = document.querySelector('#brief-form');
  const briefAiBtn = document.querySelector('#brief-ai-btn');
  const briefAiOutput = document.querySelector('#brief-ai-output');

  let previousInteractionId = null;
  let isBusy = false;

  const esc = (s) =>
    String(s || '').replace(/[&<>"']/g, (c) => ({
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;'
    }[c]));

  function normalizeMath(s) {
    return String(s || '')
      .replace(/\$([^$]+)\$/g, (_, inner) =>
        inner
          .replace(/\^?\\circ\s*\\text\{([CF])\}/g, '°$1')
          .replace(/\\circ/g, '°')
          .replace(/\\text\{([^}]*)\}/g, '$1')
          .replace(/_2/g, '₂')
          .replace(/\s+/g, ' ')
          .trim()
      );
  }

  function formatInline(escapedLine) {
    return escapedLine
      .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
      .replace(
        /\[([^\]]+)\]\((https?:\/\/[^\s)]+|mailto:[^\s)]+)\)/g,
        '<a href="$2" target="_blank" rel="noopener noreferrer">$1</a>'
      );
  }

  function formatSafeReply(text) {
    const escaped = esc(normalizeMath(text));
    const lines = escaped.split(/\r?\n/);
    const html = [];
    let inList = false;

    const closeList = () => {
      if (inList) {
        html.push('</ul>');
        inList = false;
      }
    };

    for (const rawLine of lines) {
      const line = rawLine.trim();
      const headingMatch = line.match(/^#{1,4}\s+(.*)$/);
      const bulletMatch = line.match(/^([-*]|\d+\.)\s+(.*)$/);

      if (/^-{3,}$/.test(line)) {
        closeList();
        html.push('<hr>');
      } else if (headingMatch) {
        closeList();
        html.push(`<h4>${formatInline(headingMatch[1])}</h4>`);
      } else if (bulletMatch) {
        if (!inList) {
          html.push('<ul>');
          inList = true;
        }
        html.push(`<li>${formatInline(bulletMatch[2])}</li>`);
      } else {
        closeList();
        if (line) {
          html.push(`<p>${formatInline(line)}</p>`);
        }
      }
    }
    closeList();
    return html.join('');
  }

  function appendMessage(role, text) {
    if (!messagesBox) return;
    const msg = document.createElement('div');
    msg.className = `ai-msg ai-msg-${role}`;
    msg.setAttribute('dir', 'auto');

    const label = document.createElement('span');
    label.className = 'ai-msg-role';
    label.textContent = role === 'user' ? 'YOU' : 'ATELIER DAOUDI AI';

    const body = document.createElement('div');
    body.className = 'ai-msg-content';
    body.innerHTML = role === 'user' ? `<p>${esc(text)}</p>` : formatSafeReply(text);

    msg.appendChild(label);
    msg.appendChild(body);
    messagesBox.appendChild(msg);
    messagesBox.scrollTop = messagesBox.scrollHeight;
  }

  function setBusy(busy, label = '') {
    isBusy = busy;
    if (sendBtn) sendBtn.disabled = busy;
    if (input) input.disabled = busy;
    if (statusEl) statusEl.textContent = label;
  }

  async function callAssistant(payload) {
    const res = await fetch(ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });

    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      if (res.status === 504 && !data.error) {
        throw new Error('Server timeout (504). Please try again with a concise question.');
      }
      throw new Error(data.error || `Server error (${res.status}).`);
    }
    return data;
  }

  async function sendQuestion(questionText) {
    const text = String(questionText || '').trim();
    if (!text || isBusy) return;

    appendMessage('user', text);
    if (input) input.value = '';
    setBusy(true, 'Consulting research dossiers & studio archive…');

    try {
      const data = await callAssistant({
        mode: 'chat',
        message: text,
        previousInteractionId
      });
      if (data.interactionId) {
        previousInteractionId = data.interactionId;
      }
      appendMessage('assistant', data.reply);
      setBusy(false, data.dossierCount ? `Grounded in ${data.dossierCount} research dossiers & 10 studio projects` : '');
    } catch (err) {
      appendMessage('assistant', err.message);
      setBusy(false, '');
    }
  }

  function openConsultant() {
    if (!dialog) return;
    dialog.showModal();
    if (input) setTimeout(() => input.focus(), 50);
  }

  if (fabBtn) fabBtn.addEventListener('click', openConsultant);
  if (navBtn) {
    navBtn.addEventListener('click', (e) => {
      e.preventDefault();
      openConsultant();
    });
  }

  if (form) {
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      sendQuestion(input ? input.value : '');
    });
  }

  promptChips.forEach((chip) => {
    chip.addEventListener('click', () => {
      const q = chip.getAttribute('data-question') || chip.textContent;
      sendQuestion(q);
    });
  });

  if (resetBtn) {
    resetBtn.addEventListener('click', () => {
      previousInteractionId = null;
      if (messagesBox) {
        messagesBox.innerHTML = '';
        appendMessage(
          'assistant',
          'Welcome to Atelier Daoudi AI Architectural Consultant. Ask in Arabic, English, or French about our 21 building-physics dossiers or 10 portfolio projects.'
        );
      }
      if (statusEl) statusEl.textContent = '';
    });
  }

  // Optional AI Bioclimatic Pre-Study inside the #brief modal
  if (briefAiBtn && briefForm && briefAiOutput) {
    briefAiBtn.addEventListener('click', async () => {
      const f = new FormData(briefForm);
      const type = String(f.get('type') || 'Residential').trim();
      const location = String(f.get('location') || '').trim();
      const details = String(f.get('details') || '').trim();

      if (!location || !details) {
        briefAiOutput.hidden = false;
        briefAiOutput.innerHTML =
          '<p class="brief-ai-note">Please enter the project <strong>Location</strong> and <strong>Details</strong> first to generate a bioclimatic pre-study.</p>';
        return;
      }

      briefAiBtn.disabled = true;
      briefAiOutput.hidden = false;
      briefAiOutput.innerHTML = '<p class="brief-ai-note">Analyzing climate, typology &amp; Atelier Daoudi dossiers…</p>';

      const prompt = `Project Type: ${type}\nLocation: ${location}\nProject Details: ${details}`;
      try {
        const data = await callAssistant({ mode: 'brief', message: prompt });
        briefAiOutput.innerHTML = `
          <div class="brief-ai-header">AI BIOCLIMATIC PRE-STUDY · ATELIER DAOUDI</div>
          <div class="brief-ai-body" dir="auto">${formatSafeReply(data.reply)}</div>
        `;
      } catch (err) {
        briefAiOutput.innerHTML = `<p class="brief-ai-note">Could not generate pre-study right now (${esc(err.message)}). You can still download your brief below.</p>`;
      } finally {
        briefAiBtn.disabled = false;
      }
    });
  }
})();

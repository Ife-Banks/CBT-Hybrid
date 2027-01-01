(() => {
  'use strict';
  const screen = document.getElementById('screen');
  const connection = document.getElementById('connection');
  const saveStatus = document.getElementById('save-status');
  const activeSessionKey = 'cbt-exam-active-session';
  const state = { token: null, ticket: null, sessionId: null, examTitle: 'EXAM', subjectName: '', assetsBase: '/api/v1/exam/assets/', assetUrls: [], questions: [], answers: {}, index: 0, seq: 0, endsAt: null, timer: null, autosave: null, ping: null, sending: false, submitting: false, textScale: 1 };
  const queueKey = () => `cbt-exam-queue:${state.sessionId || 'login'}`;
  const escapeHtml = (value) => String(value ?? '').replace(/[&<>"']/g, (c) => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  function setConnection(online) { connection.textContent = online ? 'Connected' : 'Offline · answers kept here'; connection.className = `connection ${online ? 'online' : 'offline'}`; }
  async function api(path, options = {}) {
    const headers = { ...(options.body ? { 'Content-Type': 'application/json' } : {}), ...(state.token ? { Authorization: `Bearer ${state.token}` } : {}), ...(options.headers || {}) };
    const response = await fetch(`/api/v1/exam${path}`, { ...options, headers });
    const data = response.status === 204 ? null : await response.json().catch(() => ({}));
    if (!response.ok) { const error = new Error(data.detail || data.message || data.code || `Request failed (${response.status})`); error.status = response.status; throw error; }
    setConnection(true); return data;
  }
  function showError(message) { const target = screen.querySelector('[data-error]'); if (target) { target.textContent = message; target.hidden = false; } else screen.insertAdjacentHTML('afterbegin', `<p class="notice error" role="alert">${escapeHtml(message)}</p>`); }
  async function loadStatus() {
    try { const data = await api('/status'); document.getElementById('school-name').textContent = data.school_name || 'School CBT'; }
    catch { setConnection(false); document.getElementById('school-name').textContent = 'School CBT'; }
  }
  async function loadTenantBranding() {
    try {
      const response = await fetch('/api/v1/tenant');
      if (!response.ok) return;
      const { tenant } = await response.json();
      if (!tenant) return;
      const branding = tenant.branding || {};
      const name = branding.school_name || tenant.name;
      if (name) document.getElementById('school-name').textContent = name;
      const logo = document.getElementById('school-logo');
      if (branding.logo_url) {
        try {
          const url = new URL(branding.logo_url, window.location.origin);
          if (url.protocol === 'https:' || url.origin === window.location.origin) {
            logo.src = url.href; logo.hidden = false;
          }
        } catch { /* Ignore invalid logo URLs returned by a stale server. */ }
      }
      if (/^#[0-9a-f]{6}$/i.test(branding.primary_color || '')) {
        document.documentElement.style.setProperty('--school-primary', branding.primary_color);
        const channels = branding.primary_color.slice(1).match(/../g).map((part) => parseInt(part, 16) / 255).map((value) => value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4);
        const luminance = 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2];
        document.documentElement.style.setProperty('--school-primary-hover', luminance > 0.45 ? '#172554' : '#0f172a');
      }
      if (/^#[0-9a-f]{6}$/i.test(branding.secondary_color || '')) document.documentElement.style.setProperty('--school-secondary', branding.secondary_color);
    } catch { /* Branding is optional; default styling keeps the exam usable. */ }
  }
  function renderLogin(message = '') {
    stopSessionLoops();
    screen.className = 'panel narrow';
    screen.innerHTML = `<h2>Sign in to your exam</h2><p class="muted">Enter the student code and exam key provided by your invigilator. Check your details before continuing.</p><form id="login-form" class="form" autocomplete="off"><label class="field">Student code<input id="student-code" name="student_code" required maxlength="24" autocapitalize="characters" spellcheck="false" autocomplete="off" /></label><label class="field">Exam key<input id="exam-key" name="exam_key" required inputmode="numeric" maxlength="12" autocomplete="off" /></label><div id="login-error" class="notice error" role="alert" ${message ? '' : 'hidden'}>${escapeHtml(message)}</div><button class="button" type="submit">Continue</button></form>`;
    const code = document.getElementById('student-code'); code.addEventListener('input', () => { code.value = code.value.toUpperCase().replace(/[\s-]/g, ''); });
    document.getElementById('login-form').addEventListener('submit', login);
  }
  async function login(event) {
    event.preventDefault(); const button = screen.querySelector('button[type=submit]'); button.disabled = true;
    try {
      const seat = new URLSearchParams(window.location.search).get('seat');
      const data = await api('/login', { method: 'POST', body: JSON.stringify({ student_code: document.getElementById('student-code').value.trim(), exam_key: document.getElementById('exam-key').value.trim(), ...(seat ? { seat } : {}) }) });
      state.token = data.ticket || data.session_token; state.sessionId = data.session_id || null;
      state.examTitle = data.exam?.title || 'EXAM'; state.subjectName = data.exam?.subject || '';
      if (data.state === 'in_progress') { await restoreSession(data); return; }
      state.ticket = data.ticket; renderInstructions(data);
    } catch (error) { showError(error.message); } finally { if (button.isConnected) button.disabled = false; }
  }
  function renderInstructions(data) {
    screen.className = 'panel narrow';
    screen.innerHTML = `<p class="eyebrow">READY TO BEGIN</p><h2>${escapeHtml(data.exam?.title || 'Your exam')}</h2><p class="muted">${escapeHtml(data.student?.full_name || '')}${data.student?.class_name ? ` · ${escapeHtml(data.student.class_name)}` : ''}</p><p class="notice">When you begin, the exam timer starts. Your answers save automatically. Stay on this page and tell the invigilator if the computer or network has a problem.</p><div id="login-error" class="notice error" role="alert" hidden></div><div class="row" style="margin-top:24px"><button id="begin" class="button" type="button">Begin exam</button><button id="back" class="button secondary" type="button">Back</button></div>`;
    document.getElementById('begin').addEventListener('click', startExam); document.getElementById('back').addEventListener('click', () => { state.token = null; state.ticket = null; renderLogin(); });
  }
  async function startExam() {
    const button = document.getElementById('begin'); button.disabled = true;
    try { const data = await api('/start', { method: 'POST' }); state.token = data.session_token; state.sessionId = data.session_id; installSession(data); }
    catch (error) { showError(error.message); button.disabled = false; }
  }
  async function restoreSession(loginData) {
    state.token = loginData.session_token; state.sessionId = loginData.session_id;
    state.examTitle = loginData.exam?.title || 'EXAM'; state.subjectName = loginData.exam?.subject || '';
    try { const data = await api('/session'); installSession(data); }
    catch (error) { if (error.status === 410) { clearSavedSession(); renderLogin('This session has ended. Ask the invigilator for help.'); } else { setConnection(false); renderLogin(`Could not reconnect to your exam: ${error.message}`); } }
  }
  function installSession(data) {
    state.questions = data.questions || []; state.assetsBase = data.assets_base || state.assetsBase; state.endsAt = data.ends_at; state.seq = Number(data.seq || 0); state.answers = {};
    for (const row of data.answers || []) state.answers[row.question_id] = { answer: row.answer, flagged: Boolean(row.flagged) };
    try { sessionStorage.setItem(activeSessionKey, JSON.stringify({ token: state.token, sessionId: state.sessionId, examTitle: state.examTitle, subjectName: state.subjectName })); } catch { /* reload recovery is best effort when browser storage is disabled */ }
    try { const saved = JSON.parse(localStorage.getItem(queueKey()) || '{}'); state.answers = { ...state.answers, ...(saved.answers || {}) }; state.seq = Math.max(state.seq, saved.seq || 0); } catch { /* damaged local cache is disposable; server copy remains */ }
    if (!state.questions.length) { screen.innerHTML = '<h2>Exam unavailable</h2><p class="notice error">The server did not return any questions. Please contact the invigilator.</p>'; return; }
    state.index = 0; renderQuestion(); startSessionLoops();
  }
  function answerValue(question) { return state.answers[question.question_id]?.answer ?? null; }
  function answerHtml(question) {
    const answer = answerValue(question); const type = question.type;
    if (type === 'fill_blank' || type === 'essay') return `<label class="field">${type === 'essay' ? 'Your response' : 'Your answer'}<textarea id="text-answer" maxlength="${type === 'essay' ? '10000' : '1000'}" rows="${type === 'essay' ? '10' : '3'}">${escapeHtml(answer?.text || '')}</textarea></label>`;
    const options = question.options || [];
    const multi = type === 'multi_choice'; const selected = multi ? new Set(answer?.option_ids || []) : new Set(answer?.option_id ? [answer.option_id] : []);
    if (type === 'ordering') {
      const order = answer?.order || options.map((option) => option.id);
      return `<ol class="order-list">${order.map((id, index) => { const option = options.find((item) => item.id === id); return `<li data-order-id="${escapeHtml(id)}"><span>${option?.body || option?.label || escapeHtml(id)}</span><button type="button" data-move="${index}" data-direction="-1" aria-label="Move item ${index + 1} up" ${index === 0 ? 'disabled' : ''}>↑</button><button type="button" data-move="${index}" data-direction="1" aria-label="Move item ${index + 1} down" ${index === order.length - 1 ? 'disabled' : ''}>↓</button></li>`; }).join('')}</ol>`;
    }
    return `<div class="answers" role="group" aria-label="Answer choices">${options.map((option) => `<label class="answer-option"><input type="${multi ? 'checkbox' : 'radio'}" name="answer" value="${escapeHtml(option.id)}" ${selected.has(option.id) ? 'checked' : ''}><span><strong>${escapeHtml(option.label || '')}</strong> ${option.body || ''}</span></label>`).join('')}</div>`;
  }
  function collectAnswer(question) {
    if (question.type === 'fill_blank' || question.type === 'essay') return { text: document.getElementById('text-answer').value };
    if (question.type === 'ordering') return { order: [...screen.querySelectorAll('[data-order-id]')].map((item) => item.dataset.orderId) };
    const selected = [...screen.querySelectorAll('input[name="answer"]:checked')].map((input) => input.value);
    return question.type === 'multi_choice' ? { option_ids: selected } : selected.length ? { option_id: selected[0] } : null;
  }
  function setCurrentAnswer() {
    const question = state.questions[state.index]; if (!question) return;
    state.answers[question.question_id] = { answer: collectAnswer(question), flagged: Boolean(state.answers[question.question_id]?.flagged) };
    saveLocalQueue();
  }
  function saveLocalQueue() { try { localStorage.setItem(queueKey(), JSON.stringify({ answers: state.answers, seq: state.seq })); } catch { saveStatus.textContent = 'Local storage is full; keep this page open and tell the invigilator.'; } }
  function renderQuestion() {
    state.assetUrls.forEach((url) => URL.revokeObjectURL(url)); state.assetUrls = [];
    const question = state.questions[state.index]; if (!question) return renderReview();
    const answered = Object.values(state.answers).filter((row) => row.answer !== null && row.answer !== undefined && (row.answer.text || row.answer.option_id || row.answer.option_ids?.length)).length;
    const progress = Math.round(((state.index + 1) / state.questions.length) * 100); const flagged = Boolean(state.answers[question.question_id]?.flagged);
    screen.className = 'panel'; screen.style.fontSize = `${state.textScale}em`;
    screen.innerHTML = `<div class="exam-head"><div><p class="eyebrow">${escapeHtml(state.examTitle || 'EXAM')}</p><h2>${escapeHtml(state.subjectName || '')}</h2><p class="question-count">Question ${state.index + 1} of ${state.questions.length} · ${escapeHtml(question.marks ?? 1)} mark(s) · ${answered} answered</p></div><div id="timer" class="timer" aria-live="off">--:--</div></div><div class="progress" aria-label="Exam progress"><span style="width:${progress}%"></span></div><div class="question-layout"><nav id="navigator" class="navigator" aria-label="Question navigator"></nav><article><div class="question-stem">${question.stem || ''}</div><div id="question-assets" class="question-assets"></div>${answerHtml(question)}<label class="checkline"><input id="flag-question" type="checkbox" ${flagged ? 'checked' : ''}> Flag this question to review</label></article></div><div class="controls"><div class="group"><button id="previous" class="button secondary" type="button" ${state.index === 0 ? 'disabled' : ''}>Previous</button><button id="next" class="button" type="button">${state.index === state.questions.length - 1 ? 'Review answers' : 'Next'}</button></div><button id="review" class="button secondary" type="button">Review and submit</button></div>`;
    void loadQuestionAssets(question);
    drawNavigator();
    screen.querySelectorAll('input[name="answer"],#text-answer').forEach((input) => input.addEventListener('change', setCurrentAnswer));
    document.getElementById('text-answer')?.addEventListener('input', setCurrentAnswer);
    screen.querySelectorAll('[data-move]').forEach((button) => button.addEventListener('click', () => {
      const current = state.answers[question.question_id]?.answer?.order || (question.options || []).map((option) => option.id);
      const from = Number(button.dataset.move); const to = from + Number(button.dataset.direction);
      if (to < 0 || to >= current.length) return;
      [current[from], current[to]] = [current[to], current[from]];
      state.answers[question.question_id] = { ...(state.answers[question.question_id] || {}), answer: { order: current } };
      saveLocalQueue(); renderQuestion();
    }));
    document.getElementById('flag-question').addEventListener('change', (event) => { setCurrentAnswer(); state.answers[question.question_id].flagged = event.target.checked; saveLocalQueue(); drawNavigator(); });
    document.getElementById('previous').addEventListener('click', () => { setCurrentAnswer(); state.index--; renderQuestion(); });
    document.getElementById('next').addEventListener('click', () => { setCurrentAnswer(); if (state.index === state.questions.length - 1) renderReview(); else { state.index++; renderQuestion(); } });
    document.getElementById('review').addEventListener('click', () => { setCurrentAnswer(); renderReview(); });
    updateTimer();
  }
  async function loadQuestionAssets(question) {
    const host = document.getElementById('question-assets'); if (!host) return;
    for (const assetId of question.asset_ids || []) {
      try {
        const response = await fetch(`${state.assetsBase}${encodeURIComponent(assetId)}`, { headers: { Authorization: `Bearer ${state.token}` } });
        if (!response.ok) continue;
        const blob = await response.blob(); const url = URL.createObjectURL(blob); state.assetUrls.push(url);
        if (state.questions[state.index]?.question_id !== question.question_id || !document.getElementById('question-assets')) { URL.revokeObjectURL(url); continue; }
        if (blob.type.startsWith('image/')) { const image = document.createElement('img'); image.src = url; image.alt = `Question ${state.index + 1} image`; image.className = 'question-image'; host.append(image); }
        else if (blob.type.startsWith('audio/')) { const audio = document.createElement('audio'); audio.controls = true; audio.src = url; audio.setAttribute('aria-label', `Question ${state.index + 1} audio`); host.append(audio); }
      } catch { /* asset can be retried when the student revisits the question */ }
    }
  }
  function drawNavigator() {
    const nav = document.getElementById('navigator'); nav.innerHTML = state.questions.map((question, index) => {
      const row = state.answers[question.question_id]; const answered = row?.answer && (row.answer.text || row.answer.option_id || row.answer.option_ids?.length || row.answer.order?.length || row.answer.pairs?.length);
      return `<button type="button" class="nav-q ${answered ? 'answered' : ''} ${row?.flagged ? 'flagged' : ''} ${index === state.index ? 'current' : ''}" aria-label="Question ${index + 1}${answered ? ', answered' : ', unanswered'}${row?.flagged ? ', flagged' : ''}" ${index === state.index ? 'aria-current="step"' : ''}>${index + 1}</button>`;
    }).join('');
    nav.querySelectorAll('button').forEach((button, index) => button.addEventListener('click', () => { setCurrentAnswer(); state.index = index; renderQuestion(); }));
  }
  function renderReview() {
    setCurrentAnswer(); const unanswered = state.questions.filter((q) => { const a = state.answers[q.question_id]?.answer; return !a || !(a.text || a.option_id || a.option_ids?.length || a.order?.length || a.pairs?.length); }).length;
    screen.className = 'panel narrow'; screen.style.fontSize = `${state.textScale}em`;
    screen.innerHTML = `<p class="eyebrow">FINAL CHECK</p><h2>Review your answers</h2><p class="muted">${unanswered ? `${unanswered} question(s) are unanswered. You can still go back and complete them.` : 'You have answered every question.'} Submitting ends your exam.</p><div class="review-list">${state.questions.map((q, i) => { const a = state.answers[q.question_id]?.answer; const text = a?.text || a?.option_id || (a?.option_ids || []).join(', ') || (a?.order || []).join(' → ') || (a?.pairs || []).map((pair) => `${pair.left} → ${pair.right}`).join(', ') || 'Not answered'; return `<div class="review-item"><span>Question ${i + 1}: ${escapeHtml(text)}</span><button type="button" data-index="${i}">Change</button></div>`; }).join('')}</div><div id="submit-error" class="notice error" role="alert" hidden></div><div class="row"><button id="back-to-exam" class="button secondary" type="button">Return to exam</button><button id="submit-exam" class="button danger" type="button">Submit exam</button></div>`;
    screen.querySelectorAll('[data-index]').forEach((button) => button.addEventListener('click', () => { state.index = Number(button.dataset.index); renderQuestion(); }));
    document.getElementById('back-to-exam').addEventListener('click', () => renderQuestion());
    document.getElementById('submit-exam').addEventListener('click', () => { void submitExam(); });
  }
  function changesForSubmit() { return state.questions.map((q) => ({ question_id: q.question_id, answer: state.answers[q.question_id]?.answer ?? null, flagged: Boolean(state.answers[q.question_id]?.flagged) })); }
  async function submitExam(timeExpired = false) {
    if (state.submitting) return;
    const unanswered = state.questions.filter((q) => { const a = state.answers[q.question_id]?.answer; return !a || !(a.text || a.option_id || a.option_ids?.length || a.order?.length || a.pairs?.length); }).length;
    if (!timeExpired && !window.confirm(`Submit your exam now?${unanswered ? ` ${unanswered} question(s) are unanswered.` : ''} You cannot change your answers after submitting.`)) return;
    state.submitting = true;
    const button = document.getElementById('submit-exam'); if (button) button.disabled = true;
    try { state.seq += 1; const result = await api('/session/submit', { method: 'POST', body: JSON.stringify({ seq: state.seq, changes: changesForSubmit() }) }); clearSavedSession(); stopSessionLoops(); renderSubmitted(result); }
    catch (error) { state.submitting = false; const box = document.getElementById('submit-error'); if (box) { box.hidden = false; box.textContent = navigator.onLine ? error.message : 'The server is offline. Your answers remain saved on this computer. Reconnect before submitting.'; } else { showError(navigator.onLine ? error.message : 'The server is offline. Your answers remain saved on this computer. Reconnect before submitting.'); } if (button) button.disabled = false; }
  }
  function renderSubmitted(result) {
    const score = result?.score;
    const scoreHtml = score && typeof score === 'object' && Number.isFinite(score.score) && Number.isFinite(score.max_score)
      ? `<p class="submitted-score">${escapeHtml(score.score)} / ${escapeHtml(score.max_score)}</p>`
      : '';
    screen.className = 'panel narrow'; screen.innerHTML = `<p class="eyebrow">EXAM COMPLETE</p><h2>Your answers have been submitted</h2><p class="muted">You may now tell the invigilator that you are finished.</p>${scoreHtml}`;
    saveStatus.textContent = 'Submission confirmed by the school server.';
  }
  function startSessionLoops() {
    stopSessionLoops(); state.timer = setInterval(updateTimer, 1000); state.autosave = setInterval(() => { void flushAnswers(); }, 2500); state.ping = setInterval(() => { void ping(); }, 20000); window.addEventListener('online', flushAnswers);
  }
  function stopSessionLoops() { clearInterval(state.timer); clearInterval(state.autosave); clearInterval(state.ping); window.removeEventListener('online', flushAnswers); }
  function updateTimer() {
    const element = document.getElementById('timer'); if (!element || !state.endsAt) return;
    const seconds = Math.max(0, Math.floor((Date.parse(state.endsAt) - Date.now()) / 1000)); const minutes = Math.floor(seconds / 60);
    element.textContent = `${String(minutes).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`; element.classList.toggle('warn', seconds <= 300);
    if (seconds === 0) { setCurrentAnswer(); void submitExam(true); }
  }
  async function flushAnswers() {
    if (state.sending || !state.sessionId || !navigator.onLine) return;
    const entries = Object.entries(state.answers); if (!entries.length) return;
    state.sending = true; state.seq += 1; saveLocalQueue();
    const changes = entries.map(([question_id, row]) => ({ question_id, answer: row.answer, flagged: Boolean(row.flagged) }));
    try { const ack = await api('/session/answers', { method: 'PUT', body: JSON.stringify({ seq: state.seq, changes }) });
      if (ack.ack_seq >= state.seq) {
        const savedAt = new Intl.DateTimeFormat('en-NG', { timeZone: 'Africa/Lagos', hour: '2-digit', minute: '2-digit' }).format(new Date(ack.saved_at));
        saveStatus.textContent = `Saved to server at ${savedAt}.`;
        const pending = JSON.parse(localStorage.getItem(queueKey()) || '{}');
        // Keep edits made while this request was in flight for the next batch.
        if (JSON.stringify(pending.answers || {}) === JSON.stringify(Object.fromEntries(entries))) localStorage.removeItem(queueKey());
      }
    } catch (error) { setConnection(false); saveStatus.textContent = `Kept on this computer. Waiting to reconnect${error.status === 410 ? '; session ended' : ''}.`; }
    finally { state.sending = false; }
  }
  async function ping() { if (!state.token || !navigator.onLine) return; try { const data = await api('/ping', { method: 'POST' }); if (data.ends_at) state.endsAt = data.ends_at; } catch { setConnection(false); } }
  function clearActiveSession() { try { sessionStorage.removeItem(activeSessionKey); } catch { /* no-op */ } state.token = null; state.sessionId = null; }
  function clearSavedSession() { try { localStorage.removeItem(queueKey()); } catch { /* no-op */ } clearActiveSession(); }
  document.getElementById('text-size').addEventListener('click', () => { state.textScale = state.textScale >= 1.25 ? 1 : state.textScale + 0.1; if (state.questions.length && document.getElementById('navigator')) renderQuestion(); });
  const contrastToggle = document.getElementById('contrast-toggle');
  try { document.documentElement.classList.toggle('high-contrast', localStorage.getItem('cbt-exam-high-contrast') === 'true'); } catch { /* preference is optional */ }
  contrastToggle.setAttribute('aria-pressed', String(document.documentElement.classList.contains('high-contrast')));
  contrastToggle.addEventListener('click', () => {
    const enabled = document.documentElement.classList.toggle('high-contrast');
    contrastToggle.setAttribute('aria-pressed', String(enabled));
    try { localStorage.setItem('cbt-exam-high-contrast', String(enabled)); } catch { /* preference is optional */ }
  });
  window.addEventListener('offline', () => setConnection(false)); window.addEventListener('online', () => { setConnection(true); void flushAnswers(); });
  async function boot() {
    await loadTenantBranding();
    await loadStatus();
    let saved;
    try { saved = JSON.parse(sessionStorage.getItem(activeSessionKey) || 'null'); } catch { saved = null; }
    if (!saved?.token || !saved?.sessionId) { renderLogin(); return; }
    state.token = saved.token; state.sessionId = saved.sessionId;
    state.examTitle = saved.examTitle || 'EXAM'; state.subjectName = saved.subjectName || '';
    try { const data = await api('/session'); installSession(data); }
    catch (error) {
      if (error.status) {
        if (error.status === 410) clearSavedSession(); else clearActiveSession();
        renderLogin(error.status === 410 ? 'This exam session has ended. Ask the invigilator for help.' : 'Your previous session could not be restored. Sign in again or ask the invigilator for help.');
      } else {
        setConnection(false);
        screen.className = 'panel narrow';
        screen.innerHTML = '<h2>Reconnect to your exam</h2><p class="notice error" role="alert">The school server cannot be reached. Your answers remain saved on this computer. Reconnect and retry before continuing.</p><button id="retry-session" class="button" type="button">Retry connection</button>';
        document.getElementById('retry-session').addEventListener('click', () => { void boot(); });
      }
    }
  }
  void boot();
})();

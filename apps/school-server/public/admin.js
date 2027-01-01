(() => {
  'use strict';
  const tokenKey = 'school-console-token';
  const $ = (id) => document.getElementById(id);
  let token = sessionStorage.getItem(tokenKey);
  let poller = null;
  let selectedSitting = null;
  const safe = (value) => String(value ?? '—');
  async function call(path, options = {}) {
    const response = await fetch(path, { ...options, headers: { ...(options.body ? { 'Content-Type': 'application/json' } : {}), ...(token ? { Authorization: `Bearer ${token}` } : {}), ...(options.headers || {}) } });
    const data = response.status === 204 ? null : await response.json().catch(() => ({}));
    if (!response.ok) { const error = new Error(data.detail || data.message || data.code || `Request failed (${response.status})`); error.status = response.status; throw error; }
    return data;
  }
  function message(text, type = '') { const node = $('message'); node.hidden = !text; node.textContent = text; node.className = `message ${type}`; }
  function showDashboard() { $('signin').hidden = true; $('dashboard').hidden = false; void refreshAll(); clearInterval(poller); poller = setInterval(() => void refreshAll(), 3000); }
  function signOut() { clearInterval(poller); token = null; sessionStorage.removeItem(tokenKey); $('dashboard').hidden = true; $('signin').hidden = false; }
  async function signIn(event) {
    event.preventDefault(); const button = event.submitter; button.disabled = true; $('login-error').hidden = true;
    try { const data = await call('/api/v1/console/login', { method: 'POST', body: JSON.stringify({ pin: $('pin').value, label: $('label').value.trim() || 'Invigilator' }) }); token = data.token; sessionStorage.setItem(tokenKey, token); showDashboard(); }
    catch (error) { $('login-error').textContent = error.message; $('login-error').hidden = false; }
    finally { button.disabled = false; }
  }
  async function refreshOverview() {
    const [overview, sync] = await Promise.all([call('/api/v1/console/overview'), call('/api/v1/sync/status')]);
    $('school').textContent = overview.school_name || 'School server'; $('open').textContent = safe(overview.open_sittings); $('progress').textContent = safe(overview.in_progress_sessions); $('submitted').textContent = safe(overview.submitted_sessions); $('pending').textContent = safe(sync.pending_events); $('last-sync').textContent = sync.last_sync ? new Date(sync.last_sync).toLocaleString() : 'Never';
    $('live').textContent = 'Connected · live'; $('live').className = 'pill online'; $('last-refresh').textContent = `Updated ${new Date().toLocaleTimeString()} · refreshes every 3 seconds`;
  }
  async function refreshAudit() {
    const page = await call('/api/v1/console/audit?limit=30'); const rows = page.data || []; const body = $('audit'); body.replaceChildren();
    if (!rows.length) { body.innerHTML = '<tr><td colspan="4">No activity recorded yet.</td></tr>'; return; }
    for (const item of rows) { const tr = document.createElement('tr'); for (const value of [new Date(item.at).toLocaleString(), item.action, item.actor, JSON.stringify(item.detail || {})]) { const td = document.createElement('td'); td.textContent = value; tr.append(td); } body.append(tr); }
  }
  async function refreshSittings() {
    const rows = await call('/api/v1/console/sittings?limit=100'); const body = $('sittings'); body.replaceChildren();
    if (!rows.length) { body.innerHTML = '<tr><td colspan="5">No sittings have synced to this server yet.</td></tr>'; return; }
    for (const item of rows) {
      const tr = document.createElement('tr');
      for (const value of [item.exam_title, item.class_name, `${new Date(item.window_start).toLocaleString()} – ${new Date(item.window_end).toLocaleString()}`, item.status]) { const td = document.createElement('td'); td.textContent = value; tr.append(td); }
      const action = document.createElement('td'); const button = document.createElement('button'); button.textContent = item.status === 'open' ? 'Close sitting' : item.status === 'scheduled' ? 'Open sitting' : 'Closed'; button.disabled = item.status === 'closed';
      button.addEventListener('click', () => void changeSitting(item)); action.append(button);
      const view = document.createElement('button'); view.textContent = 'Sessions'; view.style.marginLeft = '6px'; view.addEventListener('click', () => void showSessions(item)); action.append(view); tr.append(action); body.append(tr);
    }
  }
  async function showSessions(sitting) {
    selectedSitting = sitting; $('session-title').textContent = `${sitting.exam_title} · ${sitting.class_name}`; $('session-board').hidden = false;
    await refreshLiveSessions();
  }
  async function refreshLiveSessions() {
    if (!selectedSitting || $('session-board').hidden) return;
    const rows = await call(`/api/v1/console/sittings/${encodeURIComponent(selectedSitting.id)}/sessions?limit=200`); const body = $('sessions'); body.replaceChildren();
    if (!rows.length) { body.innerHTML = '<tr><td colspan="8">No sessions have started for this sitting.</td></tr>'; return; }
    for (const item of rows) {
      const tr = document.createElement('tr');
      for (const value of [item.student, item.seat || '—', item.status, `${item.answered}/${item.total}`, item.last_saved_at ? new Date(item.last_saved_at).toLocaleTimeString() : 'Not saved', item.online ? 'Online' : 'Offline', item.extra_seconds ? `${Math.ceil(item.extra_seconds / 60)} min` : '—']) { const td = document.createElement('td'); td.textContent = value; tr.append(td); }
      const action = document.createElement('td');
      if (item.status === 'in_progress') {
        const button = document.createElement('button'); button.textContent = 'Add time'; button.addEventListener('click', () => void addStudentTime(item)); action.append(button);
        const release = document.createElement('button'); release.textContent = 'Release seat'; release.style.marginLeft = '6px'; release.addEventListener('click', () => void releaseSeat(item)); action.append(release);
        const reset = document.createElement('button'); reset.textContent = 'Reset'; reset.style.marginLeft = '6px'; reset.addEventListener('click', () => void resetSession(item)); action.append(reset);
      }
      tr.append(action); body.append(tr);
    }
  }
  async function addStudentTime(session) {
    const rawMinutes = window.prompt(`Extra minutes for ${session.student}?`, '5'); if (!rawMinutes) return;
    const minutes = Number(rawMinutes); if (!Number.isInteger(minutes) || minutes < 1 || minutes > 180) { message('Enter a whole number of minutes from 1 to 180.', 'error'); return; }
    const reason = window.prompt('Reason for this adjustment (at least 5 characters):'); if (!reason || reason.trim().length < 5) return;
    try { await call(`/api/v1/console/sessions/${encodeURIComponent(session.session_id)}/extra-time`, { method: 'POST', body: JSON.stringify({ minutes, reason: reason.trim() }) }); message(`Added ${minutes} minute(s) for ${session.student}.`, 'success'); await refreshLiveSessions(); }
    catch (error) { message(error.message, 'error'); }
  }
  async function addRoomTime(event) {
    event.preventDefault(); if (!selectedSitting) return;
    const minutes = Number($('room-extra-minutes').value); const reason = $('room-extra-reason').value.trim();
    if (!Number.isInteger(minutes) || minutes < 1 || minutes > 180 || reason.length < 5) { message('Enter 1–180 whole minutes and a reason of at least 5 characters.', 'error'); return; }
    try { const result = await call(`/api/v1/console/sittings/${encodeURIComponent(selectedSitting.id)}/extra-time`, { method: 'POST', body: JSON.stringify({ minutes, reason }) }); message(`Added ${minutes} minute(s) for the room; ${result.sessions_updated} active session(s) updated.`, 'success'); await refreshLiveSessions(); }
    catch (error) { message(error.message, 'error'); }
  }
  async function releaseSeat(session) {
    if (!window.confirm(`Release the current seat for ${session.student}? Their current session stays active and they can sign in on another PC.`)) return;
    const reason = window.prompt('Reason for releasing this seat (at least 5 characters):'); if (!reason || reason.trim().length < 5) return;
    try { await call(`/api/v1/console/sessions/${encodeURIComponent(session.session_id)}/release-seat`, { method: 'POST', body: JSON.stringify({ reason: reason.trim() }) }); message(`Seat released for ${session.student}.`, 'success'); await refreshLiveSessions(); }
    catch (error) { message(error.message, 'error'); }
  }
  async function resetSession(session) {
    const keepChoice = window.prompt(`Keep saved answers for ${session.student}'s new attempt? Enter "keep" or "clear".`, 'keep');
    if (!keepChoice) return;
    const keepAnswers = keepChoice.trim().toLowerCase() === 'keep';
    if (!keepAnswers && keepChoice.trim().toLowerCase() !== 'clear') { message('Enter keep or clear.', 'error'); return; }
    const reason = window.prompt('Reason for resetting this session (at least 5 characters):'); if (!reason || reason.trim().length < 5) return;
    if (!window.confirm(`Reset ${session.student}'s current attempt? The current login will stop working.`)) return;
    try { await call(`/api/v1/console/sessions/${encodeURIComponent(session.session_id)}/reset`, { method: 'POST', body: JSON.stringify({ keep_answers: keepAnswers, reason: reason.trim() }) }); message(`Session reset for ${session.student}${keepAnswers ? '; saved answers will carry forward.' : '; saved answers cleared.'}`, 'success'); await refreshLiveSessions(); }
    catch (error) { message(error.message, 'error'); }
  }
  async function changeSitting(sitting) {
    try {
      if (sitting.status === 'open') {
        if (!window.confirm(`Close ${sitting.exam_title} for ${sitting.class_name}? This ends the sitting.`)) return;
        await call(`/api/v1/console/sittings/${encodeURIComponent(sitting.id)}/close`, { method: 'POST' }); message('Sitting closed. A post-sitting backup was requested.', 'success');
      } else {
        const detail = await call(`/api/v1/console/sittings/${encodeURIComponent(sitting.id)}`); const failed = (detail.readiness?.checks || []).filter((check) => !check.ok);
        let body = {};
        if (failed.length) {
          const promptText = `Readiness checks need attention:\n${failed.map((check) => `• ${check.message}${check.action ? ` Action: ${check.action}` : ''}`).join('\n')}\n\nEnter a reason to override and open this sitting, or cancel to stop.`;
          const reason = window.prompt(promptText); if (!reason || reason.trim().length < 5) return;
          body = { override_reason: reason.trim() };
        }
        await call(`/api/v1/console/sittings/${encodeURIComponent(sitting.id)}/open`, { method: 'POST', body: JSON.stringify(body) }); message('Sitting opened.', 'success');
      }
      await refreshAll();
    } catch (error) { message(error.message, 'error'); }
  }
  async function refreshBackups() {
    const data = await call('/api/v1/console/backups'); $('backup-state').textContent = data.last_backup ? `Latest backup ${new Date(data.last_backup.at).toLocaleString()} · ${data.last_backup.ok ? 'verified' : 'failed'} · retention ${data.retention}` : 'No backup has been recorded yet.';
    const body = $('backups'); body.replaceChildren();
    for (const item of (data.backups || []).slice(0, 10)) { const tr = document.createElement('tr'); for (const value of [item.name, new Date(item.at).toLocaleString(), item.bytes ? `${(item.bytes / 1048576).toFixed(1)} MB` : '—', item.sha256 || '—']) { const td = document.createElement('td'); td.textContent = value; tr.append(td); } body.append(tr); }
  }
  async function refreshMaintenance() {
    const [updates, restore] = await Promise.all([call('/api/v1/console/updates'), call('/api/v1/console/restore')]);
    const updateDescription = updates.staged
      ? `Version ${updates.staged.version} is staged (${updates.staged.bytes} bytes, SHA-256 verified).`
      : updates.offer ? `Version ${updates.offer.version} is offered and ready to download.` : 'No update is staged or currently offered.';
    const updateBlock = updates.blocked_reason ? ` Update blocked: ${updates.blocked_reason.replaceAll('_', ' ')}${updates.blocked_sitting_id ? ` (${updates.blocked_sitting_id})` : ''}.` : '';
    const updateError = updates.check_error ? ` Last check: ${updates.check_error}` : '';
    $('update-state').textContent = `${updateDescription}${updateBlock}${updateError}`;
    $('check-update').disabled = false;
    $('download-update').disabled = !updates.offer;
    $('apply-update').disabled = !updates.can_apply;
    $('restore-state').textContent = restore.can_restore ? `${restore.candidates.length} backup(s) available for restore.` : restore.blocked_reason ? `Restore unavailable: a sitting blocks it (${restore.blocked_reason.replaceAll('_', ' ')}).` : 'No restorable backups are available.';
    const select = $('restore-backup'); const previous = select.value; select.replaceChildren(new Option('Choose a backup…', ''));
    for (const item of restore.candidates || []) select.add(new Option(`${item.name} · ${item.location} · ${item.bytes ? `${(item.bytes / 1048576).toFixed(1)} MB` : 'size unknown'}`, item.path));
    if ([...select.options].some((option) => option.value === previous)) select.value = previous;
    $('restore-now').disabled = !restore.can_restore;
    if (restore.last_result?.status) $('restore-state').textContent += ` Last restore: ${restore.last_result.status}.`;
  }
  async function checkUpdate() { const button = $('check-update'); button.disabled = true; try { await call('/api/v1/console/updates/check', { method: 'POST' }); await refreshMaintenance(); message('Update check finished.', 'success'); } catch (error) { message(error.message, 'error'); } finally { button.disabled = false; } }
  async function downloadUpdate() { const button = $('download-update'); button.disabled = true; try { const status = await call('/api/v1/console/updates/download', { method: 'POST' }); await refreshMaintenance(); message(`Update ${status.staged?.version || 'download'} downloaded and verified.`, 'success'); } catch (error) { message(error.message, 'error'); } finally { button.disabled = false; } }
  async function applyUpdate() {
    const status = await call('/api/v1/console/updates');
    if (!status.can_apply || !status.staged) { message('No staged update can be applied right now.', 'error'); await refreshMaintenance(); return; }
    if (!window.confirm(`Apply version ${status.staged.version} now? The school server will restart after creating a safety backup.`)) return;
    $('apply-update').disabled = true;
    try { await call('/api/v1/console/updates/apply', { method: 'POST' }); message(`Update ${status.staged.version} was handed to the updater. The server may be briefly unavailable.`, 'success'); }
    catch (error) { message(error.message, 'error'); await refreshMaintenance(); }
  }
  async function restoreBackup(event) {
    event.preventDefault(); const backup = $('restore-backup').value; if (!backup) return;
    if (!window.confirm(`Restore ${$('restore-backup').selectedOptions[0].textContent}? The school server will stop while the database is replaced.`)) return;
    $('restore-now').disabled = true;
    try { const result = await call('/api/v1/console/restore', { method: 'POST', body: JSON.stringify({ backup }) }); message(`Restore started from ${result.source}. The service may be briefly unavailable.`, 'success'); }
    catch (error) { message(error.message, 'error'); await refreshMaintenance(); }
  }
  async function refreshAll() {
    try { await Promise.all([refreshOverview(), refreshAudit(), refreshBackups(), refreshSittings(), refreshMaintenance(), refreshLiveSessions()]); }
    catch (error) { if (error.status === 401) { signOut(); $('login-error').textContent = 'Your console session expired. Sign in again.'; $('login-error').hidden = false; } else { $('live').textContent = 'Connection lost'; $('live').className = 'pill'; message(error.message, 'error'); } }
  }
  async function syncNow() {
    const button = $('sync-now'); button.disabled = true; message('Sync is running. The exam server continues to work offline if the cloud is unavailable.');
    try { const result = await call('/api/v1/sync/trigger', { method: 'POST' }); message(`Sync finished: ${result.pushed} event(s) uploaded, ${result.pulled.roster} roster update(s), ${result.pulled.packs} pack(s). ${result.errors.length ? result.errors.join('; ') : 'No errors.'}`, result.errors.length ? 'error' : 'success'); await refreshAll(); }
    catch (error) { message(error.message, 'error'); }
    finally { button.disabled = false; }
  }
  async function backupNow() {
    const button = $('backup-now'); button.disabled = true;
    try { const result = await call('/api/v1/console/backup/now', { method: 'POST' }); message(`Backup created: ${result.name} · ${result.sha256}`, 'success'); await refreshBackups(); }
    catch (error) { message(error.message, 'error'); }
    finally { button.disabled = false; }
  }
  $('login-form').addEventListener('submit', signIn); $('sync-now').addEventListener('click', syncNow); $('backup-now').addEventListener('click', backupNow); $('refresh').addEventListener('click', () => void refreshAudit()); $('refresh-backups').addEventListener('click', () => void refreshBackups());
  $('refresh-maintenance').addEventListener('click', () => void refreshMaintenance()); $('check-update').addEventListener('click', () => void checkUpdate()); $('download-update').addEventListener('click', () => void downloadUpdate()); $('apply-update').addEventListener('click', () => void applyUpdate()); $('restore-form').addEventListener('submit', restoreBackup);
  $('hide-sessions').addEventListener('click', () => { selectedSitting = null; $('session-board').hidden = true; }); $('room-extra-form').addEventListener('submit', addRoomTime);
  $('logout').addEventListener('click', async () => { try { await call('/api/v1/console/logout', { method: 'POST' }); } catch { /* locally clear a stale token */ } signOut(); });
  if (token) { void call('/api/v1/console/overview').then(showDashboard).catch(signOut); }
})();

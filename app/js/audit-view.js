// Meta-Ethnography Canvas — Audit trail view (Tab 3)
// MIT License · https://github.com/jdaeyun/meta-ethnography-canvas
// Reflexive memos, audit timeline and per-row history.
// Loaded as a classic <script> (shared global scope); see the load order in me_canvas.html.

// ========================================================
// VIEW 3: AUDIT TRAIL & REFLEXIVE LOG RENDERER
// ========================================================
// A long project has a long trail: the timeline shows a page of entries and more on request, so opening Tab 3 or adding a
// memo does not rebuild every card. The trail itself, the filters and the exports always cover every entry.
const AUDIT_PAGE = 150;
let auditShownCount = AUDIT_PAGE;
document.getElementById('auditFilterCategory').addEventListener('change', () => { auditShownCount = AUDIT_PAGE; renderAuditTimeline(); });
document.getElementById('auditFilterRow').addEventListener('change', () => { auditShownCount = AUDIT_PAGE; renderAuditTimeline(); });

// ---- 3rd Order row history: audit entries carry the id(s) of the row(s) they concern ----
function clusterTitleHistory(cluster) {
  const titles = [];
  const add = t => { t = (t || '').trim(); if (t && !/^\(untitled/i.test(t) && !titles.includes(t)) titles.push(t); };
  state.logs
    .filter(l => l.action === LOG_ACTION.rowTitle && logIsForRow(l, cluster))
    .sort((a, b) => (a.timestamp || 0) - (b.timestamp || 0))
    .forEach(l => { add(l.fromVal); add(l.toVal); });
  add(cluster.thirdOrderTitle);
  return titles;
}

function renderAuditView() {
  const refSel = document.getElementById('memoTargetRef');
  const currentVal = refSel.value;
  refSel.innerHTML = '<option value="">General (Whole Synthesis)</option>';
  state.clusters.forEach(c => {
    const opt = document.createElement('option');
    opt.value = `row:${c.id}`;
    opt.dataset.ref = `3rd Order Row: ${c.thirdOrderTitle || 'Untitled'}`;
    opt.textContent = `3rd Order: ${c.thirdOrderTitle || '(Untitled Row)'}`;
    opt.dataset.clusterId = c.id;
    refSel.appendChild(opt);
  });
  const rowSel = document.getElementById('auditFilterRow');
  const prevRow = rowSel.value;
  rowSel.innerHTML = '<option value="all">🟣 All rows</option>' + state.clusters.map((c, i) => `<option value="${escapeHtml(c.id)}">#${i + 1} ${escapeHtml(clusterLabel(c))}</option>`).join('');
  rowSel.value = state.clusters.some(c => c.id === prevRow) ? prevRow : 'all';
  state.docs.forEach(d => {
    const opt = document.createElement('option');
    opt.value = `doc:${d.id}`;
    opt.dataset.ref = `Study: ${getDisplayName(d)}`;
    opt.textContent = `Study: ${getDisplayName(d)}`;
    refSel.appendChild(opt);
  });
  refSel.value = currentVal;
  if (refSel.selectedIndex < 0) refSel.value = ''; // the row or study chosen before is gone

  renderAuditTimeline();
}

function getCategoryMeta(cat) {
  switch (cat) {
    case 'reflexive_memo': return { label: 'Reflexive / Analytic Memo', cls: 'bg-amber-100 text-amber-800 border-amber-300', icon: 'ph-notebook' };
    case 'concordance': return { label: 'Team Perspectives', cls: 'bg-teal-100 text-teal-800 border-teal-300', icon: 'ph-users-three' };
    case 'cerqual': return { label: 'GRADE-CERQual', cls: 'bg-cyan-100 text-cyan-900 border-cyan-300', icon: 'ph-chart-bar' };
    case 'appraisal_policy': return { label: 'Appraisal Policy', cls: 'bg-teal-100 text-teal-800 border-teal-300', icon: 'ph-stethoscope' };
    case 'relating_studies': return { label: 'Phase 4: Relating Studies', cls: 'bg-violet-100 text-violet-800 border-violet-300', icon: 'ph-intersect' };
    case 'aim_question': return { label: 'Phase 1: Aim & Review Question', cls: 'bg-amber-50 text-amber-900 border-amber-200', icon: 'ph-target' };
    case 'line_of_argument': return { label: 'Line of Argument', cls: 'bg-fuchsia-100 text-fuchsia-800 border-fuchsia-300', icon: 'ph-graph' };
    case 'third_order': return { label: '3rd Order Evolution', cls: 'bg-purple-100 text-purple-800 border-purple-300', icon: 'ph-sparkle' };
    case 'matrix_mapping': return { label: 'Matrix Mapping', cls: 'bg-emerald-100 text-emerald-800 border-emerald-300', icon: 'ph-arrows-split' };
    case 'linking': return { label: '1st ➔ 2nd Order Link', cls: 'bg-blue-100 text-blue-800 border-blue-300', icon: 'ph-link' };
    case 'study_order': return { label: 'Study Order', cls: 'bg-indigo-100 text-indigo-800 border-indigo-300', icon: 'ph-list-numbers' };
    case 'context_appraisal': return { label: 'Context & Appraisal', cls: 'bg-slate-200 text-slate-800 border-slate-300', icon: 'ph-shield-check' };
    case 'reading_extraction': return { label: 'Phase 3: Reading & Extraction', cls: 'bg-sky-100 text-sky-800 border-sky-300', icon: 'ph-book-open' };
    case 'translation_process': return { label: 'Phase 5: Translation', cls: 'bg-emerald-100 text-emerald-800 border-emerald-300', icon: 'ph-translate' };
    case 'team_model': return { label: 'Team Models (independent / merged)', cls: 'bg-orange-100 text-orange-800 border-orange-300', icon: 'ph-users' };
    case 'project_data': return { label: 'Project Data (restore / merge)', cls: 'bg-slate-100 text-slate-800 border-slate-300', icon: 'ph-database' };
    case 'audit_edit': return { label: 'Audit Trail Edit', cls: 'bg-rose-50 text-rose-800 border-rose-200', icon: 'ph-eraser' };
    default: return { label: 'Event', cls: 'bg-slate-100 text-slate-700 border-slate-200', icon: 'ph-clock' };
  }
}

// When a reason was added after the decision (and any earlier wordings): shown in the timeline and in Appendix A
function rationaleStampText(log) {
  if (!log.rationaleAt) return '';
  const hist = Array.isArray(log.rationaleHistory) ? log.rationaleHistory : [];
  return `Reason written ${new Date(log.rationaleAt).toLocaleString()}`
    + (hist.length ? `; earlier wording${hist.length > 1 ? 's' : ''}: ${hist.map(h => `"${h.text}" (${new Date(h.at).toLocaleString()})`).join('; ')}` : '');
}
function rationaleExportText(log) {
  const stamp = rationaleStampText(log);
  return (log.rationale || '-') + (stamp ? ` [${stamp}]` : '');
}

// While a reason is being typed in the timeline, a redraw (e.g. an entry logged by something else) waits until that box is left,
// so the box and what is typed in it stay put; the reason is then committed as usual
let auditRedrawWaiting = false;
function renderAuditTimeline() {
  const container = document.getElementById('auditTimelineList');
  // Only a box with text not yet committed holds the redraw back (focus merely resting in a box, e.g. returned there after
  // a dialog closed, does not)
  const ae = document.activeElement;
  const typing = ae && ae.classList.contains('rationale-input') && container.contains(ae) && ae.value !== ae.defaultValue;
  if (typing) {
    if (!auditRedrawWaiting) {
      auditRedrawWaiting = true;
      // Left for real (not just the window losing focus, which keeps the text uncommitted): the commit runs on that blur, then
      // the timeline is drawn again
      const box = document.activeElement;
      const onLeave = () => {
        if (!document.hasFocus()) { box.addEventListener('blur', onLeave, { once: true }); return; }
        auditRedrawWaiting = false; setTimeout(renderAuditTimeline, 0);
      };
      box.addEventListener('blur', onLeave, { once: true });
    }
    return;
  }
  // A reason box the reviewer has just moved into (nothing typed yet) keeps the focus and caret across the redraw
  const keep = ae && ae.classList.contains('rationale-input') && container.contains(ae) && ae.dataset.logId
    ? { id: ae.dataset.logId, start: ae.selectionStart, end: ae.selectionEnd } : null;
  // Drawn now: a redraw still waiting for a box to be left is no longer needed (that box goes, and a box taken out of the page
  // never fires its blur, so the flag would otherwise stay set and hold back every later redraw)
  auditRedrawWaiting = false;
  container.innerHTML = '';
  const filter = document.getElementById('auditFilterCategory').value;
  const rowFilter = document.getElementById('auditFilterRow')?.value || 'all';
  let list = filter === 'all' ? state.logs : state.logs.filter(l => l.category === filter);
  const rowCluster = rowFilter !== 'all' ? state.clusters.find(c => c.id === rowFilter) : null;
  if (rowCluster) {
    const titles = clusterTitleHistory(rowCluster);
    list = list.filter(l => logIsForRow(l, rowCluster));
    // Oldest first: read the row's evolution top to bottom
    list = [...list].sort((a, b) => (a.timestamp || 0) - (b.timestamp || 0));
    const head = document.createElement('div');
    head.className = 'p-3 rounded-lg border border-purple-300 bg-purple-50 text-xs text-purple-950 space-y-1';
    head.innerHTML = `<div class="font-bold">🟣 History of 3rd Order row: ${escapeHtml(clusterLabel(rowCluster))} <span class="font-normal text-purple-700">(${list.length} entr${list.length === 1 ? 'y' : 'ies'}, oldest first)</span></div>
      ${titles.length > 1 ? `<div><b>Title evolution:</b> ${titles.map(t => escapeHtml(t)).join(' <span class="text-purple-500">→</span> ')}</div>` : ''}`;
    container.appendChild(head);
  }

  if (list.length === 0) {
    container.insertAdjacentHTML('beforeend', `<div class="text-xs text-slate-400 text-center py-12">${rowCluster ? 'No entries for this row with the current category filter.' : 'No audit trail events recorded yet.'}</div>`);
    return;
  }

  const total = list.length;
  list.slice(0, auditShownCount).forEach(log => {
    const meta = getCategoryMeta(log.category);
    const dateStr = new Date(log.timestamp).toLocaleString();
    const revTag = log.reviewer || 'Unknown';
    const card = document.createElement('div');
    card.dataset.auditEntry = log.id;
    card.className = `p-3.5 rounded-lg border ${log.category === 'reflexive_memo' ? 'bg-amber-50/40 border-amber-200' : 'bg-white border-slate-200'} shadow-sm text-xs space-y-1.5`;

    let diffHtml = '';
    if (log.fromVal || log.toVal) {
      diffHtml = `
        <div class="flex flex-wrap items-center gap-1.5 text-[13px] bg-slate-50 p-2 rounded border border-slate-200/80 mt-1">
          ${log.fromVal ? `<span class="line-through text-slate-400">${escapeHtml(log.fromVal)}</span>` : ''}
          ${log.fromVal && log.toVal ? `<i class="ph ph-arrow-right text-slate-400"></i>` : ''}
          ${log.toVal ? `<span class="font-semibold text-indigo-900 bg-indigo-50 px-1.5 py-0.5 rounded">${escapeHtml(log.toVal)}</span>` : ''}
        </div>
      `;
    }

    card.innerHTML = `
      <div class="flex items-center justify-between">
        <div class="flex items-center space-x-2">
          <span class="text-xs font-bold px-2 py-0.5 rounded border flex items-center space-x-1 ${meta.cls}">
            <i class="ph ${meta.icon}"></i><span>${meta.label}</span>
          </span>
          <button type="button" data-action="entry-reviewer" class="log-rev-btn text-xs font-mono font-bold bg-slate-100 hover:bg-indigo-100 border border-slate-300 text-slate-700 px-1.5 py-px rounded cursor-pointer" title="Click to change reviewer for this log entry">@${escapeHtml(revTag)}</button>
          <span class="font-bold text-slate-800">${escapeHtml(log.action)}</span>
        </div>
        <div class="flex items-center space-x-2">
          <span class="text-xs text-slate-400 font-mono">${escapeHtml(dateStr)}</span>
          ${log.category === 'audit_edit' ? '' : '<button type="button" data-action="entry-delete" class="del-log text-slate-300 hover:text-rose-500 cursor-pointer" title="Delete log entry"><i class="ph ph-trash"></i></button>'}
        </div>
      </div>
      ${log.detail ? `<div class="text-slate-700 leading-relaxed whitespace-pre-wrap">${escapeHtml(log.detail)}</div>` : ''}
      ${diffHtml}
      <div class="pt-1">
        <textarea rows="${Math.min(6, (log.rationale || '').split('\n').length)}" class="${log.rationale ? '' : 'lazy-grow '}rationale-input w-full text-[13px] border border-dashed border-slate-300 rounded px-2 py-1 bg-slate-50/50 focus:bg-white focus:border-indigo-500 focus:outline-none text-slate-700 resize-none" placeholder="+ Add reason for this decision...">${escapeHtml(log.rationale || '')}</textarea>
        <div class="rationale-stamp text-[11px] text-slate-400 ${rationaleStampText(log) ? '' : 'hidden'}">${escapeHtml(rationaleStampText(log))}</div>
      </div>
    `;

    const rationaleEl = card.querySelector('.rationale-input');
    rationaleEl.dataset.logId = log.id;
    // The reason commits through the same action as the buttons (AUDIT_ACTIONS['entry-reason'])
    bindPendingCommit(rationaleEl, () => AUDIT_ACTIONS['entry-reason'](auditActionContext(rationaleEl)));

    container.appendChild(card);
  });
  if (total > auditShownCount) {
    const more = document.createElement('button');
    more.type = 'button';
    more.dataset.action = 'show-more';
    more.className = 'audit-show-more w-full py-2 text-xs font-semibold text-indigo-700 bg-white border border-slate-200 rounded-lg hover:bg-indigo-50 cursor-pointer';
    more.textContent = `Show ${Math.min(AUDIT_PAGE, total - auditShownCount)} more (${total - auditShownCount} not shown)`;
    container.appendChild(more);
  }
  if (keep) {
    const box = [...container.querySelectorAll('.rationale-input')].find(x => x.dataset.logId === keep.id);
    if (box) { box.focus({ preventScroll: true }); try { box.setSelectionRange(keep.start, keep.end); } catch (e) { /* not a text box */ } }
  }
}

// ======================= What the Audit Trail's buttons do =======================
// The timeline only draws: a button carries data-action, and its card names the entry (data-audit-entry). One listener on the
// Audit Trail view runs the action named here (the memo form's button too).
function auditActionContext(el) {
  const card = el.closest('[data-audit-entry]');
  return { el, log: card ? state.logs.find(l => l.id === card.dataset.auditEntry) || null : null, card };
}
/** @type {Record<string, (ctx: any) => any>} */
const AUDIT_ACTIONS = {
  'add-memo': async () => {
    const subType = document.getElementById('memoSubType').value;
    // The option's value is unique (rows and studies by id: two rows may share a title); the entry names it by its label
    const refOpt = document.getElementById('memoTargetRef').selectedOptions[0];
    const targetRef = refOpt && refOpt.value ? refOpt.dataset.ref : '';
    const content = document.getElementById('memoContentInput').value.trim();
    if (!content) { showSnackbar('Write the memo first.'); return; }

    const cat = subType === 'Team Perspectives Meeting' ? 'concordance' : // (category key kept: older entries use it)
                subType === 'GRADE-CERQual Rationale' ? 'cerqual' :
                subType === 'Line of Argument' ? 'line_of_argument' : 'reflexive_memo';

    // The box is emptied at once, so a second click finds nothing to add; it gets the text back if the memo could not be saved
    const box = document.getElementById('memoContentInput');
    box.value = '';
    try {
      await recordAuditLog({
        kind: 'memo',
        category: cat,
        action: `[${subType}] ${targetRef ? '— ' + targetRef : ''}`,
        detail: content,
        clusterIds: refOpt && refOpt.dataset.clusterId ? [refOpt.dataset.clusterId] : null
      });
    } catch (err) {
      if (!box.value) box.value = content;
      throw err;
    }
    // (recordAuditLog has drawn the trail again)
  },
  'entry-reviewer': ({ log }) => log && promptReassignItemReviewer(log, 'logs', renderAuditTimeline),
  // A reason written later is not the same as one written at the time: it keeps when it was written and every earlier
  // wording (opTrailReason, logic.js; the entry in memory changes once stored)
  'entry-reason': async ({ el, log, card }) => {
    const next = el.value.trim();
    if (!log || next === (log.rationale || '').trim()) { el.defaultValue = next; return; }
    await runOperation(opTrailReason(state, { logId: log.id, reason: next, at: Date.now() }));
    // Only once stored is it the box's reference text (an edit after this one also holds a redraw back: renderAuditTimeline);
    // a refused write leaves the box marked as changed, so the reason is not taken for saved
    el.defaultValue = next;
    const stamp = card && card.querySelector('.rationale-stamp');
    if (stamp) { stamp.textContent = rationaleStampText(log); stamp.classList.remove('hidden'); }
  },
  // Keep the trail honest: the deletion itself is recorded (with the removed entry's content), in the same transaction
  // (opDeleteTrailEntry, logic.js). Undoable: a reason typed into the entry a moment ago is saved first (runOperation), so
  // the copy Ctrl+Z brings back has it. Entries about the trail itself (a deletion, a restored entry, a changed
  // attribution) have no delete button: the trail keeps its own history.
  'entry-delete': async ({ log }) => {
    if (!log || log.category === 'audit_edit') return;
    await runOperation(project => opDeleteTrailEntry(project, { logId: log.id, when: new Date(log.timestamp).toLocaleString(), categoryLabel: getCategoryMeta(log.category).label }), {
      undo: { label: `Audit Log (${log.action.slice(0, 30)})`, undoLogs: [{ kind: 'trail_restore', targetId: log.id, category: 'audit_edit',
        action: `Restored a deleted audit trail entry (Undo): ${log.action}`, detail: '', clusterIds: log.clusterIds || null }] } });
    showUndoSnackbar('Deleted the audit trail entry (the deletion itself is recorded)');
  },
  'show-more': () => { auditShownCount += AUDIT_PAGE; renderAuditTimeline(); }
};
(() => {
  const view = document.getElementById('auditView');
  if (!view) return;
  view.addEventListener('click', ev => {
    const el = ev.target && ev.target.closest && ev.target.closest('[data-action]');
    if (!el || !view.contains(el) || el.tagName === 'SELECT' || el.tagName === 'TEXTAREA') return;
    const action = AUDIT_ACTIONS[el.dataset.action];
    if (!action) return;
    ev.stopPropagation();
    return Promise.resolve(action(auditActionContext(el)));
  });
})();

// Meta-Ethnography Canvas — App shell
// MIT License · https://github.com/jdaeyun/meta-ethnography-canvas
// Reviewer / project setup, startup (loads the project from IndexedDB), welcome guide, main tabs, settings menu, global PDF drag & drop.
// Loaded as a classic <script> (shared global scope); see the load order in me_canvas.html.

// ========================================================
// REVIEWER MANAGEMENT (Individual & Bulk Reassign)
// ========================================================
async function promptReassignItemReviewer(item, storeName, refreshFn) {
  const currentRev = item.by || item.reviewer || state.reviewerId || 'Reviewer';
  const nextRev = await askReason({
    title: 'Change the reviewer of this item', context: `Currently attributed to @${currentRev}. The change is recorded in the Audit Trail.`,
    label: 'Reviewer ID', confirmLabel: 'Change', value: state.reviewerId || currentRev, singleLine: true
  });
  if (nextRev === null) return;
  const clean = nextRev.trim();
  if (!clean || clean === currentRev) return;

  // Attribution is part of the audit trail: a change of who made an entry is itself recorded
  const what = storeName === 'logs'
    ? `audit trail entry "${item.action || ''}" (${new Date(item.timestamp).toLocaleString()})`
    : storeName === 'clusters'
      ? `3rd Order row "${item.thirdOrderTitle || '(Untitled Row)'}"`
      : `${item.type === 'first_order' ? '1st Order Quote' : '2nd Order Construct'} in ${studyNameOf(item)} (p.${item.page}): ${item.note || '"' + String(item.text || '').slice(0, 60) + '…"'}`;
  // The item with its new reviewer and the entry, in one transaction (opItemReviewer, logic.js)
  await runOperation(opItemReviewer(state, { store: storeName, id: item.id, reviewer: clean, what }));
  if (refreshFn) refreshFn();
}

async function requestPersistentStorage() {
  try {
    if (!navigator.storage || !navigator.storage.persist) return;
    if (navigator.storage.persisted && await navigator.storage.persisted()) return;
    const granted = await navigator.storage.persist();
    if (!granted) console.warn('Persistent storage was not granted; keep regular JSON backups.');
  } catch (e) { console.warn('storage.persist() unavailable:', e); }
}

function sanitizeProjectCode(raw) {
  return String(raw || '').trim().toUpperCase().replace(/\s+/g, '-');
}

function updateHeaderProjectUI() {
  const codeLabel = document.getElementById('headerProjectCodeLabel');
  const setupBtn = document.getElementById('projectSetupBadgeBtn');
  if (codeLabel) {
    codeLabel.textContent = state.projectCode || 'SET-PROJECT';
  }
  if (setupBtn) {
    if (state.loa && state.loa.aim && state.loa.aim.trim()) {
      setupBtn.title = `Phase 1 Aim: ${state.loa.aim.trim()}\n(Click to edit Project Code & Aim)`;
    } else {
      setupBtn.title = `Phase 1 Aim not set\n(Click to edit Project Code & Aim)`;
    }
  }
}

function openProjectSetupModal({ isInitialOrReset = false, titleText = 'Project Setup & Phase 1 (Getting Started)' } = {}) {
  const revInput = document.getElementById('reviewerIdInput');
  const modal = document.getElementById('reviewerLoginModal');
  const titleEl = document.getElementById('setupModalTitle');
  const closeBtn = document.getElementById('closeSetupModalBtn');
  const initRevInput = document.getElementById('initialReviewerInput');
  const initProjInput = document.getElementById('initialProjectCodeInput');
  const initAimInput = document.getElementById('initialPhase1AimInput');
  const errEl = document.getElementById('initialReviewerError');
  const confirmBtn = document.getElementById('confirmReviewerLoginBtn');

  titleEl.textContent = titleText;
  closeBtn.classList.toggle('hidden', isInitialOrReset);
  errEl.classList.add('hidden');

  initRevInput.value = state.reviewerId || '';
  initProjInput.value = state.projectCode || '';
  initAimInput.value = (state.loa && state.loa.aim) ? state.loa.aim : '';
  const initQInput = document.getElementById('initialReviewQuestionInput');
  if (initQInput) initQInput.value = (state.loa && state.loa.reviewQuestion) || '';

  // The first box still to fill gets the focus when the dialog opens (modalAccessibility reads data-focus-id), in one step
  modal.dataset.focusId = (!initRevInput.value ? initRevInput : !initProjInput.value ? initProjInput : initAimInput).id;
  modal.classList.remove('hidden');
  modal.classList.add('flex');

  closeBtn.onclick = () => {
    modal.classList.add('hidden');
    modal.classList.remove('flex');
  };

  const submitSetup = async () => {
    const revVal = initRevInput.value.trim();
    const projVal = sanitizeProjectCode(initProjInput.value);
    const aimVal = initAimInput.value.trim();
    const qVal = (document.getElementById('initialReviewQuestionInput')?.value || '').trim();

    if (!revVal || !projVal) {
      errEl.classList.remove('hidden');
      if (!revVal) initRevInput.focus();
      else initProjInput.focus();
      return;
    }
    errEl.classList.add('hidden');

    const prevProj = state.projectCode;

    state.reviewerId = revVal;
    state.projectCode = projVal;
    lsSet('me_reviewer_id', revVal);
    lsSet('me_project_code', projVal);
    if (revInput) revInput.value = revVal;

    await runOperation(opProjectSetup(state, { code: projVal, aim: aimVal, question: qVal, prevCode: prevProj || '' }));
    populateLoaInputs();
    updateHeaderProjectUI();
    if (!divPub.classList.contains('hidden')) renderPublicationView(); // the Methods Summary shows the aim and the question

    modal.classList.add('hidden');
    modal.classList.remove('flex');
  };

  confirmBtn.onclick = submitSetup;
  const handleEnter = (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      submitSetup();
    }
  };
  initRevInput.onkeydown = handleEnter;
  initProjInput.onkeydown = handleEnter;
}

function ensureInitialReviewerLogin() {
  const savedRev = (lsGet('me_reviewer_id') || '').trim();
  const savedProj = sanitizeProjectCode(lsGet('me_project_code') || '');
  const revInput = document.getElementById('reviewerIdInput');

  if (savedRev) {
    state.reviewerId = savedRev;
    if (revInput) revInput.value = savedRev;
  }
  if (savedProj) {
    state.projectCode = savedProj;
  }
  updateHeaderProjectUI();
}
// Opened only after the project in the browser's database has been read: a project code (and aim) stored there fills the
// setup, and nothing read later overwrites what is entered in it
function openSetupIfIncomplete() {
  if (!state.reviewerId || !state.projectCode) {
    openProjectSetupModal({
      isInitialOrReset: true,
      titleText: 'Welcome! Project Setup & Phase 1 (Getting Started)'
    });
  }
}

window.addEventListener('DOMContentLoaded', async () => {
  document.querySelectorAll('[data-mec="version"]').forEach(el => { if (window.ME_CANVAS && window.ME_CANVAS.version) el.textContent = window.ME_CANVAS.version; });
  const revInput = document.getElementById('reviewerIdInput');
  // Ask the browser to keep IndexedDB data (prevents automatic eviction, e.g. Safari's 7-day rule). Not awaited: Firefox asks
  // the user in a prompt and the promise waits for the answer, so the project must not wait for it to open
  requestPersistentStorage();
  if (DEMO_MODE) await seedDemoIfEmpty();
  ensureInitialReviewerLogin();

  const teamToggle = document.getElementById('teamModeToggle');
  teamToggle.checked = state.teamMode;
  teamToggle.addEventListener('change', () => {
    state.teamMode = teamToggle.checked;
    lsSet('me_team_mode', String(state.teamMode));
    updateSidebar();
    if (!divMatrix.classList.contains('hidden')) renderMatrixView();
  });

  const minorOpsToggle = document.getElementById('logMinorOpsToggle');
  minorOpsToggle.checked = state.logMinorOps;
  minorOpsToggle.addEventListener('change', () => {
    state.logMinorOps = minorOpsToggle.checked;
    lsSet('me_log_minor_ops', String(state.logMinorOps));
  });

  // Smart Reviewer ID change: if changed on blur/change, offer to bulk-reassign previous reviewer's items
  revInput.addEventListener('change', async () => {
    const oldRev = state.reviewerId || 'Reviewer';
    const nextRev = revInput.value.trim() || oldRev;
    revInput.value = nextRev;
    if (nextRev === oldRev) return;

    const existingCount = state.annotations.filter(a => a.by === oldRev).length +
                          state.clusters.filter(c => c.by === oldRev).length;
    // (trail entries count too: a project with only memos or set-up entries so far is still someone's work)
    const logCount = state.logs.filter(l => l.reviewer === oldRev).length;
    // The new ID takes effect only once it is decided: closing the question (Cancel, ×, Esc) changes nothing
    const useNext = () => { state.reviewerId = nextRev; lsSet('me_reviewer_id', nextRev); };
    if (!existingCount && !logCount) useNext();
    if (existingCount > 0 || logCount > 0) {
      const how = await askChoice({
        title: `Reviewer ID changed from @${oldRev} to @${nextRev}`,
        body: `${existingCount} existing construct(s) and row(s) and ${logCount} audit trail entries are attributed to @${oldRev}.`,
        choices: [
          { value: 'new', tone: 'primary', label: `Use @${nextRev} for new work only`, hint: `Existing items stay attributed to @${oldRev}.` },
          { value: 'all', tone: 'plain', label: `Attribute all @${oldRev} items to @${nextRev}`, hint: 'For a change of name only (the same person): constructs, rows and audit trail entries. Recorded in the Audit Trail.' }
        ]
      });
      if (!how) { revInput.value = oldRev; return; }
      useNext();
      if (how === 'all') {
        // Every record in one transaction: all of them carry the new ID, or (on a failure) none
        // (copies: the records in memory change once all of them are stored)
        await runOperation(opReattributeAll(state, { from: oldRev, to: nextRev }));
        refreshOpenViews(); // (every open view: Tab 4 names the reviewers too)
      }
    }
  });

  const rawDocs = await dbGetAll('docs');
  state.docs = sortStudies(rawDocs.map(normalizeDoc));
  const rawAnnos = await dbGetAll('annotations');
  state.annotations = rawAnnos.map(normalizeAnnotation);
  const rawClusters = await dbGetAll('clusters');
  state.clusters = sortRows(rawClusters.map(normalizeCluster));
  state.logs = await dbGetAll('logs');
  state.logs.sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0));

  const metaItems = await dbGetAll('meta');
  const savedLoa = metaItems.find(m => m.id === 'loa_main');
  if (savedLoa) {
    state.loa = { projectCode: '', aim: '', ...savedLoa };
    if (savedLoa.projectCode && !state.projectCode) {
      state.projectCode = sanitizeProjectCode(savedLoa.projectCode);
      lsSet('me_project_code', state.projectCode);
    }
  }
  populateLoaInputs();
  updateHeaderProjectUI();
  openSetupIfIncomplete();
  if (state.docs.length && !state.loa.baselineDocId) await checkBaselineChange(); // remember study #1 (projects made before it was stored)
  setTimeout(() => ensureDocFingerprints(), 4000); // projects made before fingerprints were stored: one PDF at a time, after start-up

  document.getElementById('projectSetupBadgeBtn')?.addEventListener('click', async () => {
    // An aim being written in the drawer is saved first, so the dialog shows it (and saving the dialog cannot overwrite it)
    await flushAllPendingSaves();
    openProjectSetupModal({
      isInitialOrReset: false,
      titleText: 'Edit Project Code & Phase 1 Research Aim'
    });
  });

  updateAuditBadge();
  updateBackupReminder();
  renderStudyList();
  if (state.docs.length > 0) {
    switchStudy(state.docs[0].id);
  } else {
    renderWelcomeGuideIfNeeded();
    updateSidebar();
  }
  flashSaveStatus('saved');
  checkProjectIntegrity(); // (not awaited: the project is open while the question, if any, is asked)
});

// ---- The project's consistency rules (checkInvariants, logic.js), checked while the app is in use: at start-up and before a
// backup. A project should never break them; if one does (an older version, a hand-edited file, a write the browser half-did),
// the reviewer is told what points at nothing and can have those links removed (logged), as a clean restore would.
// Closing the question changes nothing. Returns true when the project keeps its rules or was repaired.
async function checkProjectIntegrity({ beforeBackup = false } = {}) {
  const plan = planIntegrityRepair(state);
  if (!plan) return true;
  console.warn('Project consistency:', plan.problems);
  const shown = plan.problems.slice(0, 8).map(v => '• ' + v.detail).join('\n') + (plan.problems.length > 8 ? `\n• … and ${plan.problems.length - 8} more` : '');
  const cannot = plan.remaining.length ? `\n\n${plan.remaining.length} of them cannot be repaired here (${[...new Set(plan.remaining.map(v => v.rule))].join(', ')}): keep a backup and please report it.` : '';
  if (!plan.ops.length) { showNotice('This project does not keep all of its rules', shown + cannot); return false; }
  const choice = await askChoice({
    title: 'Some links in this project point at something that is not there',
    body: `${shown}\n\nRepairing removes only these links, as a clean restore would; it is entered in the Audit Trail.${cannot}`,
    choices: [{ value: 'repair', tone: 'primary', label: 'Remove these links now',
      hint: beforeBackup ? 'Then the backup is made.' : 'Nothing else in the project changes.' }],
    cancelLabel: beforeBackup ? 'Back up as it is' : 'Leave it for now'
  });
  if (choice !== 'repair') return false;
  await saveChange(plan.ops, auditEntry({ kind: 'integrity_repair', category: 'project_data',
    action: `Repaired ${plan.problems.length} link(s) that pointed at missing records`,
    detail: [...plan.problems.map(v => v.detail), ...(plan.dropped.length ? ['Removed: ' + plan.dropped.join('; ')] : [])].join('\n') }));
  refreshOpenViews({ loa: true });
  return !plan.remaining.length;
}

function renderWelcomeGuideIfNeeded() {
  const wrapper = document.getElementById('pdfPagesWrapper');
  if (!wrapper) return;
  if (state.docs.length > 0 && state.activeDocId) return;
  wrapper.innerHTML = `
    <div class="my-8 max-w-2xl w-full bg-white rounded-2xl shadow-md border border-slate-200 p-6 text-slate-800 select-none">
      <div class="flex items-center space-x-3 pb-4 border-b border-slate-100">
        <div class="bg-indigo-600 text-white p-2.5 rounded-xl shadow-sm"><i class="ph ph-book-open-text text-2xl"></i></div>
        <div>
          <h2 class="text-base font-bold text-slate-900">Welcome to Meta-Ethnography Canvas</h2>
          <p class="text-xs text-slate-500">Reporting outputs structured around the <b>eMERGe reporting guidance</b> (a reporting guide — not a guide to conducting the synthesis).</p>
        </div>
      </div>

      <div class="grid grid-cols-1 md:grid-cols-3 gap-3 my-5">
        <div class="p-3.5 rounded-xl bg-indigo-50/60 border border-indigo-100 space-y-1.5">
          <div class="flex items-center justify-between">
            <span class="text-xs font-extrabold uppercase tracking-wider bg-indigo-600 text-white px-2 py-0.5 rounded">Step 1</span>
            <i class="ph ph-file-pdf text-lg text-indigo-600"></i>
          </div>
          <div class="text-xs font-bold text-slate-800">Add Primary Studies</div>
          <p class="text-[13px] text-slate-600 leading-relaxed">Click <b>"+ Add PDF"</b> or drop PDFs anywhere. <b>Study #1 is where translation starts</b> — an index paper, or the earliest study if you translate chronologically (set "Order" in the study list; drag to reorder).</p>
        </div>

        <div class="p-3.5 rounded-xl bg-emerald-50/60 border border-emerald-100 space-y-1.5">
          <div class="flex items-center justify-between">
            <span class="text-xs font-extrabold uppercase tracking-wider bg-emerald-600 text-white px-2 py-0.5 rounded">Step 2</span>
            <i class="ph ph-highlighter-circle text-lg text-emerald-600"></i>
          </div>
          <div class="text-xs font-bold text-slate-800">Extract 1st & 2nd Order</div>
          <p class="text-[13px] text-slate-600 leading-relaxed">Select text in the PDF and press <kbd class="px-1 py-px bg-white border rounded text-xs font-mono">1</kbd> for Participant Quotes (🟦) or <kbd class="px-1 py-px bg-white border rounded text-xs font-mono">2</kbd> for Author Interpretations (🟩).</p>
        </div>

        <div class="p-3.5 rounded-xl bg-purple-50/60 border border-purple-100 space-y-1.5">
          <div class="flex items-center justify-between">
            <span class="text-xs font-extrabold uppercase tracking-wider bg-purple-600 text-white px-2 py-0.5 rounded">Step 3</span>
            <i class="ph ph-table text-lg text-purple-600"></i>
          </div>
          <div class="text-xs font-bold text-slate-800">Translate & Synthesize</div>
          <p class="text-[13px] text-slate-600 leading-relaxed">Open Tab 2 (<b>Matrix</b>) to place 2nd Order concepts side by side in rows, translate them, and write your <b>3rd order interpretation</b> of each row.</p>
        </div>
      </div>

      <div class="bg-slate-50 rounded-xl p-3 border border-slate-200/80 text-[13px] text-slate-600 space-y-1">
        <div class="font-bold text-slate-700 flex items-center space-x-1"><i class="ph ph-sparkle text-indigo-600"></i><span>Quick Tips:</span></div>
        <div>• <b>Fix PDF Text & Line Breaks:</b> Click <span class="text-indigo-700 font-semibold">✏️ Edit Quote</span> (or double-click any quote) to clean up line breaks, headers, or insert <code>[...]</code>.</div>
        <div>• <b>Easy Quote Linking:</b> Link 1st Order quotes to 2nd Order constructs either by <b>dragging</b> OR by using the <b>🔗 Link to 2nd Order...</b> dropdown on each quote card.</div>
        <div>• <b>Bird's-Eye Matrix Overview:</b> Toggle <b>🔭 Compact View</b> in Tab 2 to collapse long quotes and view 15+ studies at a glance.</div>
      </div>

      ${location.protocol === 'file:' ? `<div class="mt-4 rounded-xl p-3 border border-amber-200 bg-amber-50 text-[13px] text-amber-900">
        <b>Offline edition:</b> your project is stored in this browser. In Firefox and Safari it is tied to the location of this
        folder: if you move the folder or open a new version from another folder, an earlier project is not shown (it is not lost:
        open the app from the old location). To move or update, use <b>Backup</b> and <b>Restore Project</b>.
      </div>` : ''}
      <div class="mt-5 flex items-center justify-center space-x-3">
        <button type="button" id="welcomeSelectPdfBtn" class="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold rounded-lg shadow cursor-pointer flex items-center space-x-1.5 transition">
          <i class="ph ph-plus-circle text-base"></i><span>Select PDF Files to Begin</span>
        </button>
        <button type="button" id="welcomeRestoreJsonBtn" class="px-3.5 py-2 bg-white hover:bg-slate-50 text-slate-700 border border-slate-300 text-xs font-semibold rounded-lg cursor-pointer flex items-center space-x-1.5 transition">
          <i class="ph ph-upload-simple text-base"></i><span>Restore Project (.json)</span>
        </button>
      </div>
    </div>
  `;
  // No inline onclick: the Content-Security-Policy blocks inline handlers
  document.getElementById('welcomeSelectPdfBtn').addEventListener('click', () => document.getElementById('pdfFileInput').click());
  document.getElementById('welcomeRestoreJsonBtn').addEventListener('click', () => document.getElementById('jsonFileInput').click());
}

// ========================================================
// VIEW TOGGLES (4 Tabs)
// ========================================================
const vExtract = document.getElementById('viewExtractBtn');
const vMatrix = document.getElementById('viewMatrixBtn');
const vAudit = document.getElementById('viewAuditBtn');
const vPub = document.getElementById('viewPubBtn');

const divExtract = document.getElementById('extractView');
const divMatrix = document.getElementById('matrixView');
const divAudit = document.getElementById('auditView');
const divPub = document.getElementById('pubView');

function setActiveTab(tab) {
  // Pending text commits change the state at once, but their audit entries arrive a moment later:
  // render now, and once more when they are written, so the Audit Trail and Tab 4 never show the trail without them.
  const flushed = flushAllPendingSaves();
  if (flushed) flushed.then(() => {
    if (tab === 'audit' && !divAudit.classList.contains('hidden')) renderAuditView();
    if (tab === 'pub' && !divPub.classList.contains('hidden')) renderPublicationView();
  });
  const activeCls = "px-2.5 py-1.5 text-xs font-bold rounded-md bg-white text-indigo-700 shadow-sm cursor-pointer transition flex items-center space-x-1.5";
  const inactiveCls = "px-2.5 py-1.5 text-xs font-medium rounded-md text-slate-500 hover:text-slate-800 cursor-pointer transition flex items-center space-x-1.5";
  
  vExtract.className = tab === 'extract' ? activeCls : inactiveCls;
  vMatrix.className = tab === 'matrix' ? activeCls : inactiveCls;
  vAudit.className = tab === 'audit' ? activeCls : inactiveCls;
  vPub.className = tab === 'pub' ? activeCls : inactiveCls;
  [vExtract, vMatrix, vAudit, vPub].forEach((b, i) => b.setAttribute('aria-selected', String(tab === ['extract', 'matrix', 'audit', 'pub'][i])));

  divExtract.classList.toggle('hidden', tab !== 'extract');
  divMatrix.classList.toggle('hidden', tab !== 'matrix');
  divMatrix.classList.toggle('flex', tab === 'matrix');
  divAudit.classList.toggle('hidden', tab !== 'audit');
  divAudit.classList.toggle('flex', tab === 'audit');
  divPub.classList.toggle('hidden', tab !== 'pub');
  divPub.classList.toggle('flex', tab === 'pub');

  if (tab === 'matrix') renderMatrixView();
  if (tab === 'audit') renderAuditView();
  if (tab === 'pub') renderPublicationView();
}

// After a change that can touch any part of the project (Undo, a Compare import, a restore of parts of it): every view that
// is open is drawn again from the project, so none of them shows the data as it was. One place, instead of each handler
// listing the views it thinks it changed. loa: the drawer's fields are filled in again too (a model or relations taken over).
function refreshOpenViews({ loa = false } = {}) {
  if (loa) populateLoaInputs();
  updateHeaderProjectUI();
  renderStudyList();
  updateSidebar();
  renderHighlights();
  renderLoaClusterChips();
  renderLoaMap();
  updateAuditBadge();
  if (!divMatrix.classList.contains('hidden')) renderMatrixView();
  if (!divAudit.classList.contains('hidden')) renderAuditView();
  if (!divPub.classList.contains('hidden')) renderPublicationView();
}

// After writes (commitOps notes what they changed: affectedByOps, logic.js): the views that show it are drawn again, once per
// turn. Handlers do not list the views they think they changed. A text box committing its own text asks for no redraw.
function redrawAfterWrites(c) {
  if (c.structure || c.studies.size || c.docs.size) renderStudyList();
  if (c.structure || c.docs.has(state.activeDocId)) { updateSidebar(); renderHighlights(); }
  if (!divMatrix.classList.contains('hidden')) {
    if (c.structure || c.studies.size || !rebuildMatrixRows(c.rows)) renderMatrixView();
    else if (c.annotations.size) renderSecondOrderPool();
  }
  if (state.isLoaOpen && (c.structure || c.loa || c.rows.size)) { renderLoaClusterChips(); renderLoaMap(); renderLoaAspects(); if (c.loa) renderTeamModels(); }
  if (c.logs) updateAuditBadge();
  if (c.logs && !divAudit.classList.contains('hidden')) renderAuditView();
  if (!divPub.classList.contains('hidden') && !document.getElementById('writeupPanel')?.contains(document.activeElement)) renderPublicationView();
}

vExtract.addEventListener('click', () => setActiveTab('extract'));
vMatrix.addEventListener('click', () => setActiveTab('matrix'));
vAudit.addEventListener('click', () => setActiveTab('audit'));
vPub.addEventListener('click', () => setActiveTab('pub'));

// ========================================================
// SETTINGS DROPDOWN & SNACKBAR
// ========================================================
const settingsBtn = document.getElementById('settingsMenuBtn');
const settingsDropdown = document.getElementById('settingsDropdown');
if(settingsBtn && settingsDropdown) {
  settingsBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    settingsDropdown.classList.toggle('hidden');
  });
  document.addEventListener('click', (e) => {
    const t = /** @type {Node} */ (e.target);
    if (!settingsBtn.contains(t) && !settingsDropdown.contains(t)) {
      settingsDropdown.classList.add('hidden');
    }
  });
}

// ========================================================
// GLOBAL FILE DRAG & DROP OVERLAY
// ========================================================
const ov = document.getElementById('dropOverlay');
window.ondragenter = e => {
  if (!document.getElementById('compareModal').classList.contains('hidden')) return; // (compare.js, loaded later, declares compareModal)
  if (e.dataTransfer.types.includes('Files')) {
    e.preventDefault();
    ov.classList.add('active');
  }
};
window.ondragleave = e => {
  if (e.dataTransfer.types.includes('Files') && !e.relatedTarget) {
    e.preventDefault();
    ov.classList.remove('active');
  }
};
window.ondragover = e => {
  if (e.dataTransfer.types.includes('Files')) e.preventDefault();
};
window.ondrop = async e => {
  if (!document.getElementById('compareModal').classList.contains('hidden')) return;
  if (e.dataTransfer.types.includes('Files') && e.dataTransfer.files.length) {
    e.preventDefault();
    ov.classList.remove('active');
    const files = Array.from(e.dataTransfer.files);
    const pdfs = files.filter(f => f.name.toLowerCase().endsWith('.pdf'));
    // Anything else is said, not silently ignored (a project file has its own way in)
    const others = files.filter(f => !f.name.toLowerCase().endsWith('.pdf'));
    if (others.length) {
      const json = others.some(f => f.name.toLowerCase().endsWith('.json'));
      showSnackbar(json ? 'A .json project file is opened with Restore Project (settings menu), or with Compare for a co-reviewer\'s file.' : `Only PDF files can be dropped here (${others.length} other file(s) left out).`);
    }
    if (pdfs.length > 0) await handleFiles(pdfs);
  }
};

// ========================================================
// SAFETY & ACCESSIBILITY HELPERS
// ========================================================
// ---- Same project open in two tabs: writes would silently overwrite each other, so warn in both tabs ----
(function watchOtherTabs() {
  if (!('BroadcastChannel' in window)) return;
  const banner = document.getElementById('multiTabBanner');
  if (!banner) return;
  // (a browser may refuse the channel, e.g. in a locked-down or private window: the warning is then not available, and the
  // rest of the start-up below must still run)
  let ch;
  try { ch = new BroadcastChannel('mec-tabs-' + DB_NAME); } catch (err) { console.warn('Other-tab warning not available:', err); return; }
  const me = Math.random().toString(36).slice(2);
  const others = new Set();
  const refresh = () => { banner.classList.toggle('hidden', others.size === 0); banner.classList.toggle('flex', others.size > 0); };
  // A tab's "bye" is not always delivered (Firefox drops a message posted while the page closes; a crashed tab sends none).
  // So each tab also holds a Web Lock of its own for as long as it is open, which the browser releases when the tab goes:
  // while another tab is listed, the held locks are counted again every few seconds and on return to this tab.
  const lockPrefix = 'mec-tab-' + DB_NAME + '-';
  const locks = navigator.locks && navigator.locks.request && navigator.locks.query ? navigator.locks : null;
  if (locks) locks.request(lockPrefix + me, () => new Promise(() => {})).catch(() => { /* no lock: the "bye" alone is used */ });
  const recount = async () => {
    if (!locks || !others.size) return;
    try {
      const { held = [] } = await locks.query();
      const open = new Set(held.map(l => String(l.name || '')).filter(n => n.startsWith(lockPrefix)).map(n => n.slice(lockPrefix.length)));
      if (!open.has(me)) return; // this tab's own lock is not listed (yet): the count cannot be trusted
      [...others].forEach(id => { if (!open.has(id)) others.delete(id); });
      refresh();
    } catch (err) { /* the count is not available: the "bye" alone is used */ }
  };
  ch.onmessage = e => {
    const m = e.data;
    if (!m || m.from === me) return;
    if (m.type === 'hello') { others.add(m.from); ch.postMessage({ type: 'present', from: me }); }
    else if (m.type === 'present') others.add(m.from);
    else if (m.type === 'bye') others.delete(m.from);
    refresh();
  };
  try { ch.postMessage({ type: 'hello', from: me }); } catch (err) { return; }
  window.addEventListener('pagehide', () => { try { ch.postMessage({ type: 'bye', from: me }); } catch (err) { /* channel closed */ } });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) recount(); });
  setInterval(recount, 3000);
  document.getElementById('multiTabDismissBtn')?.addEventListener('click', () => { banner.classList.add('hidden'); banner.classList.remove('flex'); });
})();

// ---- Modals: Esc closes (except the required Reviewer ID dialog), focus moves in and returns, Tab stays inside ----
(function modalAccessibility() {
  const CLOSE_BTN = { compareModal: 'closeCompareModalBtn', richTieModal: 'richTieCloseBtn', missingPdfModal: 'missingPdfCloseBtn', refutMapModal: 'refutMapCloseBtn', seedChoiceModal: 'seedChoiceCloseBtn', rowOpsModal: 'rowOpsCloseBtn', reasonModal: 'reasonModalCloseBtn', choiceModal: 'choiceModalCloseBtn', reviewerLoginModal: 'closeSetupModalBtn' };
  const MODALS = ['compareModal', 'richTieModal', 'missingPdfModal', 'refutMapModal', 'seedChoiceModal', 'rowOpsModal', 'reviewerLoginModal', 'choiceModal', 'reasonModal'];
  const FOCUSABLE = 'button:not([disabled]), [href], input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';
  const returnTo = {};
  const visible = id => { const m = document.getElementById(id); return m && !m.classList.contains('hidden') ? m : null; };
  // The dialog opened last is in front, and Escape / Tab act on it (e.g. a notice raised while a reason is being asked):
  // the order of opening decides, not a fixed z-index
  const openOrder = [];
  MODALS.forEach(id => {
    const m = document.getElementById(id);
    if (!m) return;
    let wasOpen = !m.classList.contains('hidden');
    new MutationObserver(() => {
      const open = !m.classList.contains('hidden');
      if (open && !wasOpen) {
        returnTo[id] = document.activeElement;
        if (openOrder.includes(id)) openOrder.splice(openOrder.indexOf(id), 1);
        openOrder.push(id);
        m.style.zIndex = String(200 + openOrder.length);
        // A dialog can name the element to start on (data-focus-id); otherwise its first visible control
        const named = m.dataset.focusId && document.getElementById(m.dataset.focusId);
        const first = named && m.contains(named) ? named : Array.from(m.querySelectorAll(FOCUSABLE)).find(el => el.offsetParent !== null);
        if (first) setTimeout(() => first.focus(), 0);
      } else if (!open && wasOpen) {
        if (openOrder.includes(id)) openOrder.splice(openOrder.indexOf(id), 1);
        m.style.zIndex = '';
        if (returnTo[id] && document.contains(returnTo[id])) { try { returnTo[id].focus(); } catch (err) { /* element gone */ } }
      }
      wasOpen = open;
    }).observe(m, { attributes: true, attributeFilter: ['class'] });
    // A dialog given a new question while it is open (closed and opened again at once, which the observer does not see as
    // an opening): it comes to the front all the same
    m.addEventListener('modal-reopened', () => {
      if (m.classList.contains('hidden')) return;
      if (openOrder.includes(id)) openOrder.splice(openOrder.indexOf(id), 1);
      openOrder.push(id);
      m.style.zIndex = String(200 + openOrder.length);
    });
  });
  document.addEventListener('keydown', e => {
    const openId = openOrder.slice().reverse().find(visible) || MODALS.slice().reverse().find(visible);
    if (!openId) return;
    // Only where the dialog offers a close button (the project setup has one when edited, none at first start)
    const closeBtn = CLOSE_BTN[openId] && document.getElementById(CLOSE_BTN[openId]);
    if (e.key === 'Escape' && closeBtn && !closeBtn.classList.contains('hidden')) { e.preventDefault(); closeBtn.click(); return; }
    if (e.key === 'Tab') {
      const items = Array.from(document.getElementById(openId).querySelectorAll(FOCUSABLE)).filter(el => el.offsetParent !== null);
      if (items.length === 0) return;
      const first = items[0], last = items[items.length - 1];
      if (!items.includes(document.activeElement)) { e.preventDefault(); first.focus(); }
      else if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    }
  });
})();

// ---- Selecting text in a box inside a draggable card (matrix cells, pool, sidebar) selects text, not the card ----
// While the mouse button is down in an input / textarea / select, its draggable card stops being draggable.
document.addEventListener('mousedown', e => {
  const field = e.target.closest && e.target.closest('input, textarea, select, [contenteditable="true"]');
  const card = field && field.closest('[draggable="true"]');
  if (!card) return;
  card.draggable = false;
  whenPointerReleased(() => { card.draggable = true; });
}, true);
// Runs fn once when the press ends, however it ends: released here, released outside the window (seen as the window losing
// focus or the pointer being cancelled), so nothing that is switched off while a button is down stays off
function whenPointerReleased(fn) {
  /** @type {[EventTarget, string][]} */
  const events = [[document, 'mouseup'], [document, 'pointerup'], [document, 'pointercancel'], [window, 'blur'], [document, 'dragend']];
  const done = () => { events.forEach(([t, ev]) => t.removeEventListener(ev, done, true)); fn(); };
  events.forEach(([t, ev]) => t.addEventListener(ev, done, true));
}

// ---- Clickable areas that are not buttons ([data-keyclick]: a study in the list, the study header, a cell note) ----
// Enter or Space on one does what a click does, as on a button (the element itself, not a control inside it)
document.addEventListener('keydown', e => {
  if (e.key !== 'Enter' && e.key !== ' ') return;
  const el = /** @type {HTMLElement | null} */ (e.target instanceof HTMLElement ? e.target : null);
  if (!el || !el.dataset.keyclick || e.ctrlKey || e.metaKey || e.altKey) return;
  e.preventDefault();
  el.click();
});

// ---- Icon-only buttons get an accessible name from their tooltip ----
// Elements the two body observers (icon labels, growing text boxes) never need to look into
const SKIP_OBSERVED = new Set(['SPAN', 'BR', 'CANVAS', 'I', 'B', 'svg', 'path']);
(function labelIconButtons() {
  const label = root => {
    const btns = root.matches && root.matches('button') ? [root] : [];
    root.querySelectorAll && root.querySelectorAll('button:not([aria-label])').forEach(b => btns.push(b));
    btns.forEach(b => {
      if (b.hasAttribute('aria-label')) return;
      const hasText = (b.textContent || '').replace(/\s+/g, '').length > 0;
      if (!hasText && b.title) b.setAttribute('aria-label', b.title);
    });
    // A form control with no label of its own is named by its tooltip or, failing that, its placeholder
    const fields = root.matches && root.matches('input, select, textarea') ? [root] : [];
    root.querySelectorAll && root.querySelectorAll('input:not([aria-label]):not([type="hidden"]), select:not([aria-label]), textarea:not([aria-label])').forEach(f => fields.push(f));
    fields.forEach(f => {
      if (f.hasAttribute('aria-label') || f.hasAttribute('aria-labelledby') || f.type === 'hidden') return;
      if ((f.labels && f.labels.length) || f.closest('label')) return;
      const name = f.title || f.getAttribute('placeholder');
      if (name) f.setAttribute('aria-label', name);
    });
  };
  label(document.body);
  // Text spans, line breaks and canvases (thousands of them when PDF.js lays out a page) hold no buttons: skipped at once
  new MutationObserver(muts => muts.forEach(m => m.addedNodes.forEach(n => { if (n.nodeType === 1 && !SKIP_OBSERVED.has(n.tagName)) label(n); })))
    .observe(document.body, { childList: true, subtree: true });
})();

// ---- Long-text boxes grow with what is typed (up to 60% of the window height; then they scroll) ----
(function autoGrowTextareas() {
  const queue = new Set();
  let scheduled = false;
  // Sizes many boxes in 3 layout passes (read, write, read, write) instead of one pass per box
  const growMany = els => {
    const live = els.filter(el => el.isConnected && el.getClientRects().length > 0); // hidden boxes are measured when they become visible
    const fresh = live.filter(el => el._minH === undefined);
    fresh.forEach(el => { el._minH = el.offsetHeight; });                              // read
    fresh.forEach(el => { el.style.minHeight = el._minH + 'px'; el.classList.add('auto-grow'); }); // write
    live.forEach(el => { el.style.height = 'auto'; });                                   // write
    // A box the reviewer made taller by hand (resize-y) stays at least that tall: the next key press does not shrink it
    const sizes = live.map(el => Math.max(el.scrollHeight + el.offsetHeight - el.clientHeight, el._userH || 0)); // read
    live.forEach((el, i) => { el.style.height = sizes[i] + 'px'; }); // write
    // The height the box really got (max-height may clamp it): compared with it, a clamped box is not taken for one the
    // reviewer resized by hand (which would then never shrink again)
    live.forEach(el => { el._setH = el.offsetHeight; }); // read
  };
  const flush = () => { scheduled = false; const els = Array.from(queue); queue.clear(); growMany(els); };
  const schedule = el => { queue.add(el); if (!scheduled) { scheduled = true; requestAnimationFrame(flush); } };
  const visibility = new IntersectionObserver(entries => entries.forEach(e => { if (e.isIntersecting) schedule(e.target); }));
  const widths = new ResizeObserver(entries => entries.forEach(e => { // only a change of width re-wraps the text
    const el = e.target, w = Math.round(e.contentRect.width);
    if (el._lastW !== w) { el._lastW = w; schedule(el); return; }
    // Same width, another height than the one set here: the reviewer dragged the resize handle
    if (el._setH !== undefined && Math.abs(el.offsetHeight - el._setH) > 2) { el._userH = el.offsetHeight; el._setH = el.offsetHeight; }
  }));
  const init = el => {
    if (el._autoGrow) return;
    el._autoGrow = true;
    visibility.observe(el);
    widths.observe(el);
    schedule(el);
  };
  const initIn = root => {
    if (root.nodeType !== 1 || SKIP_OBSERVED.has(root.tagName)) return;
    // .lazy-grow boxes (e.g. the many audit-trail reason boxes) start growing only once they are focused
    if (root.tagName === 'TEXTAREA' && !root.classList.contains('lazy-grow')) init(root);
    root.querySelectorAll && root.querySelectorAll('textarea:not(.lazy-grow)').forEach(init);
  };
  document.addEventListener('input', e => { if (e.target.tagName === 'TEXTAREA') { init(e.target); schedule(e.target); } });
  document.addEventListener('focusin', e => { if (e.target.tagName === 'TEXTAREA') { init(e.target); schedule(e.target); } });
  initIn(document.body);
  // Boxes taken out of the page (a redrawn sidebar or matrix) are no longer watched, so they can be freed
  const forget = root => {
    if (root.nodeType !== 1 || SKIP_OBSERVED.has(root.tagName) || root.isConnected) return;
    const boxes = root.tagName === 'TEXTAREA' ? [root] : (root.querySelectorAll ? [...root.querySelectorAll('textarea')] : []);
    boxes.forEach(el => { if (el._autoGrow) { visibility.unobserve(el); widths.unobserve(el); el._autoGrow = false; } });
  };
  new MutationObserver(muts => muts.forEach(m => { m.addedNodes.forEach(initIn); m.removedNodes.forEach(forget); })).observe(document.body, { childList: true, subtree: true });
  // Called by the matrix right after it builds rows, so row heights are final before the scroll position is fixed
  window.growTextareasNow = root => growMany(Array.from(root.querySelectorAll('textarea:not(.lazy-grow)')));
})();

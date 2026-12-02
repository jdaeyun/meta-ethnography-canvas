// Pure logic: no DOM, no `state`, no IndexedDB. Loaded right after core.js, so every later file can use it; the unit tests
// (tools/test/unit.test.mjs, `npm run test:unit`) load this file alone in Node. Keep it that way: what needs the page or
// the project goes in the other files, and takes what it needs from here as arguments.

// ======================= Audit actions and Appendix A selection (export.js) =======================
// Audit actions that other code reads back (row title history, Appendix A): written and matched from one place
const LOG_ACTION = { rowTitle: 'Refined 3rd Order Construct Title' };

// What kind of entry an audit entry is, written with it (recordAuditLog({ kind, targetLabel })). Appendix A decides by the kind,
// so rewording an action's text in the UI changes nothing here. The patterns further down read entries written before kinds
// existed (they stay as they are in old trails), and only those.
//   series: repeated edits of one text, shown as one line in Appendix A (its label; one series per row, or per targetLabel)
//   routine: bookkeeping, in Appendix A only when a reason was recorded with it; writeup: the Methods wording itself (Tab 4)
//   rowsKey: a key decision only when it concerns rows (clusterIds); changedKey: only when it changes an earlier judgement
/** @type {Record<string, { series?: string, routine?: boolean, writeup?: boolean, key?: boolean, rowsKey?: boolean, changedKey?: boolean }>} */
const LOG_KINDS = {
  row_title: { series: 'Row title refined' },
  step_a: { series: 'Step A translation summary revised' },
  step_b: { series: 'Step B third-order interpretation revised' },
  row_reflexive: { series: 'Reflexive note on the row revised' },
  row_team: { series: 'Team perspective on the row revised' },
  row_cerqual: { series: 'GRADE-CERQual assessment revised' },
  aim: { series: 'Research aim revised' },
  review_question: { series: 'Review question revised' },
  line_of_argument: { series: 'Line of argument revised' },
  relate_outcome: { series: 'Outcome of relating studies (Item 12) revised' },
  alternative_interpretations: { series: 'Alternative interpretations revised' },
  model_context: { series: 'Context where the model applies (Item 16) revised' },
  writeup: { writeup: true },
  memo: { key: true },
  auto_place: { key: true },
  construct_delete: { rowsKey: true },
  construct_restore: { rowsKey: true },
  judgement: { changedKey: true },
  trail_delete: { key: true },
  trail_restore: { key: true },
  undo_extraction: { routine: true },
  // Kinds of entries that were matched by category alone before (each keeps the meaning it had in Appendix A then)
  team_merge_note: { key: true },
  row_create: { key: true }, row_delete: { key: true }, row_restore: { key: true }, row_base: { key: true }, row_reread: { key: true },
  row_merge: { key: true }, row_split: { key: true }, row_undo: { key: true }, seed_choice: { key: true }, seed_confirm: { key: true },
  aspect_use: { key: true }, map_relation: { key: true }, team_model: { key: true }, peer_relations: { key: true },
  order_strategy: { key: true }, study_order: { key: true }, study_remove: { key: true }, study_restore: { key: true }, baseline_rows: { key: true },
  order_difference: { key: true }, peer_set_aside: { key: true }, peer_row_import: { key: true }, reviewer_bulk: { key: true }, peer_placement: { key: true }, project_setup: { key: true }, restore: { key: true }, integrity_repair: { key: true }, peer_row_match: { key: true },
  empty_cell: { routine: true }, // empty-cell statuses are shown in Table 2b
  undo_placement: { routine: true }
};
['quote_link', 'quote_unlink', 'order_switch', 'wrap', 'label_source', 'construct_label', 'place', 'unplace', 'passage_add', 'passage_remove', 'passage_absorb',
  'passage_split', 'within_study_link', 'within_study_unlink', 'extract_edit', 'study_overview', 'quote_delete', 'quote_restore', 'peer_import',
  'peer_logs', 'provisional_agreement', 'construct_team', 'row_reorder', 'cell_note', 'not_translated', 'subgroup', 'appraisal_answer',
  'appraisal', 'companion', 'reviewer_change'].forEach(k => { LOG_KINDS[k] = { routine: true }; });

// ---- Entries written before kinds existed: recognised by their action text ----
// Edits of one text that are shown as one line in Appendix A (family name; same row for row texts)
/** @type {[RegExp, string][]} */
const APPENDIX_EDIT_SERIES = [
  [new RegExp('^' + LOG_ACTION.rowTitle + '$'), 'Row title refined'],
  [/^Updated Step A Translation Summary for /, 'Step A translation summary revised'],
  [/^Updated Step B 3rd Order Definition & Interpretation for /, 'Step B third-order interpretation revised'],
  [/^Reflexive note on /, 'Reflexive note on the row revised'],
  [/^3rd Order Team Perspective Updated /, 'Team perspective on the row revised'],
  [/^Updated GRADE-CERQual Assessment for /, 'GRADE-CERQual assessment revised'],
  [/^Updated Phase 1 Research Aim$/, 'Research aim revised'],
  [/^Updated Review question \(Item 3\)$/, 'Review question revised'],
  [/^Updated Line of Argument Synthesis/, 'Line of argument revised'],
  [/^Updated Phase 4: Outcome of Relating Studies/, 'Outcome of relating studies (Item 12) revised'],
  [/^Updated Alternative interpretations/, 'Alternative interpretations revised'],
  [/^Updated Context where the model applies/, 'Context where the model applies (Item 16) revised']
];
function appendixSeries(l) {
  const kind = l.kind && LOG_KINDS[l.kind];
  const label = kind ? kind.series : (APPENDIX_EDIT_SERIES.find(([re]) => re.test(l.action || '')) || [])[1];
  if (!label) return null;
  // Same row by id; else by what it is about (targetLabel); entries from older versions without row ids by their action text
  return { label, key: label + '|' + ((l.clusterIds || [])[0] || l.targetLabel || l.action || '') };
}
function isMemoLog(l) { return l.kind ? l.kind === 'memo' : /^\[[^\]]+\]/.test(l.action || '') && !/^\[Reviewer-wrapped\]/.test(l.action || ''); }
// Routine bookkeeping: shown in the full trail; in Appendix A only when a reason was recorded with it
const APPENDIX_ROUTINE = [
  /^Linked 1st Order Quote/, /^Unlinked 1st Order Quote/, /^Switched (1st|2nd) Order/, /^\[Reviewer-wrapped\]/, /^Set 2nd Order label source/,
  /^Updated 2nd Order Summary Label/, /^Placed 2nd Order Construct/, /^Removed 2nd Order Construct from/,
  /^Added a further passage/, /^Recorded p\..* as a further passage/, /^Split p\..* off/, /^Recorded how two concepts relate within/, /^Removed a relationship between concepts within/,
  /^Edited the extracted text of/, /^Wrote Study Overview/, /^Revised Study Overview/, /^Deleted a 1st Order quote/, /^Restored a deleted 1st Order quote/,
  /^Imported Peer Construct from/, /^Merged \d+ audit trail entries from/, /^Recorded provisional agreement/, /^2nd Order Team Perspective Updated/,
  /^Reordered 3rd Order Theme Row/, /^Updated note on how a concept fits/, /^Noted why a 2nd Order construct was not translated/,
  /^Set subgroup for/, /^Appraisal \(/, /^Updated Critical Appraisal/, /^(Linked|Unlinked) .* companion paper/,
  /^Changed the reviewer attributed to an item/
];
// Write-up wording of the Methods (Tab 4 fields) is the Methods text itself, not a decision
const APPENDIX_WRITEUP = /^Updated (Reading & extraction process|Extracted from|Units of synthesis|Working definitions|Translation process|Quality appraisal policy|How appraisal was used|Process of relating studies|Studies synthesized into the line of argument)/;
function isKeyDecisionLog(l) {
  if ((l.rationale || '').trim()) return true;
  if (isMemoLog(l)) return true;
  const a = l.action || '';
  const kind = l.kind && LOG_KINDS[l.kind];
  if (kind) {
    if (kind.routine || kind.writeup) return false;
    // Deleting / restoring a construct is part of the reading; it is a decision about the synthesis when it was placed in a row
    if (kind.rowsKey) return (l.clusterIds || []).length > 0;
    // A first judgement of a placement is shown in Tables 2 / 2b: only a CHANGED judgement is a decision here
    if (kind.changedKey) return !/Not yet judged/.test(l.fromVal || '');
    if (kind.key || kind.series) return true;
  } else {
    // Undoing a key decision (a row merge / split, a removed row or study) is itself key; undoing an extraction step is not
    if (/^Undid: /.test(a) && l.category === 'reading_extraction') return false; // undoing a passage step is routine like the step
    if (/^Restored a deleted 2nd Order construct/.test(a)) return (l.clusterIds || []).length > 0;
    // Older trails logged several drawer fields in one entry ("Updated A / B / C"): leave it out only if every part is write-up wording
    if (/^Updated /.test(a) && a.slice(8).split(' / ').every(part => APPENDIX_WRITEUP.test('Updated ' + part))) return false;
    if (APPENDIX_ROUTINE.some(re => re.test(a))) return false;
    if (/^Judged construct as /.test(a)) return !/Not yet judged/.test(l.fromVal || '');
    if (/^Deleted a 2nd Order construct/.test(a)) return (l.clusterIds || []).length > 0;
  }
  // By category, for entries of any age (an entry with a kind that says nothing above, or none)
  const isAutoPlace = l.kind ? l.kind === 'auto_place' : /^Auto-placed/.test(a);
  const isOutcome = l.kind ? l.kind === 'relate_outcome' : /^Updated Phase 4/.test(a);
  if (l.category === 'linking' || (l.category === 'matrix_mapping' && !isAutoPlace)) return false;
  if (l.category === 'context_appraisal') return false; // reported per study in Table 1 / 1b
  if (l.category === 'relating_studies' && !isOutcome) return false; // empty-cell statuses are shown in Table 2b
  return true;
}

// ======================= Project files (core.js: upgradeProjectData) =======================
// A project file can come from someone else (Compare) or be edited by hand: keys that would change an object's prototype
// are removed at every depth, and records that are not objects with an id are left out (counted in data._droppedRecords).
function sanitizeProjectData(data) {
  if (!data || typeof data !== 'object') return data;
  const strip = v => {
    if (Array.isArray(v)) { v.forEach(strip); return v; }
    if (v && typeof v === 'object' && !(v instanceof ArrayBuffer)) {
      ['__proto__', 'constructor', 'prototype'].forEach(k => { if (Object.prototype.hasOwnProperty.call(v, k)) delete v[k]; });
      Object.keys(v).forEach(k => strip(v[k]));
    }
    return v;
  };
  strip(data);
  // Ids are compared with the keys of plain objects (a construct's per-row fields, a row's empty-cell records): a number
  // becomes its text, everywhere it names a study, a row or a construct, so 5 and "5" name one record
  const asKey = v => (typeof v === 'number' && Number.isFinite(v) ? String(v) : v);
  const keyList = v => (Array.isArray(v) ? v.map(asKey) : v);
  const isObj = v => !!v && typeof v === 'object' && !Array.isArray(v);
  // The name of something every object has ("toString", "constructor"…) is not an id: `id in map` would hold for it anywhere
  // ('prototype' too: the keys stripped above, so a map keyed by such an id would lose its entry)
  const protoName = id => typeof id === 'string' && (id === '__proto__' || id === 'prototype' || Object.prototype.hasOwnProperty.call(Object.prototype, id));
  let dropped = 0;
  ['docs', 'annotations', 'clusters', 'logs'].forEach(k => {
    if (!Array.isArray(data[k])) return;
    const seen = new Set();
    // A usable key: a non-empty string or a finite number ('' or NaN would be refused by the database part way through);
    // a record whose id came already is left out (the first one stays), as two records cannot share one key
    const ok = data[k].filter(r => {
      if (!isObj(r) || !(typeof r.id === 'string' ? r.id.trim().length > 0 : Number.isFinite(r.id))) return false;
      r.id = asKey(r.id); // (an entry's id is looked up as text in the Audit Trail too)
      if (protoName(r.id) || seen.has(r.id)) return false;
      seen.add(r.id);
      return true;
    });
    dropped += data[k].length - ok.length;
    data[k] = ok;
  });
  const list = k => (Array.isArray(data[k]) ? data[k] : []); // (a file whose lists are not lists is refused later, as invalid)
  // Lists of records hold records (a null in one would stop the app where it is read); maps keyed by id are maps, not lists
  const records = v => (Array.isArray(v) ? v.filter(isObj) : v);
  const mapOf = (r, k) => { if (k in r && !isObj(r[k])) r[k] = {}; };
  list('annotations').forEach(a => {
    ['docId', 'clusterIds', 'parentIds'].forEach(k => { if (k in a) a[k] = k === 'docId' ? asKey(a[k]) : keyList(a[k]); });
    if ('passages' in a) a.passages = records(a.passages);
    // A construct absorbed as a passage keeps a copy of itself, with its own ids
    (Array.isArray(a.passages) ? a.passages : []).forEach(p => {
      const snap = isObj(p.absorbed) && isObj(p.absorbed.snapshot) ? p.absorbed.snapshot : null;
      if (!snap) return;
      ['id', 'docId'].forEach(k => { if (k in snap) snap[k] = asKey(snap[k]); });
      if ('clusterIds' in snap) snap.clusterIds = keyList(snap.clusterIds);
    });
    ['clusterRelations', 'clusterComments', 'aspectUsedInLoa'].forEach(k => mapOf(a, k));
  });
  list('clusters').forEach(c => {
    mapOf(c, 'cellStatus');
    if ('historyFrom' in c) c.historyFrom = keyList(c.historyFrom);
    if (isObj(c.baselineChange)) ['fromDocId', 'toDocId'].forEach(k => { if (k in c.baselineChange) c.baselineChange[k] = asKey(c.baselineChange[k]); });
  });
  list('docs').forEach(d => { if ('conceptLinks' in d) d.conceptLinks = records(d.conceptLinks); mapOf(d, 'appraisalItems'); mapOf(d, 'appraisalSummary'); });
  if (isObj(data.loa)) ['links', 'teamModels', 'peerSetAside'].forEach(k => { if (k in data.loa) data.loa[k] = records(data.loa[k]); });
  list('clusters').forEach(c => { if ('baseDocId' in c) c.baseDocId = asKey(c.baseDocId); if ('seededFromId' in c) c.seededFromId = asKey(c.seededFromId); });
  list('docs').forEach(d => {
    if ('companionOf' in d) d.companionOf = asKey(d.companionOf);
    if (Array.isArray(d.conceptLinks)) d.conceptLinks.forEach(l => { if (isObj(l)) { l.from = asKey(l.from); l.to = asKey(l.to); } });
  });
  list('logs').forEach(l => { if ('clusterIds' in l) l.clusterIds = keyList(l.clusterIds); });
  if (isObj(data.loa)) {
    if ('baselineDocId' in data.loa) data.loa.baselineDocId = asKey(data.loa.baselineDocId);
    if (Array.isArray(data.loa.links)) data.loa.links.forEach(l => { if (isObj(l)) { l.from = asKey(l.from); l.to = asKey(l.to); } });
  }
  if (dropped) data._droppedRecords = dropped;
  return data;
}

// ======================= The project's consistency rules (checked in the tests; nothing here changes data) =======================
// A 2nd Order construct's per-row fields (keyed by 3rd Order row id), besides its clusterIds
const ANNOTATION_ROW_FIELDS = ['clusterRelations', 'clusterComments', 'aspectUsedInLoa'];

// Every rule the project's records must keep, in one place. Returns the violations ([] = consistent): { rule, id, detail }.
// Run after each step of the smoke tests (and available in the browser console), so a record left pointing at something that
// is gone is caught where it is made, not later in an export.
/** @param {{ docs?: any[], annotations?: any[], clusters?: any[], loa?: Record<string, any> }} project */
function checkInvariants({ docs = [], annotations = [], clusters = [], loa = {} }) {
  const out = [];
  const bad = (rule, id, detail) => out.push({ rule, id, detail });
  const docIds = new Set(docs.map(d => d.id)), rowIds = new Set(clusters.map(c => c.id));
  const secs = annotations.filter(a => a.type === 'second_order');
  const secById = new Map(secs.map(a => [a.id, a]));
  /** @type {[string, any[]][]} */ ([['docs', docs], ['annotations', annotations], ['clusters', clusters]]).forEach(([store, list]) => {
    const seen = new Set();
    list.forEach(r => { if (seen.has(r.id)) bad('unique-id', r.id, `${store}: the id is used twice`); seen.add(r.id); });
  });
  annotations.forEach(a => {
    if (!docIds.has(a.docId)) bad('annotation-study', a.id, `its study ${a.docId} is not in the project`);
    if (a.type === 'second_order') {
      const ids = Array.isArray(a.clusterIds) ? a.clusterIds : [];
      if (new Set(ids).size !== ids.length) bad('row-once', a.id, 'placed in the same row twice');
      ids.forEach(id => { if (!rowIds.has(id)) bad('row-exists', a.id, `placed in row ${id}, which is not in the project`); });
      ANNOTATION_ROW_FIELDS.forEach(k => Object.keys(a[k] || {}).forEach(id => {
        if (!ids.includes(id)) bad('row-fields-in-rows', a.id, `${k} for row ${id}, where it is not placed`);
      }));
      // The line-of-argument mark goes with a ◇ judgement in that row
      Object.keys(a.aspectUsedInLoa || {}).forEach(id => {
        if (a.aspectUsedInLoa[id] && (a.clusterRelations || {})[id] !== 'other_aspect') bad('aspect-mark', a.id, `marked as used by the line of argument in row ${id}, where it is not judged ◇ Different aspect`);
      });
    } else if (a.type === 'first_order') {
      if ((a.clusterIds || []).length) bad('quote-shape', a.id, 'a quote placed in a row');
      if ((a.passages || []).length) bad('quote-shape', a.id, 'a quote with passages');
      ANNOTATION_ROW_FIELDS.forEach(k => { if (Object.keys(a[k] || {}).length) bad('quote-shape', a.id, `a quote with ${k}`); });
      (a.parentIds || []).forEach(pid => {
        const p = secById.get(pid);
        if (!p) bad('quote-parent', a.id, `linked to construct ${pid}, which is not in the project`);
        else if (p.docId !== a.docId) bad('quote-parent', a.id, `linked to construct ${pid} of another study`);
      });
    }
  });
  clusters.forEach(c => {
    Object.keys(c.cellStatus || {}).forEach(docId => {
      if (!docIds.has(docId)) bad('cell-status-study', c.id, `an empty-cell record for study ${docId}, which is not in the project`);
      if (secs.some(a => a.docId === docId && (a.clusterIds || []).includes(c.id))) bad('cell-status-with-card', c.id, `an empty-cell record for study ${docId}, which has a construct in the row`);
    });
  });
  (Array.isArray(loa.links) ? loa.links : []).forEach(l => {
    if (!rowIds.has(l.from) || !rowIds.has(l.to)) bad('map-link', l.id, `a map relation to a row not in the project (${l.from} → ${l.to})`);
  });
  docs.forEach(d => {
    if (d.companionOf && (d.companionOf === d.id || !docIds.has(d.companionOf))) bad('companion', d.id, `"same primary study as" ${d.companionOf}, not another study here`);
    // A construct absorbed as a passage keeps its relationships under its id (they come back when it is split off)
    const own = new Set(secs.filter(a => a.docId === d.id).flatMap(a => [a.id, ...(a.passages || []).map(p => p.absorbed && p.absorbed.snapshot && p.absorbed.snapshot.id).filter(Boolean)]));
    (Array.isArray(d.conceptLinks) ? d.conceptLinks : []).forEach(l => {
      if (!own.has(l.from) || !own.has(l.to)) bad('concept-link', d.id, `a within-study relationship to a construct not in this study (${l.from} → ${l.to})`);
    });
  });
  return out;
}

// A write of one record, as dbBatch / commitOps take it (core.js): [{ store, put: record } | { store, del: key }]
/** @typedef {{ store: string, put?: any, del?: any }} DbOp */

// ======================= The reference graph: every field that names another record =======================
// The fields that point at a study, a 3rd Order row or a construct, in one place. A path that renames ids (backup merge,
// Compare) or removes a record (delete a study / a row, merge rows) goes through the functions below, so a new reference
// field is added here once and every such path follows it:
//   names a study:     annotation.docId; doc.companionOf; row.baseDocId, the keys of row.cellStatus,
//                      row.baselineChange.fromDocId / toDocId; loa.baselineDocId
//   names a row:       a construct's clusterIds and the keys of each of its ANNOTATION_ROW_FIELDS; loa.links from / to
//   names a construct: a quote's parentIds (dropGoneLinks, core.js); doc.conceptLinks from / to; row.seededFromId
//   (working fields of Compare that name the OTHER reviewer's ids: _peerParentIds, _peerRows, doc._peerConceptLinks)
// Kept on purpose when what they name is removed (history, or what Undo brings back): a row's baseDocId and baselineChange
// (which rows a removed study #1 established), row.historyFrom, row.seededFromId, a log entry's clusterIds, and
// loa.mapPositions (a deleted row's box goes back to where it was dragged when Undo brings the row back).
const mapRefId = (id, toLocal) => (id ? toLocal(id) || id : id);

// ---- Study ids from another file (backup.js merge, compare.js) ----
// Another reviewer's file, or a backup, can call a study by another id. toLocal(id) gives this project's id (or nothing: the
// id stays as it is). Each function returns a new record; an empty id stays as is.
// A row: its base (◆), its empty-cell records (keyed by study) and the re-reading note after study #1 changed
function remapRowDocIds(row, toLocal) {
  const out = { ...row };
  if ('baseDocId' in out) out.baseDocId = mapRefId(out.baseDocId, toLocal);
  if (isPlainObject(out.cellStatus)) {
    const cs = {};
    Object.keys(out.cellStatus).forEach(id => { cs[mapRefId(id, toLocal)] = out.cellStatus[id]; });
    out.cellStatus = cs;
  }
  if (isPlainObject(out.baselineChange)) {
    out.baselineChange = { ...out.baselineChange, fromDocId: mapRefId(out.baselineChange.fromDocId, toLocal), toDocId: mapRefId(out.baselineChange.toDocId, toLocal) };
  }
  return out;
}
// A study: the study it reports the same primary study as
function remapDocRecord(doc, toLocal) {
  const out = { ...doc };
  if (out.companionOf) out.companionOf = mapRefId(out.companionOf, toLocal);
  return out;
}
// Every study id in a project-shaped object ({ docs, annotations, clusters, loa }; absent parts stay absent)
/** @param {{ docs?: any[], annotations?: any[], clusters?: any[], loa?: any }} project @param {(id: string) => any} toLocal */
function remapDocIds(project, toLocal) {
  const each = (list, f) => (Array.isArray(list) ? list.map(r => (isPlainObject(r) ? f(r) : r)) : list);
  const out = { ...project };
  if ('docs' in project) out.docs = each(project.docs, d => remapDocRecord(d, toLocal));
  // (a construct absorbed as a passage keeps a copy of itself, which names its study too)
  const passagesOf = a => (Array.isArray(a.passages) ? { passages: a.passages.map(p => (isPlainObject(p) && isPlainObject(p.absorbed) && isPlainObject(p.absorbed.snapshot)
    ? { ...p, absorbed: { ...p.absorbed, snapshot: { ...p.absorbed.snapshot, docId: mapRefId(p.absorbed.snapshot.docId, toLocal) } } } : p)) } : {});
  if ('annotations' in project) out.annotations = each(project.annotations, a => ({ ...a, docId: mapRefId(a.docId, toLocal), ...passagesOf(a) }));
  if ('clusters' in project) out.clusters = each(project.clusters, c => remapRowDocIds(c, toLocal));
  if (isPlainObject(project.loa) && 'baselineDocId' in project.loa) out.loa = { ...project.loa, baselineDocId: mapRefId(project.loa.baselineDocId, toLocal) };
  return out;
}

// ---- A study is removed (studies-pdf.js) ----
// What else names it, as new records to write ([{ store, put }]), and what they had there (for Undo): its empty-cell records in
// rows and "same primary study as" of other studies. (Its own constructs and quotes go with it; a row's ◆ base is kept, see
// above; study #1 is worked out again by checkBaselineChange.)
/** @param {{ docs?: any[], clusters?: any[] }} project @param {string} docId */
function purgeDocRefs({ docs = [], clusters = [] }, docId) {
  /** @type {DbOp[]} */ const ops = [];
  const cellStatus = [], companions = [];
  clusters.forEach(c => {
    if (!isPlainObject(c.cellStatus) || !(docId in c.cellStatus)) return;
    cellStatus.push({ id: c.id, v: c.cellStatus[docId] });
    const cs = { ...c.cellStatus };
    delete cs[docId];
    ops.push({ store: 'clusters', put: { ...c, cellStatus: cs } });
  });
  docs.forEach(d => {
    if (d.id === docId || d.companionOf !== docId) return;
    companions.push(d.id);
    ops.push({ store: 'docs', put: { ...d, companionOf: '' } });
  });
  return { ops, cellStatus, companions };
}
// A study's links that name what is not here (a study added from another file): "same primary study as" a study that is not
// in the project, or itself. Returns a new record.
/** @param {any} doc @param {Set<string>} docIds */
function dropGoneDocRefs(doc, docIds) {
  const out = { ...doc };
  if (out.companionOf && (out.companionOf === out.id || !docIds.has(out.companionOf))) out.companionOf = '';
  return out;
}

// ---- Within-study relationships of a study added from another reviewer's file (compare.js) ----
// A study added in Compare (a stub: none of its constructs are here yet) would bring the other reviewer's within-study
// relationships pointing at constructs that are not here. They wait aside (_peerConceptLinks: an optional working field, ignored
// where absent, like _peerParentIds / _peerRows) and each one joins the study's relationships once both its constructs have
// been imported. A waiting link keeps the peer's ids in from / to and, once known, the local ones in fromLocal / toLocal.
/** @param {any} doc */
function setAsideConceptLinks(doc) {
  const out = { ...doc };
  const links = (Array.isArray(doc.conceptLinks) ? doc.conceptLinks : []).filter(l => l && l.from && l.to);
  out.conceptLinks = [];
  if (links.length) out._peerConceptLinks = links.map(l => ({ ...l })); else delete out._peerConceptLinks;
  return out;
}
// The peer's construct peerId is now here as localId: its waiting links learn the local id; a link whose two constructs are both
// here joins the study's relationships. Returns a new record, or null when nothing changed.
/** @param {any} doc @param {string} peerId @param {string} localId */
function attachWaitingConceptLinks(doc, peerId, localId) {
  const waiting = Array.isArray(doc._peerConceptLinks) ? doc._peerConceptLinks : [];
  if (!waiting.some(l => l.from === peerId || l.to === peerId)) return null;
  const out = { ...doc, conceptLinks: [...(Array.isArray(doc.conceptLinks) ? doc.conceptLinks : [])] };
  const ids = new Set(out.conceptLinks.map(l => l.id));
  const still = [];
  waiting.forEach(w0 => {
    const w = { ...w0 };
    if (w.from === peerId) w.fromLocal = localId;
    if (w.to === peerId) w.toLocal = localId;
    if (!w.fromLocal || !w.toLocal) { still.push(w); return; }
    const { fromLocal, toLocal, ...link } = w;
    link.from = fromLocal; link.to = toLocal;
    if (!link.id || ids.has(link.id)) link.id = 'cl_' + fromLocal + '_' + toLocal + '_' + (link.type || 'link');
    if (out.conceptLinks.some(l => l.from === link.from && l.to === link.to && l.type === link.type)) return; // drawn here already
    ids.add(link.id);
    out.conceptLinks.push(link);
  });
  if (still.length) out._peerConceptLinks = still; else delete out._peerConceptLinks;
  return out;
}

// ---- A 3rd Order row is removed (matrix.js) or merged into another ----
// Every construct placed in it (or still carrying a per-row field of it) is taken out with all it had there, and its
// concept-map relations go. Returns new records to write ([{ store, put }]) and what Undo needs to put it back:
// assignedSecIds (the constructs placed in it), perRow (what each had there), removedLinks. loa: the model after it.
/** @param {{ annotations?: any[], loa?: any }} project @param {string} rowId */
function purgeClusterRefs({ annotations = [], loa = {} }, rowId) {
  /** @type {DbOp[]} */ const ops = [];
  const assignedSecIds = [], perRow = {};
  annotations.forEach(a => {
    if (!a || a.type !== 'second_order') return;
    const placed = Array.isArray(a.clusterIds) && a.clusterIds.includes(rowId);
    if (!placed && !ANNOTATION_ROW_FIELDS.some(k => isPlainObject(a[k]) && rowId in a[k])) return;
    const copy = { ...a };
    perRow[a.id] = takeOutOfRow(copy, rowId); // (copies the fields it changes: the record in memory is not touched)
    if (placed) assignedSecIds.push(a.id);
    ops.push({ store: 'annotations', put: copy });
  });
  const links = Array.isArray(loa.links) ? loa.links : [];
  const removedLinks = links.filter(l => l && (l.from === rowId || l.to === rowId));
  const nextLoa = removedLinks.length ? { ...loa, links: links.filter(l => !removedLinks.includes(l)) } : loa;
  if (removedLinks.length) ops.push({ store: 'meta', put: nextLoa });
  return { ops, assignedSecIds, perRow, removedLinks, loa: nextLoa };
}
// Deleting a row: purgeClusterRefs, the row's deletion, and every other row numbered by its place in the list (rows can share
// a number, e.g. one brought back by an Undo after others were renumbered). The deleted row's place stays free, and row is the
// record as Undo should bring it back (with that place as its number), so Undo puts it back exactly where it was.
/** @param {any} project @param {string} rowId */
function rowDeletionOps(project, rowId) {
  const purge = purgeClusterRefs(project, rowId);
  const list = project.clusters || [];
  const at = list.findIndex(c => c.id === rowId);
  /** @type {{ store: string, put?: any, del?: any }[]} */ const ops = [...purge.ops];
  list.forEach((c, i) => { if (c.id !== rowId && c.order !== i) ops.push({ store: 'clusters', put: { ...c, order: i } }); });
  ops.push({ store: 'clusters', del: rowId });
  return { ...purge, ops, row: at >= 0 ? { ...list[at], order: at } : null };
}
// Concept-map relations when row srcId is merged into tgtId: they follow the row; a relation of the two rows to each other, or
// one that becomes a duplicate, is dropped (for a relation without direction, A–C and C–A are the same relation)
/** @param {any[]} links @param {string} srcId @param {string} tgtId */
function moveRowLinks(links, srcId, tgtId) {
  const seen = new Set(), out = [];
  (Array.isArray(links) ? links : []).forEach(l => {
    const n = { ...l, from: l.from === srcId ? tgtId : l.from, to: l.to === srcId ? tgtId : l.to };
    const pair = isDirectedLink(n.type) ? n.from + '|' + n.to : [n.from, n.to].sort().join('|');
    const key = pair + '|' + n.type;
    if (n.from !== n.to && !seen.has(key)) { seen.add(key); out.push(n); }
  });
  return out;
}
// Concept-map relations between rows that are all here (e.g. taken from a backup whose rows were not all merged)
/** @param {any[]} links @param {Set<string>} rowIds */
function liveRowLinks(links, rowIds) {
  return (Array.isArray(links) ? links : []).filter(l => l && rowIds.has(l.from) && rowIds.has(l.to));
}

// ---- A construct and a row: the one place that changes a construct's membership of a row ----
// A construct's place in a row is clusterIds plus one value per row in each of ANNOTATION_ROW_FIELDS (judgement, cell note,
// line-of-argument mark). Every code path that puts a construct into a row, takes it out, or records / restores what it had
// there goes through these three, so no field is forgotten (the source of many earlier bugs).
// What the construct has in the row: { clusterRelations?, clusterComments?, aspectUsedInLoa? } (only the fields it has)
function rowFieldsOf(a, rowId) {
  const out = {};
  ANNOTATION_ROW_FIELDS.forEach(k => { if (a[k] && typeof a[k] === 'object' && rowId in a[k]) out[k] = a[k][rowId]; });
  return out;
}
// Out of the row, with everything it had there. Returns what it had (rowFieldsOf), e.g. for Undo.
function takeOutOfRow(a, rowId) {
  const had = rowFieldsOf(a, rowId);
  if (Array.isArray(a.clusterIds)) a.clusterIds = a.clusterIds.filter(id => id !== rowId);
  ANNOTATION_ROW_FIELDS.forEach(k => { if (a[k] && typeof a[k] === 'object' && rowId in a[k]) { a[k] = { ...a[k] }; delete a[k][rowId]; } });
  return had;
}
// Into the row, with exactly the given fields: anything left there from an earlier placement does not come back (a new
// placement starts unjudged). What it changes in the row itself (base, empty-cell note): placementOpsFor.
function putIntoRow(a, rowId, fields = {}) {
  // (a new array: the list may be shared with the record in memory, which must not change before the write is made)
  const ids = Array.isArray(a.clusterIds) ? a.clusterIds : [];
  a.clusterIds = ids.includes(rowId) ? [...ids] : [...ids, rowId];
  ANNOTATION_ROW_FIELDS.forEach(k => {
    const has = a[k] && typeof a[k] === 'object' && rowId in a[k];
    if (k in fields && fields[k] !== undefined) a[k] = { ...(a[k] || {}), [rowId]: fields[k] };
    else if (has) { a[k] = { ...a[k] }; delete a[k][rowId]; }
  });
  return a;
}


// ======================= Applying written ops to a project in memory (core.js commitOps; the scenario tests) =======================
// The same ops dbBatch wrote, applied to a project object ({ docs, annotations, clusters, logs, loa }): a record already there
// under its id stays the same object (its content is replaced, so a view holding it sees the change), a new one is appended,
// a deleted one leaves its list. 'meta' / 'loa_main' replaces project.loa; pdf_binaries are not kept in memory.
const STORE_LIST = { docs: 'docs', annotations: 'annotations', clusters: 'clusters', logs: 'logs' };
/** @param {any} project @param {{ store: string, put?: any, del?: any }[]} ops */
function applyOps(project, ops) {
  const gone = {}, index = {};
  let logsAdded = false;
  const indexOf = key => index[key] || (index[key] = new Map((project[key] || []).map((r, i) => [r && r.id, i])));
  for (const o of ops) {
    if (o.store === 'meta') {
      if (!('del' in o) && o.put && o.put.id === 'loa_main' && project.loa !== o.put) project.loa = o.put;
      continue;
    }
    const key = STORE_LIST[o.store];
    if (!key) continue;
    if (!Array.isArray(project[key])) project[key] = [];
    if ('del' in o) { (gone[key] = gone[key] || new Set()).add(o.del); continue; }
    const rec = o.put;
    if (gone[key]) gone[key].delete(rec.id); // deleted and written again in one batch: it stays
    const at = indexOf(key).get(rec.id);
    if (at === undefined) {
      index[key].set(rec.id, project[key].length);
      project[key].push(rec);
      if (key === 'logs') logsAdded = true;
    } else if (project[key][at] !== rec) {
      const cur = project[key][at];
      Object.keys(cur).forEach(k => { if (!(k in rec)) delete cur[k]; });
      Object.assign(cur, rec);
    }
  }
  Object.keys(gone).forEach(key => { if (gone[key].size) project[key] = project[key].filter(r => !gone[key].has(r && r.id)); });
  if (logsAdded) project.logs.sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0)); // newest first, as at startup
  return project;
}

// ======================= A construct in a row, read from a project (core.js reads `state` through these) =======================
// How a study's construct relates to a row it was placed in ('baseline' = the study that established the row, ◆)
const CELL_RELATIONS = ['unjudged', 'reciprocal', 'refutational', 'other_aspect'];
/** @param {any} project @param {any} row */
function rowBaseIn(project, row) {
  const id = row && row.baseDocId;
  return id && (project.docs || []).some(d => d.id === id) ? id : null;
}
/** @param {any} project @param {any} sec @param {string} rowId */
function relationIn(project, sec, rowId) {
  const b = rowBaseIn(project, (project.clusters || []).find(c => c && c.id === rowId));
  if (b && sec.docId === b) return 'baseline';
  const r = sec.clusterRelations && sec.clusterRelations[rowId];
  return CELL_RELATIONS.includes(r) ? r : 'unjudged';
}
/** @param {any} project @param {string} rowId */
function rowSecsIn(project, rowId) {
  return (project.annotations || []).filter(a => a && a.type === 'second_order' && (a.clusterIds || []).includes(rowId));
}
// A construct of study docId is in the row: a row whose base is not set yet ('') takes that study's, and the study's
// empty-cell record there ("— not addressed" / "◇ different aspect") no longer applies. Changes the row given; true if it did.
/** @param {any} row @param {string} docId */
function applyPlacementToRow(row, docId) {
  let ch = false;
  if (row.baseDocId === '') { row.baseDocId = docId; ch = true; }
  if (row.cellStatus && row.cellStatus[docId]) { row.cellStatus = { ...row.cellStatus }; delete row.cellStatus[docId]; ch = true; }
  return ch;
}

// What placing constructs does in their rows, as copies of the rows it changes ([{ store, put }], each row once): the
// constructs given as they will be written. Nothing in the project is changed: every path that places a construct (placing,
// Compare import, split off a passage, Undo through tidyRefsOps) writes these with it.
/** @param {any} project @param {any[]} annos */
function placementOpsFor(project, annos) {
  const rows = new Map();
  annos.forEach(a => {
    if (!a || a.type !== 'second_order') return;
    (a.clusterIds || []).forEach(id => {
      const row = rows.get(id) || (project.clusters || []).find(c => c.id === id);
      if (!row) return;
      const copy = rows.has(id) ? row : { ...row };
      if (applyPlacementToRow(copy, a.docId) || rows.has(id)) rows.set(id, copy);
    });
  });
  return [...rows.values()].map(r => ({ store: 'clusters', put: r }));
}

// ======================= What a write changed, for the one redraw after it (core.js commitOps → app.js redrawAfterWrites) ========
// Worked out from the ops before they are applied, so a construct that leaves a row names that row too. rows: the 3rd order
// rows whose content changes; docs: the studies whose records or constructs change (studies: whose own record); structure: rows or studies added,
// removed or put in another order (the matrix is laid out again, not row by row); loa / logs: the project record, the trail.
/** @param {any} project @param {DbOp[]} ops */
function affectedByOps(project, ops) {
  const out = { rows: new Set(), docs: new Set(), studies: new Set(), annotations: new Set(), structure: false, loa: false, logs: false };
  const rowsOf = a => (a && Array.isArray(a.clusterIds) ? a.clusterIds : []);
  const find = (list, id) => (list || []).find(r => r && r.id === id) || null;
  for (const o of ops) {
    const id = 'del' in o ? o.del : (o.put && (o.store === 'meta' ? 'loa_main' : o.put.id));
    if (o.store === 'meta') { out.loa = true; continue; }
    if (o.store === 'logs') { out.logs = true; continue; }
    if (o.store === 'annotations') {
      out.annotations.add(id);
      const cur = find(project.annotations, id), next = 'del' in o ? null : o.put;
      [cur, next].forEach(a => {
        if (!a) return;
        out.docs.add(a.docId); rowsOf(a).forEach(r => out.rows.add(r));
        // A quote shows in the rows of the constructs it is linked to (before and after the write)
        (Array.isArray(a.parentIds) ? a.parentIds : []).forEach(pid => rowsOf(find(project.annotations, pid)).forEach(r => out.rows.add(r)));
      });
      continue;
    }
    if (o.store === 'clusters') {
      out.rows.add(id);
      const cur = find(project.clusters, id);
      if (!cur || 'del' in o || (o.put && cur.order !== o.put.order)) out.structure = true;
      continue;
    }
    if (o.store === 'docs') {
      out.docs.add(id); out.studies.add(id);
      const cur = find(project.docs, id);
      if (!cur || 'del' in o || (o.put && (cur.order !== o.put.order || cur.hidden !== o.put.hidden))) out.structure = true;
    }
  }
  return out;
}

// ======================= Undo of a change: put back what it changed that is still as it left it =======================
// Most undoable operations are recorded as a change: each record they touched, as it was before (null = it did not exist)
// and as they left it (null = they deleted it). Undo works out the way back from those two against the project as it is
// now, so nothing has to be written per operation, and a new field is covered without touching Undo:
//  - a record the operation made is deleted; one it deleted comes back (unless it is back already);
//  - a field the operation changed goes back if it is still as the operation left it; if it was changed since, the later
//    change is kept and named (kept). Objects are compared key by key (a construct's judgement in one row, an empty-cell
//    record of one study), lists of ids or of records with an id as sets (what the operation added is taken out, what it
//    removed is put back; what was added since stays).
// What comes back is then tidied against the project as it is now (tidyRefsOps): nothing returns pointing at a row, a
// construct or a study deleted in the meantime. (Row merge / split and study deletion keep their own Undo: they renumber
// rows / studies, carry later work over between rows, and bring back a PDF.)
const deepCopy = o => (o === undefined ? undefined : JSON.parse(JSON.stringify(o)));
/** @param {any} project @param {string} store @param {any} id */
function recordOf(project, store, id) {
  if (store === 'meta') return id === 'loa_main' ? project.loa : undefined;
  const list = project[STORE_LIST[store]];
  return Array.isArray(list) ? list.find(r => r && r.id === id) : undefined;
}
const sameValue = (x, y) => (x === undefined || y === undefined ? x === y : stableJson(x) === stableJson(y));
const setItemKey = x => (isPlainObject(x) ? 'id:' + x.id : 'v:' + stableJson(x));
const isSetLike = list => list.every(x => x === null || typeof x !== 'object' || (isPlainObject(x) && x.id !== undefined && x.id !== null));
function revertValue(cur, before, after, path, kept) {
  if (sameValue(before, after)) return cur;           // not changed by the operation
  if (sameValue(cur, after)) return deepCopy(before); // not changed since
  const objOrNone = v => v === undefined || isPlainObject(v);
  if (isPlainObject(cur) && objOrNone(before) && objOrNone(after)) {
    const b = before || {}, a = after || {}, out = { ...cur };
    new Set([...Object.keys(b), ...Object.keys(a), ...Object.keys(cur)]).forEach(k => {
      const v = revertValue(cur[k], b[k], a[k], path + '.' + k, kept);
      if (v === undefined) delete out[k]; else out[k] = v;
    });
    return before === undefined && !Object.keys(out).length ? undefined : out;
  }
  const listOrNone = v => v === undefined || Array.isArray(v);
  if (Array.isArray(cur) && listOrNone(before) && listOrNone(after) && isSetLike([...cur, ...(before || []), ...(after || [])])) {
    const b = before || [], a = after || [];
    const bBy = new Map(b.map(x => [setItemKey(x), x])), aBy = new Map(a.map(x => [setItemKey(x), x]));
    const out = cur.filter(x => { const k = setItemKey(x); return !(aBy.has(k) && !bBy.has(k)); }) // what it added goes
      .map(x => { const k = setItemKey(x); return bBy.has(k) && aBy.has(k) && sameValue(x, aBy.get(k)) ? deepCopy(bBy.get(k)) : x; });
    const have = new Set(out.map(setItemKey));
    b.forEach(x => { const k = setItemKey(x); if (!aBy.has(k) && !have.has(k)) { out.push(deepCopy(x)); have.add(k); } }); // what it removed comes back
    // Nothing else changed since: exactly as before (in its order)
    if (out.length === b.length && out.every(x => bBy.has(setItemKey(x)) && sameValue(x, bBy.get(setItemKey(x))))) return deepCopy(b);
    return out;
  }
  kept.push(path);
  return cur;
}
// Returns the ops that undo the change, and what was kept because it was changed since ([{ store, id, path }];
// path '' = the whole record).
/** @param {{ records: { store: string, id: any, before: any, after: any }[] }} change @param {any} project */
function revertChange(change, project) {
  /** @type {{ store: string, put?: any, del?: any }[]} */ const ops = [];
  const kept = [];
  for (const r of change.records || []) {
    const cur = recordOf(project, r.store, r.id);
    if (r.before == null && r.after == null) continue;
    if (r.before == null) { if (cur) ops.push({ store: r.store, del: r.id }); continue; } // made by the operation
    if (r.after == null) { // deleted by the operation
      if (!cur) ops.push({ store: r.store, put: deepCopy(r.before) });
      else kept.push({ store: r.store, id: r.id, path: '' });
      continue;
    }
    if (!cur) { kept.push({ store: r.store, id: r.id, path: '' }); continue; } // deleted since: stays deleted
    const paths = [];
    const next = revertValue(cur, r.before, r.after, '', paths);
    if (!sameValue(next, cur)) ops.push({ store: r.store, put: next });
    paths.forEach(p => kept.push({ store: r.store, id: r.id, path: p.slice(1) }));
  }
  return { ops, kept };
}

// The ops, made consistent with the project they are written into (Undo, anything that brings records back): a construct
// keeps only placements in rows that exist (and per-row fields only for those); a quote keeps links only to constructs of its
// own study and has no place in rows; a construct or quote of a study that is not here is not written; a study keeps "same
// primary study as" only for another study here, and within-study relationships only between its own constructs; the
// model's map relations only between rows here; a row has no empty-cell record for a study with a construct in it; and a
// construct placed in a row does there what placing does (applyPlacementToRow).
// The records written are checked; when the ops also delete something, every record of the project is, so nothing is left
// pointing at what they delete (a quote linked since to a construct the Undo takes away, a relationship drawn to it…).
// Returns { ops, dropped } (dropped: what was not brought back or was let go, in words).
/** @param {any} project @param {{ store: string, put?: any, del?: any }[]} ops */
function tidyRefsOps(project, ops) {
  const maps = {};
  ['docs', 'annotations', 'clusters'].forEach(k => { maps[k] = new Map((project[k] || []).map(r => [r.id, r])); });
  let loa = project.loa || {};
  ops.forEach(o => {
    if (o.store === 'meta') { if (o.put && o.put.id === 'loa_main') loa = o.put; return; }
    const m = maps[o.store];
    if (!m) return;
    if ('del' in o) m.delete(o.del); else m.set(o.put.id, o.put);
  });
  let out = ops.map(o => ({ ...o }));
  const at = new Map();
  out.forEach((o, i) => { if (!('del' in o)) at.set(o.store + '|' + (o.store === 'meta' ? 'loa_main' : o.put.id), i); });
  const written = new Set(at.keys());
  const copied = new Set();
  // The record as it will be written, as a copy that may be changed (added to the ops if it was not in them)
  const edit = (store, id) => {
    const k = store + '|' + id;
    if (!at.has(k)) { out.push({ store, put: store === 'meta' ? loa : maps[store].get(id) }); at.set(k, out.length - 1); }
    const i = at.get(k);
    if (!copied.has(k)) {
      out[i] = { store, put: deepCopy(out[i].put) }; copied.add(k);
      if (store === 'meta') loa = out[i].put; else maps[store].set(id, out[i].put);
    }
    return out[i].put;
  };
  const dropped = [];
  // A record brought back loses what is gone since; one already here loses what these ops take away
  const note = (store, id, back, away) => dropped.push(written.has(store + '|' + id) ? back : away);
  const rowIds = new Set(maps.clusters.keys());
  // A construct or quote of a study that is not here is not written (and, if the project holds it already, deleted)
  const inProject = new Set((project.annotations || []).map(a => a.id));
  out = out.flatMap(o => {
    if (o.store !== 'annotations' || 'del' in o || maps.docs.has(o.put.docId)) return [o];
    dropped.push('an item of a study deleted since');
    maps.annotations.delete(o.put.id); at.delete('annotations|' + o.put.id);
    return inProject.has(o.put.id) ? [{ store: 'annotations', del: o.put.id }] : [];
  });
  // …and one the project holds already, of a study these ops delete (or that is not here), goes with it
  [...maps.annotations.values()].forEach(a => {
    if (!a || maps.docs.has(a.docId)) return;
    dropped.push('an item of a study deleted since');
    maps.annotations.delete(a.id);
    if (inProject.has(a.id)) out.push({ store: 'annotations', del: a.id });
  });
  // (worked out after the lines above, which may turn a write into a deletion)
  const deletes = out.some(o => 'del' in o);
  const toCheck = store => deletes ? [...maps[store].values()] : out.filter(o => o.store === store && !('del' in o)).map(o => o.put);
  out.forEach((o, i) => { if (!('del' in o)) at.set(o.store + '|' + (o.store === 'meta' ? 'loa_main' : o.put.id), i); });
  // Constructs and quotes
  toCheck('annotations').forEach(a0 => {
    let a = a0;
    const fix = () => (a === a0 ? (a = edit('annotations', a0.id)) : a);
    if (a.type === 'second_order') {
      const ids = Array.isArray(a.clusterIds) ? a.clusterIds : [];
      const live = [...new Set(ids.filter(id => rowIds.has(id)))];
      if (live.length !== ids.length) { if (ids.some(id => !rowIds.has(id))) note('annotations', a.id, 'a placement in a row deleted since', 'a placement in a row this undo removes'); fix().clusterIds = live; }
      ANNOTATION_ROW_FIELDS.forEach(k => {
        if (isPlainObject(a[k]) && Object.keys(a[k]).some(id => !live.includes(id))) fix()[k] = Object.fromEntries(Object.entries(a[k]).filter(([id]) => live.includes(id)));
      });
      // The line-of-argument mark goes with a ◇ judgement in that row
      if (isPlainObject(a.aspectUsedInLoa) && Object.keys(a.aspectUsedInLoa).some(id => a.aspectUsedInLoa[id] && (a.clusterRelations || {})[id] !== 'other_aspect')) {
        fix().aspectUsedInLoa = Object.fromEntries(Object.entries(a.aspectUsedInLoa).filter(([id, v]) => !v || (a.clusterRelations || {})[id] === 'other_aspect'));
      }
      if (Array.isArray(a.parentIds) && a.parentIds.length) fix().parentIds = [];
    } else {
      if (Array.isArray(a.clusterIds) && a.clusterIds.length) fix().clusterIds = [];
      ANNOTATION_ROW_FIELDS.forEach(k => { if (a[k] !== undefined && Object.keys(a[k] || {}).length) delete fix()[k]; });
      if (a.type === 'first_order' && Array.isArray(a.passages) && a.passages.length) delete fix().passages;
      if (a.type === 'first_order') {
        const own = id => { const p = maps.annotations.get(id); return !!p && p.type === 'second_order' && p.docId === a.docId; };
        const ps = Array.isArray(a.parentIds) ? a.parentIds : [];
        if (ps.some(id => !own(id))) { note('annotations', a.id, 'a link to a construct deleted since', "a quote's link to a construct this undo removes"); fix().parentIds = ps.filter(own); }
      }
    }
  });
  // What placing a construct does in its rows (only for constructs written: a placement already here did it when made)
  out.filter(o => o.store === 'annotations' && !('del' in o) && o.put.type === 'second_order').map(o => o.put).forEach(a => (a.clusterIds || []).forEach(rid => {
    const row = maps.clusters.get(rid);
    if (row && (row.baseDocId === '' || (row.cellStatus && row.cellStatus[a.docId]))) applyPlacementToRow(edit('clusters', rid), a.docId);
  }));
  const secs = [...maps.annotations.values()].filter(a => a && a.type === 'second_order');
  // Rows: no empty-cell record for a study with a construct in the row, nor for a study that is not here
  toCheck('clusters').forEach(c => {
    const stale = Object.keys(c.cellStatus || {}).filter(d => !maps.docs.has(d) || secs.some(a => a.docId === d && (a.clusterIds || []).includes(c.id)));
    if (stale.length) { const e = edit('clusters', c.id); e.cellStatus = { ...e.cellStatus }; stale.forEach(d => delete e.cellStatus[d]); }
  });
  // Studies
  toCheck('docs').forEach(d => {
    if (d.companionOf && (d.companionOf === d.id || !maps.docs.has(d.companionOf))) edit('docs', d.id).companionOf = '';
    const links = Array.isArray(d.conceptLinks) ? d.conceptLinks : [];
    if (!links.length) return;
    const own = new Set(secs.filter(a => a.docId === d.id).flatMap(a => [a.id, ...(a.passages || []).map(p => p.absorbed && p.absorbed.snapshot && p.absorbed.snapshot.id).filter(Boolean)]));
    const keep = links.filter(l => own.has(l.from) && own.has(l.to));
    if (keep.length !== links.length) { note('docs', d.id, 'a within-study relationship to a construct deleted since', 'a within-study relationship to a construct this undo removes'); edit('docs', d.id).conceptLinks = keep; }
  });
  // The model's map relations
  if ((deletes || written.has('meta|loa_main')) && Array.isArray(loa.links)) {
    const keep = liveRowLinks(loa.links, rowIds);
    if (keep.length !== loa.links.length) { note('meta', 'loa_main', 'a map relation to a row deleted since', 'a map relation to a row this undo removes'); edit('meta', 'loa_main').links = keep; }
  }
  return { ops: out, dropped: [...new Set(dropped)] };
}

// ======================= The project checked while it is in use (app.js: start-up and before a backup) =======================
// The writes that bring a project back into line with checkInvariants(), worked out on copies as a restore does: every record
// passed through tidyRefsOps(), and only the records that change are written. Returns null when the project keeps its rules;
// otherwise { problems: the violations found, ops, dropped: what the repair takes away (in words), remaining: the violations a
// repair cannot mend (e.g. an id used twice) }.
/** @param {any} project */
function planIntegrityRepair(project) {
  const problems = checkInvariants(project);
  if (!problems.length) return null;
  /** @type {DbOp[]} */
  const all = [
    ...(project.docs || []).map(r => ({ store: 'docs', put: r })),
    ...(project.annotations || []).map(r => ({ store: 'annotations', put: r })),
    ...(project.clusters || []).map(r => ({ store: 'clusters', put: r })),
    { store: 'meta', put: { ...(project.loa || {}), id: 'loa_main' } }
  ];
  const tidy = tidyRefsOps(project, all);
  const before = new Map(all.map(o => [o.store + '|' + (o.store === 'meta' ? 'loa_main' : o.put.id), stableJson(o.put)]));
  const ops = tidy.ops.filter(o => ('del' in o) || before.get(o.store + '|' + (o.store === 'meta' ? 'loa_main' : o.put.id)) !== stableJson(o.put));
  // (on copies: applyOps keeps a record's object and replaces its content)
  const after = deepCopy({ docs: project.docs || [], annotations: project.annotations || [], clusters: project.clusters || [], logs: [], loa: project.loa || {} });
  applyOps(after, deepCopy(ops));
  return { problems, ops, dropped: tidy.dropped, remaining: checkInvariants(after) };
}

// ======================= Operations: one change each, worked out on the project (run by runOperation, undo-audit.js) =======================
// Each takes the project ({ docs, annotations, clusters, loa }), what the reviewer chose, and the names the entries need (h:
// docName(id) → a study's display name or null, relLabel(rel) → a judgement's label such as '🤝 Reciprocal'). It returns
// { ops, entries } — the records to write, as copies, and the audit entries about them (auditEntry arguments) — or null when
// nothing changes. Nothing in the project is changed: the browser writes the result (runOperation: one transaction, then
// memory follows), and the scenario tests apply it (applyOps) and check the project's rules after it.
/** @typedef {{ ops: DbOp[], entries: Record<string, any>[] }} OpResult */
// (normAnno / normDoc: how a record brought in or back is shaped as the app stores it; optional)
/** @typedef {{ docName: (id: any) => (string | null), relLabel: (rel: string) => string, normAnno?: (a: any) => any, normDoc?: (d: any) => any }} OpNames */
// An empty cell (no construct of this study in this row) can say the study was checked: not addressed, or a different aspect
const EMPTY_CELL_STATUS = {
  absent: { symbol: '—', label: 'Checked: not addressed in this study' },
  other_aspect: { symbol: '◇', label: 'Addresses a different aspect of the topic' }
};
// "STATUS (note)": how a team status reads in the trail (constructs and rows)
/** @param {any} status @param {any} note */
function teamStatusText(status, note) { return `${String(status || 'pending').toUpperCase()}${note ? ' (' + note + ')' : ''}`; }
/** @param {any} project @param {any} id */
const rowOf = (project, id) => (project.clusters || []).find(c => c && c.id === id) || null;
/** @param {any} project @param {any} id */
const secOf = (project, id) => (project.annotations || []).find(a => a && a.id === id && a.type === 'second_order') || null;
/** @param {any} row */
const rowName = row => (row && row.thirdOrderTitle) || 'Untitled Row';
/** @param {any} sec */
const secShort = (sec, n = 60) => sec.note || '"' + String(sec.text || '').slice(0, n) + '..."';

// A row's team status and discussion note
/** @param {any} project @param {{ rowId: string, status: string, note: string }} a @returns {OpResult | null} */
function opRowTeamStatus(project, { rowId, status, note }) {
  const row = rowOf(project, rowId);
  if (!row || (row.concordanceStatus === status && (row.concordanceNote || '') === note)) return null;
  return {
    ops: [{ store: 'clusters', put: { ...row, concordanceStatus: status, concordanceNote: note } }],
    entries: [{ kind: 'row_team', targetLabel: rowName(row), clusterIds: [row.id], category: 'concordance',
      action: `3rd Order Team Perspective Updated ("${rowName(row)}")`,
      detail: note ? `Team Discussion Note: ${note}` : 'Updated team status.',
      fromVal: teamStatusText(row.concordanceStatus, row.concordanceNote), toVal: teamStatusText(status, note) }]
  };
}
// A row seeded from study #1, confirmed by the reviewer as a working 3rd Order construct
/** @param {any} project @param {{ rowId: string }} a @returns {OpResult | null} */
function opConfirmSeed(project, { rowId }) {
  const row = rowOf(project, rowId);
  if (!row || row.seedConfirmed) return null;
  return {
    ops: [{ store: 'clusters', put: { ...row, seedConfirmed: true } }],
    entries: [{ kind: 'seed_confirm', clusterIds: [row.id], category: 'third_order',
      action: `Confirmed auto-placed row as a working 3rd Order construct: "${rowName(row)}"`,
      detail: 'The row was seeded from an Index Paper 2nd order construct and has been reviewed by the researcher.' }]
  };
}
// The study that established a row (null: no single base). Choosing the current study #1 clears the re-reading note.
/** @param {any} project @param {{ rowId: string, docId: any, extraDetail?: string }} a @param {OpNames} h @returns {OpResult | null} */
function opSetRowBase(project, { rowId, docId, extraDetail = '' }, h) {
  const row = rowOf(project, rowId);
  // Compared with what is stored: "No single base" (null) chosen for a row whose base is not set yet ('') is a change
  if (!row || (docId || null) === row.baseDocId) return null;
  const prevId = rowBaseIn(project, row);
  const nameOf = id => (id && h.docName(id)) || 'No single base';
  const next = { ...row, baseDocId: docId || null };
  const first = (project.docs || [])[0];
  const clearedFlag = !!(row.baselineChange && docId && first && docId === first.id);
  if (clearedFlag) delete next.baselineChange;
  return {
    ops: [{ store: 'clusters', put: next }],
    entries: [{ kind: 'row_base', clusterIds: [row.id], category: 'third_order',
      action: `Changed the study that established "${rowName(row)}"`,
      detail: [
        prevId ? `${nameOf(prevId)} is now translated into the row: judge its cards here (Reciprocal / Refutational).` : '',
        docId ? `${nameOf(docId)}'s own Reciprocal / Refutational judgements in this row are kept but not shown while it is the base.` : 'Every study in the row is now judged against the row.',
        clearedFlag ? 'The row is now based on the current study #1, so the re-reading note is cleared.' : '',
        extraDetail
      ].filter(Boolean).join(' '),
      fromVal: row.baseDocId === '' ? 'Not set yet' : nameOf(prevId), toVal: nameOf(docId) }]
  };
}
// A row marked for re-reading (study #1 changed) has been re-read
/** @param {any} project @param {{ rowId: string, why: string }} a @returns {OpResult | null} */
function opRereadRow(project, { rowId, why }) {
  const row = rowOf(project, rowId);
  const bc = row && row.baselineChange;
  if (!bc) return null;
  const next = { ...row };
  delete next.baselineChange;
  return {
    ops: [{ store: 'clusters', put: next }],
    entries: [{ kind: 'row_reread', clusterIds: [row.id], category: 'third_order',
      action: `Re-read row after study #1 changed: "${rowName(row)}"`,
      detail: `#1 changed from ${bc.fromName || 'another study'} to ${bc.toName}.`, rationale: why }]
  };
}
// The GRADE-CERQual assessment of a row (its four components, their notes, the overall confidence and its explanation)
const CERQUAL_FIELDS = ['cerqualLimitations', 'cerqualCoherence', 'cerqualAdequacy', 'cerqualRelevance', 'cerqualConfidence',
  'cerqualExplanation', 'cerqualLimNote', 'cerqualCohNote', 'cerqualAdeqNote', 'cerqualRelNote'];
/** @param {any} project @param {{ rowId: string, values: Record<string, string> }} a @returns {OpResult | null} */
function opRowCerqual(project, { rowId, values }) {
  const row = rowOf(project, rowId);
  if (!row) return null;
  const next = { ...row };
  CERQUAL_FIELDS.forEach(k => { if (k in values) next[k] = String(values[k] || '').trim(); });
  if (CERQUAL_FIELDS.every(k => next[k] === row[k])) return null;
  const summary = c => `${c.cerqualConfidence} [L:${c.cerqualLimitations}, C:${c.cerqualCoherence}, A:${c.cerqualAdequacy}, R:${c.cerqualRelevance}]`;
  return {
    ops: [{ store: 'clusters', put: next }],
    entries: [{ kind: 'row_cerqual', targetLabel: rowName(row), clusterIds: [row.id], category: 'cerqual',
      action: `Updated GRADE-CERQual Assessment for "${rowName(row)}"`,
      detail: [
        next.cerqualLimNote && `Methodological limitations — ${next.cerqualLimNote}`,
        next.cerqualCohNote && `Coherence — ${next.cerqualCohNote}`,
        next.cerqualAdeqNote && `Adequacy — ${next.cerqualAdeqNote}`,
        next.cerqualRelNote && `Relevance — ${next.cerqualRelNote}`,
        next.cerqualExplanation && `Overall — ${next.cerqualExplanation}`
      ].filter(Boolean).join('\n') || 'Updated component ratings.',
      fromVal: summary(row), toVal: summary(next) }]
  };
}
// An empty cell's status: '' (not yet checked), 'absent' (— not addressed) or 'other_aspect' (◇); its note is kept
/** @param {any} project @param {{ rowId: string, docId: string, status: string }} a @param {OpNames} h @returns {OpResult | null} */
function opEmptyCellStatus(project, { rowId, docId, status }, h) {
  const row = rowOf(project, rowId);
  if (!row || (status && !EMPTY_CELL_STATUS[status])) return null;
  // Only an empty cell: a study with a construct in the row has no empty-cell record there (checkInvariants)
  if (rowSecsIn(project, rowId).some(a => a.docId === docId)) return null;
  const prev = (row.cellStatus || {})[docId];
  if ((prev ? prev.status : '') === status) return null;
  const cellStatus = { ...(row.cellStatus || {}) };
  if (status) cellStatus[docId] = { status, note: prev ? prev.note || '' : '' };
  else delete cellStatus[docId];
  const label = st => st && EMPTY_CELL_STATUS[st] ? EMPTY_CELL_STATUS[st].label : 'Not yet checked';
  return {
    ops: [{ store: 'clusters', put: { ...row, cellStatus } }],
    entries: [{ kind: 'empty_cell', clusterIds: [row.id], category: 'relating_studies',
      action: `${h.docName(docId) || 'Study'} in "${rowName(row)}": ${status ? EMPTY_CELL_STATUS[status].label : 'not yet checked'}`,
      fromVal: label(prev && prev.status), toVal: label(status) }]
  };
}
// The note of an empty cell that has a status
/** @param {any} project @param {{ rowId: string, docId: string, note: string }} a @param {OpNames} h @returns {OpResult | null} */
function opEmptyCellNote(project, { rowId, docId, note }, h) {
  const row = rowOf(project, rowId);
  const cur = row && (row.cellStatus || {})[docId];
  if (!cur || (cur.note || '') === note) return null;
  return {
    ops: [{ store: 'clusters', put: { ...row, cellStatus: { ...row.cellStatus, [docId]: { ...cur, note } } } }],
    entries: [{ kind: 'empty_cell', clusterIds: [row.id], category: 'relating_studies',
      action: `Note on ${h.docName(docId) || 'Study'} in "${rowName(row)}" (${(EMPTY_CELL_STATUS[cur.status] || { label: cur.status }).label})`,
      fromVal: cur.note || '', toVal: note }]
  };
}
// How a placed construct relates to the row (unjudged / reciprocal / refutational / other_aspect). Judged other than ◇, its
// line-of-argument mark in the row goes (judged ◇ again later, it is not shown as used until the reviewer ticks it again).
/** @param {any} project @param {{ secId: string, rowId: string, rel: string }} a @param {OpNames} h @returns {OpResult | null} */
function opJudge(project, { secId, rowId, rel }, h) {
  const sec = secOf(project, secId), row = rowOf(project, rowId);
  if (!sec || !row || !(sec.clusterIds || []).includes(rowId) || !CELL_RELATIONS.includes(rel)) return null;
  const prevRel = relationIn(project, sec, rowId);
  if (prevRel === rel || prevRel === 'baseline') return null;
  const next = { ...sec, clusterRelations: { ...(sec.clusterRelations || {}), [rowId]: rel } };
  const markGone = rel !== 'other_aspect' && !!(sec.aspectUsedInLoa && sec.aspectUsedInLoa[rowId]);
  if (markGone) { next.aspectUsedInLoa = { ...sec.aspectUsedInLoa }; delete next.aspectUsedInLoa[rowId]; }
  return {
    ops: [{ store: 'annotations', put: next }],
    entries: [{ kind: 'judgement', clusterIds: [row.id], category: 'third_order',
      action: `Judged construct as ${h.relLabel(rel).replace(/^\S+\s/, '')} in "${rowName(row)}"`,
      detail: `${h.docName(sec.docId) || 'Study'} (p.${sec.page}): ${secShort(sec, 65)}` + (markGone ? '\nIt is no longer marked as used by the line of argument.' : ''),
      fromVal: h.relLabel(prevRel), toVal: h.relLabel(rel) }]
  };
}
// A construct placed in a row: it starts unjudged (nothing left from an earlier placement there comes back), and the row
// changes as a placement changes it (its base if not set yet, no empty-cell record for the study: placementOpsFor)
/** @param {any} project @param {{ secId: string, rowId: string }} a @param {OpNames} h @returns {OpResult | null} */
function opPlace(project, { secId, rowId }, h) {
  const sec = secOf(project, secId), row = rowOf(project, rowId);
  if (!sec || !row || (sec.clusterIds || []).includes(rowId)) return null;
  const placed = putIntoRow({ ...sec, clusterIds: [...(sec.clusterIds || [])] }, rowId);
  const prev = (row.cellStatus || {})[sec.docId];
  const name = h.docName(sec.docId) || 'Study';
  /** @type {Record<string, any>[]} */
  const entries = [];
  if (prev && EMPTY_CELL_STATUS[prev.status]) {
    entries.push({ kind: 'empty_cell', clusterIds: [row.id], category: 'relating_studies',
      action: `Cleared "${EMPTY_CELL_STATUS[prev.status].label}" for ${name} in "${rowName(row)}": a construct was placed there`,
      detail: prev.note || '', fromVal: EMPTY_CELL_STATUS[prev.status].label, toVal: 'Construct placed' });
  }
  entries.push({ kind: 'place', clusterIds: [row.id], category: 'matrix_mapping', action: 'Placed 2nd Order Construct in a 3rd Order Row',
    detail: `${name} (p.${sec.page}): ${sec.note ? sec.note + ' — ' : ''}"${String(sec.text || '').slice(0, 75)}..."`,
    toVal: `Row: ${row.thirdOrderTitle || '(Untitled Row)'} [in ${placed.clusterIds.length} row(s)]`, isMinorOp: true });
  return { ops: [{ store: 'annotations', put: placed }, ...placementOpsFor(project, [placed])], entries };
}
// A construct taken out of a row, with its judgement, note and line-of-argument mark there
/** @param {any} project @param {{ secId: string, rowId: string }} a @param {OpNames} h @returns {OpResult | null} */
function opUnplace(project, { secId, rowId }, h) {
  const sec = secOf(project, secId), row = rowOf(project, rowId);
  if (!sec || !(sec.clusterIds || []).includes(rowId)) return null;
  const out = { ...sec };
  takeOutOfRow(out, rowId); // (on a copy: it replaces the lists it changes)
  return {
    ops: [{ store: 'annotations', put: out }],
    entries: [{ kind: 'unplace', clusterIds: [rowId], category: 'matrix_mapping', action: 'Removed 2nd Order Construct from a 3rd Order Row',
      detail: `${h.docName(sec.docId) || 'Study'} (p.${sec.page}): ${secShort(sec)}`,
      fromVal: `Row: ${(row && row.thirdOrderTitle) || '(Untitled Row)'}`, isMinorOp: true }]
  };
}
// Why a 2nd Order construct was not translated into any row (Appendix B)
/** @param {any} project @param {{ secId: string, note: string }} a @param {OpNames} h @returns {OpResult | null} */
function opNotTranslated(project, { secId, note }, h) {
  const sec = secOf(project, secId);
  if (!sec || (sec.notTranslatedNote || '').trim() === note) return null;
  return {
    ops: [{ store: 'annotations', put: { ...sec, notTranslatedNote: note } }],
    entries: [{ kind: 'not_translated', category: 'translation_process',
      action: 'Noted why a 2nd Order construct was not translated into any 3rd Order row',
      detail: `${h.docName(sec.docId) || 'Study'} (p.${sec.page}): ${sec.note || '"' + String(sec.text || '').slice(0, 60) + '…"'}`,
      fromVal: sec.notTranslatedNote || '', toVal: note }]
  };
}
// A row moved one place up (-1) or down (+1), past the next row on view (visibleIds: the rows shown, in order; rows hidden
// by a filter are skipped). The rows are numbered by their new place (only those whose number changes are written).
/** @param {any} project @param {{ rowId: string, direction: number, visibleIds?: string[] }} a @returns {OpResult | null} */
function opMoveRow(project, { rowId, direction, visibleIds }) {
  const rows = project.clusters || [];
  const visible = visibleIds || rows.map(c => c.id);
  const neighbourId = visible[visible.indexOf(rowId) + direction];
  const fromIdx = rows.findIndex(c => c.id === rowId);
  if (fromIdx < 0 || visible.indexOf(rowId) < 0 || !neighbourId) return null;
  const list = rows.slice();
  const [moved] = list.splice(fromIdx, 1);
  const nIdx = list.findIndex(c => c.id === neighbourId);
  const toIdx = direction < 0 ? nIdx : nIdx + 1;
  list.splice(toIdx, 0, moved);
  const neighbour = rows.find(c => c.id === neighbourId);
  return {
    ops: rowOrderOps(list),
    entries: [{ kind: 'row_reorder', clusterIds: [moved.id], category: 'third_order',
      action: `Reordered 3rd Order row "${moved.thirdOrderTitle || 'Untitled'}"`,
      fromVal: `Row #${fromIdx + 1}`, toVal: `Row #${toIdx + 1}`,
      detail: `Moved past "${(neighbour && neighbour.thirdOrderTitle) || 'Untitled'}". New row order: ${list.map((c, i) => (i + 1) + '. ' + (c.thirdOrderTitle || 'Untitled')).join(' | ')}` }]
  };
}

// ---- Tab 1: quotes and constructs (extraction.js) ----
/** @param {any} project @param {any} id */
const annoOf = (project, id) => (project.annotations || []).find(a => a && a.id === id) || null;
// The rows of a construct that are in the project (for an entry's clusterIds)
/** @param {any} project @param {any} sec */
const liveRowsOf = (project, sec) => { const ids = new Set((project.clusters || []).map(c => c.id)); return (sec.clusterIds || []).filter(id => ids.has(id)); };
// A quote linked to a 2nd Order construct of its study
/** @param {any} project @param {{ quoteId: string, secId: string }} a @param {OpNames} h @returns {OpResult | null} */
function opLinkQuote(project, { quoteId, secId }, h) {
  const f = annoOf(project, quoteId), sec = secOf(project, secId);
  if (!f || f.type !== 'first_order' || !sec || sec.docId !== f.docId || (f.parentIds || []).includes(secId)) return null;
  return {
    ops: [{ store: 'annotations', put: { ...f, parentIds: [...(f.parentIds || []), secId] } }],
    entries: [{ kind: 'quote_link', category: 'linking', action: `Linked 1st Order Quote to 2nd Order Construct (${h.docName(f.docId) || 'Study'})`,
      detail: `Quote (p.${f.page}): "${String(f.text || '').slice(0, 80)}..."`, toVal: `2nd Order: ${secShort(sec)}`, isMinorOp: true }]
  };
}
// A quote unlinked from one construct (secId), or from all of them (secId null)
/** @param {any} project @param {{ quoteId: string, secId: string | null }} a @returns {OpResult | null} */
function opUnlinkQuote(project, { quoteId, secId }) {
  const f = annoOf(project, quoteId);
  if (!f || !(f.parentIds || []).length || (secId && !f.parentIds.includes(secId))) return null;
  const sec = secId ? secOf(project, secId) : null;
  return {
    ops: [{ store: 'annotations', put: { ...f, parentIds: secId ? f.parentIds.filter(id => id !== secId) : [] } }],
    entries: [{ kind: 'quote_unlink', category: 'linking', action: 'Unlinked 1st Order Quote from 2nd Order Construct',
      detail: `Quote (p.${f.page}): "${String(f.text || '').slice(0, 70)}..."`,
      fromVal: sec ? (sec.note || String(sec.text || '').slice(0, 50)) : '', isMinorOp: true }]
  };
}
// Whether a construct's label is the authors' own term or the reviewer's wording
/** @param {any} project @param {{ secId: string, source: string }} a @param {OpNames} h @returns {OpResult | null} */
function opLabelSource(project, { secId, source }, h) {
  const sec = secOf(project, secId);
  if (!sec || sec.noteSource === source || !['author', 'reviewer'].includes(source)) return null;
  return {
    ops: [{ store: 'annotations', put: { ...sec, noteSource: source } }],
    entries: [{ kind: 'label_source', category: 'linking',
      action: `Set 2nd Order label source to "${source === 'author' ? "Authors' own term" : 'Reviewer wording'}" (${h.docName(sec.docId) || 'Study'}, p.${sec.page})`,
      detail: sec.note ? `Label: ${sec.note}` : '(no label)', fromVal: sec.noteSource, toVal: source }]
  };
}
// A corrected extracted text (the evidence itself): logged with the old and new wording
/** @param {any} project @param {{ annoId: string, text: string }} a @param {OpNames} h @returns {OpResult | null} */
function opExtractedText(project, { annoId, text }, h) {
  const a = annoOf(project, annoId);
  if (!a || !text || text === a.text) return null;
  const isSec = a.type === 'second_order';
  return {
    ops: [{ store: 'annotations', put: { ...a, text } }],
    entries: [{ kind: 'extract_edit', category: 'reading_extraction',
      action: isSec ? 'Edited the extracted text of a 2nd Order Construct' : 'Edited the extracted text of a 1st Order Quote',
      detail: `${h.docName(a.docId) || 'Study'} (p.${a.page})${a.note ? ': ' + a.note : ''}`, fromVal: a.text || '', toVal: text,
      clusterIds: isSec ? liveRowsOf(project, a) : null }]
  };
}
// A construct's team status and discussion note (action: another wording of the entry, e.g. from Compare)
/** @param {any} project @param {{ secId: string, status: string, note: string, action?: string }} a @param {OpNames} h @returns {OpResult | null} */
function opConstructTeamStatus(project, { secId, status, note, action }, h) {
  const sec = secOf(project, secId);
  if (!sec || (sec.concordanceStatus === status && (sec.concordanceNote || '') === note)) return null;
  return {
    ops: [{ store: 'annotations', put: { ...sec, concordanceStatus: status, concordanceNote: note } }],
    entries: [{ kind: 'construct_team', category: 'concordance',
      action: action || `2nd Order Team Perspective Updated (${h.docName(sec.docId) || 'Study'}, p.${sec.page})`,
      detail: `Construct: ${secShort(sec)}${note ? '\nTeam Discussion Note: ' + note : ''}`,
      fromVal: teamStatusText(sec.concordanceStatus, sec.concordanceNote), toVal: teamStatusText(status, note) }]
  };
}
// A relationship between two constructs of one study (Appendix C); text: how it reads (from → to)
/** @param {any} project @param {{ docId: string, link: any, text: string }} a @param {OpNames} h @returns {OpResult | null} */
function opAddConceptLink(project, { docId, link, text }, h) {
  const doc = (project.docs || []).find(d => d.id === docId);
  const ends = [link.from, link.to].map(id => secOf(project, id));
  if (!doc || link.from === link.to || ends.some(s => !s || s.docId !== docId)) return null;
  return {
    ops: [{ store: 'docs', put: { ...doc, conceptLinks: [...(doc.conceptLinks || []), link] } }],
    entries: [{ kind: 'within_study_link', category: 'reading_extraction', action: `Recorded how two concepts relate within ${h.docName(docId) || 'Study'}`,
      detail: link.note || '', toVal: text, clusterIds: [...new Set(ends.flatMap(s => liveRowsOf(project, s)))] }]
  };
}
/** @param {any} project @param {{ docId: string, linkId: string, text: string }} a @param {OpNames} h @returns {OpResult | null} */
function opRemoveConceptLink(project, { docId, linkId, text }, h) {
  const doc = (project.docs || []).find(d => d.id === docId);
  const link = doc && (doc.conceptLinks || []).find(l => l.id === linkId);
  if (!link) return null;
  return {
    ops: [{ store: 'docs', put: { ...doc, conceptLinks: doc.conceptLinks.filter(l => l !== link) } }],
    entries: [{ kind: 'within_study_unlink', category: 'reading_extraction', action: `Removed a relationship between concepts within ${h.docName(docId) || 'Study'}`,
      fromVal: text + (link.note ? ' — ' + link.note : '') }]
  };
}
// A 2nd Order construct deleted: its quotes' links to it and its within-study relationships go with it
/** @param {any} project @param {{ secId: string }} a @param {OpNames} h @returns {OpResult | null} */
function opDeleteConstruct(project, { secId }, h) {
  const sec = secOf(project, secId);
  if (!sec) return null;
  const quotes = (project.annotations || []).filter(a => a.type === 'first_order' && (a.parentIds || []).includes(secId));
  const doc = (project.docs || []).find(d => d.id === sec.docId);
  // (also those of the constructs absorbed in it as passages, kept under their ids until split off)
  const ids = new Set([secId, ...absorbedIdsOf(sec.passages)]);
  const gone = ((doc && doc.conceptLinks) || []).filter(l => ids.has(l.from) || ids.has(l.to));
  /** @type {DbOp[]} */
  const ops = quotes.map(f => ({ store: 'annotations', put: { ...f, parentIds: f.parentIds.filter(id => id !== secId) } }));
  if (gone.length) ops.push({ store: 'docs', put: { ...doc, conceptLinks: doc.conceptLinks.filter(l => !gone.includes(l)) } });
  ops.push({ store: 'annotations', del: secId });
  const rows = sec.clusterIds || [];
  return {
    ops,
    entries: [{ kind: 'construct_delete', category: 'reading_extraction', action: `Deleted a 2nd Order construct (${h.docName(sec.docId) || 'Study'}, p.${sec.page})`,
      detail: `${sec.note ? sec.note + ': ' : ''}"${String(sec.text || '').slice(0, 80)}..."${rows.length ? `\nIt was placed in ${rows.length} 3rd Order row(s).` : ''}${quotes.length ? `\n${quotes.length} linked quote(s) unlinked.` : ''}`,
      clusterIds: rows.length ? rows : null }]
  };
}
/** @param {any} project @param {{ quoteId: string }} a @param {OpNames} h @returns {OpResult | null} */
function opDeleteQuote(project, { quoteId }, h) {
  const f = annoOf(project, quoteId);
  if (!f || f.type !== 'first_order') return null;
  return {
    ops: [{ store: 'annotations', del: quoteId }],
    entries: [{ kind: 'quote_delete', category: 'reading_extraction', action: `Deleted a 1st Order quote (${h.docName(f.docId) || 'Study'}, p.${f.page})`,
      detail: `"${String(f.text || '').slice(0, 80)}..."` }]
  };
}
// The ids of the constructs absorbed in these passages (their within-study relationships wait under those ids)
/** @param {any} passages @returns {string[]} */
const absorbedIdsOf = passages => (Array.isArray(passages) ? passages : []).map(p => p && p.absorbed && p.absorbed.snapshot && p.absorbed.snapshot.id).filter(Boolean);
// A further passage of the same author interpretation, added to a construct / removed from it
/** @param {any} project @param {{ secId: string, passage: any }} a @param {OpNames} h @returns {OpResult | null} */
function opAddPassage(project, { secId, passage }, h) {
  const sec = secOf(project, secId);
  if (!sec || !passage || !passage.text) return null;
  const t = String(passage.text);
  return {
    ops: [{ store: 'annotations', put: { ...sec, passages: [...(sec.passages || []), passage] } }],
    entries: [{ kind: 'passage_add', category: 'reading_extraction',
      action: `Added a further passage (p.${passage.page}) to 2nd Order construct "${passageSecLabel(sec)}" (${h.docName(sec.docId) || 'Study'})`,
      detail: `Same author interpretation stated elsewhere in the paper: "${t.slice(0, 120)}${t.length > 120 ? '…' : ''}"`, isMinorOp: true }]
  };
}
/** @param {any} project @param {{ secId: string, passageId: string }} a @param {OpNames} h @returns {OpResult | null} */
function opRemovePassage(project, { secId, passageId }, h) {
  const sec = secOf(project, secId);
  const p = sec && (sec.passages || []).find(x => x.id === passageId);
  if (!p) return null;
  const t = String(p.text || '');
  /** @type {DbOp[]} */
  const ops = [{ store: 'annotations', put: { ...sec, passages: sec.passages.filter(x => x.id !== passageId) } }];
  // A construct absorbed in it goes for good: its within-study relationships go with it
  const gone = new Set(absorbedIdsOf([p]));
  const doc = gone.size ? (project.docs || []).find(d => d.id === sec.docId) : null;
  const links = (doc && Array.isArray(doc.conceptLinks)) ? doc.conceptLinks : [];
  if (links.some(l => gone.has(l.from) || gone.has(l.to))) ops.push({ store: 'docs', put: { ...doc, conceptLinks: links.filter(l => !gone.has(l.from) && !gone.has(l.to)) } });
  return {
    ops,
    entries: [{ kind: 'passage_remove', category: 'reading_extraction',
      action: `Removed a further passage (p.${p.page}) from 2nd Order construct "${passageSecLabel(sec)}" (${h.docName(sec.docId) || 'Study'})`,
      detail: `"${t.slice(0, 120)}${t.length > 120 ? '…' : ''}"`, clusterIds: liveRowsOf(project, sec) }]
  };
}
// A record brought in or brought back, shaped as the app stores it (h.normAnno / h.normDoc: normalizeAnnotation /
// normalizeDoc, core.js; without them, as given)
/** @param {OpNames} h @param {any} a */
const normAnnoBy = (h, a) => (h && h.normAnno ? h.normAnno(a) : a);
/** @param {Partial<OpNames> | undefined} h @param {any} d */
const normDocBy = (h, d) => (h && h.normDoc ? h.normDoc(d) : d);
/** @param {any} f @param {string} remove @param {string} add */
const relinkQuote = (f, remove, add) => ({ ...f, parentIds: [...new Set([...(Array.isArray(f.parentIds) ? f.parentIds : []).filter(id => id !== remove), add])] });
// How a construct is named in the entries about its passages
/** @param {any} s */
const passageSecLabel = s => s.note || '"' + String(s.text || '').slice(0, 40) + '…"';
/** @param {any} project @param {string} secId */
const quotesIn = (project, secId) => (project.annotations || []).filter(a => a && a.type === 'first_order' && Array.isArray(a.parentIds) && a.parentIds.includes(secId));
// A construct's placements in rows that are not here (deleted since) taken out, with what it had there (a copy)
/** @param {any} project @param {any} a */
function withoutGoneRows(project, a) {
  const live = new Set((project.clusters || []).map(c => c.id));
  const out = { ...a };
  (Array.isArray(a.clusterIds) ? a.clusterIds : []).filter(id => !live.has(id)).forEach(id => takeOutOfRow(out, id));
  ANNOTATION_ROW_FIELDS.forEach(k => {
    if (out[k] && typeof out[k] === 'object' && Object.keys(out[k]).some(id => !live.has(id))) out[k] = Object.fromEntries(Object.entries(out[k]).filter(([id]) => live.has(id)));
  });
  return out;
}
// Another construct of the same study recorded as a further passage of this one (the authors state the same interpretation
// in several places): its quotes and its placements in rows the target is not in move to the target (with its judgement,
// cell note and mark there), and it is kept whole inside the passage so that "Split off" can bring it back exactly. Its own
// further passages follow it in the target. (Its within-study relationships stay on the study under its id: hidden while it
// is a passage, back when split off.) passageId, at: the new passage's id and time (ISO).
/** @param {any} project @param {{ sourceId: string, targetId: string, passageId: string, at: string }} a @param {OpNames} h @returns {OpResult | null} */
function opAbsorbPassage(project, { sourceId, targetId, passageId, at }, h) {
  const source = secOf(project, sourceId), target = secOf(project, targetId);
  if (!source || !target || source.id === target.id || source.docId !== target.docId) return null;
  const children = quotesIn(project, source.id);
  const targetRows = Array.isArray(target.clusterIds) ? target.clusterIds : [];
  const addedClusterIds = (Array.isArray(source.clusterIds) ? source.clusterIds : []).filter(cid => !targetRows.includes(cid));
  const movedQuoteIds = children.filter(f => !f.parentIds.includes(target.id)).map(f => f.id);
  const sharedQuoteIds = children.filter(f => f.parentIds.includes(target.id)).map(f => f.id); // linked to both already
  const snapshot = deepCopy(source);
  const ownPassages = Array.isArray(snapshot.passages) ? snapshot.passages : [];
  snapshot.passages = [];
  const tgt = { ...target, clusterIds: [...targetRows], passages: [...(Array.isArray(target.passages) ? target.passages : [])] };
  tgt.passages.push({
    id: passageId,
    text: source.text, page: source.page,
    firstPage: source.firstPage || parseInt(source.page, 10) || null,
    rectsMap: source.rectsMap || null,
    by: source.by, addedAt: at,
    // ownPassageIds: its own further passages, listed after it in the target; "Split off" takes them back with it.
    // sharedQuoteIds (optional; absent in passages absorbed before 1.4.15): its quotes that were linked to the target too
    absorbed: { snapshot, addedClusterIds, movedQuoteIds, sharedQuoteIds, ownPassageIds: ownPassages.map(x => x.id) }
  }, ...ownPassages);
  addedClusterIds.forEach(cid => putIntoRow(tgt, cid, rowFieldsOf(source, cid)));
  /** @type {DbOp[]} */
  const ops = children.map(f => ({ store: 'annotations', put: relinkQuote(f, source.id, target.id) }));
  ops.push({ store: 'annotations', put: tgt }, { store: 'annotations', del: source.id });
  const srcName = passageSecLabel(source), tgtName = passageSecLabel(target);
  return {
    ops,
    entries: [{ kind: 'passage_absorb', category: 'reading_extraction',
      action: `Recorded p.${source.page} as a further passage of 2nd Order construct "${tgtName}" (${h.docName(target.docId) || 'Study'})`,
      detail: `The authors express the same interpretation in several places. Former separate construct: ${srcName}. ` +
        `${children.length} linked quote(s) and ${addedClusterIds.length} matrix placement(s) moved with it.`,
      fromVal: `${tgtName} + ${srcName}`,
      toVal: `${tgtName} (${tgt.passages.length} passages)` }]
  };
}
// A passage that turns out to be a different interpretation: its own construct again. A construct absorbed earlier comes
// back as it was (its quotes, its own further passages, and the rows it brought, which the construct it joined leaves; rows
// deleted since stay out); a passage added from the PDF becomes a new construct. Back in its rows, it does there what placing
// does (placementOpsFor). newId: an id for the construct when its own is taken (or it never had one); reviewer: who split it
// off (for a passage without a reviewer of its own).
/** @param {any} project @param {{ secId: string, passageId: string, newId: () => string, reviewer?: string }} a @param {OpNames} h @returns {OpResult | null} */
function opSplitPassage(project, { secId, passageId, newId, reviewer = '' }, h) {
  const sec = secOf(project, secId);
  const p = sec && (sec.passages || []).find(x => x.id === passageId);
  if (!p) return null;
  const kept = { ...sec, passages: sec.passages.filter(x => x.id !== passageId) };
  let restored;
  /** @type {any[]} */
  let quotes = [];
  if (p.absorbed && p.absorbed.snapshot) {
    restored = normAnnoBy(h, { ...deepCopy(p.absorbed.snapshot), docId: sec.docId }); // a passage of this study is split off into it
    if (!restored.id || annoOf(project, restored.id)) restored.id = newId();
    // The rows it brought with it go back with it (only those the construct it joined did not have already)
    (p.absorbed.addedClusterIds || []).forEach(cid => takeOutOfRow(kept, cid));
    restored = withoutGoneRows(project, restored);
    // Its own further passages (absorbed with it) go back with it, if they are still there
    const own = new Set(p.absorbed.ownPassageIds || []);
    restored.passages = [...(Array.isArray(restored.passages) ? restored.passages : []), ...kept.passages.filter(x => own.has(x.id))];
    kept.passages = kept.passages.filter(x => !own.has(x.id));
    // Its quotes go back to it: those it brought leave the construct it joined, those linked to both stay linked to both
    const back = (ids, keepTarget) => (ids || []).map(id => annoOf(project, id)).filter(f => f && f.type === 'first_order' && f.docId === restored.docId)
      .map(f => relinkQuote(f, keepTarget ? '' : sec.id, restored.id));
    quotes = [...back(p.absorbed.movedQuoteIds, false), ...back(p.absorbed.sharedQuoteIds, true)];
  } else {
    restored = normAnnoBy(h, {
      id: newId(),
      docId: sec.docId, type: 'second_order', origin: 'author_passage', noteSource: 'author',
      by: p.by || reviewer || 'Reviewer',
      text: p.text, page: p.page, firstPage: p.firstPage, rectsMap: p.rectsMap,
      note: '', nuanceNote: '', concordanceStatus: 'pending', concordanceNote: '',
      clusterIds: [], clusterComments: {}, clusterRelations: {}, passages: []
    });
  }
  return {
    ops: [...[kept, restored, ...quotes].map(a => ({ store: 'annotations', put: a })), ...placementOpsFor(project, [restored])],
    entries: [{ kind: 'passage_split', category: 'reading_extraction',
      action: `Split p.${p.page} off "${passageSecLabel(sec)}" as a separate 2nd Order construct (${h.docName(sec.docId) || 'Study'})`,
      detail: 'On re-reading, this passage expresses a different interpretation of the authors.' }]
  };
}
// A quote with no construct of its own, wrapped by the reviewer in a new 2nd Order construct (construct: the new record)
/** @param {any} project @param {{ quoteId: string, construct: any }} a @param {OpNames} h @returns {OpResult | null} */
function opWrapQuote(project, { quoteId, construct }, h) {
  const f = annoOf(project, quoteId);
  if (!f || f.type !== 'first_order' || !construct || construct.docId !== f.docId) return null;
  return {
    ops: [{ store: 'annotations', put: construct }, { store: 'annotations', put: { ...f, parentIds: [...(f.parentIds || []), construct.id] } }],
    entries: [{ kind: 'wrap', category: 'linking',
      action: `[Reviewer-wrapped] Created 2nd Order Concept Wrapper from Unlinked 1st Order Quote (${h.docName(f.docId) || 'Study'}, p.${f.page})`,
      detail: `Quote: "${String(f.text || '').slice(0, 80)}..."`, toVal: `2nd Order Concept: ${construct.note}` }]
  };
}

// ---- The Research Aim & Overall Model drawer and the write-up fields (loa.js) ----
// How two 3rd Order rows relate in the line-of-argument map
const LINK_TYPES = {
  leads: { sym: '➔', label: 'leads to', color: '#6d28d9', dash: '' },
  mutual: { sym: '⇄', label: 'is mutually related to', color: '#0f766e', dash: '' },
  contradicts: { sym: '⚡', label: 'is in tension with', color: '#be123c', dash: '6 4' },
  encompasses: { sym: '⊃', label: 'encompasses', color: '#b45309', dash: '' },
  metaphor: { sym: '≈', label: 'is understood through the metaphor of', color: '#0369a1', dash: '2 3' }
};
// A relation's type as a key of LINK_TYPES (an unknown or crafted type from an imported file reads as "leads to"):
// the key goes into SVG ids and attributes, so it must be one of these names, never the stored text
/** @param {any} t @returns {string} */
function linkTypeKey(t) { return typeof t === 'string' && Object.prototype.hasOwnProperty.call(LINK_TYPES, t) ? t : 'leads'; }
/** @param {any} t */
function linkTypeOf(t) { return LINK_TYPES[/** @type {keyof typeof LINK_TYPES} */ (linkTypeKey(t))]; }
// Characters XML 1.0 does not allow (control bytes PDF text layers often carry): a .docx or .svg holding one does not open
const XML_ILLEGAL_RE = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/g;
/** @param {any} s @returns {string} */
function xmlSafeText(s) { return String(s ?? '').replace(XML_ILLEGAL_RE, ''); }
/** @param {any} c */
function clusterLabel(c) { return (c && c.thirdOrderTitle && c.thirdOrderTitle.trim()) || '(Untitled row)'; }
/** @param {any} project @param {any} l */
const relationText = (project, l) => `"${clusterLabel(rowOf(project, l.from))}" ${linkTypeOf(l.type).sym} "${clusterLabel(rowOf(project, l.to))}"`;
/** @param {any} project @param {Record<string, any>} fields */
const loaOp = (project, fields) => ({ store: 'meta', put: { ...(project.loa || {}), id: 'loa_main', ...fields, updatedAt: Date.now() } });
// A relation between two rows in the map (the same relation twice, or B–A for one without direction, is not added)
/** @param {any} project @param {{ link: any }} a @returns {OpResult | null} */
function opAddMapRelation(project, { link }) {
  const links = Array.isArray(project.loa && project.loa.links) ? project.loa.links : [];
  if (!link || link.from === link.to || !rowOf(project, link.from) || !rowOf(project, link.to) || linkTypeKey(link.type) !== link.type) return null;
  if (links.some(l => l.type === link.type && ((l.from === link.from && l.to === link.to) || (!isDirectedLink(link.type) && l.from === link.to && l.to === link.from)))) return null;
  const m = LINK_TYPES[link.type];
  return {
    ops: [loaOp(project, { links: [...links, link] })],
    entries: [{ kind: 'map_relation', clusterIds: [link.from, link.to], category: 'line_of_argument',
      action: `Added relation: ${relationText(project, link)}`, detail: `${m.label}${link.note ? ' — ' + link.note : ''}` }]
  };
}
/** @param {any} project @param {{ linkId: string }} a @returns {OpResult | null} */
function opRemoveMapRelation(project, { linkId }) {
  const links = Array.isArray(project.loa && project.loa.links) ? project.loa.links : [];
  const l = links.find(x => x.id === linkId);
  if (!l) return null;
  return {
    ops: [loaOp(project, { links: links.filter(x => x !== l) })],
    entries: [{ kind: 'map_relation', clusterIds: [l.from, l.to], category: 'line_of_argument', action: `Removed relation: ${relationText(project, l)}`, detail: l.note || '' }]
  };
}
// A ◇ the line of argument draws on (or no longer): a card judged ◇ in a row (secId), or an empty cell marked ◇ (docId)
/** @param {any} project @param {{ rowId: string, docId: string, secId?: string | null, used: boolean }} a @param {OpNames} h @returns {OpResult | null} */
function opAspectUse(project, { rowId, docId, secId = null, used }, h) {
  const row = rowOf(project, rowId);
  if (!row) return null;
  /** @type {DbOp} */
  let op;
  let note = '';
  if (secId) {
    const sec = secOf(project, secId);
    if (!sec || relationIn(project, sec, rowId) !== 'other_aspect' || !!(sec.aspectUsedInLoa || {})[rowId] === used) return null;
    const marks = { ...(sec.aspectUsedInLoa || {}) };
    if (used) marks[rowId] = true; else delete marks[rowId];
    op = { store: 'annotations', put: { ...sec, aspectUsedInLoa: marks } };
    note = [sec.note, (sec.clusterComments || {})[rowId]].filter(Boolean).join(': ');
  } else {
    const v = (row.cellStatus || {})[docId];
    if (!v || v.status !== 'other_aspect' || !!v.usedInLoa === used) return null;
    const cell = { ...v };
    if (used) cell.usedInLoa = true; else delete cell.usedInLoa;
    op = { store: 'clusters', put: { ...row, cellStatus: { ...row.cellStatus, [docId]: cell } } };
    note = v.note || '';
  }
  const where = `${h.docName(docId) || 'Study'} (${secId ? 'in' : 'beside'} "${clusterLabel(row)}")`;
  return {
    ops: [op],
    entries: [{ kind: 'aspect_use', clusterIds: [rowId], category: 'line_of_argument',
      action: used ? `Line of argument draws on a different aspect: ${where}` : `Line of argument no longer draws on: ${where}`,
      detail: note, fromVal: used ? 'Not used' : 'Used in the line of argument', toVal: used ? 'Used in the line of argument' : 'Not used' }]
  };
}
// An independent model of one reviewer, recorded beside the others (how: where it came from) / removed
/** @param {any} project @param {{ model: any, how: string }} a @returns {OpResult | null} */
function opAddTeamModel(project, { model, how }) {
  if (!model || !(model.title || model.flow || model.narrative || (model.links && model.links.length))) return null;
  const models = Array.isArray(project.loa && project.loa.teamModels) ? project.loa.teamModels : [];
  const links = model.links || [];
  return {
    ops: [loaOp(project, { teamModels: [...models, model] })],
    entries: [{ kind: 'team_model', category: 'team_model', action: `Recorded independent model of @${model.reviewer}${model.title ? ': "' + model.title + '"' : ''}`,
      detail: `${how}\n${model.flow ? 'Flow: ' + model.flow + '\n' : ''}${links.length ? 'Relations: ' + links.map(l => `${l.from} ${linkTypeOf(l.type).sym} ${l.to}`).join('; ') + '\n' : ''}${model.narrative ? 'Narrative: ' + model.narrative : ''}` }]
  };
}
/** @param {any} project @param {{ modelId: string }} a @returns {OpResult | null} */
function opRemoveTeamModel(project, { modelId }) {
  const models = Array.isArray(project.loa && project.loa.teamModels) ? project.loa.teamModels : [];
  const m = models.find(x => x.id === modelId);
  if (!m) return null;
  return {
    ops: [loaOp(project, { teamModels: models.filter(x => x !== m) })],
    entries: [{ kind: 'team_model', category: 'team_model', action: `Removed independent model record of @${m.reviewer}${m.title ? ': "' + m.title + '"' : ''}`, detail: '' }]
  };
}
// One write-up field of Tab 4 (label: its name; show(v): how a value reads in the trail)
/** @param {any} project @param {{ key: string, value: string, category: string, label: string, show?: (v: string) => string }} a @returns {OpResult | null} */
function opWriteupField(project, { key, value, category, label, show = v => v }) {
  const old = (project.loa && project.loa[key]) || '';
  if (old === value) return null;
  return {
    ops: [loaOp(project, { [key]: value })],
    entries: [{ kind: key === 'reviewQuestion' ? 'review_question' : 'writeup', targetLabel: key, category, action: `Updated ${label}`,
      fromVal: old ? show(old) : '(empty)', toVal: value ? show(value) : '(cleared)' }]
  };
}
// The drawer's fields saved together (values: the aim, title, flow, narrative, Item 12 and the extra fields; extraFields:
// [key, input id, category] of the extra fields; labels: their names). One entry per part that changed.
/** @param {any} project @param {{ values: Record<string, string>, projectCode: string, extraFields: any[][], labels: Record<string, string> }} a @returns {OpResult | null} */
function opSaveDrawer(project, { values, projectCode, extraFields, labels }) {
  const loa = project.loa || {};
  const old = k => loa[k] || '';
  const changed = Object.keys(values).filter(k => old(k) !== values[k]);
  if (!changed.length) return null;
  const v = values;
  /** @type {Record<string, any>[]} */
  const entries = [];
  if (changed.includes('aim')) entries.push({ kind: 'aim', category: 'aim_question', action: 'Updated Phase 1 Research Aim', detail: v.aim || '(cleared)',
    fromVal: old('aim') ? old('aim').slice(0, 90) : '(none)', toVal: v.aim ? v.aim.slice(0, 90) : '(cleared)' });
  if (['title', 'flow', 'narrative'].some(k => changed.includes(k))) entries.push({ kind: 'line_of_argument', category: 'line_of_argument',
    action: `Updated Line of Argument Synthesis${v.title ? ': "' + v.title + '"' : ''}`,
    detail: `${v.flow ? 'Model Flow: ' + v.flow + '\n' : ''}${v.narrative ? 'Narrative: ' + v.narrative : ''}`,
    fromVal: old('title') || old('flow') || old('narrative') ? `${old('title') || '(Untitled)'} — ${(old('narrative') || old('flow')).slice(0, 70)}...` : '(Initial Draft)',
    toVal: `${v.title || '(Untitled)'} — ${(v.narrative || v.flow || '').slice(0, 70)}...` });
  // One entry per extra field that changed (alternative interpretations, Item 16, team merge)
  extraFields.filter(([k]) => changed.includes(k)).forEach(([k, , cat]) => entries.push({
    kind: ({ alternativeInterpretations: 'alternative_interpretations', modelContext: 'model_context', teamMergeNote: 'team_merge_note' })[k], targetLabel: k,
    category: cat, action: `Updated ${labels[k]}`, detail: `${labels[k]}: ${v[k] || '(cleared)'}`,
    fromVal: old(k).slice(0, 90) || '(Initial Draft)', toVal: (v[k] || '').slice(0, 90) || '(cleared)' }));
  if (changed.includes('relateOutcome')) entries.push({ kind: 'relate_outcome', category: 'relating_studies',
    action: 'Updated Phase 4: Outcome of Relating Studies (eMERGe item 12)', detail: v.relateOutcome ? 'Outcome: ' + v.relateOutcome : '(cleared)',
    fromVal: old('relateOutcome') ? `${old('relateOutcome').slice(0, 70)}...` : '(Initial Draft)', toVal: v.relateOutcome ? `${v.relateOutcome.slice(0, 70)}...` : '(cleared)' });
  return { ops: [loaOp(project, { projectCode, ...values })], entries };
}

// ---- Studies: order, study #1, removal, study info and appraisal (studies-pdf.js) ----
/** @param {any} project @param {any} id */
const docOf = (project, id) => (project.docs || []).find(d => d && d.id === id) || null;
// The translation-order strategy (labels: the strategies' names, as shown)
/** @param {any} project @param {{ next: string, rationale?: string, reason?: string, labels: Record<string, string> }} a @returns {OpResult | null} */
function opOrderStrategy(project, { next, rationale = '', reason = '', labels }) {
  const loa = project.loa || {};
  const prev = labels[loa.orderStrategy] ? loa.orderStrategy : 'index';
  if (!labels[next] || prev === next) return null;
  return {
    ops: [loaOp(project, { orderStrategy: next, ...(rationale ? { orderRationale: rationale } : {}) })], // (the reason is reused in the Methods Summary)
    entries: [{ kind: 'order_strategy', category: 'study_order', action: `Set translation-order strategy: ${labels[next]}`,
      detail: reason || 'Changed in the study list.', fromVal: labels[prev], toVal: labels[next], rationale }]
  };
}
// The studies in a new order (ids: every study, in that order; only those whose number changes are written), with the
// entries about it and any other writes (extraOps)
/** @param {any} project @param {{ ids: string[], entries?: Record<string, any>[], extraOps?: DbOp[] }} a @returns {OpResult} */
function opStudyOrder(project, { ids, entries = [], extraOps = [] }) {
  const list = ids.map(id => docOf(project, id)).filter(Boolean);
  return { ops: [...list.flatMap((d, i) => d.order === i ? [] : [{ store: 'docs', put: { ...d, order: i } }]), ...extraOps], entries };
}
// Study #1 is where translation starts. Rows keep the study that established them; when #1 changes, rows established by the
// former #1 (or flagged by an earlier change) are marked for re-reading, and rows back on their own basis lose the mark.
// Returns the writes (with study #1 remembered in the model) and their entries; bookkeeping (no entry, quiet) when #1 is
// remembered for the first time or only its name changed; null when nothing changes.
/** @param {any} project @param {OpNames} h @returns {(OpResult & { quiet: boolean, affected: number }) | null} */
function opBaselineCheck(project, h) {
  const loa = project.loa || {};
  const prevId = loa.baselineDocId || null, prevName = loa.baselineDocName || '';
  const now = (project.docs || [])[0] || null;
  const nowId = now ? now.id : null, nowName = now ? (h.docName(nowId) || '') : '';
  if (prevId === nowId && (!now || prevName === nowName)) return null;
  const remember = { store: 'meta', put: { ...loa, id: 'loa_main', baselineDocId: nowId, baselineDocName: nowName } };
  if (!prevId || !nowId || prevId === nowId) return { ops: [remember], entries: [], quiet: true, affected: 0 };
  /** @type {DbOp[]} */
  const ops = [remember];
  /** @type {Record<string, any>[]} */
  const entries = [];
  const reverted = (project.clusters || []).filter(c => c.baselineChange && (c.baselineChange.fromDocId === nowId || c.baseDocId === nowId));
  reverted.forEach(c => { const next = { ...c }; delete next.baselineChange; ops.push({ store: 'clusters', put: next }); });
  if (reverted.length) entries.push({ kind: 'baseline_rows', category: 'study_order',
    action: `Study #1 is ${nowName}: ${reverted.length} row(s) are back on the basis they were built on`,
    detail: `Re-reading flag cleared for: ${reverted.map(c => c.thirdOrderTitle || '(Untitled Row)').join('; ')}`, clusterIds: reverted.map(c => c.id) });
  const affected = (project.clusters || []).filter(c => !reverted.includes(c) && (c.baseDocId === prevId || c.baselineChange));
  const at = Date.now();
  affected.forEach(c => {
    const orig = c.baselineChange;
    ops.push({ store: 'clusters', put: { ...c, baselineChange: { at, fromDocId: orig ? orig.fromDocId : prevId, fromName: orig ? orig.fromName : prevName, toDocId: nowId, toName: nowName } } });
  });
  if (affected.length) entries.push({ kind: 'baseline_rows', category: 'study_order',
    action: `Study #1 changed: ${affected.length} 3rd Order row(s) established by an earlier #1 need re-reading`,
    detail: `#1 was ${prevName || 'another study'}; it is now ${nowName}. These rows keep the study that established them`
      + ' (the other studies were translated into its construct); no judgement was changed. Re-read each row, or make the new #1 its base.'
      + `\nRows: ${affected.map(c => c.thirdOrderTitle || '(Untitled Row)').join('; ')}`,
    fromVal: `#1: ${prevName}`, toVal: `#1: ${nowName}`, clusterIds: affected.map(c => c.id) });
  return { ops, entries, quiet: false, affected: affected.length };
}
// A study removed from the synthesis with its PDF, its constructs and quotes, and the references to it (purgeDocRefs; a row's
// ◆ base is kept: it tells which rows that study established). refs: what Undo needs to put the references back.
/** @param {any} project @param {{ docId: string, why: string }} a @param {OpNames} h @returns {(OpResult & { refs: any }) | null} */
function opRemoveStudy(project, { docId, why }, h) {
  const doc = docOf(project, docId);
  if (!doc) return null;
  const toDel = (project.annotations || []).filter(a => a.docId === docId);
  const refs = purgeDocRefs(project, docId);
  const rest = (project.docs || []).filter(d => d.id !== docId);
  const wasFirst = (project.docs || [])[0] === doc;
  return {
    ops: [{ store: 'docs', del: docId }, { store: 'pdf_binaries', del: docId }, ...toDel.map(a => ({ store: 'annotations', del: a.id })), ...refs.ops],
    entries: [{ kind: 'study_remove', category: 'study_order', rationale: why,
      action: `Removed Study from the Synthesis: ${h.docName(docId) || 'Study'}${wasFirst ? ' (was the #1 study)' : ''}`,
      detail: `"${doc.title || doc.name}" was deleted together with ${toDel.length} extracted construct(s)/quote(s).${wasFirst && rest[0] ? ` New #1 study: ${h.docName(rest[0].id) || 'Study'}.` : ''}`,
      fromVal: `${rest.length + 1} studies`, toVal: `${rest.length} studies` }],
    refs
  };
}
// The fields of the study info dock (fields: the values as entered; doi already tidied). One entry for each part that
// changed: subgroup, appraisal / richness, the study overview, the companion paper. nameOf(fields): the study's new name.
/** @param {any} project @param {{ docId: string, fields: Record<string, any> }} a @param {OpNames & { nameOf?: (d: any) => string }} h @returns {OpResult | null} */
function opStudyInfo(project, { docId, fields }, h) {
  const doc = docOf(project, docId);
  if (!doc) return null;
  const next = { ...doc, ...fields };
  const name = h.nameOf ? h.nameOf(next) : (h.docName(docId) || 'Study');
  const summary = d => `${d.appraisalTool}:${d.quality || 'None'}| Richness:${d.richness || 'None'}`;
  /** @type {Record<string, any>[]} */
  const entries = [];
  if ((doc.group || '') !== (next.group || '')) entries.push({ kind: 'subgroup', category: 'context_appraisal', action: `Set subgroup for ${name}`, fromVal: doc.group || '(none)', toVal: next.group || '(none)' });
  if (summary(doc) !== summary(next)) entries.push({ kind: 'appraisal', category: 'context_appraisal', action: `Updated Critical Appraisal / Richness for ${name}`,
    detail: `Setting: ${next.setting || '-'} | Sample: ${next.participants || '-'} | Note: ${next.contextNote || '-'}`, fromVal: summary(doc), toVal: summary(next) });
  if ((doc.studyOverview || '') !== (next.studyOverview || '')) entries.push({ kind: 'study_overview', category: 'reading_extraction',
    action: `${doc.studyOverview ? 'Revised' : 'Wrote'} Study Overview / Key Metaphors for ${name}`,
    detail: 'Phase 3–4: the account read as a whole (storyline, key metaphors and how they relate) before / alongside construct extraction.',
    fromVal: doc.studyOverview || '(Empty)', toVal: next.studyOverview || '(Empty)' });
  if ((doc.companionOf || '') !== (next.companionOf || '')) entries.push({ kind: 'companion', category: 'context_appraisal',
    action: next.companionOf ? `Linked ${name} as a companion paper (same primary study)` : `Unlinked companion paper: ${name}`,
    detail: next.companionOf ? `Same primary study as ${h.docName(next.companionOf) || 'Study'} (eMERGe item 10).` : '',
    fromVal: doc.companionOf ? (h.docName(doc.companionOf) || 'Study') : '(separate study)', toVal: next.companionOf ? (h.docName(next.companionOf) || 'Study') : '(separate study)' });
  if (Object.keys(fields).every(k => stableJson(doc[k]) === stableJson(next[k]))) return null;
  return { ops: [{ store: 'docs', put: next }], entries };
}
// One answer, reason or summary text of an appraisal checklist (field: 'appraisalItems' with a question id, or
// 'appraisalSummary'; what / detail / from / to: how the entry names it)
/** @param {any} project @param {{ docId: string, tool: string, field: string, id?: string | null, patch: Record<string, any>, what: string, detail: string, from: string, to: string }} a @param {OpNames} h @returns {OpResult | null} */
function opAppraisalAnswer(project, { docId, tool, field, id = null, patch, what, detail, from, to }, h) {
  const doc = docOf(project, docId);
  if (!doc || (from || '') === (to || '')) return null;
  const all = doc[field] && typeof doc[field] === 'object' ? doc[field] : {};
  const cur = all[tool] && typeof all[tool] === 'object' ? all[tool] : {};
  const part = id ? { ...cur, [id]: { ...(cur[id] || {}), ...patch } } : { ...cur, ...patch };
  return {
    ops: [{ store: 'docs', put: { ...doc, [field]: { ...all, [tool]: part } } }],
    entries: [{ kind: 'appraisal_answer', category: 'context_appraisal', action: `Appraisal (${tool} ${what}) for ${h.docName(docId) || 'Study'}: ${from ? 'changed' : 'recorded'}`,
      detail, fromVal: from || '', toVal: to || '' }]
  };
}

// ---- Compare: what is taken over from another reviewer's file (compare.js) ----
// A peer row that is here now (imported after its constructs, or a local row with the same title): the writes that place the
// constructs waiting for it (_peerRows), with the peer's judgement, cell note and mark there (what a construct already has in
// that row here is kept). peerRowId: the row's id in the peer's file; localRowId: the row here; newRow: that row when it is
// written in the same transaction (not in the project yet). Returns { ops, count } (count: constructs placed).
/** @param {any} project @param {string} peerRowId @param {string} [localRowId] @param {any} [newRow] */
function peerRowPlacementOps(project, peerRowId, localRowId = peerRowId, newRow = null) {
  /** @type {DbOp[]} */
  const ops = [];
  const placed = [];
  for (const a of project.annotations || []) {
    const w = a.type === 'second_order' && a._peerRows && a._peerRows[peerRowId];
    if (!w) continue;
    const peerFields = {};
    ANNOTATION_ROW_FIELDS.forEach(k => { if (k in w) peerFields[k] = w[k]; });
    const c = { ...a, clusterIds: [...(a.clusterIds || [])], _peerRows: { ...a._peerRows } };
    const fields = /** @type {Record<string, any>} */ ({ ...peerFields, ...rowFieldsOf(a, localRowId) });
    if (fields.aspectUsedInLoa && fields.clusterRelations !== 'other_aspect') delete fields.aspectUsedInLoa; // the mark goes with ◇ only
    putIntoRow(c, localRowId, fields);
    delete c._peerRows[peerRowId];
    if (!Object.keys(c._peerRows).length) delete c._peerRows;
    ops.push({ store: 'annotations', put: c });
    placed.push(c);
  }
  // As a placement made here: the row's base if not set yet, and no empty-cell note for this study (placementOpsFor)
  ops.push(...placementOpsFor(newRow ? { ...project, clusters: [...(project.clusters || []), newRow] } : project, placed));
  return { ops, count: placed.length };
}
// A matched construct marked "Agreed (for now)" with the other reviewer; their label is taken where this one has none,
// or noted in the team note where it differs
/** @param {any} project @param {{ secId: string, peerNote: string, peerReviewer: string }} a @param {OpNames} h @returns {OpResult | null} */
function opProvisionalAgreement(project, { secId, peerNote, peerReviewer }, h) {
  const l = annoOf(project, secId);
  if (!l) return null;
  const next = { ...l, concordanceStatus: 'agreed' };
  if (peerNote && !l.note) next.note = peerNote;
  else if (peerNote && peerNote !== l.note && !(l.concordanceNote || '').includes(peerNote)) next.concordanceNote = `[Peer @${peerReviewer} label: ${peerNote}] ${l.concordanceNote || ''}`.trim();
  return {
    ops: [{ store: 'annotations', put: next }],
    entries: [{ kind: 'provisional_agreement', category: 'concordance', action: `Recorded provisional agreement (for now) with @${peerReviewer} (${h.docName(l.docId) || 'Study'}, p.${l.page})`,
      detail: `"${String(l.text || '').slice(0, 75)}..."`, toVal: 'Agreed (for now)' }]
  };
}
// A peer construct set aside (record added) or reconsidered (record taken out of the list kept in the model)
/** @param {any} project @param {{ add?: any, remove?: ((r: any) => boolean) | null, action: string, detail: string }} a @returns {OpResult} */
function opPeerSetAside(project, { add = null, remove = null, action, detail }) {
  const list = Array.isArray(project.loa && project.loa.peerSetAside) ? project.loa.peerSetAside : [];
  const next = add ? [...list, add] : list.filter(r => !(remove && remove(r)));
  return { ops: [loaOp(project, { peerSetAside: next })], entries: [{ kind: 'peer_set_aside', category: 'concordance', action, detail }] };
}
// The other reviewer's map relations between rows that are here by title (a relation already here is not added twice)
/** @param {any} project @param {{ peerLinks: any[], peerReviewer: string, newId: () => string }} a @returns {OpResult | null} */
function opImportPeerRelations(project, { peerLinks, peerReviewer, newId }) {
  const byTitle = t => (project.clusters || []).find(c => (c.thirdOrderTitle || '').trim().toLowerCase() === String(t || '').trim().toLowerCase());
  const links = [...((project.loa && project.loa.links) || [])];
  let skipped = 0;
  for (const l of peerLinks || []) {
    const f = l && byTitle(l.from), t = l && byTitle(l.to);
    if (!f || !t || f.id === t.id || linkTypeKey(l.type) !== l.type) { skipped++; continue; } // an unknown type is not a relation here
    if (links.some(x => x.type === l.type && ((x.from === f.id && x.to === t.id) || (!isDirectedLink(l.type) && x.from === t.id && x.to === f.id)))) continue;
    links.push({ id: newId(), from: f.id, to: t.id, type: l.type, note: (l.note ? l.note + ' ' : '') + `[from @${peerReviewer}]` });
  }
  const added = links.length - ((project.loa && project.loa.links) || []).length;
  if (!added) return null;
  return {
    ops: [loaOp(project, { links })],
    entries: [{ kind: 'peer_relations', category: 'team_model', action: `Imported ${added} concept relation(s) from @${peerReviewer}'s model`,
      detail: skipped ? `${skipped} relation(s) skipped: the rows were not found here by title (import those rows first).` : '' }]
  };
}
// A row of the other reviewer's file added here (row: as it will be stored), with the constructs that were waiting for it
/** @param {any} project @param {{ row: any, peerRowId: string, peerReviewer: string }} a @returns {OpResult | null} */
function opImportPeerRow(project, { row, peerRowId, peerReviewer }) {
  if (!row || rowOf(project, row.id)) return null;
  // An empty-cell record for a study of theirs that is not here is not kept (no row here names a study that is not here)
  if (isPlainObject(row.cellStatus)) {
    const docIds = new Set((project.docs || []).map(d => d.id));
    row = { ...row, cellStatus: Object.fromEntries(Object.entries(row.cellStatus).filter(([id]) => docIds.has(id))) };
  }
  const waiting = peerRowPlacementOps(project, peerRowId, row.id, row);
  return {
    ops: [{ store: 'clusters', put: row }, ...waiting.ops],
    entries: [{ kind: 'peer_row_import', clusterIds: [row.id], category: 'concordance', action: `Imported 3rd Order Row from @${peerReviewer}`,
      toVal: row.thirdOrderTitle || '(Untitled)',
      detail: waiting.count ? `${waiting.count} construct(s) imported earlier from @${peerReviewer} placed in this row, with their judgements and cell notes.` : '' }]
  };
}
// The other reviewer's audit trail entries that are not here yet, so the shared trail shows both reviewers
/** @param {any} project @param {{ logs: any[], peerReviewer: string }} a @returns {OpResult | null} */
function opMergePeerLogs(project, { logs, peerReviewer }) {
  const have = new Set((project.logs || []).map(l => l.id));
  const add = [];
  for (const pl of logs || []) {
    if (!pl || !pl.id || have.has(pl.id)) continue;
    have.add(pl.id);
    add.push({ ...pl, reviewer: pl.reviewer || peerReviewer });
  }
  if (!add.length) return null;
  return {
    ops: add.map(e => ({ store: 'logs', put: e })),
    entries: [{ kind: 'peer_logs', category: 'concordance', action: `Merged ${add.length} audit trail entries from @${peerReviewer}`, detail: 'Both reviewers\' decisions now appear in one trail.' }]
  };
}
// Constructs waiting for a peer row placed in a row here of the same title
/** @param {any} project @param {{ peerRowId: string, rowId: string, peerReviewer: string, peerTitle: string }} a @returns {OpResult | null} */
function opPeerPlacement(project, { peerRowId, rowId, peerReviewer, peerTitle }) {
  const row = rowOf(project, rowId);
  const { ops, count } = peerRowPlacementOps(project, peerRowId, rowId);
  if (!row || !count) return null;
  return {
    ops,
    entries: [{ kind: 'peer_placement', clusterIds: [rowId], category: 'concordance', action: `Placed ${count} construct(s) imported from @${peerReviewer} in "${rowName(row)}"`,
      detail: `The row matches @${peerReviewer}'s row "${peerTitle || ''}"; their judgements and cell notes came with them.` }]
  };
}

// Two row titles that name the same row (trimmed, case-insensitive; an empty title names none)
/** @param {any} a @param {any} b */
function sameRowTitle(a, b) { return !!(a && b && String(a).trim().toLowerCase() === String(b).trim().toLowerCase()); }
// The other reviewer's row id → the row here: same id, else same title (the rule that shows "✓ Already in Matrix"); a local
// row id the peer's file also uses maps to itself
// confirmed: peer row id → row here, as the reviewer confirmed it in this comparison (suggestPeerRowMatches); it comes first
/** @param {any} project @param {any[]} peerClusters @param {Record<string, string>} [confirmed] @returns {Record<string, string>} */
function peerRowMapOf(project, peerClusters, confirmed = {}) {
  const rows = project.clusters || [];
  /** @type {Record<string, string>} */
  const map = {};
  (peerClusters || []).forEach(pc => {
    if (!pc) return;
    const local = (confirmed[pc.id] && rows.find(c => c.id === confirmed[pc.id])) || rows.find(c => c.id === pc.id) || rows.find(c => sameRowTitle(c.thirdOrderTitle, pc.thirdOrderTitle));
    if (local) map[pc.id] = local.id;
  });
  rows.forEach(c => { if (!map[c.id]) map[c.id] = c.id; });
  return map;
}
// A study of the other reviewer's file added here (without its PDF), as it will be stored: the study ids it names become the
// local ones (docMap: peer id → local id), "same primary study as" a study not here is dropped, and its within-study
// relationships wait until both their constructs are imported (setAsideConceptLinks)
/** @param {any} project @param {{ peerDoc: any, docMap: Record<string, string> }} a @param {Partial<OpNames>} [h] */
function peerStudyStub(project, { peerDoc, docMap }, h) {
  const docs = project.docs || [];
  const named = remapDocRecord({ ...deepCopy(peerDoc), hasBinary: false, fpDone: !!peerDoc.sha256, order: docs.length }, id => docMap[id]);
  return normDocBy(h, setAsideConceptLinks(dropGoneDocRefs(named, new Set(docs.map(d => d.id)))));
}
// A construct or quote of the other reviewer's file imported into study docId, with the team status chosen (status). Its links
// become links here: a quote's 2nd Order constructs through annoMap (peer construct id → id here; one not here yet is kept in
// _peerParentIds), a construct's rows through the peer's rows (peerClusters: same id, else same title; a row not here yet is
// kept in _peerRows with the judgement, cell note, mark and the row's title, see peerRowPlacementOps). What waited for it comes
// along in the same transaction: the peer's quotes of this study waiting for this construct, and a within-study relationship
// waiting for it (attachWaitingConceptLinks). Its placements do in the rows what placing does (placementOpsFor). newId: an id
// when the peer's is taken or unsafe. Returns also id (the construct's id here) and peerId (its id in the peer's file).
/** @param {any} project @param {{ peerAnno: any, docId: string, status: string, peerReviewer: string, annoMap?: Record<string, string>, peerClusters?: any[], confirmedRows?: Record<string, string>, newId: () => string }} a @param {OpNames} h @returns {(OpResult & { id: string, peerId: string }) | null} */
function opImportPeerConstruct(project, { peerAnno, docId, status, peerReviewer, annoMap = {}, peerClusters = [], confirmedRows = {}, newId }, h) {
  const targetDoc = (project.docs || []).find(d => d.id === docId);
  if (!peerAnno || !targetDoc) return null;
  const raw = deepCopy(peerAnno);
  const peerId = raw.id;
  // Its own id where that is safe and free (a foreign file may carry any characters)
  if (!raw.id || !/^[\w.-]+$/.test(String(raw.id)) || annoOf(project, raw.id)) raw.id = newId();
  if (raw.type === 'first_order') {
    const ok = [], waiting = [];
    (Array.isArray(raw.parentIds) ? raw.parentIds : []).forEach(pid => {
      const mapped = annoMap[pid] || pid;
      const sec = secOf(project, mapped);
      if (sec && sec.docId === docId) ok.push(mapped); else waiting.push(pid);
    });
    raw.parentIds = [...new Set(ok)];
    if (waiting.length) raw._peerParentIds = waiting; else delete raw._peerParentIds;
  }
  if (raw.type !== 'second_order') { // only a 2nd Order construct is placed in rows
    delete raw.clusterIds;
    ANNOTATION_ROW_FIELDS.forEach(k => { delete raw[k]; });
  } else {
    const rowMap = peerRowMapOf(project, peerClusters, confirmedRows);
    if (!Array.isArray(raw.clusterIds)) raw.clusterIds = [];
    /** @type {Record<string, any>} */
    const waitingRows = {};
    raw.clusterIds.forEach(id => {
      if (!id || rowMap[id]) return;
      const pRow = (peerClusters || []).find(c => c && c.id === id);
      waitingRows[id] = pRow && pRow.thirdOrderTitle ? { _title: pRow.thirdOrderTitle } : {}; // the title lets a row made here later take them in
      ANNOTATION_ROW_FIELDS.forEach(k => { if (raw[k] && typeof raw[k] === 'object' && id in raw[k]) waitingRows[id][k] = raw[k][id]; });
    });
    // Each row here takes its fields from one of their rows (the first in their list that maps to it), never a mix of two
    /** @type {Record<string, string>} */
    const from = {};
    raw.clusterIds.forEach(id => { if (id && rowMap[id] && !(rowMap[id] in from)) from[rowMap[id]] = id; });
    raw.clusterIds = Object.keys(from);
    ANNOTATION_ROW_FIELDS.forEach(k => {
      const src = raw[k] && typeof raw[k] === 'object' && !Array.isArray(raw[k]) ? raw[k] : {};
      /** @type {Record<string, any>} */
      const out = {};
      Object.entries(from).forEach(([local, peer]) => { if (Object.prototype.hasOwnProperty.call(src, peer)) out[local] = src[peer]; });
      raw[k] = out;
    });
    // The line-of-argument mark goes with a ◇ judgement in that row
    Object.keys(raw.aspectUsedInLoa).forEach(id => { if (raw.aspectUsedInLoa[id] && raw.clusterRelations[id] !== 'other_aspect') delete raw.aspectUsedInLoa[id]; });
    if (Object.keys(waitingRows).length) raw._peerRows = waitingRows; else delete raw._peerRows;
  }
  if (raw.type === 'second_order' && docId === ((project.docs || [])[0] || {}).id) raw.indexSeeded = true;
  const peerNote = String(peerAnno.concordanceNote || '').trim();
  const imported = normAnnoBy(h, {
    ...raw,
    docId,
    by: peerAnno.by || peerReviewer,
    concordanceStatus: status,
    // The peer's own team-discussion note comes along, after where it came from
    concordanceNote: `Imported from @${peerReviewer} via JSON Diff/Merge.` + (peerNote ? `\n@${peerReviewer}'s note: ${peerNote}` : '')
  });
  /** @type {DbOp[]} */
  const ops = [{ store: 'annotations', put: imported }, ...placementOpsFor(project, [imported])];
  if (imported.type === 'second_order') {
    // The peer's quotes of this study imported earlier and waiting for this construct are linked to it
    (project.annotations || []).forEach(a => {
      const waiting = Array.isArray(a._peerParentIds) ? a._peerParentIds : [];
      if (a.type !== 'first_order' || a.docId !== docId || !waiting.includes(peerId)) return;
      const q = { ...a, parentIds: [...new Set([...(Array.isArray(a.parentIds) ? a.parentIds : []), imported.id])], _peerParentIds: waiting.filter(x => x !== peerId) };
      if (!q._peerParentIds.length) delete q._peerParentIds;
      ops.push({ store: 'annotations', put: q });
    });
    const withLinks = attachWaitingConceptLinks(targetDoc, peerId, imported.id);
    if (withLinks) ops.push({ store: 'docs', put: withLinks });
  }
  const label = String(status || '').toUpperCase();
  return {
    id: imported.id, peerId,
    ops,
    entries: [{ kind: 'peer_import', category: 'concordance',
      action: `Imported Peer Construct from @${peerReviewer} as ${label} (${h.docName(docId) || 'Study'}, p.${imported.page})`,
      detail: `"${String(imported.text || '').slice(0, 80)}..."`,
      toVal: `${imported.type === 'second_order' ? '2nd Order' : '1st Order'} [${label}]` }]
  };
}

// The other reviewer's rows that are not here by id or title (renamed, or worded differently): the rows here that hold the same
// constructs, by the pairs of constructs worked out in the comparison (annoMap: peer construct id → id here). Only candidates:
// that two rows are the same interpretation is the reviewer's reading, confirmed with opConfirmPeerRow. Returns, per such peer
// row, up to two rows here with the number of its constructs they share ({ peerRowId, candidates: [{ rowId, shared, peerCount,
// localCount }] }), best first.
/** @param {any} project @param {{ peerClusters: any[], peerAnnotations: any[], annoMap: Record<string, string>, confirmed?: Record<string, string> }} a */
function suggestPeerRowMatches(project, { peerClusters, peerAnnotations, annoMap, confirmed = {} }) {
  const rowMap = peerRowMapOf(project, peerClusters, confirmed);
  const out = [];
  (peerClusters || []).forEach(pc => {
    if (!pc || rowMap[pc.id]) return;
    const mine = (peerAnnotations || []).filter(a => a && a.type === 'second_order' && (a.clusterIds || []).includes(pc.id));
    const counts = new Map();
    mine.forEach(a => {
      const here = secOf(project, annoMap[a.id]);
      ((here && here.clusterIds) || []).forEach(rid => counts.set(rid, (counts.get(rid) || 0) + 1));
    });
    const candidates = [...counts.entries()].filter(([rid]) => rowOf(project, rid)).map(([rowId, shared]) => ({
      rowId, shared, peerCount: mine.length,
      localCount: (project.annotations || []).filter(a => a.type === 'second_order' && (a.clusterIds || []).includes(rowId)).length
    })).sort((x, y) => (y.shared - x.shared) || (y.shared / (x.peerCount + y.localCount - y.shared) - x.shared / (x.peerCount + x.localCount - x.shared)) || String(x.rowId).localeCompare(String(y.rowId)))
      .slice(0, 2);
    if (candidates.length) out.push({ peerRowId: pc.id, candidates });
  });
  return out;
}
// The reviewer reads a row of the other reviewer's file as the same interpretation as a row here (a suggestion confirmed):
// the constructs that were waiting for that row are placed in the row here, with the peer's judgements and notes, and the
// reading is entered in the trail (with the number of constructs the two rows share)
/** @param {any} project @param {{ peerRowId: string, peerTitle: string, rowId: string, peerReviewer: string, shared: number }} a @returns {OpResult | null} */
function opConfirmPeerRow(project, { peerRowId, peerTitle, rowId, peerReviewer, shared }) {
  const row = rowOf(project, rowId);
  if (!row) return null;
  const waiting = peerRowPlacementOps(project, peerRowId, rowId);
  return {
    ops: waiting.ops,
    entries: [{ kind: 'peer_row_match', clusterIds: [rowId], category: 'concordance',
      action: `Read @${peerReviewer}'s row "${peerTitle || '(Untitled)'}" as the same interpretation as "${rowName(row)}"`,
      detail: `The two rows share ${shared} construct(s).` + (waiting.count ? ` ${waiting.count} construct(s) imported from @${peerReviewer} were placed in this row, with their judgements and cell notes.` : '') }]
  };
}

// ---- The audit trail (audit-view.js) and who did what (app.js) ----
// A reason added to an entry later: it keeps when it was written and every earlier wording (no entry about it: the entry
// itself shows it)
/** @param {any} project @param {{ logId: string, reason: string, at: number }} a @returns {OpResult | null} */
function opTrailReason(project, { logId, reason, at }) {
  const log = (project.logs || []).find(l => l.id === logId);
  const prev = log ? (log.rationale || '').trim() : '';
  if (!log || prev === reason) return null;
  const history = Array.isArray(log.rationaleHistory) ? log.rationaleHistory : [];
  return { ops: [{ store: 'logs', put: { ...log, rationale: reason, rationaleAt: at, rationaleHistory: prev ? [...history, { text: prev, at: log.rationaleAt || log.timestamp }] : history } }], entries: [] };
}
// An entry deleted from the trail: the deletion itself is recorded, with what the entry said (when: its time as shown;
// categoryLabel: its category's name)
/** @param {any} project @param {{ logId: string, when: string, categoryLabel: string }} a @returns {OpResult | null} */
function opDeleteTrailEntry(project, { logId, when, categoryLabel }) {
  const log = (project.logs || []).find(l => l.id === logId);
  if (!log) return null;
  return {
    ops: [{ store: 'logs', del: logId }],
    entries: [{ kind: 'trail_delete', targetId: logId, category: 'audit_edit', action: `Deleted an audit trail entry: ${log.action}`,
      detail: `Original entry (${when}, @${log.reviewer || 'Unknown'}, ${categoryLabel})${log.detail ? ':\n' + log.detail : ''}`,
      fromVal: log.fromVal || '', toVal: log.toVal || '', clusterIds: log.clusterIds || null }]
  };
}
// The reviewer an item is attributed to (store: annotations / clusters / logs; what: how the entry names the item)
/** @param {any} project @param {{ store: string, id: string, reviewer: string, what: string }} a @returns {OpResult | null} */
function opItemReviewer(project, { store, id, reviewer, what }) {
  const list = store === 'logs' ? project.logs : store === 'clusters' ? project.clusters : project.annotations;
  const item = (list || []).find(x => x && x.id === id);
  const field = store === 'logs' ? 'reviewer' : 'by';
  if (!item || !reviewer || item[field] === reviewer) return null;
  return {
    ops: [{ store, put: { ...item, [field]: reviewer } }],
    entries: [{ kind: 'reviewer_change', category: 'audit_edit', action: 'Changed the reviewer attributed to an item', detail: `The ${what} is now attributed to @${reviewer}.`,
      fromVal: '@' + (item[field] || 'Reviewer'), toVal: '@' + reviewer,
      clusterIds: store === 'clusters' ? [item.id] : store === 'logs' ? (item.clusterIds || null) : (item.type === 'second_order' ? liveRowsOf(project, item) : null) }]
  };
}
// Everything attributed to one reviewer ID attributed to another (a change of name only: the same person)
/** @param {any} project @param {{ from: string, to: string }} a @returns {OpResult | null} */
function opReattributeAll(project, { from, to }) {
  /** @type {DbOp[]} */
  const ops = [];
  (project.annotations || []).forEach(a => { if (a.by === from) ops.push({ store: 'annotations', put: { ...a, by: to } }); });
  (project.clusters || []).forEach(c => { if (c.by === from) ops.push({ store: 'clusters', put: { ...c, by: to } }); });
  const items = ops.length;
  (project.logs || []).forEach(l => { if (l.reviewer === from) ops.push({ store: 'logs', put: { ...l, reviewer: to } }); });
  if (!ops.length) return null;
  return {
    ops,
    entries: [{ kind: 'reviewer_bulk', category: 'audit_edit', action: `Attributed all items of @${from} to @${to}`,
      detail: `${items} construct(s) / row(s) and ${ops.length - items} audit trail entries.`, fromVal: '@' + from, toVal: '@' + to }]
  };
}
// The project code, the Phase 1 aim and the review question (prevCode: the code before; '' for a first setup)
/** @param {any} project @param {{ code: string, aim: string, question: string, prevCode: string }} a @returns {OpResult} */
function opProjectSetup(project, { code, aim, question, prevCode }) {
  const loa = project.loa || {};
  const prevAim = loa.aim || '';
  const changed = prevAim !== aim || (loa.reviewQuestion || '') !== question || (prevCode && prevCode !== code);
  /** @type {Record<string, any>[]} */
  const entries = [];
  if (changed) entries.push({ kind: 'project_setup', category: 'aim_question', action: `Configured Project [${code}] & Phase 1 Research Aim`,
    detail: (aim ? `Phase 1 Aim: ${aim}` : 'Project code configured (Phase 1 Aim left blank).') + (question ? `\nReview question: ${question}` : ''),
    fromVal: prevCode ? `[${prevCode}] ${prevAim.slice(0, 60)}` : '(Initial Setup)', toVal: `[${code}] ${aim.slice(0, 60)}` });
  return { ops: [loaOp(project, { projectCode: code, aim, reviewQuestion: question })], entries };
}

// ======================= Merging and splitting 3rd Order rows (matrix.js) =======================
// What a merge / split writes, worked out from the project without changing it: the caller writes plan.ops (commitOps) and
// keeps plan.before / plan.after for Undo. helpers give the names used in the notes and the log: docName(id) (null for a
// study not here), relLabel(rel) ('Reciprocal'…), rowTitle(row). Without them, ids and relation keys are used (tests).
const MERGE_ROW_FIELDS = ['translationSummary', 'synthesisNote', 'reflexiveNote', 'concordanceNote', 'cerqualExplanation', 'cellStatus', 'baseDocId', 'historyFrom', 'baselineChange'];
const pickFields = (c, fields) => { const o = {}; fields.forEach(f => { o[f] = c[f] === undefined ? undefined : deepCopy(c[f]); }); return o; };
const annRowState = (a, ids) => ({ id: a.id, member: ids.map(id => (a.clusterIds || []).includes(id)), keys: ANNOTATION_ROW_FIELDS.map(k => ids.map(id => (a[k] || {})[id])) });
// Text carried from another row is kept, marked with where it came from
const carryText = (into, from, title) => from && from.trim() ? (into && into.trim() ? into.trim() + '\n\n' : '') + `[From row "${title}"] ` + from.trim() : (into || '');
function rowPlanHelpers(project, h = {}) {
  return {
    docName: h.docName || (id => ((project.docs || []).some(d => d.id === id) ? String(id) : null)),
    relLabel: h.relLabel || (r => r),
    rowTitle: h.rowTitle || (c => (c && c.thirdOrderTitle && c.thirdOrderTitle.trim()) || '(Untitled row)')
  };
}
// A construct as a copy whose row fields can be changed (the record in the project is not touched)
const copyForRows = a => ({ ...a, clusterIds: [...(a.clusterIds || [])], clusterRelations: { ...(a.clusterRelations || {}) }, clusterComments: { ...(a.clusterComments || {}) } });

// Row src goes into row tgt. A judgement is a reading against the study that established the row (◆): when the two rows were
// established by different studies, a card's judgement in the source row does not carry over; it starts unjudged in the
// merged row and the earlier judgement is kept in its cell note, to be read again. A target row with "No single base" (null)
// stays so; one whose base is not set yet ('') takes the source row's. Texts of the source row are added, marked with their
// origin; empty-cell records are kept where the merged row still has nothing of that study; map relations follow the row.
/** @param {any} project @param {string} srcId @param {string} tgtId @param {any} [helpers] */
function planMergeRows(project, srcId, tgtId, helpers) {
  const H = rowPlanHelpers(project, helpers);
  const src = (project.clusters || []).find(c => c.id === srcId), tgt0 = (project.clusters || []).find(c => c.id === tgtId);
  if (!src || !tgt0 || src === tgt0) return null;
  const srcTitle = H.rowTitle(src), tgtTitle = H.rowTitle(tgt0);
  const secs0 = rowSecsIn(project, src.id);
  const ids = [src.id, tgt0.id];
  const loa = project.loa || {};
  const before = { src: deepCopy(src), tgt: pickFields(tgt0, MERGE_ROW_FIELDS), anns: secs0.map(a => annRowState(a, ids)), links: deepCopy(loa.links || []) };
  /** @type {{ store: string, put?: any, del?: any }[]} */ const ops = [];
  let moved = 0;
  const differing = [], rejudge = [];
  const tgtNoBase = tgt0.baseDocId === null;
  const srcBase = rowBaseIn(project, src), tgtBase = tgtNoBase ? null : (rowBaseIn(project, tgt0) || srcBase);
  const baseDiffers = srcBase !== tgtBase;
  const baseName = id => (id && H.docName(id)) || 'the row as a whole (no single base)';
  const studyName = id => H.docName(id) || 'Study';
  const rel = r => H.relLabel(r);
  const secs = secs0.map(copyForRows);
  for (const s of secs) {
    if (!s.clusterIds.includes(tgt0.id)) {
      moved++;
      // What the card takes into the merged row; nothing left there from an earlier placement comes back (putIntoRow)
      const from = rowFieldsOf(s, src.id);
      const rs = relationIn(project, s, src.id);
      const judged = rs !== 'unjudged' && rs !== 'baseline';
      const asNote = text => carryText(from.clusterComments || '', text, srcTitle);
      let next;
      if (baseDiffers && s.docId === tgtBase) {
        // The study that established the target row: its base (◆) there, not judged; a judgement from the source row goes into its note
        next = { clusterComments: (judged ? asNote(`judged ${rel(rs)} against ${baseName(srcBase)} there; establishes the merged row`) : from.clusterComments) || undefined };
      } else if (baseDiffers && rs === 'baseline') {
        // The study that established the source row: judged like any other study in the merged row
        rejudge.push(`${studyName(s.docId)} (p.${s.page})`);
        next = { clusterComments: asNote(`established that row; to judge against ${baseName(tgtBase)}`) };
      } else if (baseDiffers && rs !== 'unjudged') {
        rejudge.push(`${studyName(s.docId)} (p.${s.page})`);
        next = { clusterComments: asNote(`judged ${rel(rs)} against ${baseName(srcBase)} there; to judge again against ${baseName(tgtBase)}`) };
      } else {
        next = from; // same base: the judgement, note and line-of-argument mark carry over
      }
      putIntoRow(s, tgt0.id, next);
    } else {
      // Already in both rows: the target row's judgement stays; a different reading in the source row is kept as a note
      const rs = relationIn(project, s, src.id), rt = relationIn(project, s, tgt0.id);
      let carried = s.clusterComments[src.id] && s.clusterComments[src.id] !== s.clusterComments[tgt0.id] ? s.clusterComments[src.id] : '';
      if (rs !== rt && rs !== 'unjudged' && rs !== 'baseline') {
        carried = `judged ${rel(rs)} there` + (carried ? ` — ${carried}` : '');
        differing.push(`${studyName(s.docId)} (p.${s.page}): ${rel(rs)} in "${srcTitle}", ${rel(rt)} in "${tgtTitle}"`);
      }
      if (carried) { const there = rowFieldsOf(s, tgt0.id); putIntoRow(s, tgt0.id, { ...there, clusterComments: carryText(there.clusterComments, carried, srcTitle) }); }
    }
    takeOutOfRow(s, src.id); // the source row goes
    ops.push({ store: 'annotations', put: s });
  }
  const tgt = { ...tgt0, cellStatus: { ...(tgt0.cellStatus || {}) }, historyFrom: [...(tgt0.historyFrom || [])] };
  ['translationSummary', 'synthesisNote', 'reflexiveNote', 'concordanceNote', 'cerqualExplanation'].forEach(k => { tgt[k] = carryText(tgt[k], src[k], srcTitle); });
  const movedIds = new Set(secs.map(s => s.id));
  const docsInTgt = new Set([...secs.filter(s => s.clusterIds.includes(tgt.id)), ...rowSecsIn(project, tgt.id).filter(a => !movedIds.has(a.id))].map(a => a.docId));
  Object.entries(src.cellStatus || {}).forEach(([docId, v]) => { if (!docsInTgt.has(docId) && !tgt.cellStatus[docId]) tgt.cellStatus[docId] = v; });
  Object.keys(tgt.cellStatus).forEach(docId => { if (docsInTgt.has(docId)) delete tgt.cellStatus[docId]; });
  if (!tgtNoBase && !rowBaseIn(project, tgt) && rowBaseIn(project, src)) tgt.baseDocId = src.baseDocId;
  // A target whose base was not set yet ('') takes the source row's choice also when it is "No single base" (null): with cards in
  // it and still '', the next study placed there would establish the merged row
  if (tgt.baseDocId === '' && src.baseDocId === null) tgt.baseDocId = null;
  if (tgt.baseDocId === '' && docsInTgt.size) tgt.baseDocId = (secs.find(s => s.clusterIds.includes(tgt.id)) || rowSecsIn(project, tgt.id)[0] || {}).docId || '';
  // Still to be re-read after study #1 changed: only if the merged row is established by the study that note is about
  const bc = src.baselineChange;
  if (bc && !tgt.baselineChange && (tgt.baseDocId === src.baseDocId || tgt.baseDocId === bc.fromDocId)) tgt.baselineChange = bc;
  tgt.historyFrom = [...new Set([...tgt.historyFrom, src.id, ...(src.historyFrom || [])])];
  ops.push({ store: 'clusters', put: tgt });
  const links = Array.isArray(loa.links) ? moveRowLinks(loa.links, src.id, tgt.id) : null;
  if (links) ops.push({ store: 'meta', put: { ...loa, links } });
  ops.push({ store: 'clusters', del: src.id });
  const after = { tgt: pickFields(tgt, MERGE_ROW_FIELDS), anns: secs.map(a => annRowState(a, ids)), links: deepCopy(links || loa.links || []) };
  return { ops, before, after, moved, alreadyThere: secs.length - moved, differing, rejudge, srcTitle, tgtTitle,
    srcBaseName: baseName(srcBase), tgtBaseName: baseName(tgtBase) };
}

// Cards secIds of row src go into a new row nw (a record not in the project yet), placed right below src; every row is
// numbered again. "No single base" stays so in the new row; otherwise the new row keeps the source row's base when that
// study's card moves with it, and is established by the first moved card's study when it does not. When the new row has
// another base, the moved cards start unjudged there (the earlier judgement kept in the card's note), as in a merge.
/** @param {any} project @param {string} srcId @param {string[]} secIds @param {any} newRow @param {any} [helpers] */
function planSplitRow(project, srcId, secIds, newRow, helpers) {
  const H = rowPlanHelpers(project, helpers);
  const src = (project.clusters || []).find(c => c.id === srcId);
  if (!src) return null;
  const secs0 = rowSecsIn(project, src.id).filter(s => secIds.includes(s.id));
  if (!secs0.length) return null;
  const srcTitle = H.rowTitle(src);
  const nw = { ...newRow, historyFrom: [src.id, ...(src.historyFrom || [])] };
  const ids = [src.id, nw.id];
  const beforeAnns = secs0.map(a => annRowState(a, ids));
  const srcBase = rowBaseIn(project, src);
  nw.baseDocId = src.baseDocId === null ? null : secs0.some(s => s.docId === srcBase) ? srcBase : secs0[0].docId;
  const newBase = rowBaseIn(project, nw);
  const baseChanges = src.baseDocId !== null && newBase !== srcBase;
  const baseName = id => (id && H.docName(id)) || 'the row as a whole (no single base)';
  const rel = r => H.relLabel(r);
  const rejudge = [];
  // Every card of the study that established the row moves: the row keeps its base, but the reviewer is told
  const baseGone = !!srcBase && !rowSecsIn(project, src.id).some(s => s.docId === srcBase && !secIds.includes(s.id));
  /** @type {{ store: string, put?: any, del?: any }[]} */ const ops = [];
  const secs = secs0.map(copyForRows);
  for (const s of secs) {
    const rs = relationIn(project, s, src.id); // read before the card leaves the row
    const from = takeOutOfRow(s, src.id);
    const judged = rs !== 'unjudged' && rs !== 'baseline';
    const asNote = text => carryText(from.clusterComments || '', text, srcTitle);
    let next;
    if (baseChanges && rs !== 'unjudged' && s.docId !== newBase) {
      rejudge.push(`${H.docName(s.docId) || 'Study'} (p.${s.page})`);
      next = { clusterComments: asNote(rs === 'baseline' ? `established that row; to judge against ${baseName(newBase)}` : `judged ${rel(rs)} against ${baseName(srcBase)} there; to judge again against ${baseName(newBase)}`) };
    } else if (baseChanges && s.docId === newBase) {
      next = { clusterComments: (judged ? asNote(`judged ${rel(rs)} against ${baseName(srcBase)} there; establishes the new row`) : from.clusterComments) || undefined };
    } else {
      next = from; // same base: the judgement, note and (with a ◇ judgement) line-of-argument mark carry over
    }
    putIntoRow(s, nw.id, next);
    ops.push({ store: 'annotations', put: s });
  }
  const order = (project.clusters || []).filter(c => c.id !== nw.id);
  order.splice(order.findIndex(c => c.id === src.id) + 1, 0, nw);
  order.forEach((c, i) => ops.push({ store: 'clusters', put: c === nw ? Object.assign(nw, { order: i }) : { ...c, order: i } }));
  return { ops, newRow: nw, before: { anns: beforeAnns }, after: { anns: secs.map(a => annRowState(a, ids)) }, rejudge, srcTitle,
    srcBaseName: baseName(srcBase), newBaseName: baseName(newBase), baseGone: baseGone ? (H.docName(srcBase) || '') : '' };
}

// ---- Undo of a row merge / split (undo-audit.js): put back what it changed and is still as it left it ----
// Worked out from the project without changing it; the caller tidies (tidyRefsOps) and writes the ops (commitOps). Later work
// is kept, and named in kept. entry: the undo entry the merge / split pushed (before / after of the cards' places, the rows'
// fields, the map relations).
const sameJ = (x, y) => JSON.stringify(x === undefined ? null : x) === JSON.stringify(y === undefined ? null : y);
const rowOrderKey = c => c.order ?? c.createdAt ?? 0;
// The rows / studies of a list in their stored order (sorted in place, as at startup). Returns the list.
/** @param {any[]} list */
function sortRows(list) { return list.sort((x, y) => rowOrderKey(x) - rowOrderKey(y)); }
/** @param {any[]} list */
function sortStudies(list) { return list.sort((x, y) => (x.order ?? 999) - (y.order ?? 999)); }
// The writes that number the rows by their place in the list (only the rows whose number changes; copies)
/** @param {any[]} list @returns {DbOp[]} */
function rowOrderOps(list) { return list.flatMap((c, i) => c.order === i ? [] : [{ store: 'clusters', put: { ...c, order: i } }]); }
// The cards' places in the two rows; returns the cards' copies (and fills kept)
function revertRowCards(project, entry, ids, kept, splitBasesDiffer) {
  const isSplit = entry.type === 'row_split';
  const what = k => k === 'clusterRelations' ? 'a judgement' : k === 'clusterComments' ? 'a cell note' : 'a line-of-argument mark';
  const out = [];
  (entry.before.anns || []).forEach((b, i) => {
    const af = entry.after.anns[i];
    const orig = (project.annotations || []).find(x => x.id === b.id && x.type === 'second_order'); // not one switched to a quote since
    if (!orig || !af) return;
    const a = { ...orig, clusterIds: [...(orig.clusterIds || [])] };
    ids.forEach((rid, j) => {
      const nowIn = a.clusterIds.includes(rid);
      if (nowIn === af.member[j] && nowIn !== b.member[j]) a.clusterIds = b.member[j] ? [...a.clusterIds, rid] : a.clusterIds.filter(x => x !== rid);
    });
    ANNOTATION_ROW_FIELDS.forEach((k, ki) => ids.forEach((rid, j) => {
      const cur = (a[k] || {})[rid];
      if (sameJ(cur, af.keys[ki][j])) {
        if (b.keys[ki][j] === undefined) { if (a[k] && rid in a[k]) { a[k] = { ...a[k] }; delete a[k][rid]; } }
        else a[k] = { ...(a[k] || {}), [rid]: b.keys[ki][j] };
      } else if (isSplit && rid === entry.newId) {
        // Changed in the split-off row after the split: that row goes. The newer reading moves to the original row, unless the
        // original row has its own reading made since (kept; a note is added), or the two rows have different bases: a
        // judgement against another base, and the line-of-argument mark that goes with it, are not carried
        a[k] = { ...(a[k] || {}) };
        const srcIsAsBefore = sameJ(a[k][entry.srcId], b.keys[ki][0]);
        if ((k === 'clusterRelations' || k === 'aspectUsedInLoa') && splitBasesDiffer) {
          if (cur !== undefined) kept.push(`${what(k)} on p.${a.page} made in the split-off row against another base, not carried (the original row keeps its own)`);
        } else if (srcIsAsBefore) {
          if (cur === undefined) delete a[k][entry.srcId]; else a[k][entry.srcId] = cur;
          kept.push(`${what(k)} on p.${a.page} made in the split-off row, now in the original row`);
        } else if (k === 'clusterComments' && cur) {
          a[k][entry.srcId] = `${a[k][entry.srcId] ? a[k][entry.srcId] + '\n\n' : ''}[From the split-off row] ${cur}`;
          kept.push(`a cell note on p.${a.page} made in the split-off row, added to the one in the original row`);
        } else {
          kept.push(`${what(k)} on p.${a.page} made in the split-off row, not carried: the original row has its own`);
        }
        delete a[k][rid];
      } else if (!sameJ(cur, b.keys[ki][j]) && !a.clusterIds.includes(rid)) {
        // Changed after the operation in a row the card now leaves (e.g. the merged row, on Undo of a merge): it cannot stay
        // there. A cell note goes with the card to the row it returns to; a judgement (and its mark) is not carried, as it was
        // made against that row's base.
        a[k] = { ...(a[k] || {}) };
        const back = ids.find(x => x !== rid && a.clusterIds.includes(x));
        if (k === 'clusterComments' && cur && back) {
          a[k][back] = `${a[k][back] ? a[k][back] + '\n\n' : ''}[From the merged row] ${cur}`;
          kept.push(`a cell note on p.${a.page} made after it, added to the cell the card returns to`);
        } else if (cur !== undefined && cur !== '' && cur !== false) {
          kept.push(`${what(k)} on p.${a.page} made after it in a row the card leaves, not carried`);
        }
        delete a[k][rid];
      } else if (!sameJ(cur, b.keys[ki][j])) kept.push(`${what(k)} on p.${a.page}`);
    }));
    out.push(a);
  });
  return out;
}
// Rows as they will be written: copies, what placing the cards does there (applyPlacementToRow), numbered again in order
function renumberedRowOps(rows, cards) {
  const copies = new Map(rows.map(r => [r.id, { ...r }]));
  cards.forEach(a => (a.clusterIds || []).forEach(id => { const r = copies.get(id); if (r) applyPlacementToRow(r, a.docId); }));
  return [...copies.values()].sort((x, y) => rowOrderKey(x) - rowOrderKey(y)).map((r, i) => ({ store: 'clusters', put: Object.assign(r, { order: i }) }));
}
/** @param {any} project @param {any} entry */
function planUndoRowMerge(project, entry) {
  const ids = [entry.srcId, entry.tgtId], kept = [];
  const cards = revertRowCards(project, entry, ids, kept, false);
  const rows = (project.clusters || []).map(c => {
    if (c.id !== entry.tgtId) return c;
    const t = { ...c };
    Object.keys(entry.before.tgt).forEach(f => {
      if (sameJ(t[f], entry.after.tgt[f])) { if (entry.before.tgt[f] === undefined) delete t[f]; else t[f] = deepCopy(entry.before.tgt[f]); }
      else kept.push(`"${f}" of the merged row`);
    });
    return t;
  });
  if (!rows.some(c => c.id === entry.srcId)) rows.push(deepCopy(entry.before.src)); // the source row takes its old place
  // Map relations: back to before, plus any added since, minus any removed since; never one to a row that is gone
  const loa = project.loa || {};
  const nowLinks = loa.links || [];
  const nowIds = new Set(nowLinks.map(l => l.id)), afterIds = new Set((entry.after.links || []).map(l => l.id));
  const added = nowLinks.filter(l => !afterIds.has(l.id));
  const removedSince = new Set([...afterIds].filter(id => !nowIds.has(id)));
  if (added.length) kept.push(`${added.length} concept-map relation(s) added since`);
  if (removedSince.size) kept.push(`${removedSince.size} concept-map relation(s) removed since`);
  const links = liveRowLinks([...(entry.before.links || []).filter(l => !removedSince.has(l.id)), ...added], new Set(rows.map(c => c.id)));
  return { ops: [...cards.map(a => ({ store: 'annotations', put: a })), ...renumberedRowOps(rows, cards), { store: 'meta', put: { ...loa, id: 'loa_main', links } }], kept: [...new Set(kept)] };
}
// Only the row the split created goes; every other row (including rows added since) stays. What was put into that row after
// the split is not lost: its cards go to the original row (a judgement against another base, and its mark, stay behind), its
// texts and empty-cell records are added there, and its map relations follow it.
/** @param {any} project @param {any} entry @param {any} [helpers] */
function planUndoRowSplit(project, entry, helpers) {
  const H = rowPlanHelpers(project, helpers);
  const ids = [entry.srcId, entry.newId], kept = [];
  const nw = (project.clusters || []).find(c => c.id === entry.newId);
  const src0 = (project.clusters || []).find(c => c.id === entry.srcId);
  const splitBasesDiffer = !!(nw && src0 && rowBaseIn(project, nw) !== rowBaseIn(project, src0));
  const cards = revertRowCards(project, entry, ids, kept, splitBasesDiffer);
  const cardOf = new Map(cards.map(a => [a.id, a]));
  let srcRow = src0 ? { ...src0 } : null;
  let loa = project.loa || {}, loaChanged = false;
  if (nw && srcRow) {
    const nwTitle = H.rowTitle(nw);
    (project.annotations || []).filter(x => x.type === 'second_order' && (x.clusterIds || []).includes(nw.id)).forEach(x => {
      const a = cardOf.get(x.id) || { ...x, clusterIds: [...x.clusterIds] };
      if (!(a.clusterIds || []).includes(nw.id)) return;
      const had = takeOutOfRow(a, nw.id);
      if (splitBasesDiffer) { delete had.clusterRelations; delete had.aspectUsedInLoa; } // a reading against the split-off row's base stays behind
      putIntoRow(a, srcRow.id, { ...had, ...rowFieldsOf(a, srcRow.id) }); // what it has in the original row already is kept
      if (!cardOf.has(a.id)) { cardOf.set(a.id, a); cards.push(a); }
      kept.push(`a card placed in "${nwTitle}" after the split (p.${a.page}), now in the original row`);
    });
    let carried = false;
    ['translationSummary', 'synthesisNote', 'reflexiveNote', 'concordanceNote', 'cerqualExplanation'].forEach(f => {
      if ((nw[f] || '').trim()) { srcRow[f] = carryText(srcRow[f], nw[f], nwTitle); carried = true; }
    });
    if (carried) kept.push(`the texts written in "${nwTitle}", added to the original row`);
    let cellsCarried = 0;
    const hasCard = docId => [...cardOf.values(), ...(project.annotations || []).filter(x => !cardOf.has(x.id))]
      .some(x => x.type === 'second_order' && x.docId === docId && (x.clusterIds || []).includes(srcRow.id));
    Object.entries(nw.cellStatus || {}).forEach(([docId, v]) => {
      if ((srcRow.cellStatus && srcRow.cellStatus[docId]) || hasCard(docId)) return;
      srcRow.cellStatus = { ...(srcRow.cellStatus || {}), [docId]: v }; cellsCarried++;
    });
    if (cellsCarried) kept.push(`${cellsCarried} empty-cell note(s) of "${nwTitle}", now in the original row`);
    if ((loa.links || []).some(l => l.from === nw.id || l.to === nw.id)) {
      loa = { ...loa, links: moveRowLinks(loa.links, nw.id, srcRow.id) }; loaChanged = true;
      kept.push(`concept-map relations of "${nwTitle}", moved to the original row`);
    }
  }
  const rows = (project.clusters || []).filter(c => c.id !== entry.newId).map(c => (srcRow && c.id === srcRow.id ? srcRow : c));
  /** @type {{ store: string, put?: any, del?: any }[]} */
  const ops = [...cards.map(a => ({ store: 'annotations', put: a })), ...renumberedRowOps(rows, cards)];
  if (loaChanged) ops.push({ store: 'meta', put: loa });
  ops.push({ store: 'clusters', del: entry.newId });
  return { ops, kept: [...new Set(kept)] };
}

// ======================= Merge of a backup into the open project (backup.js) =======================
// Empty at every depth: an object counts as empty when all of its values are (e.g. appraisalItems { CASP: {} }, which the app
// creates as soon as a study's appraisal is looked at)
function isEmptyValue(v) {
  if (v === undefined || v === null || v === '') return true;
  if (Array.isArray(v)) return v.length === 0;
  if (typeof v === 'object') return Object.keys(v).every(k => isEmptyValue(v[k]));
  return false;
}
const isPlainObject = v => !!v && typeof v === 'object' && !Array.isArray(v);
// Lists of separate records (relations, team models, within-study links, set-aside items) are merged as a union: what is only
// in the backup is added, a record in both (same key) keeps the local version. Key per list field:
function unionItemContent(k, x) {
  if (k !== 'links' && k !== 'conceptLinks') return stableJson(x);
  const { id, from, to, ...rest } = x; // (id, from and to are in the key)
  return stableJson(rest);
}
function relationKey(x) {
  if (!x.from || !x.to) return 'id:' + x.id; // not a complete relation: only its id can tell it apart
  const pair = isDirectedLink(x.type) ? `${x.from}|${x.to}` : [x.from, x.to].sort().join('|');
  return `${pair}|${x.type}`;
}
const MERGE_UNION_KEYS = {
  // A relation is the same relation when it joins the same two items in the same way, whatever id each side gave it
  // (two reviewers drawing A ➔ B each make their own id); for one without direction, A–B and B–A are the same
  links: x => relationKey(x),
  conceptLinks: x => relationKey(x),
  teamModels: x => x.id || [x.reviewer, x.title, x.capturedAt].join('|'),
  peerSetAside: x => [x.peerId, x.reviewer, x.textKey].join('|')
};
// Copy fields from `incoming` into `local` only where `local` is empty; report fields that differ
// Keys that would change an object's prototype instead of a field (a JSON file from someone else can contain them)
const UNSAFE_KEYS = new Set(['__proto__', 'constructor', 'prototype']);
function mergeFillEmpty(local, incoming, skip = []) {
  const filled = [], conflicts = [];
  Object.keys(incoming || {}).forEach(k => {
    if (UNSAFE_KEYS.has(k) || skip.includes(k) || isEmptyValue(incoming[k])) return;
    if (MERGE_UNION_KEYS[k] && Array.isArray(incoming[k]) && Array.isArray(local[k])) {
      const keyOf = MERGE_UNION_KEYS[k], have = new Map(local[k].filter(Boolean).map(x => [keyOf(x), x]));
      // Each new item once, even if the file lists it twice
      const add = [], seen = new Set();
      incoming[k].forEach(x => { if (x && !have.has(keyOf(x)) && !seen.has(keyOf(x))) { seen.add(keyOf(x)); add.push(x); } });
      if (add.length) { local[k] = [...local[k], ...add]; filled.push(k); }
      // The same item on both sides with other content (e.g. a relation's note edited elsewhere): the local one stays, and it is
      // listed as a conflict, so the difference is seen. What the key already says (a relation's ends, and the id each side
      // gave it) is not a difference.
      if (incoming[k].some(x => x && have.has(keyOf(x)) && unionItemContent(k, have.get(keyOf(x))) !== unionItemContent(k, x))) conflicts.push(k);
      return;
    }
    if (isEmptyValue(local[k])) { local[k] = incoming[k]; filled.push(k); }
    else if (isPlainObject(local[k]) && isPlainObject(incoming[k])) {
      // Both have something (e.g. answers to some appraisal questions each): fill what is empty here, one level down
      const r = mergeFillEmpty(local[k], incoming[k]);
      if (r.filled.length) filled.push(k);
      r.conflicts.forEach(c => conflicts.push(`${k}.${c}`));
    }
    else if (stableJson(local[k]) !== stableJson(incoming[k])) conflicts.push(k); // same content in another key order is no conflict
  });
  return { filled, conflicts };
}
// Same item on both sides with different content: texts that are empty here are filled from the backup (a note or a Step B
// written on another computer); placements, judgements and ratings are not, since an empty value may be a decision made here.
const MERGE_FILL_TEXT = {
  annotations: ['note', 'nuanceNote', 'concordanceNote', 'notTranslatedNote'],
  clusters: ['thirdOrderTitle', 'translationSummary', 'synthesisNote', 'reflexiveNote', 'concordanceNote', 'cerqualExplanation', 'cerqualLimNote', 'cerqualCohNote', 'cerqualAdeqNote', 'cerqualRelNote']
};
function mergeFillTexts(local, incoming, fields) {
  const filled = [];
  fields.forEach(k => {
    const v = incoming[k];
    if (typeof v === 'string' && v.trim() && !(typeof local[k] === 'string' && local[k].trim())) { local[k] = v; filled.push(k); }
  });
  return filled;
}
// As JSON.stringify would write it (a key whose value is undefined is left out, undefined in a list is null), with the keys
// sorted: a record read back from a file then equals the same record in memory
function stableJson(v) {
  if (Array.isArray(v)) return '[' + v.map(x => x === undefined || typeof x === 'function' ? 'null' : stableJson(x)).join(',') + ']';
  if (v && typeof v === 'object') return '{' + Object.keys(v).filter(k => v[k] !== undefined && typeof v[k] !== 'function').sort().map(k => JSON.stringify(k) + ':' + stableJson(v[k])).join(',') + '}';
  return JSON.stringify(v);
}
function sameRecord(a, b) { return stableJson(a) === stableJson(b); }

// ======================= Similarity of two readers' extracts (compare.js) =======================
// The features of one text, worked out once (Compare compares every extract of a study with every other one): its cleaned
// form, its words and its character bigrams.
/** @param {any} str */
function textFeatures(str) {
  const clean = String(str || '').normalize('NFC').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
  const words = new Set(clean ? clean.split(/\s+/).filter(w => w.length >= 2) : []);
  const noSpace = clean.replace(/\s+/g, '');
  const bigrams = new Set();
  for (let i = 0; i < noSpace.length - 1; i++) bigrams.add(noSpace.slice(i, i + 2));
  return { clean, wordCount: clean ? clean.split(/\s+/).length : 0, words, bigrams };
}
/** @param {ReturnType<typeof textFeatures>} fa @param {ReturnType<typeof textFeatures>} fb */
function similarityOfFeatures(fa, fb) {
  const a = fa.clean, b = fb.clean;
  if (!a || !b) return 0;
  if (a === b) return 1.0;
  if (a.includes(b) || b.includes(a)) {
    // One selection inside the other: the same passage, read with a shorter or longer span. Only when the shorter one is a
    // passage of its own (8+ words, or 40% of the longer): a short phrase occurs in many unrelated quotes.
    const minLen = Math.min(a.length, b.length);
    const maxLen = Math.max(a.length, b.length);
    const shortWords = a.length <= b.length ? fa.wordCount : fb.wordCount;
    const unspaced = shortWords === 1 && minLen >= 20; // Japanese / Chinese text has no spaces: count characters instead
    if (minLen > 12 && (shortWords >= 8 || unspaced || minLen / maxLen >= 0.4)) return Math.max(0.78, minLen / maxLen);
  }
  // Word token overlap (including 2-char clinical/regional abbreviations like RN, UK, IV, ED)
  let wordScore = 0;
  if (fa.words.size > 0 && fb.words.size > 0) {
    let inter = 0;
    fa.words.forEach(w => { if (fb.words.has(w)) inter++; });
    // Dice, like the bigrams. The overlap with the shorter passage (inter / min) is used only when that passage is long
    // enough to mean something: two readers selecting overlapping stretches of the same paragraph should still pair, but a
    // two-word fragment ("moral distress") must not "match" any long quote that happens to contain both words.
    const minSize = Math.min(fa.words.size, fb.words.size);
    const dice = (2 * inter) / (fa.words.size + fb.words.size);
    wordScore = minSize >= 8 ? Math.max(dice, inter / minSize) : dice;
  }
  // Character bigram overlap (handles CJK/Japanese text without spaces and minor OCR/hyphenation diffs); Dice: normalising
  // by the shorter string alone let short fragments "match" unrelated long quotes
  let bigramScore = 0;
  if (fa.bigrams.size > 0 && fb.bigrams.size > 0) {
    let bgInter = 0;
    fa.bigrams.forEach(g => { if (fb.bigrams.has(g)) bgInter++; });
    bigramScore = (2 * bgInter) / (fa.bigrams.size + fb.bigrams.size);
  }
  return Math.max(wordScore, bigramScore);
}
/** @param {any} strA @param {any} strB */
function computeTextSimilarity(strA, strB) { return similarityOfFeatures(textFeatures(strA), textFeatures(strB)); }

// How far two highlights of the same PDF cover the same place (rectsMap: page → rects in page fractions { left, top, width,
// height }). 0 = apart; 1 = the same place. Two selections of one passage with slightly different spans overlap a lot; a
// short phrase inside a long passage covers only part of it, and counts as the same place only if it is at least a quarter
// of its size (as for text: a fragment is not the passage).
/** @param {any} mapA @param {any} mapB */
function highlightOverlap(mapA, mapB) {
  if (!mapA || !mapB || typeof mapA !== 'object' || typeof mapB !== 'object') return 0;
  const area = r => Math.max(0, Number(r.width) || 0) * Math.max(0, Number(r.height) || 0);
  let areaA = 0, areaB = 0, inter = 0;
  Object.values(mapA).forEach(list => (Array.isArray(list) ? list : []).forEach(r => { areaA += area(r); }));
  Object.values(mapB).forEach(list => (Array.isArray(list) ? list : []).forEach(r => { areaB += area(r); }));
  Object.keys(mapA).forEach(page => {
    const la = Array.isArray(mapA[page]) ? mapA[page] : [], lb = Array.isArray(mapB[page]) ? mapB[page] : [];
    la.forEach(r => lb.forEach(q => {
      const w = Math.min(r.left + r.width, q.left + q.width) - Math.max(r.left, q.left);
      const h = Math.min(r.top + r.height, q.top + q.height) - Math.max(r.top, q.top);
      if (w > 0 && h > 0) inter += w * h;
    }));
  });
  if (!areaA || !areaB || !inter) return 0;
  const iou = inter / (areaA + areaB - inter);
  const contained = inter / Math.min(areaA, areaB), ratio = Math.min(areaA, areaB) / Math.max(areaA, areaB);
  return Math.min(1, Math.max(iou, contained >= 0.8 && ratio >= 0.25 ? 0.6 : 0));
}

// Which of the other reviewer's extracts is which of mine, over the whole file, best pairs first (taking the peer's items one by
// one would let an early item claim a local one that fits a later item better, so the result would depend on the order of the
// file). Only within the same study and of the same kind. Basis, strongest first: the same record (id); the same place in the
// identical PDF (samePdf: local study ids whose file is the peer's file, by fingerprint); similar wording. Returns
// [{ pi, li, score, basis }] (indexes into peerAnnos / localAnnos; score 0..1 for display).
/** @param {any[]} localAnnos @param {any[]} peerAnnos @param {Record<string, string>} docMap @param {Set<string>} samePdf */
function matchPeerAnnotations(localAnnos, peerAnnos, docMap, samePdf) {
  const strip = a => {
    const t = String(a.text || '');
    if (a.origin !== 'wrapped_first_order') return t;
    return t.replace(/^\[Concept derived from 1st Order Quote[^\]]*\]:\s*/, '').replace(/^["“”]+|["“”]+$/g, '');
  };
  const byKey = new Map();
  localAnnos.forEach((a, li) => { const k = a.docId + '|' + a.type; if (!byKey.has(k)) byKey.set(k, []); byKey.get(k).push(li); });
  const feats = new Map();
  const featOf = (side, i, a) => { const k = side + i; if (!feats.has(k)) feats.set(k, textFeatures(strip(a))); return feats.get(k); };
  const cands = [];
  peerAnnos.forEach((p, pi) => {
    const ld = docMap[p.docId];
    if (!ld) return;
    (byKey.get(ld + '|' + p.type) || []).forEach(li => {
      const l = localAnnos[li];
      let score = 0, basis = 'text';
      if (l.id === p.id) { score = 2; basis = 'id'; }
      else {
        const pos = samePdf.has(ld) ? highlightOverlap(l.rectsMap, p.rectsMap) : 0;
        if (pos >= 0.3) { score = 1 + pos; basis = 'position'; }
        else score = similarityOfFeatures(featOf('l', li, l), featOf('p', pi, p)) + (l.page === p.page ? 0.1 : 0);
      }
      if (score >= 0.55) cands.push({ pi, li, score, basis });
    });
  });
  cands.sort((a, b) => (b.score - a.score) || (a.pi - b.pi) || (a.li - b.li));
  const peerTaken = new Set(), localTaken = new Set(), out = [];
  cands.forEach(c => {
    if (peerTaken.has(c.pi) || localTaken.has(c.li)) return;
    peerTaken.add(c.pi); localTaken.add(c.li);
    out.push({ ...c, score: Math.min(1, c.basis === 'text' ? c.score : 1) });
  });
  return out;
}

// ======================= Line-of-argument map (loa.js) =======================
// Relations with a direction (A → B); the others are symmetric. Not every line of argument is a causal flow:
// interpretations can also nest in one another (encompasses) or be read through a metaphor.
const DIRECTED_LINK_TYPES = ['leads', 'encompasses', 'metaphor'];
function isDirectedLink(type) { return DIRECTED_LINK_TYPES.includes(type); }
// Several relations between the same two constructs (e.g. A ➔ B and A ⚡ B) are drawn side by side, not on top of each other:
// each gets an offset across the line between them (0 when it is the only one). Keyed by link id.
function linkPairOffsets(links, step = 22) {
  const groups = {};
  links.forEach(l => { const k = [l.from, l.to].sort().join('|'); (groups[k] = groups[k] || []).push(l); });
  const off = {};
  Object.values(groups).forEach(g => g.forEach((l, i) => {
    // Measured against the pair's sorted direction, so A→B and B→A also part
    const sign = [l.from, l.to].sort()[0] === l.from ? 1 : -1;
    off[l.id] = (i - (g.length - 1) / 2) * step * sign;
  }));
  return off;
}
// Columns of the left → right map: each construct's column is the longest chain of directed relations leading to it
// (cycles are broken for the ranking only); constructs joined only by ⇄ / ⚡ sit in their partner's column.
// ids: the constructs in the map; links: { id, from, to, type }. Returns { rank: { id: column }, leads: the directed links }.
function flowColumnRanks(ids, links) {
  // Every directed relation (leads to, encompasses, is understood through) sets the columns, left to right; a model built only
  // of ⊃ or ≈ would otherwise stack every construct in one column
  const leads = links.filter(l => isDirectedLink(l.type));
  // Drop back-edges (cycles) for ranking only. The relations are walked in the order of the rows (ids), not in the order they
  // were added: the same model always gets the same columns, and in a cycle the relation that runs back up the row order is
  // the one left out of the ranking
  const idx = new Map(ids.map((id, i) => [id, i]));
  const at = id => (idx.has(id) ? /** @type {number} */ (idx.get(id)) : ids.length);
  const out = {}; ids.forEach(id => out[id] = []);
  const state3 = {}; const forward = new Set();
  leads.forEach(l => { if (out[l.from]) out[l.from].push(l); });
  ids.forEach(id => out[id].sort((a, b) => (at(a.to) - at(b.to)) || String(a.type).localeCompare(String(b.type)) || String(a.id).localeCompare(String(b.id))));
  const dfs = id => {
    state3[id] = 1;
    out[id].forEach(l => {
      if (state3[l.to] === 1) return;           // back-edge
      forward.add(l.id);
      if (!state3[l.to]) dfs(l.to);
    });
    state3[id] = 2;
  };
  const hasIncoming = new Set(leads.map(l => l.to));
  [...ids.filter(id => !hasIncoming.has(id)), ...ids].forEach(id => { if (!state3[id]) dfs(id); });
  const rank = {}; ids.forEach(id => rank[id] = 0);
  for (let i = 0; i < ids.length; i++) {
    let changed = false;
    leads.filter(l => forward.has(l.id)).forEach(l => { if (rank[l.to] < rank[l.from] + 1) { rank[l.to] = rank[l.from] + 1; changed = true; } });
    if (!changed) break;
  }
  // Constructs joined only by ⇄ / ⚡ sit in the same column as their partner, along a chain of any length (A → B ⇄ C ⇄ D)
  const placed = new Set(leads.flatMap(l => [l.from, l.to]));
  const loose = links.filter(l => !isDirectedLink(l.type))
    .sort((a, b) => (Math.min(at(a.from), at(a.to)) - Math.min(at(b.from), at(b.to))) || (Math.max(at(a.from), at(a.to)) - Math.max(at(b.from), at(b.to))) || String(a.id).localeCompare(String(b.id)));
  for (let moved = true; moved;) {
    moved = false;
    loose.forEach(l => {
      if (!placed.has(l.from) && placed.has(l.to)) { rank[l.from] = rank[l.to]; placed.add(l.from); moved = true; }
      else if (!placed.has(l.to) && placed.has(l.from)) { rank[l.to] = rank[l.from]; placed.add(l.to); moved = true; }
    });
  }
  return { rank, leads };
}

// ======================= Text from PDFs and citations (studies-pdf.js) =======================
// Chinese / Japanese text has no spaces between words: where two text items meet between such characters, nothing is added
const CJK_CHAR = /[\u3000-\u303f\u3040-\u30ff\u3400-\u4dbf\u4e00-\u9fff\uf900-\ufaff\uff00-\uffef]/;
function joinSeparator(prev, next) {
  return CJK_CHAR.test(String(prev).slice(-1)) && CJK_CHAR.test(String(next).charAt(0)) ? '' : ' ';
}
function joinTextItems(strs) {
  let out = '';
  strs.forEach(t => { if (!t) return; out += (out ? joinSeparator(out, t) : '') + t; });
  return out;
}
// Lower-case particles that belong to a surname written after the given name (case-sensitive: "Van" at the start is a name)
const SURNAME_PARTICLES = new Set(['de', 'del', 'della', 'der', 'den', 'des', 'di', 'da', 'das', 'do', 'dos', 'du', 'la', 'le', 'van', 'von', 'ten', 'ter', 'zu']);
function extractSurnameFromAuthorString(rawAuthor) {
  if (!rawAuthor) return { surname: '', hasEtAl: true };
  const cleaned = String(rawAuthor)
    .replace(/[\d*†‡§¶✉]/g, '')
    .replace(/\b(MD|PhD|RN|PharmD|MSc|MPH|BSc|Prof|Dr)\b\.?/gi, '')
    // a title removed leaves an empty piece between commas ("Smith, John, PhD" -> "Smith, John,"): it is not another author
    .replace(/,(\s*,)+/g, ',').replace(/^[\s,]+|[\s,]+$/g, '')
    .trim();
  // Chinese / Japanese names put the family name first ("山田 太郎"), and authors are separated by 、 ， or ・: take the first
  // token of the first author; a name written without a space is kept whole (family and given name cannot be told apart)
  if (CJK_CHAR.test(cleaned)) {
    const authors = cleaned.split(/[、，,;・／/]|\band\b|&/).map(x => x.trim()).filter(Boolean);
    const first = authors[0] || '';
    return { surname: first.split(/[\s\u3000]+/)[0], hasEtAl: authors.length > 1 };
  }
  const multiAuthors = /;|,|\band\b|&/i.test(cleaned);
  const firstChunk = cleaned.split(/;|\band\b|&/i)[0].trim();
  if (firstChunk.includes(',')) {
    // "Surname, GivenName" format
    const surname = firstChunk.split(',')[0].trim().replace(/\s+[A-Z]{1,3}\.?$/, ''); // "Hernandez M" -> "Hernandez"
    // "Smith, John" is one author (its comma separates surname and given name): another author shows as ; / and / &, or a
    // further comma ("Smith, J, Lee, K")
    return { surname, hasEtAl: /;|\band\b|&/i.test(cleaned) || cleaned.split(',').length > 2 };
  }
  const parts = firstChunk.split(/\s+/).filter(Boolean);
  // Vancouver style ("Hamdan A", "De la Cruz M"): trailing initials -> the surname is everything before them
  const initialsLast = parts.length > 1 && /^[A-Z]{1,3}\.?$/.test(parts[parts.length - 1]);
  if (initialsLast) return { surname: parts.slice(0, -1).join(' '), hasEtAl: multiAuthors };
  // "Given Surname": the last word, with the lower-case particles before it ("Juan de la Cruz" -> "de la Cruz")
  let from = parts.length - 1;
  while (from > 1 && SURNAME_PARTICLES.has(parts[from - 1])) from--;
  return { surname: from >= 0 ? parts.slice(from).join(' ') : '', hasEtAl: multiAuthors };
}

// Publication years 1940–2039 (classic qualitative studies of the 1960s and 1970s included), one pattern for every stage
const YEAR_CORE = '19[4-9]\\d|20[0-3]\\d';
const YEAR_RE = new RegExp('(?:^|\\D)(' + YEAR_CORE + ')(?!\\d)');
// Year of a date in PDF metadata: ISO / XMP dates ("2021-03-01") and the PDF Info form ("D:20210301120000", where more
// digits follow the year, so YEAR_RE alone would not find it)
function yearFromPdfDate(raw) {
  const s = String(raw || '').trim();
  const pdf = s.match(new RegExp('^D:(' + YEAR_CORE + ')'));
  if (pdf) return pdf[1];
  const m = s.match(YEAR_RE);
  return m ? m[1] : '';
}

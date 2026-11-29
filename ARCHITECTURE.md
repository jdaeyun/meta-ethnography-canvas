# Architecture of Meta-Ethnography Canvas

A map of how the app is built: what each file owns, what the data looks like, how a change travels from a click to the
database and the audit trail, and where the code does not yet follow its own rules. For the rules themselves (what every
change must do) see `CLAUDE.md`; for the list of every place that changes data see
[`docs/operations-inventory.md`](docs/operations-inventory.md) (generated from the code).

Written for v1.4.13 and updated for the one-transaction change after it. Numbers below (counts of units, flags) come
from `node tools/dev/list-operations.mjs`.

---

## 1. The app in one paragraph

A single page (`me_canvas.html`) with four tabs: **1 Extract** (read PDFs, extract 1st order quotes and 2nd order
constructs), **2 Matrix** (place constructs into 3rd order rows, judge how each study relates, CERQual, team status),
**3 Audit Trail** (memos, timeline, per-row history) and **4 Export** (Methods summary, eMERGe checklist, tables,
appendices as Markdown / Word / CSV). A drawer, **Research Aim & Overall Model**, sits over Tab 2. Compare (another
reviewer's JSON) and Backup / Restore are dialogs. Everything runs in the browser: IndexedDB is the only storage, there is
no server and no build step.

## 2. Layers

```
 ┌───────────────────────────────────────────────────────────────────────────────────────────┐
 │ me_canvas.html   markup of the 4 tabs, drawer and dialogs (no inline scripts: CSP)          │
 └───────────────────────────────────────────────────────────────────────────────────────────┘
 ┌──────────── feature files: each draws its views AND handles their events ────────────────┐
 │ app.js  loa.js  studies-pdf.js  extraction.js  matrix.js  audit-view.js  compare.js       │
 │ export.js (read only)   backup.js   demo.js                                                │
 │   render…()  builds DOM from `state`, and inside it attaches onclick / onchange handlers   │
 │   handler    builds the changed copies + audit entry, saveChange() stores both, redraws    │
 └───────────────▲───────────────────────────────▲───────────────────────────────▲───────────┘
                 │ uses                          │ uses                          │ uses
 ┌───────────────┴──────────────┐ ┌──────────────┴─────────────┐ ┌───────────────┴────────────┐
 │ core.js                      │ │ undo-audit.js              │ │ logic.js  (pure)           │
 │ `state` (the project in      │ │ saveChange(), auditEntry() │ │ no DOM, no state, no DB    │
 │  memory), dbPut / dbDelete / │ │ beginChange / finishChange │ │ consistency rules, ref.    │
 │ dbBatch / commitOps,         │ │ undo stack, performUndo    │ │ graph, undo planning,      │
 │ bindTextField, normalize*(), │ │                            │ │ merge / split plans,       │
 │ dialogs, helpers             │ │                            │ │ Appendix A selection …     │
 └───────────────┬──────────────┘ └────────────────────────────┘ └────────────────────────────┘
                 │
 ┌───────────────┴───────────────────────────────────────────────────────────────────────────┐
 │ IndexedDB  MetaEthnoCanvasDB (demo: MetaEthnoCanvasDB_demo)                                 │
 │ docs · pdf_binaries · annotations · clusters · logs · meta ('loa_main')                     │
 └───────────────────────────────────────────────────────────────────────────────────────────┘
```

All files are classic `<script>`s sharing one global scope (so `file://` works). Load order is fixed in `me_canvas.html`:
`version.js`, `core.js`, `logic.js`, the CASP checklist, then `app.js`, `undo-audit.js`, `loa.js`, `studies-pdf.js`,
`extraction.js`, `matrix.js`, `audit-view.js`, `compare.js`, `export.js`, `backup.js`, `demo.js`. Any file may call any
function at run time; only top-level code is limited to what was loaded before it.

**The important fact about this structure:** a view's render function only draws. What a change does is worked out in
logic.js (`op…()`, section 6), and the buttons and menus that change data carry `data-action`: one listener per view runs
the action of that name (`MATRIX_ACTIONS`, `SIDEBAR_ACTIONS`, `LOA_ACTIONS`, `COMPARE_ACTIONS`, `AUDIT_ACTIONS`). Every
change is stored through the same path (section 6), so the rules for storing live in one place. What is still written in
the views is listed in section 12.

## 3. Files

| File | Size | Owns | Main entry points |
|---|---|---|---|
| `core.js` | 51 KB | storage engine, `state`, normalisation, save path for text, dialogs, small helpers | `initDB`, `dbPut`, `dbDelete`, `dbBatch`, `commitOps`, `bindTextField`, `bindPendingCommit`, `flushAllPendingSaves`, `normalizeDoc/Annotation/Cluster`, `upgradeProjectData`, `askReason`, `askChoice`, `showNotice`, `showSnackbar` |
| `logic.js` | 153 KB | everything that can be decided without the page (unit-tested in Node) | `checkInvariants`, `putIntoRow` / `takeOutOfRow` / `rowFieldsOf`, `applyOps`, `revertChange`, `tidyRefsOps`, `planMergeRows` / `planSplitRow` (+ undo plans), `rowDeletionOps`, `remapDocIds`, `purgeDocRefs`, `purgeClusterRefs`, `isKeyDecisionLog`, `LOG_KINDS`, `sanitizeProjectData`, the operations `op…()` (one per reviewer action, e.g. `opPlace`, `opAbsorbPassage`, `opImportPeerConstruct`) |
| `app.js` | 33 KB | start-up, project / reviewer setup, tab switching, settings, PDF drag & drop | `DOMContentLoaded` handler, `setActiveTab`, `refreshOpenViews`, `openProjectSetupModal` |
| `undo-audit.js` | 14 KB | the one save path for changes, audit entries and the undo stack | `saveChange`, `auditEntry`, `recordAuditLog`, `runOperation`, `OP_NAMES`, `beginChange`, `finishChange`, `pushUndoAction`, `performUndo` |
| `loa.js` | 45 KB | the Research Aim & Overall Model drawer, concept map (SVG), team models, Tab 4 write-up fields | `populateLoaInputs`, `saveLoaDrawer` / `commitLoaDrawer`, `renderLoaMap`, `renderTeamModels`, `addTeamModel`, `LOA_ACTIONS` |
| `studies-pdf.js` | 88 KB | studies: import, order, details / appraisal dock; PDF rendering, selection, highlights, search, citation auto-fill | `handleFiles`, `renderStudyList`, `switchStudy`, `persistDocOrder`, `checkBaselineChange`, `saveCurrentMeta`, `addAnno` |
| `extraction.js` | 57 KB | Tab 1 sidebar: quote and construct cards, links, passages, wrap, manual entry, 1st ⇄ 2nd switch | `updateSidebar`, `makeFirstCard`, `SIDEBAR_ACTIONS`, `deleteSecondOrder`, `absorbAsPassage`, `splitOffPassage`, `toggleAnnotationOrderType` |
| `matrix.js` | 116 KB | Tab 2: pool, rows (synthesis / CERQual / team sub-tabs), empty cells, auto-placement, row order, merge / split | `renderMatrixView`, `renderMatrixTable`, `buildRowBody`, `renderSecondOrderPool`, `assignSecondOrderToCluster`, `removeSecondOrderFromCluster`, `deleteClusterRow`, `mergeRows`, `splitRow`, `getMatrixIndex`, `MATRIX_ACTIONS` |
| `audit-view.js` | 17 KB | Tab 3 | `renderAuditView`, `renderAuditTimeline`, `AUDIT_ACTIONS` (memo form, reasons, attribution, deleting an entry) |
| `compare.js` | 54 KB | Compare & merge another reviewer's JSON | `processPeerJsonFile`, `matchPeerDocs`, `renderComparisonTabContent`, `COMPARE_ACTIONS`, `importPeerConstructNow`, `mergePeerAuditLogs` |
| `export.js` | 99 KB | Tab 4, read only: one spec per table, three renderers (HTML, Markdown, Word) | `getMethodSections`, `getEmergeChecklist`, `getTable1Spec` … `getAppendixASpec`, `renderPublicationView` |
| `backup.js` | 27 KB | JSON backup, restore (clean / merge), reset | `jsonFileInput` change handler, `resetProject` |
| `demo.js` | 4 KB | `?demo`: seeds the AI-generated demo project into its own database | `seedDemoIfEmpty` |

## 4. Data

### 4.1 Stores and records

| Store | Key | One record is | Notes |
|---|---|---|---|
| `docs` | `id` | a primary study | citation fields, `order`, appraisal (`appraisalTool`, `appraisalItems`, `appraisalSummary`), overview, `companionOf`, `conceptLinks[]` (within-study relationships), PDF fingerprint |
| `pdf_binaries` | `id` (= doc id) | the PDF bytes of a study | kept apart so `docs` stays small; never held in `state` |
| `annotations` | `id` | a 1st order quote (`type: 'first_order'`) or a 2nd order construct (`type: 'second_order'`) | shape: `normalizeAnnotation()` (core.js) |
| `clusters` | `id` | a 3rd order row | shape: `normalizeCluster()` (core.js) |
| `logs` | `id` | an audit entry | built by `auditEntry()`, written with its change by `saveChange()` (and merged in from backups / Compare) |
| `meta` | `'loa_main'` | the one project-wide record | aim, review question, write-up fields, line of argument, map links and positions, team models, study order strategy, study #1 … (`state.loa`) |

### 4.2 How the records point at each other

```
 docs ◄──────── annotations.docId ─────────────── (every quote and construct belongs to one study)
  ▲                    │
  │                    ├─ quote.parentIds[] ───────► constructs of the same study   (many-to-many)
  │                    │
  │                    └─ construct.clusterIds[] ──► clusters                        (placement)
  │                       + per-row fields keyed by row id:
  │                         clusterRelations[rowId]  judgement: reciprocal / refutational / other_aspect / unjudged
  │                         clusterComments[rowId]   cell note
  │                         aspectUsedInLoa[rowId]   ◇ used by the line of argument
  │
  ├──── clusters.baseDocId          the study whose construct established the row ('' not set yet, null no single base)
  ├──── clusters.cellStatus[docId]  empty-cell record: — not addressed / ◇ different aspect
  ├──── docs.companionOf            "same primary study as"
  └──── docs.conceptLinks[{from,to}]  between constructs of that study

 clusters.historyFrom[]   rows this row was merged from / split off (their history is its history)
 meta.loa.links[{from,to}]  concept-map relations between rows
 meta.loa.baselineDocId   study #1 when it was last confirmed
 logs.clusterIds[]        the rows an entry concerns (row history)
```

The complete list of fields that name another record, and which of them are kept on purpose as history, is the comment
at the top of "The reference graph" in `logic.js`. Every function that moves or removes ids (`remapDocIds`,
`purgeDocRefs`, `purgeClusterRefs`, `moveRowLinks`, `dropGoneLinks`, `tidyRefsOps`) works from that list, and
`checkInvariants()` checks it.

### 4.3 What is derived, not stored

- A row's character (Reciprocal / Refutational / Mixed …): `clusterTranslationType()` from its cells.
- The symbol in a cell (◆ ● ⚡ ◇ ○): `contribSymbol()` from the row's base and the cell's judgement.
- Which audit entries are key decisions (Appendix A): `isKeyDecisionLog()` from each entry's `kind`.

### 4.4 In memory

`state` (core.js, typed by the `AppState` typedef) holds the whole project: `docs`, `annotations`, `clusters`, `logs`,
`loa`, plus view state (`activeDocId`, filters, open sub-tabs, `undoStack`, `peerComparison` …). Views read `state`
directly. `getMatrixIndex()` (matrix.js) is a per-render index of `state` (a row's constructs, a construct's quotes, a
row's history); every write to annotations / logs drops it.

### 4.5 Format and compatibility

Backups carry `formatVersion` (`PROJECT_FORMAT = 1`, core.js). Files from 1.4.7 on must open with the same meaning in
every later version; a change of shape raises the number and adds a step to `upgradeProjectData()` and `normalize*()`.
The smoke test "Compatibility" holds the line with `tools/test/fixtures/project-format-1.json`.

**Considered for a later format (not planned).** Format 1 was reviewed at 1.4.17 and kept: the upgrade path makes a later
change cost one step in `upgradeProjectData()` and one fixture, the same as now, and nothing that could not be recovered
later is left unrecorded (judgements, agreement and reasons are in the audit trail; a row's character and a cell's symbol
are derived). If a format 2 is ever needed, these are the candidates, most useful first:

1. **Placements as records of their own.** A construct now holds its placements (`clusterIds[]`) and, keyed by row id,
   `clusterRelations`, `clusterComments` and `aspectUsedInLoa`. One record per placement (`{ secId, rowId, relation,
   comment, usedInLoa }`) would make merge, split and removal a matter of whole records. It touches every path that
   places, moves or removes a construct (`putIntoRow` / `takeOutOfRow` / `rowFieldsOf`, row merge / split, Undo, Compare,
   the exports, `checkInvariants()`), which today are gathered behind those three functions and guarded by the tests; so
   the gain alone does not justify it.
2. **Internal names.** `clusters` for 3rd order rows and `loa` for the project-wide record are older names; renaming
   them changes nothing a reviewer sees.
3. **`baseDocId`'s three values** (`''` not set yet, `null` no single base, an id) could become an explicit field.

Without a format change, the best-effort reading of files from before 1.4.7 (for example `normalizeCluster()` working out
`baseDocId`) could be removed; it is kept because those versions were published.

## 5. Lifecycle

**Start-up** (`DOMContentLoaded`, app.js): ask for persistent storage → seed the demo if `?demo` → reviewer login →
read all stores (`docs` sorted by `order`, annotations, `clusters` sorted by `order`, logs newest first, `meta`) and pass
each record through `normalize*()` → fill the drawer → open the project setup if incomplete → remember study #1 for older
projects → draw the study list → open study #1. PDF fingerprints for older projects are filled in 4 s later. Then the
project's rules are checked (`checkProjectIntegrity`, app.js, on `planIntegrityRepair()`, logic.js): a link to something that
is not there is shown and can be removed, logged as `integrity_repair`. The same check runs before a backup.

**Drawing.** `setActiveTab(tab)` shows a tab and calls its `render…View()`. After a write, the views follow from what was
written, in one place: `commitOps()` (core.js) notes what the ops change (`affectedByOps()`, logic.js: the rows a construct
leaves and enters, the studies, whether rows or studies were added, removed or reordered, the project record, the trail) and,
once per turn, `redrawAfterWrites()` (app.js) draws again what shows it: the study list, the Tab 1 sidebar and highlights of
the open study, the changed matrix rows one by one (`rebuildMatrixRows`, matrix.js; the whole matrix when the layout changed;
a row the reviewer is typing in is left as it is), the drawer's chips, map and ◇ list, the trail, Tab 4. A handler does not
list the views it changed. A text box committing its own text asks for no redraw (`saveChange(…, { redraw: false })`), and
`holdRedraw(fn)` draws a series of writes once (a bulk import). Code that needs the new DOM at once (scrolling to a new row)
still draws it itself. After Undo or closing Compare, `refreshOpenViews()` (app.js) also refills the drawer's fields. Tab 2 rows
are built lazily: only rows near the viewport have content (`renderMatrixTable`), so code must not look for row DOM across
the table.

## 6. How a change is stored

Every change goes the same way: the changed records are built as **copies**, and written **together with the audit
entries about them** in **one transaction**; only then does `state` (and so the screen) follow. A write the browser
refuses therefore changes nothing — not the database, not memory, not the trail.

### The one path: `saveChange(ops, entries)` (undo-audit.js)

```js
await saveChange(
  [{ store: 'clusters', put: { ...cluster, concordanceStatus: status, concordanceNote: note } }],  // copies (or { store, del })
  auditEntry({ kind: 'row_team', clusterIds: [cluster.id], category: 'concordance', action: '…', fromVal, toVal })
);
// stored in one transaction (commitOps); then applied to state: `cluster` itself now has the new status
```

- `auditEntry({ … })` builds an entry (same arguments as `recordAuditLog`; `null` for a minor operation that is not
  logged). `saveChange` takes one entry, a list, or none, and skips `null`s.
- `saveChange` writes with `commitOps(ops)` (core.js): a deletion first lets every save still waiting finish
  (`flushAllPendingSaves`); one transaction (`dbBatch`); then the same ops are applied to `state` (`applyOps`, logic.js):
  a record already in memory keeps its object (its content is replaced), a new one is appended, a deleted one leaves.
- `recordAuditLog(args)` is `saveChange([], auditEntry(args))`: for an entry that is not about a change being stored at the
  same moment (a memo, a note on a difference in Compare).
- `commitOps(ops)` alone is for writes without an entry: layout (map positions), bookkeeping (PDF fingerprints, study #1
  remembered), a new quote or construct, a reason added to a trail entry.

Entries made in the same millisecond keep their order (`auditEntry` keeps time strictly increasing), so an operation that
writes several entries shows them in the trail in the order it made them.

### Operations: `op*()` (logic.js) run by `runOperation(result, { undo })` (undo-audit.js)

The change itself is worked out without the page: an operation in logic.js takes the project, what the reviewer chose and
the names its entries need, and returns `{ ops, entries }` (copies to write, audit-entry arguments) or `null` when nothing
changes. It changes nothing; the scenario tests run it on a small project and check `checkInvariants()` after it.

```js
// matrix.js: the team status menu of a row
const status = tr.querySelector('.cl-conc-status').value;
await runOperation(opRowTeamStatus(state, { rowId: row.id, status, note }));          // stored with its entry, or nothing
// extraction.js: deleting a construct, undoable
await runOperation(project => opDeleteConstruct(project, { secId }, OP_NAMES), { undo: { label, undoLogs } });
```

`runOperation` stores the result with `saveChange`. With `undo`, it first writes saves still pending (and then works the
operation out, when it is given as a function), names the records the ops touch with `beginChange`, and pushes the change
once stored. `OP_NAMES` gives the entries the studies' display names and the judgements' labels. The list of operations,
with the kinds of entry each writes and where it is run from, is at the end of `docs/operations-inventory.md`.

### Views only draw: `data-action` and one listener

The matrix (`#matrixTable`), the Tab 1 sidebar (`#annotationsList`), the drawer (`#loaDrawer`), Compare
(`#compareTabContent`) and the Audit Trail (`#auditView`) do not attach a handler to each button or menu that changes
data. The element carries `data-action="…"`; one listener per view (click for buttons, change for menus) finds what it
belongs to (`matrixActionContext` / `sidebarActionContext` / `compareActionContext` / `auditActionContext`: the row, the
card, the construct, the study of an empty cell, the peer's item, the trail entry) and runs the action of that name in
`MATRIX_ACTIONS` / `SIDEBAR_ACTIONS` / `LOA_ACTIONS` / `COMPARE_ACTIONS` / `AUDIT_ACTIONS`. A Compare card names the peer's
item by its place in the peer's file (`data-peer-index`, `data-peer-row`, `data-peer-doc`: that file does not change during
a comparison, and a foreign file's ids need not be unique) and a construct here by its id (`data-local-id`). A text box commits through the same
action (`bindPendingCommit(el, () => MATRIX_ACTIONS['row-team'](…))`). Buttons that only change the view (sub-tabs, folding,
editors opening) keep their own small handlers.

### Text fields: `bindTextField` (core.js)

```js
bindTextField(el, {
  get: () => cluster.synthesisNote,
  set: v => { cluster.synthesisNote = v; },             // the record in memory follows the typing
  record: () => ({ store: 'clusters', put: cluster }),   // the record as a write
  log: (prev, next) => auditEntry({ kind: 'step_b', … }), // the entry, only if the text changed
  after: (prev, next) => …                               // optional: what follows from the change
});
```

While typing, a draft of the record is saved after a short pause (`dbPut`, no entry). When the box is left (or on a tab
switch, a re-render, the page closing), the text is trimmed and the record is written **with** its entry by `saveChange`.
A text field is the one place where memory changes before the write (that is what typing is); its commit stays pending and
is tried again if the write is refused. `bindPendingCommit(el, fn)` is the same idea for a box whose commit is not one
record's text (the study dock, an appraisal reason); its `fn` uses `saveChange`.

### Undo: `beginChange` … `finishChange` (undo-audit.js)

```js
await flushAllPendingSaves();
const change = beginChange('Relation "A" → "B"', [{ store: 'meta', id: 'loa_main' }], { undoLogs: [{ kind: 'map_relation', … }] });
await saveChange(ops, auditEntry({ … }));
finishChange(change);   // copies "after", pushes the change on the undo stack
showUndoSnackbar('Relation removed');
```

Ctrl+Z runs `revertChange()` + `tidyRefsOps()` (logic.js): it puts back what the operation changed and is still as the
operation left it, keeps later work, and brings nothing back that points at something deleted since; it writes that and
its `undoLogs` entries in one `saveChange`. Row merge / split and study deletion keep their own undo
(`pushUndoAction({ type: 'row_merge' | 'row_split' | 'delete_study' })`), planned on copies in logic.js. Undo covers
deletions and structural steps; ordinary edits are not on the stack (they are logged, and can be edited back). A deletion
that Ctrl+Z undoes does not ask first.

### Shared helpers for changes made from several views

| Helper | File | Used by |
|---|---|---|
| `linkQuoteToConstruct(f, sec)` | extraction.js | dragging a quote onto a card, the link menus in Tab 1 and the Tab 2 pool |
| `saveExtractedText(anno, text)` | extraction.js | correcting the extracted text in Tab 1 (quotes, constructs) and on a matrix card |
| `setConstructTeamStatus(sec, status, note, entry)` | extraction.js | a construct's team status in Tab 1, "Flag for Discussion" in Compare |
| `teamStatusText(status, note)` | extraction.js | how a construct's or row's team status reads in the trail |
| `persistDocOrder(list, entries, extraOps)` | studies-pdf.js | moving a study, sorting by year / richness, ordering tied studies, deleting / restoring a study |
| `rowOrderOps(list)`, `sortRows(list)`, `sortStudies(list)` | logic.js | row order (▲ / ▼), every place that puts rows / studies in their stored order |
| `peerRowPlacementOps(peerRowId, rowId, newRow)` | compare.js | placing constructs that waited in Compare for their row (row import, a row of that title made here) |
| `studyNameOf(rec)` | studies-pdf.js | the display name of the study a quote / construct belongs to |

### What the inventory shows now

From `docs/operations-inventory.md` (88 units that write, log or record an Undo step):

| | Units |
|---|---|
| write with `saveChange` (records and entries together) | 62 |
| write with `commitOps` alone (no entry: layout, bookkeeping, new extractions) | 11 |
| write with `dbPut` directly | 3 (the title's draft save, map positions while dragging, the PDF copy in a clean restore) |
| record an Undo step, themselves or through a helper | 19 |
| `split-write` · `mutate-first` · `no-kind` | 0 · 0 · 0 |

## 7. Decisions on the gaps found by the first inventory (v1.4.13)

The first inventory (before this change) found records and their entries saved in two transactions (41 units), records
changed in memory before the write (24), entries without a `kind` (33), and four places that did not do what the reviewer
would expect. All are fixed:

| Was | Now |
|---|---|
| A record and its audit entry in two transactions | One transaction (`saveChange`), everywhere |
| The record changed in memory first | Copies are written; memory follows once stored (text fields: see section 6) |
| Entries without a `kind` (Appendix A fell back to the action text) | Every entry has a kind registered in `LOG_KINDS`, with the same Appendix A meaning it had by category before (checked case by case) |
| Compare, "Flag for Discussion": replaced the construct's team note, no entry | Adds its reason to the note (the note stays) and logs the change (`construct_team`) |
| Removing a further passage: not logged (adding one is) | Logged (`passage_remove`) |
| Removing a map relation / a within-study relationship: no question, no Undo | No question, Ctrl+Z undoes it (and the undoing is logged) |
| Merge restore: one `dbPut` per record (a refused write left a half-merged project) | Worked out on copies, written in one transaction with its entry |

Still on purpose without an entry (`no-log` in the inventory): moving / resetting the map's boxes and its layout (layout),
a new quote or construct (the record carries its reviewer and its time), and the reason added to a trail entry (it keeps
its own history in the entry).

Removing a team model still asks first and cannot be undone with Ctrl+Z (the dialog says so).

## 8. Audit trail

Entries are built by `auditEntry({ category, action, detail, fromVal, toVal, rationale, clusterIds, kind, targetLabel,
targetId, isMinorOp })` and written with the change by `saveChange` (or alone by `recordAuditLog`). `category` groups
entries in Tab 3; `clusterIds` puts an entry in a row's history; `kind` (registry `LOG_KINDS`, logic.js) decides whether it
is a key decision in Appendix A. Entries are never edited by the app except for their `rationale` (Tab 3, with the earlier
wording kept) and the reviewer name (re-attribution); they can be deleted (undoable) from Tab 3.

## 9. Compare, backup, restore

- **Backup** (backup.js): every store except PDF bytes, plus `formatVersion`, as JSON. `flushAllPendingSaves()` first.
- **Clean restore**: `upgradeProjectData()` → build the project in start-up order → every record through `tidyRefsOps()`
  → clear stores → one `saveChange()` with the trail and the entry about the restore (rolled back by hand if refused).
- **Merge restore**: add what is new, fill empty texts of what exists (`mergeFillEmpty`, on copies), keep local values on
  conflict; everything, tidied (`tidyRefsOps`), in one `saveChange` with the entry about the merge.
- **Compare** (compare.js): match the peer's studies to local ones (`matchPeerDocs`: id, file hash, DOI, name, title),
  then constructs (`matchPeerAnnotations`, logic.js: best pairs first over the whole file; the same record, then the same
  highlighted place in the identical PDF by fingerprint (`highlightOverlap`), then similar wording, from text features worked
  out once per text). Peer rows are matched by id or title; one with another title is offered by the constructs both rows hold
  (`suggestPeerRowMatches`) and read as the same only when the reviewer confirms it (`opConfirmPeerRow`, logged; kept for the
  comparison in `cmp.confirmedRows`). The reviewer imports, sets aside or marks agreed, item by item. Items imported
  before what they belong to keep the peer's links in `_peerParentIds` / `_peerRows` until it arrives.

## 10. Tests and what they guard

| Command | What it checks |
|---|---|
| `npm run typecheck` | names, `state` fields and option names across all scripts; `logic.js` alone with `strictNullChecks` |
| `tools/test/unit.test.mjs` | `logic.js` functions one by one (Node, no browser) |
| `tools/test/scenario.test.mjs` | chains of pure steps (place, judge, merge, split, delete, undo …) with `checkInvariants()` after each, fixed and seeded random walks |
| `tools/test/smoke.mjs` | the real app in Chromium, Firefox and WebKit (`BROWSER=`) on the demo project, in sections by feature (`[Matrix]`, `[Compare]` …; `ONLY="[Matrix]"` runs one); after every step `settle()` waits for idle and runs `checkInvariants()`; plus checks for wording, CSP, layout widths, compatibility, audit kinds, no browser dialogs, shared global names |

The smoke group "One transaction per change" checks that a refused write leaves memory and the trail as they were, and
the fixes of section 7. Inside `page.evaluate`, a smoke test waits with `__mecIdle()` (the same idea as `settle`), never a
fixed time; a promise of an event handler that fails is reported as a page error, so the group's "no page errors" check
sees it. What the tests still cannot reach well: the code still written in the views (section 12, last column), which only
the smoke test reaches, one click at a time.

`.github/workflows/test.yml` runs `npm test` (Chromium) and the smoke tests in Firefox and WebKit on every pull request and every push to main; all three must pass.

## 11. Operations inventory

[`docs/operations-inventory.md`](docs/operations-inventory.md) is generated by `node tools/dev/list-operations.mjs`
(`--check` reports whether it is out of date; it is not part of `npm test`, because any edit moves its line numbers).
The script parses `app/js/*.js` with the TypeScript parser and lists every **unit** — the innermost event handler, or
else the named function — that writes (`saveChange`, `commitOps`, `dbPut`, `dbDelete`, `dbBatch`, `dbClear`), logs
(`auditEntry`; `recordAuditLog`, shown as "alone") or records an undo step (`beginChange`, `pushUndoAction`).

Columns: **Line** where the unit starts · **In** the named function it is in · **Trigger** the event or text field
(empty: called from elsewhere) · **Writes** · **Audit entries** (kind · category · action text) · **Undo** (`change` =
generic undo, otherwise the own undo type; "via" = through a function it calls) · **Calls** other units it calls (where
the work may really be done) · **Flags**: `split-write` (records and an entry about them in two transactions),
`mutate-first` (a record changed in memory, then written), `no-log` (project data written, no entry here or in a unit it
calls), `no-kind` (an entry without a kind).

The flags are read from the shape of the code. A flag says "look here", not "this is wrong": for example a `no-log` on
map positions is intended.

## 12. Where each view stands

| View | Operations in logic.js | `data-action` + one listener | Still written in the view (one path: `saveChange`) |
|---|---|---|---|
| Tab 2 matrix (matrix.js) | row team status, seed confirmed, row base, re-read, CERQual, empty cell (status, note), judgement, place, unplace, not translated, move row | yes (`MATRIX_ACTIONS`) | create / delete a row, merge / split (pure plans already: `planMergeRows` …), auto-placement, row texts (`bindTextField`) |
| Tab 1 sidebar (extraction.js) | link / unlink a quote, label source, extracted text, team status, within-study relationships, delete a construct / quote, add / remove a passage, absorb a construct as a passage / split it off (`opAbsorbPassage` / `opSplitPassage`), wrap a quote | yes (`SIDEBAR_ACTIONS`; absorbing is a drag onto the card) | 1st ⇄ 2nd switch, manual entry, labels and notes (`bindTextField`) |
| Drawer and write-up fields (loa.js) | map relations (add, remove), ◇ used by the line of argument, team models (add, remove), a write-up field, the drawer's fields saved together | yes (`LOA_ACTIONS`, on `#loaDrawer`) | map layout and box positions (layout, not logged) |
| Studies (studies-pdf.js) | order strategy, order of studies, study #1 and its rows (`opBaselineCheck`), removing a study, the study info dock, appraisal answers | the study list's 🗑 (`study-remove` on `#studyList`) | adding PDFs and their fingerprints (bookkeeping), a new extraction from the PDF, sorting (builds the order, then `persistDocOrder`) |
| Compare (compare.js) | provisional agreement, set aside / reconsidered, the other reviewer's map relations, a row of theirs (with the constructs waiting for it: `peerRowPlacementOps`), their trail, waiting constructs placed in a row of the same title, importing a construct (`opImportPeerConstruct`: id mapping, links waiting on both sides) and the study it needs (`peerStudyStub`) | yes (`COMPARE_ACTIONS`, on `#compareTabContent`) | team models (`addTeamModel`), a note on a different translation order (an entry on its own: `recordAuditLog`) |
| Audit trail (audit-view.js) | a reason added later (with its history), deleting an entry | yes (`AUDIT_ACTIONS`, on `#auditView`; the reason box commits through `AUDIT_ACTIONS['entry-reason']`) | a memo (an entry on its own: `recordAuditLog`) |
| Setup (app.js) | the reviewer of an item, re-attributing all items of an ID, the project code / aim / question | — | — |
| Backup (backup.js) | — | — | clean restore and merge (built on copies, tidied with `tidyRefsOps`, one `saveChange`), reset |

A test keeps the one path: `npm test` runs `node tools/dev/list-operations.mjs --rules`, which fails when a change is
stored without its entry, a record is changed in memory before it is written, an entry has no kind, or `dbPut` /
`recordAuditLog` is called outside the few places listed (with their reasons) in `ALLOWED_DIRECT`.

## 13. Working rules in full

The rules for changing the code, with their reasons. `CLAUDE.md` holds the short form of each and points here; when the two
seem to differ, this section is the full statement and `CLAUDE.md` should be corrected to match it.

### 13.1 Building app/vendor (only when libraries or Tailwind classes change)

Node.js LTS required. `npm install` (exact versions from package.json / package-lock.json), then `npm run build`
(= `npm run vendor`: copy libraries + licences into app/vendor and write THIRD_PARTY_NOTICES.md;
`npm run css`: Tailwind 3 CLI scans me_canvas.html + app/js/**/*.js → app/vendor/tailwind/tailwind.css;
`npm run css:site`: Tailwind 4 CLI (@tailwindcss/cli, its v4 nested under it) scans site/ → site/css/tailwind.css).
Both scripts call their CLI by path, because the two packages share the `tailwindcss` command name. If npm is set to omit
optional dependencies, install with `npm ci --include=optional` (Tailwind 4 needs its platform-specific binaries).
Re-run `npm run css` after using a Tailwind class that appears nowhere else. Write class names in full
(no string concatenation such as 'bg-' + color) so the Tailwind scanner can see them.
`npm run serve` serves the folder at http://localhost:8080 for testing. node_modules/ is not committed.
`npm test` runs the type check, the unit tests, then the smoke tests (`npm run typecheck` / `npm run test:unit` / `npm run test:smoke`
run one of them):
- `npm run typecheck` (TypeScript, `tsconfig.json`): `tsc --checkJs` over the app's scripts as one program, no output files. It catches
  names that do not exist (a misspelt function or global), misspelt `state` fields (`AppState` typedef in core.js: a new `state` field
  goes there too) and misspelt option names of `recordAuditLog` etc. DOM nodes accept any property (`tools/types/app-globals.d.ts`), so
  reading `.value` from `getElementById()` needs no cast. Keep it at zero errors; fix a real error, or add a JSDoc type where the
  inference is wrong (e.g. `/** @type {DbOp[]} */` for an ops list that mixes puts and deletes). It then checks app/js/logic.js on
  its own with `strictNullChecks` (tsconfig.logic.json): logic.js must not need anything from another file (the `DbOp` typedef
  lives there for that reason).
- tools/test/unit.test.mjs (node:test, no browser) loads app/js/logic.js alone in a fresh context and tests its functions directly.
  Put a new piece of logic that needs no page there (taking what it needs as arguments), and test it there.
- tools/test/scenario.test.mjs (node:test, no browser) chains the pure steps of logic.js on a small project as a reviewer would
  (place, judge, merge / split rows via `planMergeRows()` / `planSplitRow()` and their Undo via `planUndoRowMerge()` /
  `planUndoRowSplit()`, make / delete a construct, link a quote, draw a within-study relationship, record an empty cell, delete a
  row (`rowDeletionOps()`) or a study, absorb / split off / remove a passage, import a construct from another reviewer, Undo of a change) and runs
  `checkInvariants()` after every step: fixed scenarios for what each step means, and seeded random walks (seed in the test name).
  A step that changes several records gets its pure part in logic.js and a step here; the browser code only names, writes, logs.
- tools/test/smoke.mjs drives the ?demo project in Chromium, or in Firefox / WebKit with `BROWSER=firefox` / `BROWSER=webkit` (Playwright:
  audit logging, restore, lazy matrix rows, dialogs, file://); install the browser once with `npx playwright install chromium` (and
  firefox / webkit). Run it after changing app behaviour and extend it with the change. A check must hold in all three engines: test
  what the app promises, not how one browser happens to behave (e.g. Firefox does not deliver a message posted while a page closes,
  and waits for the user's answer to `navigator.storage.persist()`).
  Its groups are in sections by feature, each group name starting with the section's tag (`[Rules]`, `[Saving]`, `[Studies]`,
  `[Extraction]`, `[Matrix]`, `[Drawer]`, `[Audit]`, `[Exports]`, `[Compare]`, `[Backup]`, `[UI]`); `ONLY="[Matrix]" npm run test:smoke`
  runs one section. Put a new check in the section of the feature it is about: a whole group, or a block (in braces) of that
  section's "Cases from earlier reviews" group, which shares one page, so a block must not rely on what an earlier block left.
  CI (`.github/workflows/test.yml`) runs `npm test` (Chromium) and the smoke tests in Firefox and WebKit on every pull request and every push to main.
  No fixed waits (`waitForTimeout`, or a `setTimeout` sleep inside `page.evaluate`: a smoke check fails on one; in the page, `await __mecIdle()`
  waits like settle): after an action, `await settle(p)` waits until the app has nothing
  in flight (IndexedDB transactions, async handlers, timers up to 1 s, PDF rendering, pending debounced saves, a reason / choice
  dialog awaiting its automatic answer); when the test is about a condition, wait for that condition with `waitForFunction`.
  If settle times out, its error names what was still in flight. A failing promise of an event handler is a page error (the
  busy probe re-raises it), so a view's one listener returns its action's promise rather than catching it. A check whose setup
  returns `{ skip: true }` runs through `needs(r)`: a missing precondition fails, it does not pass silently. A timer the app sets for longer than 1 s is not waited for.
  After going idle, `settle` also runs `checkInvariants()` (logic.js: the project's consistency rules, e.g. per-row fields only for
  rows a construct is placed in, no empty-cell record where the study has a construct or for a study not here, a ◇ line-of-argument mark only with a ◇ judgement, a quote linked only to constructs of its
  own study, map / within-study / companion links only to what exists). A violation is a page error, so the group's "no page
  errors" check fails at the step that made it. A new rule goes there (with a unit test); a test that builds an inconsistent
  state on purpose sets `p.skipInvariants` while it does. `checkInvariants(state)` also works in the browser console.

### 13.2 Demo (?demo)

`me_canvas.html?demo` uses its own IndexedDB (`MetaEthnoCanvasDB_demo`) and prefixed localStorage keys (`lsGet/lsSet/lsRemove` in core.js,
never call `localStorage` directly). All demo content is AI-generated and fictional and must stay labelled as such.
To rebuild: `node tools/demo/make-pdfs.mjs app/demo` + `python3 tools/demo/set-pdf-metadata.py app/demo`, then drive the app with
`tools/demo/build-reviewer-b.mjs` and `build-reviewer-a.mjs` (Playwright; they make the merged backup), then
`node tools/demo/enrich-demo.mjs <backup.json> <enriched.json>` (adds worked examples of the newer features: unjudged placements,
empty-cell statuses, within-study relationships, CASP judgements, a not-translated reason, the start choice), then
`node tools/demo/build-demo-data.mjs <enriched.json>`. To change only those examples, run both steps on `app/demo/AI-GENERATED_demo-project.json`.

### 13.3 Offline edition (file://)

Browsers block fetch/XHR and file-based Workers on file:// pages. Therefore:
- `PDFJS_BASE` (core.js) is an absolute URL; the PDF.js worker resolves relative URLs against itself.
- On file://, `pdfjsDocumentOptions()` swaps in ScriptCMapReaderFactory / ScriptStandardFontDataFactory,
  which load `app/vendor/pdfjs/offline/**.js` via <script> (generated by tools/copy-vendor.mjs).
- The PDF.js worker falls back to the main thread by itself on file:// (slower on very large PDFs).
- `.github/workflows/offline-zip.yml` attaches `meta-ethnography-canvas-offline.zip` (same name every release, so the site can link to
  releases/latest/download/…; it contains the folder meta-ethnography-canvas-offline-vX.Y.Z with me_canvas.html + app/ + LICENSE + CITATION.cff + tools/OFFLINE-README.txt as README.txt) to each release.
Test both ways after changes: `npm run serve` (http) and double-clicking me_canvas.html (file://).

### 13.4 Publishing

`.github/workflows/pages.yml` publishes site/ together with the app (me_canvas.html, app/) to GitHub Pages
(https://jdaeyun.github.io/meta-ethnography-canvas/) on every push to main that touches them. The pages sit next to
the app, link to it as `me_canvas.html` and read `app/version.js` for version / DOI (js/site.js). When a change is
visible in the UI or changes how something works, update the manual (and the position page, reading-meta-ethnography.html, if relevant) in site/.
Release checklist: edit ONLY `app/version.js` (version, released) and push to main (usually by merging a pull request). The
`Sync version and publish release` workflow then (1) runs `tools/sync-version.mjs` (also `npm run sync-version`; `--check` only reports), which copies
the version into CITATION.cff, README.md, me_canvas.html and the site pages (the fallback text of `<span data-mec="version">`), (2) creates the GitHub
release with tag exactly `v` + version (a hyphen, e.g. `1.4.0-beta.1`, makes it a pre-release; notes are generated), and (3) runs `offline-zip.yml` to attach the ZIP.
Nothing happens if that release already exists, so bump the version only when you want a release: one version per group of merged pull requests,
not one per merge (patch = fixes, minor = new features; use a -beta.N suffix only for trial versions).
The website's offline-ZIP link is built from that tag (`site/js/site.js`), because `releases/latest/download/...` ignores pre-releases.

### 13.5 Rules

- Classic `<script>` files sharing one global scope (not ES modules, so `file://` works). The smoke test "Shared global scope"
  fails when a top-level name is declared in two files.
  Keep the load order in `me_canvas.html`; `version.js`, then `core.js`, then `logic.js` first. Top-level code may only call
  functions from files loaded earlier — anything else must run inside handlers or DOMContentLoaded.
- Backward compatibility from v1.4.7 on (data format 1): a project saved by 1.4.7 or later must open in every later
  version with the same meaning. Backups carry `formatVersion` (`PROJECT_FORMAT`, core.js). A change to the data shape or to
  what a field means raises `PROJECT_FORMAT` and adds an upgrade step: in `upgradeProjectData()` for backup / compare files
  and in `normalize*()` for the browser's own database. A file from a newer format is refused with a message, nothing changed.
  The smoke test "Compatibility" restores tools/test/fixtures/project-format-1.json and compares its meaning (row bases,
  cell symbols, translation labels, CERQual, team status, counts) with project-format-1.expected.json: never rewrite the
  expected file (`WRITE_FIXTURE=1`) to make a test pass; add the upgrade step instead. Files from before 1.4.7 (no
  formatVersion) open on a best-effort basis through the small bridges already in place (`baseDocId` derived in
  `normalizeCluster()`, `loa.baselineDocId` and PDF fingerprints filled in at startup).
- Data stores: `docs`, `pdf_binaries` (PDF bytes, separate from docs), `annotations`, `clusters`, `logs`, `meta` (`loa_main`).
  Annotation shape is defined by `normalizeAnnotation()`; 1st→2nd order links are `parentIds[]` (many-to-many);
  2nd order → rows are `clusterIds[]` with per-row `clusterRelations` / `clusterComments`. Each row records the study whose construct
  established it (`cluster.baseDocId`; null = no single base, '' = set by the first construct placed): only that study's cards are
  unjudged ◆ in the row (`secRelation()`); study #1 is not the base of every row. A placed card is judged 'reciprocal',
  'refutational' or 'other_aspect' (◇: the app's way of recording material for a line of argument, not a third relation in Noblit & Hare; `aspectUsedInLoa[rowId]` marks those the line of
  argument draws on), or stays 'unjudged'.
  A construct's place in a row is changed only through `putIntoRow()` / `takeOutOfRow()` / `rowFieldsOf()` (logic.js): membership and
  every per-row field (`ANNOTATION_ROW_FIELDS`) together, so a new per-row field needs no change at the call sites.
  Reference graph (logic.js, top of "The reference graph"): the comment there lists every field that names a study, a row or a
  construct, and which ones are kept on purpose as history. Study ids from another file go through `remapDocIds()` (a whole
  project: backup merge) / `remapRowDocIds()` / `remapDocRecord()` (one record: Compare); a removed study's references through
  `purgeDocRefs()`, a removed row's through `purgeClusterRefs()` (both return the ops to write and what Undo needs); map relations of a
  merged row through `moveRowLinks()`. A new reference field is added there (and to `checkInvariants()`), not at the call sites.
  A construct's per-row fields are `ANNOTATION_ROW_FIELDS` (logic.js); whatever brings a construct back (Undo, split off a passage)
  passes it through `dropGoneLinks()`, so it never points to a row (or, for a quote, a construct) deleted in the meantime.
  Whatever puts a construct into a row (placing, Compare import, split off a passage) writes `placementOpsFor(state, [constructs])` with it (copies of the rows; Undo: `tidyRefsOps()`; the rule itself is `applyPlacementToRow()`): a row whose base is
  not set yet ('') takes the study's, and the study's empty-cell record in that row is dropped.
  Items imported in Compare before what they belong to is here keep the peer's links in `_peerParentIds` (a quote waiting for its
  2nd order construct) / `_peerRows` (a construct waiting for its row: per peer row id, the judgement, cell note, line-of-argument
  mark and the peer row's title, so a row of that title made here later takes it in): optional working fields, ignored where absent, so they need no PROJECT_FORMAT step; emptied when the construct / row arrives.
  `loa.peerSetAside` (optional, same kind) remembers the peer constructs set aside in Compare (peer id, reviewer, text key), so the next
  file from that reviewer does not show them as new.
  `loa.mapPositions` (optional, same kind) holds the places the reviewer dragged the line-of-argument map's boxes to, per layout
  (`{ circle: { rowId: {x, y} }, flow: {...} }`, map units); a box without one keeps its computed place. Layout only: undoable, not logged.
  Rows can be merged and split (matrix.js `mergeRows()` / `splitRow()` on `planMergeRows()` / `planSplitRow()` in logic.js, logged, undoable); a row lists the rows it absorbed or
  was split from in `historyFrom`, and its history (`logIsForRow()`) includes theirs.
- Undo: an undoable operation names the records it will touch with `beginChange(label, keys, { undoLogs })` BEFORE changing
  them, and calls `finishChange(change, created)` once written (undo-audit.js). Ctrl+Z (`revertChange()` + `tidyRefsOps()`, logic.js)
  puts back what the operation changed that is still as it left it (objects key by key, lists of ids / records with an id as sets),
  keeps and names later work, and brings nothing back pointing at what was deleted since. When the undo deletes a record (one
  the operation made), `tidyRefsOps()` checks every record of the project, so nothing linked to it since is left pointing at it. No per-operation undo code: a new field
  is covered. Only study deletion (PDF bytes, study order, #1) and row merge / split (renumbering, carrying later work between
  rows) keep their own undo; theirs is worked out on copies too (row merge / split: `planUndoRowMerge()` / `planUndoRowSplit()`
  in logic.js) and passes through `tidyRefsOps()` before `commitOps()`. An undo step whose write is refused goes back on the
  stack. A row is deleted with `rowDeletionOps()`: the other rows are numbered by their place in the list, so Undo puts the row
  back exactly where it was (two rows sharing an order number would otherwise make that ambiguous). `undoLogs` are the audit entries Ctrl+Z writes (scanned by the smoke test like recordAuditLog / auditEntry calls).
- A deletion (and Undo) first awaits `flushAllPendingSaves()`: a debounced save still waiting would otherwise write the deleted
  record back after it (take Undo snapshots after it). It also waits for saves and commits already running (`trackSave`): a
  draft save whose pause is over, a commit begun on leaving the box. `commitOps()` flushes too for any ops with a `del`, as a
  safety net, with `{ running: false }` (it may run inside a commit, which must not wait for itself). A commit whose save is
  refused stays pending and is tried again (`bindPendingCommit`); `bindTextField` counts a text as committed only once saved.
- Operations that change several records at once (merge / split / delete a row, delete a study, the order of studies or rows)
  write them with `commitOps(ops)` (core.js), never `dbBatch()` directly (unit test; only demo.js seeding may): one transaction,
  then the same ops applied to `state` (docs / annotations / clusters / logs / `loa_main`), then `getMatrixIndex()` dropped. So a
  refused write removes or adds nothing in memory alone. A record already in `state` keeps its object (its content is replaced);
  a new one is appended (move it afterwards if it needs a place, e.g. a restored study). Build deletions as `del` ops instead of
  filtering `state` before the write, and changed records as copies (`{ ...rec, field }`, `putIntoRow()` on a copy,
  `placementOpsFor()` for the rows a placement changes) instead of changing the records in memory first. An undo entry is pushed
  only after the write succeeded.
- After a change that can touch any part of the project (Undo, closing Compare), call `refreshOpenViews({ loa })` (app.js): it
  draws every open view again (all four tabs, the drawer's chips and map, the study list), instead of each handler listing
  the views it thinks it changed.
- A restore (clean) builds the project in memory in the order startup reads it (studies sorted, constructs, then rows, so
  `normalizeCluster()` can work out an old row's base), passes every record through `tidyRefsOps()` (a hand-edited or damaged
  file) and writes it in one `saveChange()` with its entry; a merge works on copies, passes what it added or filled in through
  `tidyRefsOps()` and writes all of it, with its entry, in one `saveChange()` (a refused write merges nothing). A clean restore
  of a file without a project code clears the previous one.
- A change is stored with `saveChange(ops, entries)` (undo-audit.js): the changed records as copies (`{ store, put: { ...rec, field } }`
  or `{ store, del }`) and the audit entries about them (`auditEntry({ category, action, detail, fromVal, toVal, clusterIds, kind })`,
  one or a list; `null` for a minor operation not logged) in ONE `commitOps` transaction; `state` follows once stored. So a change is
  never stored without its entry, nor an entry without its change, and a refused write changes nothing in memory. Every
  interpretive change has an entry; pass `clusterIds` whenever it concerns 3rd order rows (the row history filter relies on it).
  `recordAuditLog(args)` (= `saveChange([], auditEntry(args))`) only for an entry that is not about a change stored with it (a memo).
  `commitOps` alone only for writes without an entry (layout, bookkeeping, a new extraction); `dbPut` only for drafts and layout
  while dragging. The inventory (`npm run inventory`) flags `split-write` / `mutate-first` / `no-kind`: keep them at zero.
  Changes made from several views share a helper (`linkQuoteToConstruct`, `saveExtractedText`, `setConstructTeamStatus`,
  `persistDocOrder(list, entries)`, `rowOrderOps`, `peerRowPlacementOps`: ARCHITECTURE.md, section 6).
- An operation that one reviewer action makes is worked out in logic.js as `op…(project, args, names)` → `{ ops, entries }` or
  null (nothing changes; no DOM, no `state`) and run with `runOperation(result, { undo })` (undo-audit.js: pending saves first
  when undoable, then `beginChange`, `saveChange`, `finishChange`). Give it a step in tools/test/scenario.test.mjs. In the views
  that are done (matrix, Tab 1 sidebar, drawer, study list, Compare, Audit Trail: ARCHITECTURE.md, section 12), a button or menu that changes data carries
  `data-action` and its code is an entry of `MATRIX_ACTIONS` / `SIDEBAR_ACTIONS` / `LOA_ACTIONS` / `COMPARE_ACTIONS` / `AUDIT_ACTIONS`, run by the view's one listener; do not attach a new
  data-changing handler in a render function there. `npm test` runs `node tools/dev/list-operations.mjs --rules` (the one
  save path: no split writes, no change in memory before the write, every entry with a kind, `dbPut` / `recordAuditLog`
  only where `ALLOWED_DIRECT` says why).
- A text field of a record uses `bindTextField(el, { get, set, record, log, after })` (core.js): the one save path. While typing, the
  record gets the text (`set`) and a draft save after a short pause (`save`, default `dbPut` of `record()`); when the box is left (or on
  tab switch, matrix re-render, page leave, through `bindPendingCommit`) the draft is dropped and the trimmed text is saved once
  with `log(prev, next)`'s entry if it changed (`saveChange`), then `after(prev, next)` runs. So a record is never saved by two paths
  for one edit, and a saved text never lacks its log entry. A box whose commit is not one record's text (several fields saved
  together, e.g. the study dock) uses `bindPendingCommit(el, commitFn)` itself (its `commitFn` uses `saveChange`), never a bare `onchange`.
  `flushAllPendingSaves()` returns a promise (null when nothing is pending): await it before reading the trail (backup, exports).
- Dialogs: no `alert()`, `confirm()` or `prompt()` (a browser may suppress them, so confirm() silently returns false; smoke test
  "No browser dialogs"). Ask for a reason or a short entry with `askReason({ title, context, label, confirmLabel, cancelLabel, draftKey,
  value, singleLine })` (resolves to the text, '' = none, null = cancelled; `cancelLabel: null` when the decision is already made).
  Choose between actions with `askChoice({ title, body, choices: [{ value, label, hint, tone }] })`: every button names what it does,
  and closing it (Cancel, ×, Esc) always means "change nothing". The dialog opened last is in front and gets Escape / Tab
  (`modalAccessibility` in app.js orders them by opening, not by a fixed z-index). A message that must be read: `showNotice(title, body)`; short
  notices and input hints: `showSnackbar()`. A deletion that Ctrl+Z undoes does not ask first: push the undo action, then
  `showUndoSnackbar(message)`.
- Where fields live: the Research Aim & Overall Model drawer (Tab 2) holds what is thought out during the analysis (aim, Item 12, alternative
  interpretations, map, Item 16, team models, line of argument; saved together when the reviewer leaves the drawer, closes it,
  switches tab or leaves the page: `commitLoaDrawer`). Fields that describe the method for the write-up
  (`WRITEUP_FIELDS` in loa.js) sit beside the Methods Summary in Tab 4 and commit one by one; a gap `PH(text, fieldKey)` links to its field.
- Tab 2 rows are built lazily (`renderMatrixTable`): only rows near the viewport have content. Do not query row DOM across the whole table.
  Per-row lookups (a row's constructs, a construct's quotes, a row's history) come from `getMatrixIndex()` (one pass per render);
  `dbPut` / `dbDelete` / `dbClear` of annotations or logs drop it (`invalidateMatrixIndex()`): call that after changing
  those in memory without writing them.
  Scroll position is kept by an anchor row (`data-cluster-id`) and corrected when a placeholder above the viewport is built; overflow-anchor is off on purpose.
- Stance: this is a qualitative (Big Q) tool. Differences between reviewers are readings to discuss, not errors; agreement is provisional
  ("Agreed (for now)"); quality appraisal is never a ranking criterion; the Index Paper is a reasoned choice by the reviewer, not a sort result.
- Big Q wording, in UI text, logs, exports, demo data and the site. Read new text for these before committing; the smoke test
  ("Big Q wording") blocks some of them, but most need judgement:
  | Avoid (small q) | Write instead |
  |---|---|
  | consensus, resolve / resolved, discrepancy, concordance (as a label) | team perspectives, agreed (for now), work through, different readings, team status |
  | inter-rater / inter-reviewer agreement, reliability, kappa | provisional agreement, discussed |
  | verify, validate, real / raw data | trace, ground in participants' accounts, participant quotes (as reported in the primary studies) |
  | coding (of the included papers) | reading, extracting constructs, translating |
  | bias, sampling bias, deviant case | limits of context / sample, disconfirming or contrasting case |
  | weight / weighted, score, rank (of studies or findings) | inform, read, judge; appraisal is a judgement with reasons |
  | handle / control reflexivity, bracketing | reflect on, how the reviewers' positions shaped the reading |
  | rigour (as a property the tool guarantees) | quality, transparency, reflexivity |
  Legitimate uses stay: "accuracy" of extracted text against the source (eMERGe Item 9), counts of studies in CERQual
  adequacy, and quoted wording of external instruments (CASP's "sufficiently rigorous"). A difference between studies that a
  finding explains is part of the finding, not a CERQual coherence concern by itself.
- A row's Reciprocal / Refutational character is derived from its cells (`clusterTranslationType()`); there is no per-row setting.
- Escape every user value interpolated into HTML with `escapeHtml()`.
- Security: `me_canvas.html` has a Content-Security-Policy `<meta>` (everything from 'self' / file:, no outbound requests,
  no inline scripts, no eval; inline styles allowed). Keep it that way: no inline `<script>` or `on…=` handlers, no
  `eval` / `new Function`, no CDN or external fetch. A new resource type means updating the policy and the smoke test
  "Content-Security-Policy". PDF.js stays 3.11.174 (4.x+ ships only ES modules, which file:// cannot load) with
  `isEvalSupported: false` (CVE-2024-4367) on every `getDocument` call.
- Exports are built from shared specs (`getMethodSections()`, `getEmergeChecklist()`, `getTable1Spec()`, `getTable2Spec()`,
  `getTable2bSpec()`, `getLoaBlockSpec()`, `getTable3Specs()`, `getAppendixASpec()` …); change the spec, not the three renderers
  separately. Tables 1 / 2 / 2b use rich cells (lines of pieces `{ t, b, i, tone, small, title }`, `null` = blank on purpose)
  rendered by `rtHtml` / `rtMd` / `rtWord` and `specTableHtml` / `specTableMd` / `specTableWord` (export.js); the smoke test
  "Tables 1, 2, 2b and the line of argument show the same content" checks the three agree. eMERGe item numbers follow France et al. (2019).
  Appendix A shows the key decisions by default (`isKeyDecisionLog()`, repeated edits of one text folded into one line). The trail
  itself is never filtered. It goes by each entry's `kind` (`recordAuditLog({ kind, targetLabel, targetId })`, registry `LOG_KINDS`
  in logic.js: series / routine / writeup / key …), not by the action's wording, so UI text can be reworded freely. A new kind of
  entry gets a kind registered there (routine bookkeeping: `routine: true`). The patterns `APPENDIX_EDIT_SERIES` / `APPENDIX_ROUTINE`
  / `APPENDIX_WRITEUP` only read entries written before kinds existed: never change them. `kind`, `targetLabel`, `targetId` are
  optional fields (older versions ignore them; no PROJECT_FORMAT step). The smoke test "Audit entries carry their kind" fails when
  a call those patterns would recognise has no kind, or a kind is written but not registered (or registered but never written).
- UI text is English.
- The app must fit laptop widths: no overlap in the header or the view toolbars from 1024 px up (smoke test "Layout at laptop widths").
  Toolbars wrap (`flex-wrap`, `gap-*`, not `space-x-*`); long labels shorten below `xl` / `2xl` and keep the full text in `title`.

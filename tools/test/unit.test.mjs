// Unit tests of the pure logic in app/js/logic.js, in Node without a browser: `npm run test:unit` (also run by `npm test`).
// logic.js is a classic script (the app shares one global scope so that file:// works), so it is run in a fresh context here
// and its top-level names are read back from that context. Nothing else of the app is loaded: if logic.js starts to need the
// page or `state`, these tests fail at once.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const ctx = vm.createContext({});
vm.runInContext(fs.readFileSync(path.join(ROOT, 'app/js/logic.js'), 'utf8'), ctx, { filename: 'app/js/logic.js' });
const L = vm.runInContext(`({ LOG_KINDS, LOG_ACTION, appendixSeries, isMemoLog, isKeyDecisionLog, sanitizeProjectData, isEmptyValue, mergeFillEmpty,
  mergeFillTexts, MERGE_FILL_TEXT, stableJson, sameRecord, computeTextSimilarity, isDirectedLink, linkPairOffsets, flowColumnRanks,
  joinSeparator, joinTextItems, extractSurnameFromAuthorString, YEAR_RE, yearFromPdfDate, remapRowDocIds, checkInvariants,
  remapDocIds, remapDocRecord, purgeDocRefs, dropGoneDocRefs, purgeClusterRefs, moveRowLinks, liveRowLinks, takeOutOfRow, putIntoRow, rowFieldsOf,
  setAsideConceptLinks, attachWaitingConceptLinks, placementOpsFor, sortRows, sortStudies, rowOrderOps, planIntegrityRepair, applyOps, affectedByOps, highlightOverlap, matchPeerAnnotations, textFeatures, similarityOfFeatures,
  linkTypeKey, linkTypeOf, xmlSafeText, tidyRefsOps, opImportPeerRow, peerRowPlacementOps })`, ctx);
// Objects made inside the context have that context's prototypes: compare them as plain JSON
const plain = v => JSON.parse(JSON.stringify(v));

test('similarity: identical, contained passages, short fragments, Japanese', () => {
  const S = L.computeTextSimilarity;
  assert.equal(S('Night work is lonely', 'night work is lonely!'), 1);
  assert.equal(S('', 'anything'), 0);
  const long = 'Nurses described night work as a place where they carried responsibility without the backing of senior staff on the ward';
  assert.ok(S(long.slice(0, 80), long) >= 0.78, 'a selection inside a longer one of the same passage pairs');
  assert.ok(S('moral distress', 'They spoke of moral distress when staffing was short and the ward was full of acutely ill patients') < 0.5,
    'a two-word fragment does not match every quote that contains both words');
  assert.ok(S('夜勤は孤独で、判断を一人で背負うことが多いと看護師は語った', '夜勤は孤独で、判断を一人で背負うことが多い') >= 0.78, 'Japanese: counted by characters');
  assert.ok(S('The family was present', 'Staff rotas changed every week') < 0.3);
});

test('merge: emptiness at every depth, union of records, nested answers, conflicts', () => {
  assert.ok(L.isEmptyValue({ CASP: {} }) && L.isEmptyValue([]) && L.isEmptyValue('') && !L.isEmptyValue(0) && !L.isEmptyValue({ a: 'x' }));
  const local = { note: '', links: [{ id: 'a' }], appraisalItems: { CASP: { q1: 'yes' } }, title: 'Mine' };
  const r = L.mergeFillEmpty(local, { note: 'theirs', links: [{ id: 'a' }, { id: 'b' }], appraisalItems: { CASP: { q1: 'no', q2: 'yes' } }, title: 'Theirs' });
  assert.equal(local.note, 'theirs', 'an empty field is filled');
  assert.deepEqual(plain(local.links).map(x => x.id), ['a', 'b'], 'record lists are joined, the local record kept');
  assert.deepEqual(plain(local.appraisalItems), { CASP: { q1: 'yes', q2: 'yes' } }, 'nested answers are filled question by question');
  assert.equal(local.title, 'Mine', 'local work is never overwritten');
  assert.deepEqual(plain(r.conflicts).sort(), ['appraisalItems.CASP.q1', 'title']);
  const keyOrder = { x: { a: 1, b: 2 } };
  assert.deepEqual(plain(L.mergeFillEmpty(keyOrder, { x: { b: 2, a: 1 } }).conflicts), [], 'the same content in another key order is no conflict');
  const polluted = JSON.parse('{"__proto__": {"bad": 1}, "note": "x"}');
  L.mergeFillEmpty({}, polluted);
  assert.equal(({}).bad, undefined);
  const t = { note: '', concordanceNote: 'kept' };
  assert.deepEqual(plain(L.mergeFillTexts(t, { note: 'filled', concordanceNote: 'other' }, L.MERGE_FILL_TEXT.annotations)), ['note']);
  assert.ok(L.sameRecord({ a: [1, { b: 2, c: 3 }] }, { a: [1, { c: 3, b: 2 }] }));
  assert.ok(L.sameRecord({ a: 1, gone: undefined }, { a: 1 }), 'a key whose value is undefined is not written to a file, so it is no difference');
  const lu = { links: [{ id: 'l1', from: 'a', to: 'b', type: 'leads', note: 'here' }] };
  const ru = L.mergeFillEmpty(lu, { links: [{ id: 'l1', from: 'a', to: 'b', type: 'leads', note: 'elsewhere' }, { id: 'l2', from: 'b', to: 'c', type: 'leads' }] });
  assert.deepEqual(plain(ru.conflicts), ['links'], 'the same relation with another note is a conflict');
  assert.equal(lu.links.length, 2);
  assert.equal(lu.links[0].note, 'here', 'the local relation stays');
  const lv = { links: [{ id: 'mine', from: 'a', to: 'b', type: 'leads' }, { id: 'm2', from: 'a', to: 'b', type: 'mutual' }] };
  L.mergeFillEmpty(lv, { links: [{ id: 'theirs', from: 'a', to: 'b', type: 'leads' }, { id: 't2', from: 'b', to: 'a', type: 'mutual' }, { id: 't3', from: 'b', to: 'a', type: 'leads' }] });
  assert.deepEqual(plain(lv.links.map(l => l.id)), ['mine', 'm2', 't3'], 'the same relation drawn on both sides (another id) is not added twice; B ➔ A is another relation');
  const lw = { links: [{ id: 'x', from: 'a', to: 'b', type: 'mutual', note: '' }] };
  const rw = L.mergeFillEmpty(lw, { links: [{ id: 'y', from: 'b', to: 'a', type: 'mutual', note: '' }, { id: 'z', from: 'c', to: 'd', type: 'leads' }, { id: 'z2', from: 'c', to: 'd', type: 'leads' }] });
  assert.deepEqual(plain(rw.conflicts), [], 'the same relation with another id or drawn the other way round is no conflict');
  assert.equal(lw.links.length, 2, 'a relation listed twice in the file is added once');
});

test('project files are sanitised: prototype keys at every depth, records without an id', () => {
  const data = JSON.parse('{"docs":[{"id":"d1","x":{"__proto__":{"evil":1}}},{"name":"no id"},null],"annotations":[{"id":2,"constructor":{"prototype":{}}}],"loa":{"prototype":1}}');
  const out = L.sanitizeProjectData(data);
  assert.equal(out.docs.length, 1);
  assert.equal(out._droppedRecords, 2);
  assert.ok(!Object.prototype.hasOwnProperty.call(out.docs[0].x, '__proto__'));
  assert.ok(!Object.prototype.hasOwnProperty.call(out.annotations[0], 'constructor'));
  assert.ok(!Object.prototype.hasOwnProperty.call(out.loa, 'prototype'));
  const keys = L.sanitizeProjectData({ clusters: [{ id: '' }, { id: '  ' }, { id: NaN }, { id: Infinity }, { id: 0 }, { id: 'c1' }] });
  assert.deepEqual(plain(keys.clusters.map(c => c.id)), ['0', 'c1'], 'an empty, blank or non-finite id is not a usable key; a number becomes its text');
  assert.equal(keys._droppedRecords, 4);
  // A numeric id and the references to it become text together; an id used twice or named like a property of every object is left out
  const nums = L.sanitizeProjectData({ docs: [{ id: 7 }, { id: '7' }, { id: 'toString' }, { id: '__proto__x' }],
    annotations: [{ id: 1, docId: 7, type: 'second_order', clusterIds: [3], clusterRelations: { 3: 'reciprocal' } }], clusters: [{ id: 3, baseDocId: 7 }],
    loa: { links: [{ id: 'l', from: 3, to: 3, type: 'leads' }, null] } });
  assert.deepEqual(plain(nums.docs.map(d => d.id)), ['7', '__proto__x']);
  assert.equal(nums._droppedRecords, 2);
  assert.deepEqual(plain(nums.annotations[0].clusterIds), ['3']);
  assert.equal(nums.annotations[0].docId, '7');
  assert.equal(nums.clusters[0].baseDocId, '7');
  assert.equal(nums.loa.links[0].from, '3');
  const more = L.sanitizeProjectData({ clusters: [{ id: 'prototype' }, { id: 'c', historyFrom: [4], baselineChange: { fromDocId: 1, toDocId: 2 } }], logs: [{ id: 7 }, { id: '7' }],
    docs: [{ id: 'd', appraisalItems: [], appraisalSummary: null }] });
  assert.deepEqual(plain(more.clusters.map(c => c.id)), ['c'], "'prototype' is not an id");
  assert.deepEqual(plain(more.clusters[0].historyFrom), ['4']);
  assert.equal(more.clusters[0].baselineChange.toDocId, '2');
  assert.deepEqual(plain(more.logs.map(l => l.id)), ['7'], 'an entry id becomes text; the same id twice is kept once');
  assert.deepEqual(plain(more.docs[0].appraisalItems), {});
});

test('flow columns: a chain of ⇄ / ⚡ relations takes the column of the construct it hangs from', () => {
  const links = [{ id: '1', from: 'A', to: 'B', type: 'leads' }, { id: '2', from: 'B', to: 'C', type: 'mutual' }, { id: '3', from: 'C', to: 'D', type: 'contradicts' }];
  const { rank } = L.flowColumnRanks(['A', 'B', 'C', 'D'], links);
  assert.deepEqual(plain(rank), { A: 0, B: 1, C: 1, D: 1 });
});

test('study ids from another file: every place a row names a study is turned into the local id', () => {
  const map = { p1: 'l1', p2: 'l2' };
  const toLocal = id => map[id];
  const row = { id: 'r', baseDocId: 'p1', cellStatus: { p2: { status: 'absent' }, p9: { status: 'other_aspect' } }, baselineChange: { fromDocId: 'p1', toDocId: 'p2', at: 1 } };
  const out = plain(L.remapRowDocIds(row, toLocal));
  assert.equal(out.baseDocId, 'l1');
  assert.deepEqual(Object.keys(out.cellStatus).sort(), ['l2', 'p9'], 'an id with no local counterpart stays');
  assert.deepEqual([out.baselineChange.fromDocId, out.baselineChange.toDocId, out.baselineChange.at], ['l1', 'l2', 1]);
  assert.equal(row.baseDocId, 'p1', 'the row given is not changed');
  assert.equal(L.remapRowDocIds({ baseDocId: null }, toLocal).baseDocId, null, '"No single base" stays');
  assert.equal(L.remapRowDocIds({ baseDocId: '' }, toLocal).baseDocId, '', 'a base not set yet stays');
});

test('reference graph: every study id of a project from another file becomes the local one', () => {
  const toLocal = id => ({ p1: 'l1', p2: 'l2' })[id];
  const project = {
    docs: [{ id: 'p1' }, { id: 'p2', companionOf: 'p1' }],
    annotations: [{ id: 'a', docId: 'p2' }, { id: 'b', docId: 'p9' }],
    clusters: [{ id: 'r', baseDocId: 'p1', cellStatus: { p2: 'x' }, baselineChange: { fromDocId: 'p1', toDocId: 'p2' } }],
    loa: { id: 'loa_main', baselineDocId: 'p1', aim: 'kept' }
  };
  const out = plain(L.remapDocIds(project, toLocal));
  assert.deepEqual(out.docs.map(d => d.id), ['p1', 'p2'], "a study's own id is not changed (the map is looked up by it)");
  assert.equal(out.docs[1].companionOf, 'l1');
  assert.deepEqual(out.annotations.map(a => a.docId), ['l2', 'p9'], 'an id with no local counterpart stays');
  assert.deepEqual([out.clusters[0].baseDocId, Object.keys(out.clusters[0].cellStatus)[0], out.clusters[0].baselineChange.toDocId], ['l1', 'l2', 'l2']);
  assert.deepEqual([out.loa.baselineDocId, out.loa.aim], ['l1', 'kept']);
  assert.equal(project.docs[1].companionOf, 'p1', 'the records given are not changed');
  assert.ok(!('loa' in plain(L.remapDocIds({ docs: [] }, toLocal))), 'an absent part stays absent');
  assert.equal(plain(L.remapDocRecord({ id: 'x', companionOf: '' }, toLocal)).companionOf, '');
  assert.equal(plain(L.dropGoneDocRefs({ id: 'x', companionOf: 'nowhere' }, new Set(['x']))).companionOf, '', '"same primary study as" a study not here goes');
  assert.equal(plain(L.dropGoneDocRefs({ id: 'x', companionOf: 'x' }, new Set(['x']))).companionOf, '', '…and as itself');
  assert.equal(plain(L.dropGoneDocRefs({ id: 'x', companionOf: 'y' }, new Set(['x', 'y']))).companionOf, 'y');
});

test('a study added from another file: its within-study relationships wait until both constructs are here', () => {
  const peerDoc = { id: 'd', conceptLinks: [{ id: 'k1', from: 'pA', to: 'pB', type: 'leads', note: 'n' }, { id: 'k2', from: 'pA', to: 'pC', type: 'tension' }] };
  const stub = plain(L.setAsideConceptLinks(peerDoc));
  assert.deepEqual(stub.conceptLinks, [], 'none points at a construct that is not here');
  assert.equal(stub._peerConceptLinks.length, 2);
  assert.equal(peerDoc.conceptLinks.length, 2, 'the record given is not changed');
  assert.equal(L.attachWaitingConceptLinks(stub, 'pZ', 'z'), null, 'a construct no link waits for changes nothing');
  const a = plain(L.attachWaitingConceptLinks(stub, 'pA', 'a1'));
  assert.deepEqual(a.conceptLinks, [], 'one end here is not enough');
  const b = plain(L.attachWaitingConceptLinks(a, 'pB', 'b1'));
  assert.deepEqual(b.conceptLinks, [{ id: 'k1', from: 'a1', to: 'b1', type: 'leads', note: 'n' }], 'with both ends here it joins, under the local ids');
  assert.deepEqual(b._peerConceptLinks.map(l => [l.id, l.fromLocal]), [['k2', 'a1']], 'the other one still waits, knowing one end');
  const c = plain(L.attachWaitingConceptLinks(b, 'pC', 'c1'));
  assert.equal(c.conceptLinks.length, 2);
  assert.ok(!('_peerConceptLinks' in c), 'nothing left waiting: the working field goes');
  assert.deepEqual(plain(L.checkInvariants({ docs: [c], annotations: ['a1', 'b1', 'c1'].map(id => ({ id, docId: 'd', type: 'second_order', clusterIds: [] })), clusters: [], loa: {} })), []);
  // Drawn here already (same ends and kind): not added twice
  const dup = plain(L.attachWaitingConceptLinks({ id: 'd', conceptLinks: [{ id: 'x', from: 'a1', to: 'b1', type: 'leads' }], _peerConceptLinks: [{ id: 'k1', from: 'pA', to: 'pB', type: 'leads', fromLocal: 'a1' }] }, 'pB', 'b1'));
  assert.equal(dup.conceptLinks.length, 1);
});

test('reference graph: removing a study or a row leaves nothing pointing at it, and returns what Undo needs', () => {
  const docs = [{ id: 'd1' }, { id: 'd2', companionOf: 'd1' }, { id: 'd3' }];
  const clusters = [{ id: 'r1', baseDocId: 'd1', cellStatus: { d1: { status: 'absent' }, d3: { status: 'absent' } } }, { id: 'r2', baseDocId: 'd2' }];
  const annotations = [
    { id: 's1', docId: 'd2', type: 'second_order', clusterIds: ['r1', 'r2'], clusterRelations: { r1: 'reciprocal', r2: 'refutational' }, clusterComments: { r1: 'note' }, aspectUsedInLoa: {} },
    { id: 's2', docId: 'd3', type: 'second_order', clusterIds: ['r2'] },
    { id: 'q1', docId: 'd2', type: 'first_order', parentIds: ['s1'] }
  ];
  const loa = { id: 'loa_main', links: [{ id: 'l1', from: 'r1', to: 'r2', type: 'supports' }] };
  // A study
  const d = L.purgeDocRefs({ docs, clusters }, 'd1');
  assert.deepEqual(plain(d.cellStatus), [{ id: 'r1', v: { status: 'absent' } }]);
  assert.deepEqual(plain(d.companions), ['d2']);
  assert.deepEqual(plain(d.ops).map(o => [o.store, o.put.id]), [['clusters', 'r1'], ['docs', 'd2']]);
  assert.deepEqual(Object.keys(plain(d.ops[0].put.cellStatus)), ['d3'], "another study's empty-cell record stays");
  assert.equal(d.ops[0].put.baseDocId, 'd1', "a row's base is kept (history of study #1)");
  assert.ok('d1' in clusters[0].cellStatus && docs[1].companionOf === 'd1', 'the records given are not changed');
  // A row
  const r = L.purgeClusterRefs({ annotations, loa }, 'r1');
  assert.deepEqual(plain(r.assignedSecIds), ['s1']);
  assert.deepEqual(plain(r.perRow), { s1: { clusterRelations: 'reciprocal', clusterComments: 'note' } });
  assert.deepEqual(plain(r.removedLinks).map(l => l.id), ['l1']);
  const s1 = r.ops.find(o => o.store === 'annotations').put;
  assert.deepEqual(plain(s1.clusterIds), ['r2']);
  assert.deepEqual(plain(s1.clusterRelations), { r2: 'refutational' }, 'its place in another row is untouched');
  assert.deepEqual(plain(r.loa.links), []);
  assert.deepEqual(plain(annotations[0].clusterIds), ['r1', 'r2'], 'the records given are not changed');
  assert.equal(annotations[0].clusterComments.r1, 'note');
  // What is left after applying the ops passes the consistency rules
  const after = annotations.map(a => (r.ops.find(o => o.put && o.put.id === a.id) || { put: a }).put);
  assert.deepEqual(plain(L.checkInvariants({ docs, annotations: after, clusters: clusters.filter(c => c.id !== 'r1'), loa: r.loa })), []);
  // A stale per-row field (no membership) is cleaned as well
  const stale = L.purgeClusterRefs({ annotations: [{ id: 's9', docId: 'd1', type: 'second_order', clusterIds: [], clusterComments: { r1: 'left over' } }] }, 'r1');
  assert.deepEqual(plain(stale.assignedSecIds), []);
  assert.deepEqual(plain(stale.ops[0].put.clusterComments), {});
});

test('reference graph: map relations follow a merged row; duplicates and self-relations go', () => {
  const links = [
    { id: 'a', from: 'src', to: 'c', type: 'reciprocal' },
    { id: 'b', from: 'c', to: 'tgt', type: 'reciprocal' }, // without direction: the same relation as a once moved
    { id: 'x', from: 'src', to: 'tgt', type: 'supports' }, // the two rows to each other
    { id: 'd', from: 'src', to: 'c', type: 'supports' }
  ];
  const out = plain(L.moveRowLinks(links, 'src', 'tgt'));
  assert.deepEqual(out.map(l => [l.id, l.from, l.to]), [['a', 'tgt', 'c'], ['d', 'tgt', 'c']]);
  assert.equal(links[0].from, 'src', 'the relations given are not changed');
  assert.deepEqual(plain(L.liveRowLinks(links, new Set(['src', 'c']))).map(l => l.id), ['a', 'd']);
});

test('placing constructs: the rows they change, as copies (each row once); the project is not touched', () => {
  const clusters = [{ id: 'r1', baseDocId: '', cellStatus: { d2: { status: 'absent' } } }, { id: 'r2', baseDocId: 'd1', cellStatus: {} }];
  const annos = [{ id: 'a', docId: 'd2', type: 'second_order', clusterIds: ['r1', 'r2'] }, { id: 'b', docId: 'd3', type: 'second_order', clusterIds: ['r1'] }];
  const ops = plain(L.placementOpsFor({ clusters }, annos));
  assert.deepEqual(ops.map(o => o.put.id), ['r1'], 'only the row that changes, once');
  assert.deepEqual([ops[0].put.baseDocId, ops[0].put.cellStatus], ['d2', {}], 'the first study placed establishes it; its empty-cell record goes');
  assert.equal(clusters[0].baseDocId, '', 'the rows given are not changed');
});

test('a construct and a row: taking out returns what it had there; putting in brings nothing old back', () => {
  const a = { id: 's', clusterIds: ['r1'], clusterRelations: { r1: 'other_aspect' }, aspectUsedInLoa: { r1: true } };
  const had = plain(L.takeOutOfRow(a, 'r1'));
  assert.deepEqual(had, { clusterRelations: 'other_aspect', aspectUsedInLoa: true });
  assert.deepEqual(plain(a), { id: 's', clusterIds: [], clusterRelations: {}, aspectUsedInLoa: {} });
  L.putIntoRow(a, 'r1', { clusterComments: 'n' });
  assert.deepEqual(plain(L.rowFieldsOf(a, 'r1')), { clusterComments: 'n' });
});

test('every write of several records goes through commitOps (state and database together)', () => {
  // dbBatch writes only the database: called anywhere else, the records in memory would be changed separately (before or
  // after, by hand). The demo seeds the database before the project is read into memory, so it may call it.
  const dir = path.join(ROOT, 'app/js');
  const offenders = fs.readdirSync(dir).filter(f => f.endsWith('.js') && !['core.js', 'demo.js'].includes(f))
    .filter(f => /\bdbBatch\s*\(/.test(fs.readFileSync(path.join(dir, f), 'utf8')));
  assert.deepEqual(offenders, [], 'call commitOps(ops) instead of dbBatch(ops)');
});

test('consistency rules: a consistent project passes, each kind of stale link is named', () => {
  const docs = [{ id: 'd1', conceptLinks: [{ id: 'k', from: 's1', to: 's2' }] }, { id: 'd2', companionOf: 'd1' }];
  const clusters = [{ id: 'r1', cellStatus: { d2: { status: 'absent' } } }];
  const annotations = [
    { id: 's1', docId: 'd1', type: 'second_order', clusterIds: ['r1'], clusterRelations: { r1: 'reciprocal' } },
    { id: 's2', docId: 'd1', type: 'second_order', clusterIds: [] },
    { id: 'q1', docId: 'd1', type: 'first_order', parentIds: ['s1'] }
  ];
  const loa = { links: [] };
  assert.deepEqual(plain(L.checkInvariants({ docs, annotations, clusters, loa })), []);
  const rules = x => plain(L.checkInvariants(x)).map(v => v.rule).sort();
  assert.deepEqual(rules({ docs, clusters, loa, annotations: [...annotations, { id: 's3', docId: 'd2', type: 'second_order', clusterIds: ['r1', 'gone'], clusterComments: { r9: 'x' } }] }),
    ['cell-status-with-card', 'row-exists', 'row-fields-in-rows']);
  assert.deepEqual(rules({ docs, clusters: [{ id: 'r1', cellStatus: { gone: { status: 'absent' } } }], loa, annotations: [...annotations.slice(1), { ...annotations[0], aspectUsedInLoa: { r1: true } }] }),
    ['aspect-mark', 'cell-status-study'], "a ◇ mark without the ◇ judgement; an empty-cell record of a study that is not here");
  assert.deepEqual(rules({ docs, clusters, loa, annotations: [...annotations, { id: 'q2', docId: 'd2', type: 'first_order', parentIds: ['s1', 'gone'], clusterIds: ['r1'] }] }),
    ['quote-parent', 'quote-parent', 'quote-shape']);
  assert.deepEqual(rules({ docs: [...docs, { id: 'd3', companionOf: 'd3', conceptLinks: [{ from: 's1', to: 's2' }] }], clusters, annotations, loa: { links: [{ id: 'l', from: 'r1', to: 'gone' }] } }),
    ['companion', 'concept-link', 'map-link']);
  // A construct absorbed as a passage keeps its within-study relationships under its id: not a violation
  const absorbed = annotations.map(a => a.id === 's2' ? { ...a, passages: [{ id: 'p', absorbed: { snapshot: { id: 's9' } } }] } : a);
  assert.deepEqual(plain(L.checkInvariants({ docs: [{ id: 'd1', conceptLinks: [{ from: 's1', to: 's9' }] }], clusters: [], loa, annotations: absorbed.map(a => ({ ...a, clusterIds: [], clusterRelations: {} })) })), []);
});

test('Appendix A goes by the kind of an entry, so rewording an action changes nothing; old entries are read by their text', () => {
  const K = L.isKeyDecisionLog;
  // Reworded actions, same kinds
  const ser = L.appendixSeries({ kind: 'step_a', action: 'Revised the translation summary', clusterIds: ['r1'] });
  assert.equal(ser.label, 'Step A translation summary revised');
  assert.equal(L.appendixSeries({ kind: 'step_a', action: 'x', clusterIds: ['r1'] }).key, ser.key, 'one series per row');
  assert.ok(!K({ kind: 'quote_link', action: 'Joined a quote and a construct', category: 'x' }), 'routine by kind');
  assert.ok(!K({ kind: 'writeup', action: 'Rewrote the reading process', category: 'reading_extraction' }));
  assert.ok(K({ kind: 'construct_delete', action: 'Removed a concept', clusterIds: ['r1'] }) && !K({ kind: 'construct_delete', action: 'Removed a concept', clusterIds: [] }));
  assert.ok(!K({ kind: 'judgement', action: 'Read as reciprocal', category: 'third_order', fromVal: '○ Not yet judged' }));
  assert.ok(K({ kind: 'auto_place', action: 'Seeded rows', category: 'matrix_mapping' }), 'auto-placement is the one key matrix entry');
  assert.ok(K({ kind: 'memo', action: 'A note without brackets' }));
  // An action text that an old pattern matches, but with a kind that says otherwise: the kind wins
  assert.ok(K({ kind: 'auto_place', action: 'Linked 1st Order Quote to …', category: 'matrix_mapping' }));
  // Entries without a kind (older trails): by their text, as before
  assert.equal(L.appendixSeries({ action: 'Updated Step A Translation Summary for "R"', clusterIds: ['r1'] }).label, 'Step A translation summary revised');
  assert.ok(!K({ action: 'Linked 1st Order Quote to …', category: 'linking' }));
  assert.ok(Object.values(L.LOG_KINDS).every(k => Object.keys(k).length > 0), 'every kind says how Appendix A treats it');
});

test('Appendix A: key decisions, routine bookkeeping, edit series', () => {
  const K = L.isKeyDecisionLog;
  assert.ok(K({ action: 'Linked 1st Order Quote to …', rationale: 'because' }), 'a reason makes any entry a key decision');
  assert.ok(!K({ action: 'Linked 1st Order Quote to …', category: 'linking' }));
  assert.ok(K({ action: '[Memo] Thinking about night work' }) && L.isMemoLog({ action: '[Memo] x' }) && !L.isMemoLog({ action: '[Reviewer-wrapped] x' }));
  assert.ok(!K({ action: 'Judged construct as Reciprocal', category: 'x', fromVal: 'Not yet judged' }), 'a first judgement is shown in Tables 2 / 2b');
  assert.ok(K({ action: 'Judged construct as Refutational', category: 'x', fromVal: 'Reciprocal' }), 'a changed judgement is a decision');
  assert.ok(K({ action: 'Deleted a 2nd Order construct "x"', clusterIds: ['r1'] }) && !K({ action: 'Deleted a 2nd Order construct "x"', clusterIds: [] }));
  assert.ok(!K({ action: 'Updated Reading & extraction process / Units of synthesis' }), 'write-up wording is the Methods text itself');
  assert.ok(!K({ action: 'Undid: Added a further passage', category: 'reading_extraction' }));
  const a = L.appendixSeries({ action: L.LOG_ACTION.rowTitle, clusterIds: ['r1'] });
  const b = L.appendixSeries({ action: L.LOG_ACTION.rowTitle, clusterIds: ['r2'] });
  assert.equal(a.label, 'Row title refined');
  assert.notEqual(a.key, b.key, 'edits of different rows are separate series');
  assert.equal(L.appendixSeries({ action: 'Created a row' }), null);
});

test('map: direction, parallel relations, flow columns with cycles and undirected partners', () => {
  assert.ok(L.isDirectedLink('leads') && L.isDirectedLink('encompasses') && !L.isDirectedLink('mutual'));
  const off = L.linkPairOffsets([{ id: '1', from: 'a', to: 'b' }, { id: '2', from: 'a', to: 'b' }, { id: '3', from: 'b', to: 'c' }]);
  assert.equal(off['3'], 0, 'a single relation stays on the straight line');
  assert.equal(off['1'], -off['2'], 'two relations of one pair part to either side');
  const rev = L.linkPairOffsets([{ id: '1', from: 'a', to: 'b' }, { id: '2', from: 'b', to: 'a' }]);
  // Each offset is measured to one side of its own relation's direction: A→B and B→A part unless their offsets mirror
  assert.ok(rev['1'] !== 0 && rev['2'] !== 0 && rev['1'] !== -rev['2'], `A→B and B→A also part (${rev['1']}, ${rev['2']})`);
  const { rank } = L.flowColumnRanks(['a', 'b', 'c', 'd', 'e'], [
    { id: '1', from: 'a', to: 'b', type: 'leads' }, { id: '2', from: 'b', to: 'c', type: 'encompasses' },
    { id: '3', from: 'c', to: 'a', type: 'leads' },   // a cycle: broken for the ranking only
    { id: '4', from: 'a', to: 'c', type: 'metaphor' }, // the longest chain sets the column
    { id: '5', from: 'd', to: 'b', type: 'mutual' }    // joined only by ⇄: sits in its partner's column
  ]);
  assert.deepEqual(plain(rank), { a: 0, b: 1, c: 2, d: 1, e: 0 });
});

test('PDF text and citations: CJK joins, author surnames, years', () => {
  assert.deepEqual(plain(L.extractSurnameFromAuthorString('Smith, John, PhD')), { surname: 'Smith', hasEtAl: false }, 'a title after the name is not another author');
  assert.deepEqual(plain(L.extractSurnameFromAuthorString('John Smith, PhD')), { surname: 'Smith', hasEtAl: false });
  assert.equal(L.extractSurnameFromAuthorString('Smith, J, Lee, K').hasEtAl, true, 'two authors in "Surname, Initial" form');
  assert.equal(L.joinTextItems(['夜勤は', '孤独だ', 'Night', 'work']), '夜勤は孤独だ Night work');
  assert.equal(L.joinSeparator('word', 'next'), ' ');
  const S = s => plain(L.extractSurnameFromAuthorString(s));
  assert.deepEqual(S('Hernandez, Maria; Lee, J'), { surname: 'Hernandez', hasEtAl: true });
  assert.deepEqual(S('Hamdan A'), { surname: 'Hamdan', hasEtAl: false });
  assert.deepEqual(S('Anna Smith PhD'), { surname: 'Smith', hasEtAl: false });
  assert.deepEqual(S('De la Cruz M'), { surname: 'De la Cruz', hasEtAl: false }, 'Vancouver: every word before the initials');
  assert.deepEqual(S('Van der Berg JK'), { surname: 'Van der Berg', hasEtAl: false });
  assert.deepEqual(S('Juan de la Cruz'), { surname: 'de la Cruz', hasEtAl: false }, 'lower-case particles belong to the surname');
  assert.deepEqual(S('Ludwig van Beethoven'), { surname: 'van Beethoven', hasEtAl: false });
  assert.deepEqual(S('Smith'), { surname: 'Smith', hasEtAl: false });
  assert.deepEqual(S('Smith, John'), { surname: 'Smith', hasEtAl: false }, 'one author written surname first');
  assert.deepEqual(S('Smith, J, Lee, K'), { surname: 'Smith', hasEtAl: true });
  assert.deepEqual(S('山田 太郎、佐藤 花子'), { surname: '山田', hasEtAl: true });
  assert.deepEqual(S(''), { surname: '', hasEtAl: true });
  const year = s => (String(s).match(L.YEAR_RE) || [])[1] || '';
  assert.equal(L.yearFromPdfDate('D:19680301120000'), '1968', 'PDF Info dates (more digits after the year); classic studies of the 1960s');
  assert.equal(L.yearFromPdfDate('2021-03-01T10:00:00Z'), '2021');
  assert.equal(L.yearFromPdfDate('D:18990101'), '');
  assert.equal(year('Smith_2021_nursing.pdf'), '2021');
  assert.equal(year('ID 12019 and 1939'), '', 'no year inside a longer number, none before 1940');
});

test('order of rows and studies: sorted as at startup, numbered by their place (only the rows whose number changes, as copies)', () => {
  const rows = [{ id: 'c', order: 2 }, { id: 'a', order: 0 }, { id: 'n', createdAt: 5 }, { id: 'b', order: 1 }];
  assert.deepEqual(L.sortRows(rows.slice()).map(r => r.id), ['a', 'b', 'c', 'n'], 'by order, else by when it was made');
  assert.deepEqual(L.sortStudies([{ id: 'x' }, { id: 'y', order: 1 }, { id: 'z', order: 0 }]).map(d => d.id), ['z', 'y', 'x'], 'a study without a number goes last');
  const list = [{ id: 'a', order: 0 }, { id: 'c', order: 2 }, { id: 'b', order: 1 }];
  const ops = plain(L.rowOrderOps(list));
  assert.deepEqual(ops, [{ store: 'clusters', put: { id: 'c', order: 1 } }, { store: 'clusters', put: { id: 'b', order: 2 } }]);
  assert.equal(list[1].order, 2, 'the rows given are not changed');
});

test('kinds registered for entries that were read by their category: each keeps the Appendix A meaning it had', () => {
  // [kind, category, action as written] -> the same answer with the kind as without it (rows named, no reason)
  const cases = [
    ['row_create', 'third_order', 'Created New 3rd Order Row'], ['row_delete', 'third_order', 'Deleted 3rd Order Row'],
    ['row_restore', 'third_order', 'Restored 3rd Order Row (Undo)'], ['row_base', 'third_order', 'Changed the study that established "R"'],
    ['row_reread', 'third_order', 'Re-read row after study #1 changed: "R"'], ['row_merge', 'third_order', 'Merged row "A" into "B"'],
    ['row_split', 'third_order', 'Split 1 construct(s) off "A" into a new row "B"'], ['row_undo', 'third_order', 'Undid: Merge "A" into "B"'],
    ['seed_choice', 'translation_process', 'Rows start from study #1: its 2nd Order constructs become provisional 3rd Order rows'],
    ['seed_confirm', 'third_order', 'Confirmed auto-placed row as a working 3rd Order construct: "R"'],
    ['aspect_use', 'line_of_argument', 'Line of argument draws on a different aspect: S (in "R")'],
    ['map_relation', 'line_of_argument', 'Added relation: "A" ➔ "B"'], ['map_relation', 'line_of_argument', 'Removed relation: "A" ➔ "B"'],
    ['team_model', 'team_model', 'Recorded independent model of @B'], ['team_merge_note', 'team_model', 'Updated How the team models were merged'],
    ['peer_relations', 'team_model', 'Imported 2 concept relation(s) from @B\'s model'], ['order_strategy', 'study_order', 'Set translation-order strategy: X'],
    ['study_order', 'study_order', 'Reordered Study Sequence for Translation'], ['study_remove', 'study_order', 'Removed Study from the Synthesis: S'],
    ['study_restore', 'study_order', 'Restored Study (Undo): S'], ['baseline_rows', 'study_order', 'Study #1 changed: 2 3rd Order row(s) established by an earlier #1 need re-reading'],
    ['order_difference', 'concordance', 'Noted a different translation order from @B'], ['peer_set_aside', 'concordance', 'Set Aside Peer-Only Construct from @B'],
    ['peer_row_import', 'concordance', 'Imported 3rd Order Row from @B'], ['peer_placement', 'concordance', 'Placed 2 construct(s) imported from @B in "R"'],
    ['project_setup', 'aim_question', 'Configured Project [P] & Phase 1 Research Aim'], ['restore', 'project_data', 'Merged a JSON backup into the project'],
    ['reviewer_bulk', 'audit_edit', 'Attributed all items of @A to @B'],
    ['empty_cell', 'relating_studies', 'S in "R": Checked: not addressed in this study'], ['undo_placement', 'matrix_mapping', 'Undid: Unassign "x" from "R"']
  ];
  cases.forEach(([kind, category, action]) => {
    assert.ok(L.LOG_KINDS[kind], `${kind} is registered`);
    const entry = { category, action, clusterIds: ['r1'], fromVal: '' };
    assert.equal(L.isKeyDecisionLog({ ...entry, kind }), L.isKeyDecisionLog(entry), `${kind}: ${action}`);
  });
  assert.equal(L.isKeyDecisionLog({ kind: 'passage_remove', category: 'reading_extraction', action: 'Removed a further passage' }), false, 'removing a passage is routine, like adding one');
});

test('a project that breaks its rules while in use: the repair removes only what points at nothing, as a restore would', () => {
  const ok = { docs: [{ id: 'd1' }], annotations: [{ id: 's1', docId: 'd1', type: 'second_order', clusterIds: ['r1'], clusterRelations: {} }], clusters: [{ id: 'r1', cellStatus: {} }], loa: { links: [] } };
  assert.equal(L.planIntegrityRepair(ok), null, 'a consistent project needs nothing');
  const broken = {
    docs: [{ id: 'd1' }],
    annotations: [
      { id: 's1', docId: 'd1', type: 'second_order', clusterIds: ['r1', 'gone'], clusterRelations: { gone: 'reciprocal' }, clusterComments: {} },
      { id: 'q1', docId: 'd1', type: 'first_order', parentIds: ['s1', 'nowhere'] }
    ],
    clusters: [{ id: 'r1', cellStatus: {} }],
    loa: { id: 'loa_main', links: [{ id: 'l1', from: 'r1', to: 'gone', type: 'leads' }], aim: 'kept' }
  };
  const before = JSON.stringify(broken);
  const plan = L.planIntegrityRepair(broken);
  assert.ok(plan.problems.length >= 3, JSON.stringify(plan.problems));
  assert.deepEqual(plain(plan.remaining), [], 'every link here can be repaired');
  assert.equal(JSON.stringify(broken), before, 'the project given is not changed');
  assert.deepEqual(plain(plan.ops.map(o => o.store)).sort(), ['annotations', 'annotations', 'meta']);
  L.applyOps(broken, plan.ops);
  assert.deepEqual(plain(L.checkInvariants(broken)), []);
  assert.deepEqual(plain(broken.annotations[0].clusterIds), ['r1'], 'the placement in the row that is here stays');
  assert.equal(broken.loa.aim, 'kept');
  const dup = { docs: [{ id: 'd1' }, { id: 'd1' }], annotations: [], clusters: [], loa: {} };
  assert.ok(L.planIntegrityRepair(dup).remaining.some(v => v.rule === 'unique-id'), 'an id used twice cannot be repaired here, and says so');
});

test('what a write changed: the rows a construct leaves and enters, the studies, and whether the layout changes', () => {
  const project = { docs: [{ id: 'd1', order: 0 }, { id: 'd2', order: 1 }], clusters: [{ id: 'r1', order: 0 }, { id: 'r2', order: 1 }],
    annotations: [{ id: 's1', docId: 'd1', type: 'second_order', clusterIds: ['r1'] }] };
  const moved = L.affectedByOps(project, [{ store: 'annotations', put: { id: 's1', docId: 'd1', type: 'second_order', clusterIds: ['r2'] } }]);
  assert.deepEqual([...moved.rows].sort(), ['r1', 'r2'], 'the row it left and the row it entered');
  assert.deepEqual([...moved.docs], ['d1']);
  assert.equal(moved.structure, false);
  assert.equal(L.affectedByOps(project, [{ store: 'clusters', put: { id: 'r1', order: 0, synthesisNote: 'x' } }]).structure, false, 'a row text: that row only');
  assert.equal(L.affectedByOps(project, [{ store: 'clusters', put: { id: 'r1', order: 1 } }]).structure, true, 'a row moved');
  assert.equal(L.affectedByOps(project, [{ store: 'clusters', put: { id: 'r3', order: 2 } }]).structure, true, 'a row added');
  assert.equal(L.affectedByOps(project, [{ store: 'docs', del: 'd2' }]).structure, true, 'a study removed');
  const gone = L.affectedByOps(project, [{ store: 'annotations', del: 's1' }, { store: 'logs', put: { id: 'l' } }, { store: 'meta', put: { id: 'loa_main' } }]);
  assert.deepEqual([...gone.rows], ['r1']);
  assert.ok(gone.logs && gone.loa);
});

test('two reviewers\' extracts of the identical PDF are paired by the place they highlighted, before their wording', () => {
  const line = (top, left = 0.1, width = 0.8) => ({ left, top, width, height: 0.015 });
  const passage = { 2: [line(0.40), line(0.42), line(0.44)] };
  assert.equal(L.highlightOverlap(passage, passage), 1);
  assert.ok(L.highlightOverlap(passage, { 2: [line(0.40), line(0.42)] }) >= 0.6, 'a slightly shorter selection of the same passage');
  assert.equal(L.highlightOverlap(passage, { 3: [line(0.40)] }), 0, 'another page');
  assert.ok(L.highlightOverlap(passage, { 2: [line(0.42, 0.3, 0.05)] }) < 0.3, 'a two-word fragment inside it is not enough to pair (0.3)');
  // One reviewer corrected the extracted text (line breaks, a hyphen): the wording differs, the place is the same
  const local = [{ id: 'l1', docId: 'd', type: 'first_order', page: '2', text: 'We were alone on the ward at night and nobody came', rectsMap: passage },
                 { id: 'l2', docId: 'd', type: 'first_order', page: '2', text: 'Completely different words about staffing levels', rectsMap: { 2: [line(0.70)] } }];
  const peer = [{ id: 'p1', docId: 'pd', type: 'first_order', page: '2', text: 'We were al- one on the ward', rectsMap: { 2: [line(0.40), line(0.42), line(0.44)] } }];
  const byPlace = L.matchPeerAnnotations(local, peer, { pd: 'd' }, new Set(['d']));
  assert.deepEqual(plain(byPlace.map(m => [m.pi, m.li, m.basis])), [[0, 0, 'position']]);
  // A different copy of the paper (another fingerprint): positions say nothing, wording decides
  const byText = L.matchPeerAnnotations(local, [{ ...peer[0], text: 'We were alone on the ward at night and nobody came!' }], { pd: 'd' }, new Set());
  assert.deepEqual(plain(byText.map(m => [m.li, m.basis])), [[0, 'text']]);
  assert.deepEqual(plain(L.matchPeerAnnotations(local, [{ ...peer[0], docId: 'other' }], { pd: 'd' }, new Set(['d']))), [], 'only within the same study');
  // The features worked out once give the same similarity as the text
  assert.equal(L.similarityOfFeatures(L.textFeatures('Night work is lonely'), L.textFeatures('night work is lonely!')), 1);
});

test('map columns do not depend on the order the relations were added: the same model, the same columns', () => {
  const ids = ['a', 'b', 'c', 'd', 'e'];
  const links = [
    { id: '1', from: 'a', to: 'b', type: 'leads' }, { id: '2', from: 'b', to: 'c', type: 'leads' }, { id: '3', from: 'c', to: 'a', type: 'leads' },
    { id: '4', from: 'c', to: 'd', type: 'encompasses' }, { id: '5', from: 'e', to: 'b', type: 'mutual' }, { id: '6', from: 'e', to: 'd', type: 'contradicts' }
  ];
  const ref = JSON.stringify(plain(L.flowColumnRanks(ids, links).rank));
  // every rotation and the reverse of the list of relations
  const orders = [...links.map((_, i) => [...links.slice(i), ...links.slice(0, i)]), [...links].reverse()];
  orders.forEach((o, i) => assert.equal(JSON.stringify(plain(L.flowColumnRanks(ids, o).rank)), ref, `order ${i}`));
  assert.deepEqual(plain(L.flowColumnRanks(ids, links).rank).a, 0, 'in the cycle a → b → c → a, the relation back up to the first row is left out');
});

test('a relation type is one of the known names wherever it is drawn; text for XML loses control bytes', () => {
  assert.equal(L.linkTypeKey('mutual'), 'mutual');
  ['x" onload="alert(1)', 'toString', '__proto__', undefined, 5].forEach(t => assert.equal(L.linkTypeKey(t), 'leads', String(t)));
  assert.equal(L.linkTypeOf('toString').label, 'leads to');
  assert.equal(L.xmlSafeText('a\u0000b\u000Bc\u000Cd\te\nf\uFFFE'), 'abcd\te\nf');
});

test('integrity repair and tidying: a construct of a study that is not here is deleted, not only reported', () => {
  const project = { docs: [{ id: 'd1' }], annotations: [{ id: 'a1', docId: 'd1', type: 'second_order', clusterIds: [] }, { id: 'a2', docId: 'gone', type: 'first_order', parentIds: [] }], clusters: [], loa: {} };
  const plan = L.planIntegrityRepair(project);
  assert.ok(plan.ops.some(o => o.store === 'annotations' && o.del === 'a2'), JSON.stringify(plan.ops));
  assert.equal(plan.remaining.length, 0);
  // A study deleted by the ops takes the constructs the project holds of it along
  const t = L.tidyRefsOps({ docs: [{ id: 'd1' }, { id: 'd2' }], annotations: [{ id: 'q', docId: 'd2', type: 'first_order', parentIds: [] }], clusters: [], loa: {} }, [{ store: 'docs', del: 'd2' }]);
  assert.ok(t.ops.some(o => o.store === 'annotations' && o.del === 'q'));
});

test('a row of the other reviewer keeps no empty-cell record for a study not here, and their ◇ mark only with ◇', () => {
  const project = { docs: [{ id: 'd1' }], annotations: [
    { id: 's1', docId: 'd1', type: 'second_order', clusterIds: [], _peerRows: { pr: { clusterRelations: 'reciprocal', aspectUsedInLoa: true } } }
  ], clusters: [], loa: {} };
  const r = L.opImportPeerRow(project, { row: { id: 'r1', thirdOrderTitle: 'R', cellStatus: { d1: 'absent', peerOnly: 'absent' } }, peerRowId: 'pr', peerReviewer: 'P' });
  const row = r.ops.find(o => o.store === 'clusters' && o.put.id === 'r1').put;
  assert.deepEqual(plain(Object.keys(row.cellStatus)), ['d1']);
  const sec = r.ops.find(o => o.store === 'annotations').put;
  assert.ok(!(sec.aspectUsedInLoa || {}).r1, 'a mark without ◇ does not come along');
  const after = plain(project);
  L.applyOps(after, plain(r.ops));
  assert.ok(after.clusters.some(c => c.id === 'r1') && after.annotations[0].clusterIds.includes('r1'));
  assert.deepEqual(plain(L.checkInvariants(after)), []);
});

test('placing a construct in a row gives it a new list of rows (the record in memory keeps its own until written)', () => {
  const ids = ['r1'];
  const a = { id: 's', clusterIds: ids };
  L.putIntoRow({ ...a }, 'r2');
  assert.deepEqual(ids, ['r1']);
});

test('a quote written redraws the rows of the constructs it is linked to', () => {
  const project = { docs: [{ id: 'd1' }], annotations: [{ id: 's', docId: 'd1', type: 'second_order', clusterIds: ['r1'] }, { id: 'q', docId: 'd1', type: 'first_order', parentIds: ['s'] }], clusters: [{ id: 'r1' }] };
  const c = L.affectedByOps(project, [{ store: 'annotations', put: { id: 'q', docId: 'd1', type: 'first_order', parentIds: ['s'], text: 'changed' } }]);
  assert.ok(c.rows.has('r1'));
});

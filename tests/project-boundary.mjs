import assert from 'node:assert/strict';
import { deserialize } from 'node:v8';
import { createLocalProjectStore } from '../server/local-project-store.mjs';
import { createProjectBoundary } from '../server/project-boundary.mjs';

let now = 1000;
let failCommit = false;
const session = principal => ({ principal, expiresAt: 10_000 });
const sessions = new Map([
  ['primary', session('owner-a')],
  ['separate', session('owner-b')],
  ['dual', session('owner-a')],
  ['reader', session('viewer-a')],
  ['writer', session('editor-a')],
  ['stranger', session('no-membership')],
  ['expired', { ...session('owner-a'), expiresAt: 999 }],
  ['at-expiry', { ...session('owner-a'), expiresAt: 1000 }],
  ['revoked', { ...session('owner-a'), revoked: true }]
]);
const store = createLocalProjectStore({ sessions }, {
  beforeCommit() {
    if (failCommit) throw new Error('fabricated internal detail');
  }
});
const service = createProjectBoundary(store, { clock: () => now });
const errors = {
  unauthorized: 'Session unavailable',
  not_found: 'Resource unavailable',
  invalid: 'Invalid project data',
  conflict: 'Project head has changed',
  unavailable: 'Operation unavailable',
  last_owner: 'A project requires an owner'
};
const denied = (promise, code = 'not_found', context) =>
  assert.rejects(promise, { code, message: errors[code] }, context);
const bytes = (...values) => new Uint8Array(values);
const ref = (projectId, kind, id = 'same') => ({ projectId, kind, id });
const content = (projectId, kind, fields) => ({ ...ref(projectId, kind), ...fields });
const snap = (projectId, refs, displayRevision = 1) => ({ projectId, refs, displayRevision });

sessions.get('primary').principal = 'owner-b';
sessions.set('late', session('owner-a'));
for (const bad of [undefined, '', 'unknown', 'expired', 'at-expiry', 'revoked', 'late',
  { sessionId: 'primary', principal: 'owner-a', role: 'owner' }]) {
  await denied(service.listProjects(bad), 'unauthorized');
  await denied(service.revokeSession(bad), 'unauthorized');
  await denied(service.createProject(bad), 'unauthorized');
}

const { id: a } = await service.createProject('primary');
const { id: b } = await service.createProject('separate');
const { id: empty } = await service.createProject('separate');
await service.setMember('separate', b, 'owner-a', 'viewer');
await service.setMember('primary', a, 'viewer-a', 'viewer');
await service.setMember('primary', a, 'editor-a', 'editor');
await denied(service.setMember('primary', a, 'owner-a', null), 'last_owner');
await denied(service.setMember('primary', a, 'owner-a', 'editor'), 'last_owner');
assert.deepEqual(await service.listMembers('primary', a), [
  { principal: 'owner-a', role: 'owner' },
  { principal: 'viewer-a', role: 'viewer' },
  { principal: 'editor-a', role: 'editor' }
]);

const original = bytes(42, 43);
const asset = {
  id: 'same', projectId: a, name: 'Fabricated appliance',
  linkedRefs: ['base:segment', 'item:fixture', 'comment:annotation', 'photo:same', 'original:reference'],
  sources: [
    { id: 'note', label: 'Fabricated note', kind: 'vault-note', uri: 'obsidian://open?file=fabricated' },
    { id: 'manual', label: 'Fabricated manual', kind: 'manual', uri: 'https://example.invalid/manual' }
  ]
};
const aContent = [
  content(a, 'plan', { bytes: bytes(1), items: ['base:segment', 'item:fixture', 'comment:annotation'] }),
  content(a, 'photo', { bytes: bytes(2) }),
  content(a, 'originalPdf', { bytes: original }),
  content(a, 'preview', { bytes: bytes(4), refs: [ref(a, 'originalPdf')] }),
  content(a, 'blob', { bytes: bytes(5) }),
  content(a, 'attachment', { refs: [ref(a, 'blob')] }),
  content(a, 'asset', { asset, refs: [ref(a, 'attachment')] })
];
const aRefs = aContent.map(({ kind, id }) => ref(a, kind, id));
const initial = await service.save('primary', a, {
  expectedHead: null, snapshot: snap(a, aRefs), resources: aContent,
  actor: 'owner-b', time: -1, principal: 'owner-b', role: 'viewer', projectId: b
});
assert.equal(initial.actor, 'owner-a');
assert.equal(initial.time, 1000);
assert.equal(initial.projectId, a);
assert.notEqual(initial.id, initial.snapshot.displayRevision);
original.fill(0);
asset.name = 'mutated';
initial.snapshot.refs.length = 0;
const bSaved = await service.save('separate', b, {
  expectedHead: null,
  resources: [content(b, 'photo', { bytes: bytes(9) }), content(b, 'originalPdf', { bytes: bytes(10) })],
  snapshot: snap(b, [ref(b, 'photo'), ref(b, 'originalPdf')])
});

const records = await Promise.all(aRefs.map(({ kind, id }) => service.getContent('reader', a, kind, id)));
assert.deepEqual(records.find(resource => resource.kind === 'originalPdf').bytes, bytes(42, 43));
assert.equal(records.find(resource => resource.kind === 'asset').asset.name, 'Fabricated appliance');
assert.equal(records.find(resource => resource.kind === 'asset').asset.sources.length, 2);
assert.equal((await service.getProject('reader', a)).revision.snapshot.refs.length, aRefs.length);
assert.deepEqual(await service.listProjects('reader'), [{ id: a, head: initial.id }]);
assert.deepEqual(await service.listProjects('stranger'), []);
assert.equal((await service.listProjects('dual')).length, 2);
await denied(service.getProject('separate', a));
await denied(service.getProject('reader', b));
await denied(service.listHistory('separate', a));
await denied(service.listMembers('reader', a));
await denied(service.listMembers('writer', a));
await denied(service.setMember('writer', a, 'editor-a', 'owner'));
await denied(service.save('reader', a, { expectedHead: initial.id, role: 'owner' }));
await denied(service.save('dual', b, { expectedHead: bSaved.id, role: 'owner' }));

for (const resource of records) {
  for (const token of ['primary', 'writer', 'reader']) {
    assert.equal((await service.getResource(token, resource.handle)).handle, resource.handle);
    assert.equal((await service.getResource(token, resource.handle, { projectId: a })).projectId, a);
  }
  await denied(service.getResource('separate', resource.handle, { role: 'owner', principal: 'owner-a' }));
  await denied(service.getResource('separate', 'missing-handle'));
  await denied(service.getResource('stranger', resource.handle));
  await denied(service.getResource('reader', resource.handle, { projectId: b }));
  await denied(service.getResource('dual', resource.handle, { projectId: b }));
  await denied(service.getResource('expired', resource.handle), 'unauthorized');
  await denied(service.getContent('separate', a, resource.kind, resource.id));
}
const bPhoto = await service.getContent('dual', b, 'photo', 'same');
assert.deepEqual(bPhoto.bytes, bytes(9));
assert.notEqual(bPhoto.handle, records.find(resource => resource.kind === 'photo').handle);
await denied(service.getResource('dual', bPhoto.handle, { projectId: a }));
await denied(service.getResource('reader', bPhoto.handle, { projectId: a }));
await denied(service.getContent('dual', a, 'photo', 'missing'));

const backup = await service.createBackup('primary', a);
const backupBytes = await service.getBackupBytes('primary', backup.handle, { projectId: a });
const decoded = deserialize(new Uint8Array(backupBytes));
assert.deepEqual(decoded.revision.snapshot.refs, aRefs);
assert.deepEqual(decoded.resources.find(resource => resource.kind === 'originalPdf').bytes, bytes(42, 43));
assert.deepEqual(await service.getBackupManifest('primary', backup.handle), {
  projectId: a, head: initial.id, actor: 'owner-a', time: 1000, refs: aRefs
});
backup.refs.length = 0;
backupBytes.fill(0);
assert.deepEqual(deserialize(await service.getBackupBytes('primary', backup.handle)), decoded);
await denied(service.getResource('primary', backup.handle));
await denied(service.createBackup('separate', empty));
for (const token of ['reader', 'writer', 'separate', 'stranger']) {
  await denied(service.createBackup(token, a));
  await denied(service.getBackupManifest(token, backup.handle));
  await denied(service.getBackupBytes(token, backup.handle));
  await denied(service.getBackupBytes(token, 'missing-handle'));
  await denied(service.restore(token, a, { backupHandle: backup.handle, expectedHead: initial.id }));
}
await denied(service.getBackupBytes('dual', backup.handle, { projectId: b }));
await denied(service.getBackupManifest('dual', backup.handle, { projectId: b }));
await service.setMember('separate', b, 'owner-a', 'owner');
await denied(service.restore('dual', b, { backupHandle: backup.handle, expectedHead: bSaved.id }));

const requestFor = (id, value, expectedHead = initial.id) => ({
  expectedHead, actor: 'owner-b', time: 0,
  resources: [{ ...ref(a, 'plan', id), bytes: bytes(value) }],
  snapshot: snap(a, [ref(a, 'plan', id)])
});

for (const request of [
  { expectedHead: 1, snapshot: snap(a, aRefs) },
  { expectedHead: initial.id, snapshot: snap(b, aRefs) },
  { expectedHead: initial.id, snapshot: snap(a, [ref(b, 'photo')]) },
  { expectedHead: initial.id, snapshot: snap(a, aRefs.filter(ref => ref.kind !== 'blob')) },
  { expectedHead: initial.id, snapshot: snap(a, aRefs.filter(ref => ref.kind !== 'originalPdf')) },
  { expectedHead: initial.id, snapshot: snap(a, aRefs.filter(ref => ref.kind !== 'plan')) },
  { expectedHead: initial.id, snapshot: snap(a, [...aRefs, aRefs[0]]) },
  { ...requestFor('dangling', 1), snapshot: snap(a, aRefs) },
  { ...requestFor('foreign', 1), resources: [{ ...ref(b, 'plan', 'foreign'), bytes: bytes(1) }] },
  { ...requestFor('shared', 1), resources: [{ ...ref(a, 'plan', 'shared'),
    bytes: new Uint8Array(new SharedArrayBuffer(1)) }] }
]) {
  await denied(service.save('writer', a, request), request.expectedHead === 1 ? 'conflict' : 'invalid');
}
assert.equal((await service.getProject('reader', a)).head, initial.id);
assert.equal((await service.listHistory('reader', a)).length, 1);
for (const id of ['dangling', 'foreign', 'shared']) await denied(service.getContent('reader', a, 'plan', id));

now = 1500;
const race = await Promise.allSettled([
  service.save('writer', a, requestFor('left', 11)),
  service.save('writer', a, requestFor('right', 22))
]);
assert.equal(race.filter(result => result.status === 'fulfilled').length, 1);
const winner = race.findIndex(result => result.status === 'fulfilled');
const winningId = winner === 0 ? 'left' : 'right';
const losingId = winner === 0 ? 'right' : 'left';
const winningRevision = race[winner].value;
assert.equal(race[1 - winner].reason.code, 'conflict');
assert.equal(winningRevision.actor, 'editor-a');
assert.equal(winningRevision.time, 1500);
assert.equal(winningRevision.parentHead, initial.id);
assert.equal(winningRevision.snapshot.displayRevision, 1);
assert.deepEqual((await service.getContent('reader', a, 'plan', winningId)).bytes, bytes(winner === 0 ? 11 : 22));
await denied(service.getContent('reader', a, 'plan', losingId));
const reread = await service.getProject('writer', a);
assert.deepEqual(reread.revision, winningRevision);
assert.equal((await service.listHistory('reader', a)).length, 2);

failCommit = true;
await denied(service.save('writer', a, requestFor('unpublished', 55, reread.head)), 'unavailable');
await denied(service.restore('primary', a, { backupHandle: backup.handle, expectedHead: reread.head }), 'unavailable');
await denied(service.getContent('reader', a, 'plan', 'unpublished'));
assert.deepEqual(await service.getProject('reader', a), reread);
assert.equal((await service.listHistory('reader', a)).length, 2);
failCommit = false;
const retried = await service.save('writer', a, requestFor(losingId, 33, reread.head));
assert.deepEqual((await service.getContent('reader', a, 'plan', losingId)).bytes, bytes(33));

await denied(service.restore('primary', a, { backupHandle: backup.handle, expectedHead: initial.id }), 'conflict');
const originalRecord = records.find(resource => resource.kind === 'originalPdf');

// Simulate missing media through trusted store access, unavailable to service callers.
store.transact(state => ({ value: state.resources.delete(originalRecord.handle), write: true }));
await denied(service.restore('primary', a, { backupHandle: backup.handle, expectedHead: retried.id }), 'invalid');
assert.equal((await service.getProject('reader', a)).head, retried.id);
assert.equal((await service.listHistory('reader', a)).length, 3);
store.transact(state => {
  state.resources.set(originalRecord.handle, originalRecord);
  return { write: true };
});

now = 2000;
const restored = await service.restore('primary', a, {
  backupHandle: backup.handle, expectedHead: retried.id, actor: 'editor-a', time: 3
});
assert.equal(restored.actor, 'owner-a');
assert.equal(restored.time, 2000);
assert.equal(restored.parentHead, retried.id);
assert.equal(new Set([restored.id, initial.id, winningRevision.id, retried.id]).size, 4);
assert.deepEqual(restored.snapshot.refs, aRefs);
const history = await service.listHistory('reader', a);
assert.equal(history.length, 4);
assert.deepEqual(history[0].snapshot.refs, aRefs);
assert.deepEqual(history[1], winningRevision);
assert.deepEqual(history[2], retried);
history[0].actor = 'mutated';
assert.equal((await service.getResource('reader', initial.handle)).actor, 'owner-a');
const downloaded = await service.getResource('reader', originalRecord.handle);
downloaded.bytes.fill(0);
assert.deepEqual((await service.getResource('reader', originalRecord.handle)).bytes, bytes(42, 43));

const originalInA = await service.getContent('dual', a, 'originalPdf', 'same');
const originalInB = await service.getContent('dual', b, 'originalPdf', 'same');
assert.deepEqual(originalInA.bytes, bytes(42, 43));
assert.deepEqual(originalInB.bytes, bytes(10));
assert.notEqual(originalInA.handle, originalInB.handle);

const previewRef = ref(a, 'preview', 'additional');
const assetRef = ref(a, 'asset', 'additional');
const nestedRequest = (previewProject, assetProject) => ({
  expectedHead: restored.id,
  snapshot: snap(a, [...aRefs, previewRef, assetRef]),
  resources: [
    { ...previewRef, bytes: bytes(61), refs: [ref(previewProject, 'originalPdf')] },
    { ...assetRef, asset: { id: assetRef.id, projectId: assetProject, name: 'Fabricated nested asset' } }
  ]
});
await denied(service.save('dual', a, nestedRequest(b, a)), 'invalid', 'foreign nested preview target');
await denied(service.save('dual', a, nestedRequest(a, b)), 'invalid', 'foreign nested asset project');
assert.equal((await service.getProject('dual', a)).head, restored.id);
await denied(service.getContent('dual', a, previewRef.kind, previewRef.id));
await denied(service.getContent('dual', a, assetRef.kind, assetRef.id));
const current = await service.save('dual', a, nestedRequest(a, a));
assert.deepEqual((await service.getContent('reader', a, previewRef.kind, previewRef.id)).refs,
  [ref(a, 'originalPdf')]);
assert.equal((await service.getContent('reader', a, assetRef.kind, assetRef.id)).asset.projectId, a);

for (const token of ['dual', 'writer', 'reader']) {
  assert.deepEqual((await service.getProject(token, a)).revision, current);
  assert.deepEqual(await service.listHistory(token, a),
    [await service.getResource(token, initial.handle), winningRevision, retried, restored, current]);
  for (const revision of [current, winningRevision]) {
    assert.deepEqual(await service.getResource(token, revision.handle), revision);
    assert.deepEqual(await service.getResource(token, revision.handle, { projectId: a }), revision);
  }
}
await denied(service.listHistory('separate', a));
await denied(service.listHistory('reader', b));
assert.deepEqual(await service.listHistory('separate', b), [bSaved]);
for (const revision of [current, winningRevision]) {
  await denied(service.getResource('separate', revision.handle));
  await denied(service.getResource('separate', revision.handle, { projectId: a }));
  await denied(service.getResource('dual', revision.handle, { projectId: b }));
  await denied(service.getResource('expired', revision.handle), 'unauthorized');
}
assert.deepEqual(await service.getResource('dual', bSaved.handle, { projectId: b }), bSaved);
await denied(service.getResource('dual', bSaved.handle, { projectId: a }));
await denied(service.getResource('reader', bSaved.handle));

await service.setMember('primary', a, 'editor-a', 'viewer');
await denied(service.save('writer', a, requestFor('downgraded', 1, current.id)));
assert.equal((await service.getResource('writer', originalRecord.handle)).id, downloaded.id);
await service.setMember('primary', a, 'viewer-a', null);
for (const resource of [...records, initial, current]) await denied(service.getResource('reader', resource.handle));
assert.deepEqual(await service.listProjects('reader'), []);
assert.deepEqual(downloaded.bytes, bytes(0, 0));
await service.revokeSession('primary');
await denied(service.getResource('primary', originalRecord.handle), 'unauthorized');
await denied(service.getBackupBytes('primary', backup.handle), 'unauthorized');
assert.deepEqual((await service.getResource('dual', originalRecord.handle)).bytes, bytes(42, 43));
now = 10_000;
await denied(service.getProject('dual', a), 'unauthorized');

// The store retains no mutable alias to seeds, escaped drafts or returned values.
const separateStore = createLocalProjectStore();
let escaped;
const returned = separateStore.transact(draft => {
  escaped = draft;
  draft.sessions.set('fabricated', { bytes: bytes(1) });
  return { value: draft.sessions.get('fabricated'), write: true };
});
returned.bytes.fill(2);
escaped.sessions.get('fabricated').bytes.fill(3);
assert.deepEqual(separateStore.transact(draft => ({ value: draft.sessions.get('fabricated').bytes })), bytes(1));
assert.throws(() => separateStore.transact(() => separateStore.transact(() => ({}))), /Nested transaction/);

console.log('PASS: project boundaries across 7 content families, history and backups; session and membership checks, detached state, and atomic save and restore.');

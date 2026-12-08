import { randomUUID } from 'node:crypto';
import { serialize } from 'node:v8';
import '../src/asset-records.js';

const validateAssets = globalThis.AssetRecords.validate;
const readRoles = ['owner', 'editor', 'viewer'];
const writeRoles = ['owner', 'editor'];
const ownerRoles = ['owner'];
const byteKinds = ['plan', 'photo', 'originalPdf', 'preview', 'blob'];
const contentKinds = [...byteKinds, 'asset', 'attachment'];
const messages = {
  unauthorized: 'Session unavailable',
  not_found: 'Resource unavailable',
  invalid: 'Invalid project data',
  conflict: 'Project head has changed',
  last_owner: 'A project requires an owner',
  unavailable: 'Operation unavailable'
};

class BoundaryError extends Error {
  constructor(code) {
    super(messages[code]);
    this.code = code;
  }
}

function fail(code) {
  throw new BoundaryError(code);
}

function identity(value) {
  if (typeof value !== 'string' || !/^[^\s\p{Cc}]{1,300}$/u.test(value)) fail('invalid');
  return value;
}

function record(value, keys) {
  if (!value || Object.getPrototypeOf(value) !== Object.prototype ||
      Object.keys(value).some(key => !keys.includes(key))) fail('invalid');
  return value;
}

function list(value) {
  if (!Array.isArray(value)) fail('invalid');
  return Array.from(value);
}

function projectFor(state, principal, id, roles) {
  const project = state.projects.get(id);
  if (!project || !roles.includes(project.members.get(principal))) fail('not_found');
  return project;
}

function resourceKey(kind, id) {
  return JSON.stringify([kind, id]);
}

function scopedResource(state, project, kind, id) {
  const resource = state.resources.get(project.resources.get(resourceKey(kind, id)));
  if (resource?.projectId === project.id && resource.kind === kind && resource.id === id) {
    return resource;
  }
}

function reference(input, project, kinds = contentKinds) {
  const { projectId, kind, id } = record(input, ['projectId', 'kind', 'id']);
  if (projectId !== project.id || !kinds.includes(kind)) fail('invalid');
  return { projectId, kind, id: identity(id) };
}

function storeResource(state, project, kind, id, data) {
  const key = resourceKey(kind, id);
  if (project.resources.has(key)) fail('invalid');
  const handle = randomUUID();
  const resource = { handle, projectId: project.id, kind, id, ...data };
  state.resources.set(handle, resource);
  project.resources.set(key, handle);
  return resource;
}

function addContent(state, project, input) {
  const { kind, id, projectId, bytes, refs = [], items = [], asset } = record(input,
    ['kind', 'id', 'projectId', 'bytes', 'refs', 'items', 'asset']);
  reference({ kind, id, projectId }, project);
  const links = list(refs).map(ref => reference(ref, project));
  const data = { refs: links };

  if (byteKinds.includes(kind)) {
    if (!(bytes instanceof Uint8Array) || bytes.buffer instanceof SharedArrayBuffer) fail('invalid');
    data.bytes = new Uint8Array(bytes);
  } else if (bytes !== undefined) {
    fail('invalid');
  }
  if (kind === 'plan') {
    data.items = list(items).map(item => {
      if (!/^(base|item|comment):.+$/u.test(identity(item))) fail('invalid');
      return item;
    });
  } else if (list(items).length) {
    fail('invalid');
  }
  if (kind === 'asset') {
    try {
      [data.asset] = validateAssets([asset], { projectId: project.id });
    } catch {
      fail('invalid');
    }
    if (data.asset.id !== id) fail('invalid');
  } else if (asset !== undefined) {
    fail('invalid');
  }

  if (kind === 'preview' || kind === 'attachment') {
    const target = kind === 'preview' ? 'originalPdf' : 'blob';
    if (links.length !== 1 || links[0].kind !== target) fail('invalid');
  } else if (links.some(link => kind !== 'asset' || link.kind !== 'attachment')) {
    fail('invalid');
  }

  return storeResource(state, project, kind, id, data);
}

function validateSnapshot(state, project, input) {
  const { projectId, displayRevision, refs: requested } = record(input,
    ['projectId', 'displayRevision', 'refs']);
  if (projectId !== project.id || !Number.isSafeInteger(displayRevision) || displayRevision < 0) {
    fail('invalid');
  }
  const refs = list(requested).map(ref => reference(ref, project));
  const resources = new Map();
  const linkedItems = new Set();

  for (const ref of refs) {
    const key = resourceKey(ref.kind, ref.id);
    const resource = scopedResource(state, project, ref.kind, ref.id);
    if (!resource || resources.has(key)) fail('invalid');
    resources.set(key, resource);
    if (ref.kind === 'plan') for (const item of resource.items) linkedItems.add(item);
    if (ref.kind === 'photo') linkedItems.add('photo:' + ref.id);
    if (ref.kind === 'originalPdf') linkedItems.add('original:reference');
  }

  for (const resource of resources.values()) {
    for (const ref of resource.refs) {
      if (ref.projectId !== project.id || !resources.has(resourceKey(ref.kind, ref.id))) fail('invalid');
    }
    if (resource.asset?.linkedRefs.some(ref => !linkedItems.has(ref))) fail('invalid');
  }

  return { snapshot: { projectId, displayRevision, refs }, resources };
}

function appendRevision(state, project, snapshot, actor, time) {
  const head = randomUUID();
  const revision = storeResource(state, project, 'revision', head, {
    parentHead: project.head, snapshot, actor, time
  });
  project.history.push(revision.handle);
  project.head = head;
  return revision;
}

function checkHead(project, expectedHead) {
  if (project.head !== expectedHead) fail('conflict');
}

export function createProjectBoundary(store, { clock = Date.now } = {}) {
  // Transactions are synchronous and contain no yield between identity checks
  // and publication. Promise-based calls expose one common operation interface.
  async function run(sessionId, operation, write = false) {
    try {
      return store.transact(state => {
        const session = typeof sessionId === 'string' && state.sessions.get(sessionId);
        const time = clock();
        if (!session || session.revoked || !Number.isFinite(session.expiresAt) ||
            !Number.isFinite(time) || time >= session.expiresAt ||
            typeof session.principal !== 'string' || !session.principal) fail('unauthorized');
        return { value: operation(state, session.principal, time), write };
      });
    } catch (error) {
      if (error instanceof BoundaryError) throw error;
      fail('unavailable');
    }
  }

  function within(sessionId, projectId, roles, operation, write = false) {
    return run(sessionId, (state, actor, now) =>
      operation(state, projectFor(state, actor, projectId, roles), actor, now), write);
  }

  function lookup(state, actor, handle, options, kinds, roles) {
    const resource = state.resources.get(handle);
    if (!resource || !kinds.includes(resource.kind) ||
        (Object.hasOwn(options, 'projectId') && options.projectId !== resource.projectId)) fail('not_found');
    const project = projectFor(state, actor, resource.projectId, roles);
    if (scopedResource(state, project, resource.kind, resource.id) !== resource) fail('not_found');
    return resource;
  }

  return Object.freeze({
    revokeSession(sessionId) {
      return run(sessionId, state => { state.sessions.get(sessionId).revoked = true; }, true);
    },

    createProject(sessionId) {
      return run(sessionId, (state, actor) => {
        const id = randomUUID();
        state.projects.set(id, {
          id, head: null, members: new Map([[actor, 'owner']]), resources: new Map(), history: []
        });
        return { id, head: null };
      }, true);
    },

    listProjects(sessionId) {
      return run(sessionId, (state, actor) => Array.from(state.projects.values())
        .filter(project => readRoles.includes(project.members.get(actor)))
        .map(({ id, head }) => ({ id, head })));
    },

    getProject(sessionId, projectId) {
      return within(sessionId, projectId, readRoles, (state, project) => ({
        id: project.id, head: project.head,
        revision: state.resources.get(project.history.at(-1)) ?? null
      }));
    },

    setMember(sessionId, projectId, principal, role) {
      return within(sessionId, projectId, ownerRoles, (state, project) => {
        identity(principal);
        if (role !== null && !readRoles.includes(role)) fail('invalid');
        if (role === null) project.members.delete(principal);
        else project.members.set(principal, role);
        if (![...project.members.values()].includes('owner')) fail('last_owner');
      }, true);
    },

    listMembers(sessionId, projectId) {
      return within(sessionId, projectId, ownerRoles, (state, project) =>
        Array.from(project.members, ([principal, role]) => ({ principal, role })));
    },

    listHistory(sessionId, projectId) {
      return within(sessionId, projectId, readRoles, (state, project) =>
        project.history.map(handle => state.resources.get(handle)));
    },

    getResource(sessionId, handle, options = {}) {
      return run(sessionId, (state, actor) =>
        lookup(state, actor, handle, options, [...contentKinds, 'revision'], readRoles));
    },

    getContent(sessionId, projectId, kind, id) {
      return within(sessionId, projectId, readRoles, (state, project) => {
        if (!contentKinds.includes(kind) || typeof id !== 'string') fail('not_found');
        return scopedResource(state, project, kind, id) ?? fail('not_found');
      });
    },

    save(sessionId, projectId, request) {
      return within(sessionId, projectId, writeRoles, (state, project, actor, time) => {
        checkHead(project, request.expectedHead);
        const added = list(request.resources ?? []).map(input => addContent(state, project, input));
        const { snapshot, resources } = validateSnapshot(state, project, request.snapshot);
        if (added.some(resource => !resources.has(resourceKey(resource.kind, resource.id)))) fail('invalid');
        return appendRevision(state, project, snapshot, actor, time);
      }, true);
    },

    createBackup(sessionId, projectId) {
      return within(sessionId, projectId, ownerRoles, (state, project, actor, time) => {
        const revision = state.resources.get(project.history.at(-1));
        if (!revision) fail('not_found');
        const { snapshot, resources } = validateSnapshot(state, project, revision.snapshot);
        const manifest = { projectId, head: project.head, actor, time, refs: snapshot.refs };
        const backup = storeResource(state, project, 'backup', randomUUID(), {
          manifest, snapshot, bytes: new Uint8Array(serialize({ revision, resources: [...resources.values()] }))
        });
        return { handle: backup.handle, ...manifest };
      }, true);
    },

    getBackupManifest(sessionId, handle, options = {}) {
      return run(sessionId, (state, actor) =>
        lookup(state, actor, handle, options, ['backup'], ownerRoles).manifest);
    },

    getBackupBytes(sessionId, handle, options = {}) {
      return run(sessionId, (state, actor) =>
        lookup(state, actor, handle, options, ['backup'], ownerRoles).bytes);
    },

    restore(sessionId, projectId, request) {
      return within(sessionId, projectId, ownerRoles, (state, project, actor, time) => {
        const backup = lookup(state, actor, request.backupHandle, { projectId }, ['backup'], ownerRoles);
        checkHead(project, request.expectedHead);
        const { snapshot } = validateSnapshot(state, project, backup.snapshot);
        return appendRevision(state, project, snapshot, actor, time);
      }, true);
    }
  });
}

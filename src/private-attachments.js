/* Local copies and portable backups for explicitly selected asset files. */
globalThis.PrivateAttachments = (() => {
  const manifest = 'privateAttachmentManifest';
  const version = 'privateAttachmentBackupVersion';
  const reserved = [manifest,version,'attachmentBytes','mediaSha256','assetSchemaVersion',
    'sourceOperationContractVersion','operationContractVersion','contractVersion'];
  const database = 'home-layout-studio.private-attachments';
  const provenance = 'user-selected-local';
  const totalLimit = 16 * 1024 ** 2;
  const jsonLimit = 80_000_000;
  const uuid = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;
  const digest = /^[0-9a-f]{64}$/;
  const recordKeys = ['id','projectId','assetId','storageKey','name','kind','mime','reportedMime','size','sha256','importedAt','provenance'];
  const own = (object, key) => Object.hasOwn(object, key);
  function exact(object, keys) {
    if (!object || typeof object !== 'object' || Array.isArray(object) ||
        Object.keys(object).length !== keys.length || !keys.every(key => own(object,key))) {
      throw Error('Unexpected private attachment fields.');
    }
  }
  function profile(name, reported, size) {
    if (typeof name !== 'string' || !name || name.length > 255 ||
        /[\\/\x00-\x1f\x7f-\x9f\u202a-\u202e\u2066-\u2069]/u.test(name) ||
        /^[A-Za-z]:/.test(name) || !/\.(txt|md|pdf)$/i.test(name)) throw Error('Choose a .txt, .md or .pdf file with a valid basename.');
    const extension = name.split('.').at(-1).toLowerCase();
    const mime = {txt:'text/plain',md:'text/markdown',pdf:'application/pdf'}[extension];
    if (!['',mime,...(extension==='md'?['text/plain','text/x-markdown']:[])].includes(reported)) {
      throw Error('Reported file type conflicts with its extension.');
    }
    if (!Number.isSafeInteger(size) || size < 1 || size > (extension==='pdf'?8*1024**2:256*1024)) {
      throw Error('Attachment is empty or exceeds its file size limit.');
    }
    return mime;
  }
  function capacity(records, size = 0) {
    if (records.length + Number(size > 0) > 64 ||
        records.reduce((sum, record) => sum + record.size, size) > totalLimit) {
      throw Error('Project attachment limit exceeded (64 files or 16 MiB).');
    }
  }
  function validate(project, value = project[manifest]) {
    if (value === undefined) return [];
    exact(value,['version','records']);
    if (value.version !== 1 || !Array.isArray(value.records) || value.records.length > 64) {
      throw Error('Unsupported private attachment manifest.');
    }
    const ids = new Set(), keys = new Set(), owners = new Map();
    if (value.records.length) {
      if (!Array.isArray(project.assets)) throw Error('Attachment asset ownership is missing.');
      for (const asset of project.assets) {
        if (!asset || typeof asset.id !== 'string' || !asset.id || asset.projectId !== project.projectId || owners.has(asset.id)) {
          throw Error('Attachment asset ownership is ambiguous or invalid.');
        }
        owners.set(asset.id,asset);
      }
    }
    for (const record of value.records) {
      exact(record,recordKeys);
      if (typeof record.id !== 'string' || !uuid.test(record.id) || ids.has(record.id) ||
          typeof record.projectId !== 'string' || !record.projectId || record.projectId.length > 160 ||
          record.projectId !== project.projectId || typeof record.assetId !== 'string' || !owners.has(record.assetId) ||
          typeof record.storageKey !== 'string' || !record.storageKey.startsWith(JSON.stringify([record.projectId])+':') ||
          !uuid.test(record.storageKey.slice(JSON.stringify([record.projectId]).length+1)) || keys.has(record.storageKey) ||
          !['note','manual'].includes(record.kind) || record.provenance !== provenance ||
          typeof record.sha256 !== 'string' || !digest.test(record.sha256) ||
          typeof record.importedAt !== 'string' || !/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/.test(record.importedAt) ||
          !Number.isFinite(Date.parse(record.importedAt)) || new Date(record.importedAt).toISOString() !== record.importedAt ||
          profile(record.name,record.reportedMime,record.size) !== record.mime) {
        throw Error('Invalid attachment identity, ownership or metadata.');
      }
      ids.add(record.id);
      keys.add(record.storageKey);
    }
    capacity(value.records);
    return value.records;
  }
  const storageKey = projectId => JSON.stringify([projectId])+':'+crypto.randomUUID();
  async function sha256(bytes) {
    return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),
      value => value.toString(16).padStart(2,'0')).join('');
  }
  function content(record, bytes) {
    if (bytes.byteLength !== record.size) throw Error('Attachment byte size changed.');
    if (record.mime === 'application/pdf') {
      const header = String.fromCharCode(...bytes.subarray(0,9));
      if (!/^%PDF-(?:1\.[0-7]|2\.0)[\r\n]/.test(header)) throw Error('Invalid PDF header.');
      return null;
    }
    try { return new TextDecoder('utf-8',{fatal:true}).decode(bytes); }
    catch { throw Error('Attachment is not valid UTF-8.'); }
  }
  async function select(file, kind, project, assetId, current) {
    if (!['note','manual'].includes(kind)) throw Error('Choose Note or Manual.');
    const {name,type:reportedMime,size} = file;
    const mime = profile(name,reportedMime,size);
    capacity(validate(project),size);
    const record = {id:crypto.randomUUID(),projectId:project.projectId,assetId,
      storageKey:storageKey(project.projectId),name,kind,mime,reportedMime,size,
      sha256:'',importedAt:new Date().toISOString(),provenance};
    const bytes = new Uint8Array(await file.arrayBuffer());
    current();
    content(record,bytes);
    record.sha256 = await sha256(bytes);
    current();
    validate(project,{version:1,records:[...validate(project),record]});
    return {record,bytes};
  }

  async function compare(file, record, current) {
    const {name,type,size} = file;
    const mime = profile(name,type,size);
    let bytes;
    try { bytes = new Uint8Array(await file.arrayBuffer()); }
    catch {
      current();
      throw Error('The local file could not be read.');
    }
    current();
    content({size,mime},bytes);
    let hash;
    try { hash = await sha256(bytes); }
    catch {
      current();
      throw Error('SHA-256 could not be computed.');
    }
    current();
    return {name,matches:bytes.byteLength === record.size && hash === record.sha256};
  }

  async function open(write,current) {
    if (!write) {
      if (typeof indexedDB.databases !== 'function') throw Error('Existing attachment storage cannot be confirmed in this browser.');
      let databases;
      try { databases = await indexedDB.databases(); }
      catch { throw Error('Existing attachment storage could not be inspected.'); }
      current();
      const versions = databases.filter(entry => entry?.name === database);
      if (versions.length !== 1 || versions[0].version !== 1) {
        throw Error('Existing attachment storage is missing or unsupported.');
      }
    }
    return new Promise((resolve,reject) => {
      let failed = false;
      const fail = () => { failed = true; reject(Error('Attachment storage could not be opened.')); };
      current();
      const request = indexedDB.open(database,1);
      request.onblocked = request.onerror = fail;
      request.onupgradeneeded = () => {
        try {
          if (!write || failed) throw Error('Attachment storage creation is unavailable.');
          current();
          request.result.createObjectStore('files');
        } catch {
          request.transaction.abort();
          fail();
        }
      };
      request.onsuccess = () => {
        if (failed) request.result.close();
        else resolve(request.result);
      };
    });
  }
  async function transaction(write, operation, current) {
    const db = await open(write,current);
    try {
      current();
      return await new Promise((resolve,reject) => {
        const tx = db.transaction('files',write?'readwrite':'readonly');
        let result;
        const fail = () => reject(Error(write?'Attachment bytes could not be saved.':'Attachment storage could not be read.'));
        tx.onabort = tx.onerror = fail;
        tx.oncomplete = () => resolve(result);
        try {
          const request = operation(tx.objectStore('files'));
          request.onerror = fail;
          request.onsuccess = () => { result = request.result; };
        } catch {
          tx.abort();
          fail();
        }
      });
    } finally { db.close(); }
  }
  function store({record,bytes}, current) {
    return transaction(true, files => files.add({
      id:record.id,projectId:record.projectId,assetId:record.assetId,bytes
    },record.storageKey),current);
  }
  async function verify(record, bytes, current) {
    if (bytes.byteLength !== record.size) throw Error('Attachment byte size changed.');
    if (await sha256(bytes) !== record.sha256) throw Error('Attachment SHA-256 mismatch.');
    current();
    return content(record,bytes);
  }
  async function read(record, current = () => {}) {
    const entry = await transaction(false, files => files.get(record.storageKey),current);
    current();
    if (!entry) throw Error('Attachment bytes are missing.');
    if (entry.id !== record.id || entry.projectId !== record.projectId || entry.assetId !== record.assetId ||
        !(entry.bytes instanceof Uint8Array)) throw Error('Attachment storage ownership or data is invalid.');
    return {bytes:entry.bytes,text:await verify(record,entry.bytes,current)};
  }

  function encode(bytes) {
    const chunks = [];
    for (let i=0;i<bytes.length;i+=8192) chunks.push(String.fromCharCode(...bytes.subarray(i,i+8192)));
    return btoa(chunks.join(''));
  }
  function decode(value, max, size) {
    if (typeof value !== 'string' || !value.length || value.length % 4 ||
        value.length > 4*Math.ceil(max/3) || !/^[A-Za-z0-9+/]+={0,2}$/.test(value)) {
      throw Error('Invalid backup base64 encoding.');
    }
    const length = value.length/4*3-(value.endsWith('==')?2:value.endsWith('=')?1:0);
    if (length > max || (size !== undefined && length !== size)) throw Error('Backup byte size does not match its manifest.');
    const raw = atob(value);
    if (btoa(raw) !== value) throw Error('Noncanonical backup base64 encoding.');
    const bytes = new Uint8Array(length);
    for (let i=0;i<length;i++) bytes[i] = raw.charCodeAt(i);
    return bytes;
  }
  async function mediaDigests(project,current) {
    const raster = ['image/png','image/jpeg','image/webp'];
    const entries = (project.photos || []).map(photo=>[photo.dataUrl,8_000_000,raster]);
    if (project.original) {
      const original = project.original;
      entries.push([original.dataUrl,28_000_000,
        {pdf:['application/pdf'],svg:['image/svg+xml'],image:raster}[original.kind]],
        [original.rasterDataUrl,18_000_000,raster]);
    }
    const hashes = [];
    for (const [url,limit,types] of entries) {
      if (typeof url !== 'string' || url.length>limit) throw Error('Backup media is missing or exceeds its size limit.');
      const parts = /^data:([^;,]+);base64,(.*)$/.exec(url);
      if (!parts || parts[0] !== url || !types?.includes(parts[1])) throw Error('Unsupported backup media format.');
      hashes.push(await sha256(decode(parts[2],limit)));
      current();
    }
    return hashes;
  }
  function serialize(object) {
    const json = JSON.stringify(object,null,2);
    if (json.length > jsonLimit) throw Error('The complete backup exceeds the 80 million character import limit.');
    return json;
  }
  function rejectReserved(project, saved = false) {
    if (project && reserved.some(key => (!saved || key !== manifest) && own(project,key))) {
      throw Error('Competing or unsupported private backup namespace.');
    }
  }
  async function backup(data,current = () => {}) {
    rejectReserved(data,true);
    const records = validate(data);
    const {[manifest]: metadata,...project} = data;
    if (!records.length) return serialize(project);
    const mediaSha256 = await mediaDigests(project,current);
    const attachmentBytes = [];
    for (const record of records) {
      const {bytes} = await read(record,current);
      current();
      attachmentBytes.push({id:record.id,base64:encode(bytes)});
    }
    return serialize({[version]:1,project,[manifest]:metadata,attachmentBytes,mediaSha256});
  }
  function parseBackup(text) {
    const value = JSON.parse(text);
    const result = route(value);
    if (result.envelope) {
      // Scan parsed JSON again to detect ambiguous keys before trusting the profile.
      const tokens = /["{}\[\],:]/g;
      const quotes = /["\\]/g;
      const stack = [];
      let match;
      while ((match = tokens.exec(text))) {
        let token = match[0];
        const frame = stack.at(-1);
        if (token === '"') {
          quotes.lastIndex = tokens.lastIndex;
          let end;
          while ((end = quotes.exec(text))[0] !== '"') quotes.lastIndex++;
          tokens.lastIndex = quotes.lastIndex;
          if (!frame?.key) continue;
          token = text.slice(match.index,tokens.lastIndex);
        }
        if (stack.length > 64) throw Error('Private attachment backup is nested too deeply.');
        if (token === '{') stack.push({keys:new Set(),key:true});
        else if (token === '[') stack.push(null);
        else if (token === '}' || token === ']') stack.pop();
        else if (token === ',' && frame) frame.key = true;
        else if (token[0] === '"' && frame?.key) {
          const key = JSON.parse(token);
          if (frame.keys.has(key)) throw Error('Duplicate fields in private attachment backup.');
          frame.keys.add(key);
          frame.key = false;
        }
      }
    }
    return result;
  }
  function route(value) {
    if (value && own(value,version)) {
      exact(value,[version,'project',manifest,'attachmentBytes','mediaSha256']);
      if (value[version] !== 1) throw Error('Unsupported private attachment backup version.');
      rejectReserved(value.project);
      return {project:value.project,envelope:value};
    }
    rejectReserved(value);
    return {project:value};
  }
  async function preflight(project,envelope,current) {
    const records = validate(project,envelope[manifest]);
    if (!records.length || !Array.isArray(envelope.attachmentBytes) || envelope.attachmentBytes.length !== records.length) {
      throw Error('Attachment backup payload count does not match the manifest.');
    }
    const payloads = new Map();
    for (const payload of envelope.attachmentBytes) {
      exact(payload,['id','base64']);
      if (payloads.has(payload.id)) throw Error('Duplicate attachment payload ID.');
      payloads.set(payload.id,payload.base64);
    }
    const hashes = await mediaDigests(project,current);
    if (!Array.isArray(envelope.mediaSha256) || hashes.length !== envelope.mediaSha256.length ||
        hashes.some((hash,index) => hash !== envelope.mediaSha256[index])) throw Error('Backup media SHA-256 mismatch.');
    const files = [];
    for (const record of records) {
      const bytes = decode(payloads.get(record.id),record.size,record.size);
      await verify(record,bytes,current);
      files.push({record:{...record,storageKey:storageKey(record.projectId)},bytes});
    }
    return files;
  }

  const freshRecord = record => ({...record,storageKey:storageKey(record.projectId)});
  return Object.freeze({validate,select,compare,store,read,backup,parseBackup,preflight,rejectReserved,freshRecord});
})();

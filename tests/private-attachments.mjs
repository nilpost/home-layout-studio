import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {webcrypto} from 'node:crypto';

const source = file => fs.readFileSync(new URL('../'+file,import.meta.url),'utf8');
const app = source('src/app.js');
const helper = source('src/private-attachments.js');
const photoDB = 'home-layout-studio.private-photos';
const fileDB = 'home-layout-studio.private-attachments';
const photo = 'data:image/png;base64,AQID';
const pdf = 'data:application/pdf;base64,'+btoa('%PDF-1.7\n%%EOF\n');
const note = '<img src="https://example.invalid/private"> [link](https://example.invalid/) 日本語';
const encoder = new TextEncoder();
const clone = value => JSON.parse(JSON.stringify(value));
const flush = () => new Promise(resolve=>setImmediate(resolve));
const deferred = () => {
  let resolve,reject;
  const promise = new Promise((yes,no)=>{resolve=yes;reject=no;});
  return {promise,resolve,reject};
};
function code(name) {
  const start = app.search(new RegExp('^(?:async )?function '+name+'\\(','m'));
  assert.ok(start>=0,'Missing production function '+name);
  const newline = app.indexOf('\n',start);
  return app.slice(start,app[newline-1]==='{'?app.indexOf('\n}',start)+2:newline);
}
const fixture = (projectId='fixture-project') => ({
  schemaVersion:1,projectId,stateToken:'fixture-token',consistencyReports:[],name:'Fabricated plan',revision:'v4',
  note:'Unicode 日本語 and "quoted"',baseSvg:'<svg/>',viewBox:[0,0,100,100],
  items:[],comments:[{id:'comment-1',n:1,text:'Fabricated comment',x:0,y:0}],
  assets:[{id:'fixture-asset',projectId,name:'Fabricated asset',linkedRefs:[],sources:[],provenance:{},maintenance:[],issues:[]}],
  photos:[{id:'photo-2',assetKey:'fixture-photo',name:'Fabricated photo',x:null,y:null,angle:0,fov:60,range:100}],
  original:{kind:'pdf',name:'Fabricated.pdf',assetKey:'fixture-original',rasterKey:'fixture-raster',
    page:1,pageCount:1,x:0,y:0,w:100,h:100,rotation:0,opacity:.5},
  layers:{base:true},objectSettings:{},nextId:3,changeLog:[],calibration:null
});
class Element {
  children=[];
  textContent='';
  value='';
  hidden=false;
  dataset={};
  append(...nodes){this.children.push(...nodes);}
  replaceChildren(...nodes){this.children=nodes;}
  showModal(){this.open=true;}
  close(){this.open=false;this.onclose?.();}
  clicks=0;
  click(){this.clicks++;return this.onclick?.();}
  set innerHTML(_){assert.fail('Private content must stay in textContent');}
}
function storage(setupMedia=true) {
  const databases = new Map(),stats = {enumerations:0,writes:0,writeAttempts:0,opens:0,creates:0,reads:0};
  const control = {afterRequest:null,failMetadata:false,addError:false};
  if (setupMedia) databases.set(photoDB,new Map([
    ['fixture-photo',photo],['fixture-original',pdf],['fixture-raster',photo]
  ]));
  const idb = {
    async databases(){stats.enumerations++;return [...databases.keys()].map(name=>({name,version:1}));},
    open(name,version){
      stats.opens++;
      assert.equal(version,1);
      const storeName = name===photoDB?'images':'files';
      const request = {};
      queueMicrotask(()=>{
        let aborted=false;
        request.transaction={abort(){aborted=true;}};
        request.result={
          version,close(){},
          objectStoreNames:{contains:value=>value===storeName},
          createObjectStore(value){assert.equal(value,storeName);databases.set(name,new Map());stats.creates++;},
          transaction(value,mode){
            assert.equal(value,storeName);
            const data=databases.get(name);
            const staged=[];
            let pending=0, aborted=false;
            const tx={
              abort(){aborted=true;queueMicrotask(()=>tx.onabort?.());},
              objectStore(){
                const run=(method,key,entry)=>{
                  const write=method!=='get',result={};
                  if (write) {assert.equal(mode,'readwrite');stats.writeAttempts++;}
                  else {assert.equal(mode,'readonly');stats.reads++;}
                  pending++;
                  queueMicrotask(()=>{
                    if (write && (control.addError || (method==='add'&&data.has(key)))) {
                      result.onerror?.();
                      tx.abort();
                      return;
                    }
                    if (write) staged.push([key,entry]);
                    else result.result=data.get(key);
                    result.onsuccess?.();
                    if (--pending!==0)return;
                    const finish=()=>{
                      if(aborted)return;
                      for (const [key,value] of staged) {data.set(key,value);stats.writes++;}
                      tx.oncomplete?.();
                    };
                    if(write&&control.afterRequest)control.afterRequest({finish,abort:()=>tx.abort()});
                    else queueMicrotask(finish);
                  });
                  return result;
                };
                return {get:key=>run('get',key),add:(entry,key)=>run('add',key,entry),put:(entry,key)=>run('put',key,entry)};
              }
            };
            return tx;
          }
        };
        if(!databases.has(name))request.onupgradeneeded?.();
        if(aborted)request.onerror?.();
        else request.onsuccess?.();
      });
      return request;
    }
  };
  return {databases,stats,control,idb};
}
const domains = {
  AssetRecords:'asset-records',LayerItems:'layer-items',ReviewHistory:'review-history',
  ConsistencyReview:'consistency-review',MeasurementAnchors:'measurement-anchors',
  MeasurementChains:'measurement-chains',OpeningBindings:'opening-bindings',OriginalOverlay:'original-overlay',
  RoomBoundaries:'room-boundaries',ItemAdjustments:'item-adjustments'
};
function editor({disk=storage(),state=fixture(),helperSource=helper,appSource=app,crypto=webcrypto,saved={text:JSON.stringify(state),writes:0},reload=false}={}) {
  const nodes=new Map(),downloads=[];
  const get=id=>{
    if(!nodes.has(id))nodes.set(id,new Element());
    return nodes.get(id);
  };
  get('asset-form').querySelectorAll=()=>['name','room','manufacturer','model','notes','maintenance-text','issue-text','source-label','source-uri'].map(id=>get('asset-'+id)).concat(get('attachment-kind'));
  const c=vm.createContext({
    state,clone,crypto,Blob,Date,TextDecoder,Uint8Array,atob,btoa,
    KEY:'fixture-state',history:[],future:[],selected:null,selectedRefs:new Set(),zoom:1,
    editingAssetId:null,assetExpected:null,assetDraftLinks:[],assetDraftMaintenance:[],assetDraftIssues:[],
    assetDraftSources:[],assetActivityDirty:false,assetInitialFields:{},pendingAssetImport:null,
    storageWriteFailed:false,indexedDB:disk.idb,fetch:()=>assert.fail('Unexpected network access'),$:get,document:{createElement:()=>new Element()},
    localStorage:{getItem:()=>saved.text,setItem(_key,text){if(disk.control.failMetadata)throw Error('Fabricated quota failure');saved.text=text;saved.writes++;}},
    DOMParser:class{parseFromString(){return {};}},editableNodes:()=>[{id:'stable'}],
    XMLSerializer:class{serializeToString(s){return s;}},
    safeSVG:s=>s,sourceWithIds:s=>s,parseVB:()=>[0,0,100,100],cancelLandmarkMatch(){},
    assertSourceLocks(){},render(){},inventory:()=>[],
    download:(name,blob)=>downloads.push({name,blob})
  });
  for (const file of Object.values(domains)) vm.runInContext(source('src/'+file+'.js'),c);
  vm.runInContext(helperSource,c);
  const assetStart=appSource.indexOf('function assetContext()');
  const assetEnd=appSource.indexOf('\nfunction ',appSource.indexOf("\$('asset-export').onclick=",assetStart));
  const picker=appSource.slice(appSource.indexOf("$('project-file').onchange="),appSource.indexOf("$('load-svg').onclick="));
  vm.runInContext(appSource.slice(assetStart,assetEnd),c);
  vm.runInContext('const photoImages=new Map();let photoDatabase;let projectImportGeneration=0;\n'+[
    'notify','saveLocal','restoreSnapshot','mutate','validProject','recordChange','validatePhotos',
    'photoDB','photoStore','photoLoad','normalizedLayers','roomPolicySnapshot','readProjectFile','importJSON','jsonExport','migrateObjectIds'
  ].map(code).join('\n')+'\n'+picker,c);
  if(reload){
    // Run the production saved-project startup block against the same browser stores.
    const fresh=app.match(/^const fresh=.*$/m)[0];
    const startup=app.match(/^try\{const saved=localStorage\.getItem\(KEY\).*$/m)[0];
    c.blockEditorStartup=message=>assert.fail(message);
    vm.runInContext(`(()=>{
      const demoSVG='<svg/>';
      ${fresh}
      function wire(){}
      function chooseTool(){}
      ${startup}
    })()`,c);
  }
  for(const name of ['undo','redo']){
    const start=app.indexOf("$('"+name+"').onclick=()=>");
    const end=app.indexOf(";$('",start);
    vm.runInContext(app.slice(start,end),c);
  }
  c.wireAssets();
  const open=()=>{get('manage-assets').click();get('asset-select').value='fixture-asset';get('asset-select').onchange();};
  const pick=(id,bytes=encoder.encode(note),options={})=>{
    const input=get(id);
    input.files=[{name:options.name??'fixture.md',type:options.type??'text/plain',size:options.size??bytes.length,
      arrayBuffer:options.read??(async()=>bytes.slice().buffer)}];
    return input.onchange();
  };
  const importFile=text=>{const input=get('project-file');input.files=[{text:typeof text==='string'?async()=>text:text}];return input.onchange();};
  const action=(name,index=0)=>get('attachment-list').children[index].children.find(node=>node.textContent.startsWith(name+' '));
  const choose=(bytes,options={})=>{
    get('attachment-file').click();
    get('attachment-kind').value=options.kind??'note';
    return pick('attachment-file',bytes,options);
  };
  const compare=(bytes,options={})=>{
    const button=action('Compare local file',options.row);
    const input=get('attachment-compare-file'),importInput=get('attachment-file');
    const compareClicks=input.clicks,importClicks=importInput.clicks;
    button.click();
    assert.equal(input.clicks,compareClicks+1,'Compare must launch its dedicated picker exactly once');
    assert.equal(importInput.clicks,importClicks,'Compare must leave the attachment import picker untouched');
    const form=get('asset-form');
    form.onclick({target:{closest:()=>button}});
    form.oninput({target:{id:'attachment-compare-file'}});
    form.onchange({target:{id:'attachment-compare-file'}});
    assert.equal(input.value,'');
    return pick('attachment-compare-file',bytes,options);
  };
  return {c,get,open,choose,compare,importFile,action,disk,saved,downloads};
}
function recovery(h) {
  const nodes=new Map(),downloads=[],blobs=new Map(),events={};
  const get=id=>{
    if(!nodes.has(id))nodes.set(id,new Element());
    return nodes.get(id);
  };
  const c=vm.createContext({
    Blob,TextDecoder,Uint8Array,atob,btoa,crypto:webcrypto,indexedDB:h.disk.idb,
    document:{getElementById:get,body:{append(){}},createElement:()=>({
      click(){downloads.push(blobs.get(this.href));},remove(){}
    })},
    window:{addEventListener(name,fn){events[name]=fn;}},
    localStorage:{getItem:()=>h.saved.text,setItem(){assert.fail('Recovery must never persist metadata');}},
    URL:{createObjectURL(blob){const id='blob:'+blobs.size;blobs.set(id,blob);return id;},revokeObjectURL(){}},
    setTimeout(){},clearTimeout(){}
  });
  vm.runInContext(helper,c);
  vm.runInContext(source('src/recovery.js'),c);
  return {get,downloads,inspect:()=>get('recovery-inspect').click(),backup:()=>get('recovery-export').click()};
}
const manifest=h=>h.c.state.privateAttachmentManifest;
const savedFiles=h=>h.disk.databases.get(fileDB);
const snapshot=h=>JSON.stringify([h.c.state,h.c.history,h.c.future,h.saved]);
const save=h=>h.get('asset-save').click();
async function attach(h) {
  h.open();
  await h.choose();
  await save(h);
  assert.equal(manifest(h)?.records.length,1,h.get('asset-message').textContent);
}
const tests=[];
const test=(name,run)=>tests.push([name,run]);
test('chooser, Cancel, combined Save, Undo/Redo, inert inspection, download and explicit detach/delete',async()=>{
  const h=editor(),before=snapshot(h);
  h.open();
  h.get('asset-notes').value='Separate owner note';
  await h.choose();
  assert.match(h.get('attachment-preview').textContent,/Fabricated plan \/ Fabricated asset.*\n.*SHA-256/);
  assert.equal(snapshot(h),before);
  assert.equal(h.disk.stats.opens,0);
  h.get('attachment-cancel').click();
  assert.equal(h.get('attachment-preview').textContent,'');
  assert.equal(h.get('asset-notes').value,'Separate owner note');
  assert.equal(snapshot(h),before);
  await h.choose();
  await save(h);
  assert.equal(h.saved.writes,1);
  assert.equal(h.c.history.length,1);
  assert.equal(h.c.state.assets[0].notes,'Separate owner note');
  const record=manifest(h).records[0];
  assert.deepEqual(savedFiles(h).get(record.storageKey).bytes,encoder.encode(note));
  h.get('undo').click();
  assert.equal(manifest(h),undefined);
  h.get('redo').click();
  assert.deepEqual(clone(manifest(h).records[0]),clone(record));
  h.open();
  await h.action('Inspect').click();
  assert.equal(h.get('attachment-inspection').textContent,note);
  assert.equal(h.get('attachment-inspection').children.length,0);
  await h.action('Download').click();
  assert.equal(h.downloads[0].blob.type,'application/octet-stream');
  assert.equal(await h.downloads[0].blob.text(),note);
  h.get('asset-export').click();
  assert.deepEqual(Object.keys(JSON.parse(await h.downloads[1].blob.text())),['assetSchemaVersion','projectId','assets']);
  const blocked=snapshot(h);
  h.get('asset-delete').click();
  assert.match(h.get('asset-message').textContent,/Detach/);
  assert.equal(snapshot(h),blocked);
  await h.action('Detach').click();
  assert.equal(manifest(h),undefined);
  assert.equal(savedFiles(h).size,1);
  h.get('asset-delete').click();
  assert.equal(h.c.state.assets.length,0);
  h.get('undo').click();
  h.get('undo').click();
  h.open();
  await h.action('Inspect').click();
  assert.equal(h.get('attachment-inspection').textContent,note);
});
const compareStatus=h=>h.get('attachment-compare-status').textContent;
test('comparison uses recorded size and hash without opening storage or staging Save',async()=>{
  let allocations=0,digests=0;
  const h=editor({crypto:{
    randomUUID(){allocations++;return webcrypto.randomUUID();},
    subtle:{digest(...args){digests++;return webcrypto.subtle.digest(...args);}}
  }});
  await attach(h);
  await h.choose(encoder.encode('Pending import'),{name:'pending.md'});
  const preview=h.get('attachment-preview').textContent;
  const {storageKey}=manifest(h).records[0];
  savedFiles(h).delete(storageKey);
  await h.action('Inspect').click();
  const integrity=h.get('attachment-list').children[0].children[1];
  assert.match(integrity.textContent,/missing/);
  const before=snapshot(h),io=clone(h.disk.stats),ids=allocations,hashes=digests;
  await h.compare(undefined,{name:'<renamed>.txt'});
  assert.match(compareStatus(h),/^Matches recorded copy: <renamed>\.txt/);
  assert.equal(h.get('attachment-compare-status').children.length,0);
  await h.compare(encoder.encode('!'+note.slice(1)));
  assert.match(compareStatus(h),/^Differs from recorded copy: fixture\.md/);
  await h.compare(encoder.encode('Different size'));
  assert.match(compareStatus(h),/^Differs from recorded copy/);
  await h.compare(undefined,{row:0});
  assert.equal(compareStatus(h).startsWith('Matches recorded copy'),true);
  assert.equal(h.get('attachment-preview').textContent,preview);
  assert.match(integrity.textContent,/missing/);
  assert.equal(snapshot(h),before);
  assert.deepEqual(h.disk.stats,io);
  assert.equal(allocations,ids);
  assert.equal(digests,hashes+4);
  assert.equal(h.downloads.length,0);
  h.get('attachment-cancel').click();
  await h.compare(undefined,{name:'candidate.md'});
  await save(h);
  assert.equal(manifest(h).records.length,1);
  assert.deepEqual(h.disk.stats,io);
  assert.equal(compareStatus(h),'');
});
test('comparison requires recorded size even when the digest matches',async()=>{
  const h=editor();
  await attach(h);
  const record=manifest(h).records[0],bytes=encoder.encode('Different size');
  assert.notEqual(bytes.byteLength,record.size);
  const recordedDigest=Uint8Array.from(Buffer.from(record.sha256,'hex'));
  let digests=0;
  h.c.crypto={subtle:{async digest(algorithm,input){
    digests++;
    assert.equal(algorithm,'SHA-256');
    assert.deepEqual(input,bytes);
    return recordedDigest.buffer;
  }}};
  await h.compare(bytes);
  assert.equal(digests,1);
  assert.match(compareStatus(h),/^Differs from recorded copy/);
});
test('comparison rejects invalid metadata before read and validates actual content',async()=>{
  const h=editor();
  await attach(h);
  for(const [options,reason] of [
    [{name:'folder/note.md'},/basename/],
    [{name:'note.html'},/basename/],
    [{name:'x'.repeat(253)+'.md'},/basename/],
    [{type:'text/html'},/conflicts/],
    [{size:0},/size limit/],
    [{size:256*1024+1},/size limit/],
    [{name:'large.pdf',type:'application/pdf',size:8*1024**2+1},/size limit/]
  ]){
    let reads=0;
    await h.compare(undefined,{...options,read(){reads++;}});
    assert.equal(reads,0);
    assert.match(compareStatus(h),/^Could not compare/);
    assert.match(compareStatus(h),reason);
  }
  for(const [bytes,options,reason] of [
    [Uint8Array.of(0xff),{},/UTF-8/],
    [encoder.encode('not a PDF'),{name:'fixture.pdf',type:'application/pdf'},/PDF header/],
    [encoder.encode(note),{size:1},/byte size changed/],
    [encoder.encode(note),{read:async()=>{throw Error('private detail');}},/could not be read/]
  ]){
    await h.compare(bytes,options);
    assert.match(compareStatus(h),/^Could not compare/);
    assert.match(compareStatus(h),reason);
    assert.doesNotMatch(compareStatus(h),/private detail/);
  }
});
test('IDB request success followed by abort and metadata quota failure preserve draft, Undo and Redo',async()=>{
  const h=editor();
  h.c.future.push(fixture('other'));
  h.open();
  h.get('asset-model').value='Separate model draft';
  await h.choose();
  const before=snapshot(h),pending=deferred();
  h.disk.control.afterRequest=pending.resolve;
  const saving=save(h);
  const transaction=await pending.promise;
  assert.equal(snapshot(h),before,'request success is not a completed transaction');
  assert.equal(savedFiles(h).size,0);
  transaction.abort();
  await saving;
  assert.equal(snapshot(h),before);
  assert.match(h.get('asset-message').textContent,/could not be saved/);
  assert.equal(h.get('asset-model').value,'Separate model draft');
  h.disk.control.afterRequest=null;
  h.disk.control.failMetadata=true;
  await save(h);
  assert.equal(snapshot(h),before);
  assert.equal(savedFiles(h).size,1,'staged copy remains after metadata rollback');
  assert.match(h.get('asset-message').textContent,/storage/);
  h.disk.control.failMetadata=false;
  await save(h);
  assert.equal(h.saved.writes,1);
  assert.equal(manifest(h).records.length,1);
  assert.equal(savedFiles(h).size,2);
});
for(const [label,supersede] of [
  ['newer choice',h=>h.choose(encoder.encode('Latest'),{name:'latest.txt'})],
  ['Cancel',h=>h.get('attachment-cancel').click()],
  ['Escape',h=>h.get('assets-dialog').oncancel()],
  ['close',h=>h.get('assets-close').click()],
  ['draft edit',h=>{h.get('asset-model').value='Newer';h.get('asset-form').oninput({target:{id:'asset-model'}});}],
  ['policy edit',h=>{h.c.state.layers.base=false;}],
  ['equal-JSON Undo/Redo',h=>{h.get('undo').click();h.get('redo').click();}],
  ['project switch',h=>{h.c.state=fixture('new-project');h.open();}]
]) for (const rejects of [false,true]) test(label+' supersedes delayed chooser '+(rejects?'error':'success'),async()=>{
  const h=editor(),read=deferred();
  h.c.history.push(fixture('history-project'));
  h.open();
  const starting=h.c.state;
  const pending=h.choose(undefined,{read:()=>read.promise});
  await supersede(h);
  if(label.startsWith('equal')){assert.deepEqual(h.c.state,starting);assert.notEqual(h.c.state,starting);}
  const before=snapshot(h),preview=h.get('attachment-preview').textContent,status=h.get('attachment-status').textContent;
  if(rejects)read.reject(Error('Stale fabricated failure'));
  else read.resolve(encoder.encode(note).buffer);
  await pending;
  assert.equal(snapshot(h),before);
  assert.equal(h.get('attachment-preview').textContent,preview);
  assert.equal(h.get('attachment-status').textContent,status);
  assert.equal(h.disk.stats.opens,0);
});
function editorWithIssue(){
  const state=fixture();
  state.assets[0].issues=[{id:'fixture-issue',text:'Fabricated activity',status:'open'}];
  return editor({state});
}
function resolveAndReopen(h){
  const before=JSON.stringify(h.c.assetDraftIssues);
  const button=action=>h.get('asset-issue-list').children[0].children.find(node=>node.dataset.issueAction===action);
  button('resolve').click();
  assert.equal(h.c.assetDraftIssues[0].status,'resolved');
  button('reopen').click();
  assert.equal(JSON.stringify(h.c.assetDraftIssues),before);
}
for(const rejects of [false,true]) test('Resolve/Reopen retires delayed chooser '+(rejects?'error':'success'),async()=>{
  const h=editorWithIssue(),read=deferred();
  h.open();
  const pending=h.choose(undefined,{read:()=>read.promise});
  resolveAndReopen(h);
  if(rejects)read.reject(Error('Obsolete fixture read failure'));
  else read.resolve(encoder.encode(note).buffer);
  await pending;
  assert.equal(h.get('attachment-preview').textContent,'');
  assert.equal(h.get('attachment-status').textContent,'');
  assert.equal(h.saved.writes,0);
  assert.equal(h.disk.stats.opens,0);
});
for(const [label,supersede] of [
  ['new comparison',h=>h.compare(undefined,{name:'latest.txt'})],
  ['chooser cancelled',h=>{h.action('Compare local file').click();h.get('attachment-compare-file').oncancel();}],
  ['empty selection',h=>{h.action('Compare local file').click();const input=h.get('attachment-compare-file');input.files=[];return input.onchange();}],
  ['close',h=>h.get('assets-close').click()],
  ['asset switch',h=>{h.get('asset-select').value='other-asset';h.get('asset-select').onchange();}],
  ['project switch',h=>{h.c.state=fixture('other-project');h.open();}],
  ['selection change',h=>{h.c.selectedRefs.add('fixture-selection');}],
  ['policy change',h=>{h.c.state.layers.base=false;}],
  ['equal-JSON Undo/Redo',h=>{const before=JSON.stringify(h.c.state);h.get('undo').click();h.get('redo').click();assert.equal(JSON.stringify(h.c.state),before);}],
  ['Resolve/Reopen',resolveAndReopen],
  ['asset import chooser',h=>h.get('asset-import').click()],
  ['new import preview',h=>h.choose(undefined,{name:'new-import.md'})],
  ['Save',save]
]) for(const phase of ['read','digest']) for(const rejects of [false,true]){
  test('comparison '+label+' supersedes '+phase+' '+(rejects?'failure':'success'),async()=>{
    const waiting=deferred(),started=deferred(),h=editorWithIssue();
    // Replace the VM crypto binding only for the first comparison digest.
    await attach(h);
    let holdDigest=phase==='digest';
    h.c.crypto={randomUUID:()=>webcrypto.randomUUID(),subtle:{async digest(...args){
      if(!holdDigest)return webcrypto.subtle.digest(...args);
      holdDigest=false;
      started.resolve();
      await waiting.promise;
      return webcrypto.subtle.digest(...args);
    }}};
    const bytes=encoder.encode(note);
    const pending=h.compare(bytes,{read:()=>phase==='read'?waiting.promise:Promise.resolve(bytes.buffer)});
    if(phase==='digest')await started.promise;
    assert.match(compareStatus(h),/^Checking/);
    await supersede(h);
    const status=compareStatus(h),preview=h.get('attachment-preview').textContent;
    if(label==='new comparison')assert.match(status,/^Matches recorded copy: latest\.txt/);
    else if(!['selection change','policy change'].includes(label))assert.equal(status,'');
    const before=snapshot(h),io=clone(h.disk.stats);
    if(rejects)waiting.reject(Error('Obsolete fixture failure'));
    else waiting.resolve(bytes.buffer);
    await pending;
    assert.equal(compareStatus(h),status);
    assert.equal(h.get('attachment-preview').textContent,preview);
    assert.equal(snapshot(h),before);
    assert.deepEqual(h.disk.stats,io);
  });
}
test('a current comparison digest failure gets a bounded message',async()=>{
  const h=editor();
  await attach(h);
  h.c.crypto={subtle:{async digest(){throw Error('private detail');}}};
  await h.compare();
  assert.match(compareStatus(h),/^Could not compare.*SHA-256 could not be computed/);
  assert.doesNotMatch(compareStatus(h),/private detail/);
});
test('Resolve/Reopen retires delayed Save before metadata commit',async()=>{
  const h=editorWithIssue(),request=deferred();
  h.open();
  await h.choose();
  h.disk.control.afterRequest=request.resolve;
  const before=snapshot(h),saving=save(h);
  const transaction=await request.promise;
  resolveAndReopen(h);
  transaction.finish();
  await saving;
  assert.equal(h.saved.writes,0);
  assert.equal(manifest(h),undefined);
  assert.equal(snapshot(h),before);
  assert.equal(h.get('attachment-preview').textContent,'');
  assert.equal(h.get('asset-message').textContent,'');
  assert.equal(savedFiles(h).size,1,'Completed byte write remains unreferenced');
});
test('hash and completed transaction each recheck exact intent',async()=>{
  const hash=deferred(),started=deferred();
  const h=editor({crypto:{randomUUID:()=>webcrypto.randomUUID(),subtle:{async digest(...args){started.resolve();await hash.promise;return webcrypto.subtle.digest(...args);}}}});
  h.open();
  const pending=h.choose();
  await started.promise;
  h.get('attachment-cancel').click();
  hash.resolve();
  await pending;
  assert.equal(h.get('attachment-preview').textContent,'');
  await h.choose();
  const request=deferred();
  h.disk.control.afterRequest=request.resolve;
  const saving=save(h);
  const transaction=await request.promise;
  await h.choose(encoder.encode('Latest'),{name:'latest.txt'});
  transaction.finish();
  await saving;
  assert.equal(h.saved.writes,0);
  assert.match(h.get('attachment-preview').textContent,/latest.txt/);
  assert.equal(savedFiles(h).size,1);
});
test('mixed editor and readonly recovery backups restore exact bytes and history through the project chooser',async()=>{
  const h=editor();
  await attach(h);
  h.get('attachment-kind').value='manual';
  await h.choose(encoder.encode('%PDF-1.7\n%%EOF\n'),{name:'fixture.pdf',type:'application/pdf',kind:'manual'});
  await save(h);
  const baseline=snapshot(h),writes=h.disk.stats.writes,creates=h.disk.stats.creates;
  await h.c.jsonExport();
  const r=recovery(h);
  assert.equal(await r.inspect(),true);
  assert.equal(await r.backup(),true);
  assert.equal(snapshot(h),baseline);
  assert.equal(h.disk.stats.writes,writes);
  assert.equal(h.disk.stats.creates,creates);
  for(const blob of [h.downloads[0].blob,r.downloads[0]]){
    const text=await blob.text(),data=JSON.parse(text);
    assert.equal(data.privateAttachmentBackupVersion,1);
    assert.equal(data.schemaVersion,undefined);
    assert.equal(data.project.privateAttachmentManifest,undefined);
    assert.equal(data.mediaSha256.length,3);
    const restored=editor({state:fixture('fresh-profile'),disk:storage(false)});
    await restored.importFile(text);
    assert.equal(restored.saved.writes,1,restored.get('message').textContent);
    assert.equal(restored.c.history.length,1);
    assert.deepEqual(clone(restored.c.state.changeLog),clone(h.c.state.changeLog));
    assert.deepEqual(clone(restored.c.state.comments),clone(h.c.state.comments));
    assert.deepEqual(clone(restored.c.state.assets),clone(h.c.state.assets));
    for(const [index,record] of manifest(restored).records.entries()){
      const prior=manifest(h).records[index];
      assert.notEqual(record.storageKey,prior.storageKey);
      assert.deepEqual(clone({...record,storageKey:prior.storageKey}),clone(prior));
      assert.deepEqual(savedFiles(restored).get(record.storageKey).bytes,savedFiles(h).get(prior.storageKey).bytes);
    }
    const media=restored.disk.databases.get(photoDB);
    assert.equal(media.get(restored.c.state.photos[0].assetKey),photo);
    assert.equal(media.get(restored.c.state.original.assetKey),pdf);
    assert.equal(media.get(restored.c.state.original.rasterKey),photo);
    restored.get('undo').click();
    assert.equal(restored.c.state.projectId,'fresh-profile');
    restored.get('redo').click();
    const reloaded=editor({state:JSON.parse(restored.saved.text),disk:restored.disk});
    reloaded.open();
    await reloaded.action('Inspect',0).click();
    assert.equal(reloaded.get('attachment-inspection').textContent,note);
    await reloaded.action('Inspect',1).click();
    assert.match(reloaded.get('attachment-inspection').textContent,/application\/pdf/);
    assert.doesNotMatch(reloaded.get('attachment-inspection').textContent,/%PDF/);
  }
});
for(const [label,policy,filtered=policy] of [
  ['both absent',{}],
  ['visibility absent',{hiddenBaseLayers:['fixture-hidden']}],
  ['hidden layers absent',{baseLayerVisibility:{'fixture-visible':true}}],
  ['explicit empty',{baseLayerVisibility:{},hiddenBaseLayers:[]}],
  ['valid nonempty',{baseLayerVisibility:{'fixture-visible':true,'fixture-hidden':false},hiddenBaseLayers:['fixture-hidden']}],
  ['mixed values filtered',{baseLayerVisibility:{kept:false,dropped:'false'},hiddenBaseLayers:['kept',42,null]},
    {baseLayerVisibility:{kept:false},hiddenBaseLayers:['kept']}],
  ['supplied fallback values',{baseLayerVisibility:null,hiddenBaseLayers:'fixture-hidden'},
    {baseLayerVisibility:{},hiddenBaseLayers:[]}]
]) test('restore visibility policy: '+label,async()=>{
  const state={...fixture(),measurementAnchors:[],measurementChains:[],openingBindings:[],
    measurementTolerancePercent:null,drawingStyle:{color:'#e55f39',width:4},
    layers:{base:true,furniture:true,markup:true,comments:true,photos:true,original:true},...policy};
  const source=editor({state});
  await attach(source);
  const exportBackup=async h=>{
    await h.c.jsonExport();
    assert.equal(h.downloads.length,1,h.get('message').textContent);
    return JSON.parse(await h.downloads[0].blob.text());
  };
  const backup=await exportBackup(source);
  const disk=storage(false),restored=editor({disk,state:fixture('restore-target')});
  const lastWrite=deferred();
  disk.control.afterRequest=transaction=>{
    if(disk.stats.writeAttempts===4)lastWrite.resolve(transaction);
    else transaction.finish();
  };
  const importing=restored.importFile(JSON.stringify(backup));
  const transaction=await Promise.race([
    lastWrite.promise,
    importing.then(()=>assert.fail(restored.get('message').textContent))
  ]);
  assert.equal(disk.stats.writes,3);
  assert.equal(restored.saved.writes,0,'Request success alone must leave metadata uncommitted');
  transaction.finish();
  await importing;
  assert.equal(disk.stats.writes,4);
  assert.equal(restored.saved.writes,1,restored.get('message').textContent);
  const saved=JSON.parse(restored.saved.text);
  assert.deepEqual(saved,clone(restored.c.state));
  const fields=['baseLayerVisibility','hiddenBaseLayers'];
  const assertPolicy=project=>{
    for(const key of fields){
      assert.equal(Object.hasOwn(project,key),Object.hasOwn(filtered,key),key+' own key');
      assert.deepEqual(project[key],filtered[key],key+' filtered value');
    }
  };
  assertPolicy(saved);
  const expectedPolicy={objectSettings:state.objectSettings,layers:state.layers,...filtered};
  assert.deepEqual(JSON.parse(restored.c.roomPolicySnapshot()),expectedPolicy);

  const expected=clone(backup);
  Object.assign(expected.project,filtered);
  const remap=(record,local,key)=>{
    assert.notEqual(record[key],local[key],key+' should be reallocated');
    record[key]=local[key];
  };
  remap(expected.project.photos[0],saved.photos[0],'assetKey');
  remap(expected.project.original,saved.original,'assetKey');
  remap(expected.project.original,saved.original,'rasterKey');
  remap(expected.privateAttachmentManifest.records[0],saved.privateAttachmentManifest.records[0],'storageKey');
  const assertExport=async h=>{
    const actual=await exportBackup(h);
    assertPolicy(actual.project);
    assert.equal(new Date(actual.project.exportedAt).toISOString(),actual.project.exportedAt);
    expected.project.exportedAt=actual.project.exportedAt;
    assert.deepEqual(actual,expected);
  };
  await assertExport(restored);
  const reloaded=editor({disk,saved:restored.saved,reload:true});
  assert.equal(reloaded.saved.writes,1,'Startup should retain saved metadata');
  assertPolicy(clone(reloaded.c.state));
  assert.deepEqual(JSON.parse(reloaded.c.roomPolicySnapshot()),expectedPolicy);
  await assertExport(reloaded);
});
test('fresh inspection/download/editor backup/recovery refuse same-size corruption and missing bytes',async()=>{
  const h=editor();
  await attach(h);
  const {storageKey}=manifest(h).records[0];
  const r=recovery(h);
  assert(await r.inspect());
  await h.action('Inspect').click();
  const stored=savedFiles(h).get(storageKey);
  stored.bytes=stored.bytes.slice();
  stored.bytes[0]^=1;
  await h.action('Download').click();
  assert.match(h.get('attachment-list').children[0].children[1].textContent,/SHA-256 mismatch/);
  await h.c.jsonExport();
  assert.match(h.get('message').textContent,/SHA-256 mismatch/);
  assert.equal(await r.backup(),false);
  assert.match(r.get('recovery-status').textContent,/SHA-256 mismatch/);
  assert.equal(await r.inspect(),false);
  assert.equal(h.downloads.length+r.downloads.length,0);
  savedFiles(h).delete(storageKey);
  await h.action('Inspect').click();
  assert.match(h.get('attachment-list').children[0].children[1].textContent,/missing/);
  h.disk.databases.delete(fileDB);
  const opens=h.disk.stats.opens,creates=h.disk.stats.creates;
  assert.equal(await r.inspect(),false);
  assert.equal(h.disk.stats.opens,opens);
  assert.equal(h.disk.stats.creates,creates);
});
test('restore rejects mixed namespaces, bad transport hashes, foreign owners and late malformed payload before any stage',async()=>{
  const h=editor();
  await attach(h);
  await h.choose(encoder.encode('Second'),{name:'second.txt'});
  await save(h);
  await h.c.jsonExport();
  const raw=await h.downloads[0].blob.text(),data=JSON.parse(raw);
  const cases=[
    [v=>{v.schemaVersion=1;},/fields/],
    [v=>{v.project.assetSchemaVersion=1;},/namespace/],
    [v=>{v.project.privateAttachmentManifest=v.privateAttachmentManifest;},/namespace/],
    [v=>{v.privateAttachmentBackupVersion=2;},/version/],
    [v=>{v.project.original.rasterDataUrl=undefined;},/missing/],
    [v=>{v.project.photos[0].dataUrl='data:image/png;base64,BAUG';},/media SHA-256/],
    [v=>{v.project.original.rasterDataUrl='data:image/png;base64,AB==';},/canonical/],
    [v=>{v.privateAttachmentManifest.records[1].projectId='foreign';},/ownership/],
    [v=>{v.attachmentBytes[1].base64='A===a';},/encoding/],
    [v=>{v.attachmentBytes[1].base64=btoa('Broken');},/SHA-256/],
    [v=>{v.attachmentBytes[1].id=v.attachmentBytes[0].id;},/Duplicate/]
  ];
  const reject=async(text,error)=>{
    const target=editor(),before=snapshot(target);
    await target.importFile(text);
    assert.match(target.get('message').textContent,error);
    assert.equal(snapshot(target),before);
    assert.equal(target.disk.stats.opens,0);
    assert.equal(target.disk.stats.writeAttempts,0);
  };
  for(const [alter,error] of cases){const candidate=clone(data);alter(candidate);await reject(JSON.stringify(candidate),error);}
  await reject(raw.replace('"privateAttachmentBackupVersion": 1','"privateAttachmentBackupVersion": 1,"privateAttachmentBackupVersion": 1'),/Duplicate fields/);
  await reject(JSON.stringify({...data.project,privateAttachmentManifest:data.privateAttachmentManifest}),/namespace/);
});
test('form limits and format checks reject before writes, including invalid UTF-8 and conflicting MIME',async()=>{
  const h=editor();
  h.open();
  for(const [bytes,options,error] of [
    [new Uint8Array(),{},/empty/],
    [Uint8Array.of(0xff),{},/UTF-8/],
    [encoder.encode(note),{name:'folder/name.md'},/basename/],
    [encoder.encode(note),{name:'note.html'},/basename/],
    [encoder.encode(note),{type:'text/html'},/conflicts/],
    [encoder.encode(note),{kind:''},/Choose Note or Manual/],
    [encoder.encode(note),{name:'note.pdf',type:'application/pdf'},/PDF header/],
    [encoder.encode(note),{size:256*1024+1,read(){assert.fail('Oversize file was read');}},/size limit/]
  ]){
    await h.choose(bytes,options);
    assert.match(h.get('attachment-status').textContent,error);
    assert.equal(h.get('attachment-preview').textContent,'');
  }
  assert.equal(h.disk.stats.opens,0);
  assert.equal(h.saved.writes,0);
});
test('the 65th project file rejects before reading and exactly 64 records survive backup',async()=>{
  const h=editor({state:{...fixture(),photos:[],original:null}});
  h.open();
  for(let i=0;i<64;i++){
    await h.choose(encoder.encode('a'),{name:'file-'+i+'.txt'});
    await save(h);
  }
  assert.equal(manifest(h).records.length,64);
  const before=snapshot(h);
  await h.compare(encoder.encode('a'),{row:63});
  assert.match(compareStatus(h),/^Matches recorded copy.*file-63/);
  await h.choose(undefined,{read(){assert.fail('Record cap must apply before read');}});
  assert.match(h.get('attachment-status').textContent,/Project attachment limit/);
  assert.equal(snapshot(h),before);
  await h.c.jsonExport();
  assert.equal(JSON.parse(await h.downloads[0].blob.text()).attachmentBytes.length,64);
});
test('a newer project chooser suppresses delayed preflight failure from the old chooser',async()=>{
  const source=editor();
  await attach(source);
  await source.c.jsonExport();
  const backup=await source.downloads[0].blob.text(),hash=deferred(),started=deferred();
  const target=editor({crypto:{randomUUID:()=>webcrypto.randomUUID(),subtle:{digest(){started.resolve();return hash.promise;}}}});
  const pending=target.importFile(backup);
  await started.promise;
  const legacy={...fixture('newer-project'),photos:[],original:null};
  await target.importFile(JSON.stringify(legacy));
  assert.equal(target.c.state.projectId,'newer-project');
  const before=snapshot(target),notice=target.get('message').textContent;
  hash.reject(Error('Obsolete preflight error'));
  await pending;
  assert.equal(snapshot(target),before);
  assert.equal(target.get('message').textContent,notice);
  assert.equal(target.disk.stats.opens,0);
});
test('same asset ID in another project never grants access to stored attachment bytes',async()=>{
  const h=editor();
  await attach(h);
  const {storageKey}=manifest(h).records[0],entry=savedFiles(h).get(storageKey);
  entry.projectId='other-project';
  await h.action('Inspect').click();
  assert.match(h.get('attachment-list').children[0].children[1].textContent,/ownership/);
  assert.equal(h.get('attachment-inspection').textContent,'');
  await h.action('Download').click();
  assert.equal(h.downloads.length,0);
  const r=recovery(h);
  assert.equal(await r.inspect(),false);
  assert.match(r.get('recovery-status').textContent,/ownership/);
});
test('attachment and full JSON boundaries count raw bytes and serialized Unicode code units',async()=>{
  const h=editor({state:{...fixture(),photos:[],original:null}});
  h.open();
  await h.choose(new Uint8Array(256*1024));
  await save(h);
  assert.equal(manifest(h).records[0].size,256*1024);
  const limit=8*1024**2;
  const bytes=new Uint8Array(limit);
  bytes.set(encoder.encode('%PDF-1.7\n'));
  // Two 8 MiB files exactly fill a separate project.
  const other=editor({state:{...fixture(),photos:[],original:null}});
  other.open();
  for(let i=0;i<2;i++){
    await other.choose(bytes,{name:'fixture.pdf',type:'application/pdf',kind:'manual'});
    await save(other);
  }
  assert.equal(manifest(other).records.length,2);
  await other.compare(bytes,{name:'renamed.pdf',type:'application/pdf',row:1});
  assert.match(compareStatus(other),/^Matches recorded copy/);
  await other.choose(undefined,{read(){assert.fail('Aggregate cap must apply before read');}});
  assert.match(other.get('attachment-status').textContent,/Project attachment limit/);
  const profile=h.c.PrivateAttachments;
  const minimal={...h.c.state,exportedAt:'2026-01-01T00:00:00.000Z'};
  const base=(await profile.backup(minimal)).length;
  minimal.note+='表'.repeat(80_000_000-base);
  let exact=await profile.backup(minimal);
  assert.equal(exact.length,80_000_000);
  assert.ok(Buffer.byteLength(exact)>80_000_000);
  exact=null;
  minimal.note+='表';
  await assert.rejects(profile.backup(minimal),/80 million/);
});
const filter=process.env.PRIVATE_ATTACHMENT_CASE;
let count=0;
for(const [name,run] of tests){
  if(filter&&!name.includes(filter))continue;
  try{await run();count++;}
  catch(error){console.error('FAIL '+name);throw error;}
}
assert.ok(count);
console.log('PASS: '+count+' private attachment production workflow cases.');

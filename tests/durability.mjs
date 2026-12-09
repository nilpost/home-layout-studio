import '../src/overlay-footprint.js';
import '../src/item-adjustments.js';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {webcrypto} from 'node:crypto';
import '../src/asset-records.js';
import '../src/measurement-anchors.js';
import '../src/measurement-chains.js';
import '../src/opening-bindings.js';
import '../src/layer-items.js';
import '../src/review-history.js';
import '../src/consistency-review.js';

// Real workflow functions; only browser storage, rendering and fabricated SVG input are stubbed.
const app=fs.readFileSync(new URL('../src/app.js',import.meta.url),'utf8');
const clone=v=>JSON.parse(JSON.stringify(v));
function code(name){const start=app.search(new RegExp('^(?:async )?function '+name+'\\(','m'));assert.ok(start>=0,'Missing '+name);const end=app.indexOf('\n',start),line=app.slice(start,end);return line.endsWith('{')?app.slice(start,app.indexOf('\n}',start)+2):line;}
function fixture(patch={}){return {schemaVersion:1,projectId:'project-a',stateToken:'token-a',name:'Fabricated project',revision:'v0',baseSvg:'<svg/>',viewBox:[0,0,100,100],items:[{id:'item-a',kind:'rect',x:0,y:0,w:10,h:10}],comments:[],photos:[],original:null,objectSettings:{},assets:[],consistencyReports:[],changeLog:[],note:'before',nextId:1,layers:{base:true,photos:true},...patch};}
function context(){
 const ui=new Map(),get=id=>{if(!ui.has(id))ui.set(id,{textContent:'',replaceChildren(){},value:''});return ui.get(id);};
 const storage={fail:false,text:JSON.stringify(fixture()),writes:0,attempts:0};
 const c=vm.createContext({KEY:'fabricated-key',state:fixture(),history:[],future:[fixture({note:'Existing redo'})],clone,crypto:webcrypto,Blob,Date,Set,Map,storageWriteFailed:false,$:get,localStorage:{setItem(_key,text){storage.attempts++;if(storage.fail){const error=new Error('Fabricated storage quota exceeded');error.name='QuotaExceededError';throw error;}storage.text=text;storage.writes++;}},AssetRecords,MeasurementAnchors,MeasurementChains,OpeningBindings,OverlayFootprint,ItemAdjustments,LayerItems,ReviewHistory,ConsistencyReview,OriginalOverlay:{validate(){}},validatePhotos(){},assertSourceLocks(){},render(){},cancelLandmarkMatch(){},chooseTool(){},reviewOptions(){},photoMode:false,selected:'item-a',selectedRefs:new Set(['item:item-a']),zoom:2,active:null,round:n=>n,confirm:()=>true,DOMParser:class{parseFromString(){return {}; }},editableNodes:()=>[{id:'stable'}],safeSVG:s=>s,sourceWithIds:s=>s,XMLSerializer:class{serializeToString=s=>s;},parseVB:()=>[0,0,100,100],normalizedLayers:l=>l,photoStore:async()=>{},fresh:()=>fixture({projectId:'project-new',stateToken:'token-new',note:'new project'}),report:()=>({segments:0,walls:0,fixtures:0,issues:[],unsupported:[],dimensionAudit:[]})});
 const removeBody=app.match(/\$\('original-remove'\)\.onclick=\(\)=>\{(.*?)\};/s)?.[1];assert.ok(removeBody,'Missing original remove handler');vm.runInContext('function removeOriginal(){'+removeBody+'}',c);
 c.recordChange=(...args)=>ReviewHistory.recordChange(c.state,...args);
 c.storage=storage;
 for(const name of ['notify','saveLocal','restoreSnapshot','remember','validProject','mutate','photoPointerUp','pointerUp','migrateObjectIds','sourceHash','reviewContext','runConsistencyReview','importJSON'])vm.runInContext(code(name),c);
 for(const name of ['undo','redo','new-project']){const body=app.match(new RegExp("\\$\\('"+name+"'\\)\\.onclick=\\(\\)=>\\{(.*?)\\};",'s'))?.[1];assert.ok(body,'Missing '+name+' handler');vm.runInContext('function '+(name==='new-project'?'newProject':name)+'(){'+body+'}',c);}
 return c;
}
function snapshot(c){return JSON.stringify({state:c.state,history:c.history,future:c.future});}
function disk(c){return JSON.parse(c.storage.text);}
const cases=[];function test(name,run){cases.push({name,run});}

function projectChooser(c){
 const start=app.indexOf("$('project-file').onchange=");
 const end=app.indexOf("$('load-svg').onclick=",start);
 assert.ok(start>=0&&end>start,'Missing project file control wiring');
 const generation=app.match(/^let projectImportGeneration=0;$/m)?.[0];
 assert.ok(generation,'Missing project import generation');
 vm.runInContext(generation+'\n'+code('readProjectFile')+'\n'+app.slice(start,end),c);
 const input=c.$('project-file');
 return read=>{
  input.files=[{text:read}];
  input.value='fabricated-backup.json';
  const pending=input.onchange();
  assert.equal(input.value,'','The same file can be selected again');
  return pending;
 };
}
function deferred(){
 let resolve,reject;
 const promise=new Promise((yes,no)=>{resolve=yes;reject=no;});
 return {promise,resolve,reject};
}
function importPhoto(id){
 return {id,name:'Fabricated photo',x:null,y:null,angle:0,fov:60,range:100,dataUrl:'data:image/png;base64,AA=='};
}

test('storage failure stays visible after unrelated notification, successful retry clears it',()=>{
 const c=context();c.storage.fail=true;c.state.layers.base=false;
 assert.equal(c.saveLocal(),false);c.notify('A separate informational message');assert.match(c.$('save-status').textContent,/not saved/i);assert.equal(c.storage.writes,0);
 c.storage.fail=false;assert.equal(c.saveLocal(),true);assert.deepEqual(disk(c).layers,clone(c.state.layers));assert.doesNotMatch(c.$('save-status').textContent,/not saved/i);
});

test('failed mutation preserves state, revision, token, undo and redo; retry commits exactly once',()=>{
 const c=context(),before=snapshot(c);c.storage.fail=true;
 assert.equal(c.mutate(()=>{c.state.note='candidate';}),false);assert.equal(snapshot(c),before);assert.equal(c.storage.writes,0);assert.equal(disk(c).note,'before');
 c.storage.fail=false;assert.equal(c.mutate(()=>{c.state.note='candidate';}),true);assert.equal(c.state.note,'candidate');assert.equal(c.state.revision,'v1');assert.notEqual(c.state.stateToken,'token-a');assert.deepEqual(disk(c),clone(c.state));assert.equal(c.history.length,1);assert.equal(c.future.length,0);assert.equal(c.storage.writes,1);
});

test('render failure after a committed mutation never rolls memory behind durable state',()=>{
 const c=context();c.render=()=>{throw Error('Fabricated render failure');};try{c.mutate(()=>{c.state.note='durable candidate';});}catch{}
 assert.equal(c.storage.writes,1);assert.equal(c.state.note,'durable candidate');assert.deepEqual(disk(c),clone(c.state));assert.equal(c.history.length,1);
});

test('failed project import keeps current project and stacks; retry saves the imported project',async()=>{
 const c=context(),before=snapshot(c),selection=c.selected,zoom=c.zoom;const incoming=fixture({projectId:'project-imported',stateToken:'token-imported',name:'Fabricated imported',note:'imported'});c.storage.fail=true;
 try{await c.importJSON(JSON.stringify(incoming));}catch{}
 assert.equal(snapshot(c),before);assert.equal(c.selected,selection);assert.equal(c.zoom,zoom);assert.equal(c.storage.writes,0);
 c.storage.fail=false;await c.importJSON(JSON.stringify(incoming));assert.equal(c.state.projectId,'project-imported');assert.deepEqual(disk(c),clone(c.state));assert.equal(c.history.length,1);assert.equal(c.future.length,0);assert.equal(c.storage.writes,1);
});

test('a slow older project file cannot overwrite a newer completed import',async()=>{
 const c=context(),choose=projectChooser(c),first=deferred();
 const stale=choose(()=>first.promise);
 await choose(async()=>JSON.stringify(fixture({note:'Second project'})));
 const after=snapshot(c);
 first.resolve(JSON.stringify(fixture({note:'First project'})));
 await stale;
 assert.equal(snapshot(c),after);
 assert.equal(disk(c).note,'Second project');
 assert.equal(c.storage.writes,1);
 assert.equal(c.history.length,1);
});

test('a newer read failure retires an older selection and owns the visible error',async()=>{
 const c=context(),choose=projectChooser(c),first=deferred(),before=snapshot(c);
 const stale=choose(()=>first.promise);
 await choose(async()=>{throw Error('Latest read failed');});
 first.resolve(JSON.stringify(fixture({note:'Older project'})));
 await stale;
 assert.equal(snapshot(c),before);
 assert.equal(c.storage.attempts,0);
 assert.equal(c.$('message').textContent,'Latest read failed');
});

test('an older read failure stays quiet after a newer project import',async()=>{
 const c=context(),choose=projectChooser(c),first=deferred();
 const stale=choose(()=>first.promise);
 await choose(async()=>JSON.stringify(fixture({note:'Current project'})));
 first.reject(Error('Obsolete read failed'));
 await stale;
 assert.equal(disk(c).note,'Current project');
 assert.equal(c.storage.writes,1);
 assert.equal(c.$('message').textContent,'Private project imported.');
});

test('a local edit on the same state object retires the delayed import before media staging',async()=>{
 const c=context(),choose=projectChooser(c),read=deferred(),initialState=c.state;
 let mediaWrites=0;
 c.photoStore=async()=>{mediaWrites++;};
 const pending=choose(()=>read.promise);
 assert.equal(c.mutate(()=>{c.state.note='Local edit';}),true);
 assert.equal(c.state,initialState);
 const after=snapshot(c);
 read.resolve(JSON.stringify(fixture({photos:[importPhoto('photo-a')]})));
 await pending;
 assert.equal(snapshot(c),after);
 assert.equal(disk(c).note,'Local edit');
 assert.equal(c.storage.writes,1);
 assert.equal(mediaWrites,0);
 assert.equal(c.$('message').textContent,'','Superseded import must leave newer feedback alone');
});

test('Undo and Redo returning to equal JSON still retire a delayed import',async()=>{
 const c=context(),choose=projectChooser(c),read=deferred();
 assert.equal(c.mutate(()=>{c.state.note='Edited before selection';}),true);
 const initialState=c.state,initialJson=JSON.stringify(initialState);
 const pending=choose(()=>read.promise);
 c.undo();
 c.redo();
 assert.equal(JSON.stringify(c.state),initialJson);
 assert.notEqual(c.state,initialState);
 const after=snapshot(c),writes=c.storage.writes;
 read.resolve(JSON.stringify(fixture({note:'Incoming project'})));
 await pending;
 assert.equal(snapshot(c),after);
 assert.equal(c.storage.writes,writes);
 assert.equal(c.$('message').textContent,'','Superseded import must leave newer feedback alone');
});

for(const outcome of ['completed','failed'])test('a superseded media write '+outcome+' without committing or staging more media',async()=>{
 const c=context(),choose=projectChooser(c),started=deferred(),media=deferred();
 let mediaWrites=0;
 c.photoStore=async()=>{
  mediaWrites++;
  started.resolve();
  return media.promise;
 };
 const first=choose(async()=>JSON.stringify(fixture({
  note:'First project',photos:[importPhoto('photo-a'),importPhoto('photo-b')]
 })));
 await started.promise;
 await choose(async()=>JSON.stringify(fixture({note:'Second project'})));
 const after=snapshot(c);
 if(outcome==='completed')media.resolve();
 else media.reject(Error('Obsolete media write failed'));
 await first;
 assert.equal(mediaWrites,1);
 assert.equal(snapshot(c),after);
 assert.equal(disk(c).note,'Second project');
 assert.equal(c.storage.writes,1);
 assert.equal(c.$('message').textContent,'Private project imported.');
});

test('a local edit during a media write stops further staging and preserves that edit',async()=>{
 const c=context(),choose=projectChooser(c),started=deferred(),media=deferred();
 let mediaWrites=0;
 c.photoStore=async()=>{
  mediaWrites++;
  started.resolve();
  return media.promise;
 };
 const pending=choose(async()=>JSON.stringify(fixture({photos:[importPhoto('photo-a'),importPhoto('photo-b')]})));
 await started.promise;
 assert.equal(c.mutate(()=>{c.state.note='Local edit during media staging';}),true);
 const after=snapshot(c);
 media.resolve();
 await pending;
 assert.equal(mediaWrites,1);
 assert.equal(snapshot(c),after);
 assert.equal(disk(c).note,'Local edit during media staging');
 assert.equal(c.storage.writes,1);
 assert.equal(c.$('message').textContent,'','Superseded import must leave newer feedback alone');
});

test('a layer toggle during media staging prevents commit even without a new state token',async()=>{
 const c=context(),choose=projectChooser(c),started=deferred(),media=deferred();
 c.photoStore=async()=>{started.resolve();return media.promise;};
 const pending=choose(async()=>JSON.stringify(fixture({photos:[importPhoto('photo-a')]})));
 await started.promise;
 const token=c.state.stateToken;
 c.state.layers.base=false;
 assert.equal(c.saveLocal(),true);
 assert.equal(c.state.stateToken,token);
 const after=snapshot(c);
 media.resolve();
 await pending;
 assert.equal(snapshot(c),after);
 assert.equal(disk(c).layers.base,false);
 assert.equal(c.storage.writes,1);
 assert.equal(c.$('message').textContent,'','Superseded import must leave newer feedback alone');
});

for(const name of ['undo','redo'])test('failed '+name+' preserves state and both stacks, including report merge targets',()=>{
 const c=context(),R=ConsistencyReview;const first=R.createReport({projectId:'project-a',stateToken:'token-a',revision:'v0',sourceHash:'source',runAt:'2026-01-01T00:00:00.000Z'}),later=R.createReport({projectId:'project-a',stateToken:'token-b',revision:'v1',sourceHash:'source',runAt:'2026-01-01T00:00:01.000Z'});
 c.state.consistencyReports=[first,later];const target=fixture({note:name+' target',consistencyReports:[first]});c.history=name==='undo'?[target]:[];c.future=name==='redo'?[target]:[];const before=snapshot(c);c.storage.fail=true;
 c[name]();assert.equal(snapshot(c),before);assert.equal(c.storage.writes,0);
 c.storage.fail=false;c[name]();assert.equal(c.state.note,name+' target');assert.equal(c.state.consistencyReports.length,2);assert.deepEqual(disk(c),clone(c.state));assert.equal(c.storage.writes,1);assert.equal(name==='undo'?c.history.length:c.future.length,0);assert.equal(name==='undo'?c.future.length:c.history.length,1);
});

test('failed overlay drag restores the original item without stack or token drift',()=>{
 const c=context(),before=snapshot(c),original=clone(c.state.items[0]);c.storage.fail=true;c.state.items[0].x=25;c.active={type:'move',id:'item-a',original,changed:true};c.pointerUp({});
 assert.equal(snapshot(c),before);assert.equal(c.storage.writes,0);
 c.storage.fail=false;c.state.items[0].x=25;c.active={type:'move',id:'item-a',original,changed:true};c.pointerUp({});assert.equal(c.state.items[0].x,25);assert.equal(c.history[0].items[0].x,0);assert.deepEqual(disk(c),clone(c.state));assert.equal(c.storage.writes,1);
});

test('failed photo drag restores original pose; successful retry is undoable',()=>{
 const c=context();c.state.photos=[{id:'photo-a',assetKey:'asset-a',name:'Fabricated photo',x:0,y:0,angle:0,fov:60,range:100,note:''}];const before=snapshot(c),original=clone(c.state.photos[0]);c.storage.fail=true;c.state.photos[0].x=25;c.active={type:'photoMove',id:'photo-a',original,changed:true};c.photoPointerUp({});
 assert.equal(snapshot(c),before);assert.equal(c.storage.writes,0);
 c.storage.fail=false;c.state.photos[0].x=25;c.active={type:'photoMove',id:'photo-a',original,changed:true};c.photoPointerUp({});assert.equal(c.state.photos[0].x,25);assert.equal(c.history[0].photos[0].x,0);assert.deepEqual(disk(c),clone(c.state));assert.equal(c.storage.writes,1);
});

test('failed legacy identity migration preserves source and audit history',()=>{
 const c=context();c.editableNodes=()=>[{}];c.sourceWithIds=()=>'<svg id="migrated"/>';const before=snapshot(c);c.storage.fail=true;
 c.migrateObjectIds();assert.equal(snapshot(c),before);assert.equal(c.storage.writes,0);
 c.storage.fail=false;c.migrateObjectIds();assert.equal(c.state.baseSvg,'<svg id="migrated"/>');assert.equal(c.state.changeLog.length,1);assert.deepEqual(disk(c),clone(c.state));assert.equal(c.history.length,1);assert.equal(c.future.length,0);
});

test('failed project reset retains the current project and stacks',()=>{
 const c=context(),before=snapshot(c),selection=c.selected;c.storage.fail=true;c.newProject();assert.equal(snapshot(c),before);assert.equal(c.selected,selection);assert.equal(c.storage.writes,0);
 c.storage.fail=false;c.newProject();assert.equal(c.state.projectId,'project-new');assert.deepEqual(disk(c),clone(c.state));assert.equal(c.history.length,1);assert.equal(c.future.length,0);
});

test('failed review recording keeps earlier runs and returns false; retry saves without geometry revision',()=>{
 const c=context(),before=snapshot(c);c.storage.fail=true;assert.equal(c.runConsistencyReview(),false);assert.equal(snapshot(c),before);assert.equal(c.storage.writes,0);
 c.storage.fail=false;assert.equal(c.runConsistencyReview(),true);assert.equal(c.state.consistencyReports.length,1);assert.equal(c.state.revision,'v0');assert.equal(c.state.stateToken,'token-a');assert.deepEqual(disk(c),clone(c.state));assert.equal(c.history.length,0);assert.equal(c.future.length,1);
});

function originalContext(){const c=context();c.state.original={name:'Fabricated source.pdf',kind:'pdf',assetKey:'fabricated-source',rasterKey:'fabricated-preview',x:1,y:2,w:100,h:80,rotation:0,opacity:.5,page:1,pageCount:1};c.storage.text=JSON.stringify(c.state);c.tool='original';c.chooseTool=value=>{c.tool=value;};return c;}
test('failed original removal preserves error and tool; retry commits once and UndoRedo retain reference',()=>{
 const c=originalContext(),before=snapshot(c),original=clone(c.state.original),diskBefore=c.storage.text;c.storage.fail=true;c.removeOriginal();
 assert.equal(snapshot(c),before);assert.equal(c.storage.text,diskBefore);assert.equal(c.tool,'original');assert.equal(c.storage.writes,0);assert.match(c.$('message').textContent,/storage is unavailable/i);assert.match(c.$('save-status').textContent,/not saved/i);assert.doesNotMatch(c.$('message').textContent,/removed|Undo restores/i);
 c.storage.fail=false;c.removeOriginal();assert.equal(c.state.original,null);assert.equal(c.tool,'select');assert.equal(c.storage.writes,1);assert.equal(c.history.length,1);assert.equal(c.future.length,0);assert.equal(c.state.revision,'v1');assert.deepEqual(disk(c),clone(c.state));assert.match(c.$('message').textContent,/reference removed/i);c.undo();assert.deepEqual(clone(c.state.original),original);c.redo();assert.equal(c.state.original,null);assert.equal(c.storage.writes,3);
});
test('locked original removal preserves rejection without success or tool switch',()=>{
 const c=originalContext();c.state.objectSettings={'original:reference':{locked:true}};const before=snapshot(c);c.removeOriginal();assert.equal(snapshot(c),before);assert.equal(c.tool,'original');assert.equal(c.storage.attempts,0);assert.match(c.$('message').textContent,/Locked item/i);assert.doesNotMatch(c.$('message').textContent,/removed|Undo restores/i);
});
test('validation rejection in original removal retains message and state',()=>{
 const c=originalContext(),before=snapshot(c);c.validProject=()=>{throw Error('Fabricated validation rejected removal');};c.removeOriginal();assert.equal(snapshot(c),before);assert.equal(c.tool,'original');assert.equal(c.storage.attempts,0);assert.match(c.$('message').textContent,/validation rejected/i);assert.doesNotMatch(c.$('message').textContent,/reference removed/i);
});
test('original removal without a reference is inert',()=>{
 const c=context(),before=snapshot(c);let switched=false;c.chooseTool=()=>{switched=true;};c.removeOriginal();assert.equal(snapshot(c),before);assert.equal(c.storage.attempts,0);assert.equal(switched,false);assert.equal(c.$('message').textContent,'');
});

const failures=[];for(const {name,run}of cases){try{await run();}catch(error){failures.push(name);console.error('FAIL: '+name+'\n'+error.stack);}}
assert.equal(failures.length,0,failures.length+' durability regression(s) failed: '+failures.join('; '));
console.log('PASS: storage failure rollback/retry for edits, imports, history, drags, migration/reset and reviews; sticky unsaved status and post-commit rendering integrity.');

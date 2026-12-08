import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {webcrypto} from 'node:crypto';

// Production handlers and validators in one realm; synthetic state only. DOM,
// SVG primitives, storage and review rendering are explicit browser substitutes.
// Native file selection, event dispatch and persistence require browser acceptance.
const app=fs.readFileSync(new URL('../src/app.js',import.meta.url),'utf8');
const html=fs.readFileSync(new URL('../index.html',import.meta.url),'utf8');
const names=['overlay-footprint','item-adjustments','layer-items','review-history','original-overlay','asset-records','measurement-anchors','measurement-chains','opening-bindings','consistency-review','correction-contract','correction-operations'];
function code(name){const start=app.search(new RegExp('^(?:async )?function '+name+'\\(','m'));assert(start>=0,'Missing production '+name);const end=app.indexOf('\n',start),line=app.slice(start,end);return line.endsWith('{')?app.slice(start,app.indexOf('\n}',start)+2):line;}
class Element{
 constructor(tag='div'){this.tag=tag;this.localName=tag;this.children=[];this.attrs={};this.events={};this.value='';this.textContent='';this.open=false;this.disabled=false;this.checked=false;}
 set innerHTML(_value){throw Error('Unsafe imported HTML rendering');}
 append(...nodes){this.children.push(...nodes);}replaceChildren(...nodes){this.children=nodes;}setAttribute(key,value){this.attrs[key]=String(value);}getAttribute(key){return this.attrs[key]??null;}
 cloneNode(deep){const node=new Element(this.tag);node.attrs={...this.attrs};node.textContent=this.textContent;if(deep)node.children=this.children.map(child=>child.cloneNode(true));return node;}
 addEventListener(name,fn){const previous=this.events[name];this.events[name]=(event={})=>{previous?.(event);fn(event);};}showModal(){this.open=true;}close(){this.open=false;this.events.close?.();}querySelectorAll(){return this.inputs||[];}
 focus(){this.focused=true;}
 get valueAsNumber(){return this.value.trim()===''?NaN:Number(this.value);}
 get validity(){return {badInput:this.badInput===true};}
 click(){if(!this.disabled)return this.onclick?.();}
}
function harness(){
 const ui=new Map(),get=id=>{if(!ui.has(id))ui.set(id,new Element());return ui.get(id);},storage={fail:false,attempts:0,writes:0,text:''},metrics={reviewRuns:0,sourceOpens:0,sourceChecks:0};
 let c;
 c=vm.createContext({crypto:webcrypto,URL,NS:'http://www.w3.org/2000/svg',$:get,document:{createElement:tag=>new Element(tag),createElementNS:(_ns,tag)=>new Element(tag)},
  localStorage:{setItem(_key,value){storage.attempts++;if(storage.fail||storage.attempts===storage.failAt)throw Error('Synthetic storage failure');storage.writes++;storage.text=value;}},
  render(){vm.runInContext('cancelItemPreview()',c);},
  reviewOptions(){metrics.reviewRuns++;if(metrics.failReviewDisplay)throw Error('Synthetic review display exception');},
  inventory(){return vm.runInContext('state.items.map(item=>({ref:"item:"+item.id}))',c);},
  openSource(){metrics.sourceOpens++;get('source-dialog').showModal();},checkSource(){metrics.sourceChecks++;},
 });
 for(const name of names)vm.runInContext(fs.readFileSync(new URL('../src/'+name+'.js',import.meta.url),'utf8'),c);
 c.metrics=metrics;
 const functions=['make','notify','saveLocal','restoreSnapshot','validProject','mutate','sourceHash','reviewContext','recordChange','validatePhotos','assertSourceLocks','cancelLandmarkMatch','cancelItemPreview','overlayRotationTransform','paintNode','drawItemPreview','overlayOperationContext','clearOverlayOperationReview','drawOverlayOperationDiagram','renderOverlayOperationFields','reviewOverlayOperation','applyOverlayOperation','sourceOperationReadOnly','revokeCorrectionApprovals','reviewImportedCorrection','wireOverlayOperations','localOverlayLabels','assertLocalOverlayBinding','openLocalOverlayDraft','previewLocalOverlayDraft','wireLocalOverlayDraft','beginManualCorrectionReview','cancelCorrectionReview','readCorrectionFile','wireCorrectionImport','roomPolicySnapshot','ownCorrectionDialog','closeCorrectionDialog','correctionDialogEventCurrent','runConsistencyReview'];
 for(const name of functions)vm.runInContext(code(name),c);
 vm.runInContext(`
 function report(){return {segments:1,walls:1,fixtures:1,issues:[{code:'scale-unverified',ids:[]}],unsupported:['Synthetic unsupported geometry']};}
 const KEY='synthetic-operation-key'; const clone=o=>JSON.parse(JSON.stringify(o));
 const correctionDialogOwners=new Map(),correctionCloseQueues=new Map(),correctionCloseEvents=new WeakMap();
 let selectedRefs=new Set(),selected='target',localOverlayDraft=null;
 let correctionReadGeneration=0,revokingCorrectionApprovals=false,sourceJunctionImport=null,pathJunctionImport=null;let pendingOverlayOperation=null,selectionProposal=null,groupTranslationProposal=null,groupScaleProposal=null,groupRotationProposal=null,canvasScaleGesture=null,landmarkMatch=null,history=[],future=[],storageWriteFailed=false;
 let state={schemaVersion:1,projectId:'synthetic-project',stateToken:'synthetic-state',revision:'v3',name:'Synthetic operation workflow',baseSvg:'<svg xmlns="http://www.w3.org/2000/svg"><line id="wall" x1="0" y1="0" x2="80" y2="0"/></svg>',viewBox:[0,0,100,100],items:[{id:'target',kind:'furniture',x:10,y:20,w:30,h:40,label:'<img onerror=synthetic>',metadata:{retained:[1,2]}},{id:'sibling',kind:'rect',x:2,y:3,w:4,h:5}],comments:[{id:'comment-a',n:1,x:1,y:2,text:'Synthetic comment',status:'open',history:[]}],photos:[{id:'photo-a',name:'Synthetic media metadata',assetKey:'photo-key',x:null,y:null,angle:0,fov:60,range:100,note:'Preserve synthetic metadata'}],original:null,assets:[],objectSettings:{'item:sibling':{locked:true}},consistencyReports:[],changeLog:[],measurementAnchors:[],measurementChains:[],openingBindings:[],measurementTolerancePercent:null,note:'Synthetic project note',nextId:9,calibration:null,drawingStyle:{color:'#123456',width:4},layers:{base:true,furniture:true,markup:true,comments:true,photos:true}};
 function request(patch={x:12.125,y:-3.5}){return {operationContractVersion:1,operation:'adjust-single-overlay',projectId:state.projectId,stateToken:state.stateToken,baseRevision:state.revision,baseSourceHash:sourceHash(state.baseSvg),targetRef:'item:target',patch,provider:'Codex <synthetic>'};}
 function importRequest(){reviewImportedCorrection(JSON.stringify(request()));}
 validProject(state);history=[clone(state)];future=[clone(state)];wireOverlayOperations();wireLocalOverlayDraft();wireCorrectionImport();
 `,c);
 for(const name of ['undo','redo']){const body=app.match(new RegExp("\\$\\('"+name+"'\\)\\.onclick=\\(\\)=>\\{(.*?)\\};",'s'))?.[1];assert(body);vm.runInContext('function '+name+'(){'+body+'}',c);}
 vm.runInContext("const realConsistencyReview=runConsistencyReview; function syntheticReview(){metrics.reviewRuns++;$('message').textContent='Synthetic review unavailable';return false;} runConsistencyReview=syntheticReview;",c);
 get('overlay-operation-apply').disabled=true;
 storage.text=vm.runInContext('JSON.stringify(state)',c);
 return {run:source=>vm.runInContext(source,c),ui,storage,metrics,get};
}
const plain=value=>JSON.parse(JSON.stringify(value));
const snap=h=>h.run('JSON.stringify({state,history,future})');
const cases=[];const test=(name,run)=>cases.push({name,run});

test('import previews detached exact item without mutation; explicit apply and actual Undo/Redo preserve state',()=>{
 const h=harness(),before=snap(h),prior=plain(h.run('state'));h.run('importRequest()');assert.equal(snap(h),before);assert.equal(h.storage.attempts,0);assert.equal(h.get('overlay-operation-dialog').open,true);assert.equal(h.get('overlay-operation-apply').disabled,false);
 assert.equal(h.get('overlay-operation-before').textContent,JSON.stringify(prior.items[0],null,2));assert(h.get('overlay-operation-before').textContent.includes('<img onerror=synthetic>'));assert(h.get('overlay-operation-target').textContent.includes('Provider label (unverified)'));assert(h.get('preview-layer').children.length>0);assert(h.run('pendingOverlayOperation.request!==pendingOverlayOperation.review.request'));
 assert.equal(h.run('applyOverlayOperation()'),true);const after=plain(h.run('state'));assert.equal(after.revision,'v4');assert.notEqual(after.stateToken,prior.stateToken);assert.deepEqual(after.items[0],{...prior.items[0],x:12.125,y:-3.5});assert.deepEqual({...after,items:prior.items,revision:prior.revision,stateToken:prior.stateToken,changeLog:prior.changeLog},prior);assert.equal(after.changeLog.length,1);assert.equal(after.changeLog[0].changes.length,1);assert.equal(after.changeLog[0].type,'item-adjustment');assert.deepEqual(after.changeLog[0].commentIds,[]);assert.equal(h.run('history.length'),2);assert.equal(h.run('future.length'),0);assert.equal(h.storage.writes,1);assert.deepEqual(JSON.parse(h.storage.text),after);assert.equal(h.metrics.reviewRuns,1);assert.equal(h.get('overlay-operation-dialog').open,false);assert.equal(h.get('preview-layer').children.length,0);assert.equal(h.run('pendingOverlayOperation'),null);
 h.run('undo()');assert.deepEqual(plain(h.run('state')),prior);h.run('redo()');assert.deepEqual(plain(h.run('state')),after);const committed=snap(h);assert.equal(h.run('applyOverlayOperation()'),false);assert.equal(snap(h),committed);
});
for(const [name,change]of [['project','state.projectId="other"'],['state','state.stateToken="other"'],['revision','state.revision="v4"'],['source','state.baseSvg+="<!-- synthetic changed -->"'],['target','state.items[0].metadata.retained[0]=99'],['removed target','state.items.shift()'],['locked','state.objectSettings["item:target"]={locked:true}'],['hidden','state.objectSettings["item:target"]={hidden:true}'],['hidden layer','state.layers.furniture=false'],['calibration','state.calibration={drawingUnits:1,realMillimetres:2,status:"manual"}'],['tampered review','pendingOverlayOperation.review.proposal.after.x=90']])test(name+' changes after preview reject before writes',()=>{
 const h=harness();h.run('importRequest();'+change);const before=snap(h);assert.equal(h.run('applyOverlayOperation()'),false);assert.equal(snap(h),before);assert.equal(h.storage.attempts,0);assert.equal(h.metrics.reviewRuns,0);assert.equal(h.get('overlay-operation-apply').disabled,true);assert.equal(h.run('pendingOverlayOperation'),null);assert.equal(h.get('preview-layer').children.length,0);
});
for(const [name,action]of [['Cancel','$("overlay-operation-cancel").click()'],['Escape cancel event','$("overlay-operation-dialog").events.cancel()'],['close event','$("overlay-operation-dialog").close()'],['render invalidation','cancelItemPreview()']])test(name+' removes approval and preview without writes',()=>{
 const h=harness();h.run('importRequest()');const before=snap(h);h.run(action);assert.equal(snap(h),before);assert.equal(h.run('pendingOverlayOperation'),null);assert.equal(h.get('overlay-operation-apply').disabled,true);assert.equal(h.get('preview-layer').children.length,0);assert.equal(h.storage.attempts,0);assert.equal(h.run('applyOverlayOperation()'),false);assert.equal(snap(h),before);
});
for(const [name,payload]of [['invalid JSON','"{"'],['invalid discriminator','JSON.stringify({...request(),operationContractVersion:null,contractVersion:1,newBaseSvg:state.baseSvg})'],['unsupported version','JSON.stringify({...request(),operationContractVersion:2})'],['mixed namespace','JSON.stringify({...request(),contractVersion:1,newBaseSvg:state.baseSvg})'],['label patch','JSON.stringify(request({label:"not allowed"}))'],['unknown field','JSON.stringify({...request(),extra:true})']])test(name+' clears earlier approval without v1 fallback',()=>{
 const h=harness();h.run('importRequest()');const before=snap(h);h.run('reviewImportedCorrection('+payload+')');assert.equal(snap(h),before);assert.equal(h.run('pendingOverlayOperation'),null);assert.equal(h.get('overlay-operation-apply').disabled,true);assert.equal(h.metrics.sourceOpens,0);assert.equal(h.storage.attempts,0);assert.equal(h.get('preview-layer').children.length,0);
});
test('failed storage keeps exact state/stacks, offers rechecked explicit retry and commits once',()=>{
 const h=harness();h.run('importRequest()');const before=snap(h),saved=h.storage.text;h.storage.fail=true;assert.equal(h.run('applyOverlayOperation()'),false);assert.equal(snap(h),before);assert.equal(h.storage.text,saved);assert.equal(h.storage.attempts,1);assert.equal(h.storage.writes,0);assert.equal(h.get('overlay-operation-apply').disabled,false);assert(h.run('!!pendingOverlayOperation'));assert.match(h.get('overlay-operation-status').textContent,/No operation was saved.*Retry Apply/);assert.equal(h.metrics.reviewRuns,0);
 h.storage.fail=false;assert.equal(h.run('applyOverlayOperation()'),true);assert.equal(h.storage.writes,1);assert.equal(h.storage.attempts,2);assert.equal(h.run('state.changeLog.length'),1);assert.equal(h.run('history.length'),2);assert.equal(h.metrics.reviewRuns,1);assert.equal(h.run('applyOverlayOperation()'),false);assert.equal(h.storage.attempts,2);
});
test('actual audit limit rolls back without writing or consuming history',()=>{
 const h=harness();h.run('state.changeLog=Array.from({length:2000},(_,i)=>({id:"seed-"+i,type:"synthetic",revision:"v3",recordedAt:"2026-01-01T00:00:00Z",summary:"Synthetic record",commentIds:[],changes:[]}));importRequest()');const before=snap(h);assert.equal(h.run('applyOverlayOperation()'),false);assert.equal(snap(h),before);assert.equal(h.storage.attempts,0);assert.match(h.get('overlay-operation-status').textContent,/2,000/);
});
test('source correction v1 still opens existing source review with comment choices and summary',()=>{
 const h=harness();h.get('source-comments').inputs=[{value:'comment-a',checked:false},{value:'synthetic-other',checked:true}];h.run('importRequest()');const before=snap(h);h.run('reviewImportedCorrection(JSON.stringify({contractVersion:1,projectId:state.projectId,stateToken:state.stateToken,baseRevision:state.revision,baseSourceHash:sourceHash(state.baseSvg),newBaseSvg:"<svg/>",resolvedCommentIds:["comment-a"],changeSummary:"Synthetic source proposal"}))');assert.equal(snap(h),before);assert.equal(h.metrics.sourceOpens,1);assert.equal(h.metrics.sourceChecks,1);assert.equal(h.get('source-text').value,'<svg/>');assert.equal(h.get('source-summary').value,'Synthetic source proposal');assert.deepEqual(h.get('source-comments').inputs.map(input=>input.checked),[true,false]);assert.equal(h.run('pendingOverlayOperation'),null);assert.equal(h.storage.attempts,0);
});
test('runtime loading, file input and handoff guidance expose separate manual operation namespace',()=>{
 assert(html.indexOf('src/correction-operations.js')>html.indexOf('src/item-adjustments.js'));assert(html.indexOf('src/correction-operations.js')<html.indexOf('src/app.js'));
 assert(app.includes("$('correction-file').onchange=()=>readCorrectionFile($('correction-file'))"));assert(code('wire').includes('wireOverlayOperations();'));assert(code('wire').includes('wireLocalOverlayDraft();'));assert(code('handoff').includes('separate operationContractVersion 1 namespace'));assert(code('handoff').includes('furniture/rect x,y,w,h; arrow x,y,x2,y2; paint x,y'));
 const h=harness();assert.deepEqual(plain(h.run('CorrectionContract.CAPABILITIES.operations')),['replace-base-svg','resolve-existing-comments']);assert.equal(h.run('CorrectionContract.VERSION'),1);
});
for(const [name,item,patch]of [
 ['rotated furniture',{id:'target',kind:'furniture',x:-10,y:-20,w:30,h:40,label:'Synthetic rotated item',rotationVersion:1,rotation:45},{x:20,h:25}],
 ['box',{id:'target',kind:'rect',x:-50,y:40,w:20,h:30},{w:40}],
 ['reversed vertical arrow',{id:'target',kind:'arrow',x:10,y:20,x2:10,y2:-40},{y2:-80}],
 ['paint',{id:'target',kind:'paint',x:-20,y:10,points:[[0,0],[30,40],[-5,5]],width:20,color:'#123456'},{x:25}]
])test(name+' has finite before/after diagram and named numeric changes',()=>{
 const h=harness();h.run('state.items[0]='+JSON.stringify(item)+';reviewImportedCorrection(JSON.stringify(request('+JSON.stringify(patch)+')))');assert(h.run('!!pendingOverlayOperation'));const nodes=h.get('overlay-operation-diagram').children;assert(nodes.some(node=>node.getAttribute('data-operation-phase')==='before'));assert(nodes.some(node=>node.getAttribute('data-operation-phase')==='after'));const bounds=h.get('overlay-operation-diagram').getAttribute('viewBox').split(' ').map(Number);assert(bounds.every(Number.isFinite));assert(bounds[2]>0&&bounds[3]>0);assert.equal(h.get('overlay-operation-fields').children.length,Object.keys(patch).length);assert.equal(h.storage.attempts,0);assert.equal(h.run('applyOverlayOperation()'),true);assert.deepEqual(plain(h.run('state.items[0]')),{...item,...patch});
});
test('replacement import and delayed close from an older review cannot clear the new review',()=>{
 const h=harness();h.run('importRequest();reviewImportedCorrection(JSON.stringify(request({x:55})))');assert.equal(h.run('pendingOverlayOperation.review.proposal.after.x'),55);assert.equal(h.get('overlay-operation-dialog').open,true);
 h.get('overlay-operation-dialog').events.close();assert.equal(h.run('pendingOverlayOperation.review.proposal.after.x'),55);assert.equal(h.get('overlay-operation-apply').disabled,false);
 const rows=h.get('overlay-operation-fields').children;assert.equal(rows.length,1);assert.deepEqual(rows[0].children.map(cell=>cell.textContent),['Position X','10','55']);const nodes=h.get('overlay-operation-diagram').children;assert(nodes.some(node=>node.getAttribute('data-operation-phase')==='before'));assert(nodes.some(node=>node.getAttribute('data-operation-phase')==='after'));const bounds=h.get('overlay-operation-diagram').getAttribute('viewBox').split(' ').map(Number);assert(bounds.every(Number.isFinite));assert(bounds[2]>0&&bounds[3]>0);
 h.get('overlay-operation-dialog').close();assert.equal(h.run('pendingOverlayOperation'),null);
});
const localStatus=h=>h.get('local-operation-status').textContent;
function openLocal(h){
 h.run('selectedRefs=new Set(["item:target"])');
 h.get('open-local-operation').click();
 assert.equal(h.get('local-operation-panel').hidden,false,localStatus(h));
}
function localInput(h,key){return h.run('localOverlayDraft.inputs.find(([key])=>key==='+JSON.stringify(key)+')[1]');}
function previewLocal(h){
 localInput(h,'x').value='0';localInput(h,'y').value='12.125';
 h.get('preview-local-operation').click();
 assert.equal(h.get('overlay-operation-dialog').open,true,localStatus(h));
 assert.equal(h.get('overlay-operation-apply').disabled,false);
}
function noLocalWrite(h,before,saved,attempts=0){
 assert.equal(snap(h),before);assert.equal(h.storage.text,saved);assert.equal(h.storage.attempts,attempts);
 assert.equal(h.get('overlay-operation-apply').disabled,true);
 assert.equal(h.run('pendingOverlayOperation'),null);
}
test('local exact zero and decimal preview, cancel, commit once and Undo/Redo',()=>{
 const h=harness();h.run('state.items[0].kind="rect"');
 const before=snap(h),saved=h.storage.text,prior=plain(h.run('state'));
 openLocal(h);
 assert.match(h.get('local-operation-target').textContent,/item:target/);
 assert.equal(localInput(h,'x').focused,true);
 previewLocal(h);
 assert(h.get('overlay-operation-cancel').focused);
 assert.deepEqual(h.get('overlay-operation-fields').children.map(row=>row.children.map(cell=>cell.textContent)),[['Position X','10','0'],['Position Y','20','12.125']]);
 assert.match(h.get('overlay-operation-status').textContent,/Drawing units.*uncalibrated/);
 h.get('overlay-operation-cancel').click();noLocalWrite(h,before,saved);assert.match(localStatus(h),/cancelled/);
 previewLocal(h);assert.equal(h.get('overlay-operation-apply').click(),true);
 const after=plain(h.run('state'));
 assert.deepEqual(after.items[0],{...prior.items[0],x:0,y:12.125});
 assert.deepEqual({...after,items:prior.items,revision:prior.revision,stateToken:prior.stateToken,changeLog:prior.changeLog},prior);
 assert.equal(after.revision,'v4');assert.notEqual(after.stateToken,prior.stateToken);
 assert.equal(after.changeLog.length,1);assert.equal(after.changeLog[0].summary,'Adjusted overlay from a reviewed local operation.');
 const [change]=after.changeLog[0].changes;
 assert.deepEqual(JSON.parse(change.before),prior.items[0]);assert.deepEqual(JSON.parse(change.after),after.items[0]);
 assert.equal(h.run('history.length'),2);assert.equal(h.storage.writes,1);
 assert.match(localStatus(h),/applied.*consistency review failed/);
 h.get('overlay-operation-apply').click();assert.equal(h.storage.writes,1);
 h.run('undo()');assert.deepEqual(plain(h.run('state')),prior);
 h.run('redo()');assert.deepEqual(plain(h.run('state')),after);
});
for(const [name,setup,reason]of [
 ['no selection','',/exactly one/],
 ['multiple','selectedRefs=new Set(["item:target","item:sibling"])',/exactly one/],
 ['mixed','selectedRefs=new Set(["item:target","comment:comment-a"])',/exactly one/],
 ['non-overlay','selectedRefs.add("comment:comment-a")',/exactly one/],
 ['unknown','selectedRefs.add("item:missing")',/unavailable/],
 ['unsupported','selectedRefs.add("item:target");state.items[0].kind="unknown"',/supported/],
 ['locked','selectedRefs.add("item:target");state.objectSettings["item:target"]={locked:true}',/locked/],
 ['hidden','selectedRefs.add("item:target");state.objectSettings["item:target"]={hidden:true}',/hidden/],
 ['hidden layer','selectedRefs.add("item:target");state.layers.furniture=false',/hidden/]
])test('local open rejects '+name,()=>{
 const h=harness();h.run(setup);const before=snap(h),saved=h.storage.text;
 h.get('open-local-operation').click();assert.equal(h.get('local-operation-panel').hidden,true);
 assert.match(localStatus(h),reason);noLocalWrite(h,before,saved);
});
for(const [name,edit,reason]of [
 ['blank',()=>{},/at least one/i],
 ['malformed',input=>{input.badInput=true;},/valid number/],
 ['nonfinite',input=>{input.value='1e999';},/finite/],
 ['out of range',input=>{input.value='1000000001';},/within/]
])test('local preview rejects '+name,()=>{
 const h=harness();openLocal(h);edit(localInput(h,'x'));const before=snap(h),saved=h.storage.text;
 h.get('preview-local-operation').click();assert.match(localStatus(h),reason);noLocalWrite(h,before,saved);
});
for(const [name,change,reason]of [
 ['selection','selectedRefs=new Set(["item:sibling"])',/Selection changed/],
 ['additional selection','selectedRefs.add("comment:comment-a")',/Selection changed/],
 ['project with reused item ID','state.projectId="foreign-project"',/Project state changed|projectId/],
 ['same project and revision with divergent token','state.stateToken="other-branch"',/Project state changed|stateToken/],
 ['revision','state.revision="v4"',/Project state changed|baseRevision/],
 ['source','state.baseSvg+="<!-- synthetic source change -->"',/Source changed/],
 ['lock','state.objectSettings["item:target"]={locked:true}',/locked/],
 ['visibility','state.objectSettings["item:target"]={hidden:true}',/hidden/],
 ['layer','state.layers.furniture=false',/hidden/]
])for(const phase of ['Preview','Apply'])test('local '+phase+' rejects changed '+name,()=>{
 const h=harness();openLocal(h);if(phase==='Apply')previewLocal(h);else localInput(h,'x').value='0';
 h.run(change);const before=snap(h),saved=h.storage.text;
 h.get(phase==='Apply'?'overlay-operation-apply':'preview-local-operation').click();
 assert.match(localStatus(h),reason);noLocalWrite(h,before,saved);
});
for(const [name,action]of [
 ['Escape',h=>h.get('overlay-operation-dialog').events.cancel()],
 ['close',h=>h.get('overlay-operation-dialog').close()],
 ['form edit',h=>{localInput(h,'x').value='1';localInput(h,'x').oninput();}]
])test('local '+name+' revokes Apply',()=>{
 const h=harness();openLocal(h);previewLocal(h);const before=snap(h),saved=h.storage.text;
 action(h);h.get('overlay-operation-apply').click();noLocalWrite(h,before,saved);
});
test('local preview supersedes a delayed import and a fresh file revokes local approval',async()=>{
 const h=harness(),input=h.get('correction-file'),before=snap(h),saved=h.storage.text;
 const imported=h.run('JSON.stringify(request({x:75}))');let resolve;
 input.files=[{text:()=>new Promise(done=>{resolve=done;})}];const old=input.onchange();
 openLocal(h);previewLocal(h);resolve(imported);assert.equal(await old,false);
 assert.equal(h.run('pendingOverlayOperation.request.patch.x'),0);
 input.files=[{text:()=>Promise.resolve(imported)}];const fresh=input.onchange();
 noLocalWrite(h,before,saved);assert.equal(await fresh,true);
 assert.equal(h.run('pendingOverlayOperation.local'),null);
 assert.equal(h.run('pendingOverlayOperation.request.patch.x'),75);
 h.run('selectedRefs.clear()');assert.equal(h.get('overlay-operation-apply').click(),true);
});
for(const stale of [false,true])test('local storage retry '+(stale?'rejects changed selection':'commits once after revalidation'),()=>{
 const h=harness();openLocal(h);previewLocal(h);const before=snap(h),saved=h.storage.text;
 h.storage.fail=true;assert.equal(h.get('overlay-operation-apply').click(),false);
 assert.equal(snap(h),before);assert.equal(h.storage.text,saved);assert.equal(h.storage.attempts,1);
 assert.match(localStatus(h),/Retry Apply/);assert.equal(h.get('overlay-operation-apply').disabled,false);
 h.storage.fail=false;
 if(stale){h.run('selectedRefs.clear()');assert.equal(h.get('overlay-operation-apply').click(),false);noLocalWrite(h,before,saved,1);}
 else{assert.equal(h.get('overlay-operation-apply').click(),true);assert.equal(h.storage.writes,1);assert.equal(h.run('state.changeLog.length'),1);}
});
for(const [kind,geometry,keys]of [
 ['furniture',{w:30,h:40},['x','y','w','h']],
 ['rect',{w:30,h:40},['x','y','w','h']],
 ['arrow',{x2:30,y2:40},['x','y','x2','y2']],
 ['paint',{points:[[0,0],[2,3]],width:2,color:'#123456'},['x','y']]
])test('local '+kind+' exposes only its drawing-unit fields',()=>{
 const h=harness(),item={id:'target',kind,x:10,y:20,...geometry};
 h.run('state.items[0]='+JSON.stringify(item));openLocal(h);
 assert.deepEqual(plain(h.run('localOverlayDraft.inputs.map(([key])=>key)')),keys);
 assert(h.get('local-operation-fields').children.every(label=>label.textContent.includes('drawing units')));
 localInput(h,keys.at(-1)).value='15.25';h.get('preview-local-operation').click();
 assert.deepEqual(plain(h.run('pendingOverlayOperation.request.patch')),{[keys.at(-1)]:15.25});
 assert.equal(h.get('overlay-operation-apply').click(),true);
});
test('local rejected audit write revokes Apply without offering a storage retry',()=>{
 const h=harness();
 h.run('state.changeLog=Array.from({length:2000},(_,i)=>({id:"seed-"+i,type:"synthetic",revision:"v3",recordedAt:"2026-01-01T00:00:00Z",summary:"Synthetic record",commentIds:[],changes:[]}))');
 openLocal(h);previewLocal(h);const before=snap(h),saved=h.storage.text;
 assert.equal(h.get('overlay-operation-apply').click(),false);
 assert.match(localStatus(h),/2,000/);noLocalWrite(h,before,saved);
});
for(const outcome of ['saved','storage failure','display failure'])test('local commit with consistency review '+outcome,()=>{
 const h=harness();h.run('runConsistencyReview=realConsistencyReview');openLocal(h);previewLocal(h);
 const failWrite=outcome==='storage failure',failDisplay=outcome==='display failure';
 if(failWrite)h.storage.failAt=2;
 h.metrics.failReviewDisplay=failDisplay;
 assert.equal(h.get('overlay-operation-apply').click(),true);
 assert.equal(h.storage.attempts,2,localStatus(h));
 assert.equal(h.storage.writes,failWrite?1:2);
 assert.equal(h.metrics.reviewRuns,failWrite?0:1);
 assert.equal(h.run('state.changeLog.length'),1);
 assert.equal(h.run('history.length'),2);
 assert.equal(h.run('state.items[0].x'),0);
 assert.equal(h.run('state.consistencyReports.length'),failWrite?0:1);
 assert.deepEqual(JSON.parse(h.storage.text),plain(h.run('state')));
 assert.equal(h.get('overlay-operation-apply').disabled,true);
 assert.equal(h.run('pendingOverlayOperation'),null);
 if(failWrite)assert.match(localStatus(h),/applied.*review failed.*storage/);
 else{
  assert.match(localStatus(h),/applied.*consistency review saved/i);
  if(failDisplay){
   assert.match(localStatus(h),/display could not refresh.*Synthetic review display exception/);
   assert.equal(h.get('message').textContent,localStatus(h));
  }
  assert(h.run('state.consistencyReports[0].stateToken===state.stateToken'));
  h.run('undo()');assert(h.run('state.consistencyReports[0].stateToken!==state.stateToken'));
  h.run('redo()');assert(h.run('state.consistencyReports[0].stateToken===state.stateToken'));
 }
});
const failures=[];for(const {name,run}of cases){try{await run();}catch(error){failures.push(name);console.error('FAIL: '+name+'\n'+error.stack);}}assert.equal(failures.length,0,failures.join('; '));
console.log('PASS: '+cases.length+' production local and imported overlay-operation workflow cases: preview/apply/cancel, guarded state and policy, rollback/retry, UndoRedo, safe text and unchanged v1 source routing. Browser events/rendering/media remain separate acceptance.');

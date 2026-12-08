import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {webcrypto} from 'node:crypto';

// Production wire(), guards and transactions with fixture-only XML, DOM and storage.
const app=fs.readFileSync(process.argv[2]==='-'?0:process.argv[2]||new URL('../src/app.js',import.meta.url),'utf8');
const names=['geometry','geometry-coverage','room-boundaries','ring-metrics','source-junctions','source-path-junctions','overlay-footprint','item-adjustments','layer-items','review-history','original-overlay','asset-records','measurement-anchors','measurement-chains','opening-bindings','consistency-review','correction-contract','correction-operations'];
function code(name){const start=app.search(new RegExp('^(?:async )?function '+name+'\\(','m'));assert(start>=0,'Missing '+name);if(name==='geometryOf')return app.slice(start,app.indexOf('\nfunction renderArchitecture(',start));const end=app.indexOf('\n',start),line=app.slice(start,end);return line.endsWith('{')?app.slice(start,app.indexOf('\n}',start)+2):line;}
function children(node){return node.children.flatMap(child=>[child,...children(child)]);}
function matches(node,selector){return selector.split(',').some(part=>{part=part.trim();if(part.includes(' ')){const at=part.lastIndexOf(' ');return matches(node,part.slice(at+1))&&!!node.parentElement?.closest(part.slice(0,at));}if(part==='input:checked')return node.localName==='input'&&node.checked;return part==='*'||part==='[id]'?part==='*'||!!node.id:part==='[data-dimension-value]'?node.getAttribute('data-dimension-value')!==null:part.startsWith('#')?node.id===part.slice(1):part.startsWith('.')?(node.getAttribute('class')||'').split(/\s+/).includes(part.slice(1)):node.localName===part;});}
class Element{
 constructor(name='div',registry=null){this.localName=name;this.registry=registry;this.attrs={};this.dataset={};this.classList={add(){},toggle(){}};this.children=[];this.value='';this.textContent='';this.disabled=false;this.hidden=false;this.events={};this.open=false;this.namespaceURI='http://www.w3.org/2000/svg';}
 set value(value){this.inputValue=String(value);}get value(){return this.inputValue;}
 get parentElement(){return this.parentNode instanceof Element?this.parentNode:null;}
 set id(v){this.attrs.id=v;this.registry?.set(v,this);}get id(){return this.attrs.id||'';}
 get attributes(){return Object.entries(this.attrs).map(([name,value])=>({name,value,localName:name}));}
 setAttribute(k,v){this.attrs[k]=String(v);if(k==='id')this.id=String(v);}getAttribute(k){return this.attrs[k]??null;}removeAttribute(k){delete this.attrs[k];}
 append(...nodes){for(const n of nodes){n.parentNode=this;n.ownerDocument=this.ownerDocument;this.children.push(n);}}replaceChildren(...nodes){for(const n of children(this))if(n.id)this.registry?.delete(n.id);this.children=[];this.append(...nodes);}
 remove(){if(this.parentElement)this.parentElement.children=this.parentElement.children.filter(node=>node!==this);}
 cloneNode(deep=false){const node=new Element(this.localName,this.registry);node.attrs={...this.attrs};node.textContent=this.textContent;if(deep)node.children=this.children.map(child=>child.cloneNode(true));return node;}addEventListener(k,fn){(this.events[k]??=[]).push(fn);}dispatch(k){const event={type:k,target:this};for(const fn of this.events[k]||[])fn(event);}click(){if(!this.disabled)return this.onclick?.();}showModal(){this.open=true;}close(){if(!this.open)return;this.open=false;this.dispatch('close');}cancel(){this.dispatch('cancel');if(this.open)this.close();}
 querySelectorAll(s){return children(this).filter(node=>matches(node,s));}querySelector(s){return this.querySelectorAll(s)[0]||null;}
 closest(s){for(let node=this;node instanceof Element;node=node.parentElement)if(matches(node,s))return node;return null;}
 set innerHTML(_value){throw Error('Fixture UI must use safe DOM text');}
}
function parseXML(source){
 const doc={documentElement:null,querySelectorAll(s){return [this.documentElement,...children(this.documentElement)].filter(node=>matches(node,s));},getElementById(id){return this.querySelectorAll('[id]').find(node=>node.id===id)||null;},getElementsByTagName(tag){return this.querySelectorAll(tag);}};
 const stack=[],pattern=/<(\/?)([A-Za-z][\w:-]*)([^>]*?)(\/?)>/g;let match,last=0;
 while((match=pattern.exec(source))){if(stack.length)stack.at(-1).textContent+=source.slice(last,match.index);last=pattern.lastIndex;if(match[1]){stack.pop();continue;}const node=new Element(match[2]);node.ownerDocument=doc;for(const attr of match[3].matchAll(/([\w:-]+)="([^"]*)"/g))node.setAttribute(attr[1],attr[2].replaceAll('&quot;','"').replaceAll('&amp;','&'));node.namespaceURI=node.getAttribute('xmlns')||stack.at(-1)?.namespaceURI||'http://www.w3.org/2000/svg';if(stack.length)stack.at(-1).append(node);else{doc.documentElement=node;node.parentNode=doc;}if(!match[4])stack.push(node);}
 assert(doc.documentElement,'Fixture XML root required');return doc;
}
const escape=value=>String(value).replaceAll('&','&amp;').replaceAll('"','&quot;');
function serialize(node){if(node.documentElement)return serialize(node.documentElement);return '<'+node.localName+Object.entries(node.attrs).map(([key,value])=>' '+key+'="'+escape(value)+'"').join('')+'>'+node.textContent+node.children.map(serialize).join('')+'</'+node.localName+'>';}
const ns='http://www.w3.org/2000/svg';
const source='<svg xmlns="'+ns+'" viewBox="0 0 100 80"><line id="wall-a" class="wall" x1="0" y1="0" x2="10" y2="0"/><path id="path-a" class="wall" d="M0 20H10"/><text id="label-a">Fabricated label</text></svg>';
const incoming='<svg xmlns="'+ns+'" id="replacement" viewBox="5 6 300 200"><line class="wall" x1="0" y1="0" x2="20" y2="0" onclick="bad()"/><script>bad()</script></svg>';
const incomingB=incoming.replace('replacement','latest');
const clone=value=>JSON.parse(JSON.stringify(value));
function fixture(){return {schemaVersion:1,projectId:'fabricated-project',stateToken:'fabricated-state',name:'Fabricated import',revision:'v2',note:'Retain private project metadata',baseSvg:source,viewBox:[0,0,100,80],items:[{id:'item-a',kind:'rect',x:1,y:2,w:3,h:4}],comments:[{id:'comment-a',n:1,x:2,y:3,text:'Fabricated annotation',status:'open',history:[]}],photos:[{id:'photo-a',assetKey:'fabricated-photo',name:'Fabricated image',x:null,y:null,angle:0,fov:60,range:100,note:'Retain camera metadata'}],original:{name:'Fabricated source.pdf',kind:'pdf',assetKey:'fabricated-source',rasterKey:'fabricated-raster',x:0,y:0,w:100,h:80,rotation:0,opacity:.5,page:1,pageCount:1},objectSettings:{'item:item-a':{hidden:false}},assets:[],measurementAnchors:[],measurementChains:[],openingBindings:[],consistencyReports:[],changeLog:[],nextId:3,layers:{base:true,furniture:true,markup:true,comments:true,photos:true,original:true},calibration:{drawingUnits:10,realMillimetres:25,status:'manual'}};}

function harness(){
 const ui=new Map(),get=id=>{if(!ui.has(id))ui.set(id,new Element('div',ui));return ui.get(id);};
 const storage={failAt:0,text:JSON.stringify(fixture()),attempts:0,writes:0};
 const metrics={parses:0,reports:0,renders:0,failRenderAt:0,failReport:false};
 const noop=()=>{};
 const c=vm.createContext({
  NS:ns,KEY:'fabricated-key',state:fixture(),history:[],future:[fixture()],selected:'item-a',selectedRefs:new Set(['item:item-a','comment:comment-a']),selectionAnchor:'item:item-a',zoom:2.25,storageWriteFailed:false,
  $:get,clone,crypto:webcrypto,metrics,tool:'select',landmarkMatch:null,active:null,confirm:()=>true,
  fresh:()=>({...fixture(),projectId:'reset-project',stateToken:'reset-token'}),cancelLandmarkMatch:noop,
  document:{querySelectorAll:()=>[],addEventListener:noop,createElement:name=>new Element(name,ui),createElementNS:(_,name)=>new Element(name,ui),createTextNode:text=>Object.assign(new Element('#text'),{textContent:text})},
  DOMParser:class{parseFromString(value){metrics.parses++;return parseXML(value);}},
  XMLSerializer:class{serializeToString(value){if(metrics.failSerialize)throw Error('Fabricated serialization failure');return serialize(value);}},
  localStorage:{setItem(_key,text){if(++storage.attempts===storage.failAt)throw Error('Fabricated quota');storage.text=text;storage.writes++;}},
  render(){if(++metrics.renders===metrics.failRenderAt)throw Error('Fabricated edit render failure');},
  inventory:()=>c.state.items.map(object=>({ref:'item:'+object.id,id:object.id,kind:'item',object})),
  entryVisible:()=>true,isLocked:()=>false,drawItemPreview:noop,renderScaleHandle:noop,
  reviewImportedCorrection:noop,window:{},
 });
 c.window=c;
 for(const name of names)vm.runInContext(fs.readFileSync(new URL('../src/'+name+'.js',import.meta.url),'utf8'),c,{filename:name+'.js'});
 for(const name of ['wireRoomBoundaries','wireOverlayOperations','wireOpeningBindings','wireCanvasScale','wireMeasurementChains','wireMeasurements','wireAssets','wireLayerItems','wireOriginal','wireDrawingStyle','wirePhotos','wireCommentReview','pointerMove','pointerUp','exportSvg','jsonExport','handoff','copyHandoff','sendHost','applySource','readProjectFile'])c[name]=noop;
 vm.runInContext(`let sourceExpected=null,baseEntryCache=null,pendingOverlayOperation=null,sourceJunctionImport=null,pathJunctionImport=null,correctionReadGeneration=0,revokingCorrectionApprovals=false,selectionProposal=null,groupTranslationProposal=null,groupScaleProposal=null,groupRotationProposal=null,canvasScaleGesture=null,canvasScaleController=null,canvasGroupScaleController=null,junctionExpected=null,pathJunctionExpected=null,pendingSourceJunction=null,pendingPathJunction=null;
 const correctionDialogOwners=new Map(),correctionCloseQueues=new Map(),correctionCloseEvents=new WeakMap();`,c);
 const start=app.indexOf('let architecturalSvgReadGeneration=');
 if(start>=0)vm.runInContext(app.slice(start,app.indexOf('function fileText(',start)),c);
 for(const name of ['wire','fileText','notify','saveLocal','validProject','validatePhotos','mutate','restoreSnapshot','safeSVG','sourceWithIds','editableNodes','parseVB','baseEntries','parentsOf','assertSourceLocks','sourceSignature','roomPolicySnapshot','sourceHash','geometryContextReason','sourceElementVisible','refFlags','dimensionTexts','geometryOf','roomReviewInput','report','reviewContext','runConsistencyReview','reportAppliedSourceEdit','showSavedReview','reviewOptions','wireConsistencyReview','validate','sourceChanges','sourceImpactModel','renderSourceImpact','reportText','openSource','wireSourceImpact','invalidateSourceImpact','checkSource','make','showSegment','proposeSegment','parseEditableLinearPath','proveEditableLinearPath','serializeEditableLinearPath','beginManualCorrectionReview','readCorrectionFile','wireCorrectionImport','cancelCorrectionReview','revokeCorrectionApprovals','sourceOperationReadOnly','ownCorrectionDialog','closeCorrectionDialog','correctionDialogEventCurrent','cancelItemPreview','openLocalOverlayDraft','previewLocalOverlayDraft','wireLocalOverlayDraft','renderSelection','beginCanvasScale','abortCanvasScale','assertCanvasScaleContext','pointerDown','groupScaleHandleModel','wireSourceJunction','wirePathJunction','openSourceJunction','openPathJunction','invalidateSourceJunction','invalidatePathJunction'])vm.runInContext(code(name),c,{filename:name+'.js'});
 // The workflow records report attempts while retaining the production computation.
 const report=c.report;
 c.report=(...args)=>{metrics.reports++;if(metrics.failReport)throw Error('Fabricated review compute failure');return report(...args);};
 for(const name of ['previewSourceJunction','applySourceJunction','previewPathJunction','applyPathJunction'])c[name]=noop;
 c.renderJunctionRows=noop;c.renderPathJunctionRows=noop;
 c.canvasScalePoint=()=>({x:1,y:1});get('drawing').setPointerCapture=noop;
 c.wire();
 const choose=(file,id='svg-file')=>{
  const input=get(id);input.files=file?[file]:[];input.value=file?'fabricated selection':'';
  return input.onchange();
 };
 return {c,get,storage,metrics,choose,load:async(value=incoming)=>{await choose({text:()=>Promise.resolve(value)});await flush();},run:js=>vm.runInContext(js,c)};
}
const flush=()=>new Promise(resolve=>setImmediate(resolve));
function deferred(h,id='svg-file'){
 let resolve,reject,reads=0;
 const promise=new Promise((yes,no)=>{resolve=yes;reject=no;});
 const completion=h.choose({text(){reads++;return promise;}},id);
 assert.equal(reads,1);
 assert.equal(h.get(id).value,'');
 return {async resolve(value=incoming){resolve(value);await completion;await flush();},async reject(message){reject(Error(message));await completion;await flush();}};
}
function model(h){return JSON.stringify({state:h.c.state,history:h.c.history,future:h.c.future,selected:h.c.selected,refs:[...h.c.selectedRefs],anchor:h.c.selectionAnchor,zoom:h.c.zoom});}
function untouched(h){return {model:model(h),disk:h.storage.text,attempts:h.storage.attempts,message:h.get('message').textContent,saveStatus:h.get('save-status').textContent,...h.metrics};}
function rejected(h,before,pattern,attempts=0){
 assert.equal(model(h),before.model);
 assert.equal(h.storage.text,before.disk);
 assert.equal(h.storage.attempts,before.attempts+attempts);
 assert.equal(h.metrics.reports,before.reports);
 assert.match(h.get('message').textContent,pattern);
 assert.doesNotMatch(h.get('message').textContent,/SVG loaded/i);
}
function assertCommitted(h,before,rootId='replacement'){
 const state=clone(h.c.state);
 assert.match(state.baseSvg,new RegExp('id="'+rootId+'"'));
 assert.match(state.baseSvg,/id="layout-object-1"/);
 assert.doesNotMatch(state.baseSvg,/onclick|script/);
 assert.deepEqual(state.viewBox,[5,6,300,200]);
 for(const key of ['items','comments'])assert.deepEqual(state[key],[]);
 assert.deepEqual(state.objectSettings,{});
 assert.equal(state.calibration,null);
 assert.equal(h.c.selected,null);
 assert.equal(h.c.selectedRefs.size,0);
 assert.equal(h.c.zoom,1);
 assert.equal(state.revision,'v3');
 assert.notEqual(state.stateToken,before.stateToken);
 assert.deepEqual(clone(h.c.history),[before]);
 assert.deepEqual(clone(h.c.future),[]);
 assert.deepEqual(JSON.parse(h.storage.text),state);
 for(const key of Object.keys(before).filter(key=>!['baseSvg','viewBox','items','comments','objectSettings','calibration','revision','stateToken','consistencyReports'].includes(key)))assert.deepEqual(state[key],before[key],key+' retained');
 assert.match(h.get('message').textContent,/Architectural SVG loaded.*Edit saved/i);
 return state;
}
const cases=[];
const test=(name,run)=>cases.push({name,run});
test('replacement writes one current report and retains evidence through Undo/Redo',async()=>{
 const h=harness();
 h.get('rerun-review').onclick();
 const before=clone(h.c.state),reportCount=h.metrics.reports;
 await h.load();
 assert.equal(h.metrics.reports,reportCount+1,'A committed replacement attempts one fresh report');
 assert.equal(h.storage.writes,3);
 const state=assertCommitted(h,before);
 assert.deepEqual(state.consistencyReports.slice(0,-1),before.consistencyReports);
 assert.equal(state.consistencyReports.length,2);
 h.c.ConsistencyReview.validateReports(h.c.state.consistencyReports);
 const report=h.c.state.consistencyReports.at(-1);
 assert.equal(h.c.ConsistencyReview.isStale(report,h.c.reviewContext()),false);
 h.get('undo').onclick();
 assert.deepEqual(clone(h.c.state),{...before,consistencyReports:state.consistencyReports});
 assert.equal(h.c.ConsistencyReview.isStale(report,h.c.reviewContext()),true);
 h.get('redo').onclick();
 assert.deepEqual(clone(h.c.state),state);
 assert.equal(h.c.ConsistencyReview.isStale(report,h.c.reviewContext()),false);
});

for(const order of ['A then B','B then A','A then failed B','B then rejected A'])test('chooser order '+order,async()=>{
 const h=harness(),project=clone(h.c.state),a=deferred(h),b=deferred(h);
 if(order.startsWith('A')){
  const before=untouched(h);
  await a.resolve();
  assert.deepEqual(untouched(h),before);
  if(order.includes('failed')){
   await b.reject('Current read failed');
   rejected(h,before,/Current read failed/);
   return;
  }
 }
 await b.resolve(incomingB);
 const after=untouched(h);
 if(order==='B then A')await a.resolve();
 if(order==='B then rejected A')await a.reject('Obsolete read failed');
 assert.deepEqual(untouched(h),after);
 assertCommitted(h,project,'latest');
 assert.equal(h.storage.writes,2);
});

test('empty chooser input preserves a pending selection',async()=>{
 const h=harness(),before=clone(h.c.state),a=deferred(h);
 await h.choose();
 await a.resolve();
 assertCommitted(h,before);
 assert.equal(h.storage.writes,2);
});

test('synchronous File.text failure supersedes an older read',async()=>{
 const h=harness(),a=deferred(h),before=untouched(h);
 await h.choose({text(){assert.equal(h.get('svg-file').value,'');throw Error('Synchronous read failed');}});
 rejected(h,before,/Synchronous read failed/);
 const after=untouched(h);
 await a.resolve();
 assert.deepEqual(untouched(h),after);
});

const contextChanges={
 'bound note edit':h=>h.get('revision-note').onchange({target:{value:'New note'}}),
 'bound reset':h=>h.get('new-project').onclick(),
 'equal JSON replacement':h=>{h.c.state=clone(h.c.state);},
 'project ID only':h=>{h.c.state.projectId='next-project';},
 'token only':h=>{h.c.state.stateToken='next-token';},
 'same-token metadata':h=>{h.c.state.note='Changed note';},
 'same-token raw source':h=>{h.c.state.baseSvg+=' ';},
 'full policy snapshot':h=>{h.c.state.hiddenBaseLayers=['fabricated-layer'];},
 'Undo returns original token':h=>{
  const before=clone(h.c.state);
  h.get('revision-note').onchange({target:{value:'Temporary edit'}});
  h.get('undo').onclick();
  assert.deepEqual(clone(h.c.state),before);
 },
};
for(const [label,change] of Object.entries(contextChanges))for(const settlement of ['resolve','reject'])test(label+' invalidates '+settlement,async()=>{
 const h=harness(),a=deferred(h);
 change(h);
 const stable=untouched(h);
 await a[settlement](settlement==='reject'?'Obsolete read failure':incoming);
 assert.deepEqual(untouched(h),stable);
});

test('Undo/Redo restores exact selected JSON with a detached state object',async()=>{
 const h=harness();
 h.get('revision-note').onchange({target:{value:'Undo and Redo me'}});
 const state=h.c.state,before=clone(state),a=deferred(h);
 h.get('undo').onclick();
 h.get('redo').onclick();
 assert.deepEqual(clone(h.c.state),before);
 assert.notEqual(h.c.state,state);
 const stable=untouched(h);
 await a.resolve();
 assert.deepEqual(untouched(h),stable);
});

function previewSegment(h,id,expected){
 const index=h.c.geometryOf().segments.findIndex(segment=>segment.id===id);
 assert.ok(index>=0,id);
 h.get('architecture-segment').value=index;
 h.get('architecture-segment').onchange();
 h.get('segment-bx').value='11';
 h.get('propose-segment').onclick();
 assert.match(h.get('source-text').value,expected);
}
const intents={
 'source editor':h=>{h.get('edit-source').onclick();assert.equal(h.get('source-dialog').open,true);},
 'line junction review':h=>{h.get('edit-source-junction').onclick();assert.equal(h.get('junction-dialog').open,true);},
 'path junction review':h=>{h.get('edit-path-junction').onclick();assert.equal(h.get('path-junction-dialog').open,true);},
 'correction file selection':h=>deferred(h,'correction-file'),
 'numeric overlay preview':h=>{
  h.get('preview-item-changes').click();
  assert.equal(h.run('selectionProposal.after.x'),1);
 },
 'eligible scale handle':h=>{
  const handle=new Element('circle');
  handle.setAttribute('data-scale-handle','item-a');
  h.get('drawing').events.pointerdown[0]({button:0,target:{closest:selector=>selector==='[data-scale-handle]'?handle:null},pointerId:7});
  assert.equal(h.run('canvasScaleGesture.pointerId'),7);
 },
 'source line coordinate preview':h=>previewSegment(h,'wall-a',/x2="11"/),
 'source path coordinate preview':h=>previewSegment(h,'path-a:0',/d="M0 20L11 20"/),
};
for(const [label,act] of Object.entries(intents))test('newer '+label+' supersedes whole replacement before commit',async()=>{
 const h=harness();
 if(label.includes('overlay')||label.includes('scale handle')){
  h.c.selectedRefs=new Set(['item:item-a']);
  h.c.renderSelection();
 }
 const a=deferred(h),before=model(h),other=act(h);
 assert.equal(model(h),before);
 const stable=untouched(h);
 await a.resolve();
 assert.deepEqual(untouched(h),stable);
 if(other)await other.resolve('fabricated correction');
});

for(const [label,change,pattern,value] of [
 ['locked overlay',h=>{h.c.state.objectSettings['item:item-a'].locked=true;},/Locked item/],
 ['locked source',h=>{h.c.state.objectSettings['base:wall-a']={locked:true};},/Locked architectural item/],
 ['validation',h=>{h.c.validProject=()=>{throw Error('Fabricated validation rejection');};},/validation rejection/],
 ['serialization',h=>{h.metrics.failSerialize=true;},/Fabricated serialization failure/],
 ['invalid SVG',()=>{},/Invalid SVG/,'<html/>'],
 ['unsafe SVG entities',()=>{},/entities are not supported/,'<!DOCTYPE svg>'+incoming],
 ['architectural assets',h=>{h.c.state.assets=[{linkedRefs:['base:wall-a']}];},/Unlink architectural asset references/],
 ...['measurementAnchors','measurementChains','openingBindings','roomBoundaries'].map(key=>[key,h=>{h.c.state[key]=[{id:'bound'}];},/Remove room, measurement and opening bindings/]),
])test(label+' rejects before report',async()=>{
 const h=harness();change(h);const before=untouched(h);
 await h.load(value);
 rejected(h,before,pattern);
});

test('edit quota preserves prior state and a new selection can retry',async()=>{
 const h=harness(),before=untouched(h),project=clone(h.c.state);
 h.storage.failAt=1;
 await h.load();
 rejected(h,before,/storage is unavailable/,1);
 await h.load();
 assertCommitted(h,project);
 assert.equal(h.storage.attempts,3);
 assert.equal(h.storage.writes,2);
 assert.equal(h.metrics.reports,1);
});

for(const failure of ['compute','quota','report display','first edit render','final edit render'])test(failure+' preserves committed edit and truthful status',async()=>{
 const h=harness();
 h.get('rerun-review').onclick();
 const before=clone(h.c.state),reports=h.metrics.reports;
 if(failure==='compute')h.metrics.failReport=true;
 if(failure==='quota')h.storage.failAt=h.storage.attempts+2;
 if(failure==='report display')h.get('saved-review').replaceChildren=()=>{throw Error('Fabricated report display failure');};
 if(failure.endsWith('edit render'))h.metrics.failRenderAt=failure.startsWith('first')?1:2;
 await h.load();
 const state=assertCommitted(h,before),message=h.get('message').textContent;
 assert.equal(h.metrics.reports,reports+1);
 if(failure==='compute'||failure==='quota'){
  assert.deepEqual(state.consistencyReports,before.consistencyReports);
  assert.equal(h.storage.writes,2);
  assert.match(message,failure==='compute'?/Fabricated review compute failure/:/Review was not saved/);
  assert.match(message,/Run current revision/);
  assert.match(h.get('save-status').textContent,/saved locally.*review was not saved/i);
 }else{
  assert.equal(state.consistencyReports.length,2);
  assert.equal(h.c.ConsistencyReview.isStale(h.c.state.consistencyReports.at(-1),h.c.reviewContext()),false);
  assert.equal(h.storage.writes,3);
  if(failure==='report display')assert.match(message,/review saved, but its display could not refresh: Fabricated report display failure/);
  else assert.match(message,/Edit saved, but the display could not refresh: Fabricated edit render failure/);
 }
 h.get('undo').onclick();
 assert.deepEqual(clone(h.c.state),{...before,consistencyReports:state.consistencyReports});
});

let failures=0;
for(const {name,run} of cases){
 try{await run();}
 catch(error){failures++;console.error('FAIL '+name+'\n'+error.stack);}
}
assert.equal(failures,0,failures+' architectural SVG import failures');
console.log('PASS: '+cases.length+' bound architectural SVG chooser cases covering read ownership, source-review intent, replacement rollback and saved consistency evidence.');

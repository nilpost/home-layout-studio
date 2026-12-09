import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {webcrypto} from 'node:crypto';

// Actual production extraction, coordinate guards, room evaluator and transaction
// functions, using fabricated XML and bounded inert DOM/storage/render adapters.
// The XML adapter only models the fixture forms; native XML/rendering is separate QA.
const app=fs.readFileSync(new URL('../src/app.js',import.meta.url),'utf8');
const html=fs.readFileSync(new URL('../index.html',import.meta.url),'utf8');
const queuedDialogEvents=[];
const names=['geometry','geometry-coverage','room-boundaries','ring-metrics','source-junctions','source-path-junctions','overlay-footprint','item-adjustments','layer-items','review-history','original-overlay','asset-records','measurement-anchors','measurement-chains','opening-bindings','consistency-review','correction-contract','correction-operations'];
function code(name){const start=app.search(new RegExp('^(?:async )?function '+name+'\\(','m'));assert(start>=0,'Missing '+name);if(name==='geometryOf')return app.slice(start,app.indexOf('\nfunction renderArchitecture(',start));const end=app.indexOf('\n',start),line=app.slice(start,end);return line.endsWith('{')?app.slice(start,app.indexOf('\n}',start)+2):line;}
function children(node){return node.children.flatMap(child=>[child,...children(child)]);}
function matches(node,selector){return selector.split(',').some(part=>{part=part.trim();if(part.includes(' ')){const at=part.lastIndexOf(' ');return matches(node,part.slice(at+1))&&!!node.parentElement?.closest(part.slice(0,at));}if(part==='input:checked')return node.localName==='input'&&node.checked;return part==='*'||part==='[id]'?part==='*'||!!node.id:part==='[data-dimension-value]'?node.getAttribute('data-dimension-value')!==null:part.startsWith('#')?node.id===part.slice(1):part.startsWith('.')?(node.getAttribute('class')||'').split(/\s+/).includes(part.slice(1)):node.localName===part;});}
class Element{
 constructor(name='div',registry=null){this.localName=name;this.registry=registry;this.attrs={};this.children=[];this.value='';this.textContent='';this.disabled=false;this.hidden=false;this.events={};this.open=false;this.namespaceURI='http://www.w3.org/2000/svg';}
 get parentElement(){return this.parentNode instanceof Element?this.parentNode:null;}
 set id(v){this.attrs.id=v;this.registry?.set(v,this);}get id(){return this.attrs.id||'';}
 get attributes(){return Object.entries(this.attrs).map(([name,value])=>({name,value,localName:name}));}
 setAttribute(k,v){this.attrs[k]=String(v);if(k==='id')this.id=String(v);}getAttribute(k){return this.attrs[k]??null;}removeAttribute(k){delete this.attrs[k];}
 append(...nodes){for(const n of nodes){n.parentNode=this;n.ownerDocument=this.ownerDocument;this.children.push(n);}}replaceChildren(...nodes){for(const n of children(this))if(n.id)this.registry?.delete(n.id);this.children=[];this.append(...nodes);}
 remove(){if(this.parentElement)this.parentElement.children=this.parentElement.children.filter(node=>node!==this);}
 cloneNode(deep=false){const node=new Element(this.localName,this.registry);node.attrs={...this.attrs};node.textContent=this.textContent;if(deep)node.children=this.children.map(child=>child.cloneNode(true));return node;}addEventListener(k,fn){(this.events[k]??=[]).push(fn);}dispatch(k){const event={type:k,target:this};for(const fn of this.events[k]||[])fn(event);}click(){if(!this.disabled)return this.onclick?.();}showModal(){this.open=true;}close(){if(!this.open)return;this.open=false;const queued=()=>this.dispatch('close');queued.dialog=this;queuedDialogEvents.push(queued);}cancel(){this.dispatch('cancel');if(this.open)this.close();}
 querySelectorAll(s){return children(this).filter(node=>matches(node,s));}querySelector(s){return this.querySelectorAll(s)[0]||null;}
 closest(s){for(let node=this;node instanceof Element;node=node.parentElement)if(matches(node,s))return node;return null;}
 set innerHTML(_value){throw Error('Junction UI must use safe DOM text');}
}
function parseXML(source){
 const doc={documentElement:null,querySelectorAll(s){return [this.documentElement,...children(this.documentElement)].filter(node=>matches(node,s));},getElementById(id){return this.querySelectorAll('[id]').find(node=>node.id===id)||null;},getElementsByTagName(tag){return this.querySelectorAll(tag);}};
 const stack=[],pattern=/<(\/?)([A-Za-z][\w:-]*)([^>]*?)(\/?)>/g;let match,last=0;
 while((match=pattern.exec(source))){if(stack.length)stack.at(-1).textContent+=source.slice(last,match.index);last=pattern.lastIndex;if(match[1]){stack.pop();continue;}const node=new Element(match[2]);node.ownerDocument=doc;for(const attr of match[3].matchAll(/([\w:-]+)="([^"]*)"/g))node.setAttribute(attr[1],attr[2].replaceAll('&quot;','"').replaceAll('&amp;','&'));node.namespaceURI=node.getAttribute('xmlns')||stack.at(-1)?.namespaceURI||'http://www.w3.org/2000/svg';if(stack.length)stack.at(-1).append(node);else{doc.documentElement=node;node.parentNode=doc;}if(!match[4])stack.push(node);}
 assert(doc.documentElement,'Fixture XML root required');return doc;
}
const escape=value=>String(value).replaceAll('&','&amp;').replaceAll('"','&quot;');
function serialize(node){if(node.documentElement)return serialize(node.documentElement);return '<'+node.localName+Object.entries(node.attrs).map(([key,value])=>' '+key+'="'+escape(value)+'"').join('')+'>'+node.textContent+node.children.map(serialize).join('')+'</'+node.localName+'>';}
const source='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 80"><line id="north" class="wall" x1="10" y1="10" x2="50" y2="10"/><g id="east-group"><line id="east" class="wall" x1="50" y1="10" x2="50" y2="50"/></g><path id="owner:a" class="wall" d="M0 0H10V10 M10 10L15 10 M30 30L35 30L35 35Z" stroke="#123456" data-note="retain"/><g id="path-group"><path id="owner:b" data-kind="window" class="wall" d="M10 10H20V20"/></g><path id="stationary" class="wall" d="M10 10H30"/><g id="dim-a" data-dimension-value="10" data-unit="mm" data-unit-status="verified"><path id="dim-span" d="M0 -10H10"/><text id="dim-text">10</text></g></svg>';

function harness(){
 queuedDialogEvents.length=0;
 const registry=new Map(),get=id=>{if(!registry.has(id))registry.set(id,new Element('div',registry));return registry.get(id);};
 const storage={text:null,writes:0,attempts:0,fail:false},metrics={renders:0};
 const c=vm.createContext({crypto:webcrypto,Blob,URL,console,Date,Set,Map,$:get,NS:'http://www.w3.org/2000/svg',document:{createTextNode:text=>Object.assign(new Element('#text'),{textContent:text}),getElementById:id=>registry.get(id)||null,createElement:name=>new Element(name,registry),createElementNS:(_ns,name)=>new Element(name,registry)},DOMParser:class{parseFromString(value){return parseXML(value);}},XMLSerializer:class{serializeToString(value){return serialize(value);}},localStorage:{setItem(_key,value){storage.attempts++;if(storage.fail||storage.attempts===storage.failAt)throw Error('Synthetic quota');storage.writes++;storage.text=value;}},window:{},metrics,download(){},normalizedLayers:value=>value,cancelLandmarkMatch(){},photoStore(){throw Error('No fixture media decoding');},photoLoad(){throw Error('No fixture media loading');},render(){metrics.renders++;},cancelItemPreview(){},inventory(){return [{ref:'item:target'}];},selected:null,selectedRefs:new Set(),zoom:1});c.window=c;
 for(const name of names)vm.runInContext(fs.readFileSync(new URL('../src/'+name+'.js',import.meta.url),'utf8'),c,{filename:name+'.js'});
 vm.runInContext(`const clone=o=>JSON.parse(JSON.stringify(o));let state={schemaVersion:1,projectId:'synthetic-project',stateToken:'synthetic-state',name:'Synthetic room review',revision:'v1',baseSvg:${JSON.stringify(source)},viewBox:[0,0,100,80],items:[],comments:[],photos:[],original:null,objectSettings:{},assets:[],measurementAnchors:[],measurementChains:[],openingBindings:[],consistencyReports:[],changeLog:[],nextId:1,note:'',calibration:null,layers:{base:true,furniture:true,markup:true,comments:true,photos:true}};let history=[],future=[],storageWriteFailed=false,pendingRoomBoundary=null,roomExpected=null,pendingSourceJunction=null,junctionExpected=null,baseEntryCache=null,pendingPathJunction=null,pathJunctionExpected=null,sourceExpected=null,pendingOverlayOperation=null,correctionReadGeneration=0,revokingCorrectionApprovals=false,sourceJunctionImport=null,pathJunctionImport=null;const correctionDialogOwners=new Map(),correctionCloseQueues=new Map(),correctionCloseEvents=new WeakMap();const KEY='fabricated-room-key';`,c);
 vm.runInContext(app.slice(app.indexOf('function reviewRunLabel'),app.indexOf('function showSavedReview')),c);
 for(const name of ['make', 'notify', 'saveLocal', 'restoreSnapshot', 'validProject', 'mutate', 'sourceHash', 'geometryContextReason', 'geometryOf', 'parseEditableLinearPath', 'proveEditableLinearPath', 'recordChange', 'validatePhotos', 'assertSourceLocks', 'sourceSignature', 'sourceWithIds', 'safeSVG', 'editableNodes', 'parentsOf', 'baseEntries', 'refFlags', 'sourceElementVisible', 'dimensionTexts', 'sourceChanges', 'sourceImpactModel', 'report', 'reportText', 'parseVB', 'reviewContext','reportAppliedSourceEdit','runConsistencyReview','roomReviewInput','reviewOptions','showSavedReview','wireConsistencyReview', 'roomPolicySnapshot', 'invalidateSourceJunction', 'sourceJunctionContext', 'composeSourceJunction', 'junctionForm', 'renderJunctionRows', 'openSourceJunction', 'assertJunctionContext', 'stageSourceJunction', 'previewSourceJunction', 'applySourceJunction', 'wireSourceJunction', 'jsonExport', 'importJSON', 'handoff','serializeEditableLinearPath','invalidatePathJunction','sourcePathJunctionContext','composePathJunction','pathJunctionForm','renderPathJunctionRows','openPathJunction','stagePathJunction', 'previewPathJunction','applyPathJunction','wirePathJunction','ownCorrectionDialog','closeCorrectionDialog','correctionDialogEventCurrent','sourceOperationReadOnly','revokeCorrectionApprovals','cancelCorrectionReview','beginManualCorrectionReview','readCorrectionFile','wireCorrectionImport','stageImportedSourceOperation','reviewImportedCorrection','clearOverlayOperationReview','overlayOperationContext','reviewOverlayOperation','applyOverlayOperation','overlayRotationTransform','paintNode','drawItemPreview','drawOverlayOperationDiagram','renderOverlayOperationFields','wireOverlayOperations','openSource','checkSource','applySource','invalidateSourceImpact','renderSourceImpact','wireSourceImpact','resolveComments'])vm.runInContext(code(name),c,{filename:name+'.js'});
 for(const name of ['undo','redo']){const body=app.match(new RegExp("\\$\\('"+name+"'\\)\\.onclick=\\(\\)=>\\{(.*?)\\};",'s'))?.[1];assert(body);vm.runInContext('function '+name+'(){'+body+'}',c);}
 vm.runInContext('validProject(state);wireSourceJunction();wirePathJunction();wireOverlayOperations();wireSourceImpact();wireCorrectionImport();',c);
 const run=text=>vm.runInContext(text,c),snapshot=()=>run('JSON.stringify({state,history,future})');
 return {c,run,get,registry,storage,metrics,snapshot};
}
const plain=value=>JSON.parse(JSON.stringify(value)),tests=[];function test(name,run){tests.push({name,run});}
function sourceRequest(h,profile='line'){return {...plain(h.run('reviewContext()')),sourceOperationContractVersion:profile==='line'?1:2,operation:profile==='line'?'move-explicit-line-junction':'move-explicit-open-path-junction',members:profile==='line'?[{segmentId:'north',endpoint:'b'},{segmentId:'east',endpoint:'a'}]:[{ownerId:'owner:a',subpathIndex:0,endpoint:'end'},{ownerId:'owner:b',subpathIndex:0,endpoint:'start'}],target:profile==='line'?[55,15]:[11,11],baseRevision:h.run('state.revision'),baseSourceHash:h.run('sourceHash(state.baseSvg)')};}
function request(h,profile='line'){const value=sourceRequest(h,profile);delete value.revision;delete value.sourceHash;return value;}
function legacy(h){return {contractVersion:1,projectId:h.run('state.projectId'),stateToken:h.run('state.stateToken'),baseRevision:h.run('state.revision'),baseSourceHash:h.run('sourceHash(state.baseSvg)'),newBaseSvg:h.run('state.baseSvg')};}
function overlay(h){h.run('state.items=[{id:"target",kind:"furniture",x:1,y:2,w:3,h:4,label:"Fabricated"}]');return {operationContractVersion:1,operation:'adjust-single-overlay',projectId:h.run('state.projectId'),stateToken:h.run('state.stateToken'),baseRevision:h.run('state.revision'),baseSourceHash:h.run('sourceHash(state.baseSvg)'),targetRef:'item:target',patch:{x:5}};}
function deferred(h){let resolve,reject,reads=0;const promise=new Promise((yes,no)=>{resolve=yes;reject=no;}),input=h.get('correction-file');input.files=[{text(){reads++;return promise;}}];const completion=input.onchange();assert.equal(reads,1);return {resolve,reject,completion};}
async function select(h,payload){const input=h.get('correction-file');input.files=[{text:()=>Promise.resolve(typeof payload==='string'?payload:JSON.stringify(payload))}];return await input.onchange();}
function revoked(h){assert.equal(h.run('sourceExpected'),null);assert.equal(h.run('pendingSourceJunction'),null);assert.equal(h.run('pendingPathJunction'),null);assert.equal(h.run('pendingOverlayOperation'),null);for(const id of ['source-apply','junction-apply','path-junction-apply','overlay-operation-apply'])assert.equal(h.get(id).disabled,true,id);}
for(const profile of ['line','path'])test(profile+' wired import retains original request, readonly preview, one audited Apply/Undo',async()=>{const h=harness();h.run('state.viewBox=[5,6,200,150]');const input=request(h,profile),before=plain(h.run('state'));assert.equal(await select(h,input),true,h.get('message').textContent);const pending=profile==='line'?'pendingSourceJunction':'pendingPathJunction',prefix=profile==='line'?'junction':'path-junction';assert.deepEqual(plain(h.run(pending+'.request')),input);assert.equal(h.storage.attempts,0);assert.match(h.get(prefix+'-message').textContent,/read-only/);for(const id of ['count','x','y','preview-button'])assert.equal(h.get(prefix+'-'+id).disabled,true);assert.equal(h.run(profile==='line'?'applySourceJunction()':'applyPathJunction()'),true,h.get(prefix+'-message').textContent);const after=plain(h.run('state'));assert.equal(after.changeLog.length,1);assert.deepEqual(after.viewBox,[5,6,200,150]);assert.equal(h.storage.writes,2);h.run('undo()');assert.deepEqual(plain(h.run('state')),{...before,consistencyReports:after.consistencyReports});h.run('redo()');assert.deepEqual(plain(h.run('state')),after);});
for(const profile of ['line','path'])for(const failure of ['none','report storage','report display'])test(profile+' imported Apply with '+failure,async()=>{
 const h=harness(),prefix=profile==='line'?'junction':'path-junction';
 h.run('wireConsistencyReview()');
 h.get('rerun-review').click();
 const before=plain(h.run('state')),baselineWrites=h.storage.writes,baselineAttempts=h.storage.attempts;
 assert.equal(before.consistencyReports.length,1);
 assert.equal(await select(h,request(h,profile)),true,h.get('message').textContent);
 assert.deepEqual(plain(h.run('state')),before);
 assert.equal(h.storage.attempts,baselineAttempts);
 const pending=profile==='line'?'pendingSourceJunction':'pendingPathJunction';
 const draft=h.run(pending+'.draftSvg'),dialog=h.get(prefix+'-dialog');
 const savedReview=h.get('saved-review'),replaceChildren=savedReview.replaceChildren;
 if(failure==='report storage')h.storage.failAt=baselineAttempts+2;
 if(failure==='report display')savedReview.replaceChildren=()=>{throw Error('Synthetic report display failure');};
 assert.equal(h.get(prefix+'-apply').click(),true);
 savedReview.replaceChildren=replaceChildren;
 const applied=plain(h.run('state')),committedContext=plain(h.run('reviewContext()'));
 assert.equal(applied.baseSvg,draft);
 assert.notEqual(applied.baseSvg,before.baseSvg);
 assert.notEqual(applied.stateToken,before.stateToken);
 assert.notEqual(applied.revision,before.revision);
 assert.equal(applied.projectId,before.projectId);
 assert.equal(applied.changeLog.length,1);
 assert.deepEqual(plain(h.run('history')),[before]);
 assert.equal(h.run('future.length'),0);
 assert.equal(h.storage.attempts,baselineAttempts+2);
 assert.equal(h.storage.writes,baselineWrites+(failure==='report storage'?1:2));
 assert.deepEqual(JSON.parse(h.storage.text),applied);
 assert.deepEqual(applied.consistencyReports.slice(0,1),before.consistencyReports);
 assert.equal(h.run('ConsistencyReview.isStale(state.consistencyReports[0],reviewContext())'),true);
 assert.equal(h.run(pending),null);
 assert.equal(dialog.open,false);
 assert.equal(h.get(prefix+'-apply').disabled,true);
 const status=h.get('message').textContent;
 assert.match(status,/applied.*Undo is available/);
 assert.equal(h.get(prefix+'-apply').onclick(),false);
 assert.equal(h.storage.attempts,baselineAttempts+2);
 assert.deepEqual(plain(h.run('state')),applied);
 if(failure==='report storage'){
  assert.deepEqual(applied.consistencyReports,before.consistencyReports);
  assert.match(status,/Review was not saved.*Run current revision/);
  assert.match(h.get('save-status').textContent,/Junction edit saved locally/);
  h.get('rerun-review').click();
  assert.match(h.get('review-run-message').textContent,/Review saved/);
  assert.equal(h.storage.writes,baselineWrites+2);
 }else if(failure==='report display'){
  assert.match(status,/Consistency review saved, but its display could not refresh: Synthetic report display failure/);
 }else{
  assert.match(status,/Consistency review saved for the current revision/);
 }
 const after=plain(h.run('state')),reports=after.consistencyReports;
 assert.equal(reports.length,2);
 assert.deepEqual({...after,consistencyReports:before.consistencyReports},{...applied,consistencyReports:before.consistencyReports});
 assert.deepEqual(JSON.parse(h.storage.text),after);
 assert.equal(h.run('history.length'),1);
 const evidence=reports[1];
 for(const key of ['projectId','revision','stateToken','sourceHash'])assert.equal(evidence[key],committedContext[key]);
 assert.notEqual(evidence.sourceHash,reports[0].sourceHash);
 assert.equal(h.run('ConsistencyReview.isStale(state.consistencyReports[1],reviewContext())'),false);
 h.run('undo()');
 assert.deepEqual(plain(h.run('state')),{...before,consistencyReports:reports});
 assert.equal(h.run('history.length'),0);
 assert.equal(h.run('future.length'),1);
 assert.equal(h.run('ConsistencyReview.isStale(state.consistencyReports[0],reviewContext())'),false);
 assert.equal(h.run('ConsistencyReview.isStale(state.consistencyReports[1],reviewContext())'),true);
 h.run('redo()');
 assert.deepEqual(plain(h.run('state')),after);
 assert.equal(h.run('ConsistencyReview.isStale(state.consistencyReports[1],reviewContext())'),false);
});
for(const profile of ['line','path'])test(profile+' local Preview cannot resurrect stale imported intent after rejection',async()=>{const h=harness(),input=request(h,profile);assert.equal(await select(h,input),true);h.run('state.stateToken="branch-with-same-revision"');const before=h.snapshot(),prefix=profile==='line'?'junction':'path-junction';assert.equal(h.run(profile==='line'?'applySourceJunction()':'applyPathJunction()'),false);assert.equal(h.run(profile==='line'?'previewSourceJunction()':'previewPathJunction()'),false);assert.match(h.get(prefix+'-message').textContent,/read-only|Import/i);assert.equal(h.snapshot(),before);assert.equal(h.storage.writes,0);});
for(const profile of ['line','path'])for(const key of ['projectId','stateToken','baseRevision','baseSourceHash'])test(profile+' original '+key+' never refreshes during staging',async()=>{const h=harness(),input={...request(h,profile),[key]:'stale'},before=h.snapshot();assert.equal(await select(h,input),false);revoked(h);assert.equal(h.snapshot(),before);assert.equal(h.storage.attempts,0);});
for(const marker of [null,'1',0,3])test('bad source marker '+JSON.stringify(marker)+' with valid legacy payload fails closed',async()=>{const h=harness(),payload={...legacy(h),sourceOperationContractVersion:marker},before=h.snapshot();assert.equal(await select(h,payload),false);revoked(h);assert.equal(h.get('source-dialog').open,false);assert.equal(h.snapshot(),before);assert.match(h.get('message').textContent,/Mixed correction namespaces/);});
for(const profile of ['line','path'])for(const patch of [{contractVersion:1,newBaseSvg:'<svg/>'},{operationContractVersion:1},{provider:'Example'},{resolvedCommentIds:[]},{newBaseSvg:'<svg/>'},{proof:{status:'pass'}},{operation:'wrong'}])test(profile+' mixed/unknown operation fields fail closed '+Object.keys(patch).join(','),async()=>{const h=harness(),before=h.snapshot();assert.equal(await select(h,{...request(h,profile),...patch}),false);revoked(h);assert.equal(h.snapshot(),before);});
for(const prior of ['line','path','overlay','source'])test('new selected file revokes prior '+prior+' approval before File.text completes',async()=>{const h=harness();assert.equal(await select(h,prior==='overlay'?overlay(h):prior==='source'?legacy(h):request(h,prior)),true);const before=h.snapshot(),pending=deferred(h);revoked(h);assert.equal(h.get('source-dialog').open,false);assert.equal(h.run('applySourceJunction()'),false);assert.equal(h.run('applyPathJunction()'),false);assert.equal(h.run('applyOverlayOperation()'),false);h.run('applySource()');assert.equal(h.snapshot(),before);assert.equal(h.storage.attempts,0);pending.resolve('{malformed');assert.equal(await pending.completion,false);revoked(h);});
test('out-of-order reads A/B retain only latest selected request and drop late success',async()=>{const h=harness(),aPayload=request(h,'line'),a=deferred(h),bPayload=request(h,'path'),b=deferred(h);b.resolve(JSON.stringify(bPayload));assert.equal(await b.completion,true);const retained=plain(h.run('pendingPathJunction.request'));a.resolve(JSON.stringify(aPayload));assert.equal(await a.completion,false);assert.deepEqual(plain(h.run('pendingPathJunction.request')),retained);assert.equal(h.run('pendingSourceJunction'),null);});
test('superseded read error cannot clear newer review or overwrite its message',async()=>{const h=harness(),a=deferred(h),b=deferred(h);b.resolve(JSON.stringify(request(h)));await b.completion;const before=h.get('message').textContent,retained=plain(h.run('pendingSourceJunction.request'));a.reject(Error('Late fabricated failure'));assert.equal(await a.completion,false);assert.equal(h.get('message').textContent,before);assert.deepEqual(plain(h.run('pendingSourceJunction.request')),retained);});
for(const mode of ['cancel','new manual line','new manual path','new manual source'])test(mode+' invalidates pending read success and failure',async()=>{for(const failure of [false,true]){const h=harness(),payload=request(h),reading=deferred(h);if(mode==='cancel')h.get('cancel-correction-review').click();if(mode==='new manual line')h.run('openSourceJunction()');if(mode==='new manual path')h.run('openPathJunction()');if(mode==='new manual source')h.run('openSource()');const message=h.get('message').textContent;if(failure)reading.reject(Error('Late failure'));else reading.resolve(JSON.stringify(payload));assert.equal(await reading.completion,false);assert.equal(h.get('message').textContent,message);assert.equal(h.run('pendingSourceJunction'),null);assert.equal(h.run('pendingPathJunction'),null);assert.equal(h.storage.attempts,0);}});
test('chooser cancellation with no selected file preserves current approval',async()=>{const h=harness();await select(h,request(h));const original=plain(h.run('pendingSourceJunction.request')),generation=h.run('correctionReadGeneration');h.get('correction-file').files=[];assert.equal(await h.get('correction-file').onchange(),false);assert.deepEqual(plain(h.run('pendingSourceJunction.request')),original);assert.equal(h.run('correctionReadGeneration'),generation);assert.equal(h.get('junction-apply').disabled,false);});
for(const [name,change]of [['state','state.stateToken="branch"'],['source','state.baseSvg=state.baseSvg.replace("retain","different")'],['policy without token','state.objectSettings["base:unrelated"]={locked:true}'],['hidden','state.baseLayerVisibility={"east-group":false}']])test(name+' change during read cancels without rebinding',async()=>{const h=harness(),payload=request(h),reading=deferred(h);h.run(change);const before=h.snapshot();reading.resolve(JSON.stringify(payload));assert.equal(await reading.completion,false);revoked(h);assert.equal(h.snapshot(),before);assert.equal(h.storage.attempts,0);assert.match(h.get('message').textContent,/changed while the file was reading/);});
for(const profile of ['line','path'])for(const tamper of ['request','draft','form','original'])test(profile+' imported '+tamper+' tamper rejects before mutation',async()=>{const h=harness();await select(h,request(h,profile));const pending=profile==='line'?'pendingSourceJunction':'pendingPathJunction',retained=profile==='line'?'sourceJunctionImport':'pathJunctionImport',prefix=profile==='line'?'junction':'path-junction';if(tamper==='request')h.run(pending+'.request.target=[12,12]');if(tamper==='draft')h.run(pending+'.draftSvg="tampered"');if(tamper==='original')h.run(retained+'.target=[12,12]');if(tamper==='form')h.get(prefix+'-x').value='12';const before=h.snapshot();assert.equal(h.run(profile==='line'?'applySourceJunction()':'applyPathJunction()'),false);assert.equal(h.snapshot(),before);assert.equal(h.storage.attempts,0);});
for(const profile of ['line','path'])for(const mode of ['quota','history','validation','policy'])test(profile+' imported '+mode+' rejection is atomic',async()=>{const h=harness();if(mode==='history')h.run('state.changeLog=Array.from({length:2000},()=>({summary:"Fabricated",revision:"v1",commentIds:[],changes:[]}))');if(mode==='validation')h.run('state.items=[{id:"bad",kind:"furniture",x:0,y:0,w:-1,h:1}]');assert.equal(await select(h,request(h,profile)),true);if(mode==='quota')h.storage.fail=true;if(mode==='policy')h.run('state.layers.base=false');const before=h.snapshot();assert.equal(h.run(profile==='line'?'applySourceJunction()':'applyPathJunction()'),false);assert.equal(h.snapshot(),before);assert.equal(h.storage.writes,0);assert.equal(h.storage.attempts,mode==='quota'?1:0);});
test('existing overlay and full-source v1 routes remain available through actual file wiring',async()=>{const h=harness();assert.equal(await select(h,overlay(h)),true,h.get('message').textContent);assert(h.run('!!pendingOverlayOperation'));assert.equal(h.run('applyOverlayOperation()'),true);assert.equal(h.run('state.items[0].x'),5);assert.equal(await select(h,legacy(h)),true,h.get('message').textContent);assert(h.run('!!sourceExpected'));assert.equal(h.get('source-dialog').open,true);assert.equal(h.get('source-apply').disabled,false);});
function flushCloseEvents(h,id=null){let count=0;while(queuedDialogEvents.length){const index=id===null?0:queuedDialogEvents.findIndex(job=>job.dialog===h.get(id));if(index<0)break;const [job]=queuedDialogEvents.splice(index,1);job();if(++count>100)throw Error('Unexpected close-event loop');}return count;}
function activeReview(h,profile){return profile==='source'?h.run('sourceExpected'):profile==='overlay'?h.run('pendingOverlayOperation.request'):h.run((profile==='line'?'pendingSourceJunction':'pendingPathJunction')+'.request');}
function dialogFor(profile){return profile==='source'?'source-dialog':profile==='overlay'?'overlay-operation-dialog':profile==='line'?'junction-dialog':'path-junction-dialog';}
function payloadFor(h,profile,target=12){const value=profile==='source'?legacy(h):profile==='overlay'?overlay(h):request(h,profile);if(profile==='overlay')value.patch.x=target;if(profile==='line')value.target=[55+target/100,15];if(profile==='path')value.target=[11+target/100,11];return value;}
for(const prior of ['source','overlay','line','path'])test('queued '+prior+' close during replacement read cannot invalidate latest selected file',async()=>{const h=harness();assert.equal(await select(h,payloadFor(h,prior)),true);const newer=request(h,'path'),reading=deferred(h),generation=h.run('correctionReadGeneration');assert(queuedDialogEvents.length>0);flushCloseEvents(h);assert.equal(h.run('correctionReadGeneration'),generation);revoked(h);reading.resolve(JSON.stringify(newer));assert.equal(await reading.completion,true,h.get('message').textContent);assert.deepEqual(plain(activeReview(h,'path')),newer);});
for(const profile of ['source','overlay','line','path'])test('same-profile '+profile+' reopen survives deferred close of its earlier review',async()=>{const h=harness();assert.equal(await select(h,payloadFor(h,profile,12)),true);assert.equal(await select(h,payloadFor(h,profile,14)),true);const retained=plain(activeReview(h,profile)),snapshot=h.snapshot(),generation=h.run('correctionReadGeneration'),dialog=h.get(dialogFor(profile));assert(dialog.events.close.length>=2,'Harness must retain multiple production close listeners');assert(dialog.open);assert(flushCloseEvents(h)>0);assert.deepEqual(plain(activeReview(h,profile)),retained);assert.equal(h.snapshot(),snapshot);assert.equal(h.run('correctionReadGeneration'),generation);assert.equal(dialog.open,true);assert.equal(h.storage.attempts,0);});
for(const [oldProfile,newProfile]of [['line','path'],['path','source'],['source','overlay'],['overlay','line']])test(oldProfile+' old close cannot revoke newer '+newProfile+' intent',async()=>{const h=harness();await select(h,payloadFor(h,oldProfile));await select(h,payloadFor(h,newProfile));const retained=plain(activeReview(h,newProfile)),generation=h.run('correctionReadGeneration');flushCloseEvents(h,dialogFor(oldProfile));assert.deepEqual(plain(activeReview(h,newProfile)),retained);assert.equal(h.run('correctionReadGeneration'),generation);assert.equal(h.get(dialogFor(newProfile)).open,true);});
for(const kind of ['native cancel','native close'])test('current '+kind+' still revokes its owned review after queued older closes',async()=>{const h=harness();await select(h,request(h,'path'));await select(h,request(h,'path'));flushCloseEvents(h);const before=h.snapshot();if(kind==='native cancel')h.get('path-junction-dialog').cancel();else{h.get('path-junction-dialog').close();flushCloseEvents(h);}revoked(h);flushCloseEvents(h);assert.equal(h.snapshot(),before);assert.equal(h.storage.attempts,0);});
test('late old source-impact close cannot clear newer source results or selected read',async()=>{const h=harness();await select(h,legacy(h));const reading=deferred(h);assert.equal(h.get('source-dialog').open,false);reading.resolve(JSON.stringify(legacy(h)));assert.equal(await reading.completion,true);const expected=plain(h.run('sourceExpected')),status=h.get('source-impact-status').textContent,result=h.get('source-results').textContent;flushCloseEvents(h,'source-dialog');assert.deepEqual(plain(h.run('sourceExpected')),expected);assert.equal(h.get('source-impact-status').textContent,status);assert.equal(h.get('source-results').textContent,result);assert.equal(h.get('source-dialog').open,true);});
test('explicit new local review owns intent while an older import close/read finishes',async()=>{const h=harness();await select(h,legacy(h));const incoming=request(h),reading=deferred(h);h.run('openSourceJunction()');for(const [i,member]of request(h).members.entries()){h.get('junction-member-'+i).value=member.segmentId;h.get('junction-endpoint-'+i).value=member.endpoint;}h.get('junction-x').value='55';h.get('junction-y').value='15';assert.equal(h.run('previewSourceJunction()'),true);const retained=plain(h.run('pendingSourceJunction.request'));flushCloseEvents(h);reading.resolve(JSON.stringify(incoming));assert.equal(await reading.completion,false);assert.deepEqual(plain(h.run('pendingSourceJunction.request')),retained);assert.equal(h.get('junction-dialog').open,true);});

for(const profile of ['line','path'])test(profile+' imported operation retains media/assets/associations through backup and handoff',async()=>{const h=harness(),media=new Map([['photo-a','data:image/png;base64,AA=='],['original-a','data:image/png;base64,AQ=='],['preview-a','data:image/png;base64,Ag==']]);h.c.photoLoad=async key=>media.get(key);h.c.photoStore=async(key,value)=>{media.set(key,value);};h.run('state.nextId=3;state.comments=[{id:"comment-1",n:1,x:5,y:5,text:"Fabricated unresolved annotation",status:"open",history:[]}];state.photos=[{id:"photo-2",name:"Fabricated photo",assetKey:"photo-a",x:null,y:null,angle:0,fov:60,range:100}];state.original={name:"Fabricated reference",kind:"image",assetKey:"original-a",rasterKey:"preview-a",page:1,pageCount:1,x:0,y:0,w:100,h:80,rotation:0,opacity:.5};state.assets=[AssetRecords.createRecord({id:"asset-a",projectId:state.projectId,name:"Fabricated asset",linkedRefs:["base:owner:a"],sources:[{id:"source-a",label:"Fabricated manual",kind:"manual",uri:"https://example.invalid/manual",status:"unverified"}]})];');h.run('state.measurementAnchors=[MeasurementAnchors.createBinding({id:"anchor-path",projectId:state.projectId,dimensionId:"dim-a",start:{segmentId:"owner:a:0",endpoint:"a"},end:{segmentId:"owner:a:0",endpoint:"b"},sourceHash:sourceHash(state.baseSvg)})];state.roomBoundaries=[RoomBoundaries.createDeclaration({id:"path-ring",projectId:state.projectId,sourceHash:sourceHash(state.baseSvg),frameId:"svg-root-user-space",intent:"enclosure",edges:[{segmentId:"owner:a:0",startEndpoint:"a"},{segmentId:"owner:a:1",startEndpoint:"a"},{segmentId:"owner:b:0",startEndpoint:"a"},{segmentId:"owner:b:1",startEndpoint:"a"}]})];');const before=plain(h.run('state'));assert.equal(await select(h,request(h,profile)),true);assert.equal(h.run(profile==='line'?'applySourceJunction()':'applyPathJunction()'),true);const after=plain(h.run('state'));for(const key of ['comments','photos','assets','original','measurementAnchors','roomBoundaries'])assert.deepEqual(after[key],before[key]);let blob;h.c.download=(_name,value)=>blob=value;await h.run('jsonExport()');const data=JSON.parse(await blob.text());assert.equal(data.photos[0].dataUrl,media.get('photo-a'));assert.equal(data.original.dataUrl,media.get('original-a'));assert.equal(data.original.rasterDataUrl,media.get('preview-a'));const restored=harness(),restoredMedia=new Map();restored.c.photoStore=async(key,value)=>restoredMedia.set(key,value);restored.c.photoLoad=async key=>restoredMedia.get(key);await restored.run('importJSON('+JSON.stringify(JSON.stringify(data))+')');assert.equal(restored.run('state.baseSvg'),after.baseSvg);assert.deepEqual(plain(restored.run('state.comments')),after.comments);assert.deepEqual(plain(restored.run('state.assets')),after.assets);assert.deepEqual([...restoredMedia.values()].sort(),[...media.values()].sort());h.get('include-source').checked=true;h.run('handoff()');const text=h.get('handoff-text').value,envelope=JSON.parse(text.slice(text.indexOf('{')));assert.equal(envelope.baseSvg,after.baseSvg);assert.deepEqual(envelope.comments,after.comments);assert.deepEqual(envelope.assets,after.assets);assert(!envelope.capabilities.operations.includes('move-explicit-open-path-junction'));assert.equal(h.run('state.changeLog[0].commentIds.length'),0);});
for(const profile of ['line','path'])for(const version of [null,'1',false,0,3])test(profile+' standalone invalid source version '+JSON.stringify(version)+' has no fallback',async()=>{const h=harness();assert.equal(await select(h,{...request(h,profile),sourceOperationContractVersion:version}),false);revoked(h);assert.equal(h.get('source-dialog').open,false);assert.equal(h.storage.attempts,0);});
test('legacy SVG below2M remains importable when JSON escaping exceeds2M characters',async()=>{const h=harness(),svg='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 80"><desc>'+String.fromCharCode(34).repeat(1_050_000)+'</desc></svg>',payload={...legacy(h),newBaseSvg:svg},text=JSON.stringify(payload);assert(svg.length<2_000_000);assert(text.length>2_000_000);h.get('correction-file').files=[{size:text.length,text:()=>Promise.resolve(text)}];assert.equal(await h.get('correction-file').onchange(),true,h.get('message').textContent);assert.equal(h.get('source-text').value,svg);assert.equal(h.storage.attempts,0);});
// Numeric controls and pointer shims preserve actual policy/domain/controller execution.
Object.defineProperty(Element.prototype,'value',{get(){return this._value??'';},set(value){this._value=String(value);}});
Object.defineProperty(Element.prototype,'classList',{get(){return {add(){},remove(){},contains(){return false;}};}});
Object.defineProperty(Element.prototype,'dataset',{get(){return this._dataset??={};}});
function inspector(h,group=false){
 for(const name of ['cancelItemPreview','cancelCanvasScale','abortCanvasScale','isLocked','entryVisible','renderSelection','groupTranslationContext','drawGroupTranslationPreview','renderGroupTranslation','drawGroupScalePreview','renderGroupScale','drawGroupRotationPreview','renderGroupRotation','groupScaleHandleModel','assertCanvasScaleContext','canvasScalePoint','getPt','beginCanvasScale','moveCanvasScale','finishCanvasScale','pointerDown'])vm.runInContext(code(name),h.c);
 h.run('state.items=[{id:"target",kind:"furniture",x:1,y:2,w:30,h:40,label:"Fabricated"},{id:"sibling",kind:"rect",x:50,y:20,w:10,h:10}]');
 h.c.selected=group?null:'target';h.c.selectedRefs=new Set(group?['item:target','item:sibling']:['item:target']);for(const name of ['selectionProposal','groupTranslationProposal','groupScaleProposal','groupRotationProposal','canvasScaleGesture','canvasScaleController','canvasGroupScaleController','landmarkMatch','active'])h.c[name]=null;h.c.tool='select';
 h.c.inventory=()=>h.run('state.items').map(item=>({id:item.id,ref:'item:'+item.id,kind:'item',object:item}));h.c.document.addEventListener=()=>{};
 const drawing=h.get('drawing');drawing.getScreenCTM=()=>({inverse(){return {};}});drawing.createSVGPoint=()=>({x:0,y:0,matrixTransform(){return {x:this.x,y:this.y};}});drawing.setPointerCapture=()=>{};drawing.releasePointerCapture=()=>{};
 h.run('renderSelection()');
}
function localPreview(h,kind){
 if(kind==='position'||kind==='size'){const input=h.get('selection-props').querySelectorAll('input').find(node=>node.getAttribute('aria-label')==='Selected item '+(kind==='size'?'w':'x'));input.value=kind==='size'?'35':'7';input.oninput();h.get('preview-item-changes').click();return {proposal:'selectionProposal',apply:'apply-item-adjustment'};}
 const controls={scale:['selected-scale-percent','150','preview-item-scale','selectionProposal','apply-item-adjustment'],rotation:['selected-rotation-angle','30','preview-item-rotation','selectionProposal','apply-item-adjustment'],'group translation':['group-translation-dx','3','preview-group-translation','groupTranslationProposal','apply-group-translation'],'group scale':['group-scale-percent','150','preview-group-scale','groupScaleProposal','apply-group-scale'],'group rotation':['group-rotation-angle','30','preview-group-rotation','groupRotationProposal','apply-group-rotation']};const [input,value,button,proposal,apply]=controls[kind];h.get(input).value=value;h.get(input).oninput();h.get(button).click();return {proposal,apply};
}
for(const kind of ['position','size','scale','rotation','group translation','group scale','group rotation'])for(const lateError of [false,true])test('actual '+kind+' manual Preview supersedes older file '+(lateError?'error':'success')+' and remains applicable',async()=>{const h=harness();inspector(h,kind.startsWith('group'));const payload=overlay(h),reading=deferred(h),before=h.snapshot();
 // overlay() creates its own fabricated target; restore the inspector selection from current real data.
 if(kind.startsWith('group')){h.run('state.items.push({id:"sibling",kind:"rect",x:50,y:20,w:10,h:10})');}
 h.run('renderSelection()');const generation=h.run('correctionReadGeneration'),controls=localPreview(h,kind);assert(h.run('!!'+controls.proposal),h.get('selection-props').textContent);assert(h.run('correctionReadGeneration')>generation);assert.equal(h.storage.attempts,0);const retained=plain(h.run(controls.proposal));if(lateError)reading.reject(Error('Superseded manual preview error'));else reading.resolve(JSON.stringify(payload));assert.equal(await reading.completion,false);assert.deepEqual(plain(h.run(controls.proposal)),retained);assert.equal(h.get(controls.apply).disabled,false);h.get(controls.apply).click();assert.equal(h.storage.writes,2);assert.equal(h.run('state.changeLog.length'),1);if(kind==='position')assert.equal(h.run('state.items[0].x'),7);if(kind==='size')assert.equal(h.run('state.items[0].w'),35);});
for(const kind of ['position','size','scale','rotation','group translation','group scale','group rotation'])test('new file revokes actual '+kind+' proposal and inline Apply during read',async()=>{const h=harness();inspector(h,kind.startsWith('group'));const controls=localPreview(h,kind);assert(h.run('!!'+controls.proposal));const before=h.snapshot(),reading=deferred(h);assert.equal(h.run(controls.proposal),null);assert.equal(h.get(controls.apply).disabled,true);h.get(controls.apply).click();assert.equal(h.snapshot(),before);assert.equal(h.storage.attempts,0);h.get('cancel-correction-review').click();reading.resolve('{}');assert.equal(await reading.completion,false);});
for(const group of [false,true])test('eligible '+(group?'group':'single')+' canvas handle owns newer intent; pending read cannot replace it',async()=>{const h=harness();inspector(h,group);const payload=request(h),reading=deferred(h),generation=h.run('correctionReadGeneration'),handle=new Element('circle');handle.setAttribute(group?'data-group-scale-handle':'data-scale-handle',group?'group':'target');handle.closest=selector=>selector===(group?'[data-group-scale-handle]':'[data-scale-handle]')?handle:null;h.c.handleEvent={button:0,pointerId:1,clientX:40,clientY:40,target:handle,preventDefault(){}};h.run('pointerDown(handleEvent)');assert(h.run('!!canvasScaleGesture'));assert(h.run('correctionReadGeneration')>generation);assert.equal(h.storage.attempts,0);reading.resolve(JSON.stringify(payload));assert.equal(await reading.completion,false);assert(h.run('!!canvasScaleGesture'));h.c.finishEvent={type:'pointerup',pointerId:1,clientX:50,clientY:50};h.run('finishCanvasScale(finishEvent)');assert(h.run(group?'!!groupScaleProposal':'!!selectionProposal'));h.get(group?'apply-group-scale':'apply-item-adjustment').click();assert.equal(h.storage.writes,2);});
for(const group of [false,true])test('selected new file cancels active '+(group?'group':'single')+' canvas scale gesture',async()=>{const h=harness();inspector(h,group);const handle=new Element('circle');handle.setAttribute(group?'data-group-scale-handle':'data-scale-handle',group?'group':'target');handle.closest=selector=>selector===(group?'[data-group-scale-handle]':'[data-scale-handle]')?handle:null;h.c.handleEvent={button:0,pointerId:1,clientX:40,clientY:40,target:handle,preventDefault(){}};h.run('pointerDown(handleEvent)');assert(h.run('!!canvasScaleGesture'));const before=h.snapshot(),reading=deferred(h);assert.equal(h.run('canvasScaleGesture'),null);h.get(group?'apply-group-scale':'apply-item-adjustment').click();assert.equal(h.snapshot(),before);assert.equal(h.storage.attempts,0);h.get('cancel-correction-review').click();reading.reject(Error('Cancelled read'));assert.equal(await reading.completion,false);});
test('ordinary inspector rendering, ineligible handle and plain selection do not claim new manual review intent',async()=>{const h=harness();inspector(h);const reading=deferred(h),generation=h.run('correctionReadGeneration');h.run('renderSelection()');assert.equal(h.run('correctionReadGeneration'),generation);h.c.invalidEvent={button:1,pointerId:1,target:new Element('rect')};h.run('beginCanvasScale(invalidEvent)');assert.equal(h.run('correctionReadGeneration'),generation);h.c.dragTarget=()=>null;h.c.photoPointerDown=()=>false;h.c.plainEvent={button:0,pointerId:1,clientX:1,clientY:1,target:new Element('g')};h.run('pointerDown(plainEvent)');assert.equal(h.run('correctionReadGeneration'),generation);assert.equal(h.storage.attempts,0);h.get('cancel-correction-review').click();reading.resolve('{}');assert.equal(await reading.completion,false);});

for(const group of [false,true])test('ineligible '+(group?'group':'single')+' numeric preview does not supersede an already selected file',async()=>{const h=harness();inspector(h,group);const payload=request(h),reading=deferred(h),generation=h.run('correctionReadGeneration');if(group){h.get('group-scale-percent').value='0';h.get('preview-group-scale').click();}else{h.get('selected-scale-percent').value='0';h.get('preview-item-scale').click();}assert.equal(h.run('correctionReadGeneration'),generation);assert.equal(h.storage.attempts,0);reading.resolve(JSON.stringify(payload));assert.equal(await reading.completion,true);});
// Combined backup/correction flows execute both production chooser bindings.
function projectChooser(h){
 const start=app.indexOf("$('project-file').onchange="),end=app.indexOf("$('load-svg').onclick=",start);
 assert(start>=0&&end>start,'Missing project chooser wiring');
 const generation=app.match(/^let projectImportGeneration=0;$/m)?.[0];
 assert(generation,'Missing project import generation');
 vm.runInContext(generation+'\n'+code('readProjectFile')+'\n'+app.slice(start,end),h.c);
 return read=>{const input=h.get('project-file');input.files=[{text:read}];input.value='fabricated-backup.json';const completion=input.onchange();assert.equal(input.value,'');return completion;};
}
function delayedText(){let resolve;const promise=new Promise(yes=>{resolve=yes;});return {promise,resolve};}
for(const profile of ['line','path'])test('committed '+profile+' correction retires a pending project backup before media writes',async()=>{
 const h=harness(),choose=projectChooser(h),read=delayedText();let mediaWrites=0;
 h.c.photoStore=async()=>{mediaWrites++;};
 const incoming=plain(h.run('state'));incoming.photos=[{id:'photo-incoming',name:'Fabricated incoming photo',x:null,y:null,angle:0,fov:60,range:100,dataUrl:'data:image/png;base64,AA=='}];
 const pending=choose(()=>read.promise);
 assert.equal(await select(h,request(h,profile)),true,h.get('message').textContent);
 assert.equal(h.run(profile==='line'?'applySourceJunction()':'applyPathJunction()'),true);
 const after=h.snapshot(),writes=h.storage.writes,notice=h.get('message').textContent;
 read.resolve(JSON.stringify(incoming));await pending;
 assert.equal(h.snapshot(),after);assert.equal(h.storage.writes,writes);assert.equal(mediaWrites,0);
 assert.equal(h.get('message').textContent,notice,'Late backup import must preserve correction feedback');
});
for(const profile of ['line','path'])test('a completed project backup import rejects a delayed '+profile+' correction',async()=>{
 const h=harness(),choose=projectChooser(h),payload=request(h,profile),reading=deferred(h);
 const incoming=plain(h.run('state'));incoming.projectId='synthetic-replacement';incoming.stateToken='replacement-token';incoming.revision='v2';incoming.name='Synthetic replacement';
 await choose(async()=>JSON.stringify(incoming));
 assert.equal(h.run('state.projectId'),'synthetic-replacement');assert.equal(h.storage.writes,1);
 const after=h.snapshot();reading.resolve(JSON.stringify(payload));
 assert.equal(await reading.completion,false);assert.equal(h.snapshot(),after);assert.equal(h.storage.writes,1);
 revoked(h);assert.match(h.get('message').textContent,/Project, source or visibility\/lock policy changed/);
});

async function stageGenericSource(h,route){
 h.run('state.comments=[{id:"comment-1",n:1,x:5,y:5,text:"Fabricated wall annotation",status:"open",history:[]}];state.nextId=2;');
 const draft=h.run('state.baseSvg').replace('x2="50"','x2="55"');
 if(route==='v1 file'){
  assert.equal(await select(h,{...legacy(h),newBaseSvg:draft,resolvedCommentIds:['comment-1'],changeSummary:'Adjust fabricated wall'}),true,h.get('message').textContent);
  assert.equal(h.get('source-comments').querySelectorAll('input')[0].checked,true);
  h.get('source-summary').value='Reviewed fabricated wall adjustment';
  h.get('source-text').value=draft.replace('x2="55"','x2="56"');
 }else if(route==='numeric'){
  for(const name of ['showSegment','proposeSegment'])vm.runInContext(code(name),h.c);
  h.get('architecture-segment').value='0';h.run('showSegment()');h.get('segment-bx').value='55';h.run('proposeSegment()');
 }else{
  h.run('openSource()');h.get('source-text').value=draft;h.run('checkSource()');
 }
 assert.equal(h.get('source-dialog').open,true);
 assert.equal(h.get('source-apply').disabled,false);
}
function observeGenericSourceApply(h){
 const boundaries=[],close=h.c.closeCorrectionDialog,report=h.c.reportAppliedSourceEdit;
 function assertConsumed(boundary){
  assert.equal(h.run('sourceExpected'),null,boundary+' must enter with source approval cleared');
  assert.equal(h.get('source-apply').disabled,true,boundary+' must enter with Apply disabled');
 }
 h.c.closeCorrectionDialog=id=>{
  assert.equal(id,'source-dialog');
  assertConsumed('Dialog close');
  boundaries.push('close');
  return close(id);
 };
 h.c.reportAppliedSourceEdit=(...args)=>{
  assertConsumed('Review reporter');
  assert.equal(h.get('source-dialog').open,false,'Review reporter must enter after the source dialog closes');
  boundaries.push('report');
  return report(...args);
 };
 return boundaries;
}

for(const route of ['direct','numeric','v1 file'])test(route+' generic Apply saves one current review',async()=>{
 const h=harness();
 h.run('wireConsistencyReview();runConsistencyReview()');
 await stageGenericSource(h,route);
 assert.equal(h.storage.attempts,1,'Preview must not write');
 const before=plain(h.run('state')),boundaries=observeGenericSourceApply(h);
 h.run('applySource()');
 assert.deepEqual(boundaries,['close','report']);
 const after=plain(h.run('state'));
 assert.equal(after.consistencyReports.length-before.consistencyReports.length,1,route+' report delta');
 assert.equal(h.storage.writes,3);
 assert.deepEqual(JSON.parse(h.storage.text),after);
 assert.notEqual(after.baseSvg,before.baseSvg);
 assert.equal(after.changeLog.length,1);
 assert.deepEqual(plain(h.run('history')),[before]);
 assert.deepEqual(plain(h.run('dimensionTexts(state.baseSvg)')),['10']);
 const current=plain(h.run('reviewContext()'));
 for(const [key,value] of Object.entries(current))assert.equal(after.consistencyReports.at(-1)[key],value,key);
 assert.deepEqual(after.consistencyReports[0],before.consistencyReports[0]);
 assert.equal(h.run('ConsistencyReview.isStale(state.consistencyReports[0],reviewContext())'),true);
 if(route==='v1 file'){
  assert.match(after.baseSvg,/x2="56"/);
  assert.equal(after.changeLog[0].summary,'Reviewed fabricated wall adjustment');
  assert.deepEqual(after.changeLog[0].commentIds,['comment-1']);
  assert.equal(after.comments[0].status,'done');
 }else assert.deepEqual(after.comments,before.comments);
 assert.equal(h.run('sourceExpected'),null);
 assert.equal(h.get('source-apply').disabled,true);
 assert.equal(h.get('source-dialog').open,false);
 assert(queuedDialogEvents.length>0);
 h.run('applySource()');
 assert.equal(h.storage.attempts,3);
 h.run('undo()');
 assert.deepEqual(plain(h.run('state')),{...before,consistencyReports:after.consistencyReports});
 assert.equal(h.run('ConsistencyReview.isStale(state.consistencyReports.at(-1),reviewContext())'),true);
 h.run('redo()');
 assert.deepEqual(plain(h.run('state')),after);
 assert.equal(h.run('ConsistencyReview.isStale(state.consistencyReports.at(-1),reviewContext())'),false);
});

for(const failure of ['edit storage','review storage','edit display','review display'])test('generic Apply handles '+failure,async()=>{
 const h=harness();
 h.run('wireConsistencyReview();runConsistencyReview()');
 await stageGenericSource(h,'v1 file');
 const before=plain(h.run('state')),draft=h.get('source-text').value,boundaries=observeGenericSourceApply(h);
 const savedReview=h.get('saved-review'),replaceChildren=savedReview.replaceChildren;
 if(failure==='edit storage')h.storage.failAt=2;
 if(failure==='review storage')h.storage.failAt=3;
 if(failure==='edit display')h.c.render=()=>{throw Error('Synthetic edit display failure');};
 if(failure==='review display')savedReview.replaceChildren=()=>{throw Error('Synthetic review display failure');};
 h.run('applySource()');
 if(failure==='edit storage'){
  assert.deepEqual(boundaries,[]);
  assert.equal(h.storage.attempts,2);
  assert.equal(h.storage.writes,1);
  assert.deepEqual(plain(h.run('state')),before);
  assert.equal(h.run('history.length'),0);
  assert(h.run('sourceExpected!==null'));
  assert.equal(h.get('source-dialog').open,true);
  assert.equal(h.get('source-apply').disabled,false);
  assert.equal(h.get('source-text').value,draft);
  h.run('applySource()');
 }
 assert.deepEqual(boundaries,['close','report']);
 const after=plain(h.run('state')),attempts=failure==='edit storage'?4:3;
 assert.equal(h.storage.attempts,attempts);
 assert.equal(h.storage.writes,failure==='review storage'?2:3);
 assert.deepEqual(JSON.parse(h.storage.text),after);
 assert.equal(after.comments[0].status,'done');
 assert.deepEqual(after.changeLog[0].commentIds,['comment-1']);
 assert.deepEqual(plain(h.run('history')),[before]);
 assert.equal(h.run('sourceExpected'),null);
 assert.equal(h.get('source-apply').disabled,true);
 assert.equal(h.get('source-dialog').open,false);
 assert.match(h.get('message').textContent,/Architectural revision applied.*Undo is available/);
 if(failure==='edit display')assert.match(h.get('message').textContent,/Edit saved, but the display could not refresh: Synthetic edit display failure.*Consistency review saved/);
 if(failure==='review display')assert.match(h.get('message').textContent,/Consistency review saved, but its display could not refresh: Synthetic review display failure/);
 h.run('applySource()');
 assert.equal(h.storage.attempts,attempts);
 assert.deepEqual(plain(h.run('state')),after);
 if(failure==='review storage'){
  assert.deepEqual(after.consistencyReports,before.consistencyReports);
  assert.match(h.get('message').textContent,/Review was not saved.*Run current revision/);
  assert.equal(h.get('save-status').textContent,'Source edit saved locally. Consistency review was not saved.');
  h.get('rerun-review').click();
  assert.equal(h.storage.writes,3);
  assert.equal(h.run('ConsistencyReview.isStale(state.consistencyReports.at(-1),reviewContext())'),false);
  assert.equal(h.run('history.length'),1);
 }else assert.equal(after.consistencyReports.length,2);
 savedReview.replaceChildren=replaceChildren;
});
test('a failed edit write cannot be retried after a policy change',async()=>{
 const h=harness();
 await stageGenericSource(h,'v1 file');
 h.storage.failAt=1;
 h.run('applySource()');
 assert.equal(h.storage.attempts,1);
 assert(h.run('sourceExpected!==null'));
 h.run('state.layers.base=false');
 const before=h.snapshot();
 h.run('applySource()');
 assert.equal(h.snapshot(),before);
 assert.equal(h.storage.attempts,1);
 assert.match(h.get('source-results').textContent,/policy changed/);
});
test('unchanged canonical SVG still commits and refreshes without selected comments',()=>{
 const h=harness();
 h.run('state.baseSvg=new XMLSerializer().serializeToString(sourceWithIds(state.baseSvg));openSource()');
 const before=h.run('state.baseSvg'),boundaries=observeGenericSourceApply(h);
 assert.equal(h.run('checkSource()'),before);
 assert.equal(h.storage.attempts,0);
 h.run('applySource()');
 assert.deepEqual(boundaries,['close','report']);
 assert.equal(h.run('state.baseSvg'),before);
 assert.equal(h.run('state.changeLog.length'),1);
 assert.equal(h.run('state.consistencyReports.length'),1);
 assert.equal(h.storage.writes,2);
});
for(const event of ['cancel','close'])test('generic source '+event+' revokes Apply without writes',async()=>{
 const h=harness();
 await stageGenericSource(h,'v1 file');
 const before=h.snapshot(),dialog=h.get('source-dialog');
 if(event==='cancel')dialog.cancel();
 else{dialog.close();flushCloseEvents(h);}
 h.run('applySource()');
 assert.equal(h.run('sourceExpected'),null);
 assert.equal(h.snapshot(),before);
 assert.equal(h.storage.attempts,0);
});

const failures=[];for(const {name,run}of tests){try{await run();}catch(error){failures.push(name);console.error('FAIL '+name+'\n'+error.stack);}}assert.equal(failures.length,0,failures.join('; '));console.log('PASS: '+tests.length+' production source-operation import cases; original-request readonly staging, exclusive namespaces, selected-file approval revocation, controlled async generations, current source/policy and guarded transactions. Native chooser/XML/live providers remain separate.');

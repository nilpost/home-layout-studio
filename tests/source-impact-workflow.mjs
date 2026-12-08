import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {webcrypto} from 'node:crypto';
import '../src/geometry.js';
import '../src/room-boundaries.js';
import '../src/measurement-anchors.js';
import '../src/measurement-chains.js';
import '../src/opening-bindings.js';
import '../src/asset-records.js';
import '../src/layer-items.js';
import '../src/review-history.js';
import '../src/consistency-review.js';
import '../src/item-adjustments.js';
import '../src/overlay-footprint.js';
const app=fs.readFileSync(new URL('../src/app.js',import.meta.url),'utf8'),clone=v=>JSON.parse(JSON.stringify(v));
function code(name){const start=app.search(new RegExp('^(?:async )?function '+name+'\\(','m'));assert.ok(start>=0,'Missing '+name);const end=app.indexOf('\n',start),line=app.slice(start,end);return line.endsWith('{')?app.slice(start,app.indexOf('\n}',start)+2):line;}
class Element{
 constructor(tag='div'){this.tag=tag;this.children=[];this.attrs={};this.value='';this.textContent='';this.hidden=false;this.disabled=false;this.events={};}
 set innerHTML(_value){throw Error('Source impact must render with safe DOM text');}
 append(...nodes){this.children.push(...nodes);}replaceChildren(...nodes){this.children=nodes;this.textContent='';}setAttribute(k,v){this.attrs[k]=String(v);}removeAttribute(k){delete this.attrs[k];}getAttribute(k){return this.attrs[k]??null;}addEventListener(k,fn){this.events[k]=fn;}showModal(){}close(){}querySelectorAll(){return [];}click(){this.onclick?.();}
}
const beforeSvg='<svg id="synthetic-before"/>',changedSvg='<svg id="synthetic-changed"/>',renumberedSvg='<svg id="synthetic-renumbered"/>',crossingSvg='<svg id="synthetic-crossing"/>',unsupportedSvg='<svg id="synthetic-unsupported"/>';
const baseModel=()=>({segments:[{id:'left',kind:'wall',a:[0,0],b:[40,0]},{id:'gap',kind:'opening',a:[40,0],b:[60,0]},{id:'right',kind:'wall',a:[60,0],b:[100,0]}],dimensions:[{id:'dim-left',value:40,a:[0,-10],b:[40,-10],unit:'mm',unitStatus:'verified'},{id:'dim-gap',value:20,a:[40,-10],b:[60,-10],unit:'mm',unitStatus:'verified'},{id:'dim-right',value:40,a:[60,-10],b:[100,-10],unit:'mm',unitStatus:'verified'},{id:'dim-total',value:100,a:[0,-20],b:[100,-20],unit:'mm',unitStatus:'verified'}],fixtures:[],unsupported:[],calibration:{drawingUnits:1,realMillimetres:1,status:'verified'},dimensionTolerancePercent:1});
function context(){
 const elements=new Map(),get=id=>{if(!elements.has(id))elements.set(id,new Element());return elements.get(id);};const models=new Map([[beforeSvg,baseModel()],[changedSvg,baseModel()],[renumberedSvg,baseModel()],[crossingSvg,baseModel()],[unsupportedSvg,baseModel()]]);models.get(changedSvg).segments[2].b=[110,0];models.get(changedSvg).dimensions[2].value=50;models.get(renumberedSvg).segments[2].id='right:0';models.get(renumberedSvg).dimensions[2].id='dim-right-renumbered';models.get(crossingSvg).segments.push({id:'new-unlinked-wall',kind:'wall',a:[50,-10],b:[50,10]});models.get(unsupportedSvg).segments=[];models.get(unsupportedSvg).dimensions=[];models.get(unsupportedSvg).unsupported=['synthetic CSS transform unsupported'];
 const state={schemaVersion:1,projectId:'synthetic-project',stateToken:'synthetic-token',revision:'v0',baseSvg:beforeSvg,viewBox:[0,-20,120,60],name:'Synthetic project',note:'',items:[],comments:[],photos:[],assets:[],objectSettings:{},original:null,nextId:1,layers:{base:true},measurementAnchors:[],measurementChains:[],openingBindings:[],measurementTolerancePercent:1,calibration:{drawingUnits:1,realMillimetres:1,status:'verified'},consistencyReports:[]};
 const c=vm.createContext({closeCorrectionDialog:()=>get('source-dialog').close(),reviewAttempts:0,reportAppliedSourceEdit(){c.reviewAttempts++;},DOMParser:class{parseFromString(){return {documentElement:{localName:'svg',getAttribute:()=>null,querySelectorAll:()=>[]},querySelectorAll:()=>[],getElementById:()=>null};}},state,clone,JSON,crypto:webcrypto,Blob,Date,Set,Map,LayoutGeometry,RoomBoundaries:{evaluate:input=>RoomBoundaries.evaluate(clone(input))},MeasurementAnchors,MeasurementChains,OpeningBindings,AssetRecords,LayerItems,ReviewHistory,ConsistencyReview,ItemAdjustments,OverlayFootprint,NS:'http://www.w3.org/2000/svg',history:[],future:[],sourceExpected:null,$:get,document:{createElement:tag=>new Element(tag),createElementNS:(_ns,tag)=>new Element(tag),createTextNode:text=>({textContent:text,children:[]})},saveWrites:0,saveLocal(){c.saveWrites++;return !c.storageFail;},storageFail:false,notify:text=>get('message').textContent=text,render(){},sourceLockFail:false,assertSourceLocks(){if(c.sourceLockFail)throw Error('Synthetic locked source');},geometryOf:svg=>clone(models.get(svg??c.state.baseSvg)||baseModel()),safeSVG:s=>{if(s==='malformed')throw Error('Synthetic invalid SVG');return s;},sourceWithIds:s=>s,XMLSerializer:class{serializeToString=s=>s;},parseVB:()=>[0,-20,120,60],OriginalOverlay:{validate(){}},validatePhotos(){},recordChange:(...args)=>ReviewHistory.recordChange(c.state,...args),sourceChanges:()=>[{id:'right',before:'synthetic-before',after:'synthetic-after'}],dimensionTexts:svg=>(models.get(svg)?.dimensions||[]).map(d=>String(d.value)),resolveComments(){}});
 c.models=models;
 for(const name of ['make','sourceHash','roomReviewInput','reviewContext','report','reportText','sourceImpactModel','renderSourceImpact','invalidateSourceImpact','wireSourceImpact','roomPolicySnapshot','openSource','checkSource','applySource','mutate','validProject','restoreSnapshot'])vm.runInContext(code(name),c);
 const sourceHash=c.sourceHash(beforeSvg),ep=(segmentId,endpoint)=>({segmentId,endpoint});
 c.state.measurementAnchors=[['left-span','dim-left',ep('left','a'),ep('left','b')],['gap-span','dim-gap',ep('gap','a'),ep('gap','b')],['right-span','dim-right',ep('right','a'),ep('right','b')],['total-span','dim-total',ep('left','a'),ep('right','b')]].map(([id,dimensionId,start,end])=>MeasurementAnchors.createBinding({id,projectId:state.projectId,dimensionId,start,end,sourceHash}));
 c.state.measurementChains=[MeasurementChains.createChain({id:'synthetic-chain',projectId:state.projectId,spanAnchorIds:['left-span','gap-span','right-span'],totalAnchorId:'total-span',sourceHash})];c.state.openingBindings=[OpeningBindings.createBinding({id:'synthetic-opening',projectId:state.projectId,openingSegmentId:'gap',startJamb:ep('left','b'),endJamb:ep('right','a'),sourceHash})];c.wireSourceImpact();return c;
}
const snap=c=>JSON.stringify({state:c.state,history:c.history,future:c.future,writes:c.saveWrites,reviews:c.reviewAttempts});
{
 const c=context(),before=snap(c),models=JSON.stringify([...c.models]);c.openSource();assert.equal(snap(c),before);assert.equal(c.$('source-text').value,beforeSvg);const same=c.sourceImpactModel(beforeSvg,beforeSvg);assert.equal(same.sourceChanged,false);assert.equal(same.totals.segments,0);assert.equal(same.currentReport.anchoredReview.status,'pass');assert.equal(same.currentReport.chainReview.status,'pass');assert.equal(same.currentReport.openingReview.status,'pass');
 c.$('source-text').value=changedSvg;assert.equal(c.checkSource(),changedSvg);assert.equal(snap(c),before);assert.equal(JSON.stringify([...c.models]),models);const result=c.sourceImpactModel(beforeSvg,changedSvg);assert.deepEqual(clone(result.changedSegments.map(r=>r.id)),['right']);assert.deepEqual(clone(result.changedDimensions.map(r=>r.id)),['dim-right']);assert.deepEqual(new Set(result.anchors.map(r=>r.id)),new Set(['left-span','gap-span','right-span','total-span']));assert.deepEqual(clone(result.chains.map(r=>r.id)),['synthetic-chain']);assert.equal(result.openings[0].id,'synthetic-opening');assert.equal(result.openings[0].direct,true);for(const raw of [result.draftReport.anchoredReview,result.draftReport.chainReview,result.draftReport.openingReview])assert.equal(raw.status,'unknown','Stored binding hashes must not be updated to grant draft pass');assert.ok(result.draftReport.anchoredReview.findings.every(f=>f.evidence.reasons.includes('stale-binding')));assert.equal(result.beforeHash,c.sourceHash(beforeSvg));assert.equal(result.draftHash,c.sourceHash(changedSvg));assert.equal(snap(c),before);
 const phases=c.$('source-impact-diagram').children.map(n=>n.getAttribute('data-source-impact-phase'));assert.ok(phases.includes('before'));assert.ok(phases.includes('draft'));assert.ok(phases.includes('neighbor'));assert.equal(c.$('source-impact-diagram').getAttribute('hidden'),null);c.$('source-text').oninput();assert.equal(c.$('source-impact-diagram').children.length,0);assert.equal(c.$('source-impact-diagram').getAttribute('hidden'),'');assert.equal(c.$('source-impact-list').children.length,0);assert.equal(c.$('source-results').textContent,'');assert.match(c.$('source-impact-status').textContent,/refresh|check/i);assert.equal(snap(c),before);
 for(const event of ['cancel','close']){c.$('source-text').value=changedSvg;c.checkSource();c.$('source-dialog').events[event]();assert.equal(c.$('source-impact-diagram').children.length,0);assert.equal(snap(c),before);}
}
{
 const c=context(),before=snap(c),result=c.sourceImpactModel(beforeSvg,renumberedSvg);assert.ok(result.changedSegments.some(r=>r.id==='right'&&r.draft===null&&r.unresolved));assert.ok(result.changedSegments.some(r=>r.id==='right:0'&&r.before===null&&r.unresolved));assert.ok(result.anchors.some(r=>r.id==='right-span'&&r.unresolved));assert.equal(result.chains[0].draft.status,'unknown');assert.equal(result.openings[0].unresolved,true);assert.equal(result.openings[0].draft.status,'unknown');c.renderSourceImpact(result);assert.ok(c.$('source-impact-list').children.some(n=>/no replacement guessed/.test(n.textContent)));assert.equal(c.state.measurementAnchors.find(r=>r.id==='right-span').end.segmentId,'right');assert.equal(snap(c),before);
}
{
 const c=context(),before=snap(c),result=c.sourceImpactModel(beforeSvg,crossingSvg),opening=result.openings.find(r=>r.id==='synthetic-opening');assert.equal(opening.direct,false);assert.equal(opening.diagnosticChanged,true);assert.equal(opening.draft.status,'unknown');assert.ok(opening.draft.evidence.violations.includes('wall-crosses-opening'));assert.ok(opening.draft.evidence.conflictingWallIds.includes('new-unlinked-wall'));c.renderSourceImpact(result);assert.ok(c.$('source-impact-list').children.some(n=>/new-unlinked-wall/.test(n.textContent)));assert.equal(snap(c),before);
 const unsupported=c.sourceImpactModel(beforeSvg,unsupportedSvg);assert.equal(unsupported.unsupported.draft,1);assert.equal(unsupported.draftReport.anchoredReview.status,'unknown');assert.equal(unsupported.draftReport.openingReview.status,'unknown');assert.ok(unsupported.anchors.every(r=>r.unresolved));c.renderSourceImpact(unsupported);assert.match(c.$('source-impact-status').textContent,/unsupported.*unknown/i);assert.equal(snap(c),before);
}
{
 const c=context(),source='<svg id="synthetic-many"/>',model=baseModel(),hostile='<img/onerror=alert(1)>';model.segments.push({id:hostile,kind:'wall',a:[0,50],b:[100,50]},...Array.from({length:150},(_,i)=>({id:'synthetic-extra-'+i,kind:'wall',a:[0,100+i],b:[100,100+i]})));c.models.set(source,model);const before=snap(c),result=c.sourceImpactModel(beforeSvg,source);assert.equal(result.totals.segments,151);assert.equal(result.changedSegments.length,100);assert.equal(result.diagram.length,60);assert.equal(result.truncated,true);c.renderSourceImpact(result);assert.match(c.$('source-impact-status').textContent,/bounded.*omitted from display: 51 list entries/i);assert.ok(c.$('source-impact-list').children.some(n=>n.textContent.includes(hostile)));assert.ok(c.$('source-impact-list').children.every(n=>n.tag==='p'));assert.ok(c.$('source-impact-diagram').children.length<=120);const viewBox=c.$('source-impact-diagram').getAttribute('viewBox').split(/[ ,]+/).map(Number);assert.equal(viewBox.length,4);assert.ok(viewBox.every(Number.isFinite));assert.ok(viewBox[2]>0&&viewBox[3]>0);assert.equal(snap(c),before);
}
{
 const c=context();c.openSource();c.$('source-text').value=changedSvg;c.state.stateToken='changed-after-open';const before=snap(c);c.applySource();assert.equal(snap(c),before);assert.match(c.$('source-results').textContent,/changed.*reopen/i);
 const locked=context();locked.openSource();locked.$('source-text').value=crossingSvg;locked.sourceLockFail=true;const lockedBefore=snap(locked);locked.applySource();assert.equal(snap(locked),lockedBefore);assert.match(locked.$('source-results').textContent,/locked/i);
 const labels=context();labels.openSource();labels.$('source-text').value=changedSvg;const labelBefore=snap(labels);labels.applySource();assert.equal(snap(labels),labelBefore);assert.match(labels.$('source-results').textContent,/label removed/i);
 const quota=context();quota.openSource();quota.$('source-text').value=crossingSvg;quota.storageFail=true;const original=clone(quota.state);quota.applySource();assert.deepEqual(clone(quota.state),original);assert.equal(quota.history.length,0);assert.equal(quota.future.length,0);assert.equal(quota.saveWrites,1);assert.equal(quota.reviewAttempts,0);
}
for(const change of [
 c=>{c.state.layers.base=false;},
 c=>{c.state.objectSettings['base:left']={hidden:true};},
 c=>{c.state.baseLayerVisibility={walls:false};},
 c=>{c.state.hiddenBaseLayers=['walls'];},
 c=>{c.state.baseSvg=renumberedSvg;}
]){
 const c=context();
 c.sourceHash=()=> 'same-hash';
 c.openSource();
 c.$('source-text').value=crossingSvg;
 const tuple=clone(c.reviewContext());
 change(c);
 assert.deepEqual(clone(c.reviewContext()),tuple);
 const before=snap(c);
 c.applySource();
 assert.match(c.$('source-results').textContent,/changed.*reopen/i);
 assert.equal(snap(c),before);
}
{
 const c=context();
 c.openSource();c.$('source-text').value='malformed';const before=snap(c);
 c.applySource();assert.equal(snap(c),before);
 assert.match(c.$('source-results').textContent,/invalid SVG/);
}
{
 const c=context(),annotationSvg='<svg id="synthetic-annotation-only"/>';c.models.set(annotationSvg,baseModel());const before=snap(c),result=c.sourceImpactModel(beforeSvg,annotationSvg);assert.equal(result.changedSegments.length,0);assert.equal(result.changedDimensions.length,0);assert.equal(result.totals.anchors,4);assert.equal(result.totals.chains,1);assert.ok(result.anchors.every(r=>r.draft.status==='unknown'));assert.equal(result.chains[0].draft.status,'unknown');c.renderSourceImpact(result);assert.match(c.$('source-impact-status').textContent,/4 endpoint bindings.*1 chains/i);assert.equal(snap(c),before);
}
{
 const c=context(),frameId='svg-root-user-space';
 const lines=[
  {id:'ring-top',kind:'wall',a:[0,0],b:[20,0]},
  {id:'ring-top-end',kind:'wall',a:[20,0],b:[40,0]},
  {id:'ring-right',kind:'wall',a:[40,0],b:[40,30]},
  {id:'ring-bottom',kind:'wall',a:[40,30],b:[0,30]},
  {id:'ring-left',kind:'wall',a:[0,30],b:[0,0]},
 ];
 for(const source of [beforeSvg,changedSvg,renumberedSvg,crossingSvg,unsupportedSvg]){
  c.models.get(source).segments=clone(lines);
 }
 c.models.get(changedSvg).segments[0].a=[5,0];
 const closedSvg='<svg id="synthetic-ring-closed"/>';
 const closed=clone(c.models.get(beforeSvg));
 // Move a shared corner on both adjoining edges to preserve closure.
 closed.segments[0].b=[25,0];
 closed.segments[1].a=[25,0];
 // A source-only change exercises the unchanged-endpoint case independently.
 const sourceOnlySvg='<svg id="synthetic-ring-source-only"/>';
 c.models.set(sourceOnlySvg,clone(c.models.get(beforeSvg)));
 c.models.set(closedSvg,closed);
 c.models.get(renumberedSvg).segments[0].id='replacement-top';
 c.models.get(crossingSvg).segments.push(clone(lines[0]));
 const hash=c.sourceHash(beforeSvg);
 c.state.roomBoundaries=[RoomBoundaries.createDeclaration({
  id:'synthetic-room-ring',projectId:c.state.projectId,sourceHash:hash,frameId,
  intent:'enclosure',edges:lines.map(({id})=>({segmentId:id,startEndpoint:'a'})),
 })];
 const before=snap(c);
 c.openSource();
 const preview=svg=>{
  c.$('source-text').value=svg;
  assert.equal(c.checkSource(),svg);
  const row=c.$('source-impact-list').children.find(p=>p.textContent.startsWith('Room boundary synthetic-room-ring ·'));
  assert.ok(row,'Rendered preview must identify the saved declaration');
  assert.match(row.textContent,/current pass.*draft unknown.*stale-declaration-source/);
  assert.equal(snap(c),before);
  return row.textContent;
 };
 assert.match(preview(changedSvg),/final-closure-mismatch/);
 for(const svg of [closedSvg,sourceOnlySvg]){
  const row=preview(svg);
  assert.match(row,/draft unknown \(stale-declaration-source\)$/);
 }
 assert.match(preview(renumberedSvg),/ring-top.*missing-segment-reference/);
 assert.match(preview(crossingSvg),/ring-top.*ambiguous-segment-reference/);
 assert.match(preview(unsupportedSvg),/upstream-unsupported-evidence/);
 c.$('source-dialog').events.cancel();
 assert.equal(c.$('source-impact-list').children.length,0);
 assert.equal(c.state.roomBoundaries[0].sourceHashAtCreation,hash);
 assert.equal(c.saveWrites,0);
 assert.equal(snap(c),before);

 const limitedSvg='<svg id="synthetic-invalid-room-evidence"/>';
 const limitedModel=clone(c.models.get(beforeSvg));
 limitedModel.segments.push({...lines[0],id:'x'.repeat(301)});
 c.models.set(limitedSvg,limitedModel);
 c.$('source-text').value=limitedSvg;
 c.checkSource();
 assert.ok(c.$('source-impact-list').children.some(row=>
  /Room boundary synthetic-room-ring · current pass → draft unknown.*Invalid segment evidence identity/.test(row.textContent)));
 assert.equal(snap(c),before);

 const ring=c.state.roomBoundaries[0];
 c.state.roomBoundaries=Array.from({length:101},(_,i)=>({...ring,id:'synthetic-ring-'+i}));
 const boundedBefore=snap(c);
 c.$('source-text').value=sourceOnlySvg;
 c.checkSource();
 const impact=c.sourceImpactModel(beforeSvg,sourceOnlySvg);
 assert.equal(impact.truncated,true,'Shared model must flag the row omitted from strict junction previews');
 assert.equal(impact.totals.boundaries,101);
 assert.equal(c.$('source-impact-list').children.filter(row=>row.textContent.startsWith('Room boundary ')).length,100);
 assert.match(c.$('source-impact-status').textContent,/101 room boundaries.*Omitted from display: 1 list entries/);
 assert.equal(snap(c),boundedBefore);
}
console.log('PASS: source impact read-only current/draft review, explicit/transitive dependencies, missing IDs without guessing, unlinked crossing diagnostics, bounded room boundary and diagram previews, invalidation and original apply guards.');

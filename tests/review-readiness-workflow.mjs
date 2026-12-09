import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {webcrypto} from 'node:crypto';
import '../src/consistency-review.js';
import '../src/review-history.js';
import '../src/room-boundaries.js';

const originalSource=process.argv[2]==='original';
const source=originalSource?fs.readFileSync(0,'utf8'):fs.readFileSync(new URL('../src/app.js',import.meta.url),'utf8');
const mutations={
 swappedFindingSources: [
  "if(key!=='added')row.append(savedFindingEvidence('Baseline',before.get(id)));\n   if(key!=='removed')row.append(savedFindingEvidence('Selected run',after.get(id)));",
  "if(key!=='added')row.append(savedFindingEvidence('Baseline',(key==='changed'?after:before).get(id)));\n   if(key!=='removed')row.append(savedFindingEvidence('Selected run',(key==='changed'?before:after).get(id)));"
 ],
 retainedFindingDetails: ['clearDetails();\n  controls.hidden=true;', 'disclosure.open=false;\n  disclosure.hidden=true;\n  controls.hidden=true;'],
 baseline: ["choices.get(select.value)", "choices.get(generation+'-'+(index-1))"],
 lifecycle: ["state.consistencyReports!==runs||runs.length!==orderedRuns.length||runs.some((run,i)=>run!==orderedRuns[i])||", ""],
 comparability: ["if(reviewCoverageScope(baseline)!==reviewCoverageScope(current))", "if(false)"],
 geometryAvailability: ["geometry-unavailable$|", ""],
 boundaryAvailability: ["boundary-review-unavailable$|", ""]
};
const mutation=originalSource?null:process.argv[2];
if(mutation)assert.ok(Object.hasOwn(mutations,mutation)&&source.includes(mutations[mutation][0]),'Mutation anchor must exist');
const app=mutation?source.replace(...mutations[mutation]):source;
const svgReaderStart=app.indexOf('let architecturalSvgReadGeneration=');
const svgReaderEnd=app.indexOf('function fileText(',svgReaderStart);
function installSvgReader(context){
 const policy=app.match(/^function roomPolicySnapshot\(\).*$/m)[0];
 vm.runInContext(policy+'\n'+app.slice(svgReaderStart,svgReaderEnd),context);
}
const html=fs.readFileSync(new URL('../index.html',import.meta.url),'utf8');
function production(name){
 const lines=app.split('\n');
 const start=lines.findIndex(line=>new RegExp('^(async )?function '+name+'\\(').test(line));
 assert.ok(start>=0,'Missing production function '+name);
 if(lines[start].endsWith('}'))return lines[start];
 const end=lines.indexOf('}',start);
 assert.ok(end>start,'Missing end of '+name);
 return lines.slice(start,end+1).join('\n');
}

class Element {
 constructor(tag){this.tag=tag;}
 set innerHTML(_value){throw Error('Use plain text for review evidence');}
 children=[];
 value='';
 disabled=false;
 open=false;
 #text='';
 set textContent(value){this.#text=String(value);this.children=[];}
 get textContent(){return this.#text+this.children.map(child=>child.textContent).join('\n');}
 replaceChildren(){this.textContent='';}
 append(...nodes){this.children.push(...nodes);}
 showModal(){this.open=true;}
 close(){this.open=false;}
 click(){if(!this.disabled)return this.onclick?.();}
}

for(const id of ['review-readiness','review-readiness-counts','review-readiness-pending','review-run-message','review-baseline-controls','review-baseline','save-project']){
 assert.ok(html.includes('id="'+id+'"'),id+' is mounted');
}
const backupMarkup=html.match(/<button\b[^>]*\sid="save-project"[^>]*>/i)?.[0];
assert.ok(backupMarkup,'Backup is a button in the production HTML');
const elements=new Map();
const get=id=>{
 if(!elements.has(id)){
  const element=new Element();
  if(id==='save-project')element.disabled=/\sdisabled(?=[\s=>/])/i.test(backupMarkup);
  elements.set(id,element);
 }
 return elements.get(id);
};
const clone=value=>JSON.parse(JSON.stringify(value));
const baseSvg='<svg viewBox="0 0 10 10"><line id="fabricated-wall" x2="10"/></svg>';
const replacementSvg=baseSvg.replace('x2="10"','x2="9"');
const original={name:'Fabricated plan.pdf',kind:'pdf',assetKey:'original',rasterKey:'raster',page:2,pageCount:3,x:0,y:0,w:10,h:10,rotation:0,opacity:0.5};
const media=new Map([['original','data:application/pdf;base64,AA=='],['raster','data:image/png;base64,AA==']]);
const state={schemaVersion:1,projectId:'fixture-project',stateToken:'fixture-state',revision:'v1',name:'Fixture',note:'',baseSvg,items:[],comments:[],photos:[],assets:[],consistencyReports:[],original};
const downloads=[];
let quotaFailure=false,writes=0,writeAttempts=0,storedProject;
const c=vm.createContext({
 state,crypto:webcrypto,Blob,$:get,KEY:'fixture-key',storageWriteFailed:false,history:[],future:[],projectImportGeneration:0,selectedRefs:new Set(),
 ReviewHistory,document:{createElement:tag=>new Element(tag),querySelector:()=>get('sidebar')},
 roomReviewInput:()=>{throw Error('Fixture has no declared boundaries');},
 inventory:()=>[{kind:'base',id:'fabricated-wall',ref:'base:fabricated-wall'}],
 assertSourceLocks(){},safeSVG:svg=>svg,parseVB:()=>[0,0,10,10],sourceWithIds:svg=>svg,editableNodes:()=>[{id:'fabricated-wall'}],
 DOMParser:class{parseFromString(svg){return svg;}},
 XMLSerializer:class{serializeToString(svg){return svg;}},
 photoLoad:key=>media.get(key),photoStore:(key,data)=>media.set(key,data),
 download:(name,blob)=>downloads.push({name,blob}),
 localStorage:{setItem(_key,value){writeAttempts++;if(quotaFailure)throw Error('Fixture quota exceeded');storedProject=value;writes++;}}
});
for(const name of ['consistency-review','room-boundaries','asset-records','measurement-anchors','measurement-chains','opening-bindings','layer-items','original-overlay']){
 vm.runInContext(fs.readFileSync(new URL('../src/'+name+'.js',import.meta.url),'utf8'),c);
}
for(const name of ['cancelItemPreview','renderScaleSummary','renderOriginal','syncDrawingStyle','syncLayerControls','renderPhotos','renderPhotoInspector','renderBaseLayerControls','renderArchitecture','renderBase','renderObjects','renderComments','renderSelection','renderLayerList','renderBaseHits','renderItemHighlights','setView','cancelLandmarkMatch']){
 c[name]=()=>{};
}
vm.runInContext(`function clone(value){return JSON.parse(JSON.stringify(value));}
function report(){
 return {segments:1,walls:1,fixtures:0,issues:[{code:'wall-crossing',ids:['fabricated-wall'],evidence:['Fabricated source span']}],unsupported:['Fabricated unsupported curve']};
}`,c);
const functions=['sourceHash','reviewContext','showSavedReview','reviewOptions','runConsistencyReview','reportAppliedSourceEdit','validate','wireConsistencyReview','notify','saveLocal','jsonExport','mutate','validProject','validatePhotos','render','normalizedLayers','importJSON','readProjectFile'];
const baselineCode=app.slice(app.indexOf('function reviewRunLabel'),app.indexOf('function showSavedReview'));
vm.runInContext(baselineCode+functions.map(production).join('\n'),c);
const svgHandlerStart=app.indexOf("$('svg-file').onchange=");
const svgHandlerEnd=app.indexOf(";$('handoff')",svgHandlerStart);
assert.ok(svgHandlerStart>=0&&svgHandlerEnd>svgHandlerStart);
vm.runInContext(app.slice(svgHandlerStart,svgHandlerEnd),c);
const backupBinding=app.match(/\$\('save-project'\)\.onclick=jsonExport/);
assert.ok(backupBinding);
vm.runInContext(backupBinding[0],c);

c.wireConsistencyReview();
c.validate();
assert.match(get('review-readiness').textContent,/No saved review/);
assert.equal(writes,0,'Opening the summary is read-only');
assert.equal(get('export-review').disabled,true);
get('rerun-review').onclick();
assert.match(get('review-readiness').textContent,/Current saved evidence/,get('review-run-message').textContent);
assert.match(get('review-readiness-counts').textContent,/Source hash .*1 fail.*unknown.*not checked/);
assert.match(get('review-readiness-pending').textContent,/Source notation · unknown.*Original page provenance/);
assert.match(get('review-findings').textContent,/Source evidence and limitations[\s\S]*Fabricated source span/);
assert.match(get('review-findings').textContent,/UNKNOWN[\s\S]*Fabricated unsupported curve/);
const saved=clone(c.state.consistencyReports[0]);
assert.deepEqual(clone(c.state.original),original);

c.mutate(()=>{c.state.note='Fabricated ordinary edit';});
assert.match(get('review-readiness').textContent,/stale/);
assert.deepEqual(clone(c.state.consistencyReports),[saved]);
const previousWrites=writes;
quotaFailure=true;
get('rerun-review').onclick();
assert.equal(writes,previousWrites);
assert.match(get('review-run-message').textContent,/Review was not saved/);
assert.match(get('review-readiness').textContent,/stale/);
assert.deepEqual(clone(c.state.consistencyReports),[saved]);
quotaFailure=false;
get('rerun-review').onclick();
assert.match(get('review-readiness').textContent,/Current saved evidence/,get('review-run-message').textContent);
get('saved-review').value='0';
get('saved-review').onchange();
assert.match(get('review-status').textContent,/STALE/);
assert.match(get('review-readiness').textContent,/Current saved evidence/,'Browsing history must leave the current summary attached to current evidence');

installSvgReader(c);
get('svg-file').files=[{text:()=>replacementSvg}];
await get('svg-file').onchange();
assert.equal(c.state.baseSvg,replacementSvg);
assert.match(get('review-readiness').textContent,/Current saved evidence/);
get('export-review').onclick();
assert.deepEqual(JSON.parse(await downloads.at(-1).blob.text()),{report:clone(c.state.consistencyReports.at(-1)),staleAtExport:false});
const beforeBackup=downloads.length;
await get('save-project').click();
assert.equal(downloads.length,beforeBackup+1,'Clicking Export JSON with unresolved findings must download a backup');
const backup=JSON.parse(await downloads.at(-1).blob.text());
assert.ok(downloads.at(-1).name.startsWith('layout-private-'));
assert.equal(backup.baseSvg,replacementSvg);
assert.deepEqual(backup.consistencyReports,clone(c.state.consistencyReports));
assert.deepEqual(backup.consistencyReports[0],saved);
assert.deepEqual(backup.original,{...original,dataUrl:media.get('original'),rasterDataUrl:media.get('raster')});

async function importProject(project){
 await c.readProjectFile({files:[{text:async()=>JSON.stringify(project)}]});
 assert.match(get('message').textContent,/Private project imported/);
}
await importProject({...backup,projectId:'foreign-fixture'});
assert.match(get('review-readiness').textContent,/stale/);
assert.deepEqual(clone(c.state.consistencyReports),backup.consistencyReports);
assert.equal(c.state.original.page,original.page);
assert.equal(media.get(c.state.original.assetKey),backup.original.dataUrl);
await importProject(backup);
assert.match(get('review-readiness').textContent,/Current saved evidence/,get('review-run-message').textContent);
assert.deepEqual(clone(c.state.consistencyReports),backup.consistencyReports);
const unboundReport=clone(backup.consistencyReports.at(-1));
delete unboundReport.projectId;
delete unboundReport.stateToken;
const olderReport={...clone(unboundReport),checkerVersion:'schematic-1.4.1'};
delete olderReport.boundaries;
olderReport.coverage=olderReport.coverage.filter(row=>row.id!=='declared-boundary-rings');
olderReport.findings=olderReport.findings.filter(row=>row.code!=='boundary-review-unavailable');
await importProject({...backup,consistencyReports:[olderReport,unboundReport]});
assert.match(get('review-readiness').textContent,/lacks a project ID or state token/);
assert.match(get('review-status').textContent,/Project or state identity missing/);
assert.equal(get('saved-review').value,'1');
const highlightButton=()=>get('review-findings').children.flatMap(row=>row.children).find(child=>child.textContent==='Highlight');
assert.equal(highlightButton().disabled,false,'Matching legacy fields still allow highlights for the current checker');
highlightButton().click();
assert.deepEqual([...c.selectedRefs],['base:fabricated-wall']);
get('check-dialog').showModal();
get('export-review').click();
assert.deepEqual(JSON.parse(await downloads.at(-1).blob.text()),{report:unboundReport,staleAtExport:false});
get('saved-review').value='0';
get('saved-review').onchange();
assert.match(get('review-readiness').textContent,/lacks a project ID or state token/);
assert.match(get('review-status').textContent,/Older checker/);
assert.equal(highlightButton().disabled,true,'Older checker highlights stay disabled');
get('export-review').click();
assert.deepEqual(JSON.parse(await downloads.at(-1).blob.text()),{report:olderReport,staleAtExport:true});
await importProject({...backup,consistencyReports:[]});
assert.match(get('review-readiness').textContent,/No saved review/);
assert.equal(get('review-findings').textContent,'');
assert.equal(get('review-readiness-pending').textContent,'');
assert.equal(get('export-review').disabled,true);
console.log('PASS: production readiness rendering, read-only opening, rerun and quota failure, edit and import invalidation, source evidence labels, report preservation and private backup/export.');

const baseline=get('review-baseline'),comparison=get('review-comparison'),savedRun=get('saved-review');
const controls=get('review-baseline-controls');
const disclosure=get('review-finding-changes'),rows=get('review-finding-change-rows');
assert.match(html,/<div id="review-comparison"[^>]*role="status"><\/div><details id="review-finding-changes" hidden><summary>Finding changes<\/summary><div id="review-finding-change-rows"><\/div><\/details>/);
const styles=fs.readFileSync(new URL('../src/styles.css',import.meta.url),'utf8');
assert.match(styles,/#review-finding-changes > summary:focus-visible\{outline:/);
function expectNoDetails(){
 assert.equal(disclosure.hidden,true);
 assert.equal(disclosure.open,false);
 assert.equal(rows.textContent,'','Invalidation must remove stale finding rows');
}
const issue=(code,evidence='Fabricated evidence')=>({code,ids:['fabricated-wall'],evidence:[evidence]});
const inert='<a href="https://example.invalid/">Saved text</a><img onerror="rerun()">';
const common=issue('duplicate-wall-span'),removed=issue('degenerate-segment','Baseline-only evidence');
const added={...issue('wall-through-fixture',inert),measured:0,unit:'mm'};
function makeRun(revision,day,issues,overrides={}){
 return ConsistencyReview.createReport({
  ...c.reviewContext(),revision,runAt:'2025-01-0'+day+'T00:00:00.000Z',
  geometryReport:{segments:1,walls:1,fixtures:0,issues,unsupported:[]},...overrides
 });
}
const oldest=makeRun('v11',1,[common,removed,issue('wall-crossing','Earlier evidence')],{sourceHash:'fabricated-old-source'});
oldest.checkerVersion='schematic-1.4.1';
delete oldest.boundaries;
oldest.coverage=oldest.coverage.filter(row=>row.id!=='declared-boundary-rings');
oldest.findings=oldest.findings.filter(row=>row.code!=='boundary-review-unavailable');
const predecessor=makeRun('v12',2,[common,issue('wall-crossing')]);
const current=makeRun(c.state.revision,3,[common,added,issue('wall-crossing')]);
ConsistencyReview.validateReports([oldest,predecessor,current]);
const storedRuns=[oldest,predecessor,current];
c.state.consistencyReports=vm.runInContext(JSON.stringify(storedRuns),c);
let reviewCalls=0;
const realReport=c.report;
c.report=()=>{reviewCalls++;return realReport();};
function readOnly(action){
 const snapshot=()=>clone({state:c.state,reports:c.state.consistencyReports,history:c.history,future:c.future,writes,writeAttempts,storedProject,reviewCalls,selected:c.selected,selectedRefs:[...c.selectedRefs]});
 const before=snapshot(),downloadCount=downloads.length,project=c.state,reports=project.consistencyReports,reportRefs=[...reports];
 action();
 assert.equal(downloads.length,downloadCount,'Review navigation must not export');
 assert.deepEqual(snapshot(),before,'Review navigation must preserve full project, reports, writes, undo, redo and rerun count');
 assert.equal(c.state,project);
 assert.equal(c.state.consistencyReports,reports);
 reportRefs.forEach((run,i)=>assert.equal(reports[i],run));
}
function openReview(){
 get('check-dialog').close();
 readOnly(()=>c.validate());
}
function selectRun(value){
 readOnly(()=>{savedRun.value=value;savedRun.onchange();});
}
function selectBaseline(value){
 readOnly(()=>{baseline.value=value;baseline.onchange();});
}
const runLabel=run=>[run.revision,run.runAt,run.checkerVersion].join(' · ');
const optionValue=run=>{
 const option=baseline.children.find(child=>child.textContent===runLabel(run));
 assert.ok(option,'Earlier baseline option should be available for '+runLabel(run));
 return option.value;
};
const countText=/\d+ added, \d+ removed, \d+ changed, \d+ unchanged/;
function expectComparison(from,to,counts){
 assert.ok(comparison.textContent.includes('Baseline '+runLabel(from)+' → Selected run '+runLabel(to)),'Displayed baseline and selected run must match the picker. Actual: '+comparison.textContent);
 assert.equal(comparison.textContent.match(countText)?.[0],counts);
 assert.equal(disclosure.hidden,false);
 assert.equal(disclosure.open,false);
 const groups=ConsistencyReview.compareReports(from,to);
 const expectedGroups=['added','removed','changed'].filter(key=>groups[key].length);
 assert.equal(rows.children.length,2*expectedGroups.length);
 for(const [index,key] of expectedGroups.entries()){
  const [heading,list]=rows.children.slice(index*2,index*2+2);
  assert.equal(heading.tag,'h4');
  assert.equal(heading.textContent,key[0].toUpperCase()+key.slice(1));
  assert.equal(list.tag,'ul');
  assert.deepEqual(list.children.map(row=>row.children[0].textContent),groups[key]);
  for(const row of list.children){
   assert.equal(row.tag,'li');
   const id=row.children[0].textContent;
   const sources=[];
   if(key!=='added')sources.push(['Baseline',from]);
   if(key!=='removed')sources.push(['Selected run',to]);
   assert.equal(row.children.length,1+sources.length);
   for(const [i,[label,run]] of sources.entries()){
    const saved=run.findings.find(f=>f.id===id),block=row.children[i+1];
    assert.equal(block.tag,'pre');
    assert.equal(block.children.length,0);
    const lines=block.textContent.split('\n');
    const value=number=>number===null?'Unavailable':number+' '+(saved.unit||'(unit unavailable)');
    assert.deepEqual(lines.slice(0,6),[label,'Code: '+saved.code,'Status: '+saved.status,
     'Affected IDs: '+(saved.affectedIds.join(', ')||'None recorded'),
     'Measured: '+value(saved.measured),'Expected: '+value(saved.expected)]);
    assert.deepEqual(lines.slice(lines.indexOf('Saved evidence and limitations:')+1),saved.evidence.length?saved.evidence:['None recorded'],
     label+' must display exact saved evidence for '+id);
   }
  }
 }
 if(!expectedGroups.length)assert.equal(rows.textContent,'No finding changes between these saved runs.');

}
const readiness=()=>['review-readiness','review-readiness-counts','review-readiness-pending'].map(id=>get(id).textContent);
openReview();
assert.deepEqual(baseline.children.map(option=>option.textContent),[runLabel(oldest),runLabel(predecessor)],'Only earlier saved runs are offered');
assert.equal(baseline.value,optionValue(predecessor));
expectComparison(predecessor,current,'1 added, 0 removed, 0 changed, 3 unchanged');
assert.doesNotMatch(comparison.textContent,/Limited comparability/);
const currentReadiness=readiness();
const currentStatus=get('review-status').textContent;
assert.ok(rows.textContent.includes(inert));
assert.match(rows.textContent,/Measured: 0 mm\nExpected: Unavailable/);
const oldChoice=optionValue(oldest);
readOnly(()=>{disclosure.open=true;});
selectBaseline(oldChoice);
expectComparison(oldest,current,'2 added, 1 removed, 1 changed, 1 unchanged');
assert.match(comparison.textContent,/Limited comparability \(source changed, checker changed, recorded coverage changed\)/);
assert.match(comparison.textContent,/A removed finding alone does not establish a correction/);
assert.deepEqual(readiness(),currentReadiness);
assert.equal(get('review-status').textContent,currentStatus);
assert.equal(highlightButton().disabled,false);
get('export-review').click();
assert.deepEqual(JSON.parse(await downloads.at(-1).blob.text()),{report:current,staleAtExport:false});

const oldChange=baseline.onchange;
selectRun('1');
assert.match(get('review-status').textContent,/STALE/);
assert.equal(highlightButton().disabled,true);
assert.deepEqual(readiness(),currentReadiness);
expectComparison(oldest,predecessor,'1 added, 1 removed, 1 changed, 1 unchanged');
const currentComparison=comparison.textContent,currentDetails=rows.textContent;
readOnly(()=>{disclosure.open=true;});
readOnly(()=>oldChange());
assert.equal(comparison.textContent,currentComparison,'Superseded handler must leave the refreshed comparison alone');
assert.equal(rows.textContent,currentDetails);
assert.equal(disclosure.open,true);
for(const invalid of ['', '2', '-1', '999',oldChoice]){
 selectBaseline(invalid);
 assert.doesNotMatch(comparison.textContent,countText,'Invalid or expired baseline value');
 assert.equal(baseline.value,'');
 expectNoDetails();
}
selectRun('0');
assert.equal(controls.hidden,true);
assert.equal(baseline.children.length,0);
assert.match(comparison.textContent,/First saved run/);
expectNoDetails();
for(const invalid of ['', '-1', '01', '2.0', '999']){
 selectRun(invalid);
 assert.equal(controls.hidden,true);
 assert.equal(comparison.textContent,'');
}

openReview();
selectBaseline(optionValue(oldest));
readOnly(()=>{disclosure.open=true;});
openReview();
expectComparison(predecessor,current,'1 added, 0 removed, 0 changed, 3 unchanged');
for(const [field,value] of [['revision','v999'],['baseSvg',c.state.baseSvg+' '],['baseLayerVisibility',{'fabricated-layer':false}]]){
 const previous=c.state[field],present=Object.hasOwn(c.state,field);
 readOnly(()=>{disclosure.open=true;});
 c.state[field]=value;
 readOnly(()=>baseline.onchange());
 expectNoDetails();
 if(present)c.state[field]=previous;
 else delete c.state[field];
 openReview();
}
get('check-dialog').close();
readOnly(()=>baseline.onchange());
expectNoDetails();
openReview();
const originalToken=c.state.stateToken;
selectBaseline(optionValue(oldest));
c.state.consistencyReports.reverse();
assert.equal(c.state.stateToken,originalToken);
readOnly(()=>baseline.onchange());
assert.equal(controls.hidden,true);
assert.equal(comparison.textContent,'','In-place same-token reorder invalidates the earlier baseline and counts');
expectNoDetails();
c.state.consistencyReports.reverse();
openReview();
const supersededChoice=optionValue(oldest);
selectBaseline(supersededChoice);
c.state.consistencyReports=[...c.state.consistencyReports];
readOnly(()=>baseline.onchange());
assert.equal(comparison.textContent,'','Equivalent replacement array expires the comparison');
expectNoDetails();
openReview();
selectBaseline(supersededChoice);
assert.doesNotMatch(comparison.textContent,countText);

openReview();
selectBaseline(optionValue(oldest));
c.state={...c.state};
readOnly(()=>baseline.onchange());
assert.equal(comparison.textContent,'','A replacement project object expires the comparison even with matching IDs and runs');
expectNoDetails();
openReview();
selectBaseline(optionValue(oldest));
const preImportHandler=baseline.onchange;
await importProject({...backup,projectId:'replacement-fixture',consistencyReports:storedRuns});
assert.equal(controls.hidden,true);
assert.match(comparison.textContent,/another project/);
expectNoDetails();
readOnly(()=>preImportHandler());
assert.doesNotMatch(comparison.textContent,countText);
selectRun('1');
assert.equal(baseline.children.length,0);
assert.doesNotMatch(comparison.textContent,countText);

const differentScope=makeRun('v13',4,[],{
 projectId:predecessor.projectId,stateToken:predecessor.stateToken,
 geometryReport:{segments:1,walls:1,fixtures:0,issues:[common,issue('wall-crossing')],
  unsupported:['Fabricated additional unchecked element']}
});
assert.deepEqual(differentScope.coverage,predecessor.coverage,'Coverage matrix can hide unsupported findings when geometry has a failure');
await importProject({...backup,consistencyReports:[differentScope,current]});
expectComparison(differentScope,current,'1 added, 1 removed, 0 changed, 3 unchanged');
assert.match(comparison.textContent,/Limited comparability \(recorded coverage changed\)/);

const availabilityBinding={
 projectId:backup.projectId,stateToken:backup.stateToken,
 sourceHash:c.sourceHash(backup.baseSvg),revision:backup.revision
};
const noGeometry={segments:0,walls:0,fixtures:0,issues:[],unsupported:[]};
const noBoundaryDeclarations=RoomBoundaries.evaluate({
 projectId:availabilityBinding.projectId,sourceHash:availabilityBinding.sourceHash,frameId:'fabricated-frame',records:[],segments:[],unsupported:[]
});
const availabilityCases=[
 ['geometry-unavailable',{geometryReport:noGeometry}],
 ['boundary-review-unavailable',{boundaryReview:noBoundaryDeclarations}]
];
for(const [marker,gain] of availabilityCases){
 const unavailable=ConsistencyReview.createReport({...availabilityBinding,runAt:'2025-01-05T00:00:00.000Z'});
 const available=ConsistencyReview.createReport({...availabilityBinding,...gain,runAt:'2025-01-06T00:00:00.000Z'});
 assert.deepEqual(ConsistencyReview.validateReports([unavailable,available]),[unavailable,available]);
 const {runAt:beforeTime,findings:beforeFindings,...beforeFields}=unavailable;
 const {runAt:afterTime,findings:afterFindings,...afterFields}=available;
 assert.deepEqual(beforeFields,afterFields,marker+' pair must match in binding, checker, coverage and summaries');
 assert.deepEqual(beforeFindings.filter(f=>f.code!==marker),afterFindings);
 assert.equal(beforeFindings.length,afterFindings.length+1);
 await importProject({...backup,consistencyReports:[unavailable,available]});
 openReview();
 expectComparison(unavailable,available,'0 added, 1 removed, 0 changed, 1 unchanged');
 assert.match(comparison.textContent,/Limited comparability \(recorded coverage changed\)/,marker+' availability gain must warn');
}

const foreign={...predecessor,projectId:'another-fixture'};
await importProject({...backup,consistencyReports:[oldest,foreign,current]});
assert.deepEqual(baseline.children.map(option=>option.textContent),[runLabel(oldest)]);
assert.doesNotMatch(comparison.textContent,countText,'Foreign immediate predecessor cannot become the default');
expectNoDetails();
selectBaseline(optionValue(oldest));
expectComparison(oldest,current,'2 added, 1 removed, 1 changed, 1 unchanged');
await importProject({...backup,consistencyReports:[olderReport,unboundReport]});
assert.match(comparison.textContent,/Limited comparability \(missing project or state binding in legacy evidence, checker changed, recorded coverage changed\)/);
assert.match(comparison.textContent,countText);
const identicalRun={...current,runAt:'2025-01-07T00:00:00.000Z'};
await importProject({...backup,consistencyReports:[current,identicalRun]});
expectComparison(current,identicalRun,'0 added, 0 removed, 0 changed, 4 unchanged');
readOnly(()=>{disclosure.open=true;});
await importProject({...backup,consistencyReports:[]});
openReview();
assert.equal(controls.hidden,true);
assert.equal(comparison.textContent,'');
assert.equal(baseline.onchange,null);
expectNoDetails();
console.log('PASS: production baseline selection, exact finding counts and evidence direction, run labels, coverage limits, invalid and superseded choices, and read-only lifecycle.');

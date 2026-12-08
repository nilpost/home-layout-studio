import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {webcrypto} from 'node:crypto';
import '../src/consistency-review.js';
import '../src/review-history.js';

const app=fs.readFileSync(new URL('../src/app.js',import.meta.url),'utf8');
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

for(const id of ['review-readiness','review-readiness-counts','review-readiness-pending','review-run-message','save-project']){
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
let quotaFailure=false,writes=0;
const c=vm.createContext({
 state,crypto:webcrypto,Blob,$:get,KEY:'fixture-key',storageWriteFailed:false,history:[],future:[],projectImportGeneration:0,selectedRefs:new Set(),
 ReviewHistory,document:{createElement:()=>new Element(),querySelector:()=>get('sidebar')},
 roomReviewInput:()=>{throw Error('Fixture has no declared boundaries');},
 inventory:()=>[{kind:'base',id:'fabricated-wall',ref:'base:fabricated-wall'}],
 assertSourceLocks(){},safeSVG:svg=>svg,parseVB:()=>[0,0,10,10],sourceWithIds:svg=>svg,editableNodes:()=>[{id:'fabricated-wall'}],
 DOMParser:class{parseFromString(svg){return svg;}},
 XMLSerializer:class{serializeToString(svg){return svg;}},
 photoLoad:key=>media.get(key),photoStore:(key,data)=>media.set(key,data),
 download:(name,blob)=>downloads.push({name,blob}),
 localStorage:{setItem(){if(quotaFailure)throw Error('Fixture quota exceeded');writes++;}}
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
vm.runInContext(functions.map(production).join('\n'),c);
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

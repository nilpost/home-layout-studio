import assert from 'node:assert/strict';
import '../src/geometry.js';
import '../src/consistency-review.js';
import '../src/measurement-anchors.js';
import '../src/measurement-chains.js';
import '../src/opening-bindings.js';
import '../src/room-boundaries.js';
const R=globalThis.ConsistencyReview,G=globalThis.LayoutGeometry;
const square=[[[0,0],[100,0]],[[100,0],[100,100]],[[100,100],[0,100]],[[0,100],[0,0]]].map(([a,b],i)=>({id:'wall-'+i,kind:'wall',a,b}));
const dimension={id:'dimension-1',a:[0,0],b:[100,0],value:100,unit:'mm',unitStatus:'verified'};
const geometryReport=G.validate({segments:square,calibration:{drawingUnits:1,realMillimetres:1,status:'verified'},dimensions:[dimension]});
const options={revision:'v1',sourceHash:'fabricated-source',projectId:'project-demo',stateToken:'state-one',runAt:'2026-01-01T00:00:00.000Z',geometryReport};
const first=R.createReport(options);
assert.equal(first.schemaVersion,1);
assert.equal(first.checkerVersion,R.CHECKER_VERSION);
assert.equal(first.status,'unknown','Limited schematic success cannot imply full review success');
assert.equal(first.coverage[0].status,'pass');
assert.equal(first.coverage[1].status,'pass');
for(const id of ['anchored-dimension-chains','rooms-openings-doors','as-built-survey','structural-regulatory'])assert.equal(first.coverage.find(c=>c.id===id).status,'not-checked');
const dim=first.findings.find(f=>f.code==='dimension-line:dimension-1');
assert.equal(dim.measured,100);assert.equal(dim.expected,100);assert.equal(dim.unit,'mm');assert.deepEqual(dim.affectedIds,['dimension-1']);
assert.deepEqual(R.validateReports(JSON.parse(JSON.stringify([first]))),[first]);
const copy=R.validateReports([first]);copy[0].findings.find(f=>f.code===dim.code).expected=10;assert.equal(first.findings.find(f=>f.code===dim.code).expected,100,'validated imports are detached');
assert.equal(R.isStale(first,options),false);
assert.equal(R.isStale(first,{...options,revision:'v2'}),true);
assert.equal(R.isStale(first,{...options,sourceHash:'other'}),true);
assert.equal(R.isStale(first,{...options,stateToken:'state-other'}),true,'Undo-branch revision reuse cannot refresh an old report');
assert.equal(R.isStale(first,{...options,projectId:'other-project'}),true);
assert.equal(R.isStale(first,{revision:'v1',sourceHash:'fabricated-source'}),true);
const changed=R.createReport({...options,geometryReport:G.validate({segments:square,calibration:{drawingUnits:1,realMillimetres:2,status:'verified'},dimensions:[dimension]})});
assert.equal(changed.status,'fail');
assert.equal(changed.findings.find(f=>f.id===dim.id).status,'fail','Dimension identity survives value changes');
const priorChecker=structuredClone(first);priorChecker.checkerVersion='schematic-1.4.0';delete priorChecker.boundaries;priorChecker.coverage.pop();priorChecker.findings=priorChecker.findings.filter(f=>f.code!=='boundary-review-unavailable');assert.deepEqual(R.validateReports([priorChecker]),[priorChecker]);assert.equal(R.isStale(priorChecker,options),true,'Checker upgrade requires rerun despite identical source state');assert.equal(R.isStale(first,options),false);
const comparison=R.compareReports(first,changed);
assert.deepEqual(comparison.changed,[dim.id]);assert.equal(comparison.added.length,1);assert.equal(comparison.removed.length,0);
assert.deepEqual(R.compareReports(changed,first).removed,comparison.added);
assert.deepEqual(R.compareReports(first,R.createReport({...options,runAt:'2026-01-02T00:00:00.000Z'})),{added:[],removed:[],changed:[],unchanged:first.findings.map(f=>f.id)});
const reordered=JSON.parse(JSON.stringify(first));reordered.findings=reordered.findings.map(f=>Object.fromEntries(Object.entries(f).reverse()));
assert.deepEqual(R.compareReports(first,reordered).changed,[],'Import key order is not a finding change');
const missing=R.createReport({revision:'v1',sourceHash:'source',runAt:options.runAt});
assert.equal(missing.status,'unknown');assert.equal(missing.coverage[0].status,'unknown');assert.equal(missing.coverage[1].status,'not-checked');
const provisional=R.createReport({...options,geometryReport:G.validate({segments:square,calibration:{drawingUnits:1,realMillimetres:1,status:'manual'},dimensions:[dimension]})});
assert.equal(provisional.findings.find(f=>f.id===dim.id).status,'warning','A matching dimension with provisional calibration cannot pass');
const unscaled=R.createReport({...options,geometryReport:G.validate({segments:square,dimensions:[dimension]})});
assert.equal(unscaled.findings.find(f=>f.id===dim.id).status,'unknown');
const evidence=R.createReport({...options,measurementAudit:[{...geometryReport.dimensionAudit[0],evidence:['source span dimension-1']}]});
assert.deepEqual(evidence.findings.find(f=>f.id===dim.id).evidence,['source span dimension-1']);
const unsupported=R.createReport({...options,geometryReport:{...geometryReport,unsupported:['curve: unsupported path']}});
assert.equal(unsupported.coverage[0].status,'unknown');
const issue={code:'wall-crossing',ids:['wall-2','wall-1'],measured:2,expected:0,unit:'mm',evidence:['synthetic span']};
const duplicate=R.createReport({...options,geometryReport:{...geometryReport,issues:[issue,{...issue,ids:[...issue.ids].reverse()}]}});
assert.equal(duplicate.findings.find(f=>f.code==='geometry:wall-crossing').measured,2);
assert.deepEqual(duplicate.findings.find(f=>f.code==='geometry:wall-crossing').evidence,['synthetic span']);
const unknownIssue=R.createReport({...options,geometryReport:{...geometryReport,issues:[{code:'future-check',ids:[]}]}});assert.equal(unknownIssue.findings.find(f=>f.code==='geometry:future-check').status,'unknown');
assert.equal(duplicate.findings.filter(f=>f.code==='geometry:wall-crossing').length,1,'Duplicate ordering cannot duplicate findings');
for(const mutate of [
 r=>r.schemaVersion=99,r=>r.checkerVersion='unknown',r=>r.runAt='yesterday',r=>r.runAt='2026-02-30T00:00:00.000Z',
 r=>r.extra='untrusted',r=>r.projectId='',r=>r.findings[0].extra='untrusted',r=>r.findings[0].id='forged',
 r=>r.findings[0].measured=Infinity,r=>r.findings[0].evidence=['x'.repeat(2001)],r=>r.findings.push(r.findings[0]),
 r=>r.coverage[2].status='pass',r=>r.coverage[0].detail='certified',r=>r.status='pass',r=>r.findings[0].severity='error',
 r=>r.findings[0].affectedIds=['x'.repeat(301)],r=>r.stateToken={},r=>r.revision='x'.repeat(201)
]){const bad=structuredClone(first);mutate(bad);assert.throws(()=>R.validateReports([bad]));}
assert.throws(()=>R.validateReports(Array(51).fill(first)));
assert.throws(()=>R.createReport({...options,geometryReport:{}}));
assert.throws(()=>R.createReport({...options,measurementAudit:[{...geometryReport.dimensionAudit[0],measured:undefined}]}));
for(const unit of [null,'in','jo']){
 const unsupportedDimension={...dimension,unit};
 const report=R.createReport({...options,geometryReport:G.validate({segments:square,dimensions:[unsupportedDimension],calibration:{drawingUnits:1,realMillimetres:1,status:'verified'}})});
 assert.equal(report.status,'unknown');
 assert.equal(report.findings.find(f=>f.code==='geometry:unsupported-dimension-unit').status,'unknown');
 assert.equal(report.coverage[1].status,'unknown','Missing dimension semantics cannot disappear from coverage');
 const explicit=R.createReport({...options,measurementAudit:[{...geometryReport.dimensionAudit[0],unit}]});
 assert.equal(explicit.findings.find(f=>f.id===dim.id).status,'unknown');
 assert.equal(explicit.findings.find(f=>f.id===dim.id).unit,unit);
 assert.deepEqual(R.validateReports([explicit]),[explicit]);
}
const noWalls=R.createReport({...options,geometryReport:G.validate({segments:[],calibration:{drawingUnits:1,realMillimetres:1,status:'verified'}})});
assert.equal(noWalls.findings.find(f=>f.code==='geometry:no-semantic-walls').status,'unknown');
const inferredUnit=R.createReport({...options,measurementAudit:[{...geometryReport.dimensionAudit[0],unitStatus:'unverified'}]});
assert.equal(inferredUnit.findings.find(f=>f.id===dim.id).status,'unknown');
assert.throws(()=>R.createReport({...options,measurementAudit:Array(1001).fill(geometryReport.dimensionAudit[0])}));
assert.throws(()=>R.createReport({...options,measurementAudit:[geometryReport.dimensionAudit[0],geometryReport.dimensionAudit[0]]}));
const manyIssues=Array.from({length:1100},(_,i)=>({code:'future-check',ids:['synthetic-'+i]}));
const manyUnsupported=Array.from({length:1200},(_,i)=>'synthetic-unsupported-'+i);
const expanded=R.createReport({...options,geometryReport:{...geometryReport,issues:manyIssues,unsupported:manyUnsupported}});
assert.equal(expanded.findings.length,2302,'More than 1000 valid issue/unsupported inputs no longer abort');
assert.equal(expanded.findings.some(f=>f.code==='review-incomplete'),false);
const largeOptions={...options,geometryReport:{...geometryReport,issues:Array.from({length:6000},(_,i)=>({code:'future-check',ids:['synthetic-'+i]})),unsupported:Array.from({length:6000},(_,i)=>'synthetic-unsupported-'+i)},measurementAudit:Array.from({length:1200},(_,i)=>({...geometryReport.dimensionAudit[0],id:'synthetic-dimension-'+i}))};
const large=R.createReport(largeOptions);
assert.equal(large.findings.length,4902);
assert.equal(large.findings.find(f=>f.code==='review-incomplete').status,'unknown');
assert.equal(large.coverage[0].status,'unknown');assert.equal(large.coverage[1].status,'unknown');assert.equal(large.status,'unknown');
assert.deepEqual(R.createReport(largeOptions),large,'Capped selection and omission notices are deterministic');
assert.deepEqual(R.validateReports([large]),[large]);
const shortened=R.createReport({...options,geometryReport:{...geometryReport,unsupported:['synthetic:'+('x'.repeat(3000))]}});
assert.equal(shortened.findings.find(f=>f.code.startsWith('unsupported:')).evidence[0].length,2000);
assert.equal(shortened.findings.some(f=>f.code==='review-incomplete'),true);
assert.equal(shortened.coverage[0].status,'unknown');assert.equal(shortened.coverage[1].status,'unknown');
const invalidComplete=structuredClone(large);invalidComplete.coverage[1].status='pass';assert.throws(()=>R.validateReports([invalidComplete]));
function stripBoundary(r){delete r.boundaries;r.coverage=r.coverage.filter(c=>c.id!=='declared-boundary-rings');r.findings=r.findings.filter(f=>f.code!=='boundary-review-unavailable');return r;}
const previousVersion=structuredClone(first);previousVersion.checkerVersion='schematic-1.0.0';stripBoundary(previousVersion);previousVersion.coverage=previousVersion.coverage.filter(c=>!['dimension-chain-totals','opening-jamb-bindings'].includes(c.id));previousVersion.coverage[2].detail='Anchored wall/opening dimensions, chains, totals, axes and levels are not modeled.';assert.deepEqual(R.validateReports([previousVersion]),[previousVersion]);
const A=globalThis.MeasurementAnchors;
const binding=A.createBinding({id:'synthetic-anchor',projectId:options.projectId,dimensionId:dimension.id,start:{segmentId:square[0].id,endpoint:'a'},end:{segmentId:square[0].id,endpoint:'b'},sourceHash:options.sourceHash});
const anchoredInput={anchors:[binding],projectId:options.projectId,segments:square,dimensions:[dimension],calibration:{drawingUnits:1,realMillimetres:1,status:'verified'},tolerancePercent:1,sourceHash:options.sourceHash};
const anchoredRaw=A.review(anchoredInput),anchored=R.createReport({...options,anchoredReview:anchoredRaw});
assert.equal(anchored.checkerVersion,'schematic-1.5.0');
assert.deepEqual(anchored.anchoredReview,{checked:1,total:1,status:'pass'});
assert.equal(anchored.coverage[2].status,'pass');assert.match(anchored.coverage[2].detail,/endpoint spans only/);assert.match(anchored.coverage[2].detail,/chains.*not modeled/);
assert.equal(anchored.status,'unknown','Passing endpoint spans do not certify the full project');
const anchorFinding=anchored.findings.find(f=>f.code==='anchor:synthetic-anchor');
assert.equal(anchorFinding.measured,100);assert.equal(anchorFinding.expected,100);assert.ok(anchorFinding.affectedIds.includes(dimension.id));
assert.equal(JSON.parse(anchorFinding.evidence[1]).bindingSourceHash,options.sourceHash);
const mismatch=R.createReport({...options,anchoredReview:A.review({...anchoredInput,dimensions:[{...dimension,value:80}]})});
assert.equal(mismatch.coverage[2].status,'fail');assert.equal(mismatch.findings.find(f=>f.id===anchorFinding.id).status,'fail','Anchor identity survives original checker code/status changes');
assert.ok(R.compareReports(anchored,mismatch).changed.includes(anchorFinding.id));
for(const patch of [{segments:[]},{sourceHash:'fabricated-new-source'},{tolerancePercent:undefined},{calibration:{drawingUnits:1,realMillimetres:1,status:'manual'}},{dimensions:[{...dimension,unit:null}]}]){
 const report=R.createReport({...options,anchoredReview:A.review({...anchoredInput,...patch})});assert.equal(report.coverage[2].status,'unknown');assert.equal(report.findings.find(f=>f.code==='anchor:synthetic-anchor').status,'unknown');assert.equal(report.anchoredReview.checked,0);assert.deepEqual(R.validateReports([report]),[report]);
}
const unusualUnit=R.createReport({...options,anchoredReview:A.review({...anchoredInput,dimensions:[{...dimension,unit:'unsupported-printed-unit-description'}]})});assert.equal(unusualUnit.coverage[2].status,'unknown');assert.equal(unusualUnit.findings.find(f=>f.code==='anchor:synthetic-anchor').unit,null);assert.ok(unusualUnit.findings.some(f=>f.code==='review-incomplete'));
const unbound=R.createReport({...options,anchoredReview:A.review({...anchoredInput,dimensions:[dimension,{...dimension,id:'synthetic-unbound'}]})});
assert.equal(unbound.coverage[2].status,'unknown','Bound subset pass cannot hide unbound source dimensions');assert.equal(unbound.anchoredReview.status,'unknown');
assert.ok(unbound.findings.find(f=>f.code==='anchor-coverage-unbound').affectedIds.includes('synthetic-unbound'));
const none=R.createReport({...options,anchoredReview:A.review({...anchoredInput,anchors:[]})});assert.equal(none.coverage[2].status,'unknown');assert.equal(none.anchoredReview.checked,0);
const longId='a'.repeat(300),longBinding=A.createBinding({id:longId,projectId:options.projectId,dimensionId:dimension.id,start:binding.start,end:binding.end,sourceHash:options.sourceHash});


const longReport=R.createReport({...options,anchoredReview:A.review({...anchoredInput,anchors:[longBinding]})});assert.ok(longReport.findings.some(f=>f.code==='anchor:'+longId&&f.affectedIds.includes(longId)));
const manyAnchors=Array.from({length:5000},(_,i)=>({...anchoredRaw.findings[0],anchorId:'synthetic-anchor-'+i,affectedIds:['synthetic-anchor-'+i,dimension.id,square[0].id]}));
const anchoredLarge=R.createReport({...largeOptions,anchoredReview:{...anchoredRaw,findings:manyAnchors,total:5000,checked:5000,coverage:{bindings:5000,comparisons:5000,verifiedComparisons:5000,unknown:0,unboundDimensions:[]}}});
assert.ok(anchoredLarge.findings.length<=5000);assert.equal(anchoredLarge.coverage[2].status,'unknown');assert.ok(anchoredLarge.findings.find(f=>f.code==='review-incomplete').evidence.some(e=>e.includes('Anchored endpoint results')));
assert.deepEqual(R.createReport({...largeOptions,anchoredReview:{...anchoredRaw,findings:manyAnchors,total:5000,checked:5000,coverage:{bindings:5000,comparisons:5000,verifiedComparisons:5000,unknown:0,unboundDimensions:[]}}}),anchoredLarge);
const evidenceLong=R.createReport({...options,anchoredReview:{...anchoredRaw,findings:[{...anchoredRaw.findings[0],evidence:{...anchoredRaw.findings[0].evidence,note:'x'.repeat(3000)}}]}});assert.equal(evidenceLong.coverage[2].status,'unknown');assert.ok(evidenceLong.findings.some(f=>f.code==='review-incomplete'));
assert.throws(()=>R.createReport({...options,anchoredReview:{...anchoredRaw,checked:0}}));
assert.throws(()=>R.createReport({...options,anchoredReview:{...anchoredRaw,findings:[{...anchoredRaw.findings[0],extra:'untrusted'}]}}));
const forged=structuredClone(unbound);forged.anchoredReview.status='pass';forged.coverage[2].status='pass';assert.throws(()=>R.validateReports([forged]));
const dropped=structuredClone(anchored);dropped.findings=dropped.findings.filter(f=>!f.code.startsWith('anchor:'));assert.throws(()=>R.validateReports([dropped]));
const previousMinor=structuredClone(previousVersion);previousMinor.checkerVersion='schematic-1.1.0';assert.deepEqual(R.validateReports([previousMinor]),[previousMinor]);
const legacyAnchored=structuredClone(anchored);legacyAnchored.checkerVersion='schematic-1.1.0';assert.throws(()=>R.validateReports([legacyAnchored]));
const chainFinding={chainId:'synthetic-chain',code:'chain-total-within-tolerance',status:'pass',severity:'info',affectedIds:['synthetic-chain','synthetic-anchor','synthetic-anchor-2','synthetic-total-dimension'],measured:200,expected:200,unit:'mm',errorPercent:0,evidence:{axis:'x',members:['synthetic-anchor','synthetic-anchor-2'],sourceHash:options.sourceHash,tolerancePercent:1,scope:'Explicit selected contiguous chain only'}};
const chainRaw={findings:[chainFinding],total:1,checked:1,status:'pass'};
const chainReport=R.createReport({...options,anchoredReview:anchoredRaw,chainReview:chainRaw});
assert.equal(chainReport.checkerVersion,'schematic-1.5.0');assert.deepEqual(chainReport.chains,{total:1,checked:1,status:'pass'});
const chainRow=chainReport.coverage.find(c=>c.id==='dimension-chain-totals');assert.equal(chainRow.status,'pass');assert.match(chainRow.detail,/one explicit axis only/);assert.match(chainRow.detail,/rooms and levels are not modeled/);
assert.equal(chainReport.coverage.find(c=>c.id==='anchored-dimension-chains').status,'pass','Endpoint coverage remains independently represented');
assert.equal(chainReport.status,'unknown','A passing selected chain does not certify source-wide chains or physical accuracy');
const savedChain=chainReport.findings.find(f=>f.code==='chain:synthetic-chain');assert.equal(savedChain.measured,200);assert.equal(savedChain.expected,200);assert.equal(JSON.parse(savedChain.evidence[1]).axis,'x');assert.deepEqual(R.validateReports(JSON.parse(JSON.stringify([chainReport]))),[chainReport]);
const mismatchChain=R.createReport({...options,chainReview:{...chainRaw,status:'fail',findings:[{...chainFinding,code:'chain-total-mismatch',status:'fail',severity:'error',measured:180,errorPercent:-10}]}});
assert.equal(mismatchChain.coverage.find(c=>c.id==='dimension-chain-totals').status,'fail');assert.equal(mismatchChain.findings.find(f=>f.id===savedChain.id).status,'fail');assert.ok(R.compareReports(chainReport,mismatchChain).changed.includes(savedChain.id));
const unknownChain=R.createReport({...options,chainReview:{total:1,checked:0,status:'unknown',findings:[{...chainFinding,code:'stale-chain',status:'unknown',severity:'warning',measured:null,errorPercent:null,evidence:{reasons:['stale-chain'],axis:'x'}}]}});assert.equal(unknownChain.chains.status,'unknown');assert.equal(unknownChain.coverage.find(c=>c.id==='dimension-chain-totals').status,'unknown');
const emptyChains=R.createReport({...options,chainReview:{findings:[],total:0,checked:0,status:'unknown'}});assert.equal(emptyChains.coverage.find(c=>c.id==='dimension-chain-totals').status,'unknown');
assert.equal(first.coverage.find(c=>c.id==='dimension-chain-totals').status,'not-checked');
const version12=structuredClone(anchored);version12.checkerVersion='schematic-1.2.0';stripBoundary(version12);version12.coverage=version12.coverage.filter(c=>!['dimension-chain-totals','opening-jamb-bindings'].includes(c.id));assert.deepEqual(R.validateReports([version12]),[version12]);
const legacyWithChains=structuredClone(chainReport);legacyWithChains.checkerVersion='schematic-1.2.0';assert.throws(()=>R.validateReports([legacyWithChains]));
const manyChainFindings=Array.from({length:6000},(_,i)=>({...chainFinding,chainId:'synthetic-chain-'+i,affectedIds:['synthetic-chain-'+i]}));
const manyChainInput={...largeOptions,chainReview:{findings:manyChainFindings,total:6000,checked:6000,status:'pass'}};
const largeChains=R.createReport(manyChainInput);assert.ok(largeChains.findings.length<=5000);assert.equal(largeChains.coverage.find(c=>c.id==='dimension-chain-totals').status,'unknown');assert.ok(largeChains.findings.find(f=>f.code==='review-incomplete').evidence.some(e=>e.includes('Dimension chain results')));assert.deepEqual(R.createReport(manyChainInput),largeChains);
const bothLarge=R.createReport({...largeOptions,anchoredReview:{...anchoredRaw,findings:manyAnchors,total:5000,checked:5000,coverage:{bindings:5000,comparisons:5000,verifiedComparisons:5000,unknown:0,unboundDimensions:['synthetic-unbound']}},chainReview:chainRaw});assert.ok(bothLarge.findings.length<=5000);assert.equal(bothLarge.coverage.find(c=>c.id==='dimension-chain-totals').status,'unknown');
const bigChainEvidence=R.createReport({...options,chainReview:{...chainRaw,findings:[{...chainFinding,evidence:{note:'x'.repeat(3000)}}]}});assert.equal(bigChainEvidence.coverage.find(c=>c.id==='dimension-chain-totals').status,'unknown');
const manyChainRefs=R.createReport({...options,chainReview:{...chainRaw,findings:[{...chainFinding,affectedIds:Array.from({length:150},(_,i)=>'synthetic-ref-'+i)}]}});assert.equal(manyChainRefs.findings.find(f=>f.code==='chain:synthetic-chain').affectedIds.length,100);assert.equal(manyChainRefs.coverage.find(c=>c.id==='dimension-chain-totals').status,'unknown');
const longChainUnit=R.createReport({...options,chainReview:{total:1,checked:0,status:'unknown',findings:[{...chainFinding,status:'unknown',severity:'warning',unit:'unsupported-long-unit-description'}]}});assert.equal(longChainUnit.findings.find(f=>f.code==='chain:synthetic-chain').unit,null);assert.equal(longChainUnit.chains.status,'unknown');
for(const bad of [{...chainRaw,checked:0},{...chainRaw,total:2},{...chainRaw,extra:'unsupported'},{...chainRaw,findings:[{...chainFinding,severity:'error'}]}])assert.throws(()=>R.createReport({...options,chainReview:bad}));
const forgedChain=structuredClone(unknownChain);forgedChain.chains.status='pass';forgedChain.coverage.find(c=>c.id==='dimension-chain-totals').status='pass';assert.throws(()=>R.validateReports([forgedChain]));
const droppedChain=structuredClone(chainReport);droppedChain.findings=droppedChain.findings.filter(f=>!f.code.startsWith('chain:'));assert.throws(()=>R.validateReports([droppedChain]));
const C=globalThis.MeasurementChains,chainSegments=[{id:'synthetic-span-a',a:[0,0],b:[4,0]},{id:'synthetic-span-b',a:[10,0],b:[4,0]},{id:'synthetic-total',a:[10,0],b:[0,0]}];
const sourceAnchors=chainSegments.map((s,i)=>A.createBinding({id:'synthetic-source-anchor-'+i,projectId:options.projectId,dimensionId:'synthetic-source-dimension-'+i,start:{segmentId:s.id,endpoint:'a'},end:{segmentId:s.id,endpoint:'b'},sourceHash:options.sourceHash}));
const sourceChain=C.createChain({id:'synthetic-source-chain',projectId:options.projectId,spanAnchorIds:[sourceAnchors[0].id,sourceAnchors[1].id],totalAnchorId:sourceAnchors[2].id,sourceHash:options.sourceHash});
const sourceInput={chains:[sourceChain],anchors:sourceAnchors,projectId:options.projectId,segments:chainSegments,dimensions:[{id:'synthetic-source-dimension-0',value:40,unit:'mm',unitStatus:'verified'},{id:'synthetic-source-dimension-1',value:6,unit:'cm',unitStatus:'verified'},{id:'synthetic-source-dimension-2',value:.1,unit:'m',unitStatus:'verified'}],calibration:{drawingUnits:1,realMillimetres:10,status:'verified'},tolerancePercent:0,sourceHash:options.sourceHash};
const sourceReview=C.review(sourceInput);assert.equal(sourceReview.status,'pass');assert.ok(JSON.stringify(sourceReview.findings[0].evidence).length>2000,'Normal multi-anchor evidence requires multiple bounded records');
const sourceSaved=R.createReport({...options,anchoredReview:A.review(sourceInput),chainReview:sourceReview});assert.equal(sourceSaved.coverage.find(c=>c.id==='dimension-chain-totals').status,'pass');assert.equal(sourceSaved.findings.some(f=>f.code==='review-incomplete'),false,'Normal chain provenance must be retained completely');
const sourceEvidence=sourceSaved.findings.find(f=>f.code==='chain:synthetic-source-chain').evidence.slice(1).map(s=>JSON.parse(s));assert.equal(sourceEvidence.filter(e=>e.anchorIndex!==undefined).length,3);assert.equal(sourceEvidence[0].comparison,'sum of declared source span dimensions versus declared source total');
for(const patch of [{calibration:{...sourceInput.calibration,status:'manual'}},{sourceHash:'synthetic-new-source'},{tolerancePercent:undefined},{segments:chainSegments.slice(0,1)}]){const report=R.createReport({...options,chainReview:C.review({...sourceInput,...patch})});assert.equal(report.chains.status,'unknown');assert.equal(report.coverage.find(c=>c.id==='dimension-chain-totals').status,'unknown');}
// Persisted versions retain their exact historical coverage, independently of
// the emitter version. Check valid histories as well as plausible matrix edits.
const version13=structuredClone(chainReport);version13.checkerVersion='schematic-1.3.0';stripBoundary(version13);version13.coverage=version13.coverage.filter(c=>c.id!=='opening-jamb-bindings');
const version140=structuredClone(chainReport);version140.checkerVersion='schematic-1.4.0';stripBoundary(version140);
const histories=[previousVersion,previousMinor,version12,version13,version140,chainReport];
for(const historical of histories){
 const serialized=JSON.stringify(historical);
 assert.deepEqual(R.validateReports([JSON.parse(serialized)]),[historical]);
 const roundtrip=R.validateReports([historical]);
 roundtrip[0].coverage[0].detail='local detached edit';
 assert.equal(JSON.stringify(historical),serialized,'Validation cannot mutate a historical report');
 for(const mutate of [
  r=>r.coverage.pop(),
  r=>r.coverage.push(structuredClone(r.coverage[0])),
  r=>[r.coverage[0],r.coverage[1]]=[r.coverage[1],r.coverage[0]],
  r=>r.coverage[2].detail+=' Expanded coverage.',
  r=>r.coverage[0].category='professional-code',
  r=>r.coverage[4].status='pass',
  r=>r.checkerVersion='schematic-1.3.1',
  r=>r.checkerVersion='toString'
 ]){const bad=structuredClone(historical);mutate(bad);assert.throws(()=>R.validateReports([bad]),historical.checkerVersion+' must reject altered historical contracts');}
}
for(const historical of [previousVersion,previousMinor]){
 const fakeEndpoint=structuredClone(historical);fakeEndpoint.coverage[2].status='pass';assert.throws(()=>R.validateReports([fakeEndpoint]));
 const fakeSummary=structuredClone(historical);fakeSummary.anchoredReview={checked:0,total:0,status:'unknown'};assert.throws(()=>R.validateReports([fakeSummary]));
}
const downgradedChain=structuredClone(chainReport);downgradedChain.checkerVersion='schematic-1.2.0';downgradedChain.coverage=downgradedChain.coverage.slice(0,7);assert.throws(()=>R.validateReports([downgradedChain]),'A matching seven-row matrix cannot grant chain capability to 1.2');
const fallbackSource=R.createReport({...options,geometryReport:{...geometryReport,issues:[{code:'unsupported-dimension-unit',ids:['synthetic-unit']}]},measurementAudit:[]});
assert.equal(fallbackSource.coverage[1].status,'unknown');
const currentFallback=structuredClone(fallbackSource);currentFallback.coverage[1].status='not-checked';assert.throws(()=>R.validateReports([currentFallback]),'Current checker must not inherit the historical dimension fallback');
for(const version of ['schematic-1.0.0','schematic-1.1.0','schematic-1.2.0']){
 const historical=structuredClone(fallbackSource);historical.checkerVersion=version;stripBoundary(historical);historical.coverage=historical.coverage.slice(0,7);historical.coverage[1].status='not-checked';
 if(version!=='schematic-1.2.0')historical.coverage[2].detail='Anchored wall/opening dimensions, chains, totals, axes and levels are not modeled.';
 assert.deepEqual(R.validateReports([historical]),[historical],'Only explicit historical versions retain their dimension fallback');
}
const O=globalThis.OpeningBindings;
const openingSegments=[{id:'synthetic-left',kind:'wall',a:[0,0],b:[4,0]},{id:'synthetic-opening',kind:'opening',a:[4,0],b:[6,0]},{id:'synthetic-right',kind:'wall',a:[6,0],b:[10,0]}];
const openingBinding=O.createBinding({id:'synthetic-binding',projectId:options.projectId,sourceHash:options.sourceHash,openingSegmentId:openingSegments[1].id,startJamb:{segmentId:openingSegments[0].id,endpoint:'b'},endJamb:{segmentId:openingSegments[2].id,endpoint:'a'}});
const openingInput={records:[openingBinding],projectId:options.projectId,sourceHash:options.sourceHash,segments:openingSegments};
const openingRaw=O.evaluate(openingInput),openingReport=R.createReport({...options,openingReview:openingRaw});
assert.equal(openingReport.checkerVersion,'schematic-1.5.0');assert.deepEqual(openingReport.openings,{total:1,checked:1,status:'pass'});
assert.equal(openingReport.status,'unknown');assert.equal(openingReport.coverage.length,10);assert.equal(openingReport.coverage[8].id,'opening-jamb-bindings');assert.equal(openingReport.coverage[8].status,'pass');
assert.equal(openingReport.coverage[3].status,'not-checked');assert.match(openingReport.coverage[8].detail,/not physical verification/);
const savedOpening=openingReport.findings.find(f=>f.code==='opening:synthetic-binding');assert.equal(savedOpening.measured,0);assert.equal(savedOpening.expected,0);assert.equal(savedOpening.unit,'drawing-units');assert.equal(savedOpening.errorPercent,null);
assert.equal(JSON.parse(savedOpening.evidence[1]).openingSourceContext.bindingSourceHash,options.sourceHash);assert.equal(JSON.parse(savedOpening.evidence[2]).opening.segmentId,openingSegments[1].id);
assert.deepEqual(R.validateReports(JSON.parse(JSON.stringify([openingReport]))),[openingReport]);
const openingBefore=JSON.stringify(openingRaw);const detachedOpening=R.createReport({...options,openingReview:openingRaw});detachedOpening.findings.find(f=>f.code===savedOpening.code).evidence[1]='changed detached copy';assert.equal(JSON.stringify(openingRaw),openingBefore);
for(const patch of [{sourceHash:'synthetic-changed'},{segments:openingSegments.slice(1)},{unsupported:['synthetic unsupported curve']},{projectId:undefined}]){
 const report=R.createReport({...options,openingReview:O.evaluate({...openingInput,...patch})});assert.equal(report.openings.status,'unknown');assert.equal(report.openings.checked,0);assert.equal(report.coverage[8].status,'unknown');assert.deepEqual(R.validateReports([report]),[report]);
}
const openingConflict=R.createReport({...options,openingReview:O.evaluate({...openingInput,segments:[...openingSegments,{id:'synthetic-crossing',kind:'wall',a:[5,-1],b:[5,1]}]})});
assert.equal(openingConflict.openings.status,'fail');assert.equal(openingConflict.openings.checked,1);assert.equal(openingConflict.findings.find(f=>f.code===savedOpening.code).measured,0,'Wall conflict can fail despite aligned endpoints');assert.ok(R.compareReports(openingReport,openingConflict).changed.includes(savedOpening.id));
const emptyOpening=R.createReport({...options,openingReview:O.evaluate({...openingInput,records:[]})});assert.equal(emptyOpening.openings.status,'unknown');assert.equal(emptyOpening.coverage[8].status,'unknown');assert.equal(first.coverage[8].status,'not-checked');
for(const mutate of [
 r=>r.openings.checked=0,r=>r.openings.total=2,r=>r.openings.status='fail',r=>r.openings.extra=true,r=>delete r.openings,r=>r.findings=r.findings.filter(f=>!f.code.startsWith('opening:')),
 r=>r.coverage[8].detail='Physical opening certified',r=>r.coverage[8].status='unknown',r=>r.coverage[3].status='pass',r=>r.checkerVersion='schematic-1.6.0',
 r=>r.findings.find(f=>f.code===savedOpening.code).measured=1,
 r=>r.findings.find(f=>f.code===savedOpening.code).expected=1,
 r=>r.findings.find(f=>f.code===savedOpening.code).evidence=[],
 r=>{const f=r.findings.find(f=>f.code===savedOpening.code),e=JSON.parse(f.evidence[1]);e.openingSourceContext.epsilonDrawingUnits=1;f.evidence[1]=JSON.stringify(e);},
 r=>{const f=r.findings.find(f=>f.code===savedOpening.code),e=JSON.parse(f.evidence[1]);e.openingSourceContext.currentSourceHash='synthetic-other';f.evidence[1]=JSON.stringify(e);}
]){const bad=structuredClone(openingReport);mutate(bad);assert.throws(()=>R.validateReports([bad]),'Saved opening evidence/summary/coverage must remain coherent');}
for(const old of histories.filter(r=>!['schematic-1.4.0','schematic-1.5.0'].includes(r.checkerVersion))){
 const bad=structuredClone(old);bad.openings={total:0,checked:0,status:'unknown'};assert.throws(()=>R.validateReports([bad]),'Historical checker cannot gain opening capabilities');
}
for(const raw of [{...openingRaw,checked:0},{...openingRaw,total:2},{...openingRaw,status:'unknown'},{...openingRaw,extra:1},{...openingRaw,findings:[{...openingRaw.findings[0],expected:1}]},{...openingRaw,findings:[{...openingRaw.findings[0],evidence:{}}]}])assert.throws(()=>R.createReport({...options,openingReview:raw}));
const richOpening=R.createReport({...options,openingReview:{...openingRaw,findings:[{...openingRaw.findings[0],evidence:{...openingRaw.findings[0].evidence,note:'x'.repeat(3000)}}]}});
assert.equal(richOpening.openings.status,'unknown');assert.equal(richOpening.coverage[8].status,'unknown');assert.ok(richOpening.findings.some(f=>f.code==='review-incomplete'));
const clippedPass=structuredClone(richOpening);clippedPass.openings.status='pass';assert.throws(()=>R.validateReports([clippedPass]),'Truncated source evidence cannot support an opening summary pass');
const cyclicEvidence={...openingRaw.findings[0].evidence};cyclicEvidence.loop=cyclicEvidence;assert.throws(()=>R.createReport({...options,openingReview:{...openingRaw,findings:[{...openingRaw.findings[0],evidence:cyclicEvidence}]}}));
for(const badValue of [Infinity,undefined,()=>{},new Date()])assert.throws(()=>R.createReport({...options,openingReview:{...openingRaw,findings:[{...openingRaw.findings[0],evidence:{...openingRaw.findings[0].evidence,extra:badValue}}]}}));
const manyOpeningRaw={findings:Array.from({length:1000},(_,i)=>({...openingRaw.findings[0],bindingId:'synthetic-binding-'+i})),total:1000,checked:1000,status:'pass'};
const clippedOpenings=R.createReport({...largeOptions,openingReview:manyOpeningRaw});assert.ok(clippedOpenings.findings.length<=5000);assert.equal(clippedOpenings.openings.status,'unknown');assert.equal(clippedOpenings.coverage[8].status,'unknown');assert.ok(clippedOpenings.findings.find(f=>f.code==='review-incomplete').evidence.some(e=>e.includes('Opening endpoint results')));assert.deepEqual(R.validateReports([clippedOpenings]),[clippedOpenings]);
console.log('PASS: bounded chain and anchor reports, selected-scope coverage, stable comparisons, strict imports and opening source evidence and checker 1.0 through 1.4.1 compatibility.');

assert.deepEqual(R.summarizeReadiness([],options),{status:'none',index:-1});
for(const override of [{projectId:'foreign'},{revision:'v2'},{stateToken:'other-branch'},{sourceHash:'other-source'}]){
 assert.equal(R.summarizeReadiness([first],{...options,...override}).status,'stale');
}
for(const key of ['projectId','stateToken']){
 const unboundRun=structuredClone(first);delete unboundRun[key];
 assert.equal(R.summarizeReadiness([unboundRun],options).status,'unbound');
 assert.equal(R.isStale(unboundRun,options),false,'Existing report freshness compares recorded fields');
 assert.equal(R.summarizeReadiness([unboundRun],{...options,sourceHash:'different-source'}).status,'stale');
}
const unboundHistorical=structuredClone(previousVersion);delete unboundHistorical.projectId;
assert.equal(R.summarizeReadiness([unboundHistorical],options).status,'unbound');
assert.equal(R.isStale(unboundHistorical,options),true,'Older checker export remains stale');
const historicalSummary=R.summarizeReadiness([previousVersion],options);
assert.equal(historicalSummary.status,'stale');
assert.equal(historicalSummary.checkerVersion,previousVersion.checkerVersion);
assert.equal(Object.values(historicalSummary.coverage).reduce((total,count)=>total+count,0),previousVersion.coverage.length);
assert.ok(!historicalSummary.pending.some(row=>row.id==='declared-boundary-rings'));
assert.deepEqual(R.summarizeReadiness([{...first,checkerVersion:'future-checker'}],options),{status:'unsupported',index:0});
assert.equal(R.summarizeReadiness([first,{...first,stateToken:'later-token'}],options).index,0,'Undo can restore an earlier matching run');

const mixedReadiness=R.createReport({...options,geometryReport:{...geometryReport,issues:[issue,{code:'open-wall-end',ids:['wall-0']}],unsupported:['Fabricated unsupported curve']}});
const snapshot=structuredClone(mixedReadiness);
const summary=R.summarizeReadiness([mixedReadiness],options);
assert.equal(summary.status,'incomplete');
assert.deepEqual(summary.findings,{pass:1,fail:1,warning:1,unknown:2,'not-checked':0});
assert.deepEqual(summary.coverage,{pass:1,fail:1,warning:0,unknown:2,'not-checked':6});
assert.ok(summary.pending.some(row=>row.id==='source-notation'&&row.status==='unknown'));
summary.pending[0].detail='Detached summary';
assert.deepEqual(mixedReadiness,snapshot);
const emptyReadiness=R.createReport({...options,geometryReport:{segments:0,walls:0,fixtures:0,issues:[],unsupported:[],dimensionAudit:[]}});
assert.equal(emptyReadiness.findings.length,1,'Only the unavailable boundary scope is recorded as a finding');
assert.equal(R.summarizeReadiness([emptyReadiness],options).status,'incomplete');
assert.equal(R.summarizeReadiness([emptyReadiness],options).pending.find(row=>row.id==='schematic-geometry').status,'unknown');

const B=globalThis.RoomBoundaries;
const frameId='fabricated-frame',boundarySegments=square.map(segment=>({...segment,sourceHash:options.sourceHash,frameId,coordinateStatus:'supported'}));
const declaration=B.createDeclaration({projectId:options.projectId,sourceHash:options.sourceHash,id:'fabricated-ring',frameId,intent:'enclosure',edges:square.map(segment=>({segmentId:segment.id,startEndpoint:'a'}))});
const boundaryReview=B.evaluate({projectId:options.projectId,sourceHash:options.sourceHash,frameId,records:[declaration],segments:boundarySegments,unsupported:[]});
const declaredComplete=R.createReport({...options,anchoredReview:anchoredRaw,chainReview:chainRaw,openingReview:openingRaw,boundaryReview});
const completeSummary=R.summarizeReadiness([declaredComplete],options);
assert.equal(completeSummary.status,'declared-scope-checked');
assert.equal(completeSummary.coverage.pass,6);
assert.deepEqual(completeSummary.pending.map(row=>row.id),['rooms-openings-doors','source-notation','as-built-survey','structural-regulatory']);
assert.equal(declaredComplete.status,'unknown');
console.log('PASS: readiness requires current bound evidence and complete declared checks, preserves historical scope, and reports findings and pending coverage without altering records.');

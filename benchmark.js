'use strict';
const {performance}=require('node:perf_hooks');
const C=require('./core'),F=require('./fixtures');
const cases=F.frames.map((f,i)=>({f,g:F.snapshot(i)}));
console.log('GridTrace: synthetic fixture benchmark (not real measurement)');
console.table(cases.map(({f,g})=>{const r=C.audit(g);return {frame:f.name,confirmedKw:r.reachableKw,possibleKw:r.possibleKw,islandKw:r.islandKw,components:r.components.length,cycles:r.cycles.length,findings:r.findings.length};}));
const n=1000;
let checksum=0;
const t=performance.now();
for(let i=0;i<n;i++){const r=C.audit(cases[i%cases.length].g);checksum+=r.reachableKw+r.findings.length;}
const elapsed=performance.now()-t;
console.log(n+' audits / '+elapsed.toFixed(2)+' ms on this machine; checksum '+checksum+'. Timing varies by device and load.');
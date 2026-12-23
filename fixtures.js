/* Entirely synthetic demonstration; fictional names and values. */
(function(root,factory){
  const api=factory();
  if (typeof module==='object'&&module.exports) module.exports=api;
  else root.TopologyFixtures=api;
})(globalThis,function(){
  'use strict';
  const base={
    nodes:[
      {id:'s1',label:'SOURCE A',type:'source',available:true,x:84,y:190,voltagePu:1},
      {id:'a',label:'BUS A',type:'bus',x:238,y:190,voltagePu:.99},
      {id:'b',label:'BUS B',type:'bus',x:426,y:190,voltagePu:.98},
      {id:'c',label:'BUS C',type:'bus',x:619,y:190,voltagePu:.99},
      {id:'s2',label:'SOURCE B',type:'source',available:true,x:815,y:190,voltagePu:1},
      {id:'x',label:'AUX BUS',type:'bus',x:426,y:66,voltagePu:.98},
      {id:'l1',label:'FACILITY',type:'load',demandKw:420,x:238,y:342,voltagePu:.98},
      {id:'l2',label:'PUMP BANK',type:'load',demandKw:280,x:426,y:342,voltagePu:.97},
      {id:'bess',label:'STORAGE',type:'storage',demandKw:180,x:619,y:342,voltagePu:.98},
      {id:'l3',label:'AUX LOAD',type:'load',demandKw:120,x:815,y:342,voltagePu:.98}
    ],
    edges:[
      {id:'inA',label:'Feed A',a:'s1',b:'a',status:'closed',currentA:82},
      {id:'ab',label:'Link A–B',a:'a',b:'b',status:'closed',currentA:32},
      {id:'tie',label:'Tie B–C',a:'b',b:'c',status:'open',currentA:0},
      {id:'inB',label:'Feed B',a:'s2',b:'c',status:'closed',currentA:41},
      {id:'ax',label:'Alternate A–Aux',a:'a',b:'x',status:'open',currentA:0,via:[[238,66]]},
      {id:'bx',label:'Aux link',a:'b',b:'x',status:'closed',currentA:4},
      {id:'f1',label:'Facility feeder',a:'a',b:'l1',status:'closed',currentA:48},
      {id:'f2',label:'Pump feeder',a:'b',b:'l2',status:'closed',currentA:28},
      {id:'fs',label:'Storage feeder',a:'c',b:'bess',status:'closed',currentA:22},
      {id:'f3',label:'Aux load feeder',a:'c',b:'l3',status:'closed',currentA:19,via:[[690,250],[815,250]]}
    ]
  };
  const frames=[
    {time:'00:00',name:'Baseline',summary:'Two radial source components. All modeled demand has a confirmed path.'},
    {time:'00:04',name:'Observation conflict',summary:'Link A–B is reported open while current and a downstream voltage observation disagree.',edges:{ab:{status:'open',currentA:21}},nodes:{b:{voltagePu:0},x:{voltagePu:0},l2:{voltagePu:.96}}},
    {time:'00:08',name:'Uncertain path',summary:'The tie status is unavailable. A downstream load has only a possible modeled path.',edges:{ab:{status:'open',currentA:null},tie:{status:'unknown',currentA:null}},nodes:{b:{voltagePu:null},x:{voltagePu:null},l2:{voltagePu:null}}},
    {time:'00:12',name:'Source ambiguity',summary:'A confirmed graph connects both modeled sources. This is a topology finding, not a synchronization assessment.',edges:{tie:{status:'closed',currentA:12}}},
    {time:'00:16',name:'Structural loop',summary:'An alternate edge produces an independent cycle witness; some cut impacts change.',edges:{ax:{status:'closed',currentA:3}}},
    {time:'00:20',name:'Restored fixture',summary:'The modeled observations return to the baseline radial arrangement.'}
  ];
  function snapshot(i){
    if(!Number.isInteger(i)||i<0||i>=frames.length)throw Error('Invalid frame');
    const f=frames[i]; return {nodes:base.nodes.map(n=>({...n,...f.nodes?.[n.id]})),edges:base.edges.map(e=>({...e,via:e.via?.map(v=>v.slice()),...f.edges?.[e.id]}))};
  }
  return {frames,snapshot};
});
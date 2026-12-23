/* Grid Topology Audit -- pure graph analysis, no I/O. */
(function(root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.TopologyCore = api;
})(globalThis, function() {
  'use strict';
  const STATES = new Set(['closed', 'open', 'unknown']);
  const TYPES = new Set(['source', 'bus', 'load', 'storage']);
  const EPS_CURRENT = 0.5; // illustrative data consistency tolerance only, not a field setting
  const EPS_VOLTAGE = 0.1; // units are per-unit synthetic observation
  function validate(g) {
    if (!g || !Array.isArray(g.nodes) || !Array.isArray(g.edges) || !g.nodes.length) throw Error('Network requires nodes and edges');
    const ids = new Set(), edgeIds = new Set();
    for (const n of g.nodes) {
      if (!n || typeof n.id !== 'string' || !n.id || ids.has(n.id) || !TYPES.has(n.type)) throw Error('Invalid or duplicate node');
      if (n.type === 'source' && typeof n.available !== 'boolean') throw Error('Source availability must be boolean');
      if (n.demandKw != null && (!Number.isFinite(n.demandKw) || n.demandKw < 0)) throw Error('Invalid demand');
      if (n.voltagePu != null && (!Number.isFinite(n.voltagePu) || n.voltagePu < 0)) throw Error('Invalid voltage observation');
      ids.add(n.id);
    }
    for (const e of g.edges) {
      if (!e || typeof e.id !== 'string' || !e.id || edgeIds.has(e.id) || !ids.has(e.a) || !ids.has(e.b) || e.a === e.b || !STATES.has(e.status)) throw Error('Invalid or duplicate edge');
      if (e.currentA != null && !Number.isFinite(e.currentA)) throw Error('Invalid current observation');
      edgeIds.add(e.id);
    }
    return g;
  }
  function graph(g, allowUnknown = false, omitEdge = null) {
    const adj = new Map(g.nodes.map(n => [n.id, []]));
    for (const e of g.edges) {
      if (e.id === omitEdge || !(e.status === 'closed' || allowUnknown && e.status === 'unknown')) continue;
      adj.get(e.a).push({ node: e.b, edge: e.id });
      adj.get(e.b).push({ node: e.a, edge: e.id });
    }
    for (const links of adj.values()) links.sort((x,y) => x.edge.localeCompare(y.edge) || x.node.localeCompare(y.node));
    return adj;
  }
  function search(adj, seeds) {
    const parent = new Map(), source = new Map();
    const queue = [];
    for (const id of [...seeds].sort()) { if (!adj.has(id) || parent.has(id)) continue; parent.set(id, null); source.set(id, id); queue.push(id); }
    for (let i=0;i<queue.length;i++) for (const l of adj.get(queue[i])) {
      if (parent.has(l.node)) continue;
      parent.set(l.node, { node: queue[i], edge: l.edge });
      source.set(l.node, source.get(queue[i])); queue.push(l.node);
    }
    return { parent, source, visited: new Set(queue) };
  }
  function trace(result, target) {
    if (!result.visited.has(target)) return null;
    const nodes = [target], edges = []; let cur = target;
    while (result.parent.get(cur)) { const p=result.parent.get(cur); nodes.push(p.node); edges.push(p.edge); cur=p.node; }
    return { nodes:nodes.reverse(), edges:edges.reverse(), source:result.source.get(target) };
  }
  function components(g, adj) {
    const sources = new Set(g.nodes.filter(n => n.type === 'source' && n.available).map(n => n.id));
    const seen = new Set(), out=[];
    for (const n of g.nodes) {
      if (seen.has(n.id)) continue;
      const found=[...search(adj,[n.id]).visited].sort();
      found.forEach(id => seen.add(id)); const members=new Set(found);
      out.push({ nodes:found, sources:found.filter(id=>sources.has(id)), demandKw:g.nodes.filter(x=>members.has(x.id)).reduce((sum,x)=>sum+(x.demandKw||0),0) });
    }
    return out;
  }
  function cycleWitnesses(g) {
    // Build a spanning forest; every subsequent edge whose endpoints already connect
    // closes an independent fundamental cycle (including parallel conductors).
    const forest = new Map(g.nodes.map(n=>[n.id,[]])), witnesses=[];
    for (const e of g.edges.filter(e=>e.status==='closed').sort((x,y)=>x.id.localeCompare(y.id))) {
      const r=search(forest,[e.a]);
      if (r.visited.has(e.b)) { const path=trace(r,e.b); witnesses.push({ nodes:path.nodes, edges:[...path.edges,e.id], chord:e.id }); }
      else { forest.get(e.a).push({node:e.b,edge:e.id}); forest.get(e.b).push({node:e.a,edge:e.id}); }
    }
    return witnesses;
  }
  function audit(g) {
    validate(g);
    const byId=new Map(g.nodes.map(n=>[n.id,n])), byEdge=new Map(g.edges.map(e=>[e.id,e]));
    const labels=ids=>ids.map(id=>byId.get(id)?.label||byEdge.get(id)?.label||id).join(' → ');
    const seeds=g.nodes.filter(n=>n.type==='source'&&n.available).map(n=>n.id);
    const confirmed=graph(g), possible=graph(g,true);
    const definite=search(confirmed,seeds), maybe=search(possible,seeds);
    const definiteComps=components(g,confirmed), possibleComps=components(g,possible);
    const status={}, paths={}, findings=[];
    const severities={critical:0,warning:1,info:2};
    function add(code,severity,title,detail,nodes=[],edges=[]) { findings.push({code,severity,title,detail,nodes:[...new Set(nodes)],edges:[...new Set(edges)]}); }
    for(const n of g.nodes) {
      status[n.id]=definite.visited.has(n.id)?'reachable':maybe.visited.has(n.id)?'possible':'island';
      paths[n.id]=trace(definite,n.id)||trace(maybe,n.id);
      if ((n.demandKw||0)>0 && status[n.id]==='island') add('LOAD_ISLAND','critical',n.label+' has no modeled source path',n.demandKw+' kW of modeled demand has no route even including unknown links.',[n.id]);
      if ((n.demandKw||0)>0 && status[n.id]==='possible') {
        const p=paths[n.id]; add('LOAD_UNKNOWN','warning',n.label+' depends on unknown topology',n.demandKw+' kW is reachable only if unknown links are treated as closed. Candidate: '+labels(p.nodes),p.nodes,p.edges);
      }
      if(n.voltagePu!=null && n.voltagePu>EPS_VOLTAGE && status[n.id]==='island') add('VOLTAGE_NO_PATH','critical',n.label+' observation contradicts model','Synthetic voltage '+n.voltagePu.toFixed(2)+' pu reported, but no modeled source route. This is not proof of energization; model/measurement provenance needs reconciliation.',[n.id]);
      if(n.voltagePu!=null && n.voltagePu<=EPS_VOLTAGE && status[n.id]==='reachable') add('VOLTAGE_LOW_PATH','warning',n.label+' low voltage despite modeled path','Synthetic voltage '+n.voltagePu.toFixed(2)+' pu with a confirmed graph path. Connectivity alone cannot establish voltage.',[n.id],paths[n.id]?.edges||[]);
    }
    for (const e of g.edges) {
      if(e.status==='unknown') add('STATUS_UNKNOWN','warning',e.label+' status is unknown','No confirmed position; excluded from definite paths and included only in possible-path analysis.',[e.a,e.b],[e.id]);
      if(e.status==='open' && e.currentA!=null && Math.abs(e.currentA)>EPS_CURRENT) add('OPEN_CURRENT','critical',e.label+' open state conflicts with current','Synthetic current '+e.currentA.toFixed(1)+' A exceeds the illustrative 0.5 A data tolerance. Contact/measurement disagreement, not an operational diagnosis.',[e.a,e.b],[e.id]);
    }
    for (const c of definiteComps) if(c.sources.length>1) add('MULTI_SOURCE','warning','Multiple modeled sources in one confirmed component','Graph connects '+labels(c.sources)+'. No synchronization, phase, or power-flow assessment is performed.',c.nodes,g.edges.filter(e=>e.status==='closed'&&c.nodes.includes(e.a)&&c.nodes.includes(e.b)).map(e=>e.id));
    for (const c of possibleComps) if(c.sources.length>1 && !definiteComps.some(d=>d.sources.length===c.sources.length&&d.sources.every(id=>c.sources.includes(id)))) add('POSSIBLE_MULTI_SOURCE','warning','Unknown link could join source components','Unknown topology allows '+labels(c.sources)+' to share a component. No claim about actual electrical state.',c.nodes,g.edges.filter(e=>e.status==='unknown'&&c.nodes.includes(e.a)&&c.nodes.includes(e.b)).map(e=>e.id));
    const cycles=cycleWitnesses(g);
    for(const c of cycles) add('LOOP','warning','Confirmed graph contains a cycle','Witness: '+labels([...c.nodes,c.nodes[0]])+'. A cycle is a structural observation, not a switching recommendation.',c.nodes,c.edges);
    if(!seeds.length) add('NO_SOURCE','critical','No available source in the input','All source nodes are set unavailable or absent in the synthetic data.',g.nodes.filter(n=>n.type==='source').map(n=>n.id));
    const loads=g.nodes.filter(n=>(n.demandKw||0)>0);
    const totalKw=loads.reduce((s,n)=>s+n.demandKw,0);
    const reachableKw=loads.filter(n=>status[n.id]==='reachable').reduce((s,n)=>s+n.demandKw,0);
    const possibleKw=loads.filter(n=>status[n.id]==='possible').reduce((s,n)=>s+n.demandKw,0);
    const islandKw=totalKw-reachableKw-possibleKw;
    const cuts=g.edges.filter(e=>e.status==='closed').map(e=>{
      const after=search(graph(g,false,e.id),seeds).visited;
      const affected=loads.filter(n=>definite.visited.has(n.id)&&!after.has(n.id));
      return {id:e.id,label:e.label,affected:affected.map(n=>n.id),kw:affected.reduce((s,n)=>s+n.demandKw,0)};
    }).sort((a,b)=>b.kw-a.kw||a.id.localeCompare(b.id));
    findings.sort((a,b)=>severities[a.severity]-severities[b.severity]||a.code.localeCompare(b.code)||a.title.localeCompare(b.title));
    return {status,paths,findings,cuts,cycles,components:definiteComps,possibleComponents:possibleComps,totalKw,reachableKw,possibleKw,islandKw,sources:seeds};
  }
  return {validate,graph,search,trace,components,cycleWitnesses,audit};
});
(() => {
  'use strict';
  const {audit}=TopologyCore,{frames,snapshot}=TopologyFixtures;
  const $=id=>document.getElementById(id), NS='http://www.w3.org/2000/svg', number=n=>n.toLocaleString('en-US');
  let frame=0, model, result, selected=null, filter='all', timer=null;
  function elem(tag,cls,text){const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=text;return n;}
  function svg(tag,attrs={}){const n=document.createElementNS(NS,tag);for(const [k,v] of Object.entries(attrs))n.setAttribute(k,v);return n;}
  function text(parent,x,y,value,cls){const n=svg('text',{x,y,class:cls||''});n.textContent=value;parent.append(n);return n;}
  function label(id){return model.nodes.find(n=>n.id===id)?.label||model.edges.find(e=>e.id===id)?.label||id;}
  function activate(group,kind,id,aria){
    group.setAttribute('role','button');group.setAttribute('tabindex','0');group.setAttribute('aria-label',aria);
    group.addEventListener('click',()=>select(kind,id));
    group.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();select(kind,id);}});
  }
  function points(e,byId){const a=byId.get(e.a),b=byId.get(e.b);return [[a.x,a.y],...(e.via||[]),[b.x,b.y]];}
  function midpoint(p){let lengths=[];for(let i=1;i<p.length;i++)lengths.push(Math.hypot(p[i][0]-p[i-1][0],p[i][1]-p[i-1][1]));let remaining=lengths.reduce((a,b)=>a+b,0)/2;for(let i=0;i<lengths.length;i++){if(remaining<=lengths[i]){let t=remaining/lengths[i];return [p[i][0]+t*(p[i+1][0]-p[i][0]),p[i][1]+t*(p[i+1][1]-p[i][1]),Math.abs(p[i][0]-p[i+1][0])<10];}remaining-=lengths[i];}return [...p[0],false];}
  function selectionSets(){
    if(!selected)return {nodes:new Set(),edges:new Set(),issue:false};
    if(selected.kind==='node'){const path=result.paths[selected.id];return {nodes:new Set(path?.nodes||[selected.id]),edges:new Set(path?.edges||[]),issue:false};}
    if(selected.kind==='edge'){const e=model.edges.find(e=>e.id===selected.id);const impact=result.cuts.find(c=>c.id===selected.id);return {nodes:new Set([e.a,e.b,...(impact?.affected||[])]),edges:new Set([e.id]),issue:false};}
    const f=result.findings[selected.id];return {nodes:new Set(f?.nodes||[]),edges:new Set(f?.edges||[]),issue:true};
  }
  function renderMap(){
    const map=$('network'), byId=new Map(model.nodes.map(n=>[n.id,n]));map.replaceChildren();
    const defs=svg('defs');const pattern=svg('pattern',{id:'grid',width:24,height:24,patternUnits:'userSpaceOnUse'});pattern.append(svg('path',{d:'M24 0H0V24',fill:'none',stroke:'#233c4b','stroke-width':.7,opacity:.48}));defs.append(pattern);map.append(defs,svg('rect',{width:900,height:428,fill:'url(#grid)'}));
    const {nodes,edges,issue}=selectionSets();
    for(const e of model.edges){
      const p=points(e,byId),coord=p.map(q=>q.join(',')).join(' '),[mx,my,vertical]=midpoint(p);
      const g=svg('g',{class:'edge '+e.status+(edges.has(e.id)?(issue?' issue':' highlight'):'')});
      g.append(svg('polyline',{points:coord,class:'wire'}),svg('polyline',{points:coord,class:'hit'}));
      g.append(svg('rect',{x:mx-8,y:my-8,width:16,height:16,rx:3,transform:'rotate(45 '+mx+' '+my+')',class:'junction'}));
      const glyph=svg('path',{d:e.status==='open'?'M'+(mx-4)+' '+(my+4)+'l8 -8':e.status==='unknown'?'M'+mx+' '+(my-4)+'v5':'M'+(mx-4)+' '+my+'h8',stroke:e.status==='open'?'#ff8c99':e.status==='unknown'?'#fbc078':'#83adbc','stroke-width':1.8,fill:'none'});g.append(glyph);
      text(g,vertical?mx+17:mx,vertical?my+4:my-15,e.label, 'edge-label').setAttribute('text-anchor',vertical?'start':'middle');
      activate(g,'edge',e.id,e.label+', '+e.status+' position');map.append(g);
    }
    for(const n of model.nodes){
      const r=result.status[n.id],g=svg('g',{class:'node '+n.type+' '+r+(nodes.has(n.id)?(issue?' issue':' highlight'):'')});
      if(n.type==='source'){
        g.append(svg('circle',{cx:n.x,cy:n.y,r:25,class:'node-shape'}));
        g.append(svg('path',{d:'M'+(n.x-13)+' '+n.y+'q6 -13 13 0t13 0',class:'type-icon'}));
      }else if(n.type==='bus'){
        g.append(svg('rect',{x:n.x-24,y:n.y-11,width:48,height:22,rx:4,class:'node-shape'}),svg('path',{d:'M'+(n.x-13)+' '+n.y+'h26',class:'type-icon'}));
      }else if(n.type==='storage'){
        g.append(svg('rect',{x:n.x-23,y:n.y-21,width:46,height:42,rx:6,class:'node-shape'}),svg('path',{d:'M'+(n.x-13)+' '+(n.y-8)+'h23v16h-23z m23 4h4v8h-4 M'+(n.x-8)+' '+n.y+'h10',class:'type-icon'}));
      }else{
        g.append(svg('rect',{x:n.x-21,y:n.y-21,width:42,height:42,rx:5,class:'node-shape'}),svg('path',{d:'M'+(n.x-11)+' '+(n.y+10)+'h22v-13l-11 -7-11 7z m8 0v-8h6v8',class:'type-icon'}));
      }
      text(g,n.x,n.y+(n.type==='bus'?26:39),n.label);
      text(g,n.x,n.y+(n.type==='bus'?39:53),n.demandKw?number(n.demandKw)+' kW • '+(n.voltagePu==null?'—':n.voltagePu.toFixed(2)+' pu'):n.voltagePu==null?'— pu':n.voltagePu.toFixed(2)+' pu','obs');
      activate(g,'node',n.id,n.label+', '+r+' path');map.append(g);
    }
  }
  function fact(box,title,value){const f=elem('div','fact');f.append(elem('small','',title),elem('strong','',value));box.append(f);}
  function renderInspector(){
    const target=$('inspector');target.replaceChildren();
    $('inspectorTag').textContent='GRAPH';
    if(!selected){$('inspectorTitle').textContent='Select a network entity';target.append(elem('p','','Click a source, bus, load, storage node, or edge in the diagram. A selected node highlights one deterministic path; an edge reveals its current observation and counterfactual demand impact.'));return;}
    if(selected.kind==='node'){
      const n=model.nodes.find(n=>n.id===selected.id),path=result.paths[n.id];$('inspectorTitle').textContent=n.label;$('inspectorTag').textContent=n.type.toUpperCase();
      const f=elem('div','facts');fact(f,'PATH CLASS',result.status[n.id]);fact(f,'VOLTAGE OBSERVATION',n.voltagePu==null?'Missing':n.voltagePu.toFixed(2)+' pu');fact(f,'MODELED DEMAND',number(n.demandKw||0)+' kW');fact(f,'SOURCE AVAILABLE',n.type==='source'?n.available?'Yes':'No':'Not a source');target.append(f);
      target.append(elem('p','','Shortest graph-hop witness from an available modeled source. Unknown edges are used only for possible paths.'));
      target.append(elem('div','route',path?path.nodes.map(label).join(' → '):'No modeled path'));
    }else if(selected.kind==='edge'){
      const e=model.edges.find(e=>e.id===selected.id),cut=result.cuts.find(c=>c.id===e.id);$('inspectorTitle').textContent=e.label;$('inspectorTag').textContent='EDGE';
      const f=elem('div','facts');fact(f,'POSITION',e.status);fact(f,'CURRENT OBSERVATION',e.currentA==null?'Missing':e.currentA.toFixed(1)+' A');fact(f,'MODELED ENDPOINTS',label(e.a)+' / '+label(e.b));fact(f,'CUT IMPACT',cut?number(cut.kw)+' kW':'Not evaluated');target.append(f);
      target.append(elem('p','','Cut impact is the loss of definite source reachability in the graph if this confirmed edge is omitted, holding all other input data fixed. No physical prediction.'));
      target.append(elem('div','route',cut&&cut.affected.length?cut.affected.map(label).join(' • '):'No newly disconnected modeled demand'));
    }else {
      const fnd=result.findings[selected.id];$('inspectorTitle').textContent=fnd.title;$('inspectorTag').textContent=fnd.severity.toUpperCase();
      target.append(elem('p','',fnd.detail));const f=elem('div','facts');fact(f,'CHECK ID',fnd.code);fact(f,'SEVERITY',fnd.severity);target.append(f,elem('div','route',[...fnd.nodes,...fnd.edges].map(label).join(' • ')||'Network-wide check'));
    }
  }
  function renderFindings(){
    const out=$('findings');out.replaceChildren();const visible=result.findings.map((f,i)=>({f,i})).filter(x=>filter==='all'||x.f.severity===filter);
    const critical=result.findings.filter(f=>f.severity==='critical').length,warning=result.findings.filter(f=>f.severity==='warning').length;
    $('auditBadge').textContent=result.findings.length?critical+'C / '+warning+'W':'CLEAR';$('auditBadge').classList.toggle('issue',result.findings.length>0);
    if(!visible.length){const empty=elem('div','empty');empty.append(elem('strong','',result.findings.length?'No matches':'No findings'),elem('span','',result.findings.length?'Choose another filter.':'No discrepancies found by the implemented checks. This does not certify actual equipment state.'));out.append(empty);return;}
    for(const {f,i} of visible){const b=elem('button','finding '+f.severity+(selected?.kind==='finding'&&selected.id===i?' active':''));b.append(elem('span','severity',f.severity.toUpperCase()+' / '+f.code),elem('strong','',f.title),elem('small','',f.detail));b.addEventListener('click',()=>select('finding',i));out.append(b);}
  }
  function renderCuts(){
    const out=$('cuts');out.replaceChildren();const max=Math.max(1,result.totalKw);
    for(const c of result.cuts){const r=elem('tr'),name=elem('td'),button=elem('button','',c.label),impact=elem('td','',number(c.kw)+' kW'),bar=elem('div','bar-row'),fill=elem('i');button.onclick=()=>select('edge',c.id);name.append(button);fill.style.width=c.kw/max*100+'%';bar.append(fill);impact.append(bar);r.append(name,impact,elem('td','',String(c.affected.length)));out.append(r);}
  }
  function renderMetrics(){
    $('total').textContent=number(result.totalKw)+' kW';$('reachable').textContent=number(result.reachableKw)+' kW';$('uncertain').textContent=number(result.possibleKw+result.islandKw)+' kW';
    $('reachsub').textContent=(result.totalKw?Math.round(result.reachableKw/result.totalKw*100):0)+'% of modeled demand';
    $('unsub').textContent=number(result.possibleKw)+' possible / '+number(result.islandKw)+' island kW';
    $('findingCount').textContent=result.findings.length;
    $('findingSub').textContent=result.findings.filter(f=>f.severity==='critical').length+' critical • '+result.findings.filter(f=>f.severity==='warning').length+' warning';
    for(const [key,value] of [['reachbar',result.reachableKw],['possiblebar',result.possibleKw],['islandbar',result.islandKw]])$(key).style.width=(result.totalKw?value/result.totalKw*100:0)+'%';
    $('componentText').textContent=result.components.length+' confirmed components / '+result.cycles.length+' independent cycle'+(result.cycles.length===1?'':'s');
  }
  function select(kind,id){
    const focused=document.activeElement;selected=kind?{kind,id}:null;renderMap();renderFindings();renderInspector();
    // Restore keyboard focus after re-rendering the selected element.
    if(kind&&focused?.namespaceURI===NS){const selector=kind==='node'?'.node':'.edge';const match=[...$('network').querySelectorAll(selector)].find(el=>el.getAttribute('aria-label')?.startsWith(label(id)+','));match?.focus();}
  }
  function render(){
    model=snapshot(frame);result=audit(model);selected=null;
    $('frameName').textContent=frames[frame].name;$('frameSummary').textContent=frames[frame].summary;$('frameTime').textContent=frames[frame].time;
    $('previous').disabled=frame===0;$('next').disabled=frame===frames.length-1;
    const timeline=$('timeline');timeline.replaceChildren();
    frames.forEach((f,i)=>{const b=elem('button','frame'+(i===frame?' active':''));b.setAttribute('aria-pressed',String(i===frame));b.append(elem('span','',f.time),document.createTextNode(f.name));b.onclick=()=>{stop();frame=i;render();};timeline.append(b);});
    renderMetrics();renderMap();renderFindings();renderInspector();renderCuts();
  }
  function stop(){if(timer){clearInterval(timer);timer=null;}$('play').textContent='▶ Play';$('play').setAttribute('aria-label','Play scenario replay');}
  $('play').onclick=()=>{if(timer){stop();return;}if(frame===frames.length-1){frame=0;render();}$('play').textContent='Ⅱ Pause';$('play').setAttribute('aria-label','Pause scenario replay');timer=setInterval(()=>{if(frame>=frames.length-1){stop();return;}frame++;render();if(frame===frames.length-1)stop();},2000);};
  $('previous').onclick=()=>{stop();if(frame>0){frame--;render();}};$('next').onclick=()=>{stop();if(frame<frames.length-1){frame++;render();}};
  $('clearSelection').onclick=()=>select(null,null);
  document.querySelectorAll('.filter').forEach(b=>b.onclick=()=>{filter=b.dataset.filter;document.querySelectorAll('.filter').forEach(x=>{x.classList.toggle('active',x===b);x.setAttribute('aria-pressed',String(x===b));});renderFindings();});
  $('export').onclick=()=>{const data={name:'GridTrace synthetic topology audit',scenario:frames[frame],note:'Graph reachability is not electrical state; educational use only.',network:model,audit:result};const blob=new Blob([JSON.stringify(data,null,2)],{type:'application/json'}),url=URL.createObjectURL(blob),a=elem('a');a.href=url;a.download='gridtrace-audit-'+String(frame+1).padStart(2,'0')+'.json';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);};
  render();
})();
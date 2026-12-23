'use strict';
// Dependency-free DOM-shaped smoke test. Exercises the entry script's rendering,
// navigation, highlighting, filter, and export logic, without claiming browser pixels.
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {test}=require('node:test');
const vm=require('node:vm');
class El {
  constructor(tag='div',ns=null){this.tagName=tag;this.namespaceURI=ns;this.children=[];this.attrs={};this.style={};this.dataset={};this.listeners={};this.className='';this.textContent='';this.disabled=false;this.classList={toggle:(name,flag)=>{let a=this.className.split(/\s+/).filter(Boolean);const has=a.includes(name);if(flag===undefined)flag=!has;if(flag&&!has)a.push(name);if(!flag&&has)a=a.filter(s=>s!==name);this.className=a.join(' ');}};}
  append(...children){this.children.push(...children);}
  replaceChildren(...children){this.children=[...children];this.textContent='';}
  setAttribute(k,v){this.attrs[k]=String(v);if(k==='class')this.className=String(v);}
  getAttribute(k){return this.attrs[k]??null;}
  addEventListener(key,func){this.listeners[key]=func;}
  click(){if(!this.disabled){this.onclick?.();this.listeners.click?.();}}
  remove(){}
  focus(){}
  querySelectorAll(sel){const name=sel.slice(1),out=[];for(const c of this.children){if(!(c instanceof El))continue;if(c.className.split(/\s+/).includes(name))out.push(c);out.push(...c.querySelectorAll(sel));}return out;}
}
test('entry script renders six cases, finding filter, node witness, cut evidence, and export',()=>{
 const html=fs.readFileSync(__dirname+'/index.html','utf8'),ids=new Map([...html.matchAll(/\bid="([^"]+)"/g)].map(x=>[x[1],new El()]));
 const filters=['all','critical','warning'].map(v=>{const e=new El('button');e.dataset.filter=v;return e;});
 const mockDocument={createElement:tag=>new El(tag),createElementNS:(ns,tag)=>new El(tag,ns),createTextNode:s=>String(s),getElementById:id=>ids.get(id),querySelectorAll:sel=>sel==='.filter'?filters:[],body:new El(),activeElement:null};
 let exported=null;
 const globals={document:mockDocument,TopologyCore:require('./core'),TopologyFixtures:require('./fixtures'),Intl,Blob:class{constructor(parts){exported=JSON.parse(parts.join(''));}},URL:{createObjectURL:()=>'',revokeObjectURL:()=>{}},setTimeout:()=>{},setInterval:()=>123,clearInterval:()=>{}};
 vm.runInNewContext(fs.readFileSync(__dirname+'/app.js','utf8'),globals);
 assert.equal(ids.get('total').textContent,'1,000 kW');assert.equal(ids.get('network').querySelectorAll('.node').length,10);assert.equal(ids.get('network').querySelectorAll('.edge').length,10);
 assert.equal(ids.get('findingCount').textContent,0);assert.equal(ids.get('timeline').children.length,6);
 ids.get('next').click();assert.equal(ids.get('frameName').textContent,'Observation conflict');assert.equal(ids.get('findingCount').textContent,3);
 assert.equal(ids.get('findings').children.length,3);filters[2].click();assert.equal(ids.get('findings').children[0].className,'empty');filters[0].click();
 ids.get('findings').children[0].click();assert.equal(ids.get('inspectorTag').textContent,'CRITICAL');
 ids.get('next').click();assert.equal(ids.get('frameName').textContent,'Uncertain path');const load=ids.get('network').querySelectorAll('.node').find(n=>n.getAttribute('aria-label').startsWith('PUMP BANK'));load.click();assert.equal(ids.get('inspectorTitle').textContent,'PUMP BANK');
 assert.ok(ids.get('network').querySelectorAll('.highlight').length>1);ids.get('clearSelection').click();assert.equal(ids.get('network').querySelectorAll('.highlight').length,0);
 ids.get('timeline').children[4].click();assert.equal(ids.get('frameName').textContent,'Structural loop');assert.equal(ids.get('findingCount').textContent,1);
 const firstCut=ids.get('cuts').children[0].children[0].children[0];firstCut.click();assert.equal(ids.get('inspectorTag').textContent,'EDGE');
 ids.get('export').click();assert.equal(exported.scenario.name,'Structural loop');assert.equal(exported.audit.cycles.length,1);assert.equal(exported.network.nodes.length,10);
 ids.get('next').click();assert.equal(ids.get('frameName').textContent,'Restored fixture');assert.equal(ids.get('next').disabled,true);ids.get('play').click();assert.equal(ids.get('frameName').textContent,'Baseline');ids.get('play').click();
});

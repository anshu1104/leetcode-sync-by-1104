import fs from 'node:fs';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {capture,plan,readIndex,index} from '../archive.mjs';
import {github} from '../github.mjs';
const file=p=>fs.readFileSync(p,'utf8');
const fixture = Array.from({length:330}, (_,i)=>({
  id:i+1,title:'Example '+(i+1),topic:'Array',slug:'example-'+(i+1),
  difficulty:i<159?'Easy':i<301?'Medium':'Hard',extension:'java'
}));
const readme='<!-- index:start -->\n'+index(fixture)+'\n<!-- index:end -->';
const {rows}=readIndex(readme);
assert.equal(rows.length,330);
const raw={id:99999,slug:'example-for-local-check',title:'Example for Local Check',difficulty:'Medium',tags:['Array','Backtracking'],lang:'java',code:'class Solution {\n    // ✓\n}\n'};
const item=capture(raw);
for(const r of rows)assert.equal(plan(readme,[],{...r,code:'unchanged'}).files.length,0);
console.log('Skipped all 330 existing IDs.');
const change=plan(readme,[],{...item,attempts:1});
assert.equal(change.files.length,3);
assert.equal(change.files[0].path,'solutions/Backtracking/99999-example-for-local-check/Solution.java');
assert.equal(change.files[0].content,raw.code);
assert.equal(JSON.parse(change.files[1].content).attempts,undefined);
assert.equal(readIndex(change.files[2].content).rows.length,331);
assert(change.files[2].content.includes('159 Easy · 143 Medium · 29 Hard'));
assert.throws(()=>plan(readme,['solutions/Array/99999-else'],item));
assert.throws(()=>plan(readme.replace('330 problems','329 problems'),[],item));
assert.throws(()=>capture({...raw,slug:'../../malicious'}));
assert.throws(()=>capture({...raw,code:'github_pat_'+'x'.repeat(55)}));
for(const [lang,ext] of [['javascript','js'],['bash','sh'],['sql','sql'],['python3','py']])assert.equal(capture({...raw,lang}).extension,ext);
console.log('Metadata, source, counts, invalid inputs, collision safety OK.');
let current=readme,head=1,conflict=true,changes,writes=0;
const mock=async(url,opt)=>{
  const path=url.split('anshu1104/leetcode')[1];
  assert(url.startsWith('https://api.github.com/repos/anshu1104/leetcode'));
  assert.equal(opt.redirect,'error');
  const reply=(data,status=200)=>new Response(JSON.stringify(data),{status});
  if(!path)return reply({full_name:'anshu1104/leetcode',permissions:{push:true}});
  if(path==='/commits/main')return reply({sha:'head'+head,commit:{tree:{sha:'base'+head}}});
  if(path.startsWith('/contents/'))return reply({encoding:'base64',content:Buffer.from(current).toString('base64')});
  if(path.includes('?recursive=1'))return reply({tree:[]});
  writes++;
  const payload=JSON.parse(opt.body);
  if(path==='/git/trees'){
    assert.equal(payload.base_tree,'base'+head);changes=payload.tree;
    return reply({sha:'newtree'});
  }
  if(path==='/git/commits'){assert.deepEqual(payload.parents,['head'+head]);return reply({sha:'newhead'})}
  if(path==='/git/refs/heads/main'){
    assert.equal(payload.force,false);
    if(conflict){head++;conflict=false;current='Concurrent change\n'+current;return reply({},409)}
    current=changes[2].content;return reply({object:{sha:'newhead'}});
  }
  throw Error(path);
};
const git=github('test',mock);
assert.equal(await git.connect(),330);
assert.equal(writes,0);
assert.equal((await git.push(item)).count,331);
assert(current.startsWith('Concurrent change'));
assert.equal(writes,6);
assert((await git.push(item)).duplicate);
assert.equal(writes,6);
await assert.rejects(github('test',async()=>new Response('',{status:401})).connect(),/expired/);
console.log('Mock GitHub read-only connect, atomic write, branch race, repeat upload, invalid credentials OK.');
const code=file(new URL('../capture.js',import.meta.url));
async function scenario(verdict,profile,click=true) {
 const handlers={},sent=[];
 let tick,inspect;
 const location={pathname:'/problems/'+raw.slug+'/'};
 const panel={tagName:'DIV',innerText:verdict+'\n20 / 20 testcases passed\nAnshu',querySelector:()=>({pathname:'/u/'+profile+'/'})};
 const el={parentElement:panel,getClientRects:()=>[1],children:raw.code.match(/[^\n]+\n/g).map((s,i)=>({querySelector:()=>({textContent:String(i+1)}),childNodes:[{classList:{contains:n=>n==='linenumber'},textContent:String(i+1)},{textContent:s}]})),classList:['language-java']};
 const document={links:[{pathname:location.pathname,textContent:raw.id+'. '+raw.title}],querySelector:()=>({textContent:'Medium'}),querySelectorAll:s=>s.startsWith('a[')?raw.tags.map(textContent=>({textContent})):location.pathname.includes('submissions')?[el]:[],addEventListener:(k,f)=>handlers[k]=f};
 vm.runInNewContext(code,{location,document,chrome:{runtime:{id:'test',onMessage:{addListener:f=>inspect=f},sendMessage:async m=>sent.push(m)}},setInterval:f=>tick=f,setTimeout:f=>f()});
 await tick();
 if(click)handlers.click({isTrusted:true,target:{closest:()=>true}});
 location.pathname+='submissions/1111/';
 await tick();await tick();
 return sent;
}
const sent=await scenario('Accepted','Anshu1104');
assert.equal(sent.length,1);assert.equal(sent[0].item.code,raw.code);
for(const opts of [['Accepted','AnotherPerson'],['Wrong Answer','Anshu1104'],['Accepted','Anshu1104',false]])assert.equal((await scenario(...opts)).length,0);
console.log('Simulated submission display: correct author accepted once, other user, old page and failures ignored.');
const area=()=>{let state={};return {setAccessLevel:async()=>{},get:async()=>structuredClone(state),set:async o=>Object.assign(state,structuredClone(o)),remove:async k=>delete state[k],clear:async()=>{state={}}}};
const noop=()=>{},event={addListener:noop};
let onMessage;
const popup={id:'test',url:'chrome-extension://test/popup.html'},content={id:'test',url:'https://leetcode.com/problems/'+raw.slug+'/submissions/1111/',frameId:0};
globalThis.chrome={storage:{session:area(),local:area()},alarms:{onAlarm:event,clear:noop,create:noop},runtime:{getURL:k=>'chrome-extension://test/'+k,id:'test',onMessage:{addListener:f=>onMessage=f},onStartup:event},action:{setBadgeText:noop,setBadgeBackgroundColor:noop}};
globalThis.fetch=mock;
await import('../worker.js');
const send=(type,options={},sender=popup)=>new Promise(resolve=>onMessage({type,...options},sender,resolve));
current=readme;
assert((await send('connect',{token:'github_pat_'+'a'.repeat(42)})).ok);
assert(!('token' in await send('state')));
assert.equal((await send('state')).count,330);
await send('pause',{paused:true});await send('accepted',{item:raw},content);
assert.equal(writes,6);
await send('pause',{paused:false});
await Promise.all([send('accepted',{item:raw},content),send('accepted',{item:raw},content)]);
assert.equal(writes,9);
assert.equal((await send('state')).count,331);
await send('disconnect');assert.equal((await send('state')).connected,false);
console.log('Worker connection, session privacy, pause, concurrent duplicate protection and disconnect OK.');

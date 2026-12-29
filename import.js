import {capture} from './archive.mjs';
import {dedupe,existing,signature,sourceMatches} from './import-core.mjs';
const $=id=>document.getElementById(id);
const send=(type,fields={})=>chrome.runtime.sendMessage({type,...fields});
const wait=ms=>new Promise(r=>setTimeout(r,ms));
let target,tabId,stop=false,running=false;
const stats={found:0,done:0,uploaded:0,skipped:0,unavailable:0,failed:0};
function render(){for(const k in stats)$(k).textContent=stats[k];$('bar').max=Math.max(1,stats.found);$('bar').value=stats.done}
function log(s){const li=document.createElement('li');li.textContent=s;$('log').prepend(li);while($('log').children.length>100)$('log').lastElementChild.remove()}
function status(s){$('status').textContent=s}
function stopped(){if(stop)throw Error('Import stopped. Completed commits are safe.')}
async function request(type,fields={}){
  const res=await send(type,{target,...fields});
  if(!res?.ok)throw Error(res?.error||'Extension unavailable. Reload and try again.');
  return res.result;
}
async function read(step,fields={}){
  return chrome.tabs.sendMessage(tabId,{type:'import-read',step,...fields}).catch(()=>null);
}
async function poll(step,fields={},accept=x=>!!x){
  for(let i=0;i<32;i++){
    stopped();
    const response=await read(step,fields);
    if(accept(response))return response;
    await wait(600);
  }
  throw Error('LeetCode page did not load or its layout was not recognized.');
}
async function navigate(path){
  stopped();
  await chrome.tabs.update(tabId,{url:'https://leetcode.com'+path});
  // Avoid reading the old page while a new document loads.
  await wait(1250);
}
async function pages(step,fields={},visit){
  let previous='',seen=new Set();
  for(let n=0;n<500;n++){
    const page=await poll(step,fields,p=>p?.entries?.length&&signature(p.entries)!==previous);
    const sig=signature(page.entries);
    if(seen.has(sig))throw Error('Pagination repeated. Please retry.');
    seen.add(sig);
    const result=visit(page.entries);
    if(result)return {result,limited:false};
    if(page.next!==true)return {result:null,limited:page.next===null};
    previous=sig;
    if(!await read(step+'-next',fields))throw Error('Could not advance pagination.');
    await wait(900);
  }
  throw Error('Pagination safety limit reached.');
}
async function init(){
  const s=await send('state');
  target=s.target;
  if(!s.connected||s.paused||!target){target=null;$('destination').textContent='Connect GitHub and enable sync in the extension popup first.';return}
  const a=document.createElement('a');a.textContent=target.repo+' ↗';a.href='https://github.com/'+target.repo;a.target='_blank';a.rel='noopener noreferrer';
  $('destination').replaceChildren(a,document.createTextNode(' · '+target.branch+' · LeetCode: '+target.owner));
  $('visibility').textContent=target.private?'Private repository.':'Public repository: anyone can read uploaded code.';
  $('start').disabled=!$('consent').checked;
}
$('consent').onchange=()=>{$('start').disabled=running||!target||!$('consent').checked};
$('stop').onclick=()=>{stop=true;$('stop').disabled=true;status('Stopping after the current operation…')};
$('start').onclick=async()=>{
  if(running||!target||!$('consent').checked)return;
  running=true;stop=false;$('start').disabled=$('consent').disabled=true;$('stop').disabled=false;
  for(const k in stats)stats[k]=0;$('log').replaceChildren();render();
  let batch=[],historyWarning=false,consecutive=0;
  async function flush(){
    if(!batch.length)return;
    stopped();status('Committing '+batch.length+' solutions…');
    const result=await request('import-batch',{items:batch});
    stats.uploaded+=result.added.length;stats.skipped+=result.skipped.length;
    log('Committed '+result.added.length+' new solutions; '+result.skipped.length+' already archived.');
    batch=[];render();
  }
  try{
    status('Reading GitHub archive…');
    const {rows}=await request('import-state');
    stopped();tabId=(await chrome.tabs.create({url:'https://leetcode.com/progress/',active:false})).id;
    const all=[];
    status('Scanning Practice History…');
    const scan=await pages('history',{},entries=>{all.push(...entries);stats.found=dedupe(all).length;render()});
    historyWarning=scan.limited;
    if(historyWarning)log('History pagination could not be verified; only visible history was scanned.');
    const list=dedupe(all);
    log('Read '+list.length+' distinct problems from Practice History.');
    for(const e of list){
      stopped();
      if(existing(rows,e)){stats.skipped++;stats.done++;render();continue}
      status('Checking #'+e.id+' '+e.title+' ('+(stats.done+1)+' / '+stats.found+')…');
      let accepted,raw;
      try{
        await navigate('/problems/'+e.slug+'/submissions/');
        const attempts=await pages('attempts',{slug:e.slug},entries=>entries.find(x=>x.accepted));
        accepted=attempts.result;
        if(!accepted){
          stats.unavailable++;log('#'+e.id+' No accepted attempt found in visible submission list.');
          consecutive=0;
        }else{
          await navigate('/problems/'+e.slug+'/');
          let meta=await poll('metadata',{slug:e.slug},m=>m?.id===e.id&&m.slug===e.slug);
          // Metadata can arrive before topic chips; give the description time to settle.
          await wait(800);
          const refreshed=await read('metadata',{slug:e.slug});
          if(refreshed?.id===e.id)meta=refreshed;
          await navigate('/problems/'+e.slug+'/submissions/'+accepted.id+'/');
          raw=await poll('source',{slug:e.slug,submission:accepted.id});
          if(!sourceMatches(raw,e,target.owner,accepted.id))throw Object.assign(Error('Accepted submission author does not match your configured LeetCode username. Sign in to the correct account.'),{fatal:true});
          raw={...meta,...raw};
          capture(raw); // Validate before adding to a batch; no unsupported or secret-bearing source.
          consecutive=0;batch.push(raw);
        }
      }catch(err){
        if(stop||err.fatal)throw err;
        stats.failed++;consecutive++;log('#'+e.id+' '+err.message);
        if(consecutive>=3)throw Error('Three consecutive problems could not be read. Check LeetCode login/layout, then retry.');
      }
      stats.done++;render();
      if(batch.length>=10)await flush();
      await wait(450);
    }
    await flush();
    status('Finished scanning. '+stats.uploaded+' uploaded, '+stats.skipped+' already archived, '+stats.unavailable+' with no visible accepted result, '+stats.failed+' could not be read.'+(historyWarning?' History pagination could not be verified.':'')+((stats.failed||stats.unavailable||historyWarning)?' Review the activity log before assuming the archive is complete.':''));
  }catch(err){
    status(err.message+' Completed GitHub commits are preserved; rerun to skip them.');
    if(batch.length)log(batch.length+' prepared but not committed solutions will be rescanned on the next run.');
  }finally{
    if(tabId!==undefined)await chrome.tabs.remove(tabId).catch(()=>{});
    tabId=undefined;running=false;$('consent').disabled=false;$('start').disabled=!$('consent').checked;$('stop').disabled=true;render();
  }
};
init().catch(e=>status(e.message));

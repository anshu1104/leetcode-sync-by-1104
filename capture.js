// Runs in Chrome's isolated world. Never reads LeetCode cookies or the editor.
(() => {
  const route=()=>location.pathname.match(/^\/problems\/([a-z0-9-]+)\/(?:submissions\/(\d+)\/?)?/);
  const cache=new Map();
  function metadata(slug) {
    const heading=[...document.links].find(a=>a.pathname==='/problems/'+slug+'/' && /^\d+\. /.test(a.textContent.trim()));
    const difficulty=document.querySelector('[class*="text-difficulty-"]')?.textContent.trim();
    if (!heading || !difficulty) return cache.get(slug);
    const [,num,title]=heading.textContent.trim().match(/^(\d+)\. (.+)$/);
    const tags=[...document.querySelectorAll('a[href^="/problem-list/"]')]
      .map(a=>a.textContent.trim()).filter(t=>t && t!=='My Lists' && t.length<80);
    const meta={id:+num,title,slug,difficulty:difficulty==='Med.'?'Medium':difficulty,tags};
    cache.set(slug,meta);
    return meta;
  }
  function result() {
    for (const e of document.querySelectorAll('pre code[class*="language-"]')) {
      if (!e.getClientRects().length) continue;
      let block=e.parentElement;
      while(block && block.tagName!=='MAIN' && block!==document.body) {
        const pass=block.innerText.trim().match(/^Accepted\s+(\d+)\s*\/\s*(\d+)\s+testcases? passed\b/i);
        if (pass && pass[1]===pass[2] && +pass[1]>0) {
          const author=block.querySelector('a[href^="/u/"]');
          const owner=author?.pathname.match(/^\/u\/([a-zA-Z0-9_-]{1,80})\/?$/)?.[1];
          if (!owner) break;
          const lines=[...e.children];
          if (!lines.length || !lines.every((l,i)=>l.querySelector('.linenumber')?.textContent.trim()===String(i+1))) break;
          const code=lines.map(l=>[...l.childNodes].filter(n=>!n.classList?.contains('linenumber')).map(n=>n.textContent).join('')).join('');
          const lang=[...e.classList].find(c=>c.startsWith('language-'))?.slice(9);
          if (code.trim() && lang) return {lang,code,author:owner};
        }
        block=block.parentElement;
      }
    }
  }
  let armed=null, last='', ticks=0, pending=false;
  function arm(e) {
    if (!e.isTrusted) return;
    const r=route();
    if (!r) return;
    metadata(r[1]);
    armed={slug:r[1],previous:r[2],until:Date.now()+180000,old:result()?.code};
    pending=false;
  }
  document.addEventListener('click',e=>{
    if(e.target.closest?.('[data-e2e-locator="console-submit-button"],button[aria-label="Submit"]')) arm(e);
  },true);
  document.addEventListener('keydown',e=>{
    if ((e.metaKey||e.ctrlKey) && e.key==='Enter' && !e.shiftKey && !e.altKey) arm(e);
  },true);
  function read(manual) {
    const r=route();
    if (!r || !r[2] || (!manual && (!armed || r[1]!==armed.slug || r[2]===armed.previous))) return;
    const meta=metadata(r[1]);
    const found=result();
    if(!found || !meta || (!manual && found.code===armed?.old && r[2]===armed.previous)) return;
    return {...meta,...found,submission:r[2]};
  }
  const visible=e=>e.getClientRects().length>0;
  function nextControl(){
    const candidates=[...document.querySelectorAll('button[aria-label]')].filter(b=>visible(b)&&/^next(?: page)?$/i.test(b.getAttribute('aria-label').trim()));
    if(candidates.length!==1)return null;
    return candidates[0];
  }
  const disabled=b=>b.disabled||b.getAttribute('aria-disabled')==='true';
  function history(){
    if(!/^\/progress\/?$/.test(location.pathname))return null;
    const entries=new Map();
    for(const a of document.querySelectorAll('a[href^="/problems/"]')){
      const slug=a.pathname.match(/^\/problems\/([a-z0-9-]+)\/?$/)?.[1];
      const title=a.textContent.trim().match(/^(\d+)\. (.+)$/);
      const row=a.closest('[role="row"],tr');
      if(!slug||!title||!row||!visible(a))continue;
      entries.set(slug,{id:+title[1],slug,title:title[2]});
    }
    if(!entries.size)return null;
    const next=nextControl();
    return {entries:[...entries.values()],next:next?!disabled(next):null};
  }
  function attempts(slug){
    if(location.pathname.replace(/\/$/,'')!=='/problems/'+slug+'/submissions')return null;
    const entries=new Map();
    for(const a of document.querySelectorAll('a[href^="/problems/'+slug+'/submissions/"]')){
      const id=a.pathname.match(/\/submissions\/(\d+)\/?$/)?.[1];
      const lines=a.innerText.trim().split(/\n/).map(t=>t.trim());
      if(id&&visible(a))entries.set(id,{id,accepted:lines.includes('Accepted')});
    }
    if(!entries.size)return null;
    const next=nextControl();
    return {entries:[...entries.values()],next:next?!disabled(next):null};
  }
  function importRead(msg) {
    const r=route();
    if(msg.step==='history')return history();
    if(msg.step==='history-next'||msg.step==='attempts-next'){
      const data=msg.step==='history-next'?history():r&&attempts(r[1]);
      const button=nextControl();
      if(!data||!button||disabled(button))return false;
      button.click();return true;
    }
    if(!r||r[1]!==msg.slug)return null;
    if(msg.step==='metadata')return metadata(r[1])||null;
    if(msg.step==='attempts')return attempts(r[1]);
    if(msg.step==='source'&&r[2]===msg.submission){
      const found=result();
      return found?{...found,slug:r[1],submission:r[2]}:null;
    }
    return null;
  }
  chrome.runtime.onMessage.addListener((msg,sender,respond)=>{
    if(sender.id!==chrome.runtime.id)return;
    if(msg.type==='inspect')respond(read(true)||null);
    if(msg.type==='import-read'&&sender.url===chrome.runtime.getURL('import.html'))respond(importRead(msg));
  });
  const timer=setInterval(async()=>{
    if(!chrome.runtime?.id) return clearInterval(timer);
    const r=route();
    if(!r) return;
    if(last!==location.pathname){last=location.pathname;ticks=0}
    if(ticks++<12 && !r[2]) metadata(r[1]);
    if(!armed || pending) return;
    if(armed.slug!==r[1] || Date.now()>armed.until){armed=null;return}
    const item=read(false);
    if(!item) return;
    pending=true;
    const state=armed;
    await new Promise(resolve=>setTimeout(resolve,600));
    if(state!==armed) return;
    const stable=read(false);
    if(!stable || stable.slug!==state.slug || stable.code!==item.code || stable.submission!==item.submission || stable.author!==item.author){pending=false;return}
    armed=null;
    pending=false;
    await chrome.runtime.sendMessage({type:'accepted',item:stable}).catch(()=>{});
  },700);
})();

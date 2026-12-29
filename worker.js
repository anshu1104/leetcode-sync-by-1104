import {validGrant,renew,choices} from './auth.mjs';
import {capture} from './archive.mjs';
import {github,normalizeRepo} from './github.mjs';
const {session,local}=chrome.storage;
const ready=Promise.all([session,local].map(area=>area.setAccessLevel({accessLevel:'TRUSTED_CONTEXTS'})));
const retry='retry-upload';
const validUser=u=>typeof u==='string'&&/^[a-zA-Z0-9_-]{1,80}$/.test(u);
const status=async(message,badge='',color='#2b856a',extra={})=>{
  await local.set({message,at:Date.now(),...extra});
  await chrome.action.setBadgeBackgroundColor({color});
  await chrome.action.setBadgeText({text:badge});
};
async function config(refresh=false){
  await ready;
  const a=await local.get(['token','target','paused','message','at','count','sha']);
  const b=await session.get(['token','queue']);
  // An upgraded personal build must explicitly reconnect before any upload.
  let saved=a.target?(b.token||a.token):null;
  if(refresh&&validGrant(saved)&&!a.paused){
    const fresh=await renew(saved);
    if(fresh!==saved)await (b.token?session:local).set({token:fresh});
    saved=fresh;
  }
  const token=typeof saved==='string'?saved:validGrant(saved)?saved.access:null;
  return {...a,remember:!!a.token&&!!a.target,token,queue:b.queue||[]};
}
async function schedule(){await chrome.alarms.create(retry,{delayInMinutes:2})}
async function drain(){
  const {target,queue,token,paused}=await config(true);
  if(!target||!token||paused||!queue.length)return;
  await schedule();
  while(queue.length){
    const item=queue[0];
    if(item.destination!==target.repo||item.branch!==target.branch||item.owner!==target.owner)
      throw Error('Pending upload belongs to another connection. Disconnect and clear it.');
    await status('Uploading #'+item.id+'…','…','#3562ac');
    try {
      const r=await github(token,target.repo).push(item,target.branch,target.private);
      queue.shift();
      await session.set({queue});
      await status('#'+item.id+' '+item.title+(r.duplicate?' · Already archived':' · Uploaded'),r.duplicate?'=':'✓','#267950',{count:r.count,sha:r.sha||''});
    }catch(e){
      if(![401,403,404,422].includes(e.status)&&(item.attempts||0)<3){
        item.attempts=(item.attempts||0)+1;
        await session.set({queue});
        await schedule();
      }else await chrome.alarms.clear(retry);
      throw e;
    }
  }
  await chrome.alarms.clear(retry);
}
async function enqueue(raw){
  const {target,paused,token,queue}=await config();
  if(!target||!token||paused)throw Error('Connect GitHub and enable auto-sync first.');
  if(!validUser(raw?.author)||raw.author.toLowerCase()!==target.owner)throw Error('Submission author does not match the connected LeetCode username.');
  const item=capture(raw);
  if(!queue.some(r=>r.id===item.id)){
    queue.push({...item,destination:target.repo,branch:target.branch,owner:target.owner});
    await session.set({queue});
  }
  await drain();
}
async function connect(msg,grant,login){
      if(!validUser(msg.owner))throw Error('Enter your exact LeetCode profile username.');
      const owner=msg.owner.toLowerCase(),repo=normalizeRepo(msg.repo);
      const connection=await github(grant?.access||msg.token,repo).connect();
      const {count,...target}=connection;
      target.owner=owner;
      if(grant){
        if(target.private!==msg.private)throw Error('Repository visibility changed. Refresh the list and confirm again.');
        target.login=login;
      }
      const old=await config();
      if(old.queue.length && (!old.target||old.target.repo!==target.repo||old.target.branch!==target.branch||old.target.owner!==owner||old.target.private!==target.private))
        throw Error('Disconnect to clear pending uploads before changing accounts or repositories.');
      await session.remove('token');await local.remove('token');
      await (msg.remember?local:session).set({token:grant||msg.token});
      await local.set({target});
      await status('Connected. Ready for your next Accepted result.','','#21816c',{count,paused:false,sha:''});
      return drain();
}
async function handle(msg,sender){
  await ready;
  if(sender.id!==chrome.runtime.id)return;
  if(msg.type==='accepted'){
    if(!msg.item||!sender.url||sender.frameId!==0)return;
    const u=new URL(sender.url);
    if(u.origin!=='https://leetcode.com'||u.pathname.replace(/\/$/,'')!=='/problems/'+msg.item.slug+'/submissions/'+msg.item.submission||!/^\d+$/.test(msg.item.submission))return;
    const c=await config();
    if(c.paused||!c.token)return;
    return enqueue(msg.item);
  }
  if(sender.url===chrome.runtime.getURL('import.html')){
    if(!['import-state','import-batch'].includes(msg.type))throw Error('Invalid import request.');
    const {target,token,paused}=await config(true);
    if(!target||!token||paused)throw Error('Connect GitHub and enable sync before importing.');
    if(!msg.target||['repo','branch','private','owner'].some(k=>msg.target[k]!==target[k]))
      throw Error('Connection changed. Restart the import.');
    const api=github(token,target.repo);
    if(msg.type==='import-state')return {rows:await api.archive(target.branch,target.private)};
    if(!Array.isArray(msg.items)||!msg.items.length||msg.items.length>10)throw Error('Invalid import batch.');
    const items=msg.items.map(raw=>{
      if(!validUser(raw?.author)||raw.author.toLowerCase()!==target.owner||!/^\d+$/.test(raw.submission))
        throw Error('Submission author or ID could not be verified.');
      return capture(raw);
    });
    const result=await api.pushMany(items,target.branch,target.private);
    await status('Past import: '+result.count+' archived','✓','#267950',{count:result.count,sha:result.sha||''});
    return result;
  }
  if(sender.url===chrome.runtime.getURL('connect.html')){
    if(msg.type!=='app-connect'||msg.consent!==true||!validGrant(msg.grant))throw Error('Invalid connection request.');
    const {login,repos}=await choices(msg.grant.access);
    if(login!==msg.login||!repos.some(r=>r.repo===msg.repo&&r.id===msg.repoID&&r.private===msg.private))
      throw Error('Account or repository changed. Refresh the list and confirm again.');
    return connect(msg,msg.grant,login);
  }
  if(sender.url!==chrome.runtime.getURL('popup.html'))return;
  switch(msg.type){
    case 'connect':{
      if(!/^github_pat_[a-zA-Z0-9_]{30,}$/.test(msg.token))throw Error('Use a fine-grained GitHub token.');
      return connect(msg);
    }
    case 'pause':
      await local.set({paused:!!msg.paused});
      await status(msg.paused?'Auto-sync paused.':'Auto-sync enabled.',msg.paused?'II':'','#9b6526');
      if(msg.paused)return chrome.alarms.clear(retry);
      return drain();
    case 'sync':{
      const [tab]=await chrome.tabs.query({active:true,currentWindow:true});
      const raw=await chrome.tabs.sendMessage(tab.id,{type:'inspect'}).catch(()=>null);
      if(!raw)throw Error('Open Description, then open your Accepted submission in the same tab.');
      return enqueue(raw);
    }
    case 'retry':return drain();
    case 'disconnect':
      await chrome.alarms.clear(retry); await session.clear(); await local.clear();
      return chrome.action.setBadgeText({text:''});
  }
}
let tail=Promise.resolve();
function serial(task){
  tail=tail.then(task).then(result=>({ok:true,result})).catch(async e=>{
    const message=e.message==='Failed to fetch'?'Network unavailable. Check your connection.':e.message;
    await status(message,'!','#bd4436');
    return {error:message};
  });
  return tail;
}
chrome.runtime.onMessage.addListener((msg,sender,reply)=>{
  if(msg.type==='state' && sender.id===chrome.runtime.id && [chrome.runtime.getURL('popup.html'),chrome.runtime.getURL('import.html'),chrome.runtime.getURL('connect.html')].includes(sender.url)){
    config().then(({token,queue,...safe})=>reply({...safe,connected:!!token,pending:queue.length})).catch(()=>reply({connected:false,message:'Reload the extension.'}));
  }else serial(()=>handle(msg,sender)).then(reply);
  return true;
});
chrome.alarms.onAlarm.addListener(a=>{if(a.name===retry)serial(drain)});
chrome.runtime.onStartup.addListener(()=>serial(async()=>{
  if(!(await config()).token)await status('Connect GitHub to start syncing.','','#21816c',{sha:''});
}));

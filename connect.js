import {begin,poll,choices,renew} from './auth.mjs';
const $=id=>document.getElementById(id);
const wait=ms=>new Promise(r=>setTimeout(r,ms));
let grant,list,run=0;
function show(name){
  for(const id of ['start','verify','choose','success'])$(id).hidden=id!==name;
  if(name!=='verify')$('code').textContent='';
}
function message(text='',error=false){
  $('status').hidden=!text;
  $('status').textContent=text;
  $('status').className=error?'error':'';
}
function reset(){
  ++run;grant=list=null;
  $('consent').checked=false;$('remember').checked=false;
  $('repo').replaceChildren();$('user').textContent='';
  $('sign').disabled=false;show('start');message();
}
chrome.runtime.sendMessage({type:'state'}).then(s=>{
  if(!s?.target)return;
  if(!$('owner').value)$('owner').value=s.target.owner;
  if(s.connected){
    $('previous').hidden=false;
    $('previous').textContent='Currently connected to '+s.target.repo+'. Your connection changes only after you confirm a repository.';
  }
});
function selected(){
  const entry=list?.repos.find(r=>r.repo===$('repo').value);
  $('consent').checked=false;
  $('visibility').textContent=entry?(entry.private?'Private repository.':'Public repository. Anyone can read your code and comments.'):'';
  $('save').disabled=!entry;
}
async function loadRepos(id){
  message('Checking installed repositories…');
  const next=await renew(grant);
  if(id!==run)return;
  grant=next;
  const data=await choices(grant.access);
  if(id!==run)return;
  list=data;
  $('user').textContent='Signed in as @'+data.login;
  $('repo').replaceChildren(new Option('Select a repository',''));
  for(const r of data.repos)$('repo').add(new Option(r.repo+(r.private?' (private)':' (public)'),r.repo));
  selected();show('choose');
  message(data.repos.length?'':'No writable repositories found. Install the app on your solutions repository, then refresh.');
}
$('sign').onclick=async()=>{
  const id=++run;
  $('sign').disabled=true;
  try{
    if(!await chrome.permissions.request({origins:['https://github.com/*']}))throw Error('GitHub access was declined. You can still use a manual token in the popup.');
    message('Getting a one-time code…');
    const flow=await begin();
    if(id!==run)return;
    $('code').textContent=flow.code;show('verify');message('Waiting for approval on GitHub…');
    while(id===run){
      await wait(Math.max(200,flow.next-Date.now()+150));
      if(id!==run)return;
      const result=await poll(flow);
      if(id!==run)return;
      if(result){grant=result;await loadRepos(id);return}
    }
  }catch(e){if(id===run){reset();message(e.message,true)}}
};
$('repo').onchange=selected;
$('restart').onclick=$('cancel').onclick=reset;
$('reload').onclick=async()=>{
  $('reload').disabled=true;$('save').disabled=true;
  try{await loadRepos(run)}catch(e){message(e.message,true)}
  finally{$('reload').disabled=false}
};
$('destination').onsubmit=async e=>{
  e.preventDefault();
  const entry=list?.repos.find(r=>r.repo===$('repo').value);
  if(!entry||!$('consent').checked)return;
  const fields={repo:entry.repo,repoID:entry.id,private:entry.private,login:list.login,consent:true,
    owner:$('owner').value.trim(),remember:$('remember').checked};
  const controls=[...document.querySelectorAll('#choose input,#choose select,#choose button')];
  controls.forEach(c=>c.disabled=true);
  message('Checking your archive…');
  try{
    grant=await renew(grant);
    const res=await chrome.runtime.sendMessage({type:'app-connect',grant,...fields});
    if(!res?.ok)throw Error(res?.error||'Could not connect. Try again.');
    grant=list=null;show('success');message();
    $('previous').hidden=true;
    $('title').textContent='GitHub connected';
    $('result').textContent='Sync enabled for '+fields.owner+' → '+entry.repo+'.';
  }catch(e){message(e.message,true)}
  finally{controls.forEach(c=>c.disabled=false)}
};

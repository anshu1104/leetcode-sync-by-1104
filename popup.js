const $=id=>document.getElementById(id);
const send=(type,fields={})=>chrome.runtime.sendMessage({type,...fields});
let busy=false,editing=false,state={},prefilled=false;
function message(text){$('status').hidden=!text;$('message').textContent=text||''}
async function refresh(){
  const s=await send('state');
  if(busy)return;
  state=s;
  $('setup').hidden=s.connected&&!editing;
  $('dashboard').hidden=!s.connected||editing;
  $('cancel').hidden=!s.connected;
  $('switch').hidden=!!s.target?.login;
  if(!prefilled&&s.target){
    $('owner').value=s.target.owner;$('repo').value=s.target.repo;
    prefilled=true;
  }
  if(s.target){
    const t=s.target;
    $('repoLink').textContent=t.repo+' ↗';$('repoLink').href='https://github.com/'+t.repo;
    $('account').textContent=t.owner+' · '+(t.private?'Private':'Public');
    $('branch').textContent='⑂ '+t.branch;
  }
  $('count').textContent=s.count??'–';$('pending').textContent=s.pending;
  $('mode').textContent=s.paused?'Off':'On';$('pause').textContent=s.paused?'Resume':'Pause';
  $('retry').hidden=!s.pending;$('sync').disabled=$('retry').disabled=$('import').disabled=!!s.paused;
  $('persistence').textContent=(s.target?.login?'GitHub App · @'+s.target.login:'Manual token')+' · '+(s.remember?'Saved on this device.':'Session only. Reconnect after restarting Chrome.');
  message(s.message);
  $('commit').hidden=!s.connected||!/^([a-f0-9]{40})$/.test(s.sha)||!s.message?.endsWith('· Uploaded');
  if(!$('commit').hidden)$('commit').href='https://github.com/'+s.target.repo+'/commit/'+s.sha;
}
async function action(type,fields){
  busy=true;
  const disable=v=>document.querySelectorAll('button').forEach(b=>b.disabled=v);
  disable(true);$('commit').hidden=true;message(type==='connect'?'Checking GitHub and the archive…':'Working…');
  try{
    const r=await send(type,fields);
    if(type==='connect'&&r?.ok){editing=false;prefilled=false;$('consent').checked=false}
    if(type==='disconnect'){editing=false;prefilled=false;$('owner').value=$('repo').value=''}
  }catch{message('Reload the extension and try again.')}
  finally{busy=false;disable(false);await refresh()}
}
$('repo').oninput=()=>{
  const owner=$('repo').value.trim().replace(/^https:\/\/github\.com\//i,'').split('/')[0];
  const url=new URL('https://github.com/settings/personal-access-tokens/new');
  url.searchParams.set('name','leetcode sync by 1104');url.searchParams.set('contents','write');
  if(/^[a-zA-Z0-9][a-zA-Z0-9-]{0,38}$/.test(owner))url.searchParams.set('target_name',owner);
  $('tokenlink').href=url.href;
};
$('remember').onchange=()=>{$('storage').textContent=$('remember').checked?'Saved in this Chrome profile without encryption. Use only on your own device.':'Session only. Reconnect when Chrome restarts.'};
$('form').onsubmit=e=>{
  e.preventDefault();
  if(!$('consent').checked)return;
  const token=$('token').value.trim();$('token').value='';
  action('connect',{token,owner:$('owner').value.trim(),repo:$('repo').value.trim(),remember:$('remember').checked});
};
$('pause').onclick=()=>action('pause',{paused:!state.paused});
$('reconnect').onclick=()=>{editing=true;refresh()};
$('disconnect').onclick=()=>{if(!state.pending||confirm('Disconnect and clear pending uploads from this session?'))action('disconnect')};
$('import').onclick=()=>chrome.tabs.create({url:chrome.runtime.getURL('import.html')});
for(const id of ['retry','sync'])$(id).onclick=()=>action(id);
chrome.storage.onChanged.addListener(()=>{if(!busy)refresh()});
refresh();

$('appLogin').onclick=$('switch').onclick=()=>chrome.tabs.create({url:chrome.runtime.getURL('connect.html')});
$('cancel').onclick=()=>{editing=false;$('token').value='';refresh()};

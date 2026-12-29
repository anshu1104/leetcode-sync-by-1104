const $=id=>document.getElementById(id);
const send=(type,fields={})=>chrome.runtime.sendMessage({type,...fields});
let busy=false, state={};
function message(text){
  $('status').hidden=!text;
  $('message').textContent=text||'';
}
async function refresh(){
  const s=await send('state');
  if(busy)return;
  state=s;
  $('setup').hidden=s.connected;
  $('dashboard').hidden=!s.connected;
  $('count').textContent=s.count??'–';
  $('pending').textContent=s.pending;
  $('mode').textContent=s.paused?'Off':'On';
  $('pause').textContent=s.paused?'Resume':'Pause';
  $('retry').hidden=!s.pending;
  $('sync').disabled=$('retry').disabled=!!s.paused;
  $('persistence').textContent=s.remember?'Token saved on this device.':'Session only. Reconnect after restarting Chrome.';
  message(s.message);
  $('commit').hidden=!s.connected||!/^([a-f0-9]{40})$/.test(s.sha)||!s.message?.endsWith('· Uploaded');
  if(!$('commit').hidden)$('commit').href='https://github.com/anshu1104/leetcode/commit/'+s.sha;
}
async function action(type,fields){
  busy=true;
  const disable=v=>document.querySelectorAll('button').forEach(b=>b.disabled=v);
  disable(true);
  $('commit').hidden=true;
  message(type==='connect'?'Checking GitHub and the archive…':'Working…');
  try{await send(type,fields)}
  catch{message('Reload the extension and try again.')}
  finally{busy=false;disable(false);await refresh()}
}
$('remember').onchange=()=>{
  $('storage').textContent=$('remember').checked?'Saved in this Chrome profile without encryption. Use only on your own device.':'Session only. Reconnect when Chrome restarts.';
};
$('form').onsubmit=e=>{
  e.preventDefault();
  const token=$('token').value.trim();
  $('token').value='';
  action('connect',{token,remember:$('remember').checked});
};
$('pause').onclick=()=>action('pause',{paused:!state.paused});
$('disconnect').onclick=()=>{
  if(!state.pending||confirm('Disconnect and clear pending uploads from this session?'))action('disconnect');
};
for(const id of ['retry','sync']) $(id).onclick=()=>action(id);
chrome.storage.onChanged.addListener(()=>{if(!busy)refresh()});
refresh();

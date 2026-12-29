// Public identifiers from the GitHub App registration. Device flow needs no private key.
export const clientID='Iv23livJYfJN7FeFcUuG';
const appID=6452888;
const common=()=>({credentials:'omit',redirect:'error',cache:'no-store',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(18000)});
async function oauth(path,fields){
  const res=await fetch('https://github.com/login/'+path,{
    ...common(),method:'POST',headers:{Accept:'application/json'},
    body:new URLSearchParams({client_id:clientID,...fields})
  });
  if(!res.ok)throw Error('GitHub sign-in failed ('+res.status+'). Try again later.');
  const data=await res.json().catch(()=>null);
  if(!data)throw Error('GitHub returned an unexpected sign-in response.');
  return data;
}
export async function begin(){
  const d=await oauth('device/code',{});
  if(!d.device_code||!/^([A-Z0-9]{4})-([A-Z0-9]{4})$/.test(d.user_code)||!Number.isFinite(d.expires_in))
    throw Error('Could not start GitHub sign-in. Try again later.');
  const interval=Math.max(5,Number(d.interval)||5)*1000;
  return {code:d.user_code,device:d.device_code,expires:Date.now()+d.expires_in*1000,interval,next:Date.now()+interval};
}
export function validGrant(g){
  return /^ghu_[A-Za-z0-9_]+$/.test(g?.access)&&/^ghr_[A-Za-z0-9_]+$/.test(g?.refresh)&&
    Number.isFinite(g.expires)&&Number.isFinite(g.refreshExpires)&&g.refreshExpires>g.expires;
}
function grant(d){
  const now=Date.now();
  const g={access:d.access_token,refresh:d.refresh_token,expires:now+d.expires_in*1000,refreshExpires:now+d.refresh_token_expires_in*1000};
  if(!validGrant(g)||g.expires<=now)throw Error('GitHub authorization expired or was revoked. Reconnect with GitHub.');
  return g;
}
export async function poll(flow){
  if(Date.now()>=flow.expires)throw Error('The code expired. Start sign-in again.');
  if(Date.now()<flow.next)return null;
  const data=await oauth('oauth/access_token',{device_code:flow.device,grant_type:'urn:ietf:params:oauth:grant-type:device_code'});
  if(data.error==='slow_down')flow.interval=Math.max(flow.interval+5000,Number(data.interval||0)*1000);
  flow.next=Date.now()+flow.interval;
  if(['authorization_pending','slow_down'].includes(data.error))return null;
  if(data.error==='access_denied')throw Error('GitHub authorization cancelled.');
  if(data.error==='expired_token')throw Error('The code expired. Start sign-in again.');
  return grant(data);
}
export async function renew(current){
  if(!validGrant(current)||current.refreshExpires<=Date.now())throw Error('GitHub sign-in expired. Reconnect with GitHub.');
  if(current.expires>Date.now()+120000)return current;
  return grant(await oauth('oauth/access_token',{grant_type:'refresh_token',refresh_token:current.refresh}));
}
async function api(access,path){
  const res=await fetch('https://api.github.com/'+path,{...common(),headers:{Accept:'application/vnd.github+json',Authorization:'Bearer '+access}});
  if(!res.ok)throw Error('Unable to read GitHub repositories ('+res.status+'). Check the installation and try again.');
  return res.json();
}
async function* pages(access,path,key){
  for(let n=1;;n++){
    const data=await api(access,path+'?per_page=100&page='+n);
    if(!Array.isArray(data[key]))throw Error('Invalid GitHub repository listing.');
    yield* data[key];
    if(data[key].length<100||n*100>=data.total_count)break;
  }
}
export async function choices(access){
  const user=await api(access,'user');
  const repos=[];
  for await(const i of pages(access,'user/installations','installations')){
    if(i.app_id!==appID||i.suspended_at||!Number.isSafeInteger(i.id)||i.permissions?.contents!=='write')continue;
    for await(const r of pages(access,'user/installations/'+i.id+'/repositories','repositories')){
      if(r.permissions?.push&&!r.archived&&!r.disabled&&typeof r.private==='boolean')
        repos.push({repo:r.full_name.toLowerCase(),private:r.private,id:r.id});
    }
  }
  return {login:user.login,repos:repos.sort((a,b)=>a.repo.localeCompare(b.repo))};
}

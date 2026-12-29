import assert from 'node:assert/strict';
import {begin,poll,renew,choices,clientID,validGrant} from '../auth.mjs';
let now=1_800_000_000_000;
Date.now=()=>now;
let pending=0,refreshCalls=0,denied=false;
const fixture=n=>({access_token:'ghu_fixture'+n,refresh_token:'ghr_fixture'+n,expires_in:28800,refresh_token_expires_in:15897600});
const repo={id:123,full_name:'Demo/Archive',private:true,permissions:{push:true},default_branch:'main'};
const json=obj=>new Response(JSON.stringify(obj),{status:200});
globalThis.fetch=async(url,opts)=>{
  assert.equal(opts.redirect,'error');assert.equal(opts.credentials,'omit');
  const u=new URL(url);
  if(u.hostname==='github.com'){
    assert.equal(opts.method,'POST');assert.equal(opts.body.get('client_id'),clientID);
    assert(!opts.body.has('client_secret'));assert(!u.search);
    if(u.pathname==='/login/device/code')return json({device_code:'mock-device',user_code:'DEMO-TEST',expires_in:900,interval:5});
    assert.equal(u.pathname,'/login/oauth/access_token');
    if(opts.body.get('grant_type')==='refresh_token'){
      assert.equal(opts.body.get('refresh_token'),'ghr_fixture0');
      refreshCalls++;return json(fixture(1));
    }
    assert.equal(opts.body.get('device_code'),'mock-device');
    if(denied)return json({error:'access_denied'});
    return json([{error:'authorization_pending'},{error:'slow_down',interval:10},fixture(0)][pending++]);
  }
  assert.equal(u.hostname,'api.github.com');
  assert.match(opts.headers.Authorization,/^Bearer ghu_fixture[01]$/);
  assert.equal(opts.method||'GET','GET');
  switch(u.pathname){
    case '/user':return json({login:'Demo'});
    case '/user/installations':return json({installations:[
      {id:1,app_id:6452888,permissions:{contents:'write'}},
      {id:2,app_id:999,permissions:{contents:'write'}},
      {id:3,app_id:6452888,suspended_at:'then',permissions:{contents:'write'}}]});
    case '/user/installations/1/repositories':return json({repositories:[repo,{...repo,archived:true},{...repo,permissions:{push:false}}]});
    case '/repos/demo/archive':return json(repo);
    case '/repos/demo/archive/commits/main':return json({sha:'test',commit:{tree:{sha:'base'}}});
    case '/repos/demo/archive/git/trees/base':return json({tree:[]});
    default:throw Error('Unexpected GitHub route '+u.pathname);
  }
};
const flow=await begin();
assert.equal(await poll(flow),null);assert.equal(pending,0);
now+=5000;assert.equal(await poll(flow),null);
now+=5000;assert.equal(await poll(flow),null);assert.equal(flow.interval,10000);
now+=6000;assert.equal(await poll(flow),null);assert.equal(pending,2);
now+=4000;const grant=await poll(flow);
assert(validGrant(grant));assert.equal(await renew(grant),grant);
assert.deepEqual(await choices(grant.access),{login:'Demo',repos:[{repo:'demo/archive',private:true,id:123}]});
denied=true;const cancel=await begin();now+=5000;await assert.rejects(poll(cancel),/cancelled/);
now=cancel.expires;await assert.rejects(poll(cancel),/expired/);
const area=()=>{
  const state={};
  return {setAccessLevel:async()=>{},get:async keys=>structuredClone(Object.fromEntries(keys.filter(k=>k in state).map(k=>[k,state[k]]))),
    set:async fields=>Object.assign(state,structuredClone(fields)),remove:async k=>delete state[k],
    clear:async()=>{for(const k of Object.keys(state))delete state[k]}};
};
let handle;
const event={addListener:()=>{}},noop=()=>{},base='chrome-extension://demo/';
globalThis.chrome={runtime:{id:'demo',getURL:p=>base+p,onMessage:{addListener:f=>handle=f},onStartup:event},
  action:{setBadgeText:noop,setBadgeBackgroundColor:noop},alarms:{clear:noop,create:noop,onAlarm:event},
  storage:{local:area(),session:area()}};
const {local,session}=chrome.storage;
const target={repo:'demo/archive',owner:'sample',branch:'main',private:true};
await local.set({token:'old-pat',target,count:330});
await import('../worker.js');
const send=(type,data={},page='popup.html')=>new Promise(resolve=>handle({type,...data},{id:'demo',url:base+page},resolve));
const before=await send('state');
assert.equal(before.connected,true);assert.equal(before.count,330);assert.equal(before.remember,true);
assert(!JSON.stringify(before).includes('old-pat'));
const fields={grant,login:'Demo',repoID:123,repo:target.repo,private:true,owner:'sample',consent:true,remember:true};
const connect=f=>send('app-connect',{...fields,...f},'connect.html');
assert((await connect({consent:false})).error);
assert((await connect({repoID:321})).error);
assert((await connect({private:false})).error);
await send('app-connect',fields,'popup.html');
assert.equal((await local.get(['token'])).token,'old-pat');
assert((await connect({})).ok);
const after=await send('state');assert.equal(after.target.login,'Demo');
assert(!JSON.stringify(after).includes('fixture'));
assert.equal(after.connected,true);
now=grant.expires-60000;
const read=()=>send('import-state',{target:after.target},'import.html');
const responses=await Promise.all([read(),read()]);
assert(responses.every(r=>r.ok));assert.equal(refreshCalls,1);
assert.equal((await local.get(['token'])).token.refresh,'ghr_fixture1');
assert((await send('disconnect')).ok);assert.equal((await send('state')).connected,false);
assert((await connect({remember:false,grant:await renew(grant)})).ok);
assert(!('token' in await local.get(['token'])));
await session.clear();assert.equal((await send('state')).connected,false);
now=grant.refreshExpires;await assert.rejects(renew(grant),/expired/);
console.log('PASS: device polling, slow-down, expiry, cancellation, repository filtering, v2 saved token migration, access isolation, consent, visibility guard, rotation, disconnect and session reset.');

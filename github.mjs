import {planMany,prepare,readIndex} from './archive.mjs';

export function normalizeRepo(input) {
  const repo=String(input||'').trim().replace(/^https:\/\/github\.com\//i,'').replace(/\/$/,'').replace(/\.git$/,'');
  if (!/^[a-zA-Z0-9][a-zA-Z0-9-]{0,38}\/[a-zA-Z0-9_.-]{1,100}$/.test(repo) || /\/(\.|\.\.)$/.test(repo))
    throw Error('Enter a GitHub repository as owner/name.');
  return repo.toLowerCase();
}
export function github(token,target,request=fetch) {
  const repo=normalizeRepo(target);
  async function api(path,method='GET',body) {
    const res=await request('https://api.github.com/repos/'+repo+path,{
      method,headers:{Authorization:'Bearer '+token,Accept:'application/vnd.github+json','Content-Type':'application/json'},
      credentials:'omit',cache:'no-store',redirect:'error',signal:AbortSignal.timeout(18000),
      body:body===undefined?undefined:JSON.stringify(body)
    });
    if(!res.ok) {
      const message=({401:'Token invalid or expired.',403:'Check Contents read and write, branch rules or GitHub rate limits.',404:'Check token access and repository settings.',409:'Repository is empty or the branch changed.',422:'GitHub rejected the change. Check the branch rules.'})[res.status]||'GitHub unavailable.';
      throw Object.assign(Error(message+' ('+res.status+')'),{status:res.status});
    }
    return res.json();
  }
  async function info() {
    const data=await api('');
    if(data.full_name.toLowerCase()!==repo || !data.permissions?.push || data.archived || data.disabled)
      throw Error('Select a writable, active repository that you control.');
    return {repo,branch:data.default_branch,private:data.private};
  }
  const branchPath=b=>encodeURIComponent(b);
  async function snapshot(branch) {
    let head;
    try {head=await api('/commits/'+branchPath(branch))}
    catch(e){if(e.status===409) return {empty:true};throw e}
    const base=head.commit.tree.sha;
    const tree=await api('/git/trees/'+base+'?recursive=1');
    if(tree.truncated) throw Error('Incomplete archive listing. No changes made.');
    const paths=tree.tree.map(f=>f.path);
    const readme=tree.tree.find(f=>f.path==='README.md');
    let text='';
    if(readme) {
      if(readme.type!=='blob'||readme.mode==='120000')throw Error('README.md must be a regular text file.');
      const file=await api('/contents/README.md?ref='+head.sha);
      if(file.encoding!=='base64')throw Error('README is too large or cannot be read.');
      text=new TextDecoder('utf-8',{fatal:true}).decode(Uint8Array.from(atob(file.content),c=>c.charCodeAt(0)));
    }
    return {text:prepare(text,paths),paths,head:head.sha,base};
  }
  async function connect() {
    const target=await info();
    const s=await snapshot(target.branch);
    if(s.empty) throw Error('Initialize your new repository with a README on GitHub, then connect again. No changes made.');
    return {...target,count:readIndex(s.text).rows.length};
  }
  async function checked(branch,privateRepo) {
    const target=await info();
    if(target.branch!==branch||target.private!==privateRepo)throw Error('Default branch or repository visibility changed. Disconnect and reconnect to confirm.');
    return target;
  }
  async function archive(branch,privateRepo) {
    await checked(branch,privateRepo);
    const s=await snapshot(branch);
    if(s.empty)throw Error('Initialize the repository with a README.');
    return readIndex(s.text).rows.map(({id,slug})=>({id,slug}));
  }
  async function pushMany(items,branch,privateRepo) {
    await checked(branch,privateRepo);
    if(!items.length || items.length>10)throw Error('Invalid import batch.');
    for(let i=0;i<3;i++) {
      const s=await snapshot(branch);
      if(s.empty)throw Error('Repository has no commits. Initialize it with a README and retry.');
      const change=planMany(s.text,s.paths,items);
      if(!change.added.length) return {added:[],skipped:change.skipped,count:change.count};
      const tree=await api('/git/trees','POST',{base_tree:s.base,tree:change.files});
      const commit=await api('/git/commits','POST',{message:items.length===1?'Solve #'+items[0].id+' '+items[0].title+' ('+items[0].difficulty+')':'Import '+change.added.length+' accepted LeetCode solutions',tree:tree.sha,parents:[s.head]});
      try {
        const ref=await api('/git/refs/heads/'+branchPath(branch),'PATCH',{sha:commit.sha,force:false});
        if(ref.object.sha!==commit.sha) throw Error('Could not verify the new commit.');
        return {sha:commit.sha,count:change.count,added:change.added,skipped:change.skipped};
      } catch(e) {
        if(![409,422].includes(e.status) || i===2 || (await api('/commits/'+branchPath(branch))).sha===s.head) throw e;
      }
    }
  }
  async function push(item,branch,privateRepo){
    const result=await pushMany([item],branch,privateRepo);
    return {...result,duplicate:!result.added.length};
  }
  return {connect,push,archive,pushMany};
}

import {plan,readIndex} from './archive.mjs';
const repo='anshu1104/leetcode';
export function github(token,request=fetch) {
  async function api(path,method='GET',body) {
    const res=await request('https://api.github.com/repos/'+repo+path,{
      method,headers:{Authorization:'Bearer '+token,Accept:'application/vnd.github+json','Content-Type':'application/json'},
      credentials:'omit',cache:'no-store',redirect:'error',signal:AbortSignal.timeout(18000),
      body:body?JSON.stringify(body):undefined
    });
    if(!res.ok) {
      const message=({401:'Token invalid or expired.',403:'Check Contents read and write, branch rules or GitHub rate limits.',404:'Check token access to anshu1104/leetcode and main.',409:'Branch changed during sync.',422:'GitHub rejected the change. Check main branch rules.'})[res.status]||'GitHub unavailable.';
      throw Object.assign(Error(message+' ('+res.status+')'),{status:res.status});
    }
    return res.json();
  }
  async function snapshot() {
    const head=await api('/commits/main');
    const base=head.commit.tree.sha;
    const [tree,file]=await Promise.all([api('/git/trees/'+base+'?recursive=1'),api('/contents/README.md?ref='+head.sha)]);
    if(tree.truncated || file.encoding!=='base64') throw Error('Incomplete archive listing. No changes made.');
    const text=new TextDecoder('utf-8',{fatal:true}).decode(Uint8Array.from(atob(file.content),c=>c.charCodeAt(0)));
    return {text,paths:tree.tree.map(f=>f.path),head:head.sha,base};
  }
  async function connect() {
    const info=await api('');
    if(info.full_name.toLowerCase()!==repo || !info.permissions?.push) throw Error('The connected GitHub account needs push access to this repository.');
    return readIndex((await snapshot()).text).rows.length;
  }
  async function push(item) {
    for(let i=0;i<3;i++) {
      const s=await snapshot();
      const change=plan(s.text,s.paths,item);
      if(change.duplicate) return {duplicate:true,count:change.count};
      const tree=await api('/git/trees','POST',{base_tree:s.base,tree:change.files});
      const commit=await api('/git/commits','POST',{message:'Solve #'+item.id+' '+item.title+' ('+item.difficulty+')',tree:tree.sha,parents:[s.head]});
      try {
        const ref=await api('/git/refs/heads/main','PATCH',{sha:commit.sha,force:false});
        if(ref.object.sha!==commit.sha) throw Error('Could not verify the new commit.');
        return {sha:commit.sha,count:change.count};
      } catch(e) {
        if(![409,422].includes(e.status) || i===2 || (await api('/commits/main')).sha===s.head) throw e;
      }
    }
  }
  return {connect,push};
}

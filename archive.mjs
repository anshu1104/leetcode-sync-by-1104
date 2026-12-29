const levels = ['Easy','Medium','Hard'];
const start = '<!-- index:start -->', end = '<!-- index:end -->';
const priority = 'Database|Shell|JavaScript|Backtracking|Linked List|Binary Search Tree|Binary Tree|Tree|Graph Theory|Union-Find|Trie|Design|Sliding Window|Monotonic Stack|Binary Search|Bit Manipulation|Matrix|Dynamic Programming|Prefix Sum|Two Pointers|Stack|Heap (Priority Queue)|Greedy|Recursion|Hash Table|Sorting|Counting|Geometry|Number Theory|String|Math|Array'.split('|');
const extensions = 'java py cpp c cs js ts go rs kt swift rb sql scala php dart sh mjs'.split(' ');
const languages = new Map(Object.entries({
  javascript:'js',typescript:'ts',python:'py',python3:'py',kotlin:'kt',csharp:'cs',
  rust:'rs',golang:'go',ruby:'rb',mysql:'sql',postgresql:'sql',mssql:'sql',
  oraclesql:'sql',bash:'sh',shell:'sh', 'c++':'cpp','c#':'cs',pandas:'py'
}));
export function capture({id,title,slug,difficulty,tags,lang,code}) {
  lang=String(lang).toLowerCase();
  const extension = languages.get(lang) || lang;
  tags=Array.isArray(tags)?tags.filter(t=>typeof t==='string'&&t.trim()):[];
  const chosen = priority.find(t=>tags.includes(t)) || tags[0] ||
    ({sql:'Database',sh:'Shell',js:'JavaScript'})[extension] || 'Uncategorized';
  const topic = chosen.replace('Heap (Priority Queue)','Heap').replace(/[^a-zA-Z0-9]+/g,'-');
  const row = {id,title,topic,slug,difficulty,extension};
  check(row);
  if (typeof code!=='string' || !code.trim() || code.length>250000 || code.includes('\0'))
    throw Error('Missing or oversized source. Check the full submission.');
  if (/github_pat_[\w]{15,}|gh[pousr]_[\w]{20,}|-----BEGIN [A-Z ]*PRIVATE KEY-----|sk-proj-[\w-]{15,}/.test(code))
    throw Error('Possible secret in the submission. Upload blocked.');
  return {...row,code};
}
function check(r) {
  if (!Number.isSafeInteger(r.id) || r.id<1 || !levels.includes(r.difficulty) ||
      !extensions.includes(r.extension) || !/^[A-Za-z][A-Za-z0-9-]{0,90}$/.test(r.topic) ||
      !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(r.slug) || r.slug.length>225 ||
      !/^[^\r\n|<>\[\]]{1,300}$/.test(r.title)) throw Error('Unsupported language or incomplete problem details. Check Description and retry.');
}
const folder=r=>'solutions/'+r.topic+'/'+String(r.id).padStart(4,'0')+'-'+r.slug;
const path=r=>folder(r)+'/Solution.'+r.extension;
export function index(rows) {
  const lines = [['**'+rows.length+' problems archived**',...levels.map(l=>rows.filter(r=>r.difficulty===l).length+' '+l)].join(' · ')];
  for (const topic of [...new Set(rows.map(r=>r.topic))].sort()) {
    const group = rows.filter(r=>r.topic===topic).sort((a,b)=>a.id-b.id);
    lines.push('', '### '+topic.replaceAll('-',' ')+' ('+group.length+')', '',
      '| # | Question | Difficulty | Solution |','|---:|:---|:---|:---|');
    for (const r of group) lines.push('| '+r.id+' | ['+r.title+'](https://leetcode.com/problems/'+r.slug+'/) | '+r.difficulty+' | [Code]('+path(r)+') |');
  }
  return lines.join('\n');
}
export function readIndex(readme) {
  const [before,body,extra]=readme.split(start);
  const [table,after,more]=body?.split(end) || [];
  const bad=()=>{throw Error('README index differs from archive.py. No changes made.');};
  if (extra!==undefined || more!==undefined || after===undefined || before.includes(end) || after.includes(start)) bad();
  const rows=[];
  for (const line of table.split('\n')) {
    const m=line.match(/^\| (\d+) \| \[(.+)\]\(https:\/\/leetcode\.com\/problems\/([^/]+)\/\) \| (Easy|Medium|Hard) \| \[Code\]\(solutions\/([^/]+)\/[^/]+\/Solution\.(\w+)\) \|$/);
    if (!m) continue;
    const [,number,title,slug,difficulty,topic,extension]=m;
    const row={id:Number(number),title,topic,slug,difficulty,extension};
    check(row);
    rows.push(row);
  }
  if (new Set(rows.map(r=>r.id)).size!==rows.length || table!=='\n'+index(rows)+'\n') bad();
  return {before,after,rows};
}
// Use an existing index verbatim, or append an empty index without altering existing prose.
export function prepare(readme,files) {
  if (readme.includes(start)||readme.includes(end)) {
    const parsed=readIndex(readme);
    const expected=parsed.rows.flatMap(r=>[path(r),folder(r)+'/problem.json']);
    const actual=files.filter(p=>/^solutions\/[^/]+\/[^/]+\/(?:Solution\.\w+|problem\.json)$/.test(p));
    const known=new Set(expected), existing=new Set(actual);
    if(expected.some(p=>!existing.has(p))||actual.some(p=>!known.has(p))) throw Error('Archive files and README index disagree. Repair the index first.');
    return readme;
  }
  if(files.some(p=>p==='solutions'||p.startsWith('solutions/'))) throw Error('This repository already contains a solutions folder without a compatible index. Choose a dedicated repository.');
  return (readme ? readme.replace(/\s*$/,'')+'\n\n' : '# My LeetCode solutions\n\n')+
    '## Browse by topic\n\n'+start+'\n'+index([])+'\n'+end+'\n';
}
export function plan(readme,files,item) {
  const {code,id,title,topic,slug,difficulty,extension}=item;
  const row={id,title,topic,slug,difficulty,extension};
  check(row);
  const {before,after,rows}=readIndex(readme);
  if (rows.some(r=>r.id===row.id || r.slug===row.slug)) return {count:rows.length,duplicate:true,files:[]};
  const conflict=files.some(p=>{
    const m=p.match(/^solutions\/[^/]+\/(\d+)-([^/]+)(?:\/|$)/);
    return m && (+m[1]===row.id || m[2]===row.slug);
  });
  if (conflict) throw Error('Folder already exists outside the index. No files overwritten.');
  rows.push(row);
  return {count:rows.length,duplicate:false,files:[
    [path(row),code],[folder(row)+'/problem.json',JSON.stringify(row,null,2)+'\n'],
    ['README.md',before+start+'\n'+index(rows)+'\n'+end+after]
  ].map(([path,content])=>({path,content,type:'blob',mode:'100644'}))};
}

// Apply a bounded batch to an in-memory index, emitting one updated README.
export function planMany(readme,files,items) {
  let text=readme, paths=[...files], changes=[], added=[], skipped=[];
  for (const item of items) {
    const change=plan(text,paths,item);
    if(change.duplicate){skipped.push(item.id);continue}
    const entries=change.files.filter(f=>f.path!=='README.md');
    changes.push(...entries);paths.push(...entries.map(f=>f.path));
    text=change.files.find(f=>f.path==='README.md').content;added.push(item.id);
  }
  if(added.length) changes.push({path:'README.md',content:text,type:'blob',mode:'100644'});
  return {files:changes,added,skipped,count:readIndex(text).rows.length};
}

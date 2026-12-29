// No network calls here: pure helpers for the import controller.
export const signature=entries=>entries.map(e=>e.slug||e.id).join('|');
export function dedupe(entries){
  const unique=new Map();
  for(const e of entries){
    if(!Number.isSafeInteger(e.id)||e.id<1||!/^([a-z0-9]+-)*[a-z0-9]+$/.test(e.slug))throw Error('Invalid Practice History entry.');
    if(!unique.has(e.slug))unique.set(e.slug,e);
  }
  return [...unique.values()];
}
export const existing=(rows,e)=>rows.some(r=>r.id===e.id||r.slug===e.slug);
export const sourceMatches=(raw,e,owner,id)=>raw?.slug===e.slug&&raw.submission===id&&typeof raw.author==='string'&&raw.author.toLowerCase()===owner;

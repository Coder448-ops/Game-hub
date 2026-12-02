import { readdir, readFile, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
async function walk(dir) {
  let files = [];
  for (const e of await readdir(dir, { withFileTypes: true })) {
    const path = `${dir}/${e.name}`;
    if (e.isDirectory()) files.push(...(await walk(path)));
    else files.push(path);
  }
  return files;
}
const files = (await walk('dist')).filter((f) => !f.endsWith('service-worker.js'));
const hash = createHash('sha256');
for (const f of files) hash.update(await readFile(f));
const version = hash.digest('hex').slice(0, 12);
const urls = files.map((f) => './' + f.slice(5));
await writeFile(
  'dist/service-worker.js',
  `const CACHE='nexus-${version}';const FILES=${JSON.stringify(['./', ...urls])};
self.addEventListener('install',event=>event.waitUntil(caches.open(CACHE).then(cache=>cache.addAll(FILES)).then(()=>self.skipWaiting())));
// Open tabs can still reference the previous build's lazy game chunks. Keep those
// immutable assets across activation instead of deleting them under running clients.
self.addEventListener('activate',event=>event.waitUntil(self.clients.claim()));
self.addEventListener('fetch',event=>{
  const request=event.request;
  if(request.method!=='GET'||new URL(request.url).origin!==self.location.origin)return;
  event.respondWith((async()=>{
    const current=await caches.open(CACHE);
    if(request.mode==='navigate'){
      try{const response=await fetch(request);if(response.ok)return response;}catch{}
      return await current.match('./index.html')||Response.error();
    }
    // Current build wins for mutable URLs; old caches are only a fallback for
    // content-addressed assets still requested by an older open tab.
    const cached=await current.match(request,{ignoreVary:true});
    if(cached)return cached;
    if(new URL(request.url).pathname.includes('/assets/')){
      for(const key of await caches.keys()){
        if(key.startsWith('nexus-')&&key!==CACHE){
          const old=await (await caches.open(key)).match(request,{ignoreVary:true});
          if(old)return old;
        }
      }
    }
    return fetch(request);
  })());
});`,
);
console.log(`Offline precache: ${urls.length} files (${version})`);

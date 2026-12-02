import { readdir, readFile, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
async function walk(dir) {
  const files = [];
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const path = `${dir}/${entry.name}`;
    files.push(...(entry.isDirectory() ? await walk(path) : [path]));
  }
  return files;
}
const files = (await walk('dist')).filter((file) => !file.endsWith('/service-worker.js'));
const hash = createHash('sha256');
for (const file of files) hash.update(await readFile(file));
const name = `anime-ball-physics-${hash.digest('hex').slice(0, 12)}`;
await writeFile(
  'dist/service-worker.js',
  `const CACHE=${JSON.stringify(name)};const FILES=${JSON.stringify(['./', ...files.map((file) => './' + file.slice(5))])};
self.addEventListener('install',event=>event.waitUntil(caches.open(CACHE).then(cache=>cache.addAll(FILES)).then(()=>self.skipWaiting())));
self.addEventListener('activate',event=>event.waitUntil(self.clients.claim()));
self.addEventListener('fetch',event=>{
 const request=event.request;if(request.method!=='GET'||new URL(request.url).origin!==self.location.origin)return;
 event.respondWith((async()=>{
   const cache=await caches.open(CACHE);
   if(request.mode==='navigate'){
     try{const response=await fetch(request);if(response.ok)return response;}catch{}
     return await cache.match('./index.html')||Response.error();
   }
   return await cache.match(request,{ignoreVary:true})||fetch(request);
 })());
});`,
);
console.log(`Offline cache: ${files.length} files · ${name}`);

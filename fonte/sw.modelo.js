// Abre pela cópia guardada, sem esperar a rede. Versão nova chega por este arquivo, que muda a cada publicação.
const C='percepcao-v{{VERSAO}}';
// Arquivos que nunca mudam de conteúdo no mesmo endereço: passam de uma versão para a outra sem baixar de novo.
// A versão do Firebase é a mesma de fonte/js/90-app.js.
const FIXOS=['letras/finalemaestrotext-regular.woff2','letras/finalemaestrotext-bold.woff2','letras/baskerville-normal.woff2','letras/baskerville-normal-ext.woff2','letras/source-sans.woff2','letras/source-sans-ext.woff2','lib/vexflow-4.2.5.js','letras/ebgaramond.woff2','letras/ebgaramond-italico.woff2','letras/ebgaramond-negrito.woff2',
  ...['app','auth','firestore'].map(n=>'https://www.gstatic.com/firebasejs/13.5.1/firebase-'+n+'.js')];
self.addEventListener('install',e=>e.waitUntil(caches.open(C).then(async c=>{
  await c.addAll(['./','icone.png'].map(u=>new Request(u,{cache:'reload'})));
  await Promise.all(FIXOS.map(async u=>{
    try{const r=await caches.match(u,{ignoreVary:true})||await fetch(u);if(r.ok)await c.put(u,r)}catch{}
  }));
  // O desenhista de partitura é grande: só passa para a versão nova quem já o tinha baixado.
  const grande=await caches.match('lib/verovio-6.5.0.js',{ignoreVary:true});if(grande)await c.put('lib/verovio-6.5.0.js',grande);
  await self.skipWaiting();
})));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k.startsWith('percepcao-')&&k!==C).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{
  const q=e.request,u=new URL(q.url);if(q.method!=='GET')return;
  const raiz=new URL('./',location).pathname;
  if(q.mode==='navigate'){
    // Bancada de teste: rede primeiro; sem rede, a última cópia.
    if(u.pathname===raiz+'bancada/')return e.respondWith(fetch(u.href,{cache:'no-cache'})
      .then(async r=>{if(r.ok)await(await caches.open(C)).put('bancada/',r.clone());return r})
      .catch(()=>caches.match('bancada/',{cacheName:C})));
    if(u.pathname!==raiz&&u.pathname!==raiz+'index.html')return;
    const rede=fetch(u.href,{cache:'no-cache'}).then(async r=>{if(r.ok&&r.type==='basic')await(await caches.open(C)).put('./',r.clone());return r});
    e.waitUntil(rede.catch(()=>{}));
    e.respondWith(caches.match('./',{cacheName:C}).then(h=>h||rede));
  }else if(u.origin===location.origin||u.href.startsWith('https://www.gstatic.com/firebasejs/')){
    e.respondWith(caches.match(q,{ignoreVary:true}).then(h=>h||fetch(q).then(async r=>{if(r.ok||r.type==='opaque')await(await caches.open(C)).put(q,r.clone());return r})));
  }});

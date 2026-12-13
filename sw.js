'use strict';
// 由本机夹具为每次试验设置固定版本。故障候选仅用于测试源。
const release = 'B';
const name = 'math-m0-' + release;
const url = path => new URL(path,self.registration.scope).href;
const paths = ['index.html','style.css','cube.js','app.js','app.webmanifest',
               'icon-180.png','icon-192.png','icon-512.png'];
const assets = new Set(paths.map(url));

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    if (await caches.has(name)) throw Error('M0: tested rejection for an existing B cache');
    const cache = await caches.open(name);
    const requests = paths.map(path=>new Request(url(path),{cache:'reload'}));
    if (release === 'bad') requests.push(new Request(url('intentionally-missing.bin')));
    await cache.addAll(requests);
    const page = await cache.match(url('index.html'));
    if (release === 'bad' || !page || !(await page.text()).includes('data-release="'+release+'"')) {
      throw Error('版本不一致');
    }
  })());
});
// 等待浏览器自然激活。不接管仍在运行的旧页面，不删上一版缓存。
self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET') return;
  const target = event.request.url === self.registration.scope ? url('index.html') : event.request.url;
  if (!assets.has(target)) return;
  event.respondWith((async () => {
    const hit = await (await caches.open(name)).match(target);
    return hit || Response.error();
  })());
});
self.addEventListener('message', event => {
  if (event.data !== 'verify' || !event.ports[0]) return;
  event.waitUntil((async () => {
    const cache = await caches.open(name);
    const ready = (await Promise.all(paths.map(path => cache.match(url(path))))).every(Boolean);
    event.ports[0].postMessage({release,ready});
  })());
});

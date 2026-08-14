// service-worker.js
// Intentionally does not cache anything. Its only job is to make the site
// installable as a home-screen app. Every request always goes to the network,
// so changes made in the admin dashboard show up immediately for anyone who
// has installed the app - there is no separate copy of the data to go stale.

self.addEventListener('install', (event) => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener('fetch', (event) => {
  event.respondWith(fetch(event.request));
});

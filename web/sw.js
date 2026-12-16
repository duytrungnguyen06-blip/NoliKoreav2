// Service Worker for Korean Learning App PWA
const CACHE_NAME = 'kla-v8-0-0';
const AUDIO_CACHE_NAME = 'kla-v3-audio-cache-v1';

const ASSETS = [
    './',
    './index.html',
    './styles.css', './styles/v6.css', './theme.js', './icons.js', './seoul.js',
    './audio/tts-1a-map.js',
    './voice.js',
    './shadowing.js',
    './assets/noli-shiba.webp',
    './keyboard.js',
    './recall.js',
    './production.js',
    './anatomy.js',
    './ai.js',
    './audio-map.js',
    './curriculum-data.js',
    './app.js',
    './v6-bundle.js',
    './modules/actions.js',
    './modules/ai-request.js',
    './modules/book-context-chat.js',
    './modules/audio.js',
    './modules/catalog.js',
    './modules/hangul-lab.js',
    './modules/data-store.js',
    './modules/item-review.js',
    './modules/mistakes.js',
    './modules/navigation.js',
    './modules/progress.js',
    './modules/reviews.js',
    './modules/roleplay.js',
    './modules/scheduler.js',
    './modules/search.js',
    './modules/settings.js',
    './modules/study-session.js',
    './modules/study.js',
    './modules/update.js',
    './modules/noli-ui.js',
    './modules/learning-content.js',
    './modules/content-feedback.js',
    './modules/tab-sync.js',
    './modules/bgm.js',
    './modules/p2p-sync.js',
    './modules/gamification.js',
    './modules/infinite-stream.js',
    './workbook-data.js',
    './workbook.js',
    './styles/v7.css',

    './manifest.json',
    './icon-192.png',
    './icon-512.png',
    './icon-maskable-noli.png',
    './apple-touch-icon-noli.png',
    './favicon-noli.png'
];

self.addEventListener('install', event => {
    event.waitUntil(
        caches.open(CACHE_NAME).then(cache => {
            return cache.addAll(ASSETS);
        })
    );
});

self.addEventListener('message', event => { if(event.data?.type==='ACTIVATE_UPDATE') self.skipWaiting(); });

self.addEventListener('activate', event => {
    event.waitUntil(
        caches.keys().then(keys => {
            return Promise.all(
                keys.map(k => {
                    if (k.startsWith('kla-') && k !== CACHE_NAME && k !== AUDIO_CACHE_NAME) return caches.delete(k);
                })
            );
        })
    );
    self.clients.claim();
});

self.addEventListener('fetch', event => {
    // Only cache GET requests that are not Gemini API calls
    if (event.request.method !== 'GET' || event.request.url.includes('googleapis.com')) {
        return;
    }

    // Dynamic on-demand cache-first strategy for audio tracks (supports SNU 1A, 1B, 2A+ future books)
    if (event.request.url.includes('/audio/') && event.request.url.endsWith('.mp3')) {
        event.respondWith(
            caches.open(AUDIO_CACHE_NAME).then(cache => {
                return cache.match(event.request).then(cachedResponse => {
                    if (cachedResponse) return cachedResponse;
                    return fetch(event.request).then(networkResponse => {
                        if (networkResponse && networkResponse.status === 200) {
                            cache.put(event.request, networkResponse.clone());
                        }
                        return networkResponse;
                    });
                });
            })
        );
        return;
    }

    // Static assets: network-first so local/updated CSS & JS apply immediately, with cache fallback offline
    event.respondWith(
        fetch(event.request).then(networkResponse => {
            if (networkResponse && networkResponse.status === 200) {
                const clone = networkResponse.clone();
                caches.open(CACHE_NAME).then(cache => cache.put(event.request, clone));
            }
            return networkResponse;
        }).catch(() => caches.match(event.request, { ignoreSearch: true }))
    );
});

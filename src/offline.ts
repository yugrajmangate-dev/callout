// After the first load the booth needs no network: a service worker keeps every file in the browser cache.

export function registerOffline(): void {
  if (!__PROD__ || !('serviceWorker' in navigator)) return;
  addEventListener('load', () => {
    navigator.serviceWorker.register('sw.js').catch(() => {
      // Offline play is a bonus; the game works without it.
    });
  });
}

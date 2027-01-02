/** Keeps the game on the device, so that it starts without a connection (ADR-0009). */
export function installOffline(): void {
  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return;
  // After loading, so that the download doesn't slow down the start.
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch((error: unknown) => {
      console.warn('No offline play:', error);
    });
  });
}

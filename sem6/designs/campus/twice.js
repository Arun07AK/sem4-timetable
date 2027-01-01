// What does not come the first time is asked for once more, quietly: after a moment, or when the signal is back.
// Nobody is told. Its place stays empty meanwhile, and nothing else waits for it.
export const later = () => new Promise(ok => { if (navigator.onLine) setTimeout(ok, 1500); else addEventListener('online', () => setTimeout(ok, 300), { once: true }); });
export const twice = fn => fn(false).catch(() => later().then(() => fn(true)));
// An image that is ready to be seen. It fails only after the second try.
export const come = img => twice(again => { if (again) img.src = img.src; return img.decode(); });

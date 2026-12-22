const games = new Set(['https://pokecatch-online.app', 'https://pokecatch-online.pages.dev']);

// The fragment holds routing data only. Never put a save or Box in a URL.
export function receiveBox(win, preview, expired) {
  const params = new URLSearchParams(win.location.hash.slice(1));
  const id = params.get('transfer');
  const origin = params.get('game');
  const source = win.opener;
  if (!source || !games.has(origin) || !/^[a-f0-9-]{36}$/.test(id ?? '')) return;
  win.history.replaceState(win.history.state, '', win.location.pathname + win.location.search);
  function stop() {
    win.removeEventListener('message', receive);
    win.clearTimeout(timer);
  }
  function receive(event) {
    if (event.origin !== origin || event.source !== source ||
        event.data?.type !== 'pc-box-preview' || event.data.id !== id ||
        event.data.box?.format !== 'pc-box-1') return;
    stop();
    preview(JSON.stringify(event.data.box));
  }
  const timer = win.setTimeout(() => { stop(); expired(); }, 30000);
  win.addEventListener('message', receive);
  source.postMessage({ type: 'pc-box-ready', id }, origin);
  return stop;
}

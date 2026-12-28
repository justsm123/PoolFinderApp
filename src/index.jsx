import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import App from './App';
import { setDirectory } from './data/pools';

const root = ReactDOM.createRoot(document.getElementById('root'));
let version;
let latest = 0;

async function refresh() {
  const id = ++latest;
  try {
    const response = await fetch('/api/pools', {
      headers: version ? { 'If-None-Match': version } : {},
    });
    if (!response.ok || response.status === 304) return;
    const listings = await response.json();
    if (id !== latest) return;
    setDirectory(listings);
    version = response.headers.get('ETag');
    window.dispatchEvent(new Event('directory-updated'));
  } catch {
    // Keep the last successful directory while offline.
  }
}

async function start() {
  root.render(<p role="status">Loading pools…</p>);
  try {
    const response = await fetch('/api/pools');
    if (!response.ok) throw new Error();
    setDirectory(await response.json());
    version = response.headers.get('ETag');
  } catch {
    root.render(
      <main role="alert">
        Couldn’t load the pool directory.{' '}
        <button onClick={start}>Try again</button>
      </main>,
    );
    return;
  }
  if ('BroadcastChannel' in window) {
    const changes = new BroadcastChannel('pool-directory');
    changes.onmessage = refresh;
  }
  window.addEventListener('focus', refresh);
  window.setInterval(() => {
    if (!document.hidden) refresh();
  }, 30000);
  root.render(
    <React.StrictMode>
      <BrowserRouter>
        <App />
      </BrowserRouter>
    </React.StrictMode>,
  );
}
start();

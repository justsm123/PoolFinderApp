import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import App from './App';
import { setDirectory } from './data/pools';

const root = ReactDOM.createRoot(document.getElementById('root'));
async function start() {
  root.render(<p role="status">Loading pools…</p>);
  try {
    const response = await fetch('/api/pools');
    if (!response.ok) throw new Error();
    setDirectory(await response.json());
  } catch {
    root.render(
      <main role="alert">
        Couldn’t load the pool directory.{' '}
        <button onClick={start}>Try again</button>
      </main>,
    );
    return;
  }
  root.render(
    <React.StrictMode>
      <BrowserRouter>
        <App />
      </BrowserRouter>
    </React.StrictMode>,
  );
}
start();

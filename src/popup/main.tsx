import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource-variable/geist';
import './styles.css';
import { App } from './App';

async function boot() {
  // Outside the extension (npm run dev:popup) there is no chrome.tabs: use a mock.
  if (import.meta.env.DEV && !globalThis.chrome?.tabs) {
    const { installChromeMock } = await import('./devMock');
    installChromeMock();
  }
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <App />
    </StrictMode>,
  );
}

void boot();

import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { MotionConfig } from 'motion/react';
import '@fontsource-variable/geist';
import './styles.css';
import { Toaster } from '@/components/ui/sonner';
import { App } from './App';
import { ErrorBoundary } from './ErrorBoundary';
import { initTheme } from './theme';

async function boot() {
  // Outside the extension (npm run dev:popup) there is no chrome.tabs: use a mock.
  if (import.meta.env.DEV && !globalThis.chrome?.tabs) {
    const { installChromeMock } = await import('./devMock');
    installChromeMock();
  }
  initTheme();
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <MotionConfig reducedMotion="user">
        <ErrorBoundary>
          <App />
        </ErrorBoundary>
        <Toaster position="top-center" offset={10} toastOptions={{ className: 'text-[13px]' }} />
      </MotionConfig>
    </StrictMode>,
  );
}

void boot();

import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import {ErrorBoundary} from './components/ErrorBoundary.tsx';
import './index.css';

declare global {
  interface Window {
    __thornweaverMounted?: boolean;
    __thornweaverShowError?: (title: string, detail: string) => void;
  }
}

const rootEl = document.getElementById('root');
if (!rootEl) {
  window.__thornweaverShowError?.('STARTUP ERROR', 'Missing #root mount element.');
} else {
  try {
    createRoot(rootEl).render(
      <ErrorBoundary>
        <App />
      </ErrorBoundary>
    );
    window.__thornweaverMounted = true;
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    window.__thornweaverShowError?.('STARTUP ERROR', msg);
  }
}

import {StrictMode} from 'react';
import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import { SafeBoundary } from './components/SafeBoundary';
import { SpeedInsights } from '@vercel/speed-insights/react';
import { Analytics } from '@vercel/analytics/react';
import './index.css';

// Catch global errors and send them to the server console so the user can see them in the terminal
window.addEventListener('error', (event) => {
  fetch('/api/log-error', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ message: event.message, filename: event.filename, lineno: event.lineno, colno: event.colno, error: event.error?.stack })
  }).catch(() => {});
});

window.addEventListener('unhandledrejection', (event) => {
  let reasonStr = '';
  let stackStr = '';
  try {
    if (event.reason instanceof Error) {
      reasonStr = event.reason.message;
      stackStr = event.reason.stack || '';
    } else if (typeof event.reason === 'object') {
      reasonStr = JSON.stringify(event.reason);
    } else {
      reasonStr = String(event.reason);
    }
  } catch (e) {
    reasonStr = 'Could not stringify reason';
  }

  // Ignore benign Vite HMR errors as per platform guidelines
  if (reasonStr.includes('WebSocket closed without opened') || 
      reasonStr.includes('failed to connect to websocket') ||
      stackStr.includes('@vite/client')) {
    return;
  }

  fetch('/api/log-error', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ message: 'Unhandled Promise Rejection', reason: reasonStr, stack: stackStr })
  }).catch(() => {});
});

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <SafeBoundary>
      <App />
      <SpeedInsights />
      <Analytics />
    </SafeBoundary>
  </StrictMode>,
);

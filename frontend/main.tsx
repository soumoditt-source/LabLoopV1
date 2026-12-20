/**
 * @file src/main.tsx
 * @description Browser entry point that mounts the root LABLOOP React app and
 * loads global Tailwind CSS styling.
 * Author: Team Fullstack Shinobi
 */

import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import { ErrorBoundary } from './components/ErrorBoundary.tsx';
import './index.css';

createRoot(document.getElementById('root')!).render(
  <ErrorBoundary>
    <App />
  </ErrorBoundary>
);

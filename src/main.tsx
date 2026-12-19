/**
 * Feature: RERA Saathi Browser Entry Point
 *
 * This module mounts the root React application component (`App`) into `#root`
 * and loads the global Apple-inspired stylesheet (`index.css`).
 *
 * Use Cases:
 * 1. Client Hydration: Bootstraps the React 19 SPA inside the browser viewport.
 */

import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import './index.css';

createRoot(document.getElementById('root')!).render(<App />);

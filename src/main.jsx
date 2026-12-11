import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App.jsx';
import AuthGate from './saas/AuthGate.jsx';
import { SAAS_ENABLED } from './lib/supabase.js';
import './index.css';

// Con Supabase configurado: versión para empresas (cuentas, rubros, equipo).
// Sin Supabase: la app local de siempre (juego + herramientas), como la página publicada en claude.ai.
ReactDOM.createRoot(document.getElementById('root')).render(SAAS_ENABLED ? <AuthGate /> : <App />);

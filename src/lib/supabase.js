// Cliente de Supabase. Si faltan las variables, la app funciona en modo local (sin cuentas),
// como la versión publicada en claude.ai.
import { createClient } from '@supabase/supabase-js';

const url = import.meta.env?.VITE_SUPABASE_URL;
const anonKey = import.meta.env?.VITE_SUPABASE_ANON_KEY;

export const supabase = url && anonKey ? createClient(url, anonKey) : null;
export const SAAS_ENABLED = !!supabase;

// Proveedor Claude para la versión para empresas.
// La app llama a la función "ai" de Supabase con la sesión del usuario; la clave de Anthropic
// vive solo en el servidor, que además controla el cupo mensual de la empresa.
// Contrato: { id, label, isAvailable(), generateJSON(opts), generateText(opts) }.
import { supabase } from '../../supabase.js';
import { parseJSONLoose } from '../json.js';

const FALLBACK = 'Error temporal al contactar a Claude. Inténtalo de nuevo.';

export class AIError extends Error {
  constructor(code, message) {
    super(message || FALLBACK);
    this.code = code;
  }
}

let orgId = null;
/** La app indica la empresa activa al entrar; cada llamada se cobra a su cupo. */
export const setAIOrganization = (id) => { orgId = id; };

async function call({ system, user, tier = 'default' }) {
  if (!supabase) throw new AIError('unavailable', 'La IA no está configurada en este entorno.');
  if (!orgId) throw new AIError('no_org', 'Primero entra a tu empresa.');
  const { data, error } = await supabase.functions.invoke('ai', { body: { org_id: orgId, system, user, tier } });
  if (error) {
    // FunctionsHttpError trae la respuesta del servidor con { code, message }.
    let payload = null;
    try { payload = await error.context?.json?.(); } catch { /* sin cuerpo */ }
    throw new AIError(payload?.code || 'upstream_error', payload?.message || FALLBACK);
  }
  if (!data?.text) throw new AIError('empty_completion', 'Claude no devolvió contenido. Inténtalo de nuevo.');
  return data.text;
}

export default {
  id: 'claude-server',
  label: 'Claude',
  isAvailable: async () => !!supabase && !!orgId,
  generateJSON: async (opts) => {
    const text = await call(opts);
    try {
      return parseJSONLoose(text);
    } catch {
      throw new AIError('invalid_json', 'La respuesta de Claude no tuvo el formato esperado. Inténtalo de nuevo.');
    }
  },
  generateText: (opts) => call(opts),
};

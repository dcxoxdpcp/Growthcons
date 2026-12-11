// Función "ai": única puerta de la app hacia Claude.
// - La clave de Anthropic vive solo aquí (secreto ANTHROPIC_API_KEY), nunca en el navegador.
// - Verifica que quien llama haya iniciado sesión y pertenezca a la empresa.
// - Aplica el límite mensual de llamadas de la empresa y registra el consumo.
// Petición:  POST { org_id, system, user, tier?: 'quick' | 'default' | 'complex' }
// Respuesta: 200 { text }  |  4xx/5xx { code, message }
import Anthropic from 'npm:@anthropic-ai/sdk@1.20.0';
import { createClient } from 'npm:@supabase/supabase-js@2.120.0';

// Sonnet por costo; CLAUDE_MODEL permite cambiarlo sin tocar el código (p. ej. claude-opus-5-5).
const MODEL = Deno.env.get('CLAUDE_MODEL') || 'claude-sonnet-5-5';
// Un solo modelo; "tier" solo cambia el esfuerzo (rápido para la conversación, medio para evaluar).
const EFFORT: Record<string, 'low' | 'medium' | 'high'> = { quick: 'low', default: 'medium', complex: 'high' };
const MAX_INPUT_CHARS = 60_000;

const CORS = {
  'Access-Control-Allow-Origin': Deno.env.get('ALLOWED_ORIGIN') || '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

const reply = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { ...CORS, 'Content-Type': 'application/json' } });
const fail = (status: number, code: string, message: string) => reply(status, { code, message });

const anthropic = new Anthropic(); // lee ANTHROPIC_API_KEY
const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
  auth: { persistSession: false },
});

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  if (req.method !== 'POST') return fail(405, 'method_not_allowed', 'Usa POST.');

  // 1) Usuario
  const token = (req.headers.get('Authorization') || '').replace(/^Bearer\s+/i, '');
  const { data: auth, error: authError } = await admin.auth.getUser(token);
  if (authError || !auth?.user) return fail(401, 'session_expired', 'Tu sesión expiró. Vuelve a iniciar sesión.');
  const userId = auth.user.id;

  // 2) Entrada
  let body: { org_id?: string; system?: string; user?: string; tier?: string };
  try {
    body = await req.json();
  } catch {
    return fail(400, 'invalid_request', 'Cuerpo inválido.');
  }
  const { org_id: orgId, system = '', user = '', tier = 'default' } = body;
  if (!orgId || typeof user !== 'string' || !user.trim()) return fail(400, 'invalid_request', 'Faltan datos.');
  if (system.length + user.length > MAX_INPUT_CHARS) return fail(413, 'prompt_too_large', 'El texto es demasiado largo. Acórtalo.');

  // 3) Pertenencia y cupo mensual
  const { data: member } = await admin.from('memberships').select('role').eq('org_id', orgId).eq('user_id', userId).maybeSingle();
  if (!member) return fail(403, 'not_member', 'No perteneces a esta empresa.');
  const { data: org } = await admin.from('organizations').select('monthly_ai_limit').eq('id', orgId).single();
  const monthStart = new Date(Date.UTC(new Date().getUTCFullYear(), new Date().getUTCMonth(), 1)).toISOString();
  const { count } = await admin.from('ai_usage').select('id', { count: 'exact', head: true }).eq('org_id', orgId).gte('created_at', monthStart);
  if ((count ?? 0) >= (org?.monthly_ai_limit ?? 0)) {
    return fail(429, 'quota_exceeded', 'Tu empresa alcanzó el límite mensual de evaluaciones con IA. Pide al administrador que amplíe el plan.');
  }

  // 4) Claude
  try {
    const response = await anthropic.beta.messages.create({
      model: MODEL,
      max_tokens: 16000,
      system: system || undefined,
      messages: [{ role: 'user', content: user }],
      output_config: { effort: EFFORT[tier] ?? 'medium' },
      // Si el modelo declina por política, la API reintenta con un modelo alternativo en la misma llamada.
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',
    });

    await admin.from('ai_usage').insert({
      org_id: orgId,
      user_id: userId,
      tier,
      model: response.model,
      input_tokens: response.usage.input_tokens,
      output_tokens: response.usage.output_tokens,
    });

    if (response.stop_reason === 'refusal') return fail(422, 'refused', 'Claude no aceptó esta solicitud. Reformula el texto e inténtalo de nuevo.');
    const text = response.content
      .filter((b): b is Anthropic.Beta.BetaTextBlock => b.type === 'text')
      .map((b) => b.text)
      .join('');
    if (!text.trim()) return fail(502, 'empty_completion', 'Claude no devolvió contenido. Inténtalo de nuevo.');
    return reply(200, { text, truncated: response.stop_reason === 'max_tokens' });
  } catch (e) {
    if (e instanceof Anthropic.RateLimitError) return fail(429, 'rate_limited', 'Demasiadas solicitudes. Espera un minuto e inténtalo de nuevo.');
    if (e instanceof Anthropic.AuthenticationError) return fail(500, 'server_misconfigured', 'La clave de Anthropic del servidor no es válida.');
    if (e instanceof Anthropic.BadRequestError) return fail(400, 'invalid_request', `Solicitud rechazada: ${e.message}`);
    if (e instanceof Anthropic.APIError) return fail(502, 'upstream_error', `Error de Claude (${e.status}). Inténtalo de nuevo.`);
    console.error(e);
    return fail(500, 'upstream_error', 'Error temporal al contactar a Claude. Inténtalo de nuevo.');
  }
});

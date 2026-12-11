# Versión para empresas: puesta en marcha

La app tiene dos modos y elige sola al arrancar:

- **Sin Supabase** (sin `VITE_SUPABASE_URL`): la app local de siempre, sin cuentas. Es la que se publica como página en claude.ai.
- **Con Supabase**: inicio de sesión, empresas con rubro, perfil de empresa, equipo, historial en la nube e IA desde el servidor.

## Qué hay en el repositorio

| Ruta | Qué es |
|---|---|
| `supabase/migrations/20261211000000_saas_base.sql` | Tablas, reglas de acceso (RLS) y funciones. |
| `supabase/functions/ai/index.ts` | Función que llama a Claude con la clave del servidor, verifica la sesión y el cupo mensual, y registra el consumo. |
| `src/packs/*.js` | Paquetes por rubro: compradores, módulos y ejercicios. |
| `src/saas/` | Pantallas de la versión para empresas. |

## Paso a paso

### 1. Crear el proyecto
1. En supabase.com → **New project**. Elige la región más cercana a tus clientes (por ejemplo São Paulo para Sudamérica).
2. Guarda la contraseña de la base de datos en un lugar seguro.

### 2. Crear las tablas
1. **SQL Editor** → **New query**.
2. Pega el contenido completo de `supabase/migrations/20261211000000_saas_base.sql` y presiona **Run**.

### 3. Configurar el inicio de sesión
En **Authentication → URL Configuration**:
- **Site URL**: la dirección donde publiques la app (por ejemplo `https://growth-tutor.vercel.app`).
- **Redirect URLs**: la misma dirección, y `http://localhost:5173` si vas a probar en local.

En **Authentication → Providers → Email** queda activo por defecto. La confirmación por correo también; para las primeras pruebas puedes desactivarla. El servicio de correo incluido en Supabase tiene un límite bajo de envíos por hora: para producción configura un SMTP propio en **Authentication → Emails → SMTP Settings**.

### 4. Publicar la función `ai`
**Desde el panel (sin instalar nada):**
1. **Edge Functions → Deploy a new function → Via Editor**.
2. Nombre: `ai`. Pega el contenido de `supabase/functions/ai/index.ts` y despliega.
3. Deja activado **Verify JWT** (valor por defecto).

**O desde una computadora con la CLI de Supabase:** `supabase functions deploy ai`.

### 5. Guardar la clave de Anthropic
1. Crea una clave en console.anthropic.com → **API Keys** y carga saldo o configura la facturación.
2. En Supabase: **Edge Functions → Secrets** → agrega `ANTHROPIC_API_KEY` con esa clave.
3. Opcional: `CLAUDE_MODEL` para cambiar de modelo y `ALLOWED_ORIGIN` con la dirección de la app para restringir quién puede llamar a la función.

La clave nunca llega al navegador.

### 6. Publicar la app web
La página de claude.ai no sirve para esta versión: bloquea las conexiones a servicios externos. La opción más simple es Vercel:
1. vercel.com → **Add New → Project** → importa el repositorio de GitHub y la rama.
2. **Environment Variables**:
   - `VITE_SUPABASE_URL`: en Supabase, **Project Settings → API → Project URL**.
   - `VITE_SUPABASE_ANON_KEY`: en la misma pantalla, la clave `anon` / `public`.
3. Despliega. La configuración de compilación de Vite se detecta sola.

Las dos variables son públicas por diseño; la seguridad está en las reglas RLS.

### 7. Primera prueba
1. Abre la app, crea tu cuenta y luego tu empresa eligiendo el rubro. Quedas como **dueño**.
2. **Empresa**: completa productos, diferenciadores, precios, casos y objeciones.
3. **Equipo**: invita a un vendedor con su correo. Cuando cree su cuenta con ese correo, entra directo a tu empresa.

## Planes y límites
Cada empresa tiene `seats` (licencias, 5 por defecto) y `monthly_ai_limit` (llamadas a la IA por mes, 300 por defecto). Desde la app no se pueden cambiar; los ajustas tú en **Table Editor → organizations** mientras no haya cobro automático.

Cada evaluación de práctica usa 2 llamadas, cada respuesta en una conversación 1, y un análisis de negocio 4.

## Roles
| Rol | Puede |
|---|---|
| Dueño | Todo: cambiar nombre y rubro, editar el perfil, invitar gerentes y vendedores, quitar miembros, ver el equipo. |
| Gerente | Editar el perfil, invitar y quitar vendedores, ver el progreso del equipo. |
| Vendedor | Practicar y ver solo su propio historial. |

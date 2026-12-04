# MenuIA

Menú digital interactivo (QR) con analítica para restaurantes colombianos. Monorepo:

```
client/   React 19 + Vite + Tailwind v4 — menú del cliente, panel admin, dashboard (Recharts)
server/   Node.js + Express 5 + pg (SQL sin ORM) — API REST /api/v1, jobs programados
shared/   Constantes y lógica pura usada por ambos (alérgenos, eventos, filtros de menú, horarios)
```

## Puesta en marcha (desarrollo)

Requisitos: Node 20+ (probado con Node 24). No hace falta instalar PostgreSQL ni Redis.

```bash
npm install
cp .env.example server/.env        # y pon un JWT_SECRET aleatorio
npm run db:dev                     # PostgreSQL 17 embebido en :5433 (déjalo corriendo)
npm run db:migrate                 # en otra terminal
npm run db:seed                    # restaurante demo + 30 días de tráfico sintético
npm run dev                        # db + API (:3001) + cliente (:5173) a la vez
```

- Menú demo: http://localhost:5173/el-fogon-ibague (añade `?hora=08:00` para previsualizar otra hora)
- Panel: http://localhost:5173/admin/login — `demo@menuia.co` / `demo1234`
- Pruebas de la API (82 comprobaciones, con la API corriendo): `npm run smoke -w server`
- Jobs a mano: `npm run jobs:run -w server -- popular|daily|backfill 30`

Tras re-ejecutar `db:seed` con la API encendida, reiníciala (o espera 5 min): la caché del menú guarda los ids anteriores.

## Funcionalidades (MVP: las 7 del spec + «Mi orden» + panel de MenuIA)

1. **QR → menú interactivo** — `/:slug`, pestañas de categorías con scroll-spy, tarjetas, detalle en bottom sheet (`<dialog>` nativo), buscador. QR PNG/SVG descargable en Ajustes.
2. **Venta cruzada** — reglas manuales (complemento/bebida/postre/combo), máx. 3 por prioridad; se ocultan si el plato sugerido está fuera de horario o filtrado (así el café sale a las 3 p. m. y la cerveza a las 7 p. m.).
3. **Filtros de alérgenos y dieta** — en cliente, sin llamada a la API; persisten en `sessionStorage`. Alérgeno = oculta lo que lo contiene; dieta = muestra solo lo etiquetado.
4. **Menú por horario** — `time_available` por categoría en la zona horaria del restaurante; admite franjas que cruzan medianoche (20:00–02:00).
5. **«¡Popular!»** — job horario: top 5 por aperturas en las últimas 2 h con un mínimo de `POPULAR_MIN_TAPS`.
6. **Descripciones con IA** — Claude (`CLAUDE_MODEL`, por defecto `claude-sonnet-5-5`), vista previa y confirmación por plato, generación masiva, conmutador original/IA. También para la descripción del restaurante.
7. **Analítica** — eventos en lotes (30 s + `sendBeacon` al salir) → dashboard: hoy vs. ayer a la misma hora, top/bottom 10, categorías, horas pico, tendencia diaria/semanal, conversión por regla.
8. **Mi orden** (extra, fuera del spec) — el cliente agrega platos con cantidad y nota; la pestaña «Mi orden» (`#orden`) muestra la lista y el total para enseñársela al mesero. Solo vive en el teléfono (`localStorage`, caduca a las 12 h); no se envía al restaurante. Avisa si un plato ya no está disponible a esa hora.
9. **Panel de MenuIA** (`/plataforma`, extra) — para el equipo de MenuIA: todos los restaurantes con propietario, platos y escaneos; «Entrar al panel» (sesión de 2 h con banner) y «Eliminar» (borra restaurante, datos y fotos; confirma escribiendo el nombre). Cuentas en `platform_admins`, solo por `npm run platform:admin -- correo "Nombre"`.

## Decisiones y desviaciones respecto al spec

| Tema | Spec | Implementado | Motivo |
|---|---|---|---|
| Alta de restaurantes | Solo `/admin/register` de usuario | `POST /admin/register` sin token = crea restaurante + owner; con token de owner = crea gerente | El spec no tenía forma de crear restaurantes |
| Esquema | 7 tablas | Mismas 7 + `cuisine_type` (restaurants), `use_ai_description` y `deleted_at` (items), `deleted_at` (categories) | El prompt de IA usa «tipo de restaurante»; el conmutador original/IA y el soft-delete necesitan columna |
| Multi-tenant | RLS de PostgreSQL | RLS activado **sin políticas** en todas las tablas + `restaurant_id` en cada consulta | En Supabase bloquea el acceso con la anon key por la REST automática; la API conecta como owner |
| Redis | Obligatorio | Opcional (`REDIS_URL` vacío = caché en memoria) | Un solo servidor no lo necesita; Upstash cuando haya varias instancias |
| Jobs | n8n | `node-cron` dentro de la API (`ENABLE_JOBS`) | Una pieza menos que desplegar; el SQL de `jobService.js` se puede mover a n8n tal cual |
| QR | Generado al crear el restaurante | Generado al vuelo en `GET /admin/restaurant/qr` | Es determinista; sin almacenamiento ni desincronización si cambia el slug |
| Dashboard | Todo desde `daily_stats` | Tendencias desde `daily_stats` + hoy en vivo; desgloses (bottom items, por regla) desde `events` | `daily_stats` no guarda todos los platos ni las reglas; con los índices del spec es rápido |
| «Vistas» de platos | Ambiguo | `item_view` = tarjeta visible ≥1 s; `item_tap` = abrir detalle. Top/bottom y «Popular» usan aperturas | Mide interés real, no scroll |
| Eventos | `application/json` | Acepta `text/plain` | `sendBeacon` no puede enviar JSON cross-origin sin preflight |
| Slugs reservados | — | `admin`, `api`, `health`, `registro`… | Evitan colisiones con rutas |
| Modelo IA | `claude-sonnet-4-20250514` | `claude-sonnet-5-5` + fallback automático ante rechazos | Modelo vigente |
| `nodemon` | Sí | `node --watch` | `nodemon` traía una vulnerabilidad (minimatch); Node 24 lo trae integrado |
| `qrcode` en el cliente | Sí | Solo en el servidor | El cliente descarga el QR de la API |
| Imágenes | Supabase o Cloudinary | Supabase → Cloudinary → disco local (solo dev) | Desarrollar sin cuentas externas |

## Despliegue

Paso a paso gratuito (Supabase + Render + Netlify, sin tarjeta): **[DEPLOY.md](DEPLOY.md)**. `render.yaml` y `netlify.toml` ya traen la configuración.

Cargar un menú completo desde JSON en un restaurante ya registrado: `npm run menu:import -- <slug> src/db/menus/<archivo>.json` (`--replace` sustituye su menú actual). Ejemplo: `server/src/db/menus/cantaritos.json` (demo).

Copias de seguridad (el plan gratuito de Supabase no las hace): `npm run db:backup` exporta cada tabla a `backups/<fecha>/`; `npm run db:restore -- <carpeta>` las carga en una base vacía y migrada.

En producción sin proveedor de imágenes (`SUPABASE_*` o `CLOUDINARY_URL`) la subida devuelve 503.

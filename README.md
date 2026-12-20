# Urithiru

Panel privado de Vercel con Next.js 16, React 19, TypeScript, Tailwind 4, shadcn/ui, Zustand, Clerk y Neon opcional.

## Arrancar

```powershell
pnpm install
pnpm dev --port 3018
```

Abre `http://localhost:3018`. El archivo `.env.local` de este equipo contiene claves de desarrollo de una aplicación nueva de Clerk y la conexión local a Vercel. Está excluido de Git. No se han cambiado otros proyectos ni sus ajustes de Analytics.

Para otro entorno, copia `.env.example` a `.env.local` y configura:

| Variable                                                | Uso                                                                                                                                                           |
| ------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY`, `CLERK_SECRET_KEY` | Aplicación Clerk propia. En local, claves de desarrollo; en producción (`panel.adrianrocafulldev.es`), las de la instancia de producción. Preview usa las de desarrollo.                         |
| `ADMIN_EMAILS`                                          | Correos verificados autorizados, separados por comas. La instalación local autoriza al propietario de la cuenta activa de Vercel.                             |
| `ADMIN_USER_IDS`                                        | Alternativa o complemento: IDs exactos de usuarios Clerk autorizados. Sin ninguna lista configurada, se rechaza el acceso.                                    |
| `VERCEL_TOKEN`                                          | Token con acceso de lectura a tus proyectos y sus analytics/logs. Para producción crea uno específico en Vercel; la credencial local de la CLI puede caducar. |
| `VERCEL_TEAM_ID`                                        | Equipo inicial. Puedes elegir otros equipos accesibles desde el panel.                                                                                        |
| `APP_URL`                                               | URL HTTPS final; en local `http://localhost:3018`.                                                                                                            |

Las credenciales de Vercel y Neon nunca se envían al cliente. Toda API privada verifica sesión y permiso de administrador en el servidor, aunque la interfaz muestre una lectura guardada.

## Qué incluye

- Resumen de páginas vistas, visitantes por proyecto, proyectos con tráfico y fallos de despliegue/consulta.
- Evolución temporal y clasificación de proyectos por tráfico; filtros de 24 horas, 7 y 30 días, equipo y proyecto.
- Tabla buscable con favoritos, ordenación y enlaces al proyecto en Vercel.
- Detalle por páginas, fuentes, países y dispositivos.
- Lectura global de logs y filtro de errores de Vercel, Sentry y Supabase, con filtro por fuente y mensajes de cobertura parcial.
- Uso y límites de Vercel, Neon, Scaleway y la API de Claude. De Scaleway muestra el consumo de Serverless Jobs frente al tramo gratuito y el gasto del mes frente a la alerta de 2 €; necesita `SCALEWAY_SECRET_KEY` (clave de una aplicación IAM con solo `BillingReadOnly`) y `SCALEWAY_ORGANIZATION_ID`. De la API de Claude muestra el gasto del mes que registra Triple A Gestión al leer facturas, total y por modelo, frente a `ANTHROPIC_MONTHLY_BUDGET_USD` (100 $ por defecto); necesita `TRIPLE_A_GASTO_TOKEN`, el mismo valor que `GASTO_IA_TOKEN` en Triple A, y `TRIPLE_A_GASTO_URL` si no se lee de producción.
- Tema claro/oscuro, diseño adaptable y PWA instalable.
- Sesión de visualización y hasta cuatro lecturas de inicio persistidas con Zustand; actualización en segundo plano. Los proyectos sin cambios conservan sus referencias para evitar renderizados innecesarios.

Los visitantes del resumen son la **suma de los visitantes de cada proyecto**, no personas únicas entre sitios. Los cubos del gráfico se agrupan en UTC. Las fechas de los logs se muestran en la zona horaria del dispositivo. El dato de Vercel no implica que una persona esté conectada en ese instante.

## Usuarios de los proyectos con Clerk

La sección **Usuarios** (`/users`) permite elegir proyecto dentro del equipo seleccionado. Detecta los proyectos desplegados en Vercel que tienen `CLERK_SECRET_KEY` en su entorno de producción. Muestra el total de cuentas, las altas en las últimas 24 horas, 7 y 30 días y una lista paginada (25 por página) con nombre, correo principal, fecha de registro, último inicio de sesión y verificación del correo. La búsqueda y el filtro de fecha se aplican en Clerk a todos los usuarios; los contadores resumen la instancia completa del proyecto seleccionado.

Solo se consultan instancias **de producción** (`sk_live_...`). Las variables Secret/Sensitive de Vercel son de solo escritura: permiten detectar Clerk pero no recuperar la clave ni verificar su entorno. Conecta esos proyectos configurando en Urithiru `REPLAY_CLERK_SECRET_KEY`, `INVOICER_CLERK_SECRET_KEY`, `TAREAS_CLERK_SECRET_KEY` o, en general, `NOMBRE_DEL_PROYECTO_CLERK_SECRET_KEY` (mayúsculas y guiones sustituidos por guiones bajos). Diariamente conserva `DIARIAMENTE_CLERK_SECRET_KEY`. Las conexiones explícitas también permiten consultar proyectos alojados fuera de Vercel. Una clave de desarrollo nunca permite consultar usuarios desde esta sección.

La detección requiere `VERCEL_TOKEN` con acceso de lectura a los proyectos y sus variables. Se consulta con concurrencia limitada y caché de un minuto; los fallos parciales se muestran sin ocultar las conexiones que funcionan. Las claves solo se usan en el servidor y no se reutiliza la `CLERK_SECRET_KEY` de autenticación de Urithiru. En Vercel, configura las conexiones en el proyecto Urithiru y vuelve a desplegar.

Las API `/api/users/projects` y `/api/users?project=ID&team=ID` exigen el mismo permiso de administrador que el resto del panel y no modifican cuentas de Clerk. El catálogo y hasta veinte lecturas se guardan por administrador, equipo y proyecto en la caché local; se actualizan en segundo plano cada minuto y se borran al cerrar sesión o perder acceso. Cambiar de proyecto reinicia los filtros y nunca muestra usuarios ni contadores de otro proyecto. Los errores de Clerk no se muestran como un total de cero.

Prueba de lectura real, sin imprimir datos personales ni claves:

```powershell
node --env-file=.env.local --conditions=react-server --import tsx scripts/users-smoke.ts
```

### Planes y facturación

La columna **Plan** muestra el acceso de cada usuario en Diariamente: paciente, prueba (con fecha de fin), suscrito, pago pendiente, de por vida, cubierto por su clínica, precio pendiente o caducado. Desde la misma fila se puede:

- **Dar o quitar acceso de por vida** a un psicólogo, con confirmación. Si tenía una suscripción, se cancela al final del periodo.
- **Fijar el precio mensual de una clínica** en euros. Diariamente crea el precio en Stripe; si la clínica ya estaba suscrita, el nuevo importe se aplica en la siguiente factura.

Estos datos no salen de Clerk: Urithiru llama a la API de administración de Diariamente (`/api/admin/billing`) con `DIARIAMENTE_API_URL` y el secreto compartido `DIARIAMENTE_ADMIN_API_SECRET`, que debe coincidir con `ADMIN_API_SECRET` en Diariamente. Las operaciones las valida y audita Diariamente con el correo del administrador. Si la API no responde, la lista de usuarios se sigue mostrando con un aviso.

## Transcriptor de TikTok, YouTube e Instagram

La sección **Transcriptor** (`/transcriber`) convierte un vídeo público de TikTok en texto: pega el enlace (también los cortos `vm.tiktok.com`) y pulsa Transcribir. El servidor lee la página pública del vídeo, descarga la versión de menor calidad y la envía a Whisper (`whisper-large-v3-turbo`) en Groq.

- Coste cero: usa el plan gratuito de Groq. Crea una clave en [console.groq.com/keys](https://console.groq.com/keys) y configúrala como `GROQ_API_KEY` (también en Vercel). Si se alcanza el límite gratuito, el panel lo indica.
- Límite de 25 MB por vídeo, el máximo que acepta Groq en el plan gratuito; suficiente para la mayoría de TikToks.
- «Copiar texto» copia únicamente la transcripción, sin título, fuente, URL, autor, fechas ni marcas de tiempo añadidas. La descarga Markdown incluye fuente, autor, descripción y texto. Las últimas 300 se guardan solo en este navegador y se borran al cerrar sesión.
- **Perfiles**: pega el enlace de un perfil (`https://www.tiktok.com/@usuario`) y elige cuántos vídeos, de 1 a 200. Se transcriben los más recientes, uno cada 3,2 s como mínimo para no superar las 20 peticiones por minuto del plan gratuito de Groq; las publicaciones de fotos se omiten. Los vídeos ya transcritos en este navegador se saltan, así que si el lote se detiene (botón Detener, límite de Groq o sesión caducada) basta con volver a lanzarlo. Los fallos de un vídeo concreto se listan y no detienen el resto. Al terminar, «Descargar los N (.md)» genera un único Markdown con todas las transcripciones del lote. El lote se ejecuta en el navegador: cerrar o recargar la página lo detiene.
- El listado usa la API web pública de TikTok (`/api/creator/item_list`, sin firma). TikTok puede cambiarla o bloquearla sin aviso, especialmente desde las IP de Vercel.
- Depende de que TikTok permita leer la página y descargar el vídeo. Puede cambiar o bloquearlo sin aviso, especialmente desde las IP de Vercel; en ese caso el error se muestra tal cual. Las publicaciones de fotos y los vídeos privados no se pueden transcribir.

`POST /api/transcribe` con `{ "url": "…" }` exige el mismo permiso de administrador que el resto del panel. `POST /api/transcribe/profile` con `{ "url": "https://www.tiktok.com/@usuario", "limit": 30 }` devuelve los enlaces de los vídeos más recientes, con el mismo permiso.

Para **YouTube**, elige ese origen en el formulario y pega un enlace de vídeo (`youtube.com/watch`, `youtu.be`, Shorts, vídeos guardados de directos o enlaces embed). Obtiene los subtítulos disponibles, manuales o automáticos, priorizando español, sin traducirlos ni volver a procesar el audio con Whisper. El historial es compartido con TikTok y conserva las transcripciones anteriores; los archivos de YouTube se descargan con el prefijo `youtube-`. «Copiar texto» sigue copiando solo la transcripción.

En **Vercel**, configura `SUPADATA_API_KEY` con una clave del [plan gratuito de Supadata](https://supadata.ai/pricing) y vuelve a desplegar. A fecha de noviembre de 2026 incluye 100 créditos/mes sin tarjeta: consultar subtítulos existentes cuesta un crédito. La petición usa `mode=native`, `text=true` y español como idioma preferido: no activa generación ni traducción con IA, ni recargas automáticas. Si se agota la cuota o se limita la frecuencia de consultas, se muestra el error y se detiene la petición. Solo se envía al proveedor el enlace público del vídeo y la clave se utiliza exclusivamente en el servidor. El título y el canal se consultan en paralelo mediante oEmbed, sin gastar un segundo crédito; si esa lectura falla, se guarda igualmente el texto. Otros metadatos no disponibles se omiten.

Sin esa clave, se mantiene la extracción directa mediante [youtube-transcript-plus](https://github.com/ericmmartin/youtube-transcript-plus), útil en local. YouTube bloquea las IP de muchos servidores: en una prueba desde Vercel, el vídeo `tQOUvl6fSmI` respondió `LOGIN_REQUIRED` con «Inicia sesión para confirmar que no eres un bot», aunque desde local sí devuelve subtítulos en español. Cambiar el formato del enlace o reintentar desde la misma IP no garantiza resolverlo.

Los vídeos sin subtítulos, privados o restringidos pueden no funcionar. Los fallos se muestran en el formulario y no guardan una transcripción vacía. No se descarga ni transcribe el audio de los vídeos sin subtítulos.

Para **Instagram**, elige ese origen y pega el enlace de un reel o una publicación de vídeo (`/reel/`, `/reels/`, `/p/`, `/tv/`, con o sin el usuario delante) de una cuenta pública. Instagram exige iniciar sesión para leer el vídeo desde un servidor (su API responde `401 require_login`), así que el servidor lanza el actor [`apify/instagram-scraper`](https://apify.com/apify/instagram-scraper) con `APIFY_TOKEN` (el mismo de la búsqueda de clientes), espera su resultado, descarga el vídeo desde el CDN de Instagram y lo transcribe con Whisper en Groq como en TikTok. Cada reel consume una fracción de céntimo del crédito gratuito de Apify (5 USD/mes), con un tope de 0,05 USD por ejecución; tarda unos 20-40 s. Solo se envía a Apify el enlace público del reel. Las fotos, carruseles sin vídeo y cuentas privadas dan un error claro. Se descargan con el prefijo `instagram-`.

La API acepta `{ "source": "youtube", "url": "…" }`, `{ "source": "instagram", "url": "…" }` o `{ "source": "tiktok", "url": "…" }`. Omitir `source` mantiene el comportamiento anterior de TikTok. Ambas opciones verifican el permiso de administrador en el servidor y responden sin caché pública.

## Búsqueda de clientes

La sección **Buscar clientes** (`/leads`) busca negocios locales, autónomos y particulares de Torrent y alrededores que piden públicamente ayuda con su web, con la captación de clientes o con una app o idea de software.

1. Elige los municipios (por defecto Torrent y los once más cercanos) y la antigüedad de las publicaciones.
2. Pulsa **Buscar**. Se lanzan en [Apify](https://apify.com):
   - [Google Search Scraper](https://apify.com/apify/google-search-scraper): tres búsquedas por municipio (web, captación y software) limitadas a Facebook, Milanuncios, Reddit y Tablón de Anuncios, con frases como «busco», «necesito» o «alguien que haga». Una página de resultados por búsqueda.
   - [Facebook Groups Scraper](https://apify.com/apify/facebook-groups-scraper), solo si añades enlaces de **grupos públicos** de Facebook (p. ej. grupos de vecinos o comercios de Torrent). Se leen hasta 100 publicaciones por grupo y solo pasan las que mencionan web, app, marketing, clientes… junto a una petición.
3. El panel consulta el estado cada 15 s. Al terminar, cada resultado nuevo se envía a Groq en lotes de 15: descarta agencias que se anuncian, ofertas de empleo, noticias, contenido de BitTorrent y peticiones de fuera de Valencia, y resume qué se necesita, quién lo pide, el municipio y una prioridad de 1 a 5. Si se alcanza el límite gratuito de Groq, espera y continúa; si se detiene, **Filtrar pendientes** lo reanuda.

Los clientes se guardan solo en este navegador (hasta 1.000) con estado Nuevo, Contactado o Descartado, y se borran al cerrar sesión. Los descartados por la IA se recuerdan para no volver a filtrarlos. La búsqueda en curso sobrevive a una recarga.

Configura `APIFY_TOKEN` (Apify → Settings → API & Integrations) y `GROQ_API_KEY`. Sin Groq, los resultados se muestran sin filtrar. Coste orientativo con el plan gratuito de Apify (5 USD/mes): 36 búsquedas de Google ≈ 0,07 USD; Facebook, entre 2,6 y 5 USD por 1.000 publicaciones. Cada ejecución lleva un tope (`maxTotalChargeUsd`) de 0,50 USD en Google y 1 USD en Facebook (máximo 200 publicaciones). Solo se leen publicaciones públicas; contacta respetando las normas de cada grupo y sin enviar mensajes masivos.

`POST /api/leads/scan`, `POST /api/leads/collect` y `POST /api/leads/classify` exigen permiso de administrador. Los tokens solo se usan en el servidor.

## Fuentes de tráfico y límites

Web Analytics usa la API pública de Vercel (`/v1/query/web-analytics/visits/aggregate`). Los proyectos con Analytics desactivado se muestran como tales; una respuesta desconocida o fallida no se sustituye por cero. La ventana consultable depende del plan. Si Vercel rechaza 30 días, el panel conserva ese error por proyecto.

Sin base de datos, los logs se leen de los despliegues actuales de producción, durante un máximo de 2,5 s por proyecto y con concurrencia limitada. Se reciben como máximo 200 eventos por proyecto y 1.000 por respuesta. **Una lectura sin logs no confirma que no existan errores anteriores.** La vista de errores señala también despliegues de producción fallidos. No es monitorización de disponibilidad ni incluye excepciones del navegador que la aplicación no envíe a Vercel.

## Sentry y Supabase

Además de Vercel, la vista de Logs/Errores puede incluir otras dos fuentes. Cada una se activa al configurar su token y se consulta en paralelo con las demás. Si una falla, aparece como aviso de cobertura parcial y el resto se sigue mostrando. Los tokens solo se usan en el servidor.

| Variable                | Uso                                                                                                                                   |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| `SENTRY_AUTH_TOKEN`     | Token personal (User Auth Token) con `org:read`, `project:read` y `event:read`; los Organization Tokens no sirven.                    |
| `SENTRY_ORG`            | Slug de la organización (`adrian-rocafull`).                                                                                          |
| `SENTRY_URL`            | API de la región: `https://de.sentry.io` para la UE. Por defecto, `https://sentry.io`.                                                |
| `SENTRY_PROJECTS`       | Opcional. Pares `slug-sentry:proyecto-vercel` separados por comas, p. ej. `diariamente:diariamente-web,wordle:wordle-delete-account`. |
| `SUPABASE_ACCESS_TOKEN` | Token de acceso personal de Supabase (Account → Access Tokens).                                                                       |
| `SUPABASE_PROJECTS`     | Opcional. Pares `ref-o-nombre:proyecto-vercel`, p. ej. `comunicacion-e-influencia:comunica-con-autoridad`.                            |

- **Sentry**: muestra los issues sin resolver vistos en el periodo elegido, hasta 100 por consulta, con su última aparición, número de eventos y enlace al issue. En Errores solo aparecen los de nivel `error` o `fatal`.
- **Supabase**: consulta el endpoint unificado de logs de la Management API (SQL ClickHouse) en cada proyecto activo. Recoge avisos y errores de Postgres, Auth, Storage y Edge Functions, además de las respuestas 4xx/5xx del gateway, hasta 200 por proyecto. Supabase solo permite consultar **las últimas 24 horas**, sea cual sea el periodo elegido.
- **Emparejado**: un proyecto de Sentry o Supabase se asocia al proyecto de Vercel con el mismo nombre (sin distinguir mayúsculas ni guiones) o al indicado en el mapa. Los que no se emparejan se muestran con su propio nombre y solo aparecen sin filtro de proyecto.

Con los tokens en `.env.local`, la prueba de integración `scripts/smoke.ts` (ver Validar) indica cuántos eventos llegan de cada fuente y qué proyectos no se han emparejado.

## Alertas de errores por WhatsApp

`.github/workflows/error-alerts.yml` revisa automáticamente las fuentes cada cinco minutos, aunque el panel esté cerrado. GitHub Actions puede retrasar las ejecuciones: no es una garantía de aviso en cinco minutos. Se envía un WhatsApp al aparecer **un error nuevo en Sentry** (un issue sin resolver de nivel error o fatal visto por primera vez en esa ventana) o al alcanzar **10 errores en los últimos 15 minutos por proyecto y fuente**, con un máximo de **un aviso por hora para cada combinación**. Sentry cuenta eventos de esa ventana (también de issues resueltos), no el contador histórico del issue. Vercel consulta peticiones de producción con nivel error/fatal o respuesta 5xx, sin contar dos veces una petición que cumpla ambos filtros. Con un Drain configurado, cuenta las entradas persistidas. Supabase consulta solo esa ventana y avisa si su cobertura falla.

Configura en Production `ERROR_ALERT_WHAPI_TOKEN`, `ERROR_ALERT_WHATSAPP_TO` (número internacional), `ERROR_ALERT_CRON_SECRET`, `DATABASE_URL`, `VERCEL_TEAM_ID` y `APP_URL` (HTTPS), además de los tokens de las fuentes. En GitHub Actions, `URITHIRU_ERROR_ALERT_SECRET` debe coincidir con `ERROR_ALERT_CRON_SECRET`; se reutiliza la variable `URITHIRU_URL`. Publica el workflow en la rama predeterminada y compruébalo con `workflow_dispatch`. El plan Hobby de Vercel no permite este cron frecuente, por lo que se programa en Actions. Como Actions retrasa mucho las ejecuciones programadas, el disparador principal es el Worker de Cloudflare de `cron-worker/`, que llama al endpoint cada cinco minutos; el workflow queda de respaldo. Se despliega con `npx wrangler deploy` y `npx wrangler secret put CRON_SECRET` (el mismo valor que `ERROR_ALERT_CRON_SECRET`). Para respetar la cuota global de tiempo de consultas de logs de Vercel, si hay más de 18 proyectos se alternan dos grupos estables: cada proyecto de Vercel se revisa cada diez minutos, siempre contando los últimos quince. Sentry y Supabase se revisan en todas las ejecuciones.

`POST /api/cron/error-alerts` exige `Authorization: Bearer ERROR_ALERT_CRON_SECRET`. `?dryRun=1` consulta las fuentes sin enviar; `?test=1` envía una prueba al mismo destinatario y `?test=email`, una prueba del aviso por correo.

En cada ejecución también se consulta el estado del canal de Whapi. Si está desconectado y están configuradas `ERROR_ALERT_RESEND_API_KEY` (clave de Resend de solo envío), `ERROR_ALERT_EMAIL_FROM` (remitente de un dominio verificado) y `ERROR_ALERT_EMAIL_TO`, se envía un correo, como máximo uno cada 24 horas mientras siga caído, y otro cuando vuelve a conectarse. Un fallo de red al consultar Whapi no cuenta como desconexión. La tabla de bloqueo `urithiru_error_alerts` se crea con la migración `0003_error_alerts.sql` o al ejecutar por primera vez el endpoint. El bloqueo es atómico y persiste en Neon: también evita duplicados con ejecuciones simultáneas y durante una hora si el proveedor no confirma el resultado. Los rechazos confirmados pueden reintentarse pasados cinco minutos. Un fallo en una fuente permite avisar con las demás, pero devuelve 503 para que Actions muestre el fallo. Los mensajes incluyen nombre del proyecto, fuente, recuento y enlace al panel; no incluyen mensajes de excepción ni rutas con datos privados.

Se reutiliza Whapi, sin activar planes de pago. El canal debe estar vinculado y su plan debe permitir los envíos. Whapi solo se consulta cuando hay un mensaje que enviar; no se comprueba su salud en cada ejecución. Su Sandbox gratuito tiene límites y está orientado a desarrollo; una respuesta `sent` confirma la aceptación por Whapi, no la lectura o entrega en el teléfono.

## Actividad diaria de GitHub

La sección **Actividad** (`/activity`) guarda un resumen por día y repositorio: tipos de cambio según los prefijos de los mensajes (`feat`, `fix`, etc.), títulos, mensajes completos, horas, ramas y enlaces a los commits. Permite buscar un proyecto, consultar fechas anteriores y generar o regenerar un día manualmente. Funciona independientemente de la conexión con Vercel. La lectura y la generación manual exigen permiso de administrador de Urithiru.

El cron de `.github/workflows/daily-activity.yml` se programa **todos los días a las 20:00 en `Europe/Madrid`**, con ajuste automático de horario de verano. GitHub Actions puede ejecutarlo con retraso; el resumen cubre desde medianoche hasta el instante de la consulta. Para incluir trabajo posterior, regenera ese día. No se envía correo: el resultado se consulta en Urithiru.

Configuración en el servidor de Urithiru:

| Variable | Uso |
| --- | --- |
| `GITHUB_USERNAME` | Usuario cuyos commits se incluyen; por ejemplo, `arocafull00`. |
| `GITHUB_ACTIVITY_TOKEN` | Token de GitHub con **Contents: Read** y acceso a los repositorios deseados. Para repositorios privados u organizaciones, autoriza su acceso y SSO cuando corresponda. Nunca se envía al navegador. |
| `DATABASE_URL` | Conexión Neon para conservar los resúmenes. Ejecuta `pnpm db:migrate` para crear `urithiru_activity`. |
| `CRON_SECRET` | Secreto aleatorio largo que protege `POST /api/cron/activity`. |
| `GROQ_API_KEY` | Opcional. Clave gratuita de [Groq](https://console.groq.com/keys) (sin tarjeta) para generar el resumen del día con IA, que se muestra arriba del todo. Se envían a Groq los títulos y mensajes de los commits. Sin clave, el resumen se omite. |
| `ACTIVITY_AI_MODEL` | Opcional. Modelo de Groq; por defecto `openai/gpt-oss-120b`. |

Configuración en **Settings → Secrets and variables → Actions** del repositorio Urithiru:

1. Variable `URITHIRU_URL`: URL HTTPS del despliegue de producción, sin ruta (p. ej. `https://urithiru.tu-dominio.es`). El endpoint debe ser accesible desde Actions; la protección de despliegues de Vercel no debe bloquear esta llamada.
2. Secreto `URITHIRU_CRON_SECRET`: mismo valor que `CRON_SECRET` en Urithiru. No hace falta copiar el token de GitHub ni la conexión de base de datos a Actions.
3. Despliega el código con sus variables y migraciones, y publica el workflow en la **rama predeterminada**. Activa Actions si está deshabilitado. Prueba desde **Actions → Resumen diario de GitHub → Run workflow** y consulta **Actividad**.

La consulta recorre los repositorios de los que el propietario del token es dueño, colaborador o miembro de la organización, incluidos los privados permitidos por el token. Comprueba todas sus ramas actuales y pagina las respuestas; deduplica por SHA dentro de cada repositorio. Solo cuenta commits atribuidos a `GITHUB_USERNAME` con fecha de confirmación dentro del día de Madrid. **La fecha del commit no es la del push**: un commit antiguo subido hoy no se atribuye a hoy. No incluye cambios locales sin subir, ramas eliminadas, repositorios fuera de ese catálogo, PR sin commits propios ni trabajo de otros autores. El resumen se basa en los mensajes y no infiere resultados a partir del diff.

Los fallos de permisos, cuota, paginación o tiempo se muestran como **cobertura parcial**, conservando los commits recuperados. Un fallo global no guarda un informe vacío. El cron falla si la consulta es parcial y hace hasta dos reintentos; una fila única por usuario y fecha evita duplicados. Una consulta parcial no sustituye un resumen completo anterior. Los resúmenes se conservan en Neon sin borrado automático; los últimos 90 días con resumen se ofrecen como navegación rápida y cualquier fecha anterior se puede elegir en el calendario. Sin credenciales, base de datos, despliegue o workflow publicado, el cron todavía no está activo.

Documentación: [programación y zona horaria en GitHub Actions](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows#schedule), [consulta y permisos de commits](https://docs.github.com/en/rest/commits/commits#list-commits).

## Histórico opcional con Neon

1. Crea una base de datos Neon y configura `DATABASE_URL`.
2. Ejecuta `pnpm db:migrate`. La migración inicial está en `migrations/0001_logs.sql`; los cambios posteriores deben añadirse en nuevas migraciones.
3. En Vercel crea un Log Drain de producción, JSON o NDJSON, dirigido a `https://TU-DOMINIO/api/drains/logs`. Selecciona los proyectos que quieras conservar.
4. Configura el secreto de firma del Drain como `VERCEL_DRAIN_SECRET` en el servidor. Si Vercel pide una respuesta de verificación del destino, configura `VERCEL_DRAIN_VERIFY` con ese valor.
5. Vuelve a desplegar y comprueba la llegada de un evento real. La etiqueta «Configurado» solo indica que existen las variables, no que ya se haya recibido un evento.

La ingestión comprueba la firma HMAC-SHA1 del cuerpo original con comparación constante. Valida tamaño y estructura, admite reintentos mediante clave `(project_id, id)` e inserta el lote de forma atómica. No guarda el payload original ni campos de IP/cabeceras; los mensajes de las aplicaciones pueden contener datos propios y deben redactarse en origen. Solo se consultan registros de los proyectos accesibles en el equipo seleccionado. Se limita la consulta a los últimos 1.000 eventos; al superar ese límite conviene filtrar por proyecto. El histórico comienza al activar el Drain, sin importar registros anteriores automáticamente. La retención de Neon debe gestionarse según el volumen: no se eliminan registros automáticamente.

Sin estas variables, Urithiru funciona con la API en vivo y no necesita una base de datos. La disponibilidad y el coste de Drains dependen del plan de Vercel; no se ha activado ningún servicio de pago.

## Conectar con Claude (MCP)

`/mcp` es un servidor MCP remoto de solo lectura. Claude inicia sesión con Clerk por OAuth y cada llamada vuelve a comprobar `ADMIN_EMAILS` / `ADMIN_USER_IDS`, como el panel. Herramientas:

| Herramienta | Datos |
| --- | --- |
| `equipos`, `proyectos` | Equipos y proyectos de Vercel con su último despliegue |
| `resumen` | Páginas vistas y visitantes por proyecto, con el periodo anterior y serie opcional |
| `analytics_proyecto` | Páginas, dominios, fuentes, países y dispositivos de un proyecto |
| `logs` | Vercel, Sentry y Supabase; `solo_errores` para fallos |
| `actividad` | Resumen diario de commits de GitHub |
| `uso` | Consumo del plan de Vercel |
| `captacion_diariamente`, `altas_diariamente` | Visitas y registros de Diariamente por canal, solo agregados |
| `embudo_portfolio`, `visitantes_portfolio` | Embudo de PostHog y totales de visitantes del porfolio |

Usuarios, contactos de clínicas y leads no se exponen. Tampoco hay herramientas que escriban.

Cada URL del servidor debe estar registrada como servidor MCP en la instancia de Clerk (Dashboard → MCP servers, o `configure_mcp_server` del conector de Clerk). Eso activa el claim `aud` y el registro de clientes por CIMD. Están registradas `https://panel.adrianrocafulldev.es/mcp` en la instancia de producción y `http://localhost:3018/mcp` en la de desarrollo. `APP_URL` debe ser la URL con la que Claude llega al servidor: el recurso OAuth es `${APP_URL}/mcp`.

- **Claude Code:** `claude mcp add --scope user --transport http urithiru https://panel.adrianrocafulldev.es/mcp` y después `claude mcp login urithiru`.
- **claude.ai y Claude Desktop:** en **Ajustes → Conectores → Añadir conector personalizado**, usa `https://panel.adrianrocafulldev.es/mcp`.

## Sesión, caché y PWA

La caché solo permite mostrar información ya consultada. Clerk y la lista de administradores siguen protegiendo cada consulta. Una sesión con respuesta 401 se cierra y limpia la caché; un 403 propio también retira los datos. Los fallos de credenciales de Vercel se tratan como errores de la fuente y no como fallos de la sesión Clerk.

Al cerrar sesión se vacían Zustand persistido, la caché de SWR y las cachés del service worker. En modo avión, la página offline permite consultar la última lectura guardada en ese navegador y borrarla. No permite verificar la sesión ni obtener información nueva. El service worker nunca almacena respuestas de API, HTML con estado de Clerk o respuestas RSC.

Para instalar usa la opción de instalación del navegador. En iPhone: Safari → Compartir → Añadir a la pantalla de inicio. Fuera de localhost se requiere HTTPS. La instalación real en iOS/Android debe comprobarse en el dispositivo.

## Validar

```powershell
pnpm test
pnpm lint
pnpm typecheck
pnpm build
```

Prueba de integración de lectura contra la cuenta configurada, sin imprimir claves ni mensajes de logs:

```powershell
node --env-file=.env.local --conditions=react-server --import tsx scripts/smoke.ts
```

`pnpm assets` regenera iconos PNG y Open Graph. El acceso de desarrollo con Clerk, el diseño y las consultas de Vercel pueden verificarse localmente; un build correcto no prueba el despliegue, los Drains ni una instalación en móvil.

## Desplegar en Vercel

Producción está en `https://panel.adrianrocafulldev.es` (DNS en Cloudflare, con los CNAME de Vercel y Clerk sin proxy). Las claves de producción de Clerk solo funcionan en ese dominio; `urithiru-psi.vercel.app` ya no sirve para iniciar sesión. El acceso con Google necesita credenciales propias de Google en la instancia de producción de Clerk. Copia las variables del ejemplo al entorno de producción con un token específico de Vercel y la lista de administradores. No subas `.env.local`. Comprueba que un visitante anónimo recibe 401 de `/api/dashboard` y una cuenta no autorizada recibe 403 antes de usarlo.

Es una herramienta interna: incluye `noindex`, no publica información de los proyectos en el sitemap y no necesita indexación en Search Console.

Documentación: [Vercel Web Analytics API](https://vercel.com/docs/analytics/web-analytics-api), [Runtime logs API](https://vercel.com/docs/rest-api/logs/get-logs-for-a-deployment), [Drains](https://vercel.com/docs/drains/using-drains), [seguridad de Drains](https://vercel.com/docs/drains/security), [Clerk para Next.js](https://clerk.com/docs/nextjs/getting-started/quickstart).

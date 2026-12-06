# Embudo de contacto del porfolio

En Vista general, seleccionar `portfolio-v3`. El panel Embudo de contacto consulta PostHog (proyecto «Portfolio V3», ID 386002, organización «Adrián Rocafull», nube europea). Los eventos los envía portfolio-v3; su lista y significado están en `portfolio-v3/docs/posthog.md`.

## Configuración

- `PORTFOLIO_POSTHOG_API_KEY`: clave personal de PostHog. Crearla en PostHog → Settings → Personal API keys con el permiso **Query: Read** y acceso solo a la organización «Adrián Rocafull». Solo servidor.
- `PORTFOLIO_POSTHOG_HOST` (opcional): por defecto `https://eu.posthog.com`.
- `PORTFOLIO_POSTHOG_PROJECT_ID` (opcional): por defecto `386002`.

Configurar la clave en Production y Preview de Vercel y en `.env.local`. Sin ella el panel muestra «Falta conectar PostHog en el servidor».

## Funcionamiento

`GET /api/portfolio-funnel` exige sesión de administrador, comprueba que el proyecto es el porfolio y lanza cuatro consultas HogQL en paralelo (`src/lib/portfolio-funnel.ts`): pasos del embudo, casos, destinos externos y procedencia. Solo cuenta los hosts de producción (`adrianrocafulldev.es` y `portfolio.adrianrocafulldev.es`) y el periodo seleccionado en horas (24, 168 o 720).

Los informes se validan con Zod, se cachean en Zustand por usuario/equipo/proyecto/periodo/web (`funnelSnapshots`) y se actualizan con SWR. Cerrar sesión elimina las copias persistidas.

## Interpretación

- Un visitante es la clave anónima diaria de PostHog: quien vuelve otro día cuenta otra vez, y en 7 o 30 días la cifra se parece a la suma de visitantes diarios.
- Los pasos cuentan personas que hicieron cada acción en el periodo, sin exigir orden.
- Procedencia: el dominio de referencia del primer evento de cada visitante; «Directo» si no hay.
- Contacto directo: Cal.com, correo, teléfono o WhatsApp.

Validación del 6/12/2026: tests, TypeScript, lint de los archivos modificados y build. Consultas probadas contra PostHog real; panel revisado en local con datos ficticios en escritorio y 375 px (datos, vacío y error con caché). No se ha probado con la clave en producción.

# Urithiru design

Panel claro y sobrio en la línea de Stripe, Holded y Linear. Tema claro por defecto; el oscuro usa los mismos tokens con grises fríos.

## Color

Tokens en `src/app/globals.css`. Fondo blanco, texto `#101828`, texto secundario `#667085`, bordes `#eaecf0`. Un solo acento, índigo `#635bff`, reservado para la acción principal, la selección y el foco. Los colores de estado separan relleno y texto: `bg-destructive` / `text-danger`, `bg-warn-fill` / `text-warn`, `text-ok`. Los enlaces usan `text-link`.

Gráficos: dos series, `--chart-1` (índigo) y `--chart-2` (naranja), validadas para daltonismo y contraste en claro y oscuro. El texto de un gráfico nunca lleva el color de la serie.

## Tipografía

Poppins. Base de 14 px, mínimo de 12 px. Escala 12 / 14 / 16 / 20 / 28. Las cifras usan 28 px con números tabulares. Cada página tiene un `h1` visible.

## Superficies

Pocas cajas: las secciones se separan con espacio y líneas de 1 px, y las tablas van a ras, sin tarjeta. Radio de 8 px. Sin degradados ni sombras marcadas. Iconos solo en la navegación y en acciones reconocibles (buscar, copiar, enlace externo, favorito).

## Componentes

- Botones del registro `@adrian` (estilo Untitled UI). Un botón principal por pantalla.
- `PageHeader`: título, migas en el detalle y, a la derecha, periodo y un único «Actualizar».
- `Stat` y `StatRow`: cifras sin tarjeta con la variación frente al periodo anterior.
- `SegmentedControl` para alternar entre dos o tres vistas; `Status` para estados (punto y texto).
- `Methodology`: la explicación de cómo se mide va plegada bajo «Cómo se mide».

## Estructura

Menú lateral con Resumen, Proyectos, Usuarios, Logs y Actividad; los proyectos favoritos; las herramientas; y, abajo, Configuración y la cuenta. Cada sección tiene su ruta (`/projects/[id]`, `/logs?project=…`), así que el botón Atrás del navegador funciona.

## Vocabulario

Periodos: «24 horas», «7 días», «30 días». Conexiones: «Conectado» o «Sin configurar». Horas siempre en horario de Madrid.

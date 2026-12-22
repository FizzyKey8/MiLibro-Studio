# MiLibro Studio

**MiLibro Studio** es una aplicación de escritorio multiplataforma (**Windows, Linux y macOS**) 100% local y offline, inspirada en **Reedsy Studio**, diseñada para escribir, planificar, editar y maquetar libros de principio a fin.

---

## Características principales

### Estudio de escritura editorial
- **Estructura completa del libro**: Organización en *Páginas preliminares*, *Capítulos* y *Páginas finales* con creación, renombrado, duplicado, reordenamiento e importación de capítulos.
- **Editor enriquecido (TipTap / ProseMirror)**: Encabezados, negrita, cursiva, subrayado, resaltado, alineación, citas, listas, enlaces, imágenes locales y separador de escena (`* * *`).
- **Auto-guardado y estadísticas en vivo**: Conteo de palabras, caracteres y tiempo estimado de lectura.
- **Modo sin distracciones (Focus Mode)** y temas **Claro**, **Oscuro** y **Sepia**.
- **Historial de versiones (Snapshots)**: Instantáneas manuales por capítulo, comparación de cambios (`diff`) resaltando adiciones y eliminaciones, y restauración en un clic.

### Módulo exclusivo de Personajes
- **Mini-biografías y fichas completas**: Retrato local, nombre, alias/apodo, rol (*Protagonista, Antagonista, Secundario, Menor*), edad, color identificador, apariencia física, personalidad, mini-biografía, arco narrativo, etiquetas y detección automática de apariciones en capítulos.
- **Diagrama interactivo de relaciones (`@xyflow/react`)**: Nodos arrastrables con retrato, conexiones por tipo (*Familia, Aliado/Amistad, Romance, Rival/Enemigo, Mentor, Personalizado*), etiquetas editables, dirección (unidireccional/bidireccional), minimapa, auto-ordenado y panel rápido de consulta.
- **Detección automática 100% local (ES/EN)**: Analiza el manuscrito en busca de nombres propios recurrentes y relaciones por co-ocurrencia/palabras clave, con panel de revisión previa (*Aceptar*, *Descartar*, *Aceptar todas*) y opción de auto-análisis al guardar.

### Planificación, Metas y Maquetación
- **Tableros de planificación**: Tarjetas de **Trama / Escenas** (por acto, estado y capítulo vinculado) y **Lugares / Escenarios**.
- **Metas y estadísticas**: Meta diaria y total del libro, páginas estimadas y gráfico de actividad de los últimos 14 días.
- **Importación**: `.epub`, `.pdf`, `.docx`, `.md` y `.txt` (como libro nuevo o capítulos adicionales).
- **Exportación profesional con vista previa en vivo**:
  - **EPUB 3** (compatible con Kindle, Kobo y Apple Books).
  - **PDF listo para imprenta** (tamaños `5×8"`, `5.5×8.5"`, `6×9"`, `A5`, `A4`, capitulares y tabla de contenido).
  - **DOCX**, **Markdown** y **HTML5**.
- **Interfaz bilingüe**: Español (predeterminado) e Inglés.

---

## Almacenamiento local

Cada libro se guarda de forma 100% local y portátil con escritura atómica en `~/Documents/MiLibro Library/<slug-del-libro>/`:

```text
<slug-del-libro>/
├── book.json               # Metadatos, metas, estadísticas diarias y orden de capítulos
├── chapters/               # Capítulos en JSON (HTML + JSON + conteo de palabras)
├── characters/             # Fichas de personajes y grafo de relaciones
├── planning/               # Tarjetas de lugares y trama
├── snapshots/              # Instantáneas de historial por capítulo
├── assets/                 # Portada, retratos e imágenes insertadas
└── exports/                # Archivos exportados
```

---

## Stack tecnológico

- **Escritorio**: Electron + `electron-vite` + `electron-builder`
- **Frontend**: React 19 + TypeScript + Tailwind CSS + Zustand + Lucide Icons
- **Editor y Diagramas**: TipTap (ProseMirror) + `@xyflow/react`
- **Importación / Exportación**: `jszip`, `fast-xml-parser`, `pdf-parse`, `mammoth`, `marked`, `docx`, `diff`, Chromium `printToPDF`
- **Pruebas**: Vitest

---

## Instalación y uso

### Requisitos
- Node.js 20+ (probado con Node.js 24)
- npm

### Comandos principales

```bash
# Instalar dependencias
npm install

# Ejecutar en modo desarrollo
npm run dev

# Verificar tipos TypeScript
npm run typecheck

# Ejecutar pruebas automatizadas
npm test

# Compilar para producción
npm run build
```

### Empaquetar instaladores multiplataforma

```bash
# macOS (.dmg / .zip)
npm run package:mac

# Windows (.exe NSIS / portable)
npm run package:win

# Linux (.AppImage / .deb)
npm run package:linux
```

---

## Licencia

Este proyecto está bajo la licencia **GNU General Public License v3.0 (GPL-3.0)**. Consulta el archivo [LICENSE](LICENSE) para más detalles.

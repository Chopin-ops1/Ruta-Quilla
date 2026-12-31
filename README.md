<div align="center">

<img src=".github/assets/hero-banner.png" alt="RutaQuilla — Cartografía y navegación del transporte público en Barranquilla" width="100%" />

<br />

[![Versión](https://img.shields.io/badge/versión-2.11.0-FFC21A?style=flat-square&labelColor=14181E)](client/src/config/appVersion.js)
[![Plataformas](https://img.shields.io/badge/plataformas-Web_%2B_Android_%2B_iOS_PWA-1F9D6B?style=flat-square&labelColor=14181E)](https://rutaquilla.me)
[![MapLibre GL](https://img.shields.io/badge/MapLibre_GL-6.19-3B8BF0?style=flat-square&labelColor=14181E)](client/package.json)
[![React](https://img.shields.io/badge/React-19-14181E?style=flat-square&labelColor=0D1014&color=E8EDF5)](client/package.json)
[![Node.js](https://img.shields.io/badge/Node.js-Express_4_%2B_MongoDB-14181E?style=flat-square&labelColor=0D1014&color=A3A9B4)](server/package.json)
[![Licencia](https://img.shields.io/badge/licencia-MIT-1F9D6B?style=flat-square&labelColor=14181E)](LICENSE)

<br />

**[Aplicación Web](https://rutaquilla.me)** &middot; **[Descargar APK Android](https://app.rutaquilla.me/downloads/RutaQuilla.apk)** &middot; **[Arquitectura](#arquitectura)** &middot; **[Inicio rápido](#inicio-rápido)** &middot; **[Seguridad](SECURITY.md)**

</div>

---

**RutaQuilla** es una plataforma de cartografía interactiva, planificación multimodal de viajes y participación ciudadana diseñada para el transporte público colectivo de **Barranquilla y su área metropolitana** (buses urbanos, intermunicipales y red Transmetro).

Combina renderizado vectorial WebGL a 60 fps, enrutamiento peatonal y vehicular por calles reales, navegación 3D paso a paso con alertas de descenso, una aplicación nativa para **Android** compilada con **Capacitor 7** y una experiencia **iOS (PWA instalable desde Safari)**, compartiendo un mismo sistema visual en Web escritorio, Web móvil, Android e iOS.

---

## Capacidades principales

| Área | Qué incluye |
| :--- | :--- |
| **Cartografía WebGL** | Mapa vectorial en MapLibre GL con estilos oscuros y claros (*OpenFreeMap Fiord / Liberty*), inclinación 3D, flechas direccionales SDF en corredores de ida/vuelta y caché local. |
| **Capas urbanas** | Puntos de interés curados en Barranquilla, paraderos oficiales de Transmetro, intersecciones semaforizadas/fotodetección y zonas de riesgo comunitarias. |
| **Planificador de viajes** | Búsqueda origen-destino con prioridad a rutas directas, transbordos integrados de Transmetro restringidos a estaciones oficiales, frecuencia referencial, geocodificación híbrida y cálculo automático de tarifa vigente en Colombia (ordinaria, domingo y festivo). |
| **Fotos reales de buses** | Cobertura del 100 % de las rutas TPC urbanas e intermunicipales con fotografías 1:1 verificadas en Cloudflare R2 y visor interactivo por ruta. |
| **Tarjetas R1 y Modo GO 3D** | Resumen proporcional por tramos sin recortes en pantallas pequeñas; al iniciar guía activa la cámara 3D (`pitch 54°`), puck direccional, giros peatonales Valhalla/OSRM, lista tocable de pasos y avisos por voz. |
| **App nativa Android** | Autenticación nativa con Google (`NativeGoogleAuth`), servicio en primer plano para navegación y captura GPS (`NativeLocation`), bóveda offline privada con limpieza completa de sesión y actualizador integrado (`NativeUpdater`). |
| **iOS (PWA)** | Experiencia instalable en Pantalla de Inicio desde Safari con Service Worker, aviso de actualización (`PWAUpdateBanner`), soporte `env(safe-area-inset-*)`, `100dvh` y guía integrada de instalación. |
| **Comunidad y operación** | Comentarios rápidos por ruta con etiquetas (`Dato útil`, `Ojo`, `Parche`), respuestas directas, votos útiles y reporte; reportes ciudadanos en tiempo real, foro comunitario, captura colaborativa de trazados GPS, donaciones (Ko-fi, Nequi, Bre-B y Daviplata), 54 páginas SEO estáticas con deep-linking, cumplimiento Ley 1581 de 2012 y panel administrativo con control de roles y verificación en dos pasos. |

---

## Vista del producto

<div align="center">

<img src=".github/assets/showcase-desktop.png" alt="Interfaz Web de escritorio de RutaQuilla en tema Noche de malecón" width="100%" />

<br /><br />

<img src=".github/assets/showcase-modogo-3d.png" alt="Modo GO 3D en dispositivo móvil junto a tarjeta de resultado R1 y ruta multimodal" width="100%" />

</div>

---

## Sistema de Diseño v4 — Señalética de tránsito caribeña

La interfaz parte de la señalética vial urbana y las tablillas tradicionales de los buses de Barranquilla: superficies sólidas, bordes definidos, alta legibilidad tipográfica (`Bricolage Grotesque`, `Geist` y `Geist Mono`) y paridad entre los temas **Noche de malecón** (oscuro) y **Arena** (claro), incluyendo contraste adaptado (`--fare-fg`) para tarifas y alertas.

<div align="center">

<img src=".github/assets/design-system.png" alt="Sistema de Diseño v4 de RutaQuilla: tokens, tipografía y tablillas de corredor" width="100%" />

</div>

---

## Arquitectura

```mermaid
flowchart LR
  subgraph Client["Cliente Multiplataforma (React 19 + Vite 8)"]
    UI["Web Desktop / Web Móvil / Android / iOS PWA"]
    Map["MapLibre GL 6 + Capas GeoJSON"]
    Nav["Modo GO 3D + Voz / Vibración"]
    Cap["Capacitor 7 (Auth, GPS, Vault, Updater)"]
  end

  subgraph Edge["Cloudflare Edge"]
    R2["R2 Storage (Fotos de buses y avatares)"]
    APK["APK Gateway (app.rutaquilla.me)"]
    Mon["Monitor Worker 24/7 + Telegram"]
  end

  subgraph Routing["Motores de Ruteo y Mapas"]
    OSM["OpenFreeMap Tiles"]
    Walk["Valhalla Pedestrian / OSRM Foot"]
    Geo["Catálogo Barranquilla + Photon / Nominatim / Geoapify"]
  end

  subgraph Server["API Backend (Node.js + Express 4)"]
    API["REST API + Rate Limit + Helmet CSP"]
    Planner["Trip Planner (Directas + Transmetro)"]
    TTS["Síntesis Edge-TTS + Caché"]
    DB[("MongoDB Atlas (Mongoose 9)")]
  end

  UI --> Map
  UI --> Nav
  UI --> Cap
  Nav --> Walk
  Map --> OSM
  UI --> API
  UI --> R2
  Cap --> APK
  Mon --> API
  API --> Planner
  API --> Geo
  API --> TTS
  API --> DB
```

### Estructura del repositorio

```text
Ruta-Quilla/
├── client/                         # Aplicación frontend y contenedor Android (Capacitor 7)
│   ├── android/                    # Proyecto nativo Android (Gradle, R8, plugins propios)
│   ├── public/
│   │   ├── downloads/              # Sin APK versionado: se publica en GitHub Releases (servido por app.rutaquilla.me)
│   │   ├── media/                  # Video hero optimizado (WebM, MP4 y poster)
│   │   ├── manifest.webmanifest    # Manifiesto PWA instalable para iOS y Android
│   │   ├── sw.js                   # Service Worker con caché versionada y aviso de actualización
│   │   ├── privacidad.html         # Política de tratamiento de datos (Ley 1581 de 2012)
│   │   ├── terminos.html           # Términos de uso y donaciones
│   │   └── cookies.html            # Política de cookies y almacenamiento local
│   ├── scripts/
│   │   └── generate-seo-pages.mjs  # Pre-renderizado de 54 páginas SEO estáticas y sitemap.xml
│   ├── src/
│   │   ├── components/             # Interfaz principal, Modo GO 3D, ResultBar R1, PWA y panel admin
│   │   ├── config/appVersion.js    # Versión sincronizada y notas de actualización OTA
│   │   ├── data/                   # Catálogo local curado de lugares de Barranquilla
│   │   ├── map/                    # Configuración de capas e íconos POI para MapLibre GL
│   │   ├── services/               # Cliente API, ruteo peatonal/vehicular y gestor GPS híbrido
│   │   └── utils/                  # Tarifas dinámicas, voz, háptica, sanitización y plataforma
│   └── vite.config.js              # Compilación con CSP diferenciada para Web y Android
├── cloudflare/                     # Servicios Edge en Cloudflare
│   ├── apk-gateway/                # Proxy en app.rutaquilla.me que sirve el APK desde GitHub Releases
│   └── monitor-worker/             # Cron Worker 24/7 con alertas y resumen diario por Telegram
├── server/                         # Backend Express + Mongoose
│   ├── config/                     # Conexión MongoDB y configuración JWT
│   ├── controllers/                # Rutas, usuarios, mapas, comunidad, reportes, comentarios y admin
│   ├── data/                       # Seeds y scripts de importación / sincronización 2026
│   ├── middleware/                 # Auth por roles, rate limiters, sanitización y telemetría
│   ├── models/                     # Schemas Mongoose (Route, User, RiskZone, SystemConfig, etc.)
│   ├── routes/                     # Routers Express bajo /api/*
│   ├── services/                   # Trip planner, geocoding, Edge-TTS, e-mail, R2 y renders SVG/PNG
│   └── server.js                   # Punto de entrada HTTP + headers de seguridad
├── render.yaml                     # Blueprint de infraestructura Web Service + Static Site
├── CONTRIBUTING.md                 # Guía de contribución
└── SECURITY.md                     # Política de reporte responsable y seguridad
```

---

## Stack tecnológico

| Capa | Tecnologías |
| :--- | :--- |
| **Frontend Web** | React 19, Vite 8, Tailwind CSS 4, Motion 15, Lucide React, PostHog, PWA (Service Worker) |
| **Mapas 3D** | MapLibre GL 6, OpenFreeMap (`fiord` / `liberty`), Valhalla Pedestrian, OSRM |
| **App Android** | Capacitor 7 (`App`, `Geolocation`, `Haptics`, `SplashScreen`, `StatusBar`) + plugins Java/Kotlin propios |
| **Backend** | Node.js, Express 4, Mongoose 9, MongoDB Atlas |
| **Almacenamiento y Edge** | Cloudflare R2 (fotos de buses y avatares), Cloudflare Pages (`apk-gateway`), Cloudflare Workers (`monitor-worker`) |
| **Seguridad** | Helmet, HSTS, CSP diferenciada Web/Android, JWT, bcryptjs, `express-mongo-sanitize`, `express-rate-limit` |
| **Audio y medios** | `msedge-tts`, `sharp`, `ffmpeg-static` |
| **Infraestructura** | Render Blueprint (`rutaquilla-api` + `rutaquilla-web`) + Cloudflare |

---

## Inicio rápido

### Requisitos

- **Node.js** 18 o superior y **npm**
- Base de datos **MongoDB Atlas** (o instancia local)
- Para compilar Android: **JDK 21** y **Android SDK** (`client/android/keystore.properties` solo para firma release local)

### 1. Clonar e instalar dependencias

```bash
git clone https://github.com/Chopin-ops1/Ruta-Quilla.git
cd Ruta-Quilla
npm run install:all
```

### 2. Configurar variables de entorno

Copia la plantilla base y completa al menos `MONGO_URI` y `JWT_SECRET` (mínimo 32 caracteres aleatorios):

```bash
cp .env.example .env
```

Variables opcionales relevantes en `.env`:
- `ZOHO_EMAIL` / `ZOHO_PASSWORD`: verificación de correo y recuperación OTP.
- `GEOAPIFY_API_KEY`: geocodificación adicional en Colombia (si no se define, usa catálogo local + Photon + Nominatim).
- `VITE_GOOGLE_MAPS_API_KEY`: soporte opcional para Geocoding / Roads API.

### 3. Ejecutar en desarrollo

```bash
# Levanta servidor Express (puerto 5000) y cliente Vite (puerto 5173) en paralelo
npm run dev
```

La aplicación web quedará disponible en `http://localhost:5173`. Para promover una cuenta local a administrador (`NODE_ENV=development`), regístrala primero y ejecuta:

```bash
node server/data/setAdmin.js correo@ejemplo.com
```

### 4. Compilación de producción (Web y Android APK)

```bash
# Build Web (CSP estricta sin 'unsafe-inline' en scripts)
cd client
npm run build

# Build Android (CSP compatible con puente Capacitor WebView, sin APK anidado)
VITE_BUILD_TARGET=android npm run build
npx cap sync android
cd android
./gradlew assembleRelease
```

> El APK firmado se publica en **GitHub Releases** (asset `RutaQuilla.apk`) y **no** se copia a `client/public/downloads/`. Así se evita consumir el ancho de banda de Render y que un APK quede incrustado dentro del siguiente.

Consulta [client/README.md](client/README.md) para ver detalles específicos de los scripts del cliente y la firma Android.

---

## Referencia rápida de la API

<details>
<summary>Ver endpoints principales bajo <code>/api</code></summary>

| Grupo | Método y ruta | Acceso | Descripción |
| :--- | :--- | :--- | :--- |
| **Salud** | `GET /api/ping` · `GET /api/health` · `GET /api/health/monitor-summary` | Público / Secreto | Verificación de estado, keep-alive y resumen diario para el Worker de monitoreo |
| **Rutas** | `GET /api/routes` · `GET /api/routes/:id` | Público | Catálogo y detalle geométrico de rutas activas |
| **Rutas** | `GET /api/routes/nearby` · `POST /api/routes/navigate` | Público (rate-limited) | Búsqueda radial y planificador directo / con 1 transbordo |
| **Rutas** | `POST /api/routes/capture` | Autenticado | Envío de recorrido grabado por GPS para revisión |
| **Rutas** | `POST /api/routes/admin/create` · `PUT/PATCH/DELETE /api/routes/:id` | Admin | Gestión oficial de trazados y estado |
| **Mapas** | `GET /api/maps/public-config` · `GET /api/maps/geocode` · `GET /api/maps/reverse` | Público | Configuración pública, geocodificación y dirección inversa |
| **Mapas** | `GET /api/maps/transmetro-stops` · `GET /api/maps/road-safety` · `GET /api/maps/pois` | Público | Capas de paraderos oficiales, seguridad vial y POIs |
| **Mapas** | `GET /api/maps/risk-zones` · `POST /api/maps/risk-zones` | Público / Auth | Consulta y registro ciudadano de zonas de riesgo |
| **Usuarios** | `POST /api/users/register` · `login` · `google` · `verify` | Público (rate-limited) | Registro, inicio de sesión, OAuth Google y OTP |
| **Usuarios** | `GET /api/users/profile` · `DELETE /api/users/me` | Autenticado | Perfil y auto-eliminación definitiva de cuenta |
| **Comunidad** | `/api/reports/*` · `/api/community/*` · `/api/route-comments/*` | Público / Auth | Reportes viales en vivo, foro comunitario y comentarios rápidos por ruta con etiquetas, votos y respuestas |
| **Donaciones** | `/api/donations/*` | Público / Auth | Avisos y confirmación de aportes (Ko-fi, Nequi, Bre-B y Daviplata) |
| **Admin** | `/api/admin/*` | Admin + 2FA | Auditoría, usuarios, moderación, capturas y publicación |

</details>

---

## Despliegue

El archivo [render.yaml](render.yaml) define los dos servicios en Render:

1. **`rutaquilla-api`** (`server/`): Web Service Node.js con health check en `/api/ping`. Requiere `MONGO_URI`, `JWT_SECRET`, `JWT_EXPIRES_IN`, `NODE_ENV=production` y credenciales SMTP en el panel.
2. **`rutaquilla-web`** (`client/`): Static Site compilado en `client/dist` con cabeceras `X-Frame-Options`, `Permissions-Policy`, CSP estricta y reescritura SPA hacia `/index.html`.

Además, bajo `cloudflare/` se mantienen dos servicios Edge complementarios:

- **[`cloudflare/apk-gateway/`](cloudflare/apk-gateway/README.md)**: proxy en Cloudflare Pages (`app.rutaquilla.me`) que entrega `RutaQuilla.apk` directamente desde GitHub Releases con caché y soporte para descargas reanudables.
- **[`cloudflare/monitor-worker/`](cloudflare/monitor-worker/README.md)**: Worker 24/7 con Cron Triggers que verifica disponibilidad y headers de seguridad y envía alertas/resumen diario por Telegram.

---

## Contribución y seguridad

- Lee [CONTRIBUTING.md](CONTRIBUTING.md) antes de abrir un Pull Request; todo cambio funcional debe mantener paridad entre **Web escritorio**, **Web móvil**, **Android** e **iOS (PWA)**.
- Para reportar fallos o proponer mejoras usa las plantillas de [Issues](../../issues/new/choose).
- Si encuentras una vulnerabilidad de seguridad, revisa las instrucciones de reporte privado en [SECURITY.md](SECURITY.md).

---

## Licencia

Proyecto bajo licencia [MIT](LICENSE), desarrollado con fines educativos y de utilidad pública para mejorar la movilidad urbana en Barranquilla, Colombia.

<br />

<div align="center">

<img src=".github/assets/pumarejo-footer.png" alt="Puente Pumarejo nocturno — Movilidad abierta para Barranquilla" width="100%" />

</div>

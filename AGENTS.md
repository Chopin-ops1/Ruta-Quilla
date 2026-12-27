---
description: Reglas permanentes de RutaQuilla sobre paridad multiplataforma (Web escritorio, Web móvil, Android e iOS PWA), redacción de novedades orientadas únicamente al usuario final y referencia a la regla de lanzamiento en Ko-fi.
---

# Reglas del Proyecto — RutaQuilla

## 1. Paridad Multiplataforma Obligatoria
Cada cambio, corrección o nueva funcionalidad debe verificarse y reflejarse de forma coherente en todas las superficies del proyecto:
- **Web escritorio** (vista desktop).
- **Web móvil** (diseño responsive / navegador celular).
- **Aplicación Android** (Capacitor + WebView nativo).
- **iOS (PWA en Pantalla de Inicio desde Safari)** (rama de trabajo `feat/ios-pwa`, sin App Store).

Al preparar una nueva versión o deploy completo:
1. Mantener sincronizada la versión (`versionName` y `androidVersionCode`) en:
   - `client/src/config/appVersion.js`
   - `client/android/app/build.gradle`
   - `server/models/SystemConfigModel.js`
2. Compilar el frontend (`cd client && npm run build`), sincronizar Android (`npx cap sync android`), generar el APK firmado de producción (`assembleRelease`) y publicarlo como asset `RutaQuilla.apk` en **GitHub Releases** (nunca copiarlo a `client/public/downloads/`, para no consumir el ancho de banda de Render ni incrustar un APK dentro de otro).
3. Verificar los requisitos de **iOS (PWA)** en cada despliegue:
   - Revisar y subir las versiones de caché (`SHELL_CACHE`, `API_CACHE`, `ASSETS_CACHE`) en `client/public/sw.js` cuando cambie el shell o los activos base, para que los usuarios en iPhone reciban el aviso de actualización (`PWAUpdateBanner`) sin quedar con versiones viejas.
   - Comprobar que cualquier nuevo modal, barra o vista respete `env(safe-area-inset-top/bottom)`, use `100dvh`, inputs con `font-size >= 16px` en pantallas táctiles y mantenga `theme-color` sincronizado con tema claro/oscuro.
   - Mantener alineados `client/public/apple-touch-icon.png` (180×180 fondo sólido `#0D1014`), `IOSAppInviteBanner.jsx` e `IOSInstallGuideModal.jsx` cuando cambie el diseño o flujo de navegación.

## 2. Novedades de la App Exclusivamente para el Usuario Final
Las notas de versión visibles al público (`DEFAULT_RELEASE_NOTES` en `client/src/config/appVersion.js` y `DEFAULT_APP_RELEASE` / `appRelease` en `server/models/SystemConfigModel.js`) deben redactarse **únicamente** pensando en el pasajero:
- Incluir solo mejoras, funciones o correcciones perceptibles y útiles para quien usa la app para consultar rutas o viajar.
- **Nunca** incluir cambios de uso interno o administrativo no dirigidos al público: mejoras del panel Admin, nuevas métricas/telemetría privada, herramientas de moderación, flujos internos de marketing, ajustes de seguridad internos o detalles técnicos/de infraestructura sin impacto directo visible para el usuario.

## 3. Lanzamientos y Ko-fi
Al publicar una nueva versión visible, seguir la regla `.agents/rules/kofi-release.md` (post y piezas visuales de Ko-fi).

## 4. Mapa de Arquitectura
- `client/`: Frontend React 19 + Vite 8 + MapLibre GL 6, capa PWA para iOS (`public/manifest.webmanifest`, `public/sw.js`, `public/apple-touch-icon.png`, `IOSAppInviteBanner`, `IOSInstallGuideModal`, `PWAUpdateBanner`) y proyecto nativo Android (`client/android/`, Capacitor 7).
- `server/`: API REST Express 4 + Mongoose 9 (MongoDB Atlas), Helmet/CSP, rate limits, trip planner y Edge-TTS.
- `cloudflare/apk-gateway/`: Worker (`_worker.js`) en `app.rutaquilla.me` que sirve `RutaQuilla.apk` desde GitHub Releases sin redirecciones externas.
- `promo-video/`: Recursos y proyecto de video promocional.

## 5. Verificación (PowerShell 5.1)
Ejecutar desde la raíz del repo sin `&&`/`||`:
- `npm --prefix client run build` — build de producción del frontend Web.
- `npm --prefix client run lint` — validación de lint del cliente.
- `Set-Location client; npx cap sync android` — sincronización del bundle hacia Android.

## 6. Automatizaciones y Guardrails
- `.agents/skills/`: skills del proyecto (incluye `rutaquilla-healthcheck` para monitoreo diario de producción).
- `.agents/hooks.json`: hook determinista `rutaquilla-safety-gate` (`PreToolUse` sobre `run_command`) respaldado por `.agents/hooks/safety-gate.ps1`.

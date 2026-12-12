---
description: Reglas permanentes de RutaQuilla sobre paridad multiplataforma (Web escritorio, Web móvil y Android) y redacción de novedades orientadas únicamente al usuario final.
---

# Reglas del Proyecto — RutaQuilla

## 1. Paridad Multiplataforma Obligatoria
Cada cambio, corrección o nueva funcionalidad debe verificarse y reflejarse de forma coherente en todas las superficies del proyecto:
- **Web escritorio** (vista desktop).
- **Web móvil** (diseño responsive / navegador celular).
- **Aplicación Android** (Capacitor + WebView nativo).

Al preparar una nueva versión o deploy completo:
1. Mantener sincronizada la versión (`versionName` y `androidVersionCode`) en:
   - `client/src/config/appVersion.js`
   - `client/android/app/build.gradle`
   - `server/models/SystemConfigModel.js`
2. Compilar el frontend (`cd client && npm run build`), sincronizar Android (`npx cap sync android`), generar el APK firmado de producción (`assembleRelease`) y actualizar `client/public/downloads/RutaQuilla.apk` (recompilando `client` si aplica para mantener `dist` al día).

## 2. Novedades de la App Exclusivamente para el Usuario Final
Las notas de versión visibles al público (`DEFAULT_RELEASE_NOTES` en `client/src/config/appVersion.js` y `DEFAULT_APP_RELEASE` / `appRelease` en `server/models/SystemConfigModel.js`) deben redactarse **únicamente** pensando en el pasajero:
- Incluir solo mejoras, funciones o correcciones perceptibles y útiles para quien usa la app para consultar rutas o viajar.
- **Nunca** incluir cambios de uso interno o administrativo no dirigidos al público: mejoras del panel Admin, nuevas métricas/telemetría privada, herramientas de moderación, flujos internos de marketing, ajustes de seguridad internos o detalles técnicos/de infraestructura sin impacto directo visible para el usuario.

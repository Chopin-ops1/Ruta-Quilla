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
2. Compilar el frontend (`cd client && npm run build`), sincronizar Android (`npx cap sync android`), generar el APK firmado de producción (`assembleRelease`) y publicarlo como asset `RutaQuilla.apk` en **GitHub Releases** (nunca copiarlo a `client/public/downloads/`, para no consumir el ancho de banda de Render ni incrustar un APK dentro de otro).

## 2. Novedades de la App Exclusivamente para el Usuario Final
Las notas de versión visibles al público (`DEFAULT_RELEASE_NOTES` en `client/src/config/appVersion.js` y `DEFAULT_APP_RELEASE` / `appRelease` en `server/models/SystemConfigModel.js`) deben redactarse **únicamente** pensando en el pasajero:
- Incluir solo mejoras, funciones o correcciones perceptibles y útiles para quien usa la app para consultar rutas o viajar.
- **Nunca** incluir cambios de uso interno o administrativo no dirigidos al público: mejoras del panel Admin, nuevas métricas/telemetría privada, herramientas de moderación, flujos internos de marketing, ajustes de seguridad internos o detalles técnicos/de infraestructura sin impacto directo visible para el usuario.

## 3. Actualización Obligatoria en Ko-fi en Cada Lanzamiento
Cada vez que se publique una nueva versión o actualización visible de RutaQuilla:
1. Generar el texto completo del post de Ko-fi (título, resumen, lista de mejoras orientada únicamente al pasajero según la Regla 2, enlaces a `https://rutaquilla.me` y descarga Android `https://rutaquilla.me/downloads/RutaQuilla.apk`, y nota de **Impulsores Quilla** / activación automática de Quilla-Pass usando el mismo correo en Ko-fi).
2. Generar las piezas visuales acordes a los cambios de esa versión: **portada editorial PNG (`1200×675`)** y **animación GIF/MP4 (`960×540`)** usando `server/services/kofiReleaseService.js` (también disponibles en **Admin → Marketing**).
3. Abrir Ko-fi (`https://ko-fi.com/manage/posts`) en el navegador para cargar la imagen/animación y publicar el post de actualización (o entregar el kit listo si requiere inicio de sesión del administrador).

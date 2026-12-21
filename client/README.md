# Cliente Web y Android — RutaQuilla

Aplicación cliente construida con **React 19**, **Vite 8**, **Tailwind CSS 4**, **MapLibre GL 6**, **Motion 15** y **Capacitor 7** para Web escritorio, Web móvil y Android.

## Scripts principales

Desde `client/`:

| Comando | Uso |
| :--- | :--- |
| `npm run dev` | Servidor de desarrollo Vite en `http://localhost:5173` con proxy a `/api` |
| `npm run build` | Compilación de producción Web en `client/dist/` con CSP estricta |
| `npx eslint src/` | Revisión estática sobre el código fuente |
| `npx cap sync android` | Sincronización de `client/dist/` y configuración con el proyecto nativo Android |

## Compilación diferenciada: Web vs. Android

El plugin `rutaquillaCspPlugin` definido en [vite.config.js](vite.config.js) inyecta una meta etiqueta `Content-Security-Policy` distinta según la plataforma destino:

1. **Web (`npm run build`):** mantiene `script-src 'self'` sin `'unsafe-inline'`.
2. **Android (`VITE_BUILD_TARGET=android npm run build`):** habilita `'unsafe-inline'` en `script-src` para la inicialización del puente WebView de Capacitor.

### Flujo completo de compilación Android (APK firmado)

```bash
# 1. Compilar assets para Android y sincronizar
cd client
VITE_BUILD_TARGET=android npm run build
npx cap sync android

# 2. El APK web no se guarda en client/public/downloads; el plugin de Vite
#    también elimina dist/downloads en builds con VITE_BUILD_TARGET=android
#    para impedir que un APK quede incrustado dentro del siguiente.

# 3. Compilar release firmada con JDK 21 (requiere client/android/keystore.properties)
cd android
./gradlew assembleRelease
```

El artefacto firmado queda en `client/android/app/build/outputs/apk/release/app-release.apk`. Se publica como asset `RutaQuilla.apk` en **GitHub Releases** del repositorio; no se copia a `client/public/downloads/` para no consumir ancho de banda de Render ni incrustar un APK dentro de otro. El enlace público `https://rutaquilla.me/downloads/RutaQuilla.apk` redirige al gateway `https://app.rutaquilla.me/downloads/RutaQuilla.apk`, que entrega el APK directo desde la última versión publicada (y también expone `/downloads/RutaQuilla-X.Y.Z.apk` para cada versión publicada).

## Variables de entorno

El cliente lee `.env` desde la raíz del repositorio (`envDir: '..'`):

- `VITE_API_URL`: URL base del backend en producción (en desarrollo local se proxifica `/api` a `http://localhost:5000`).
- `VITE_GOOGLE_MAPS_API_KEY`: clave opcional para enriquecimiento con Google Maps APIs.

## Estructura clave

- `src/components/`: vistas y componentes (`MapComponent.jsx`, `LiveNavigation.jsx`, `RouteResultBar.jsx`, `RouteNavigator.jsx`, `Sidebar.jsx`, `OnboardingTour.jsx`, `HeroVideoBanner.jsx`, `TransitSplashLoader.jsx`, `RouteSearchScanner.jsx`, `AdminPanel.jsx`).
- `src/services/`: clientes HTTP (`api.js`), ruteo peatonal/geocoding (`routingService.js`) y GPS híbrido Web/Android (`gpsService.js`).
- `src/config/appVersion.js`: versión local y notas de lanzamiento visibles para pasajeros.
- `android/app/src/main/java/me/rutaquilla/app/`: plugins nativos (`NativeGoogleAuthPlugin`, `NativeLocationPlugin`, `NativeUpdaterPlugin`, `LocationCaptureService`).

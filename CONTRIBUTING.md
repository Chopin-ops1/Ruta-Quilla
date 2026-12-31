# Guía de contribución — RutaQuilla

Gracias por contribuir a mejorar la información y navegación del transporte público en Barranquilla y su área metropolitana.

## Flujo de trabajo

1. Haz un fork del repositorio y crea una rama descriptiva desde `master`:
   - `feat/<tema>` para nuevas funcionalidades
   - `fix/<tema>` para correcciones
   - `docs/<tema>` para documentación
2. Instala dependencias desde la raíz con `npm run install:all` y configura `.env` tomando como base `.env.example`.

## Estándares obligatorios

### 1. Paridad multiplataforma
Todo cambio visual o funcional debe verificarse de forma coherente en las cuatro superficies:
- **Web escritorio** (vista completa con barra lateral).
- **Web móvil** (pantallas estrechas desde `360 px` en adelante).
- **App Android** (Capacitor + WebView nativo, respetando `env(safe-area-inset-*)`).
- **iOS (PWA en Pantalla de Inicio desde Safari)** (Service Worker, `safe-area`, `100dvh` y tema sincronizado).

### 2. Sistema de Diseño v4 (*Señalética de tránsito caribeña*)
- Utiliza siempre los tokens semánticos CSS en [client/src/index.css](client/src/index.css) (`--brand`, `--fare-fg`, `--mangle`, `--carnaval`, `--caribe`, `--bg-card`, `--bg-surface`, `--text-primary`).
- Verifica contraste legible tanto en tema oscuro (**Noche de malecón**) como en tema claro (**Arena**), especialmente en precios y distintivos amarillos (`var(--fare-fg)` sobre fondos claros).
- Respeta `prefers-reduced-motion` en animaciones.

### 3. Notas de versión orientadas al usuario
Cuando un cambio forme parte de una nueva versión pública (`appVersion.js`, `build.gradle` y `SystemConfigModel.js`), las novedades visibles deben redactarse pensando únicamente en el pasajero, evitando detalles técnicos o administrativos internos.

### 4. Seguridad y archivos locales
- Nunca incluyas en commits archivos `.env`, llaves `.jks`, `keystore.properties`, `local.properties` ni copias temporales.
- Verifica el código cliente antes de abrir el Pull Request:

```bash
cd client
npx eslint src/<archivos-modificados>
npm run build
```

## Convención de commits

Se recomienda el formato Conventional Commits:
- `feat(nav): ...`
- `fix(map): ...`
- `docs(readme): ...`
- `security(api): ...`

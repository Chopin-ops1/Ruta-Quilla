# Política de seguridad — RutaQuilla

## Reporte responsable de vulnerabilidades

Si detectas una vulnerabilidad de seguridad en la aplicación web, el servidor API o la aplicación Android de **RutaQuilla**, por favor **no abras un issue público** ni publiques pruebas de concepto antes de coordinar su mitigación.

### Cómo reportar
1. Utiliza **GitHub Security Advisories** desde la pestaña **Security** del repositorio (`Report a vulnerability`), o contacta directamente al mantenedor a través del perfil de GitHub `@Chopin-ops1`.
2. Incluye:
   - Descripción clara del componente afectado (Web, API o APK Android).
   - Pasos exactos para reproducir el problema.
   - Impacto estimado y, si aplica, sugerencia de mitigación.

Intentaremos confirmar la recepción lo antes posible y priorizar la corrección según su severidad.

## Alcance de seguridad implementado

- **Autenticación y sesiones:** contraseñas con `bcryptjs`, tokens JWT firmados y verificación OTP por correo electrónico; acceso administrativo con verificación en dos pasos (`adminLogin2FA`).
- **Protección API:** cabeceras estrictas con `helmet` + HSTS en producción, `express-mongo-sanitize`, protección frente a polución de parámetros y `express-rate-limit` granular por endpoint crítico.
- **Content Security Policy (CSP):** política estricta en Web (`script-src 'self'` sin `'unsafe-inline'`) y configuración específica controlada en build Android WebView (`VITE_BUILD_TARGET=android`).
- **Privacidad y datos personales:** cumplimiento de la Ley 1581 de 2012 con políticas explícitas, control de almacenamiento local y flujo de auto-eliminación definitiva de cuenta (`DELETE /api/users/me`).
- **Integridad de releases Android:** APK oficial compilado con R8/ProGuard y firmado con keystore privado fuera del control de versiones; el actualizador nativo restringe descargas únicamente a dominios autorizados bajo HTTPS.

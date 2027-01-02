# Política de seguridad — RutaQuilla

## Reporte responsable de vulnerabilidades

Si detectas una vulnerabilidad de seguridad en la aplicación web, el servidor API o la aplicación Android de **RutaQuilla**, por favor **no abras un issue público** ni publiques pruebas de concepto antes de coordinar su mitigación.

### Cómo reportar
1. Utiliza **GitHub Security Advisories** desde la pestaña **Security** del repositorio (`Report a vulnerability`), o contacta al canal oficial de privacidad y seguridad en `privacidad@rutaquilla.me` (también disponible vía el perfil de GitHub `@Chopin-ops1`).
2. Incluye:
   - Descripción clara del componente afectado (Web, API o APK Android).
   - Pasos exactos para reproducir el problema.
   - Impacto estimado y, si aplica, sugerencia de mitigación.

Intentaremos confirmar la recepción lo antes posible y priorizar la corrección según su severidad.

## Protocolo de gestión de incidentes y notificación de filtraciones (Ley 1581 / SIC Colombia)

En caso de confirmarse una violación de los códigos de seguridad o incidente que comprometa datos personales:

1. **Contención inmediata:** revocación de tokens/credenciales afectadas, aislamiento o bloqueo del vector de ataque y preservación de registros de auditoría.
2. **Evaluación de impacto:** identificación de las categorías de datos, alcance temporal y titulares potencialmente afectados.
3. **Notificación a la SIC:** reporte formal del incidente ante la **Superintendencia de Industria y Comercio (SIC)** de Colombia dentro de un plazo máximo de **15 días hábiles** contados desde su detección.
4. **Comunicación a titulares:** aviso directo a los usuarios afectados informando la naturaleza del incidente, las medidas adoptadas y las recomendaciones de protección.
5. **Remediación y cierre:** despliegue de parches, endurecimiento de controles y revisión post-incidente. Canal oficial: `privacidad@rutaquilla.me`.

## Alcance de seguridad implementado

- **Autenticación y sesiones:** contraseñas con `bcryptjs`, tokens JWT firmados, verificación OTP por correo electrónico con **bloqueo tras 5 intentos fallidos** y acceso administrativo con verificación en dos pasos (`adminLogin2FA`).
- **Protección API y anti-scraping:** cabeceras estrictas con `helmet` + HSTS en producción, `express-mongo-sanitize`, protección frente a polución de parámetros, resolución segura de IP mediante `TRUSTED_PROXIES`, `express-rate-limit` granular por endpoint crítico y medidas anti-scraping.
- **Content Security Policy (CSP):** política estricta en Web (`script-src 'self'` sin `'unsafe-inline'`), páginas legales estáticas con CSP restrictivo (`default-src 'none'`, cero scripts inline) y configuración específica controlada en build Android WebView (`VITE_BUILD_TARGET=android`).
- **Aislamiento de caché PWA (`sw.js`):** el Service Worker cachea únicamente recursos estáticos públicos y consultas GET no autenticadas; omite explícitamente cualquier petición con encabezado `Authorization`.
- **Privacidad y datos personales:** cumplimiento de la Ley 1581 de 2012 con políticas explícitas, control de almacenamiento local, descarga de datos en JSON y flujo de auto-eliminación definitiva de cuenta (`DELETE /api/users/me`).
- **Integridad de releases Android:** APK oficial compilado con R8/ProGuard y firmado con keystore privado fuera del control de versiones; el actualizador nativo restringe descargas únicamente a dominios autorizados bajo HTTPS.

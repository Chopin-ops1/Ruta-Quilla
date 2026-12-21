# RutaQuilla · APK Gateway (`app.rutaquilla.me`)

Proxy de Cloudflare Pages que entrega el APK de RutaQuilla directamente desde
`https://app.rutaquilla.me/downloads/...` con HTTP 200 (sin redirecciones a
GitHub). El binario sigue publicado en GitHub Releases; Pages solo lo transmite.

## Rutas

| Ruta | Origen |
| --- | --- |
| `/downloads/RutaQuilla.apk` | Última release de GitHub (`releases/latest`) |
| `/downloads/RutaQuilla-2.9.5.apk` | Release con tag `android-v2.9.5`, asset `RutaQuilla.apk` |

## Características

- **Caché en el Edge (`caches.default`)**: almacena en caché de Cloudflare las descargas completas (`GET` sin `Range`) para acelerar la entrega y reducir peticiones repetidas a GitHub Releases.
- **Descargas reanudables (`Range` / `206 Partial Content`)**: expone `Accept-Ranges: bytes` y reenvía solicitudes parciales al origen para que usuarios en redes móviles inestables no pierdan el progreso.

## Por qué existe

Las instalaciones antiguas de Android (v2.9.4 y anteriores) solo permiten
descargar actualizaciones desde `rutaquilla.me`, `www.rutaquilla.me` y
`app.rutaquilla.me`, y rechazan redirecciones a otros dominios. Servir el APK
directamente desde `app.rutaquilla.me` mantiene el flujo normal de
actualización dentro de la app sin reinstalaciones manuales.

## Requisitos de DNS

El subdominio `app.rutaquilla.me` se conecta con un registro CNAME en el
proveedor de DNS (Namecheap):

| Tipo | Host | Valor |
| --- | --- | --- |
| CNAME | `app` | `rutaquilla-apk.pages.dev` |

No hace falta mover los nameservers de `rutaquilla.me` a Cloudflare.

## Deploy

```bash
npx wrangler@3 pages deploy cloudflare/apk-gateway --project-name rutaquilla-apk
```

Cada versión nueva solo requiere publicar la release `android-vX.Y.Z` en
GitHub Releases con el asset `RutaQuilla.apk`; el gateway la sirve
automáticamente en `/downloads/RutaQuilla-X.Y.Z.apk`.

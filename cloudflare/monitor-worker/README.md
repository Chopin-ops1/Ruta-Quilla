# RutaQuilla · Monitor Externo 24/7 (`cloudflare/monitor-worker`)

Worker gratuito de Cloudflare con Cron Triggers que vigila RutaQuilla aunque tu PC esté apagado:

- **Cada 10 min (`*/10 * * * *`)**: revisa `https://rutaquilla.me`, `https://ruta-quilla2.onrender.com/api/ping` (con 1 reintento por *cold start*) y `https://app.rutaquilla.me/healthz`. **Solo manda Telegram si detecta un fallo** o falta algún header de seguridad crítico.
- **Todos los días 8:00 AM Colombia (`0 13 * * *`)**: envía el resumen diario completo a Telegram usando `/api/health/monitor-summary`.

## Configuración paso a paso (5 min)

### 1. Crear tu bot de Telegram
1. Abre Telegram y busca **`@BotFather`**.
2. Envía `/newbot`, elige un nombre y un usuario (ej. `rutaquilla_alerts_bot`).
3. Copia el **`TELEGRAM_BOT_TOKEN`** que te entrega.
4. Envíale un mensaje cualquiera (ej. `hola`) a tu nuevo bot.
5. Abre en el navegador:
   `https://api.telegram.org/bot<TU_TOKEN>/getUpdates`
   y copia el número de `chat.id` → ese es tu **`TELEGRAM_CHAT_ID`**.

### 2. Generar tu `MONITOR_SECRET`
En PowerShell:
```powershell
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

### 3. Configurar las 3 variables en Render (`rutaquilla-api`)
En el dashboard de Render → **Environment**, agrega:
- `TELEGRAM_BOT_TOKEN`
- `TELEGRAM_CHAT_ID`
- `MONITOR_SECRET`

(Opcional: también puedes ajustar `MONITOR_RAM_WARN_MB`, `MONITOR_CPU_WARN_PCT`, `MONITOR_LAG_WARN_MS`, `TELEGRAM_ALERT_COOLDOWN_MS` o `TELEGRAM_NOTIFY_BOOT=false`.)

### 4. Desplegar el Cloudflare Worker
Desde la raíz de `Ruta-Quilla`:
```powershell
cd cloudflare\monitor-worker
npx wrangler login
npx wrangler secret put TELEGRAM_BOT_TOKEN
npx wrangler secret put TELEGRAM_CHAT_ID
npx wrangler secret put MONITOR_SECRET
npx wrangler deploy
```

### 5. Probar manualmente (opcional)
```powershell
$headers = @{ "x-monitor-secret" = "<TU_MONITOR_SECRET>" }
Invoke-RestMethod -Uri "https://rutaquilla-monitor.<tu-subdominio>.workers.dev/run-daily" -Headers $headers
```
Esto enviará el resumen diario inmediatamente a tu Telegram.

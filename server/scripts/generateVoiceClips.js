/**
 * Genera los clips estáticos MP3 de la voz colombiana Salomé (es-CO-SalomeNeural)
 * en client/public/audio/voice/ para reproducción con 0 ms de latencia y sin red.
 */

const fs = require('fs');
const path = require('path');
const { synthesizeColombianVoice } = require('../services/ttsService');

const OUT_DIR = path.resolve(__dirname, '..', '..', 'client', 'public', 'audio', 'voice');

const CLIPS = {
  alight_1000: 'Tu parada está a un kilómetro. Ve preparándote.',
  alight_400: 'En 400 metros te bajas. Ve acercándote a la puerta.',
  alight_150: 'Solicita la parada ahora. Toca el timbre o avisa al conductor.',
  missed_stop: 'Te pasaste de tu parada. Bájate lo antes posible.',
  alighted: 'Bajaste del bus. Sigue las indicaciones hasta tu destino.',
  arrived: 'Has llegado a tu destino. Que tengas un excelente día.',
  waiting_bus: 'Llegaste al punto de abordaje. Espera tu bus.',
  boarded: 'Viaje iniciado. Te avisaré con tiempo antes de bajarte.',
  rerouting: 'Recalculando tu ruta a pie.',
  turn_left: 'Gira a la izquierda.',
  turn_right: 'Gira a la derecha.',
  go_straight: 'Continúa recto.',
  voice_test: 'Hola, soy Salomé, tu guía de voz colombiana en RutaQuilla. Te avisaré a tiempo dónde bajarte y cómo llegar a tu destino.',
};

async function main() {
  fs.mkdirSync(OUT_DIR, { recursive: true });
  for (const [key, text] of Object.entries(CLIPS)) {
    const filePath = path.join(OUT_DIR, `${key}.mp3`);
    const buf = await synthesizeColombianVoice(text);
    fs.writeFileSync(filePath, buf);
    console.log(`Generated ${key}.mp3 (${buf.length} bytes)`);
  }
}

main().catch((err) => {
  console.error('Error generating voice clips:', err);
  process.exit(1);
});

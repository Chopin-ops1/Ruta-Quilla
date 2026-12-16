/**
 * Genera los clips estáticos MP3 de alta calidad (96 kbps) para las voces
 * colombianas naturales de RutaQuilla:
 * - ximena (default en /audio/voice/*.mp3)
 * - gonzalo (/audio/voice/gonzalo/*.mp3)
 * - salome (/audio/voice/salome/*.mp3)
 */

const fs = require('fs');
const path = require('path');
const { synthesizeColombianVoice } = require('../services/ttsService');

const BASE_OUT_DIR = path.resolve(__dirname, '..', '..', 'client', 'public', 'audio', 'voice');

const BASE_CLIPS = {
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
  corridor_alert: 'Atención, hay una novedad reportada más adelante en tu ruta. Revisa el aviso en pantalla.',
};

const VOICE_TESTS = {
  ximena: 'Hola, soy Ximena, tu guía de voz colombiana en RutaQuilla. Te avisaré a tiempo dónde bajarte y cómo llegar a tu destino.',
  gonzalo: 'Hola, soy Gonzalo, tu guía de voz colombiana en RutaQuilla. Te avisaré a tiempo dónde bajarte y cómo llegar a tu destino.',
  salome: 'Hola, soy Salomé, tu guía de voz colombiana en RutaQuilla. Te avisaré a tiempo dónde bajarte y cómo llegar a tu destino.',
};

const TARGET_PROFILES = [
  { id: 'ximena', dir: BASE_OUT_DIR },
  { id: 'gonzalo', dir: path.join(BASE_OUT_DIR, 'gonzalo') },
  { id: 'salome', dir: path.join(BASE_OUT_DIR, 'salome') },
];

async function main() {
  for (const profile of TARGET_PROFILES) {
    fs.mkdirSync(profile.dir, { recursive: true });
    const clips = {
      ...BASE_CLIPS,
      voice_test: VOICE_TESTS[profile.id],
    };

    for (const [key, text] of Object.entries(clips)) {
      const filePath = path.join(profile.dir, `${key}.mp3`);
      const buf = await synthesizeColombianVoice(text, profile.id);
      fs.writeFileSync(filePath, buf);
      console.log(`[${profile.id}] Generated ${key}.mp3 (${buf.length} bytes)`);
    }
  }
}

main().catch((err) => {
  console.error('Error generating voice clips:', err);
  process.exit(1);
});

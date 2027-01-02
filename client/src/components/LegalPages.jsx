/**
 * ============================================
 * RutaQuilla - Páginas Legales (Colombia)
 * ============================================
 *
 * Modal fullscreen con Política de Privacidad, Términos / Reembolsos
 * y Política de Cookies y Almacenamiento Local conforme a la legislación
 * colombiana vigente:
 * - Constitución Política de Colombia (Art. 15 y 20)
 * - Ley 1581 de 2012 y Decreto 1377 de 2013 (Decreto Único 1074 de 2015)
 * - Ley 1266 de 2008, Ley 1273 de 2009, Ley 2300 de 2023
 * - Ley 1480 de 2011 (Estatuto del Consumidor, Retracto y Reversión)
 * - Ley 527 de 1999, Ley 23 de 1982, Decisión Andina 351/486 y Ley 769 de 2002
 * - Google API Services User Data Policy (Limited Use)
 */

import { useState, useEffect } from 'react';
import { X, Shield, FileText, Cookie, Scale, Check } from 'lucide-react';
import { isAnalyticsOptedOut, setStorageConsent } from '../utils/privacyConsent';
import { fxTap } from '../utils/soundAndHaptics';

function PrivacyContent() {
  return (
    <div className="rq-legal-prose" style={{ lineHeight: 1.75, color: 'var(--text-secondary)' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 24 }}>
        <div
          style={{
            width: 42,
            height: 42,
            borderRadius: 12,
            background: 'rgba(59, 139, 240, 0.12)',
            border: '1px solid rgba(59, 139, 240, 0.28)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            color: 'var(--caribe)',
            flexShrink: 0,
          }}
        >
          <Shield size={20} />
        </div>
        <div>
          <h2
            id="rq-legal-modal-title"
            className="font-display"
            style={{
              fontSize: 20,
              fontWeight: 800,
              color: 'var(--text-primary)',
              margin: 0,
              letterSpacing: '-0.02em',
            }}
          >
            Política de Privacidad y Tratamiento de Datos
          </h2>
          <p style={{ fontSize: 12, color: 'var(--text-muted)', margin: '2px 0 0' }}>
            Última actualización: 2 de enero de 2027 · Versión 2027-01-02 · Barranquilla, Colombia
          </p>
        </div>
      </div>

      <Section title="1. Responsable del Tratamiento y Canales de Atención">
        <p>
          <strong>RutaQuilla</strong> (<span style={{ color: 'var(--caribe)' }}>https://rutaquilla.me</span>)
          es una iniciativa tecnológica ciudadana e independiente (web, PWA y aplicación oficial Android) para consultar
          rutas de transporte público en Barranquilla y su área metropolitana.
        </p>
        <p>
          El responsable del tratamiento de datos personales es el proyecto titular <strong>RutaQuilla</strong>, con
          domicilio en Barranquilla, Atlántico, Colombia. Canal oficial exclusivo para consultas, reclamos (PQRS),
          derechos de Habeas Data y asuntos legales:{' '}
          <strong style={{ color: 'var(--caribe)' }}>privacidad@rutaquilla.me</strong>.
        </p>
      </Section>

      <Section title="2. Marco Legal Colombiano Aplicable">
        <p>El tratamiento de datos personales en RutaQuilla se rige íntegramente por la legislación de la República de Colombia:</p>
        <ul>
          <li><strong>Artículo 15 de la Constitución Política de Colombia:</strong> derecho fundamental a la intimidad y al Habeas Data.</li>
          <li><strong>Ley Estatutaria 1581 de 2012</strong> y sus decretos reglamentarios (<strong>Decreto 1377 de 2013</strong> compilado en el <strong>Decreto Único 1074 de 2015</strong>): Régimen General de Protección de Datos Personales bajo vigilancia de la Superintendencia de Industria y Comercio (<strong>SIC</strong>).</li>
          <li><strong>Ley 1266 de 2008:</strong> principios generales de administración y veracidad de datos.</li>
          <li><strong>Ley 1273 de 2009:</strong> protección de la información y prevención de delitos informáticos.</li>
          <li><strong>Ley 2300 de 2023 («Dejen de fregar»):</strong> respeto estricto a los canales autorizados de contacto sin envíos comerciales no solicitados.</li>
        </ul>
      </Section>

      <Section title="3. Datos Personales que Recopilamos (Minimización)">
        <p>Aplicamos el principio de minimización de datos y solicitamos únicamente lo indispensable:</p>
        <ul>
          <li>
            <strong>Registro tradicional:</strong> nombre, correo electrónico, contraseña almacenada mediante hash criptográfico irreversible (<strong>bcrypt</strong>) y registro electrónico trazable de la autorización independiente de Términos y Política de Privacidad (fecha, hora, dirección IP, superficie, método y versión vigente, conforme al Art. 8 del Decreto 1377 de 2013 y vigilancia de la SIC).
          </li>
          <li>
            <strong>Inicio de sesión con Google (OAuth 2.0):</strong> solicitamos únicamente los alcances básicos (<code>openid</code>, <code>userinfo.email</code>, <code>userinfo.profile</code>) para nombre, correo verificado y foto opcional. RutaQuilla cumple la <strong>Google API Services User Data Policy (Limited Use)</strong> y jamás vende ni usa estos datos para publicidad.
          </li>
          <li>
            <strong>Ubicación geográfica (GPS):</strong> la app web y Android acceden a tu ubicación solo cuando presionas <em>Mi Ubicación</em>, buscas rutas desde tu punto actual o activas voluntariamente una <em>Captura GPS</em> (en Android incluye segundo plano únicamente mientras dure la grabación iniciada por ti). Las búsquedas puntuales no se guardan como historial personal.
          </li>
          <li>
            <strong>Aportes comunitarios:</strong> reportes de incidencias, zonas de riesgo, recorridos GPS enviados a revisión, mensajes en el foro ciudadano, <strong>comentarios rápidos por ruta</strong> (<code>v2.11.0</code>: <em>Dato útil</em>, <em>Ojo</em>, <em>Parche</em>) y puntaje Quilla XP.
          </li>
          <li>
            <strong>Avatar de perfil:</strong> si eliges subir una foto propia, la comprimimos y almacenamos de forma segura en <strong>Cloudflare R2</strong>; puedes reemplazarla o eliminar tu cuenta en cualquier momento.
          </li>
          <li>
            <strong>Seguridad y métricas anónimas:</strong> dirección IP temporal para protección anti-bot/anti-DDoS (Cloudflare Turnstile y limitación de tasa) y métricas técnicas anónimas de disponibilidad (sin perfiles publicitarios y desactivables desde la pestaña <em>Cookies y Datos</em>).
          </li>
        </ul>
      </Section>

      <Section title="4. Base Legal del Tratamiento">
        <ul>
          <li>
            <strong>Autorización previa, expresa e informada (Art. 9, Ley 1581 de 2012):</strong> para crear y administrar tu cuenta, gestionar tu perfil y avatar, publicar aportes comunitarios y (solo mediante <em>opt-in</em> explícito) habilitar métricas anónimas de uso en PostHog.
          </li>
          <li>
            <strong>Seguridad informática y prevención de delitos (Ley 1273 de 2009):</strong> tratamiento estrictamente técnico de IP temporal, encabezados de integridad, registros de auditoría y limitación de tasa para proteger el servicio contra fraude, bots y ataques DDoS.
          </li>
        </ul>
      </Section>

      <Section title="5. Comunicaciones Transaccionales y Cero Spam Comercial (Ley 2300 de 2023)">
        <p>
          Conforme a la <strong>Ley 2300 de 2023</strong> («Dejen de fregar»), utilizamos tu correo electrónico
          <strong> exclusivamente para comunicaciones transaccionales esenciales</strong>: códigos OTP de verificación,
          recuperación de contraseña, alertas 2FA y notificaciones de seguridad o respuesta a solicitudes ARCO.
          <strong> Jamás enviamos marketing comercial, boletines promocionales ni cedemos tu correo a terceros</strong>{' '}
          sin una autorización <em>opt-in</em> separada y revocable.
        </p>
      </Section>

      <Section title="6. Plazos de Retención y Supresión Automática">
        <ul>
          <li><strong>Cuentas activas:</strong> mientras mantengas la cuenta vigente y hasta que ejerzas tu derecho de supresión.</li>
          <li><strong>Cuentas no verificadas abandonadas:</strong> eliminación automática tras <strong>7 días</strong> sin confirmar el código OTP.</li>
          <li><strong>Notificaciones internas (in-app):</strong> purga automática a los <strong>30 días</strong>.</li>
          <li><strong>Telemetría agregada anónima:</strong> retención máxima de <strong>45 días</strong>.</li>
          <li><strong>Auditoría de seguridad (<code>AdminLog</code>):</strong> retención máxima de <strong>90 días</strong> para trazabilidad ante incidentes.</li>
        </ul>
      </Section>

      <Section title="7. Encargados del Tratamiento (DPA), Divulgación a Terceros y Transferencia Internacional (Art. 25 y 26, Ley 1581)">
        <p>
          <strong>Prohibición absoluta de venta de datos:</strong> RutaQuilla jamás vende, alquila ni comercializa tus
          datos personales. Para operar la infraestructura trabajamos con encargados sometidos a estándares
          internacionales de seguridad y confidencialidad (DPA), cuyos servidores pueden situarse fuera de Colombia
          conforme a los artículos 25 y 26 de la Ley 1581 de 2012:
        </p>
        <ul>
          <li><strong>Infraestructura, almacenamiento y protección perimetral:</strong> MongoDB Atlas (base de datos), Render (hosting de API y web) y Cloudflare (CDN, <strong>R2</strong> para avatares y <strong>Turnstile</strong> anti-bot).</li>
          <li><strong>Correo transaccional:</strong> Zoho Mail, Resend y Brevo (envío de códigos OTP y avisos esenciales).</li>
          <li><strong>Autenticación opcional:</strong> Google OAuth 2.0 (cumplimiento <em>Limited Use</em>).</li>
          <li><strong>Analítica opcional (opt-in):</strong> PostHog, únicamente si aceptas métricas anónimas.</li>
          <li><strong>Servicios cartográficos públicos sin PII:</strong> OpenStreetMap, OpenFreeMap, CARTO, Photon, Nominatim y OSRM reciben únicamente consultas geográficas técnicas sin nombre, correo ni identificador personal.</li>
          <li><strong>Pasarela externa de aportes voluntarios:</strong> Ko-fi (procesamiento externo de donaciones; RutaQuilla no ve ni guarda datos de tarjeta).</li>
        </ul>
      </Section>

      <Section title="8. Seguridad de la Información y Protocolo ante Filtraciones (SIC)">
        <p>
          Implementamos medidas técnicas y organizativas acordes al riesgo: cifrado en tránsito{' '}
          <strong>TLS/HSTS</strong>, contraseñas con hash <strong>bcrypt</strong>, códigos OTP con hash{' '}
          <strong>SHA-256</strong> y máximo <strong>5 intentos</strong>, sesiones <strong>JWT</strong> revocables con{' '}
          <code>tokenVersion</code>, autenticación <strong>2FA</strong> obligatoria para administradores, encabezados{' '}
          <strong>CSP</strong> estrictos y defensas anti-scraping.
        </p>
        <p>
          <strong>Protocolo ante incidentes de seguridad:</strong> ante cualquier vulneración o filtración que afecte
          datos personales, activaremos contención inmediata (revocación de sesiones/claves y cierre del vector),
          realizaremos el reporte oficial ante la <strong>Superintendencia de Industria y Comercio (SIC)</strong> en un
          plazo máximo de <strong>15 días hábiles</strong> y notificaremos oportunamente a los titulares afectados con
          las medidas recomendadas.
        </p>
      </Section>

      <Section title="9. Menores de Edad (Artículo 7, Ley 1581 de 2012)">
        <p>
          El registro de cuentas está dirigido a personas mayores de <strong>14 años</strong>. Si un menor de 18 años
          crea una cuenta o participa en aportes comunitarios, debe contar con autorización y supervisión de sus padres
          o representantes legales, quienes pueden solicitar en cualquier momento la supresión inmediata de la cuenta.
        </p>
      </Section>

      <Section title="10. Derechos ARCO, Descarga JSON, Eliminación Directa y Plazos PQR">
        <p>
          Tienes derecho a <strong>Conocer, Actualizar, Rectificar y Suprimir</strong> tus datos, revocar la autorización
          y acudir ante la <strong>Superintendencia de Industria y Comercio (SIC)</strong> tras agotar el reclamo directo:
        </p>
        <ul>
          <li><strong>Descarga portátil de tus datos (JSON):</strong> obtén una copia inmediata de tu información desde <strong>Mi perfil → Cuenta → Descargar mis datos</strong>.</li>
          <li><strong>Supresión inmediata desde la app:</strong> si tienes cuenta activa puedes eliminarla directamente en <strong>Mi perfil → Cuenta → Eliminar mi cuenta</strong> (se borran tus datos personales y foto de perfil subida, y se anonimizan tus comentarios y aportes comunitarios).</li>
          <li><strong>Canal de atención PQR:</strong> escribe a <strong style={{ color: 'var(--caribe)' }}>privacidad@rutaquilla.me</strong> con el asunto <em>«Solicitud Habeas Data — RutaQuilla»</em>.</li>
          <li><strong>Consultas (Art. 14 Ley 1581):</strong> respuesta en máximo <strong>10 días hábiles</strong> (prorrogables 5 días hábiles).</li>
          <li><strong>Reclamos de corrección o supresión (Art. 15 Ley 1581):</strong> respuesta en máximo <strong>15 días hábiles</strong> (prorrogables 8 días hábiles).</li>
        </ul>
      </Section>
    </div>
  );
}

function TermsContent() {
  return (
    <div className="rq-legal-prose" style={{ lineHeight: 1.75, color: 'var(--text-secondary)' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 24 }}>
        <div
          style={{
            width: 42,
            height: 42,
            borderRadius: 12,
            background: 'rgba(255, 194, 26, 0.14)',
            border: '1px solid rgba(255, 194, 26, 0.3)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            color: 'var(--brand)',
            flexShrink: 0,
          }}
        >
          <FileText size={20} />
        </div>
        <div>
          <h2
            id="rq-legal-modal-title"
            className="font-display"
            style={{
              fontSize: 20,
              fontWeight: 800,
              color: 'var(--text-primary)',
              margin: 0,
              letterSpacing: '-0.02em',
            }}
          >
            Términos, Condiciones y Reembolsos
          </h2>
          <p style={{ fontSize: 12, color: 'var(--text-muted)', margin: '2px 0 0' }}>
            Última actualización: 2 de enero de 2027 · Barranquilla, Colombia
          </p>
        </div>
      </div>

      <Section title="1. Objeto, Aceptación y Validez Electrónica">
        <p>
          Al utilizar <strong>RutaQuilla</strong> (sitio web, PWA y aplicación Android oficial), aceptas estos Términos y
          la Política de Privacidad. Conforme a la <strong>Ley 527 de 1999</strong> (Comercio Electrónico y Mensajes de
          Datos de Colombia), la aceptación electrónica y el registro tienen plena validez jurídica.
        </p>
      </Section>

      <Section title="2. Independencia Institucional y Marcas de Terceros">
        <p>
          RutaQuilla es una herramienta ciudadana independiente. <strong>No representa, sustituye ni tiene afiliación
          oficial</strong> con la Alcaldía Distrital de Barranquilla, el Área Metropolitana (AMBQ), Transmetro S.A.S. ni
          las empresas operadoras de buses. Las denominaciones de empresas y rutas se mencionan de forma exclusivamente
          informativa para orientar al pasajero (Decisión Andina 486).
        </p>
        <ul>
          <li>Los recorridos, frecuencias, paraderos y tiempos estimados son <strong>referenciales</strong> y pueden variar por tráfico, desvíos u operación de cada empresa.</li>
          <li>Las tarifas mostradas (incluyendo tarifa urbana ordinaria de referencia lunes a sábado de $3.700 COP y domingos/festivos de $3.800 COP) se calculan según el calendario colombiano y pueden ajustarse por decretos oficiales.</li>
        </ul>
      </Section>

      <Section title="3. Seguridad Vial y Uso Responsable (Ley 769 de 2002)">
        <p>
          La guía paso a paso y alertas de voz están diseñadas exclusivamente para <strong>pasajeros y peatones</strong>.
          Conforme al Código Nacional de Tránsito (<strong>Ley 769 de 2002</strong>), queda prohibido manipular la
          aplicación mientras se conduce cualquier vehículo. En desplazamientos peatonales, verifica siempre semáforos,
          andenes y señalización física.
        </p>
      </Section>

      <Section title="4. Comentarios por Ruta, Reportes Ciudadanos y Auto-ocultamiento">
        <ul>
          <li>Los <strong>comentarios rápidos por ruta</strong> (categorías <em>Dato útil</em>, <em>Ojo</em> y <em>Parche</em>), reportes viales, zonas de riesgo y mensajes del foro son aportes preventivos publicados por usuarios; RutaQuilla no garantiza su exactitud absoluta ni asume responsabilidad por decisiones de desplazamiento.</li>
          <li>Para proteger a la comunidad, los comentarios y reportes ciudadanos cuentan con mecanismos de <strong>auto-ocultamiento preventivo</strong> cuando reciben múltiples reportes de la comunidad o detectan patrones de abuso, quedando sujetos a revisión de moderación.</li>
          <li>Está prohibido publicar información falsa, difamatoria, datos personales de terceros, acusaciones sin sustento o spam (Ley 1273 de 2009 y Código Penal Colombiano). RutaQuilla puede moderar o retirar contenidos y suspender cuentas infractoras.</li>
          <li>La aplicación Android oficial (<code>RutaQuilla.apk</code>) se distribuye únicamente desde <strong>https://rutaquilla.me</strong>.</li>
        </ul>
      </Section>

      <Section title="5. Donaciones Voluntarias, Quilla-Pass, Pagos y Garantías (Ley 1480 de 2011)">
        <p>
          El servicio base de consulta de rutas en RutaQuilla es gratuito. Respecto a aportes económicos y pagos:
        </p>
        <ul>
          <li>
            <strong>Cero cobros recurrentes automáticos sorpresa y cero captura de tarjetas:</strong> RutaQuilla no realiza
            débitos automáticos no solicitados ni <strong>captura, procesa ni almacena números de tarjeta o códigos CVV</strong>.
            Todo pago externo ocurre directamente en la pasarela segura correspondiente (ej. Ko-fi).
          </li>
          <li>
            <strong>Donaciones voluntarias (Ko-fi / Bre-B / transferencias):</strong> constituyen aportes libres,
            espontáneos y <strong>no reembolsables</strong> destinados a cubrir servidores, mapas y dominio. No configuran
            compraventa ni contrato de transporte bajo la <strong>Ley 1480 de 2011</strong>, ni generan certificados
            tributarios de donación ante la DIAN. Cualquier disputa técnica de pago con tarjeta o PayPal en Ko-fi se
            tramita además según las políticas de dicha pasarela.
          </li>
          <li>
            <strong>Eventuales beneficios o funciones pagas directas (ej. Quilla-Pass):</strong> cuando se adquieran
            por medios electrónicos directos dentro de Colombia, aplican el <strong>derecho de retracto</strong> dentro
            de los <strong>cinco (5) días hábiles</strong> siguientes a la compra (Art. 47 Ley 1480 de 2011) y la{' '}
            <strong>reversión del pago</strong> en casos de fraude, operación no solicitada o incumplimiento (Art. 51 Ley
            1480 / Decreto 587 de 2016), solicitándolos a{' '}
            <strong style={{ color: 'var(--caribe)' }}>privacidad@rutaquilla.me</strong>.
          </li>
        </ul>
      </Section>

      <Section title="6. Propiedad Intelectual, Aportes UGC, Créditos Fotográficos y Jurisdicción">
        <p>
          El software, diseño y marca están protegidos por la <strong>Ley 23 de 1982</strong> y la{' '}
          <strong>Decisión Andina 351 de 1993</strong>. La cartografía y geocodificación usan datos abiertos de{' '}
          <strong>OpenStreetMap</strong> (ODbL) y conjuntos públicos de <strong>datos.gov.co</strong> (consulta la pestaña{' '}
          <em>Licencias</em>).
        </p>
        <ul>
          <li>
            <strong>Licencia sobre aportes comunitarios (UGC):</strong> al publicar comentarios en rutas, reportes,
            mensajes del foro o trazos GPS, conservas tu autoría y otorgas a RutaQuilla una{' '}
            <strong>licencia gratuita, mundial y no exclusiva</strong> para mostrar, moderar, anonimizar y mejorar el
            mapa comunitario en la plataforma.
          </li>
          <li>
            <strong>Atribución y retiro (takedown) de fotografías de buses:</strong> mostramos el crédito de autoría
            correspondiente (<code>busPhotoCredit</code>) en cada imagen comunitaria de referencia. Si eres titular de
            una fotografía y deseas corregir el crédito o solicitar su retiro, escribe a{' '}
            <strong style={{ color: 'var(--caribe)' }}>privacidad@rutaquilla.me</strong> con el enlace o ruta exacta y
            prueba de autoría; atenderemos la solicitud con prioridad.
          </li>
        </ul>
        <p>
          El servicio se ofrece «tal como está». Estos Términos se rigen por las leyes de la{' '}
          <strong>República de Colombia</strong> y cualquier controversia se someterá a los jueces competentes de{' '}
          <strong>Barranquilla, Atlántico</strong>. Contacto:{' '}
          <strong style={{ color: 'var(--caribe)' }}>privacidad@rutaquilla.me</strong>.
        </p>
      </Section>
    </div>
  );
}

function CookiesContent() {
  const [analyticsEnabled, setAnalyticsEnabled] = useState(() => !isAnalyticsOptedOut());

  const handleToggleAnalytics = () => {
    fxTap();
    const nextEnabled = !analyticsEnabled;
    setStorageConsent(nextEnabled ? 'all' : 'essential');
    setAnalyticsEnabled(nextEnabled);
  };

  return (
    <div className="rq-legal-prose" style={{ lineHeight: 1.75, color: 'var(--text-secondary)' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 24 }}>
        <div
          style={{
            width: 42,
            height: 42,
            borderRadius: 12,
            background: 'rgba(16, 185, 129, 0.14)',
            border: '1px solid rgba(16, 185, 129, 0.3)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            color: 'var(--mangle)',
            flexShrink: 0,
          }}
        >
          <Cookie size={20} />
        </div>
        <div>
          <h2
            id="rq-legal-modal-title"
            className="font-display"
            style={{
              fontSize: 20,
              fontWeight: 800,
              color: 'var(--text-primary)',
              margin: 0,
              letterSpacing: '-0.02em',
            }}
          >
            Política de Cookies y Almacenamiento Local
          </h2>
          <p style={{ fontSize: 12, color: 'var(--text-muted)', margin: '2px 0 0' }}>
            Última actualización: 2 de enero de 2027 · Transparencia y control del usuario
          </p>
        </div>
      </div>

      <Section title="1. ¿Usamos cookies publicitarias?">
        <p>
          <strong>No.</strong> RutaQuilla no utiliza cookies de publicidad comportamental, remarketing ni rastreadores de
          redes sociales o anuncios de terceros. Utilizamos almacenamiento local del navegador (<code>localStorage</code> y
          caché PWA) únicamente para operar la plataforma y, solo si nos das tu consentimiento previo (<em>opt-in</em>),
          medir de forma anónima la estabilidad del servicio.
        </p>
      </Section>

      <Section title="2. Almacenamiento Esencial (Siempre Activo)">
        <ul>
          <li><code>rutaquilla_token</code>: sesión JWT cifrada para mantener tu cuenta abierta.</li>
          <li><code>rutaquilla_theme</code> y <code>rutaquilla_sound_muted</code>: tema claro/oscuro y preferencia de audio/voz.</li>
          <li><code>rutaquilla_favorites</code> y <code>rutaquilla_offline_*</code>: rutas favoritas y respaldo offline en conexiones 3G/4G.</li>
          <li><strong>Service Worker (<code>sw.js</code>):</strong> almacena únicamente recursos estáticos de la aplicación para carga rápida y soporte PWA; <strong>nunca cachea peticiones autenticadas</strong> ni datos personales de la API.</li>
          <li><strong>Bóveda offline local en Android (IndexedDB <code>offlineVault</code>):</strong> guarda rutas y paraderos en el dispositivo dentro de la app Android oficial para consulta sin señal, sin enviarse a terceros.</li>
          <li><code>rutaquilla_cookies_accepted</code>, <code>rutaquilla_onboarding_v1</code> y <code>rutaquilla_daily_prompt_v2</code>: recordar si ya viste el aviso de almacenamiento, el tutorial o el recordatorio diario.</li>
          <li><strong>Seguridad anti-bot (Cloudflare Turnstile):</strong> cuando está activo en formularios de acceso, Cloudflare puede usar cookies técnicas estrictamente necesarias para distinguir tráfico humano de bots.</li>
        </ul>
      </Section>

      <Section title="3. Métricas Anónimas de Uso (Opcional — Opt-in)">
        <p>
          Las métricas anónimas permanecen <strong>desactivadas por defecto</strong> hasta que pulses <strong>Aceptar</strong> en el aviso de almacenamiento o actives el interruptor aquí abajo. Al aceptarlas, generamos un identificador aleatorio temporal en tu dispositivo
          (<code>rq_anon_sid</code>) y utilizamos <strong>PostHog</strong> (analítica de producto anónima opcional,
          sin nombre, correo, coordenadas GPS exactas ni texto libre) para conocer cuántas personas usan la
          plataforma en vivo, qué funciones y rutas se consultan más y detectar fallos de rendimiento. Al elegir
          <strong>Solo esenciales</strong>, PostHog permanece desactivado conforme a la Ley 1581 de 2012.
        </p>

        <div
          style={{
            marginTop: 12,
            padding: '12px 14px',
            borderRadius: 12,
            background: 'var(--bg-surface)',
            border: '1px solid var(--border-color)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 12,
            flexWrap: 'wrap',
          }}
        >
          <div style={{ minWidth: 200, flex: 1 }}>
            <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--text-primary)' }}>
              Métricas anónimas de uso y presencia
            </div>
            <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>
              {analyticsEnabled
                ? 'Activadas: nos ayudan a medir cobertura de rutas y estabilidad.'
                : 'Desactivadas: solo se usa almacenamiento estrictamente esencial.'}
            </div>
          </div>

          <button
            type="button"
            onClick={handleToggleAnalytics}
            role="switch"
            aria-checked={analyticsEnabled}
            className="rq-chip rq-pressable"
            style={{
              padding: '6px 12px',
              fontSize: 11.5,
              fontWeight: 700,
              background: analyticsEnabled ? 'var(--mangle-soft)' : 'var(--bg-card)',
              color: analyticsEnabled ? 'var(--mangle)' : 'var(--text-secondary)',
              borderColor: analyticsEnabled ? 'var(--mangle)' : 'var(--border-color)',
            }}
          >
            {analyticsEnabled && <Check size={12} />}
            {analyticsEnabled ? 'Activadas' : 'Solo esenciales'}
          </button>
        </div>
      </Section>
    </div>
  );
}

function LicenseCard({ name, badge, detail }) {
  return (
    <div
      style={{
        padding: '10px 12px',
        borderRadius: 12,
        background: 'var(--bg-surface)',
        border: '1px solid var(--border-color)',
        display: 'flex',
        alignItems: 'flex-start',
        justifyContent: 'space-between',
        gap: 10,
        flexWrap: 'wrap',
      }}
    >
      <div style={{ minWidth: 180, flex: 1 }}>
        <div style={{ fontSize: 12.5, fontWeight: 700, color: 'var(--text-primary)' }}>{name}</div>
        {detail && (
          <div style={{ fontSize: 11.5, color: 'var(--text-muted)', marginTop: 2 }}>{detail}</div>
        )}
      </div>
      <span
        className="font-mono"
        style={{
          fontSize: 10.5,
          fontWeight: 700,
          padding: '3px 8px',
          borderRadius: 999,
          background: 'var(--bg-card)',
          border: '1px solid var(--border-color)',
          color: 'var(--caribe)',
          whiteSpace: 'nowrap',
        }}
      >
        {badge}
      </span>
    </div>
  );
}

function LicensesContent() {
  const openData = [
    {
      name: '© OpenStreetMap contributors',
      badge: 'ODbL 1.0',
      detail: 'Base cartográfica colaborativa de vías, barrios y puntos de interés.',
    },
    {
      name: 'OpenFreeMap',
      badge: 'MIT / Open Data',
      detail: 'Teselas vectoriales abiertas y estilos libres para visualización del mapa.',
    },
    {
      name: 'CARTO Basemaps',
      badge: 'CC BY 3.0 / ODbL',
      detail: 'Estilos cartográficos claros y oscuros de respaldo visual.',
    },
    {
      name: 'Photon / Nominatim / OSRM / Valhalla',
      badge: 'Apache-2.0 / GPL / BSD-2 / MIT',
      detail: 'Geocodificación, búsqueda inversa y cálculo peatonal/vial sobre datos abiertos.',
    },
    {
      name: 'datos.gov.co (Gobierno de Colombia)',
      badge: 'Datos Abiertos CO',
      detail: 'Conjuntos públicos de referencia de paraderos de Transmetro y seguridad vial.',
    },
  ];

  const openSource = [
    { name: 'MapLibre GL JS', badge: 'BSD-3-Clause', detail: 'Motor de renderizado vectorial WebGL para mapas interactivos.' },
    { name: 'React / React DOM', badge: 'MIT', detail: 'Biblioteca de interfaz declarativa web y móvil.' },
    { name: 'Capacitor', badge: 'MIT', detail: 'Entorno nativo puente para la aplicación Android oficial.' },
    { name: 'Lucide Icons', badge: 'ISC', detail: 'Conjunto de iconografía vectorial minimalista.' },
    { name: 'Motion', badge: 'MIT', detail: 'Animaciones y transiciones fluidas respetando movimiento reducido.' },
    { name: 'Tailwind CSS', badge: 'MIT', detail: 'Utilidades de diseño responsivo y tokens visuales.' },
    { name: 'RutaQuilla', badge: 'MIT License', detail: 'Código fuente abierto del proyecto ciudadano RutaQuilla.' },
  ];

  return (
    <div className="rq-legal-prose" style={{ lineHeight: 1.7, color: 'var(--text-secondary)' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 24 }}>
        <div
          style={{
            width: 42,
            height: 42,
            borderRadius: 12,
            background: 'rgba(59, 139, 240, 0.12)',
            border: '1px solid rgba(59, 139, 240, 0.28)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            color: 'var(--caribe)',
            flexShrink: 0,
          }}
        >
          <Scale size={20} />
        </div>
        <div>
          <h2
            id="rq-legal-modal-title"
            className="font-display"
            style={{
              fontSize: 20,
              fontWeight: 800,
              color: 'var(--text-primary)',
              margin: 0,
              letterSpacing: '-0.02em',
            }}
          >
            Licencias y Atribuciones Abiertas
          </h2>
          <p style={{ fontSize: 12, color: 'var(--text-muted)', margin: '2px 0 0' }}>
            Última actualización: 2 de enero de 2027 · Datos abiertos y software libre
          </p>
        </div>
      </div>

      <Section title="1. Datos Abiertos y Cartografía">
        <div style={{ display: 'grid', gap: 8 }}>
          {openData.map((item) => (
            <LicenseCard key={item.name} {...item} />
          ))}
        </div>
      </Section>

      <Section title="2. Software Open Source">
        <div style={{ display: 'grid', gap: 8 }}>
          {openSource.map((item) => (
            <LicenseCard key={item.name} {...item} />
          ))}
        </div>
      </Section>

      <Section title="3. Fotógrafos Comunitarios y Créditos">
        <div
          style={{
            padding: '12px 14px',
            borderRadius: 12,
            background: 'var(--bg-surface)',
            border: '1px solid var(--border-color)',
            fontSize: 12.5,
          }}
        >
          <p style={{ margin: '0 0 6px' }}>
            Agradecemos a los fotógrafos comunitarios y colaboradores que aportan imágenes de referencia de buses en
            Barranquilla y el área metropolitana. Cada fotografía conserva su atribución visible en pantalla mediante{' '}
            <code>busPhotoCredit</code>.
          </p>
          <p style={{ margin: 0 }}>
            Para solicitudes de atribución o retiro (<em>takedown</em>), escribe a{' '}
            <strong style={{ color: 'var(--caribe)' }}>privacidad@rutaquilla.me</strong>.
          </p>
        </div>
      </Section>
    </div>
  );
}

function Section({ title, children }) {
  return (
    <div style={{ marginBottom: 22 }}>
      <h3
        className="font-display"
        style={{
          fontSize: 15,
          fontWeight: 700,
          color: 'var(--text-primary)',
          marginBottom: 8,
          paddingBottom: 6,
          borderBottom: '1px solid var(--border-color)',
        }}
      >
        {title}
      </h3>
      <div style={{ fontSize: 13, paddingLeft: 4 }}>{children}</div>
      <style>{`
        .rq-legal-prose ul { padding-left: 20px; margin: 8px 0; }
        .rq-legal-prose li { margin-bottom: 5px; }
        .rq-legal-prose p { margin: 8px 0; }
        .rq-legal-prose strong { color: var(--text-primary); }
      `}</style>
    </div>
  );
}

export default function LegalPages({ page, onClose, onNavigate }) {
  const isDesktop = typeof window !== 'undefined' && window.innerWidth >= 768;

  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose?.();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-[3000] flex items-center justify-center md:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="rq-legal-modal-title"
    >
      <div
        className="absolute inset-0"
        onClick={onClose}
        style={{
          background: 'rgba(13, 16, 20, 0.72)',
          backdropFilter: 'blur(6px)',
          WebkitBackdropFilter: 'blur(6px)',
        }}
      />

      <div
        className="relative w-full h-full md:h-auto md:max-h-[86vh] animate-slide-up"
        style={{
          maxWidth: 740,
          borderRadius: isDesktop ? 18 : 0,
          background: 'var(--bg-card)',
          border: isDesktop ? '1px solid var(--border-color)' : 'none',
          boxShadow: 'var(--shadow-lg)',
          display: 'flex',
          flexDirection: 'column',
          overflow: 'hidden',
        }}
      >
        {/* Barra tricolor de señalética */}
        <div style={{ display: 'flex', height: 3, flexShrink: 0 }}>
          <div style={{ width: '46%', background: 'var(--brand)' }} />
          <div style={{ width: '28%', background: 'var(--mangle)' }} />
          <div style={{ width: '26%', background: 'var(--caribe)' }} />
        </div>

        <div
          style={{
            padding: '12px 16px',
            paddingTop: isDesktop ? 12 : 'max(12px, env(safe-area-inset-top, 0px))',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 8,
            borderBottom: '1px solid var(--border-color)',
            background: 'var(--bg-surface)',
            flexShrink: 0,
          }}
        >
          <div
            role="tablist"
            aria-label="Documentos legales"
            style={{
              display: 'flex',
              background: 'var(--bg-card)',
              borderRadius: 10,
              padding: 3,
              border: '1px solid var(--border-color)',
              overflowX: 'auto',
            }}
          >
            {[
              { id: 'privacy', label: 'Privacidad', icon: Shield },
              { id: 'terms', label: 'Términos', icon: FileText },
              { id: 'cookies', label: 'Cookies', icon: Cookie },
              { id: 'licenses', label: 'Licencias', icon: Scale },
            ].map((tab) => {
              const Icon = tab.icon;
              const active = page === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => onNavigate(tab.id)}
                  style={{
                    padding: '6px 9px',
                    borderRadius: 7,
                    fontSize: 12,
                    fontWeight: 600,
                    border: 'none',
                    cursor: 'pointer',
                    whiteSpace: 'nowrap',
                    background: active ? 'var(--plate-bg)' : 'transparent',
                    color: active ? 'var(--plate-fg)' : 'var(--text-muted)',
                    transition: 'all 0.15s',
                    display: 'flex',
                    alignItems: 'center',
                    gap: 4,
                  }}
                >
                  <Icon size={12} /> {tab.label}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={onClose}
            className="rq-icon-btn flex-shrink-0"
            style={{ width: 32, height: 32 }}
            aria-label="Cerrar documentos legales"
          >
            <X size={15} />
          </button>
        </div>

        <div
          style={{
            flex: 1,
            overflowY: 'auto',
            padding: '22px 22px',
            paddingBottom: isDesktop ? 24 : 'max(24px, env(safe-area-inset-bottom, 0px))',
            scrollbarWidth: 'thin',
            scrollbarColor: 'var(--border-color) transparent',
          }}
        >
          {page === 'privacy' ? (
            <PrivacyContent />
          ) : page === 'cookies' ? (
            <CookiesContent />
          ) : page === 'licenses' ? (
            <LicensesContent />
          ) : (
            <TermsContent />
          )}
        </div>
      </div>
    </div>
  );
}

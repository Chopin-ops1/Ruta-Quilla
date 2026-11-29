/**
 * ============================================
 * RutaQuilla - Páginas Legales (Colombia)
 * ============================================
 *
 * Modal fullscreen con Política de Privacidad / Tratamiento de Datos
 * y Términos y Condiciones conforme a la legislación colombiana vigente:
 * - Constitución Política de Colombia (Art. 15 y 20)
 * - Ley 1581 de 2012 y Decreto 1377 de 2013 (Decreto Único 1074 de 2015)
 * - Ley 1266 de 2008, Ley 1273 de 2009, Ley 2300 de 2023
 * - Ley 1480 de 2011 (Estatuto del Consumidor), Ley 527 de 1999 y Ley 23 de 1982
 * - Google API Services User Data Policy (Limited Use)
 */

import { X, Shield, FileText } from 'lucide-react';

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
          }}
        >
          <Shield size={20} />
        </div>
        <div>
          <h2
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
            Última actualización: 29 de noviembre de 2026 · Barranquilla, Colombia
          </p>
        </div>
      </div>

      <Section title="1. Responsable del Tratamiento y Canales de Atención">
        <p>
          <strong>RutaQuilla</strong> (<span style={{ color: 'var(--caribe)' }}>https://rutaquilla.me</span>)
          es una plataforma ciudadana independiente (sitio web, PWA y aplicación móvil oficial Android) para la consulta
          de rutas de transporte público colectivo en Barranquilla y su área metropolitana.
        </p>
        <p>
          El responsable del tratamiento de los datos personales es el equipo titular del proyecto RutaQuilla, con
          domicilio en Barranquilla, Atlántico, Colombia. Correo oficial para consultas, reclamos, ejercicio de derechos
          de Habeas Data y asuntos de privacidad:{' '}
          <strong style={{ color: 'var(--caribe)' }}>barrazaseguradaniel@gmail.com</strong>.
        </p>
      </Section>

      <Section title="2. Marco Legal Colombiano Aplicable">
        <p>El tratamiento de datos personales en RutaQuilla se rige íntegramente por la legislación de la República de Colombia:</p>
        <ul>
          <li><strong>Artículo 15 de la Constitución Política de Colombia:</strong> derecho fundamental a la intimidad y al Habeas Data.</li>
          <li><strong>Ley Estatutaria 1581 de 2012</strong> y sus decretos reglamentarios (<strong>Decreto 1377 de 2013</strong> compilado en el <strong>Decreto Único 1074 de 2015</strong>): Régimen General de Protección de Datos Personales bajo vigilancia de la Superintendencia de Industria y Comercio (<strong>SIC</strong>).</li>
          <li><strong>Ley 1266 de 2008:</strong> principios generales de administración de datos personales.</li>
          <li><strong>Ley 1273 de 2009:</strong> protección de la información y prevención de delitos informáticos.</li>
          <li><strong>Ley 2300 de 2023 («Dejen de fregar»):</strong> respeto a los canales y horarios de contacto autorizados por el usuario.</li>
        </ul>
      </Section>

      <Section title="3. Datos Personales que Recopilamos">
        <p>Aplicamos el principio de minimización de datos y solo tratamos la información estrictamente necesaria:</p>
        <ul>
          <li>
            <strong>Registro tradicional:</strong> nombre completo, correo electrónico y contraseña almacenada mediante hash criptográfico irreversible (<strong>bcrypt</strong>).
          </li>
          <li>
            <strong>Inicio de sesión con Google (OAuth 2.0):</strong> al optar por ingresar con Google solicitamos únicamente los alcances básicos (<code>openid</code>, <code>userinfo.email</code>, <code>userinfo.profile</code>) para obtener nombre, correo verificado y foto de perfil opcional. RutaQuilla cumple con la <strong>Google API Services User Data Policy (Limited Use)</strong> y no vende ni usa estos datos para publicidad.
          </li>
          <li>
            <strong>Ubicación geográfica (GPS):</strong> la app web y Android solicitan permiso de ubicación únicamente cuando presionas <em>Mi Ubicación</em>, buscas rutas desde tu posición actual o activas voluntariamente la <em>Captura GPS</em> de una ruta (incluyendo segundo plano en Android solo mientras dure la grabación activa iniciada por ti). Las coordenadas de consulta puntual no se almacenan en tu historial personal.
          </li>
          <li>
            <strong>Aportes comunitarios:</strong> reportes de desvíos/incidentes en vivo, zonas de riesgo marcadas en el mapa, trazados GPS enviados a revisión, publicaciones y respuestas en el foro ciudadano y puntaje Quilla XP.
          </li>
          <li>
            <strong>Datos técnicos y de seguridad:</strong> dirección IP, encabezados de navegador/dispositivo y tokens anti-bot para prevenir ataques automatizados, spam y abuso de la plataforma.
          </li>
        </ul>
      </Section>

      <Section title="4. Finalidades del Tratamiento y Autorización">
        <p>Al registrarte o aceptar el aviso correspondiente, autorizas de manera previa, expresa e informada el tratamiento de tus datos para:</p>
        <ul>
          <li>Autenticar tu cuenta, enviar códigos OTP de verificación o recuperación de contraseña y proteger la sesión mediante JWT.</li>
          <li>Calcular rutas de bus, mostrar paraderos cercanos y ofrecer navegación guiada paso a paso.</li>
          <li>Publicar y moderar reportes viales, zonas de riesgo comunitarias y participación en el foro ciudadano.</li>
          <li>Garantizar la seguridad informática, prevención de fraude, registro de auditoría administrativa y cumplimiento legal.</li>
          <li>Enviar notificaciones operativas estrictamente necesarias del servicio (sin envíos publicitarios no solicitados, conforme a la Ley 2300 de 2023).</li>
        </ul>
      </Section>

      <Section title="5. Menores de Edad (Artículo 7, Ley 1581 de 2012)">
        <p>
          El uso de cuentas registradas está dirigido a personas mayores de <strong>14 años</strong>. Si un menor de 18
          años crea una cuenta o participa en funciones comunitarias, deberá contar con la autorización y supervisión de
          sus padres o representantes legales, quienes podrán solicitar en cualquier momento la supresión de los datos del menor.
        </p>
      </Section>

      <Section title="6. Derechos del Titular (ARCO) y Plazos Legales de PQR">
        <p>Como titular de datos personales en Colombia tienes derecho a <strong>Conocer, Actualizar, Rectificar y Suprimir</strong> tus datos, así como a <strong>revocar la autorización</strong> otorgada (salvo deber legal o contractual de conservación) y presentar quejas ante la <strong>Superintendencia de Industria y Comercio (SIC)</strong> tras agotar el reclamo directo.</p>
        <ul>
          <li><strong>Canal de atención:</strong> escribe a <strong style={{ color: 'var(--caribe)' }}>barrazaseguradaniel@gmail.com</strong> desde tu correo registrado con el asunto <em>«Solicitud Habeas Data — RutaQuilla»</em>.</li>
          <li><strong>Consultas (Art. 14 Ley 1581):</strong> serán atendidas en un máximo de <strong>diez (10) días hábiles</strong> (prorrogables por 5 días hábiles adicionales informando los motivos).</li>
          <li><strong>Reclamos de rectificación o supresión (Art. 15 Ley 1581):</strong> serán resueltos en un máximo de <strong>quince (15) días hábiles</strong> (prorrogables por 8 días hábiles adicionales previa notificación).</li>
        </ul>
      </Section>

      <Section title="7. Seguridad de la Información y Almacenamiento Local">
        <ul>
          <li>Comunicaciones cifradas de extremo a extremo en tránsito mediante <strong>HTTPS/TLS</strong> y cabeceras de protección (Helmet).</li>
          <li>Contraseñas cifradas con bcrypt, códigos OTP almacenados en hash SHA-256, tokens JWT con control de revocación y limitación de tasa (rate limiting).</li>
          <li>Uso de <code>localStorage</code> y caché local (PWA/Android) exclusivamente para sesión, tema visual, consentimiento, búsquedas gratuitas y respaldo offline de rutas consultadas. No utilizamos cookies publicitarias ni rastreadores de terceros.</li>
        </ul>
      </Section>

      <Section title="8. Transferencia Internacional y Vigencia">
        <p>
          Conforme al <strong>Artículo 26 de la Ley 1581 de 2012</strong>, la infraestructura técnica de RutaQuilla opera sobre
          proveedores de nube con estándares internacionales de seguridad (MongoDB Atlas, Render y Zoho Mail), cuyos
          servidores pueden ubicarse fuera de Colombia bajo cláusulas y controles adecuados de confidencialidad.
        </p>
        <p>
          Tus datos personales permanecerán almacenados mientras mantengas una cuenta activa o mientras sean necesarios
          para la finalidad autorizada. Esta política rige desde el <strong>29 de noviembre de 2026</strong> y cualquier
          cambio sustancial será informado oportunamente en la plataforma.
        </p>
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
          }}
        >
          <FileText size={20} />
        </div>
        <div>
          <h2
            className="font-display"
            style={{
              fontSize: 20,
              fontWeight: 800,
              color: 'var(--text-primary)',
              margin: 0,
              letterSpacing: '-0.02em',
            }}
          >
            Términos y Condiciones de Uso
          </h2>
          <p style={{ fontSize: 12, color: 'var(--text-muted)', margin: '2px 0 0' }}>
            Última actualización: 29 de noviembre de 2026 · Barranquilla, Colombia
          </p>
        </div>
      </div>

      <Section title="1. Objeto, Aceptación y Validez Electrónica">
        <p>
          Al acceder y usar <strong>RutaQuilla</strong> (sitio web, PWA y aplicación Android oficial), aceptas estos
          Términos y Condiciones y la Política de Privacidad. De conformidad con la <strong>Ley 527 de 1999</strong>
          (Comercio Electrónico y Mensajes de Datos de Colombia), la aceptación electrónica de estos términos y el
          registro en la plataforma tienen plena validez jurídica.
        </p>
      </Section>

      <Section title="2. Independencia Institucional y Alcance Informativo">
        <p>
          RutaQuilla es una herramienta tecnológica ciudadana e independiente. <strong>No representa, sustituye ni tiene
          vínculo oficial</strong> con la Alcaldía Distrital de Barranquilla, el Área Metropolitana de Barranquilla
          (AMBQ), Transmetro S.A.S. ni las empresas operadoras de transporte público colectivo.
        </p>
        <ul>
          <li>Los trazados, frecuencias, paraderos y tiempos estimados tienen carácter exclusivamente <strong>informativo y referencial</strong>.</li>
          <li>Las tarifas mostradas (incluyendo la tarifa urbana de referencia lunes a sábado de $3.700 COP y domingos/festivos de $3.800 COP) se calculan según el calendario oficial colombiano y pueden estar sujetas a variaciones operativas o decretos tarifarios vigentes.</li>
        </ul>
      </Section>

      <Section title="3. Zonas de Riesgo, Reportes en Vivo y Foro Comunitario">
        <p>
          RutaQuilla habilita herramientas colaborativas para que la comunidad comparta reportes de movilidad, arroyos,
          obras o zonas de precaución en Barranquilla y publique consultas en el foro ciudadano:
        </p>
        <ul>
          <li>El contenido publicado por los usuarios es de naturaleza <strong>preventiva y referencial</strong>; cada pasajero conserva la responsabilidad exclusiva sobre sus decisiones de desplazamiento y seguridad personal.</li>
          <li>Está estrictamente prohibido publicar información deliberadamente falsa, contenido difamatorio, datos personales de terceros, lenguaje ofensivo, spam o acusaciones sin fundamento (bajo responsabilidad civil y penal conforme al Código Penal Colombiano).</li>
          <li>RutaQuilla podrá verificar, ocultar o eliminar cualquier zona de riesgo, reporte o publicación, así como suspender cuentas que incumplan estas reglas.</li>
        </ul>
      </Section>

      <Section title="4. Cuentas de Usuario, Uso Aceptable y App Android">
        <ul>
          <li>El usuario puede explorar rutas con un límite de búsquedas gratuitas sin registro o crear una cuenta gratuita (correo o Google OAuth) para acceso ilimitado.</li>
          <li>Queda prohibido el uso de bots, scraping masivo, ingeniería inversa maliciosa o ataques de denegación de servicio (sancionados por la <strong>Ley 1273 de 2009</strong>).</li>
          <li>La aplicación oficial Android (<code>RutaQuilla.apk</code>) se distribuye únicamente desde <strong>https://rutaquilla.me</strong>. No garantizamos la integridad de copias descargadas desde sitios de terceros.</li>
        </ul>
      </Section>

      <Section title="5. Donaciones Voluntarias (Ley 1480 de 2011)">
        <p>
          RutaQuilla puede habilitar canales de <strong>apoyo o donación voluntaria</strong> para contribuir al
          sostenimiento técnico del proyecto (servidores, dominio y mantenimiento):
        </p>
        <ul>
          <li>Toda donación es <strong>libre, espontánea y no reembolsable</strong>, y no constituye una compraventa de bienes ni prestación onerosa de servicio de transporte bajo la <strong>Ley 1480 de 2011</strong> (Estatuto del Consumidor).</li>
          <li>Los aportes realizados no otorgan participación societaria ni generan certificados tributarios de donación ante la DIAN, salvo indicación expresa y formal en contrario.</li>
        </ul>
      </Section>

      <Section title="6. Propiedad Intelectual y Fuentes Abiertas">
        <p>
          El software, diseño visual, marcas y contenido original de RutaQuilla están protegidos por la{' '}
          <strong>Ley 23 de 1982</strong>, la <strong>Decisión Andina 351 de 1993</strong> y demás normas aplicables.
          Los mapas base e información geográfica abierta utilizan datos de <strong>OpenStreetMap</strong> (licencia
          ODbL) y conjuntos públicos del portal oficial <strong>datos.gov.co</strong> del Estado Colombiano.
        </p>
      </Section>

      <Section title="7. Limitación de Responsabilidad y Jurisdicción">
        <p>
          El servicio se ofrece «tal como está» y «según disponibilidad». RutaQuilla no será responsable por pérdidas,
          retrasos, cambios de recorrido de los buses o daños indirectos derivados del uso o imposibilidad de uso de la plataforma.
        </p>
        <p>
          Estos Términos se rigen por las leyes de la <strong>República de Colombia</strong>. Toda controversia se
          someterá a los jueces y autoridades competentes de la ciudad de <strong>Barranquilla, Atlántico</strong>.
          Contacto: <strong style={{ color: 'var(--caribe)' }}>barrazaseguradaniel@gmail.com</strong>.
        </p>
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

  return (
    <div className="fixed inset-0 z-[3000] flex items-center justify-center md:p-4">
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
        className="relative w-full h-full md:h-auto md:max-h-[85vh] animate-slide-up"
        style={{
          maxWidth: 700,
          borderRadius: isDesktop ? 18 : 0,
          background: 'var(--bg-card)',
          border: isDesktop ? '1px solid var(--border-color)' : 'none',
          boxShadow: 'var(--shadow-lg)',
          display: 'flex',
          flexDirection: 'column',
          overflow: 'hidden',
        }}
      >
        <div
          style={{
            padding: '14px 20px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            borderBottom: '1px solid var(--border-color)',
            background: 'var(--bg-surface)',
            flexShrink: 0,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <div
              style={{
                display: 'flex',
                background: 'var(--bg-card)',
                borderRadius: 10,
                padding: 3,
                border: '1px solid var(--border-color)',
              }}
            >
              <button
                type="button"
                onClick={() => onNavigate('privacy')}
                style={{
                  padding: '6px 12px',
                  borderRadius: 7,
                  fontSize: 12,
                  fontWeight: 600,
                  border: 'none',
                  cursor: 'pointer',
                  background: page === 'privacy' ? 'var(--plate-bg)' : 'transparent',
                  color: page === 'privacy' ? 'var(--plate-fg)' : 'var(--text-muted)',
                  transition: 'all 0.15s',
                  display: 'flex',
                  alignItems: 'center',
                  gap: 5,
                }}
              >
                <Shield size={12} /> Privacidad
              </button>
              <button
                type="button"
                onClick={() => onNavigate('terms')}
                style={{
                  padding: '6px 12px',
                  borderRadius: 7,
                  fontSize: 12,
                  fontWeight: 600,
                  border: 'none',
                  cursor: 'pointer',
                  background: page === 'terms' ? 'var(--plate-bg)' : 'transparent',
                  color: page === 'terms' ? 'var(--plate-fg)' : 'var(--text-muted)',
                  transition: 'all 0.15s',
                  display: 'flex',
                  alignItems: 'center',
                  gap: 5,
                }}
              >
                <FileText size={12} /> Términos
              </button>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="rq-icon-btn"
            style={{ width: 32, height: 32 }}
            aria-label="Cerrar"
          >
            <X size={15} />
          </button>
        </div>

        <div
          style={{
            flex: 1,
            overflowY: 'auto',
            padding: '24px 26px',
            scrollbarWidth: 'thin',
            scrollbarColor: 'var(--border-color) transparent',
          }}
        >
          {page === 'privacy' ? <PrivacyContent /> : <TermsContent />}
        </div>
      </div>
    </div>
  );
}

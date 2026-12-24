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
import { X, Shield, FileText, Cookie, Check } from 'lucide-react';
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
            Última actualización: 24 de diciembre de 2026 · Barranquilla, Colombia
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
            <strong>Aportes comunitarios:</strong> reportes de incidencias, zonas de riesgo, recorridos GPS enviados a revisión, mensajes en el foro ciudadano y puntaje Quilla XP.
          </li>
          <li>
            <strong>Seguridad y métricas anónimas:</strong> dirección IP temporal para protección anti-bot/anti-DDoS (Cloudflare Turnstile y limitación de tasa) y métricas técnicas anónimas de disponibilidad (sin perfiles publicitarios y desactivables desde la pestaña <em>Cookies y Datos</em>).
          </li>
        </ul>
      </Section>

      <Section title="4. Finalidades del Tratamiento y Proveedores Tecnológicos">
        <p>Al registrarte o aceptar el aviso correspondiente, autorizas el tratamiento de tus datos para:</p>
        <ul>
          <li>Autenticar tu cuenta, enviar códigos OTP de verificación o recuperación y proteger sesiones con JWT.</li>
          <li>Calcular rutas de bus/Transmetro, geocodificar direcciones y brindar guía paso a paso con voz.</li>
          <li>Moderar reportes viales, zonas de riesgo y publicaciones del foro ciudadano.</li>
          <li>Prevenir fraudes, bots y abuso de la infraestructura.</li>
        </ul>
        <p>
          Conforme al <strong>Artículo 26 de la Ley 1581 de 2012</strong>, operamos sobre proveedores con estándares
          internacionales de seguridad (MongoDB Atlas, Render, Zoho Mail/Brevo/Resend, Google OAuth, Cloudflare Turnstile,
          PostHog para analítica de producto anónima opcional, OpenStreetMap/OpenFreeMap/CARTO, Photon/Nominatim/OSRM, datos.gov.co y Ko-fi para aportes voluntarios),
          cuyos servidores pueden ubicarse fuera de Colombia bajo controles de confidencialidad.
        </p>
      </Section>

      <Section title="5. Menores de Edad (Artículo 7, Ley 1581 de 2012)">
        <p>
          El registro de cuentas está dirigido a personas mayores de <strong>14 años</strong>. Si un menor de 18 años
          crea una cuenta o participa en aportes comunitarios, debe contar con autorización y supervisión de sus padres
          o representantes legales, quienes pueden solicitar en cualquier momento la supresión inmediata de la cuenta.
        </p>
      </Section>

      <Section title="6. Derechos ARCO, Eliminación Directa y Plazos PQR">
        <p>
          Tienes derecho a <strong>Conocer, Actualizar, Rectificar y Suprimir</strong> tus datos, revocar la autorización
          y acudir ante la <strong>Superintendencia de Industria y Comercio (SIC)</strong> tras agotar el reclamo directo:
        </p>
        <ul>
          <li><strong>Supresión inmediata desde la app:</strong> si tienes cuenta activa puedes eliminarla directamente en <strong>Menú de usuario → Eliminar mi cuenta</strong> (se borran tus datos personales y se anonimizan tus aportes comunitarios).</li>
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
            Última actualización: 24 de diciembre de 2026 · Barranquilla, Colombia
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

      <Section title="4. Zonas de Riesgo, Reportes y Foro Comunitario">
        <ul>
          <li>Los reportes viales, zonas de riesgo y mensajes del foro son aportes preventivos publicados por usuarios; RutaQuilla no garantiza su exactitud absoluta ni asume responsabilidad por decisiones de desplazamiento.</li>
          <li>Está prohibido publicar información falsa, difamatoria, datos personales de terceros, acusaciones sin sustento o spam (Ley 1273 de 2009 y Código Penal Colombiano). RutaQuilla puede moderar o retirar contenidos y suspender cuentas infractoras.</li>
          <li>La aplicación Android oficial (<code>RutaQuilla.apk</code>) se distribuye únicamente desde <strong>https://rutaquilla.me</strong>.</li>
        </ul>
      </Section>

      <Section title="5. Donaciones Voluntarias, Reembolsos y Retracto (Ley 1480 de 2011)">
        <p>
          El servicio base de consulta de rutas en RutaQuilla es gratuito. Respecto a aportes económicos:
        </p>
        <ul>
          <li>
            <strong>Donaciones voluntarias (Ko-fi / Bre-B / transferencias):</strong> constituyen aportes libres,
            espontáneos y <strong>no reembolsables</strong> destinados a cubrir servidores, mapas y dominio. No configuran
            compraventa ni contrato de transporte bajo la <strong>Ley 1480 de 2011</strong>, ni generan certificados
            tributarios de donación ante la DIAN. Cualquier disputa técnica de pago con tarjeta o PayPal en Ko-fi se
            tramita además según las políticas de dicha pasarela.
          </li>
          <li>
            <strong>Eventuales suscripciones o funciones pagas directas (ej. Quilla-Pass):</strong> cuando se adquieran
            por medios electrónicos directos dentro de Colombia, aplican el <strong>derecho de retracto</strong> dentro
            de los <strong>cinco (5) días hábiles</strong> siguientes a la compra (Art. 47 Ley 1480 de 2011) y la{' '}
            <strong>reversión del pago</strong> en casos de fraude, operación no solicitada o incumplimiento (Art. 51 Ley
            1480 / Decreto 587 de 2016), solicitándolos a{' '}
            <strong style={{ color: 'var(--caribe)' }}>privacidad@rutaquilla.me</strong>.
          </li>
        </ul>
      </Section>

      <Section title="6. Propiedad Intelectual, Fuentes Abiertas y Jurisdicción">
        <p>
          El software, diseño y marca están protegidos por la <strong>Ley 23 de 1982</strong> y la{' '}
          <strong>Decisión Andina 351 de 1993</strong>. La cartografía y geocodificación usan datos abiertos de{' '}
          <strong>OpenStreetMap</strong> (ODbL) y conjuntos públicos de <strong>datos.gov.co</strong>.
        </p>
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
            Última actualización: 15 de diciembre de 2026 · Transparencia y control del usuario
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
                    padding: '6px 11px',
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
                    gap: 5,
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
          ) : (
            <TermsContent />
          )}
        </div>
      </div>
    </div>
  );
}

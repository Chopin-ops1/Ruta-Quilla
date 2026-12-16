/**
 * RutaQuilla - ErrorBoundary (Sistema de Diseño v4)
 * Captura errores críticos de React y muestra una pantalla de recuperación
 * alineada con los temas "Noche de malecón" y "Arena".
 */

import { Component } from 'react';
import { AlertTriangle, RefreshCw, RotateCcw } from 'lucide-react';

export default class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, errorMessage: error?.message || 'Error inesperado en la aplicación' };
  }

  componentDidCatch(error, info) {
    console.error('[RutaQuilla ErrorBoundary]', error, info);
  }

  handleRetry = () => {
    this.setState({ hasError: false, errorMessage: '' });
  };

  render() {
    if (this.state.hasError) {
      return (
        <div
          style={{
            width: '100%',
            height: '100%',
            background: 'var(--bg-dark)',
            color: 'var(--text-primary)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 'calc(24px + env(safe-area-inset-top, 0px)) 20px calc(24px + env(safe-area-inset-bottom, 0px))',
            fontFamily: 'var(--font-ui)',
          }}
        >
          <div
            className="rq-card"
            style={{
              width: '100%',
              maxWidth: 400,
              padding: '28px 22px 24px',
              borderRadius: 16,
              background: 'var(--panel-bg)',
              border: '1px solid var(--border-color)',
              borderTop: '4px solid var(--brand)',
              boxShadow: 'var(--shadow-lg)',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              gap: 16,
              textAlign: 'center',
            }}
          >
            <div
              style={{
                width: 60,
                height: 60,
                borderRadius: 15,
                background: 'var(--carnaval-soft)',
                border: '1.5px solid color-mix(in srgb, var(--carnaval) 38%, transparent)',
                color: 'var(--carnaval)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <AlertTriangle size={28} />
            </div>

            <div>
              <span className="transit-code" style={{ marginBottom: 8, display: 'inline-flex' }}>
                RECUPERACIÓN
              </span>
              <h2
                className="font-display"
                style={{
                  fontSize: 20,
                  fontWeight: 700,
                  color: 'var(--text-primary)',
                  margin: '4px 0 6px',
                }}
              >
                Algo no salió bien
              </h2>
              <p
                style={{
                  fontSize: 13,
                  color: 'var(--text-secondary)',
                  lineHeight: 1.55,
                  margin: 0,
                }}
              >
                RutaQuilla encontró una falla momentánea en esta vista. Puedes reintentar o recargar la aplicación.
              </p>
            </div>

            {this.state.errorMessage && (
              <code
                style={{
                  width: '100%',
                  display: 'block',
                  padding: '8px 11px',
                  background: 'var(--carnaval-soft)',
                  borderRadius: 9,
                  border: '1px solid color-mix(in srgb, var(--carnaval) 28%, transparent)',
                  fontFamily: 'var(--font-mono)',
                  fontSize: 11,
                  color: 'var(--carnaval)',
                  textAlign: 'left',
                  wordBreak: 'break-word',
                }}
              >
                {this.state.errorMessage}
              </code>
            )}

            <div style={{ display: 'flex', gap: 8, width: '100%', marginTop: 2 }}>
              <button
                type="button"
                onClick={this.handleRetry}
                className="rq-btn-ghost rq-pressable"
                style={{
                  flex: 1,
                  height: 40,
                  borderRadius: 10,
                  fontSize: 12.5,
                  fontWeight: 700,
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 6,
                }}
              >
                <RotateCcw size={14} />
                <span>Reintentar</span>
              </button>

              <button
                type="button"
                onClick={() => window.location.reload()}
                className="rq-btn-primary rq-pressable"
                style={{
                  flex: 1.25,
                  height: 40,
                  borderRadius: 10,
                  fontSize: 12.5,
                  fontWeight: 700,
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 6,
                }}
              >
                <RefreshCw size={14} />
                <span>Recargar app</span>
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

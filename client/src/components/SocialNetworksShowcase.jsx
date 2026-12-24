/**
 * ============================================
 * RutaQuilla - Vitrina de Redes Sociales (Barranquilla)
 * ============================================
 *
 * Muestra las 3 redes oficiales con escenas SVG barranquilleras animadas:
 * - Instagram (@ruta.quilla): Ventana al Mundo y atardecer caribeño
 * - TikTok (@rutaquilla): Sombrero Vueltiao y ritmo del Carnaval
 * - Facebook (Ruta Quilla): Gran Malecón del Río y Aleta del Tiburón
 */

import { useState } from 'react';
import { motion as Motion } from 'motion/react';
import { ExternalLink, Copy, Check } from 'lucide-react';
import { mapsAPI } from '../services/api';
import { fxRouteFound, fxTap } from '../utils/soundAndHaptics';
import { useToast } from '../context/ToastContext';
import {
  SocialInstagramSceneSvg,
  SocialTikTokSceneSvg,
  SocialFacebookSceneSvg,
} from './BarranquillaIllustrations';

export const DEFAULT_SOCIAL_LINKS = {
  dailyPopupEnabled: true,
  instagramHandle: '@ruta.quilla',
  instagramUrl: 'https://www.instagram.com/ruta.quilla/',
  tiktokHandle: '@rutaquilla',
  tiktokUrl: 'https://www.tiktok.com/@rutaquilla',
  facebookName: 'Ruta Quilla',
  facebookUrl: 'https://www.facebook.com/profile.php?id=61596726377711',
};

export function resolveSocialLinks(socialConfig) {
  const s = socialConfig && typeof socialConfig === 'object' ? socialConfig : {};
  const rawIgUrl = String(s.instagramUrl || DEFAULT_SOCIAL_LINKS.instagramUrl).trim();
  const rawTtUrl = String(s.tiktokUrl || DEFAULT_SOCIAL_LINKS.tiktokUrl).trim();
  const rawFbUrl = String(s.facebookUrl || DEFAULT_SOCIAL_LINKS.facebookUrl).trim();
  const rawIgHandle = String(s.instagramHandle || DEFAULT_SOCIAL_LINKS.instagramHandle).trim() || DEFAULT_SOCIAL_LINKS.instagramHandle;
  const rawTtHandle = String(s.tiktokHandle || DEFAULT_SOCIAL_LINKS.tiktokHandle).trim() || DEFAULT_SOCIAL_LINKS.tiktokHandle;
  const rawFbName = String(s.facebookName || DEFAULT_SOCIAL_LINKS.facebookName).trim() || DEFAULT_SOCIAL_LINKS.facebookName;

  return {
    dailyPopupEnabled: s.dailyPopupEnabled !== false,
    instagramHandle: rawIgHandle.startsWith('@') ? rawIgHandle : `@${rawIgHandle}`,
    instagramUrl: /^https:\/\//i.test(rawIgUrl) ? rawIgUrl : DEFAULT_SOCIAL_LINKS.instagramUrl,
    tiktokHandle: rawTtHandle.startsWith('@') ? rawTtHandle : `@${rawTtHandle}`,
    tiktokUrl: /^https:\/\//i.test(rawTtUrl) ? rawTtUrl : DEFAULT_SOCIAL_LINKS.tiktokUrl,
    facebookName: rawFbName,
    facebookUrl: /^https:\/\//i.test(rawFbUrl) ? rawFbUrl : DEFAULT_SOCIAL_LINKS.facebookUrl,
  };
}

export function InstagramBrandIcon({ size = 15 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zM12 0C8.741 0 8.333.014 7.053.072 2.695.272.273 2.69.073 7.052.014 8.333 0 8.741 0 12c0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98C8.333 23.986 8.741 24 12 24c3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98C15.668.014 15.259 0 12 0zm0 5.838a6.162 6.162 0 100 12.324 6.162 6.162 0 000-12.324zM12 16a4 4 0 110-8 4 4 0 010 8zm6.406-11.845a1.44 1.44 0 100 2.881 1.44 1.44 0 000-2.881z" />
    </svg>
  );
}

export function TikTokBrandIcon({ size = 15 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M19.59 6.69a4.83 4.83 0 0 1-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 0 1-5.2 1.74 2.89 2.89 0 0 1 2.31-4.64 2.93 2.93 0 0 1 .88.13V9.4a6.84 6.84 0 0 0-1-.05A6.33 6.33 0 0 0 5 20.1a6.34 6.34 0 0 0 10.86-4.43v-7a8.16 8.16 0 0 0 4.77 1.52v-3.4a4.85 4.85 0 0 1-1-.1z" />
    </svg>
  );
}

export function FacebookBrandIcon({ size = 15 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z" />
    </svg>
  );
}

export default function SocialNetworksShowcase({
  socialConfig,
  layout = 'stack',
  onNetworkClick,
}) {
  const toast = useToast();
  const [copiedId, setCopiedId] = useState(null);
  const links = resolveSocialLinks(socialConfig);
  const isGrid = layout === 'grid';

  const networks = [
    {
      id: 'instagram',
      label: 'Instagram',
      handle: links.instagramHandle,
      url: links.instagramUrl,
      event: 'instagram_click',
      sceneTag: 'Ventana al Mundo',
      description: 'Novedades, cambios de rutas y mapas visuales al día.',
      cta: 'Seguir en Instagram',
      accent: '#DD2A7B',
      iconBg: 'linear-gradient(135deg, #F58529 0%, #DD2A7B 55%, #8134AF 100%)',
      ctaBg: 'linear-gradient(135deg, #E1306C 0%, #C13584 100%)',
      Icon: InstagramBrandIcon,
      Scene: SocialInstagramSceneSvg,
    },
    {
      id: 'tiktok',
      label: 'TikTok',
      handle: links.tiktokHandle,
      url: links.tiktokUrl,
      event: 'tiktok_click',
      sceneTag: 'Sombrero Vueltiao',
      description: 'Reels rápidos con trucos, rutas y cultura barranquillera.',
      cta: 'Seguir en TikTok',
      accent: '#25F4EE',
      iconBg: 'linear-gradient(135deg, #111827 0%, #1F2937 60%, #FE2C55 100%)',
      ctaBg: 'linear-gradient(135deg, #14171C 0%, #1F2937 100%)',
      ctaBorder: '1px solid rgba(37, 244, 238, 0.45)',
      Icon: TikTokBrandIcon,
      Scene: SocialTikTokSceneSvg,
    },
    {
      id: 'facebook',
      label: 'Facebook',
      handle: links.facebookName,
      url: links.facebookUrl,
      event: 'facebook_click',
      sceneTag: 'Gran Malecón',
      description: 'Avisos de servicio, eventos y comunidad de Barranquilla.',
      cta: 'Seguir en Facebook',
      accent: '#1877F2',
      iconBg: 'linear-gradient(135deg, #1877F2 0%, #0E5AC1 100%)',
      ctaBg: 'linear-gradient(135deg, #1877F2 0%, #1565D8 100%)',
      Icon: FacebookBrandIcon,
      Scene: SocialFacebookSceneSvg,
    },
  ];

  const handleOpen = (net) => {
    fxRouteFound();
    mapsAPI.trackEvent(net.event);
    window.open(net.url, '_blank', 'noopener,noreferrer');
    onNetworkClick?.(net.id);
  };

  const handleCopyHandle = async (net) => {
    fxTap();
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(net.handle);
      }
      setCopiedId(net.id);
      toast?.success?.(`${net.label}: ${net.handle} copiado`);
      setTimeout(() => setCopiedId((curr) => (curr === net.id ? null : curr)), 2200);
    } catch {
      toast?.info?.(`${net.label}: ${net.handle}`);
    }
  };

  return (
    <div className={isGrid ? 'grid grid-cols-1 md:grid-cols-3 gap-3.5' : 'space-y-3'}>
      {networks.map((net, idx) => {
        const Icon = net.Icon;
        const Scene = net.Scene;
        const isCopied = copiedId === net.id;
        return (
          <Motion.article
            key={net.id}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.28, delay: idx * 0.055, ease: [0.22, 1, 0.36, 1] }}
            className="rq-social-card rounded-2xl overflow-hidden flex flex-col"
            style={{
              '--social-accent': net.accent,
              background: 'var(--bg-surface)',
              border: '1px solid var(--border-color)',
            }}
          >
            {/* Escena barranquillera animada */}
            <div className="relative" style={{ borderBottom: '1px solid var(--border-color)' }}>
              <Scene compact={!isGrid} />
              <div
                className="font-mono absolute top-2 left-2 px-2 py-0.5 rounded-md text-[9.5px] font-bold uppercase tracking-wider"
                style={{
                  background: 'rgba(13, 16, 20, 0.72)',
                  color: '#F2EFE8',
                  backdropFilter: 'blur(4px)',
                  WebkitBackdropFilter: 'blur(4px)',
                  border: '1px solid rgba(255, 255, 255, 0.14)',
                }}
              >
                {net.sceneTag}
              </div>
              <div
                className="absolute top-2 right-2 w-7 h-7 rounded-lg flex items-center justify-center shadow-sm"
                style={{ background: net.iconBg, color: '#FFFFFF' }}
              >
                <Icon size={14} />
              </div>
            </div>

            {/* Contenido */}
            <div className="p-3.5 flex flex-col gap-2.5 flex-1">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="font-display text-[14.5px] font-extrabold leading-tight" style={{ color: 'var(--text-primary)' }}>
                      {net.label}
                    </span>
                  </div>
                  <div className="font-mono text-[11px] font-semibold truncate mt-0.5" style={{ color: 'var(--text-secondary)' }}>
                    {net.handle}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => handleCopyHandle(net)}
                  aria-label={`Copiar usuario de ${net.label}`}
                  title={`Copiar ${net.handle}`}
                  className="rq-chip flex-shrink-0"
                  style={{
                    padding: '4px 8px',
                    fontSize: 10.5,
                    color: isCopied ? 'var(--mangle)' : 'var(--text-secondary)',
                    borderColor: isCopied ? 'var(--mangle)' : 'var(--border-color)',
                  }}
                >
                  {isCopied ? <Check size={11} /> : <Copy size={11} />}
                  <span>{isCopied ? 'Copiado' : 'Copiar'}</span>
                </button>
              </div>

              <p className="text-[12px] leading-snug m-0 flex-1" style={{ color: 'var(--text-secondary)' }}>
                {net.description}
              </p>

              <Motion.button
                type="button"
                whileTap={{ scale: 0.985 }}
                onClick={() => handleOpen(net)}
                className="rq-btn-shimmer w-full py-2.5 px-3.5 rounded-xl text-[12px] font-bold inline-flex items-center justify-center gap-2 cursor-pointer transition-opacity hover:opacity-95"
                style={{
                  background: net.ctaBg,
                  color: '#FFFFFF',
                  border: net.ctaBorder || 'none',
                }}
              >
                <Icon size={13} />
                <span>{net.cta}</span>
                <ExternalLink size={12} />
              </Motion.button>
            </div>
          </Motion.article>
        );
      })}
    </div>
  );
}

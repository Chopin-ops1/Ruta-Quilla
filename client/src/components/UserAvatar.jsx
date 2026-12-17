import { useState } from 'react';
import {
  BusFront,
  Compass,
  Moon,
  Sparkles,
  Sun,
  Trees,
  Waves,
  Triangle,
  Zap,
  ShieldCheck,
  Heart,
  Star,
} from 'lucide-react';
import { useTheme } from '../context/ThemeContext';
import {
  AVATAR_PRESETS,
  getFrameStyle,
  getFlairMeta,
  resolveNameStyle,
} from '../utils/profileCustomization';

function PresetGlyph({ shape, color, size }) {
  const iconSize = Math.max(12, Math.round(size * 0.54));
  const iconProps = { size: iconSize, color, strokeWidth: 2.2 };

  switch (shape) {
    case 'sun':
      return <Sun {...iconProps} />;
    case 'bus':
      return <BusFront {...iconProps} />;
    case 'waves':
      return <Waves {...iconProps} />;
    case 'palm':
      return <Trees {...iconProps} />;
    case 'compass':
      return <Compass {...iconProps} />;
    case 'arch':
      return <Triangle {...iconProps} />;
    case 'moon':
      return <Moon {...iconProps} />;
    case 'star':
      return <Sparkles {...iconProps} />;
    case 'fin':
      return (
        <svg width={iconSize} height={iconSize} viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <path d="M5 19 C6 11, 10 6, 18 4 C 15 10, 15 14, 17 19 Z" fill={color} fillOpacity="0.95" />
          <path d="M3 20 Q 8 18 12 20 T 21 20" stroke={color} strokeWidth="1.8" strokeLinecap="round" />
        </svg>
      );
    case 'cayena':
      return (
        <svg width={iconSize} height={iconSize} viewBox="0 0 24 24" fill="none" aria-hidden="true">
          {[0, 72, 144, 216, 288].map((deg) => (
            <ellipse
              key={deg}
              cx="12"
              cy="7"
              rx="3.1"
              ry="4.8"
              fill={color}
              fillOpacity="0.88"
              transform={`rotate(${deg} 12 12)`}
            />
          ))}
          <circle cx="12" cy="12" r="2.2" fill="#FFC21A" />
        </svg>
      );
    case 'bridge':
      return (
        <svg width={iconSize} height={iconSize} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
          <path d="M7 18 L9 6 L11 18 M15 18 L17 6 L19 18" />
          <line x1="9" y1="7" x2="4" y2="15" strokeWidth="1.1" />
          <line x1="9" y1="7" x2="13" y2="15" strokeWidth="1.1" />
          <line x1="17" y1="7" x2="13" y2="15" strokeWidth="1.1" />
          <line x1="17" y1="7" x2="21" y2="15" strokeWidth="1.1" />
          <line x1="3" y1="15.5" x2="21" y2="15.5" strokeWidth="2.1" />
        </svg>
      );
    case 'tram':
      return (
        <svg width={iconSize} height={iconSize} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <rect x="4" y="5" width="16" height="12" rx="3" />
          <line x1="4" y1="12" x2="20" y2="12" />
          <line x1="10" y1="5" x2="10" y2="12" />
          <circle cx="8" cy="17.5" r="1.5" fill={color} />
          <circle cx="16" cy="17.5" r="1.5" fill={color} />
          <line x1="9" y1="3" x2="15" y2="3" />
        </svg>
      );
    case 'vueltiao':
      return (
        <svg width={iconSize} height={iconSize} viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <ellipse cx="12" cy="14" rx="9.5" ry="4" stroke={color} strokeWidth="1.8" />
          <path d="M7.5 13 C8.5 7.5, 15.5 7.5, 16.5 13" stroke={color} strokeWidth="1.8" fill={color} fillOpacity="0.22" />
          <line x1="8" y1="11" x2="16" y2="11" stroke={color} strokeWidth="1.4" strokeDasharray="2 1.5" />
        </svg>
      );
    case 'bolt':
      return <Zap {...iconProps} fill={color} fillOpacity="0.2" />;
    default:
      return <BusFront {...iconProps} />;
  }
}

export function UserFlairIcon({ flair = '', size = 12, className = '' }) {
  if (!flair) return null;
  const meta = getFlairMeta(flair);
  if (!meta || !meta.iconName) return null;

  const props = {
    size,
    color: meta.color || 'var(--brand)',
    strokeWidth: 2.3,
    className,
    style: { flexShrink: 0, display: 'inline-block' },
    'aria-hidden': true,
  };

  switch (meta.iconName) {
    case 'bus':
      return <BusFront {...props} />;
    case 'palm':
      return <Trees {...props} />;
    case 'wave':
      return <Waves {...props} />;
    case 'bolt':
      return <Zap {...props} />;
    case 'star':
      return <Star {...props} fill={meta.color || 'var(--brand)'} fillOpacity="0.3" />;
    case 'compass':
      return <Compass {...props} />;
    case 'shield':
      return <ShieldCheck {...props} />;
    case 'heart':
      return <Heart {...props} fill={meta.color || 'var(--carnaval)'} fillOpacity="0.35" />;
    default:
      return null;
  }
}

export function UserAvatar({
  user = null,
  avatar,
  name,
  frame,
  size = 36,
  radius,
  onClick,
  className = '',
  style = {},
}) {
  const [imgFailed, setImgFailed] = useState(false);

  const resolvedAvatar = avatar !== undefined ? avatar : (user?.avatar || '');
  const resolvedName = name !== undefined ? name : (user?.name || 'P');
  const resolvedFrame = frame !== undefined ? frame : (user?.avatarFrame || 'none');

  const frameMeta = getFrameStyle(resolvedFrame);
  const hasFrame = Boolean(resolvedFrame && resolvedFrame !== 'none');
  const isSpinFrame = hasFrame && frameMeta.animated === 'spin';
  const isPulseFrame = hasFrame && frameMeta.animated === 'pulse';
  const boxRadius = radius ?? (size <= 28 ? 8 : Math.round(size * 0.28));

  const presetMatch = typeof resolvedAvatar === 'string' && resolvedAvatar.startsWith('preset:')
    ? AVATAR_PRESETS.find((p) => p.id === resolvedAvatar)
    : null;

  const isImageUrl =
    !presetMatch &&
    !imgFailed &&
    typeof resolvedAvatar === 'string' &&
    (resolvedAvatar.startsWith('https://') || resolvedAvatar.startsWith('data:image/'));

  const initials = String(resolvedName || 'P')
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0] || '')
    .join('')
    .toUpperCase() || 'P';

  const pad = hasFrame ? (size <= 28 ? 1.5 : size >= 52 ? 2.5 : 2) : 0;

  const innerContent = isImageUrl ? (
    <img
      src={resolvedAvatar}
      alt={resolvedName}
      referrerPolicy="no-referrer"
      onError={() => setImgFailed(true)}
      style={{
        width: '100%',
        height: '100%',
        objectFit: 'cover',
        borderRadius: Math.max(4, boxRadius - pad),
        display: 'block',
        position: 'relative',
        zIndex: 1,
      }}
    />
  ) : presetMatch ? (
    <div
      style={{
        width: '100%',
        height: '100%',
        borderRadius: Math.max(4, boxRadius - pad),
        background: presetMatch.bg,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        position: 'relative',
        zIndex: 1,
      }}
    >
      <PresetGlyph shape={presetMatch.shape} color={presetMatch.accent} size={size} />
    </div>
  ) : (
    <div
      className="font-display"
      style={{
        width: '100%',
        height: '100%',
        borderRadius: Math.max(4, boxRadius - pad),
        background: 'var(--bg-surface)',
        color: 'var(--text-primary)',
        fontSize: Math.max(10, Math.round(size * 0.36)),
        fontWeight: 800,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        letterSpacing: '-0.02em',
        position: 'relative',
        zIndex: 1,
      }}
    >
      {initials}
    </div>
  );

  const Wrapper = onClick ? 'button' : 'div';
  const frameAnimClass = isSpinFrame ? 'rq-frame-spin' : isPulseFrame ? 'rq-frame-pulse' : '';

  return (
    <Wrapper
      type={onClick ? 'button' : undefined}
      onClick={onClick}
      className={`${frameAnimClass} ${className}`.trim()}
      style={{
        position: 'relative',
        width: size,
        height: size,
        padding: pad,
        borderRadius: boxRadius,
        background: isSpinFrame ? 'transparent' : (hasFrame ? frameMeta.gradient : 'transparent'),
        '--frame-bg': isSpinFrame ? frameMeta.gradient : undefined,
        '--frame-ring': isPulseFrame ? frameMeta.ring : undefined,
        border: hasFrame ? 'none' : '1px solid var(--border-color)',
        boxShadow: hasFrame && !isPulseFrame ? '0 0 0 1px rgba(0,0,0,0.08)' : 'none',
        flexShrink: 0,
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        overflow: 'hidden',
        cursor: onClick ? 'pointer' : 'default',
        ...style,
      }}
    >
      {innerContent}
    </Wrapper>
  );
}

export function StyledUserName({
  name = 'Pasajero',
  color = '',
  flair = '',
  flairSize = 12,
  className = '',
  style = {},
}) {
  const { isDark } = useTheme();
  const { color: safeColor, gradient, isGradient } = resolveNameStyle(color, isDark);

  const nameSpan = (
    <span
      className={`${isGradient ? 'rq-grad-text' : ''} ${flair ? 'truncate' : className}`.trim()}
      style={{
        ...(isGradient
          ? { backgroundImage: gradient }
          : { color: safeColor || 'var(--text-primary)' }),
        ...(flair ? {} : style),
      }}
    >
      {name}
    </span>
  );

  if (!flair) {
    return (
      <span
        className={`${isGradient ? 'rq-grad-text' : ''} ${className}`.trim()}
        style={{
          ...(isGradient
            ? { backgroundImage: gradient }
            : { color: safeColor || 'var(--text-primary)' }),
          ...style,
        }}
      >
        {name}
      </span>
    );
  }

  return (
    <span
      className={`inline-flex items-center gap-1 min-w-0 ${className}`.trim()}
      style={style}
    >
      <UserFlairIcon flair={flair} size={flairSize} />
      {nameSpan}
    </span>
  );
}

export default UserAvatar;

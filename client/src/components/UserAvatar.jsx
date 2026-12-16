import { useState } from 'react';
import { BusFront, Compass, Moon, Sparkles, Sun, Trees, Waves, Triangle } from 'lucide-react';
import { useTheme } from '../context/ThemeContext';
import { AVATAR_PRESETS, getFrameStyle, resolveAccessibleNameColor } from '../utils/profileCustomization';

function PresetGlyph({ shape, color, size }) {
  const iconProps = { size: Math.max(12, Math.round(size * 0.52)), color, strokeWidth: 2.2 };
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
    default:
      return <BusFront {...iconProps} />;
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
  const hasFrame = resolvedFrame && resolvedFrame !== 'none';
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

  const pad = hasFrame ? (size <= 28 ? 1.5 : 2) : 0;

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
      }}
    >
      {initials}
    </div>
  );

  const Wrapper = onClick ? 'button' : 'div';

  return (
    <Wrapper
      type={onClick ? 'button' : undefined}
      onClick={onClick}
      className={className}
      style={{
        width: size,
        height: size,
        padding: pad,
        borderRadius: boxRadius,
        background: hasFrame ? frameMeta.gradient : 'transparent',
        border: hasFrame ? 'none' : '1px solid var(--border-color)',
        boxShadow: hasFrame ? `0 0 0 1px rgba(0,0,0,0.08)` : 'none',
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

export function StyledUserName({ name = 'Pasajero', color = '', className = '', style = {} }) {
  const { isDark } = useTheme();
  const safeColor = resolveAccessibleNameColor(color, isDark);

  return (
    <span
      className={className}
      style={{
        color: safeColor || 'var(--text-primary)',
        ...style,
      }}
    >
      {name}
    </span>
  );
}

export default UserAvatar;

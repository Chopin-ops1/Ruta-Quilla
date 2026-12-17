import { Trophy, Zap, Star, Award, MapPin, Pencil } from 'lucide-react';
import { formatRelativeTime } from './communityMeta';
import { UserAvatar, StyledUserName } from '../UserAvatar';
import { ProfileBannerSvg } from '../BarranquillaIllustrations';

export function RankingTab({ data, onOpenUserProfile }) {
  if (!data.length) {
    return (
      <div style={{ textAlign: 'center', padding: 30 }}>
        <Trophy size={28} color="var(--text-muted)" style={{ marginBottom: 8 }} />
        <p style={{ fontSize: 13, color: 'var(--text-muted)', margin: 0 }}>
          Aún no hay contribuidores en el ranking
        </p>
      </div>
    );
  }

  const maxXP = data[0]?.xp || 1;
  const rankBadgeStyle = (rank) => {
    if (rank === 1) return { bg: 'rgba(255, 194, 26, 0.16)', color: 'var(--fare-fg)', border: 'rgba(255, 194, 26, 0.4)' };
    if (rank === 2) return { bg: 'rgba(156, 163, 175, 0.14)', color: 'var(--text-secondary)', border: 'rgba(156, 163, 175, 0.35)' };
    if (rank === 3) return { bg: 'rgba(217, 119, 6, 0.14)', color: '#D97706', border: 'rgba(217, 119, 6, 0.35)' };
    return { bg: 'var(--bg-surface)', color: 'var(--text-muted)', border: 'var(--border-color)' };
  };

  return data.map((u, i) => {
    const badge = rankBadgeStyle(u.rank);
    const barW = Math.max(8, Math.round((u.xp / maxXP) * 100));

    return (
      <button
        key={u._id || u.rank}
        type="button"
        onClick={() => {
          if (u._id) onOpenUserProfile?.(u._id);
        }}
        style={{
          width: '100%',
          display: 'flex',
          alignItems: 'center',
          gap: 10,
          padding: '10px 4px',
          border: 'none',
          borderBottom: i < data.length - 1 ? '1px solid var(--border-color)' : 'none',
          background: 'transparent',
          textAlign: 'left',
          cursor: u._id ? 'pointer' : 'default',
        }}
      >
        <div
          className="font-mono"
          style={{
            width: 26,
            height: 26,
            borderRadius: 7,
            flexShrink: 0,
            background: badge.bg,
            border: `1px solid ${badge.border}`,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            fontSize: 11,
            fontWeight: 800,
            color: badge.color,
          }}
        >
          #{u.rank}
        </div>
        <UserAvatar
          avatar={u.avatar}
          name={u.name}
          frame={u.avatarFrame}
          size={34}
          radius={9}
        />
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 4, gap: 6 }}>
            <StyledUserName
              name={u.name}
              color={u.nameColor}
              flair={u.profileFlair}
              flairSize={12}
              className="truncate"
              style={{ fontSize: 13, fontWeight: 700 }}
            />
            <span className="tabular-nums font-mono" style={{ fontSize: 11, fontWeight: 700, color: u.levelColor, flexShrink: 0 }}>
              {u.xp} XP
            </span>
          </div>
          <div style={{ height: 4, borderRadius: 2, background: 'var(--bg-surface)', overflow: 'hidden' }}>
            <div className="rq-xp-shimmer" style={{ width: `${barW}%`, height: '100%', borderRadius: 2, background: u.levelColor, transition: 'width 0.4s ease' }} />
          </div>
        </div>
        <div
          style={{
            fontSize: 9.5,
            fontWeight: 700,
            color: u.levelColor,
            background: `${u.levelColor}15`,
            border: `1px solid ${u.levelColor}30`,
            borderRadius: 6,
            padding: '3px 8px',
            flexShrink: 0,
            whiteSpace: 'nowrap',
          }}
        >
          {u.levelName}
        </div>
      </button>
    );
  });
}

export function FeedTab({ data }) {
  if (!data.length) {
    return (
      <div style={{ textAlign: 'center', padding: 30 }}>
        <Zap size={28} color="var(--text-muted)" style={{ marginBottom: 8 }} />
        <p style={{ fontSize: 13, color: 'var(--text-muted)', margin: 0 }}>Sin actividad reciente</p>
      </div>
    );
  }

  return data.map((item, i) => (
    <div
      key={i}
      style={{
        display: 'flex',
        alignItems: 'flex-start',
        gap: 10,
        padding: '10px 0',
        borderBottom: i < data.length - 1 ? '1px solid var(--border-color)' : 'none',
      }}
    >
      <span style={{ fontSize: 18, flexShrink: 0, lineHeight: 1.3 }}>{item.icon}</span>
      <div style={{ flex: 1, minWidth: 0 }}>
        <p style={{ margin: 0, fontSize: 12.5, color: 'var(--text-primary)', lineHeight: 1.4 }}>{item.text}</p>
        {item.detail && (
          <p style={{ margin: '3px 0 0', fontSize: 11.5, color: 'var(--text-secondary)' }}>{item.detail}</p>
        )}
      </div>
      <span style={{ fontSize: 10.5, color: 'var(--text-muted)', flexShrink: 0, paddingTop: 2 }}>
        {formatRelativeTime(item.createdAt)}
      </span>
    </div>
  ));
}

export function ProfileTab({ data, onOpenEditProfile }) {
  const nextXP = data.xpToNext > 0 ? data.xpToNext : 0;
  const levelProgress = data.nextLevelName
    ? Math.max(5, 100 - Math.round((nextXP / (data.xp + nextXP)) * 100))
    : 100;

  return (
    <div>
      <div
        className="rq-card"
        style={{
          background: 'var(--bg-card)',
          borderColor: 'var(--border-color)',
          marginBottom: 16,
          textAlign: 'center',
          position: 'relative',
          overflow: 'hidden',
        }}
      >
        <ProfileBannerSvg bannerId={data.profileBanner || 'none'} height={84} />
        {onOpenEditProfile && (
          <button
            type="button"
            onClick={onOpenEditProfile}
            className="rq-chip"
            style={{
              position: 'absolute',
              top: 10,
              right: 10,
              zIndex: 5,
              height: 28,
              padding: '0 10px',
              fontSize: 11,
              fontWeight: 700,
              color: 'var(--text-primary)',
              background: 'color-mix(in srgb, var(--bg-card) 86%, transparent)',
              backdropFilter: 'blur(6px)',
            }}
          >
            <Pencil size={11} color="var(--brand)" /> Editar estilo
          </button>
        )}

        <div style={{ padding: '0 18px 18px', position: 'relative' }}>
          <div style={{ marginTop: -30, marginBottom: 10, display: 'flex', justifyContent: 'center', position: 'relative', zIndex: 2 }}>
            <UserAvatar
              avatar={data.avatar}
              name={data.name}
              frame={data.avatarFrame}
              size={64}
              radius={17}
              style={{ boxShadow: '0 4px 14px rgba(0, 0, 0, 0.35)' }}
            />
          </div>

          <h3 className="font-display" style={{ margin: '0 0 6px', fontSize: 17, fontWeight: 800 }}>
            <StyledUserName
              name={data.name}
              color={data.nameColor}
              flair={data.profileFlair}
              flairSize={14}
            />
          </h3>

        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6, flexWrap: 'wrap' }}>
          <div
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 5,
              padding: '4px 10px',
              borderRadius: 6,
              background: `${data.levelColor}1C`,
              color: data.levelColor,
              fontSize: 11.5,
              fontWeight: 700,
            }}
          >
            <Star size={11} />
            {data.levelName}
          </div>
          {data.profileTitle && (
            <span
              style={{
                padding: '4px 10px',
                borderRadius: 6,
                background: 'color-mix(in srgb, var(--brand) 16%, transparent)',
                color: 'var(--brand)',
                fontSize: 11,
                fontWeight: 700,
              }}
            >
              {data.profileTitle}
            </span>
          )}
        </div>

        {data.bio && (
          <p style={{ margin: '10px auto 0', maxWidth: 340, fontSize: 12, color: 'var(--text-secondary)', lineHeight: 1.45 }}>
            {data.bio}
          </p>
        )}

        {data.favoriteSector && (
          <p style={{ margin: '6px 0 0', fontSize: 11, color: 'var(--caribe)', fontWeight: 600, display: 'inline-flex', alignItems: 'center', gap: 4 }}>
            <MapPin size={11} /> {data.favoriteSector}
          </p>
        )}

        <div style={{ marginTop: 16 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 6 }}>
            <span className="tabular-nums font-mono" style={{ fontSize: 19, fontWeight: 700, color: data.levelColor }}>
              {data.xp} XP
            </span>
            <span className="tabular-nums font-mono" style={{ fontSize: 11, color: 'var(--text-muted)' }}>
              Rango #{data.rank}
            </span>
          </div>
          <div style={{ height: 6, borderRadius: 3, background: 'var(--bg-surface)', border: '1px solid var(--border-color)', overflow: 'hidden' }}>
            <div
              className="rq-xp-shimmer"
              style={{
                width: `${levelProgress}%`,
                height: '100%',
                borderRadius: 3,
                background: data.levelColor,
                transition: 'width 0.6s ease-out',
              }}
            />
          </div>
          {data.nextLevelName && (
            <p style={{ fontSize: 10.5, color: 'var(--text-muted)', marginTop: 6 }}>
              {nextXP} XP para <strong style={{ color: data.levelColor }}>{data.nextLevelName}</strong>
            </p>
          )}
        </div>

        <div style={{ display: 'flex', justifyContent: 'center', gap: 28, marginTop: 14, paddingTop: 12, borderTop: '1px solid var(--border-color)' }}>
          {[
            { label: 'Capturas', value: data.contributions },
            { label: 'Miembro desde', value: new Date(data.memberSince).toLocaleDateString('es-CO', { month: 'short', year: 'numeric' }) },
          ].map((s) => (
            <div key={s.label}>
              <p className="tabular-nums font-mono" style={{ margin: 0, fontSize: 15, fontWeight: 700, color: 'var(--text-primary)' }}>
                {s.value}
              </p>
              <p style={{ margin: '2px 0 0', fontSize: 10, color: 'var(--text-muted)' }}>{s.label}</p>
            </div>
          ))}
        </div>
        </div>
      </div>

      {data.badges?.length > 0 && (
        <div>
          <p className="rq-section-label" style={{ marginBottom: 8, display: 'flex', alignItems: 'center', gap: 5 }}>
            <Award size={12} />
            Insignias ({data.badges.length})
          </p>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
            {data.badges.map((b) => (
              <div
                key={b.id}
                title={b.desc}
                style={{
                  padding: '6px 10px',
                  borderRadius: 8,
                  background: 'var(--bg-card)',
                  border: '1px solid var(--border-color)',
                  fontSize: 11.5,
                  color: 'var(--text-primary)',
                }}
              >
                {b.label}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

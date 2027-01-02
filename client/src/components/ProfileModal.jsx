import { useState, useRef } from 'react';
import { motion as Motion } from 'motion/react';
import {
  X,
  Upload,
  Sparkles,
  Check,
  Loader2,
  Trash2,
  MapPin,
  Award,
  Shield,
  RotateCcw,
  Lock,
  Volume2,
  VolumeX,
  Compass,
  Palette,
  SlidersHorizontal,
  Download,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { useToast } from '../context/ToastContext';
import { usersAPI } from '../services/api';
import {
  fxTap,
  isSoundMuted,
  toggleSoundMuted,
} from '../utils/soundAndHaptics';
import {
  VOICE_OPTIONS,
  getVoiceProfile,
  setVoiceProfile,
  speak,
} from '../utils/voiceGuide';
import {
  NAME_COLOR_PRESETS,
  AVATAR_FRAME_PRESETS,
  AVATAR_PRESETS,
  PROFILE_BANNER_PRESETS,
  PROFILE_FLAIR_PRESETS,
  PROFILE_TITLE_PRESETS,
  APP_ACCENT_PRESETS,
  MAP_MARKER_PRESETS,
  isItemUnlocked,
  compressAvatarFile,
} from '../utils/profileCustomization';
import { UserAvatar, StyledUserName, UserFlairIcon } from './UserAvatar';
import { ProfileBannerSvg } from './BarranquillaIllustrations';

function ProfileModalInner({ user, onClose, onDeleteAccount, onShowLegal, updateUserProfile }) {
  const {
    isDark,
    appAccent,
    setAppAccent,
    mapMarkerStyle,
    setMapMarkerStyle,
    reduceMotion,
    setReduceMotion,
  } = useTheme();
  const toast = useToast();
  const fileInputRef = useRef(null);

  const userLevel = Number(user?.level) || 1;
  const isAdminUser = user?.role === 'admin' || Boolean(user?.isPremium);

  const [tab, setTab] = useState('personalize');
  const [name, setName] = useState(user?.name || '');
  const [avatar, setAvatar] = useState(user?.avatar || '');
  const [nameColor, setNameColor] = useState(user?.nameColor || '');
  const [avatarFrame, setAvatarFrame] = useState(user?.avatarFrame || 'none');
  const [profileBanner, setProfileBanner] = useState(user?.profileBanner || 'none');
  const [profileFlair, setProfileFlair] = useState(user?.profileFlair || '');
  const [profileTitle, setProfileTitle] = useState(user?.profileTitle || '');
  const [favoriteSector, setFavoriteSector] = useState(user?.favoriteSector || '');
  const [bio, setBio] = useState(user?.bio || '');
  const [compressing, setCompressing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [exporting, setExporting] = useState(false);

  const handleExportData = async () => {
    if (exporting) return;
    fxTap();
    setExporting(true);
    try {
      const res = await usersAPI.exportMyData();
      const payload = res?.data ?? res;
      const dateStr = new Date().toISOString().slice(0, 10);
      const filename = `rutaquilla-mis-datos-${dateStr}.json`;
      const jsonText = JSON.stringify(payload, null, 2);
      const blob = new Blob([jsonText], { type: 'application/json;charset=utf-8' });

      if (
        typeof navigator !== 'undefined' &&
        typeof navigator.canShare === 'function' &&
        typeof navigator.share === 'function' &&
        typeof File === 'function'
      ) {
        try {
          const file = new File([blob], filename, { type: 'application/json' });
          if (navigator.canShare({ files: [file] })) {
            await navigator.share({
              title: 'Mis datos personales — RutaQuilla',
              files: [file],
            });
            toast.success('Copia JSON de tus datos lista para guardar o compartir.');
            return;
          }
        } catch (shareErr) {
          if (shareErr?.name === 'AbortError') return;
        }
      }

      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = filename;
      anchor.rel = 'noopener';
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1500);
      toast.success('Descarga iniciada: ' + filename);
    } catch (err) {
      toast.error(err?.message || 'No pudimos exportar tus datos. Intenta de nuevo.');
    } finally {
      setExporting(false);
    }
  };

  // Preferencias locales de viaje y app (M2, M4)
  const [activeVoiceId, setActiveVoiceId] = useState(() => getVoiceProfile());
  const [soundMuted, setSoundMuted] = useState(() => isSoundMuted());

  const handleFileChange = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setCompressing(true);
    try {
      const compressed = await compressAvatarFile(file);
      setAvatar(compressed);
      toast.info('Foto lista — guarda para aplicar');
    } catch (err) {
      toast.error(err?.message || 'No se pudo procesar la foto');
    } finally {
      setCompressing(false);
    }
  };

  const handleSave = async (e) => {
    e.preventDefault();
    const cleanName = name.trim();
    if (cleanName.length < 2) {
      toast.error('El nombre debe tener al menos 2 caracteres');
      return;
    }
    setSaving(true);
    try {
      await updateUserProfile({
        name: cleanName,
        avatar,
        nameColor,
        avatarFrame,
        profileBanner,
        profileFlair,
        profileTitle,
        favoriteSector,
        bio,
      });
      fxTap();
      toast.celebrate('¡Tu estilo en RutaQuilla ha sido actualizado!');
      onClose();
    } catch (err) {
      toast.error(err?.message || 'No pudimos guardar los cambios');
    } finally {
      setSaving(false);
    }
  };

  const hasGooglePhoto = Boolean(user?.googleAvatar);
  const solidColors = NAME_COLOR_PRESETS.filter((c) => !c.isGradient);
  const gradientColors = NAME_COLOR_PRESETS.filter((c) => c.isGradient);

  return (
    <div className="fixed inset-0 z-[2100] flex items-center justify-center rq-modal-backdrop">
      <div
        className="fixed inset-0"
        onClick={onClose}
        style={{
          background: 'rgba(13, 16, 20, 0.72)',
          backdropFilter: 'blur(6px)',
          WebkitBackdropFilter: 'blur(6px)',
        }}
      />

      <Motion.div
        initial={{ opacity: 0, scale: 0.96, y: 12 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ type: 'spring', stiffness: 360, damping: 28 }}
        className="relative z-10 w-full rq-card rq-modal-dialog"
        style={{
          maxWidth: 480,
          borderRadius: 20,
          background: 'var(--bg-card)',
          border: '1px solid var(--border-color)',
          boxShadow: 'var(--shadow-lg)',
        }}
      >
        {/* Header del modal */}
        <div
          className="flex items-center justify-between px-4 py-3 flex-shrink-0"
          style={{ borderBottom: '1px solid var(--border-color)', background: 'var(--bg-surface)' }}
        >
          <div className="flex items-center gap-2 min-w-0">
            <Sparkles size={16} color="var(--brand)" className="flex-shrink-0" />
            <h2 className="font-display m-0 text-[15px] font-bold truncate" style={{ color: 'var(--text-primary)' }}>
              Mi perfil y estilo
            </h2>
          </div>
          <button type="button" onClick={onClose} className="rq-icon-btn" style={{ width: 30, height: 30 }} aria-label="Cerrar">
            <X size={15} />
          </button>
        </div>

        {/* Selector de pestañas (3 tabs compactos y responsivos) */}
        <div className="px-3.5 sm:px-4 pt-2.5 pb-1 flex-shrink-0">
          <div
            className="flex p-1 rounded-xl gap-1"
            style={{ background: 'var(--bg-surface)', border: '1px solid var(--border-color)' }}
          >
            {[
              { id: 'personalize', label: 'Personalizar' },
              { id: 'travel', label: 'Viaje y App' },
              { id: 'account', label: 'Cuenta' },
            ].map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => {
                  fxTap();
                  setTab(t.id);
                }}
                style={{
                  position: 'relative',
                  flex: 1,
                  padding: '7px 4px',
                  borderRadius: 8,
                  border: 'none',
                  background: 'transparent',
                  cursor: 'pointer',
                  fontSize: 12,
                  fontWeight: 700,
                  whiteSpace: 'nowrap',
                  color: tab === t.id ? 'var(--plate-fg)' : 'var(--text-muted)',
                }}
              >
                {tab === t.id && (
                  <Motion.div
                    layoutId="profile-modal-tab-pill"
                    transition={{ type: 'spring', stiffness: 460, damping: 32 }}
                    style={{
                      position: 'absolute',
                      inset: 0,
                      borderRadius: 8,
                      background: 'var(--plate-bg)',
                    }}
                  />
                )}
                <span style={{ position: 'relative', zIndex: 1 }}>{t.label}</span>
              </button>
            ))}
          </div>
        </div>

        {tab === 'personalize' ? (
          <form onSubmit={handleSave} className="rq-modal-body px-3.5 sm:px-4 py-3 space-y-4">
            {/* Tarjeta de vista previa en vivo estilo Passport Quilla */}
            <div
              className="rounded-2xl overflow-hidden"
              style={{
                background: 'var(--bg-surface)',
                border: '1px solid var(--border-color)',
              }}
            >
              <ProfileBannerSvg bannerId={profileBanner} height={74} />
              <div className="px-3.5 pb-3.5 flex items-start gap-3" style={{ marginTop: -22, position: 'relative', zIndex: 2 }}>
                <UserAvatar
                  avatar={avatar}
                  name={name || user?.name}
                  frame={avatarFrame}
                  size={56}
                  radius={15}
                  style={{ boxShadow: '0 4px 12px rgba(0,0,0,0.34)' }}
                />
                <div className="min-w-0 flex-1 pt-6">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <StyledUserName
                      name={name.trim() || user?.name || 'Pasajero'}
                      color={nameColor}
                      flair={profileFlair}
                      flairSize={13}
                      className="font-display text-[15px] font-extrabold max-w-full"
                    />
                    {profileTitle.trim() && (
                      <span
                        style={{
                          fontSize: 10,
                          fontWeight: 700,
                          padding: '1.5px 7px',
                          borderRadius: 999,
                          background: 'color-mix(in srgb, var(--brand) 16%, transparent)',
                          color: 'var(--brand)',
                        }}
                      >
                        {profileTitle.trim()}
                      </span>
                    )}
                  </div>
                  {bio.trim() ? (
                    <p className="text-[11.5px] m-0 mt-0.5 line-clamp-2" style={{ color: 'var(--text-secondary)' }}>
                      {bio.trim()}
                    </p>
                  ) : (
                    <p className="text-[11px] m-0 mt-0.5" style={{ color: 'var(--text-muted)' }}>
                      Así te verán en el foro y ranking comunitario
                    </p>
                  )}
                  <div className="flex items-center gap-2.5 mt-1 text-[10.5px] flex-wrap" style={{ color: 'var(--text-muted)' }}>
                    <span className="inline-flex items-center gap-1">
                      <Award size={11} color="var(--brand)" /> Nivel {userLevel} · {user?.xp || 0} XP
                    </span>
                    {favoriteSector.trim() && (
                      <span className="inline-flex items-center gap-1 truncate">
                        <MapPin size={10} color="var(--caribe)" /> {favoriteSector.trim()}
                      </span>
                    )}
                  </div>
                </div>
              </div>
            </div>

            {/* Banner arquitectónico de Barranquilla (P3) */}
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-[11.5px] font-bold uppercase tracking-wider" style={{ color: 'var(--text-secondary)' }}>
                  Banner de tarjeta pública
                </label>
                <span className="text-[10px]" style={{ color: 'var(--text-muted)' }}>
                  Barranquilla
                </span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {PROFILE_BANNER_PRESETS.map((b) => {
                  const unlocked = isItemUnlocked(b, userLevel, isAdminUser);
                  const active = profileBanner === b.id;
                  return (
                    <button
                      key={b.id}
                      type="button"
                      title={unlocked ? b.desc : `Desbloquea en Nivel ${b.minLevel}`}
                      onClick={() => {
                        if (!unlocked) {
                          toast.info(`Banner "${b.label}" se desbloquea en Nivel ${b.minLevel}`);
                          return;
                        }
                        fxTap();
                        setProfileBanner(b.id);
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full text-[11.5px] font-semibold"
                      style={{
                        cursor: unlocked ? 'pointer' : 'not-allowed',
                        opacity: unlocked ? 1 : 0.56,
                        background: active ? 'color-mix(in srgb, var(--brand) 16%, transparent)' : 'var(--bg-surface)',
                        border: `1.5px solid ${active ? 'var(--brand)' : 'var(--border-color)'}`,
                        color: active ? 'var(--text-primary)' : 'var(--text-secondary)',
                      }}
                    >
                      {!unlocked && <Lock size={10} />}
                      <span>{b.label}</span>
                      {!unlocked && (
                        <span className="font-mono text-[9.5px]" style={{ color: 'var(--fare-fg)' }}>
                          Nv.{b.minLevel}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Foto de perfil y 14 avatares (P5) */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <label className="text-[11.5px] font-bold uppercase tracking-wider" style={{ color: 'var(--text-secondary)' }}>
                  Foto o avatar caribeño
                </label>
                {avatar && (
                  <button
                    type="button"
                    onClick={() => {
                      fxTap();
                      setAvatar('');
                    }}
                    className="text-[11px] font-semibold inline-flex items-center gap-1"
                    style={{ background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer' }}
                  >
                    <RotateCcw size={11} /> Usar iniciales
                  </button>
                )}
              </div>

              <div className="flex flex-wrap gap-2 mb-2.5">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={handleFileChange}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={compressing}
                  className="rq-chip"
                  style={{ height: 34, padding: '0 12px', color: 'var(--text-primary)', fontWeight: 600 }}
                >
                  {compressing ? <Loader2 size={13} className="animate-spin" /> : <Upload size={13} color="var(--brand)" />}
                  <span className="text-[12px]">{compressing ? 'Procesando...' : 'Subir foto'}</span>
                </button>

                {hasGooglePhoto && (
                  <button
                    type="button"
                    onClick={() => {
                      fxTap();
                      setAvatar(user.googleAvatar);
                    }}
                    className="rq-chip"
                    style={{
                      height: 34,
                      padding: '0 11px',
                      borderColor: avatar === user.googleAvatar ? 'var(--caribe)' : 'var(--border-color)',
                      background: avatar === user.googleAvatar ? 'color-mix(in srgb, var(--caribe) 12%, transparent)' : 'var(--bg-surface)',
                      color: 'var(--text-primary)',
                      fontWeight: 600,
                    }}
                  >
                    <img
                      src={user.googleAvatar}
                      alt=""
                      referrerPolicy="no-referrer"
                      style={{ width: 18, height: 18, borderRadius: 99, objectFit: 'cover' }}
                    />
                    <span className="text-[11.5px]">Foto de Google</span>
                  </button>
                )}
              </div>

              <div className="grid grid-cols-7 gap-1 sm:gap-1.5">
                {AVATAR_PRESETS.map((preset) => {
                  const selected = avatar === preset.id;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      title={preset.label}
                      onClick={() => {
                        fxTap();
                        setAvatar(preset.id);
                      }}
                      className="flex items-center justify-center rounded-xl transition-transform"
                      style={{
                        padding: 2,
                        border: `2px solid ${selected ? 'var(--brand)' : 'transparent'}`,
                        background: 'transparent',
                        cursor: 'pointer',
                        transform: selected ? 'scale(1.06)' : 'none',
                      }}
                    >
                      <UserAvatar avatar={preset.id} name={name} size={30} />
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Marco del avatar (P2 + P6) */}
            <div>
              <label className="block text-[11.5px] font-bold uppercase tracking-wider mb-1.5" style={{ color: 'var(--text-secondary)' }}>
                Marco decorativo
              </label>
              <div className="flex flex-wrap gap-1.5">
                {AVATAR_FRAME_PRESETS.map((fr) => {
                  const unlocked = isItemUnlocked(fr, userLevel, isAdminUser);
                  const active = avatarFrame === fr.id;
                  return (
                    <button
                      key={fr.id}
                      type="button"
                      title={unlocked ? fr.label : `Desbloquea en Nivel ${fr.minLevel}`}
                      onClick={() => {
                        if (!unlocked) {
                          toast.info(`El marco animado "${fr.label}" se desbloquea en Nivel ${fr.minLevel}`);
                          return;
                        }
                        fxTap();
                        setAvatarFrame(fr.id);
                      }}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-full text-[11.5px] font-semibold"
                      style={{
                        cursor: unlocked ? 'pointer' : 'not-allowed',
                        opacity: unlocked ? 1 : 0.56,
                        background: active ? 'color-mix(in srgb, var(--brand) 16%, transparent)' : 'var(--bg-surface)',
                        border: `1.5px solid ${active ? 'var(--brand)' : 'var(--border-color)'}`,
                        color: active ? 'var(--text-primary)' : 'var(--text-secondary)',
                      }}
                    >
                      {!unlocked ? (
                        <Lock size={10} />
                      ) : (
                        <span
                          style={{
                            width: 10,
                            height: 10,
                            borderRadius: '50%',
                            background: fr.id === 'none' ? 'var(--border-color)' : fr.gradient,
                          }}
                        />
                      )}
                      <span>{fr.label}</span>
                      {fr.animated && unlocked && (
                        <span className="text-[9px] font-mono uppercase" style={{ color: 'var(--fare-fg)' }}>
                          vivo
                        </span>
                      )}
                      {!unlocked && (
                        <span className="font-mono text-[9.5px]" style={{ color: 'var(--fare-fg)' }}>
                          Nv.{fr.minLevel}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Colores sólidos + degradados animados del nombre (P1 + P6) */}
            <div className="space-y-2.5">
              <div>
                <label className="block text-[11.5px] font-bold uppercase tracking-wider mb-1.5" style={{ color: 'var(--text-secondary)' }}>
                  Color de tu nombre
                </label>
                <div className="flex flex-wrap items-center gap-1.5">
                  {solidColors.map((c) => {
                    const active = nameColor.toUpperCase() === c.hex.toUpperCase();
                    const displaySwatch = c.hex ? (isDark ? c.hex : (c.lightHex || c.hex)) : 'var(--text-primary)';
                    return (
                      <button
                        key={c.id}
                        type="button"
                        title={c.label}
                        onClick={() => {
                          fxTap();
                          setNameColor(c.hex);
                        }}
                        aria-label={`Color ${c.label}`}
                        style={{
                          width: 26,
                          height: 26,
                          borderRadius: '50%',
                          background: displaySwatch,
                          border: active ? '2.5px solid var(--bg-card)' : '1px solid var(--border-color)',
                          boxShadow: active ? `0 0 0 2px ${c.hex || 'var(--brand)'}` : 'none',
                          cursor: 'pointer',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                        }}
                      >
                        {active && <Check size={12} color={isDark && c.hex === '#FFC21A' ? '#0D1014' : '#FFFFFF'} strokeWidth={3} />}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <span className="block text-[10.5px] font-semibold mb-1.5" style={{ color: 'var(--text-muted)' }}>
                  Degradados animados
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {gradientColors.map((c) => {
                    const unlocked = isItemUnlocked(c, userLevel, isAdminUser);
                    const active = nameColor.toLowerCase() === c.hex.toLowerCase();
                    return (
                      <button
                        key={c.id}
                        type="button"
                        title={unlocked ? c.label : `Desbloquea en Nivel ${c.minLevel}`}
                        onClick={() => {
                          if (!unlocked) {
                            toast.info(`El degradado "${c.label}" se desbloquea en Nivel ${c.minLevel}`);
                            return;
                          }
                          fxTap();
                          setNameColor(c.hex);
                        }}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold"
                        style={{
                          cursor: unlocked ? 'pointer' : 'not-allowed',
                          opacity: unlocked ? 1 : 0.56,
                          background: active ? 'color-mix(in srgb, var(--brand) 16%, transparent)' : 'var(--bg-surface)',
                          border: `1.5px solid ${active ? 'var(--brand)' : 'var(--border-color)'}`,
                          color: active ? 'var(--text-primary)' : 'var(--text-secondary)',
                        }}
                      >
                        {!unlocked ? (
                          <Lock size={10} />
                        ) : (
                          <span style={{ width: 10, height: 10, borderRadius: '50%', background: c.gradient }} />
                        )}
                        <span>{c.label}</span>
                        {!unlocked && (
                          <span className="font-mono text-[9.5px]" style={{ color: 'var(--fare-fg)' }}>
                            Nv.{c.minLevel}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Insignia junto al nombre (Flair P4) */}
            <div>
              <label className="block text-[11.5px] font-bold uppercase tracking-wider mb-1.5" style={{ color: 'var(--text-secondary)' }}>
                Símbolo junto a tu nombre
              </label>
              <div className="flex flex-wrap gap-1.5">
                {PROFILE_FLAIR_PRESETS.map((fl) => {
                  const active = profileFlair === fl.id;
                  return (
                    <button
                      key={fl.id || 'none'}
                      type="button"
                      onClick={() => {
                        fxTap();
                        setProfileFlair(fl.id);
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold"
                      style={{
                        cursor: 'pointer',
                        background: active ? 'color-mix(in srgb, var(--brand) 16%, transparent)' : 'var(--bg-surface)',
                        border: `1.5px solid ${active ? 'var(--brand)' : 'var(--border-color)'}`,
                        color: active ? 'var(--text-primary)' : 'var(--text-secondary)',
                      }}
                    >
                      {fl.iconName && <UserFlairIcon flair={fl.id} size={11} />}
                      <span>{fl.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Nombre, sector y distintivos */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div>
                <label htmlFor="profile-name-input" className="block text-[11px] font-semibold mb-1" style={{ color: 'var(--text-secondary)' }}>
                  Nombre público
                </label>
                <input
                  id="profile-name-input"
                  type="text"
                  maxLength={80}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full rounded-xl px-3 py-2 text-[13px] outline-none rq-plain-input"
                  style={{
                    background: 'var(--bg-surface)',
                    border: '1px solid var(--border-color)',
                    color: 'var(--text-primary)',
                  }}
                />
              </div>
              <div>
                <label htmlFor="profile-sector-input" className="block text-[11px] font-semibold mb-1" style={{ color: 'var(--text-secondary)' }}>
                  Sector o barrio frecuente
                </label>
                <input
                  id="profile-sector-input"
                  type="text"
                  maxLength={60}
                  placeholder="Ej. Calle 72, Soledad..."
                  value={favoriteSector}
                  onChange={(e) => setFavoriteSector(e.target.value)}
                  className="w-full rounded-xl px-3 py-2 text-[13px] outline-none rq-plain-input"
                  style={{
                    background: 'var(--bg-surface)',
                    border: '1px solid var(--border-color)',
                    color: 'var(--text-primary)',
                  }}
                />
              </div>
            </div>

            {/* Distintivo */}
            <div>
              <label className="block text-[11px] font-semibold mb-1.5" style={{ color: 'var(--text-secondary)' }}>
                Distintivo junto a tu nombre
              </label>
              <div className="flex flex-wrap gap-1.5">
                {PROFILE_TITLE_PRESETS.map((titleOpt) => {
                  const label = titleOpt || 'Ninguno';
                  const active = profileTitle === titleOpt;
                  return (
                    <button
                      key={label}
                      type="button"
                      onClick={() => {
                        fxTap();
                        setProfileTitle(titleOpt);
                      }}
                      className="px-2.5 py-1 rounded-full text-[11px] font-semibold"
                      style={{
                        cursor: 'pointer',
                        background: active ? 'var(--plate-bg)' : 'var(--bg-surface)',
                        color: active ? 'var(--plate-fg)' : 'var(--text-secondary)',
                        border: '1px solid var(--border-color)',
                      }}
                    >
                      {label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Biografía corta */}
            <div>
              <div className="flex items-center justify-between mb-1">
                <label htmlFor="profile-bio-input" className="text-[11px] font-semibold" style={{ color: 'var(--text-secondary)' }}>
                  Sobre ti (opcional)
                </label>
                <span className="text-[10px] font-mono" style={{ color: 'var(--text-muted)' }}>
                  {bio.length}/140
                </span>
              </div>
              <textarea
                id="profile-bio-input"
                rows={2}
                maxLength={140}
                placeholder="Ej. Tomo la C20 hacia el Centro todas las mañanas."
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                className="w-full rounded-xl px-3 py-2 text-[12.5px] outline-none resize-none rq-plain-input"
                style={{
                  background: 'var(--bg-surface)',
                  border: '1px solid var(--border-color)',
                  color: 'var(--text-primary)',
                }}
              />
            </div>

            <div className="pt-1 pb-2">
              <button
                type="submit"
                disabled={saving}
                className="rq-btn-primary rq-pressable w-full"
                style={{ padding: '12px', fontSize: 13.5 }}
              >
                {saving ? <Loader2 size={15} className="animate-spin" /> : <Check size={15} />}
                {saving ? 'Guardando cambios...' : 'Guardar personalización'}
              </button>
            </div>
          </form>
        ) : tab === 'travel' ? (
          <div className="rq-modal-body px-3.5 sm:px-4 py-3.5 space-y-4">
            {/* Acento visual de la app (M2) */}
            <div
              className="rounded-2xl p-3.5 space-y-2.5"
              style={{ background: 'var(--bg-surface)', border: '1px solid var(--border-color)' }}
            >
              <div className="flex items-center gap-2">
                <Palette size={14} color="var(--brand)" />
                <span className="text-[12px] font-bold uppercase tracking-wider" style={{ color: 'var(--text-primary)' }}>
                  Color principal de tu interfaz
                </span>
              </div>
              <p className="text-[11px] m-0" style={{ color: 'var(--text-muted)' }}>
                Personaliza el color de acento en botones y placas de navegación (se guarda en este dispositivo).
              </p>
              <div className="grid grid-cols-2 gap-2">
                {APP_ACCENT_PRESETS.map((ac) => {
                  const active = appAccent === ac.id;
                  return (
                    <button
                      key={ac.id}
                      type="button"
                      onClick={() => {
                        fxTap();
                        setAppAccent(ac.id);
                      }}
                      className="flex items-center gap-2 px-3 py-2 rounded-xl text-[12px] font-semibold"
                      style={{
                        cursor: 'pointer',
                        background: active ? 'color-mix(in srgb, var(--brand) 14%, var(--bg-card))' : 'var(--bg-card)',
                        border: `1.5px solid ${active ? 'var(--brand)' : 'var(--border-color)'}`,
                        color: 'var(--text-primary)',
                      }}
                    >
                      <span
                        style={{
                          width: 14,
                          height: 14,
                          borderRadius: '50%',
                          background: ac.swatch,
                          flexShrink: 0,
                        }}
                      />
                      <span className="truncate">{ac.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Marcador GPS propio en el mapa (M2) */}
            <div
              className="rounded-2xl p-3.5 space-y-2.5"
              style={{ background: 'var(--bg-surface)', border: '1px solid var(--border-color)' }}
            >
              <div className="flex items-center gap-2">
                <Compass size={14} color="var(--caribe)" />
                <span className="text-[12px] font-bold uppercase tracking-wider" style={{ color: 'var(--text-primary)' }}>
                  Tu marcador GPS en el mapa
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                {MAP_MARKER_PRESETS.map((mk) => {
                  const active = mapMarkerStyle === mk.id;
                  return (
                    <button
                      key={mk.id}
                      type="button"
                      onClick={() => {
                        fxTap();
                        setMapMarkerStyle(mk.id);
                      }}
                      className="text-left p-2.5 rounded-xl"
                      style={{
                        cursor: 'pointer',
                        background: active ? 'color-mix(in srgb, var(--brand) 14%, var(--bg-card))' : 'var(--bg-card)',
                        border: `1.5px solid ${active ? 'var(--brand)' : 'var(--border-color)'}`,
                      }}
                    >
                      <div className="text-[12px] font-bold" style={{ color: 'var(--text-primary)' }}>
                        {mk.label}
                      </div>
                      <div className="text-[10.5px] mt-0.5 leading-snug" style={{ color: 'var(--text-muted)' }}>
                        {mk.desc}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Voz guía y accesibilidad (M4) */}
            <div
              className="rounded-2xl p-3.5 space-y-3"
              style={{ background: 'var(--bg-surface)', border: '1px solid var(--border-color)' }}
            >
              <div className="flex items-center gap-2">
                <SlidersHorizontal size={14} color="var(--mangle)" />
                <span className="text-[12px] font-bold uppercase tracking-wider" style={{ color: 'var(--text-primary)' }}>
                  Voz guía, audio y animaciones
                </span>
              </div>

              <div>
                <span className="block text-[11px] font-semibold mb-1.5" style={{ color: 'var(--text-secondary)' }}>
                  Voz de navegación en Modo GO
                </span>
                <div className="grid grid-cols-3 gap-1.5">
                  {VOICE_OPTIONS.map((v) => {
                    const active = activeVoiceId === v.id;
                    return (
                      <button
                        key={v.id}
                        type="button"
                        onClick={() => {
                          fxTap();
                          setVoiceProfile(v.id);
                          setActiveVoiceId(v.id);
                          speak(`Hola, soy ${v.label}. Te guiaré en tu ruta.`, { force: true });
                        }}
                        className="p-2 rounded-xl text-center"
                        style={{
                          cursor: 'pointer',
                          background: active ? 'var(--plate-bg)' : 'var(--bg-card)',
                          color: active ? 'var(--plate-fg)' : 'var(--text-primary)',
                          border: `1.5px solid ${active ? 'var(--brand)' : 'var(--border-color)'}`,
                        }}
                      >
                        <div className="text-[12px] font-bold">{v.label}</div>
                        <div className="text-[9.5px] opacity-80">{v.tag}</div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="flex items-center justify-between gap-3 pt-1 border-t" style={{ borderColor: 'var(--border-color)' }}>
                <div className="min-w-0">
                  <div className="text-[12px] font-semibold" style={{ color: 'var(--text-primary)' }}>
                    Efectos de sonido y vibración
                  </div>
                  <div className="text-[10.5px]" style={{ color: 'var(--text-muted)' }}>
                    Tonos sutiles al tocar botones o hallar rutas
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    const nextMuted = toggleSoundMuted();
                    setSoundMuted(nextMuted);
                    if (!nextMuted) fxTap();
                  }}
                  className="rq-chip flex-shrink-0"
                  style={{
                    height: 32,
                    padding: '0 10px',
                    borderColor: !soundMuted ? 'var(--mangle)' : 'var(--border-color)',
                    color: !soundMuted ? 'var(--mangle)' : 'var(--text-muted)',
                  }}
                >
                  {soundMuted ? <VolumeX size={13} /> : <Volume2 size={13} />}
                  <span className="text-[11px] font-bold">{soundMuted ? 'Silenciado' : 'Activo'}</span>
                </button>
              </div>

              <div className="flex items-center justify-between gap-3 pt-1 border-t" style={{ borderColor: 'var(--border-color)' }}>
                <div className="min-w-0">
                  <div className="text-[12px] font-semibold" style={{ color: 'var(--text-primary)' }}>
                    Reducir animaciones
                  </div>
                  <div className="text-[10.5px]" style={{ color: 'var(--text-muted)' }}>
                    Desactiva efectos continuos para mayor comodidad visual
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    fxTap();
                    setReduceMotion(!reduceMotion);
                  }}
                  className="rq-chip flex-shrink-0"
                  style={{
                    height: 32,
                    padding: '0 10px',
                    borderColor: reduceMotion ? 'var(--brand)' : 'var(--border-color)',
                    color: reduceMotion ? 'var(--brand)' : 'var(--text-secondary)',
                  }}
                >
                  <span className="text-[11px] font-bold">{reduceMotion ? 'Activado' : 'Normal'}</span>
                </button>
              </div>
            </div>
          </div>
        ) : (
          <div className="rq-modal-body px-4 py-4 space-y-3">
            <div
              className="rounded-2xl p-3.5 space-y-2.5"
              style={{ background: 'var(--bg-surface)', border: '1px solid var(--border-color)' }}
            >
              <div>
                <span className="block text-[10.5px] font-semibold uppercase" style={{ color: 'var(--text-muted)' }}>
                  Correo electrónico
                </span>
                <span className="text-[13px] font-semibold" style={{ color: 'var(--text-primary)' }}>
                  {user?.email}
                </span>
              </div>
              <div className="grid grid-cols-3 gap-2 pt-1">
                <div className="p-2 rounded-xl text-center" style={{ background: 'var(--bg-card)', border: '1px solid var(--border-color)' }}>
                  <div className="font-mono text-[14px] font-bold" style={{ color: 'var(--brand)' }}>{userLevel}</div>
                  <div className="text-[10px]" style={{ color: 'var(--text-muted)' }}>Nivel</div>
                </div>
                <div className="p-2 rounded-xl text-center" style={{ background: 'var(--bg-card)', border: '1px solid var(--border-color)' }}>
                  <div className="font-mono text-[14px] font-bold" style={{ color: 'var(--caribe)' }}>{user?.xp || 0}</div>
                  <div className="text-[10px]" style={{ color: 'var(--text-muted)' }}>Quilla XP</div>
                </div>
                <div className="p-2 rounded-xl text-center" style={{ background: 'var(--bg-card)', border: '1px solid var(--border-color)' }}>
                  <div className="font-mono text-[14px] font-bold" style={{ color: 'var(--mangle)' }}>{user?.contributions || 0}</div>
                  <div className="text-[10px]" style={{ color: 'var(--text-muted)' }}>Aportes</div>
                </div>
              </div>
              <div className="flex items-center gap-2 text-[11.5px] pt-1" style={{ color: 'var(--text-secondary)' }}>
                <Shield size={13} color="var(--mangle)" />
                <span>
                  Acceso:{' '}
                  {user?.authProvider === 'google'
                    ? 'Cuenta Google'
                    : user?.authProvider === 'both'
                      ? 'Google y Contraseña'
                      : 'Correo y Contraseña'}
                </span>
              </div>
            </div>

            <div
              className="rounded-2xl p-3.5 space-y-2.5"
              style={{
                background: 'var(--bg-surface)',
                border: '1px solid var(--border-color)',
              }}
            >
              <div className="flex items-center gap-2">
                <Shield size={14} color="var(--caribe)" />
                <p className="text-[12.5px] font-bold m-0" style={{ color: 'var(--text-primary)' }}>
                  Privacidad y Habeas Data (Ley 1581)
                </p>
              </div>
              <p className="text-[11.5px] m-0 leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                Descarga una copia portátil en JSON con tus datos de cuenta, aportes y registros de consentimiento.
              </p>
              <button
                type="button"
                onClick={handleExportData}
                disabled={exporting}
                className="rq-btn-secondary rq-pressable w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 text-[12px] font-bold"
                style={{
                  borderRadius: 12,
                  opacity: exporting ? 0.7 : 1,
                  cursor: exporting ? 'wait' : 'pointer',
                }}
              >
                {exporting ? <Loader2 size={14} className="animate-spin" /> : <Download size={14} color="var(--caribe)" />}
                {exporting ? 'Preparando copia...' : 'Descargar mis datos (JSON)'}
              </button>
              <div className="flex flex-wrap gap-1.5 pt-0.5">
                {[
                  { id: 'privacy', label: 'Privacidad' },
                  { id: 'terms', label: 'Términos' },
                  { id: 'cookies', label: 'Cookies' },
                  { id: 'licenses', label: 'Licencias' },
                ].map((doc) => (
                  <button
                    key={doc.id}
                    type="button"
                    onClick={() => {
                      fxTap();
                      onShowLegal?.(doc.id);
                    }}
                    className="rq-chip rq-pressable"
                    style={{
                      padding: '4px 10px',
                      fontSize: 11,
                      fontWeight: 600,
                      color: 'var(--text-secondary)',
                      background: 'var(--bg-card)',
                      borderColor: 'var(--border-color)',
                      cursor: 'pointer',
                    }}
                  >
                    {doc.label}
                  </button>
                ))}
              </div>
            </div>

            {user?.role !== 'admin' && onDeleteAccount && (
              <div
                className="rounded-2xl p-3.5"
                style={{
                  background: 'rgba(229, 72, 77, 0.06)',
                  border: '1px solid rgba(229, 72, 77, 0.24)',
                }}
              >
                <p className="text-[12.5px] font-bold m-0 mb-1" style={{ color: 'var(--carnaval)' }}>
                  Zona de cuenta
                </p>
                <p className="text-[11.5px] m-0 mb-3" style={{ color: 'var(--text-secondary)' }}>
                  Si deseas dejar de usar RutaQuilla puedes eliminar tu cuenta de forma permanente.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onDeleteAccount();
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-[12px] font-bold"
                  style={{
                    background: 'transparent',
                    border: '1px solid rgba(229, 72, 77, 0.45)',
                    color: 'var(--carnaval)',
                    cursor: 'pointer',
                  }}
                >
                  <Trash2 size={13} /> Eliminar mi cuenta
                </button>
              </div>
            )}
          </div>
        )}
      </Motion.div>
    </div>
  );
}

export default function ProfileModal({ isOpen, onClose, onDeleteAccount, onShowLegal }) {
  const { user, updateUserProfile } = useAuth();
  if (!isOpen || !user) return null;
  const resetKey = `${user.id || user._id || ''}-${user.avatar || ''}-${user.nameColor || ''}-${user.avatarFrame || ''}-${user.profileBanner || ''}-${user.profileFlair || ''}`;
  return (
    <ProfileModalInner
      key={resetKey}
      user={user}
      onClose={onClose}
      onDeleteAccount={onDeleteAccount}
      onShowLegal={onShowLegal}
      updateUserProfile={updateUserProfile}
    />
  );
}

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
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { useToast } from '../context/ToastContext';
import { fxTap } from '../utils/soundAndHaptics';
import {
  NAME_COLOR_PRESETS,
  AVATAR_FRAME_PRESETS,
  AVATAR_PRESETS,
  PROFILE_TITLE_PRESETS,
  compressAvatarFile,
} from '../utils/profileCustomization';
import { UserAvatar, StyledUserName } from './UserAvatar';

function ProfileModalInner({ user, onClose, onDeleteAccount, updateUserProfile }) {
  const { isDark } = useTheme();
  const toast = useToast();
  const fileInputRef = useRef(null);

  const [tab, setTab] = useState('personalize');
  const [name, setName] = useState(user?.name || '');
  const [avatar, setAvatar] = useState(user?.avatar || '');
  const [nameColor, setNameColor] = useState(user?.nameColor || '');
  const [avatarFrame, setAvatarFrame] = useState(user?.avatarFrame || 'none');
  const [profileTitle, setProfileTitle] = useState(user?.profileTitle || '');
  const [favoriteSector, setFavoriteSector] = useState(user?.favoriteSector || '');
  const [bio, setBio] = useState(user?.bio || '');
  const [compressing, setCompressing] = useState(false);
  const [saving, setSaving] = useState(false);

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
        profileTitle,
        favoriteSector,
        bio,
      });
      fxTap();
      toast.success('¡Perfil actualizado!');
      onClose();
    } catch (err) {
      toast.error(err?.message || 'No pudimos guardar los cambios');
    } finally {
      setSaving(false);
    }
  };

  const hasGooglePhoto = Boolean(user?.googleAvatar);

  return (
    <div className="fixed inset-0 z-[2100] flex items-center justify-center p-3 sm:p-4">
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
        className="relative z-10 w-full flex flex-col rq-card"
        style={{
          maxWidth: 460,
          maxHeight: 'calc(100dvh - 28px)',
          borderRadius: 20,
          background: 'var(--bg-card)',
          border: '1px solid var(--border-color)',
          boxShadow: 'var(--shadow-lg)',
          overflow: 'hidden',
        }}
      >
        {/* Header del modal */}
        <div
          className="flex items-center justify-between px-4 py-3.5"
          style={{ borderBottom: '1px solid var(--border-color)', background: 'var(--bg-surface)' }}
        >
          <div className="flex items-center gap-2">
            <Sparkles size={16} color="var(--brand)" />
            <h2 className="font-display m-0 text-[15px] font-bold" style={{ color: 'var(--text-primary)' }}>
              Mi perfil y estilo
            </h2>
          </div>
          <button type="button" onClick={onClose} className="rq-icon-btn" style={{ width: 30, height: 30 }} aria-label="Cerrar">
            <X size={15} />
          </button>
        </div>

        {/* Selector de pestañas */}
        <div className="px-4 pt-3 pb-1">
          <div
            className="flex p-1 rounded-xl"
            style={{ background: 'var(--bg-surface)', border: '1px solid var(--border-color)' }}
          >
            {[
              { id: 'personalize', label: 'Personalizar' },
              { id: 'account', label: 'Cuenta y datos' },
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
                  padding: '7px 0',
                  borderRadius: 8,
                  border: 'none',
                  background: 'transparent',
                  cursor: 'pointer',
                  fontSize: 12.5,
                  fontWeight: 700,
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
          <form onSubmit={handleSave} className="flex-1 overflow-y-auto px-4 py-3 space-y-4">
            {/* Tarjeta de vista previa en vivo */}
            <div
              className="rounded-2xl p-3.5 flex items-center gap-3"
              style={{
                background: 'var(--bg-surface)',
                border: '1px solid var(--border-color)',
              }}
            >
              <UserAvatar avatar={avatar} name={name || user?.name} frame={avatarFrame} size={54} />
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <StyledUserName
                    name={name.trim() || user?.name || 'Pasajero'}
                    color={nameColor}
                    className="font-display text-[15px] font-extrabold truncate"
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
                <div className="flex items-center gap-2.5 mt-1 text-[10.5px]" style={{ color: 'var(--text-muted)' }}>
                  <span className="inline-flex items-center gap-1">
                    <Award size={11} color="var(--brand)" /> Nivel {user?.level || 1} · {user?.xp || 0} XP
                  </span>
                  {favoriteSector.trim() && (
                    <span className="inline-flex items-center gap-1 truncate">
                      <MapPin size={10} color="var(--caribe)" /> {favoriteSector.trim()}
                    </span>
                  )}
                </div>
              </div>
            </div>

            {/* Foto de perfil y avatares */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <label className="text-[11.5px] font-bold uppercase tracking-wider" style={{ color: 'var(--text-secondary)' }}>
                  Foto o avatar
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

              <div className="grid grid-cols-8 gap-1.5">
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
                      <UserAvatar avatar={preset.id} name={name} size={34} />
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Marco del avatar */}
            <div>
              <label className="block text-[11.5px] font-bold uppercase tracking-wider mb-1.5" style={{ color: 'var(--text-secondary)' }}>
                Marco decorativo
              </label>
              <div className="flex flex-wrap gap-1.5">
                {AVATAR_FRAME_PRESETS.map((fr) => {
                  const active = avatarFrame === fr.id;
                  return (
                    <button
                      key={fr.id}
                      type="button"
                      onClick={() => {
                        fxTap();
                        setAvatarFrame(fr.id);
                      }}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-full text-[11.5px] font-semibold"
                      style={{
                        cursor: 'pointer',
                        background: active ? 'color-mix(in srgb, var(--brand) 16%, transparent)' : 'var(--bg-surface)',
                        border: `1.5px solid ${active ? 'var(--brand)' : 'var(--border-color)'}`,
                        color: active ? 'var(--text-primary)' : 'var(--text-secondary)',
                      }}
                    >
                      <span
                        style={{
                          width: 10,
                          height: 10,
                          borderRadius: '50%',
                          background: fr.id === 'none' ? 'var(--border-color)' : fr.gradient,
                        }}
                      />
                      {fr.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Color del nombre */}
            <div>
              <label className="block text-[11.5px] font-bold uppercase tracking-wider mb-1.5" style={{ color: 'var(--text-secondary)' }}>
                Color de tu nombre
              </label>
              <div className="flex flex-wrap items-center gap-2">
                {NAME_COLOR_PRESETS.map((c) => {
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
                        width: 28,
                        height: 28,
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
                      {active && <Check size={13} color={isDark && c.hex === '#FFC21A' ? '#0D1014' : '#FFFFFF'} strokeWidth={3} />}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Nombre, título y sector */}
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

            {/* Título */}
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
        ) : (
          <div className="flex-1 overflow-y-auto px-4 py-4 space-y-3">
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
                  <div className="font-mono text-[14px] font-bold" style={{ color: 'var(--brand)' }}>{user?.level || 1}</div>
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

export default function ProfileModal({ isOpen, onClose, onDeleteAccount }) {
  const { user, updateUserProfile } = useAuth();
  if (!isOpen || !user) return null;
  const resetKey = `${user.id || user._id || ''}-${user.avatar || ''}-${user.nameColor || ''}-${user.avatarFrame || ''}`;
  return (
    <ProfileModalInner
      key={resetKey}
      user={user}
      onClose={onClose}
      onDeleteAccount={onDeleteAccount}
      updateUserProfile={updateUserProfile}
    />
  );
}

import React, { useState, useEffect, useMemo } from 'react';
import { oledTheme, FONT_MONO, commonStyles, getContrastTextColor } from '../../theme';
import { Card } from '../../components/Card';
import { Button } from '../../components/Button';
import { Modal } from '../../components/Modal';
import { ConfirmModal } from '../../components/ConfirmModal';
import {
  PlusIcon,
  TrashIcon,
  UserIcon,
  CheckIcon,
  EditIcon,
  LinkIcon,
  MalIcon,
  TvIcon,
  DesktopIcon,
} from '../../components/Icons';
import { api, type DeviceRecord, type MalAccountSummary, type ProfileRecord } from '../../api';

const AVATAR_COLORS = [
  '#E50914',
  '#3B82F6',
  '#10B981',
  '#F59E0B',
  '#8B5CF6',
  '#EC4899',
  '#14B8A6',
  '#64748B',
];

interface ProfilesViewProps {
  profiles: ProfileRecord[];
  activeProfileId: string | null;
  malAccounts?: MalAccountSummary[];
  onRefreshProfiles: () => Promise<void>;
  onSelectProfile: (id: string) => void;
  onManageMal?: (profileId: string) => void;
  onViewDevices?: (profileId: string) => void;
}

export const ProfilesView: React.FC<ProfilesViewProps> = ({
  profiles,
  activeProfileId,
  malAccounts = [],
  onRefreshProfiles,
  onSelectProfile,
  onManageMal,
  onViewDevices,
}) => {
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [newProfileName, setNewProfileName] = useState('');
  const [newProfileColor, setNewProfileColor] = useState('#E50914');
  const [creating, setCreating] = useState(false);

  const [editingProfile, setEditingProfile] = useState<ProfileRecord | null>(null);
  const [editName, setEditName] = useState('');
  const [editColor, setEditColor] = useState('#E50914');
  const [savingEdit, setSavingEdit] = useState(false);

  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [pageError, setPageError] = useState<string | null>(null);
  const [modalError, setModalError] = useState<string | null>(null);
  const [devices, setDevices] = useState<DeviceRecord[]>([]);

  useEffect(() => {
    let mounted = true;
    api
      .listDevices()
      .then((res) => {
        if (mounted) setDevices(res.devices || []);
      })
      .catch(() => {
        // Optional breakdown; do not block profile view if offline
      });
    return () => {
      mounted = false;
    };
  }, [profiles]);

  const deviceStatsByProfile = useMemo(() => {
    const map = new Map<
      string,
      { active: number; mobile: number; tv: number; desktop: number; web: number; revoked: number }
    >();
    for (const d of devices) {
      let bucket = map.get(d.profile_id);
      if (!bucket) {
        bucket = { active: 0, mobile: 0, tv: 0, desktop: 0, web: 0, revoked: 0 };
        map.set(d.profile_id, bucket);
      }
      if (d.revoked_at) {
        bucket.revoked += 1;
      } else {
        bucket.active += 1;
        if (d.device_type === 'mobile') bucket.mobile += 1;
        else if (d.device_type === 'tv') bucket.tv += 1;
        else if (d.device_type === 'desktop') bucket.desktop += 1;
        else bucket.web += 1;
      }
    }
    return map;
  }, [devices]);

  const [confirmModal, setConfirmModal] = useState<{
    isOpen: boolean;
    title: string;
    message: string;
    submessage?: string;
    confirmLabel: string;
    action: () => Promise<void>;
  }>({
    isOpen: false,
    title: '',
    message: '',
    confirmLabel: 'ELIMINA',
    action: async () => {},
  });

  const handleCreateProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newProfileName.trim()) return;

    setCreating(true);
    setModalError(null);
    setPageError(null);
    try {
      const res = await api.createProfile(newProfileName.trim(), newProfileColor);
      await onRefreshProfiles();
      setIsCreateModalOpen(false);
      setNewProfileName('');
      if (res?.profile?.id) {
        onSelectProfile(res.profile.id);
      }
    } catch (err: any) {
      setModalError(
        err?.message ? String(err.message).toUpperCase() : 'IMPOSSIBILE CREARE IL PROFILO.'
      );
    } finally {
      setCreating(false);
    }
  };

  const handleOpenEdit = (p: ProfileRecord) => {
    setEditingProfile(p);
    setEditName(p.name);
    setEditColor(p.avatarColor || p.avatar_color || '#E50914');
    setModalError(null);
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingProfile || !editName.trim()) return;

    setSavingEdit(true);
    setModalError(null);
    setPageError(null);
    try {
      await api.updateProfile(editingProfile.id, {
        name: editName.trim(),
        avatarColor: editColor,
      });
      await onRefreshProfiles();
      setEditingProfile(null);
    } catch (err: any) {
      setModalError(
        err?.message ? String(err.message).toUpperCase() : 'IMPOSSIBILE AGGIORNARE IL PROFILO.'
      );
    } finally {
      setSavingEdit(false);
    }
  };

  const handleDeleteProfile = (id: string, name: string) => {
    if (profiles.length <= 1) {
      setPageError("IMPOSSIBILE ELIMINARE L'UNICO PROFILO PRESENTE SU QUESTA ISTANZA.");
      return;
    }

    setPageError(null);
    setConfirmModal({
      isOpen: true,
      title: 'ELIMINA PROFILO',
      message: `VUOI ELIMINARE DEFINITIVAMENTE IL PROFILO "${name.toUpperCase()}"?`,
      submessage:
        'TUTTI I DATI ASSOCIATI (CONTINUA A GUARDARE, PREFERITI, CRONOLOGIA, IMPOSTAZIONI E ASSOCIAZIONE MAL) PER QUESTO PROFILO VERRANNO RIMOSSI PERMANENTEMENTE.',
      confirmLabel: 'ELIMINA PROFILO',
      action: async () => {
        setDeletingId(id);
        try {
          await api.deleteProfile(id);
          await onRefreshProfiles();
          if (activeProfileId === id) {
            const remaining = profiles.filter((p) => p.id !== id);
            if (remaining[0]) {
              onSelectProfile(remaining[0].id);
            }
          }
        } catch (err: any) {
          setPageError(
            `ERRORE DURANTE L'ELIMINAZIONE: ${(err?.message || 'ERRORE SCONOSCIUTO').toUpperCase()}`
          );
        } finally {
          setDeletingId(null);
          setConfirmModal((prev) => ({ ...prev, isOpen: false }));
        }
      },
    });
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '12px',
          borderBottom: `1px solid ${oledTheme.colors.border}`,
          paddingBottom: '16px',
        }}
      >
        <div>
          <h2
            style={{
              fontFamily: FONT_MONO,
              fontSize: '18px',
              fontWeight: 700,
              color: oledTheme.colors.text,
              margin: '0 0 4px 0',
              textTransform: 'uppercase',
              display: 'flex',
              alignItems: 'center',
              gap: '10px',
            }}
          >
            <UserIcon size={20} color={oledTheme.colors.info} aria-hidden="true" />
            <span>PROFILI ({profiles.length})</span>
          </h2>
          <p
            style={{
              fontFamily: FONT_MONO,
              fontSize: '11px',
              color: oledTheme.colors.textMuted,
              margin: 0,
              textTransform: 'uppercase',
            }}
          >
            PROFILI DI VISIONE INDIPENDENTI
          </p>
        </div>

        <Button
          variant="primary"
          size="sm"
          onClick={() => {
            setModalError(null);
            setPageError(null);
            setIsCreateModalOpen(true);
          }}
          icon={<PlusIcon size={14} color="currentColor" aria-hidden="true" />}
        >
          NUOVO PROFILO
        </Button>
      </div>

      {pageError && (
        <div
          role="alert"
          style={{
            padding: '12px 14px',
            backgroundColor: oledTheme.colors.errorSoft,
            border: `1px solid ${oledTheme.colors.error}`,
            borderRadius: oledTheme.radius.sm,
            color: oledTheme.colors.error,
            fontSize: '12px',
            fontFamily: FONT_MONO,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '10px',
          }}
        >
          <span>{pageError}</span>
          <button
            type="button"
            onClick={() => setPageError(null)}
            aria-label="CHIUDI AVVISO"
            style={{
              background: 'transparent',
              border: 'none',
              color: 'inherit',
              fontSize: '16px',
              cursor: 'pointer',
              padding: '0 4px',
            }}
          >
            &times;
          </button>
        </div>
      )}

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))',
          gap: '16px',
        }}
      >
        {profiles.map((p) => {
          const isActive = p.id === activeProfileId;
          const color = p.avatarColor || p.avatar_color || '#E50914';
          const avatarInk = getContrastTextColor(color);
          const malAcc = malAccounts.find((a) => a.profileId === p.id);

          return (
            <Card
              key={p.id}
              style={{
                border: `1px solid ${isActive ? oledTheme.colors.borderActive : oledTheme.colors.border}`,
                display: 'flex',
                flexDirection: 'column',
                gap: '16px',
                position: 'relative',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
                <div
                  aria-hidden="true"
                  style={{
                    width: '44px',
                    height: '44px',
                    borderRadius: '50%',
                    backgroundColor: color,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    color: avatarInk,
                    fontWeight: 700,
                    fontSize: '18px',
                    fontFamily: FONT_MONO,
                  }}
                >
                  {p.name.charAt(0).toUpperCase()}
                </div>

                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <h3
                      style={{
                        margin: 0,
                        fontSize: '16px',
                        fontFamily: FONT_MONO,
                        fontWeight: 700,
                        color: oledTheme.colors.text,
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        whiteSpace: 'nowrap',
                      }}
                    >
                      {p.name}
                    </h3>
                    {isActive && (
                      <span
                        style={{
                          fontSize: '10px',
                          color: oledTheme.colors.success,
                          backgroundColor: oledTheme.colors.successSoft,
                          border: `1px solid ${oledTheme.colors.success}`,
                          padding: '1px 6px',
                          borderRadius: '4px',
                          fontFamily: FONT_MONO,
                          fontWeight: 700,
                        }}
                      >
                        ATTIVO
                      </span>
                    )}
                  </div>
                  <div
                    style={{
                      fontSize: '11px',
                      color: oledTheme.colors.textMuted,
                      fontFamily: FONT_MONO,
                      marginTop: '4px',
                    }}
                  >
                    CREATO: {new Date(p.created_at).toLocaleDateString().toUpperCase()}
                  </div>
                </div>
              </div>

              {onManageMal && (
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '8px',
                    padding: '8px 10px',
                    backgroundColor: oledTheme.colors.surfaceSubtle,
                    border: `1px solid ${oledTheme.colors.border}`,
                    borderRadius: oledTheme.radius.sm,
                    fontFamily: FONT_MONO,
                    fontSize: '11px',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '7px', minWidth: 0 }}>
                    <MalIcon size={16} aria-hidden="true" style={{ flexShrink: 0 }} />
                    <span
                      aria-hidden="true"
                      style={{
                        width: '7px',
                        height: '7px',
                        borderRadius: '50%',
                        flexShrink: 0,
                        backgroundColor: malAcc?.connected
                          ? malAcc.isExpired
                            ? oledTheme.colors.warning
                            : oledTheme.colors.success
                          : oledTheme.colors.textMuted,
                      }}
                    />
                    <span
                      style={{
                        color: malAcc?.connected ? oledTheme.colors.text : oledTheme.colors.textMuted,
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        whiteSpace: 'nowrap',
                      }}
                    >
                      {malAcc?.connected
                        ? `MAL: ${malAcc.username ? `@${malAcc.username.toUpperCase()}` : 'CONNESSO'}`
                        : 'MAL: NON ASSOCIATO'}
                    </span>
                  </div>

                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => onManageMal(p.id)}
                    icon={
                      <LinkIcon
                        size={11}
                        color={malAcc?.connected ? oledTheme.colors.info : oledTheme.colors.primary}
                        aria-hidden="true"
                      />
                    }
                    aria-label={`${malAcc?.connected ? 'GESTISCI MAL' : 'ASSOCIA MAL'} PER ${p.name.toUpperCase()}`}
                    style={{
                      padding: '3px 8px',
                      fontSize: '10px',
                      color: malAcc?.connected ? oledTheme.colors.text : oledTheme.colors.primary,
                      borderColor: oledTheme.colors.borderStrong,
                    }}
                  >
                    {malAcc?.connected ? 'GESTISCI MAL' : 'ASSOCIA MAL'}
                  </Button>
                </div>
              )}

              {/* Per-Profile Devices Summary Strip */}
              {(() => {
                const stats = deviceStatsByProfile.get(p.id) || {
                  active: 0,
                  mobile: 0,
                  tv: 0,
                  desktop: 0,
                  web: 0,
                  revoked: 0,
                };
                const parts: string[] = [];
                if (stats.mobile > 0) parts.push(`${stats.mobile} MOBILE`);
                if (stats.tv > 0) parts.push(`${stats.tv} TV`);
                if (stats.desktop > 0) parts.push(`${stats.desktop} DESKTOP`);
                if (stats.web > 0) parts.push(`${stats.web} WEB`);
                const onlyDesktopActive =
                  stats.desktop > 0 &&
                  stats.mobile === 0 &&
                  stats.tv === 0 &&
                  stats.web === 0;
                const summaryText =
                  stats.active > 0
                    ? `${stats.active} ATTIVI (${parts.join(' · ')})`
                    : stats.revoked > 0
                    ? `0 ATTIVI · ${stats.revoked} SCONNESSI`
                    : 'NESSUN DISPOSITIVO';

                return (
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: '8px',
                      padding: '8px 10px',
                      backgroundColor: oledTheme.colors.surfaceSubtle,
                      border: `1px solid ${oledTheme.colors.border}`,
                      borderRadius: oledTheme.radius.sm,
                      fontFamily: FONT_MONO,
                      fontSize: '11px',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '7px', minWidth: 0 }}>
                      {!onlyDesktopActive && (
                        <TvIcon
                          size={15}
                          color={stats.active > 0 ? oledTheme.colors.success : oledTheme.colors.textMuted}
                          aria-hidden="true"
                        />
                      )}
                      {stats.desktop > 0 && (
                        <DesktopIcon
                          size={15}
                          color={oledTheme.colors.warning}
                          aria-hidden="true"
                        />
                      )}
                      <span
                        style={{
                          color: stats.active > 0 ? oledTheme.colors.text : oledTheme.colors.textMuted,
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                          whiteSpace: 'nowrap',
                        }}
                      >
                        {summaryText}
                      </span>
                    </div>

                    {onViewDevices && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => onViewDevices(p.id)}
                        aria-label={`GESTISCI DISPOSITIVI PER ${p.name.toUpperCase()}`}
                        style={{
                          padding: '3px 8px',
                          fontSize: '10px',
                          borderColor: oledTheme.colors.borderStrong,
                        }}
                      >
                        DISPOSITIVI ({stats.active})
                      </Button>
                    )}
                  </div>
                );
              })()}

              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  borderTop: `1px solid ${oledTheme.colors.border}`,
                  paddingTop: '12px',
                }}
              >
                {!isActive ? (
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => onSelectProfile(p.id)}
                  >
                    ATTIVA
                  </Button>
                ) : (
                  <span
                    style={{
                      fontSize: '11px',
                      fontFamily: FONT_MONO,
                      color: oledTheme.colors.textMuted,
                      fontWeight: 700,
                    }}
                  >
                    PROFILO ATTIVO
                  </span>
                )}

                <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => handleOpenEdit(p)}
                    icon={<EditIcon size={12} color={oledTheme.colors.info} aria-hidden="true" />}
                    title="MODIFICA PROFILO"
                  >
                    MODIFICA
                  </Button>

                  {profiles.length > 1 && (
                    <Button
                      variant="ghost"
                      size="sm"
                      loading={deletingId === p.id}
                      onClick={() => handleDeleteProfile(p.id, p.name)}
                      icon={<TrashIcon size={14} color={oledTheme.colors.error} aria-hidden="true" />}
                      title="ELIMINA PROFILO"
                      aria-label={`ELIMINA PROFILO ${p.name.toUpperCase()}`}
                    />
                  )}
                </div>
              </div>
            </Card>
          );
        })}
      </div>

      {/* Create Profile Modal */}
      <Modal
        isOpen={isCreateModalOpen}
        onClose={() => setIsCreateModalOpen(false)}
        title="CREA NUOVO PROFILO"
      >
        <form onSubmit={handleCreateProfile} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          {modalError && (
            <div
              role="alert"
              style={{
                padding: '10px 12px',
                backgroundColor: oledTheme.colors.errorSoft,
                border: `1px solid ${oledTheme.colors.error}`,
                borderRadius: oledTheme.radius.sm,
                color: oledTheme.colors.error,
                fontSize: '12px',
                fontFamily: FONT_MONO,
                textTransform: 'uppercase',
              }}
            >
              {modalError}
            </div>
          )}

          <div>
            <label htmlFor="create-profile-name" style={commonStyles.label}>
              NOME PROFILO
            </label>
            <input
              id="create-profile-name"
              type="text"
              value={newProfileName}
              onChange={(e) => setNewProfileName(e.target.value)}
              placeholder="ES. SALOTTO TV, MARCO"
              required
              autoFocus
              style={{ ...commonStyles.input, fontSize: '13px' }}
            />
          </div>

          <div>
            <span style={commonStyles.label}>COLORE AVATAR</span>
            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
              {AVATAR_COLORS.map((c) => {
                const isSelected = newProfileColor === c;
                return (
                  <button
                    key={c}
                    type="button"
                    aria-label={`SELEZIONA COLORE ${c}`}
                    aria-pressed={isSelected}
                    onClick={() => setNewProfileColor(c)}
                    style={{
                      width: '32px',
                      height: '32px',
                      borderRadius: '50%',
                      backgroundColor: c,
                      border: isSelected ? `2px solid ${oledTheme.colors.text}` : '2px solid transparent',
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    {isSelected && (
                      <CheckIcon size={16} color={getContrastTextColor(c)} aria-hidden="true" />
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          <div style={{ display: 'flex', gap: '10px', marginTop: '10px' }}>
            <Button
              type="button"
              variant="secondary"
              onClick={() => setIsCreateModalOpen(false)}
              style={{ flex: 1 }}
            >
              ANNULLA
            </Button>
            <Button
              type="submit"
              variant="primary"
              loading={creating}
              style={{ flex: 1 }}
            >
              CREA
            </Button>
          </div>
        </form>
      </Modal>

      {/* Edit Profile Modal */}
      <Modal
        isOpen={!!editingProfile}
        onClose={() => setEditingProfile(null)}
        title="MODIFICA PROFILO"
      >
        <form onSubmit={handleSaveEdit} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          {modalError && (
            <div
              role="alert"
              style={{
                padding: '10px 12px',
                backgroundColor: oledTheme.colors.errorSoft,
                border: `1px solid ${oledTheme.colors.error}`,
                borderRadius: oledTheme.radius.sm,
                color: oledTheme.colors.error,
                fontSize: '12px',
                fontFamily: FONT_MONO,
                textTransform: 'uppercase',
              }}
            >
              {modalError}
            </div>
          )}

          <div>
            <label htmlFor="edit-profile-name" style={commonStyles.label}>
              NOME PROFILO
            </label>
            <input
              id="edit-profile-name"
              type="text"
              value={editName}
              onChange={(e) => setEditName(e.target.value)}
              placeholder="NOME DEL PROFILO"
              required
              autoFocus
              style={{ ...commonStyles.input, fontSize: '13px' }}
            />
          </div>

          <div>
            <span style={commonStyles.label}>COLORE AVATAR</span>
            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
              {AVATAR_COLORS.map((c) => {
                const isSelected = editColor === c;
                return (
                  <button
                    key={c}
                    type="button"
                    aria-label={`SELEZIONA COLORE ${c}`}
                    aria-pressed={isSelected}
                    onClick={() => setEditColor(c)}
                    style={{
                      width: '32px',
                      height: '32px',
                      borderRadius: '50%',
                      backgroundColor: c,
                      border: isSelected ? `2px solid ${oledTheme.colors.text}` : '2px solid transparent',
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    {isSelected && (
                      <CheckIcon size={16} color={getContrastTextColor(c)} aria-hidden="true" />
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          <div style={{ display: 'flex', gap: '10px', marginTop: '10px' }}>
            <Button
              type="button"
              variant="secondary"
              onClick={() => setEditingProfile(null)}
              style={{ flex: 1 }}
            >
              ANNULLA
            </Button>
            <Button
              type="submit"
              variant="primary"
              loading={savingEdit}
              style={{ flex: 1 }}
            >
              SALVA MODIFICHE
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmModal
        isOpen={confirmModal.isOpen}
        onClose={() => setConfirmModal((prev) => ({ ...prev, isOpen: false }))}
        onConfirm={confirmModal.action}
        title={confirmModal.title}
        message={confirmModal.message}
        submessage={confirmModal.submessage}
        confirmLabel={confirmModal.confirmLabel}
        loading={!!deletingId}
      />
    </div>
  );
};

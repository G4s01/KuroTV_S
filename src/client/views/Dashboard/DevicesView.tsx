import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { oledTheme, FONT_MONO, commonStyles, getContrastTextColor } from '../../theme';
import { Card } from '../../components/Card';
import { Button } from '../../components/Button';
import { Badge } from '../../components/Badge';
import { Modal } from '../../components/Modal';
import { ConfirmModal } from '../../components/ConfirmModal';
import { MobilePairModal } from '../../components/MobilePairModal';
import {
  TvIcon,
  MobileIcon,
  DesktopIcon,
  WebIcon,
  TrashIcon,
  RefreshIcon,
  QrIcon,
  LogOutIcon,
  CheckIcon,
} from '../../components/Icons';
import { api, type DeviceRecord, type ProfileRecord } from '../../api';

interface DevicesViewProps {
  activeProfileId: string | null;
  profiles?: ProfileRecord[];
  preselectedProfileFilter?: string | null;
  onClearPreselectedProfileFilter?: () => void;
  onOpenTvPair: () => void;
  refreshTrigger?: number;
}

type DeviceTypeFilter = '' | 'mobile' | 'tv' | 'desktop' | 'web';

const PLATFORM_ORDER: ReadonlyArray<'mobile' | 'tv' | 'desktop' | 'web'> = [
  'mobile',
  'tv',
  'desktop',
  'web',
];

function platformGroupLabel(type: 'mobile' | 'tv' | 'desktop' | 'web'): string {
  switch (type) {
    case 'mobile':
      return 'MOBILE (KUROTV_M)';
    case 'tv':
      return 'ANDROID TV (KUROTV_T)';
    case 'desktop':
      return 'DESKTOP (KUROTV_D)';
    case 'web':
      return 'WEB CONSOLE';
  }
}

export const DevicesView: React.FC<DevicesViewProps> = ({
  activeProfileId,
  profiles = [],
  preselectedProfileFilter,
  onClearPreselectedProfileFilter,
  onOpenTvPair,
  refreshTrigger = 0,
}) => {
  const [devices, setDevices] = useState<DeviceRecord[]>([]);
  const [filterProfileId, setFilterProfileId] = useState<string>(preselectedProfileFilter || '');
  const [filterType, setFilterType] = useState<DeviceTypeFilter>('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [actionId, setActionId] = useState<string | null>(null);
  const [isQrModalOpen, setIsQrModalOpen] = useState(false);

  const [editingDevice, setEditingDevice] = useState<DeviceRecord | null>(null);
  const [editDeviceName, setEditDeviceName] = useState('');
  const [editDeviceProfileId, setEditDeviceProfileId] = useState('');
  const [savingDevice, setSavingDevice] = useState(false);
  const [editDeviceError, setEditDeviceError] = useState<string | null>(null);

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
    confirmLabel: 'CONFERMA',
    action: async () => {},
  });

  const fetchDevices = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.listDevices(
        filterProfileId || undefined,
        filterType || undefined
      );
      const list = res.devices || [];
      list.sort((a, b) => (b.last_seen_at || b.created_at) - (a.last_seen_at || a.created_at));
      setDevices(list);
    } catch (err: any) {
      setError(
        err?.message ? String(err.message).toUpperCase() : 'IMPOSSIBILE CARICARE I DISPOSITIVI.'
      );
    } finally {
      setLoading(false);
    }
  }, [filterProfileId, filterType]);

  useEffect(() => {
    if (preselectedProfileFilter) {
      setFilterProfileId(preselectedProfileFilter);
      onClearPreselectedProfileFilter?.();
    }
  }, [preselectedProfileFilter, onClearPreselectedProfileFilter]);

  useEffect(() => {
    fetchDevices();
  }, [fetchDevices, refreshTrigger]);

  const handleOpenEditDevice = (device: DeviceRecord) => {
    setEditingDevice(device);
    setEditDeviceName(device.name);
    setEditDeviceProfileId(device.profile_id);
    setEditDeviceError(null);
  };

  const handleSaveDevice = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingDevice || !editDeviceName.trim()) return;
    setSavingDevice(true);
    setEditDeviceError(null);
    setStatusMsg(null);
    try {
      const payload: { name: string; profileId?: string } = {
        name: editDeviceName.trim(),
      };
      if (
        editingDevice.device_type !== 'web' &&
        editDeviceProfileId &&
        editDeviceProfileId !== editingDevice.profile_id
      ) {
        payload.profileId = editDeviceProfileId;
      }
      await api.updateDevice(editingDevice.id, payload);
      await fetchDevices();
      setEditingDevice(null);
      setStatusMsg('DISPOSITIVO AGGIORNATO CON SUCCESSO.');
    } catch (err: any) {
      setEditDeviceError(
        err?.message ? String(err.message).toUpperCase() : 'IMPOSSIBILE AGGIORNARE IL DISPOSITIVO.'
      );
    } finally {
      setSavingDevice(false);
    }
  };

  const handleRevoke = (id: string, name: string) => {
    setConfirmModal({
      isOpen: true,
      title: 'DISCONNETTI DISPOSITIVO',
      message: `VUOI DISCONNETTERE "${name.toUpperCase()}"?`,
      submessage:
        'LA SESSIONE DEL DISPOSITIVO VERRÀ INVALIDATA IMMEDIATAMENTE E LE SUCCESSIVE RICHIESTE SARANNO RIFIUTATE.',
      confirmLabel: 'DISCONNETTI',
      action: async () => {
        setActionId(id);
        setStatusMsg(null);
        try {
          await api.revokeDevice(id);
          await fetchDevices();
          setStatusMsg(`DISPOSITIVO "${name.toUpperCase()}" DISCONNESSO.`);
        } catch (err: any) {
          setError(
            `ERRORE DURANTE LA DISCONNESSIONE: ${(err?.message || 'ERRORE SCONOSCIUTO').toUpperCase()}`
          );
        } finally {
          setActionId(null);
          setConfirmModal((prev) => ({ ...prev, isOpen: false }));
        }
      },
    });
  };

  const handlePermanentDelete = (id: string, name: string) => {
    setConfirmModal({
      isOpen: true,
      title: 'ELIMINA DEFINITIVAMENTE',
      message: `RIMUOVERE DEFINITIVAMENTE "${name.toUpperCase()}"?`,
      submessage: 'IL RECORD VERRÀ ELIMINATO IN MODO PERMANENTE DAL DATABASE.',
      confirmLabel: 'ELIMINA',
      action: async () => {
        setActionId(id);
        setStatusMsg(null);
        try {
          await api.deleteDevicePermanently(id);
          await fetchDevices();
          setStatusMsg(`RECORD "${name.toUpperCase()}" RIMOSSO DEFINITIVAMENTE.`);
        } catch (err: any) {
          setError(
            `ERRORE DURANTE L'ELIMINAZIONE: ${(err?.message || 'ERRORE SCONOSCIUTO').toUpperCase()}`
          );
        } finally {
          setActionId(null);
          setConfirmModal((prev) => ({ ...prev, isOpen: false }));
        }
      },
    });
  };

  const handlePurgeAllRevoked = () => {
    setConfirmModal({
      isOpen: true,
      title: 'PULISCI DISCONNESSI',
      message: 'RIMUOVERE DEFINITIVAMENTE LE SESSIONI DISCONNESSE VISIBILI?',
      submessage:
        'I DISPOSITIVI REVOCATI CORRISPONDENTI AL FILTRO CORRENTE VERRANNO CANCELLATI PERMANENTEMENTE.',
      confirmLabel: 'PULISCI TUTTO',
      action: async () => {
        setLoading(true);
        setStatusMsg(null);
        try {
          const res = await api.purgeRevokedDevices(
            filterProfileId || undefined,
            filterType || undefined
          );
          await fetchDevices();
          setStatusMsg(`RIMOSSI ${res.purgedCount || 0} DISPOSITIVI DISCONNESSI.`);
        } catch (err: any) {
          setError(
            `ERRORE DURANTE LA PULIZIA: ${(err?.message || 'ERRORE SCONOSCIUTO').toUpperCase()}`
          );
        } finally {
          setLoading(false);
          setConfirmModal((prev) => ({ ...prev, isOpen: false }));
        }
      },
    });
  };

  const handleRevokeOtherWeb = () => {
    setConfirmModal({
      isOpen: true,
      title: 'DISCONNETTI ALTRE SESSIONI WEB',
      message: 'DISCONNETTERE TUTTE LE ALTRE SESSIONI WEB CONSOLE ATTIVE?',
      submessage:
        'LA SESSIONE CORRENTE SU QUESTO BROWSER E TUTTI GLI SMARTPHONE / ANDROID TV / CLIENT DESKTOP RESTERANNO CONNESSI.',
      confirmLabel: 'DISCONNETTI ALTRE WEB',
      action: async () => {
        setLoading(true);
        setStatusMsg(null);
        try {
          const res = await api.revokeWebSessions({
            includeCurrent: false,
            profileId: filterProfileId || undefined,
          });
          await fetchDevices();
          setStatusMsg(
            res.revokedCount > 0
              ? `DISCONNESSE ${res.revokedCount} ALTRE SESSIONI WEB.`
              : "NESSUN'ALTRA SESSIONE WEB ATTIVA DA DISCONNETTERE."
          );
        } catch (err: any) {
          setError(
            `ERRORE DURANTE LA REVOCA SESSIONI WEB: ${(err?.message || 'ERRORE SCONOSCIUTO').toUpperCase()}`
          );
        } finally {
          setLoading(false);
          setConfirmModal((prev) => ({ ...prev, isOpen: false }));
        }
      },
    });
  };

  const getDeviceIcon = (type: string) => {
    switch (type) {
      case 'tv':
        return <TvIcon size={18} color={oledTheme.colors.primary} aria-hidden="true" />;
      case 'mobile':
        return <MobileIcon size={18} color={oledTheme.colors.info} aria-hidden="true" />;
      case 'desktop':
        return <DesktopIcon size={18} color={oledTheme.colors.warning} aria-hidden="true" />;
      default:
        return <WebIcon size={18} color={oledTheme.colors.success} aria-hidden="true" />;
    }
  };

  const activeDevices = useMemo(() => devices.filter((d) => !d.revoked_at), [devices]);
  const revokedDevices = useMemo(() => devices.filter((d) => !!d.revoked_at), [devices]);
  const hasRevoked = revokedDevices.length > 0;
  const hasOtherWebActive = activeDevices.some((d) => d.device_type === 'web' && !d.is_current);

  const profileLookup = useMemo(() => {
    const map = new Map<string, ProfileRecord>();
    for (const p of profiles) map.set(p.id, p);
    return map;
  }, [profiles]);

  // Hierarchical grouping: Profile -> Platform (Mobile / TV / Desktop / Web)
  const groupedActiveProfiles = useMemo(() => {
    const groups = new Map<
      string,
      {
        profileId: string;
        profileName: string;
        avatarColor: string;
        totalCount: number;
        byPlatform: Record<'mobile' | 'tv' | 'desktop' | 'web', DeviceRecord[]>;
      }
    >();

    for (const device of activeDevices) {
      const prof = profileLookup.get(device.profile_id);
      const profileName = prof?.name || device.profile_name || device.profile_id;
      const avatarColor = prof?.avatarColor || prof?.avatar_color || '#E50914';
      let group = groups.get(device.profile_id);
      if (!group) {
        group = {
          profileId: device.profile_id,
          profileName,
          avatarColor,
          totalCount: 0,
          byPlatform: { mobile: [], tv: [], desktop: [], web: [] },
        };
        groups.set(device.profile_id, group);
      }
      group.totalCount += 1;
      const bucket =
        device.device_type === 'mobile' ||
        device.device_type === 'tv' ||
        device.device_type === 'desktop'
          ? device.device_type
          : 'web';
      group.byPlatform[bucket].push(device);
    }

    const list = Array.from(groups.values());
    list.sort((a, b) => {
      if (a.profileId === activeProfileId && b.profileId !== activeProfileId) return -1;
      if (b.profileId === activeProfileId && a.profileId !== activeProfileId) return 1;
      return a.profileName.localeCompare(b.profileName);
    });
    return list;
  }, [activeDevices, profileLookup, activeProfileId]);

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
            <TvIcon size={20} color={oledTheme.colors.success} aria-hidden="true" />
            <span>DISPOSITIVI ({devices.length})</span>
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
            GERARCHIA PROFILO &gt; PIATTAFORMA (MOBILE, TV, DESKTOP, WEB)
          </p>
        </div>

        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', alignItems: 'center' }}>
          {hasOtherWebActive && (
            <Button
              variant="secondary"
              size="sm"
              onClick={handleRevokeOtherWeb}
              icon={<LogOutIcon size={13} color={oledTheme.colors.warning} aria-hidden="true" />}
            >
              DISCONNETTI ALTRE WEB
            </Button>
          )}

          {hasRevoked && (
            <Button
              variant="danger"
              size="sm"
              onClick={handlePurgeAllRevoked}
              icon={<TrashIcon size={13} aria-hidden="true" />}
            >
              PULISCI DISCONNESSI
            </Button>
          )}

          <Button
            variant="secondary"
            size="sm"
            onClick={() => setIsQrModalOpen(true)}
            icon={<QrIcon size={14} color={oledTheme.colors.info} aria-hidden="true" />}
          >
            COLLEGA SMARTPHONE
          </Button>

          <Button
            variant="primary"
            size="sm"
            onClick={onOpenTvPair}
            icon={<TvIcon size={14} color="currentColor" aria-hidden="true" />}
          >
            AUTORIZZA TV
          </Button>

          <Button
            variant="ghost"
            size="sm"
            onClick={fetchDevices}
            loading={loading}
            icon={<RefreshIcon size={14} color={oledTheme.colors.success} aria-hidden="true" />}
            title="AGGIORNA LISTA"
            aria-label="AGGIORNA LISTA DISPOSITIVI"
          />
        </div>
      </div>

      {/* Filters Toolbar */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '12px',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
          <label
            htmlFor="devices-profile-filter"
            style={{ fontFamily: FONT_MONO, fontSize: '11px', fontWeight: 700, color: oledTheme.colors.textMuted }}
          >
            PROFILO:
          </label>
          <select
            id="devices-profile-filter"
            value={filterProfileId}
            onChange={(e) => setFilterProfileId(e.target.value)}
            style={{
              ...commonStyles.input,
              width: 'auto',
              padding: '6px 10px',
              fontSize: '12px',
              cursor: 'pointer',
            }}
          >
            <option value="" style={{ backgroundColor: oledTheme.colors.card, color: oledTheme.colors.text }}>
              TUTTI I PROFILI
            </option>
            {profiles.map((p) => (
              <option
                key={p.id}
                value={p.id}
                style={{ backgroundColor: oledTheme.colors.card, color: oledTheme.colors.text }}
              >
                {p.name.toUpperCase()}
              </option>
            ))}
          </select>
        </div>

        <div role="group" aria-label="FILTRO PIATTAFORMA DISPOSITIVI" style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
          {(
            [
              { id: '', label: 'TUTTI' },
              { id: 'mobile', label: 'MOBILE' },
              { id: 'tv', label: 'TV' },
              { id: 'desktop', label: 'DESKTOP' },
              { id: 'web', label: 'WEB' },
            ] as const
          ).map((f) => {
            const active = filterType === f.id;
            return (
              <Button
                key={f.id || 'all'}
                type="button"
                size="sm"
                variant={active ? 'primary' : 'secondary'}
                aria-pressed={active}
                onClick={() => setFilterType(f.id)}
              >
                {f.label}
              </Button>
            );
          })}
        </div>
      </div>

      {error && (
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
          }}
        >
          {error}
        </div>
      )}

      {statusMsg && (
        <div
          role="status"
          style={{
            padding: '10px 14px',
            backgroundColor: oledTheme.colors.successSoft,
            border: `1px solid ${oledTheme.colors.success}`,
            borderRadius: oledTheme.radius.sm,
            color: oledTheme.colors.success,
            fontSize: '12px',
            fontFamily: FONT_MONO,
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
          }}
        >
          <CheckIcon size={15} color={oledTheme.colors.success} aria-hidden="true" />
          <span>{statusMsg}</span>
        </div>
      )}

      {devices.length === 0 ? (
        <div
          style={{
            textAlign: 'center',
            padding: '60px 20px',
            color: oledTheme.colors.textMuted,
            fontFamily: FONT_MONO,
            fontSize: '12px',
          }}
        >
          NESSUN DISPOSITIVO TROVATO CON I FILTRI CORRENTI. COLLEGA UNO SMARTPHONE, UNA ANDROID TV O UN CLIENT DESKTOP.
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
          {/* Active Grouped Hierarchy: Profile -> Platform */}
          {groupedActiveProfiles.map((group) => {
            const avatarInk = getContrastTextColor(group.avatarColor);
            return (
              <Card key={group.profileId} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    flexWrap: 'wrap',
                    gap: '10px',
                    borderBottom: `1px solid ${oledTheme.colors.border}`,
                    paddingBottom: '12px',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                    <span
                      aria-hidden="true"
                      style={{
                        width: '28px',
                        height: '28px',
                        borderRadius: '50%',
                        backgroundColor: group.avatarColor,
                        color: avatarInk,
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        fontFamily: FONT_MONO,
                        fontWeight: 800,
                        fontSize: '13px',
                      }}
                    >
                      {group.profileName.charAt(0).toUpperCase()}
                    </span>
                    <span style={{ fontFamily: FONT_MONO, fontSize: '14px', fontWeight: 800, color: oledTheme.colors.text }}>
                      {group.profileName.toUpperCase()}
                    </span>
                    {group.profileId === activeProfileId && <Badge variant="info">PROFILO ATTIVO</Badge>}
                  </div>
                  <Badge variant="success">{group.totalCount} ATTIVI</Badge>
                </div>

                {PLATFORM_ORDER.map((plat) => {
                  const list = group.byPlatform[plat];
                  if (list.length === 0) return null;
                  return (
                    <div key={plat} style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                      <div
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: '8px',
                          fontFamily: FONT_MONO,
                          fontSize: '11px',
                          fontWeight: 700,
                          color: oledTheme.colors.textMuted,
                          letterSpacing: '0.05em',
                        }}
                      >
                        {getDeviceIcon(plat)}
                        <span>
                          {platformGroupLabel(plat)} ({list.length})
                        </span>
                      </div>

                      {list.map((device) => (
                        <div
                          key={device.id}
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            padding: '12px 14px',
                            backgroundColor: oledTheme.colors.surfaceSubtle,
                            border: `1px solid ${
                              device.is_current ? oledTheme.colors.success : oledTheme.colors.border
                            }`,
                            borderRadius: oledTheme.radius.sm,
                            gap: '12px',
                            flexWrap: 'wrap',
                          }}
                        >
                          <div style={{ minWidth: 0 }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                              <span
                                style={{
                                  fontFamily: FONT_MONO,
                                  fontWeight: 700,
                                  fontSize: '13px',
                                  color: oledTheme.colors.text,
                                }}
                              >
                                {device.name}
                              </span>
                              <Badge variant="default">{device.platform.toUpperCase()}</Badge>
                              {device.is_current && <Badge variant="success">SESSIONE ATTUALE</Badge>}
                            </div>
                            <div
                              style={{
                                fontFamily: FONT_MONO,
                                fontSize: '11px',
                                color: oledTheme.colors.textMuted,
                                marginTop: '4px',
                              }}
                            >
                              ULTIMO ACCESSO:{' '}
                              <span style={{ color: oledTheme.colors.textSecondary }}>
                                {device.last_seen_at
                                  ? new Date(device.last_seen_at).toLocaleString().toUpperCase()
                                  : 'N/D'}
                              </span>
                            </div>
                          </div>

                          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                            <Button
                              variant="secondary"
                              size="sm"
                              onClick={() => handleOpenEditDevice(device)}
                              title="MODIFICA DISPOSITIVO"
                            >
                              MODIFICA
                            </Button>
                            <Button
                              variant="danger"
                              size="sm"
                              loading={actionId === device.id}
                              onClick={() => handleRevoke(device.id, device.name)}
                              icon={<TrashIcon size={12} aria-hidden="true" />}
                              title="DISCONNETTI SESSIONE"
                            >
                              DISCONNETTI
                            </Button>
                          </div>
                        </div>
                      ))}
                    </div>
                  );
                })}
              </Card>
            );
          })}

          {/* Revoked Devices Section */}
          {revokedDevices.length > 0 && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px',
                  fontFamily: FONT_MONO,
                  fontSize: '11px',
                  fontWeight: 700,
                  color: oledTheme.colors.textMuted,
                  textTransform: 'uppercase',
                  letterSpacing: '0.05em',
                }}
              >
                <span
                  aria-hidden="true"
                  style={{
                    width: '7px',
                    height: '7px',
                    borderRadius: '50%',
                    backgroundColor: oledTheme.colors.error,
                  }}
                />
                <span>DISPOSITIVI SCONNESSI ({revokedDevices.length})</span>
              </div>

              {revokedDevices.map((device) => (
                <div
                  key={device.id}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    padding: '12px 16px',
                    backgroundColor: oledTheme.colors.card,
                    border: `1px dashed ${oledTheme.colors.border}`,
                    borderRadius: oledTheme.radius.md,
                    opacity: 0.82,
                    gap: '12px',
                    flexWrap: 'wrap',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                    <div
                      style={{
                        width: '36px',
                        height: '36px',
                        borderRadius: oledTheme.radius.sm,
                        backgroundColor: oledTheme.colors.surface,
                        border: `1px solid ${oledTheme.colors.border}`,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                      }}
                    >
                      {getDeviceIcon(device.device_type)}
                    </div>

                    <div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                        <span
                          style={{
                            fontFamily: FONT_MONO,
                            fontWeight: 700,
                            fontSize: '13px',
                            color: oledTheme.colors.textSecondary,
                          }}
                        >
                          {device.name}
                        </span>
                        <Badge variant="danger">DISCONNESSO</Badge>
                        {device.profile_name && <Badge variant="default">{device.profile_name}</Badge>}
                      </div>
                      <div
                        style={{
                          fontFamily: FONT_MONO,
                          fontSize: '11px',
                          color: oledTheme.colors.textMuted,
                          marginTop: '4px',
                        }}
                      >
                        PIATTAFORMA: {device.platform.toUpperCase()}
                        {device.revoked_at &&
                          ` • DISCONNESSO IL: ${new Date(device.revoked_at).toLocaleString().toUpperCase()}`}
                      </div>
                    </div>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => handleOpenEditDevice(device)}
                      title="MODIFICA DISPOSITIVO"
                    >
                      MODIFICA
                    </Button>
                    <Button
                      variant="danger"
                      size="sm"
                      loading={actionId === device.id}
                      onClick={() => handlePermanentDelete(device.id, device.name)}
                      icon={<TrashIcon size={12} aria-hidden="true" />}
                      title="ELIMINA DEFINITIVAMENTE"
                    >
                      RIMUOVI
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Mobile QR Pair Modal */}
      <MobilePairModal
        isOpen={isQrModalOpen}
        onClose={() => setIsQrModalOpen(false)}
        activeProfileId={filterProfileId || activeProfileId}
        profiles={profiles}
        onSuccess={fetchDevices}
      />

      {/* Edit Device Modal */}
      <Modal
        isOpen={!!editingDevice}
        onClose={() => setEditingDevice(null)}
        title="MODIFICA DISPOSITIVO"
        maxWidth="440px"
      >
        <form onSubmit={handleSaveDevice} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          {editDeviceError && (
            <div
              role="alert"
              style={{
                padding: '8px 12px',
                backgroundColor: oledTheme.colors.errorSoft,
                border: `1px solid ${oledTheme.colors.error}`,
                borderRadius: oledTheme.radius.sm,
                color: oledTheme.colors.error,
                fontFamily: FONT_MONO,
                fontSize: '12px',
              }}
            >
              {editDeviceError}
            </div>
          )}

          <div>
            <label htmlFor="edit-device-name" style={commonStyles.label}>
              NOME DISPOSITIVO
            </label>
            <input
              id="edit-device-name"
              type="text"
              value={editDeviceName}
              onChange={(e) => setEditDeviceName(e.target.value)}
              placeholder="ES. PIXEL 8 PRO, TV SALOTTO, ARCH DESKTOP"
              maxLength={50}
              required
              autoFocus
              style={{ ...commonStyles.input, fontSize: '13px' }}
            />
          </div>

          {editingDevice && editingDevice.device_type !== 'web' && profiles.length > 0 && (
            <div>
              <label htmlFor="edit-device-profile" style={commonStyles.label}>
                PROFILO ASSEGNATO
              </label>
              <select
                id="edit-device-profile"
                value={editDeviceProfileId}
                onChange={(e) => setEditDeviceProfileId(e.target.value)}
                style={{
                  ...commonStyles.input,
                  fontSize: '13px',
                  cursor: 'pointer',
                }}
              >
                {profiles.map((p) => (
                  <option
                    key={p.id}
                    value={p.id}
                    style={{ backgroundColor: oledTheme.colors.card, color: oledTheme.colors.text }}
                  >
                    {p.name.toUpperCase()}
                  </option>
                ))}
              </select>
              <p style={{ margin: '6px 0 0 0', fontFamily: FONT_MONO, fontSize: '10px', color: oledTheme.colors.textMuted }}>
                RIASSEGNA IL DISPOSITIVO A UN PROFILO DIVERSO SENZA RIGENERARE IL TOKEN.
              </p>
            </div>
          )}

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '8px' }}>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => setEditingDevice(null)}
              disabled={savingDevice}
            >
              ANNULLA
            </Button>
            <Button
              type="submit"
              variant="primary"
              size="sm"
              loading={savingDevice}
              disabled={!editDeviceName.trim()}
            >
              SALVA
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
        loading={loading || !!actionId}
      />
    </div>
  );
};

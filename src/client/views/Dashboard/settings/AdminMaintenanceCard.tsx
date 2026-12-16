import React, { useState, useEffect, useCallback } from 'react';
import { oledTheme, FONT_MONO } from '../../../theme';
import { Card } from '../../../components/Card';
import { Button } from '../../../components/Button';
import { Badge } from '../../../components/Badge';
import { ConfirmModal } from '../../../components/ConfirmModal';
import { ActivityIcon, CheckIcon, RefreshIcon, TrashIcon } from '../../../components/Icons';
import { api, type AdminStatsResponse } from '../../../api';

export const AdminMaintenanceCard: React.FC = () => {
  const [stats, setStats] = useState<AdminStatsResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);

  const loadStats = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.getAdminStats();
      setStats(res);
    } catch (err: any) {
      setError(
        err?.message ? String(err.message).toUpperCase() : 'IMPOSSIBILE CARICARE LE STATISTICHE DATABASE.'
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadStats();
  }, [loadStats]);

  const handleRunMaintenance = async () => {
    setRunning(true);
    setError(null);
    setStatusMsg(null);
    try {
      const res = await api.runAdminMaintenance();
      setStatusMsg(
        `PULIZIA COMPLETATA: ${res.purgedTombstones} TOMBSTONES (>90GG) E ${res.purgedPairingCodes} CODICI PAIRING SCADUTI RIMOSSI.`
      );
      setConfirmOpen(false);
      await loadStats();
    } catch (err: any) {
      setConfirmOpen(false);
      if (err?.status === 403 && String(err?.message || '').toLowerCase().includes('read-only')) {
        setError('ISTANZA IN SOLA LETTURA (KUROSYNC_READ_ONLY): PULIZIA DISABILITATA.');
      } else {
        setError(
          err?.message ? String(err.message).toUpperCase() : 'IMPOSSIBILE ESEGUIRE LA MANUTENZIONE.'
        );
      }
    } finally {
      setRunning(false);
    }
  };

  const c = stats?.counts;
  const expiredTotal = (c?.tombstones.expired || 0) + (c?.pairingCodes.expired || 0);

  const metricBoxes: Array<{ label: string; value: string; accent?: string }> = c
    ? [
        { label: 'PROFILI', value: String(c.profiles) },
        {
          label: 'DISPOSITIVI ATTIVI',
          value: `${c.devices.active} (${c.devices.mobile}M/${c.devices.tv}TV/${c.devices.desktop ?? 0}D/${c.devices.web}W)`,
        },
        { label: 'DISPOSITIVI REVOCATI', value: String(c.devices.revoked) },
        { label: 'PREFERITI', value: String(c.favorites) },
        { label: 'CONTINUE WATCHING', value: String(c.continueWatching) },
        { label: 'CRONOLOGIA', value: String(c.watchHistory) },
        { label: 'PROGRESSI EPISODI', value: String(c.watchProgress) },
        { label: 'IMPOSTAZIONI CHIAVI', value: String(c.sharedSettings) },
        { label: 'CREDENZIALI MAL', value: String(c.malAuth) },
        {
          label: `TOMBSTONES (>${stats.retention.tombstoneDays}GG)`,
          value: `${c.tombstones.total} (${c.tombstones.expired} SCADUTI)`,
          accent: c.tombstones.expired > 0 ? oledTheme.colors.warning : undefined,
        },
        {
          label: `PAIRING (>${stats.retention.pairingHours}H)`,
          value: `${c.pairingCodes.pending} PENDENTI · ${c.pairingCodes.expired} SCADUTI`,
          accent: c.pairingCodes.expired > 0 ? oledTheme.colors.warning : undefined,
        },
      ]
    : [];

  return (
    <Card style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '10px',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <ActivityIcon size={16} color={oledTheme.colors.info} aria-hidden="true" />
          <div>
            <h3 style={{ margin: 0, fontFamily: FONT_MONO, fontSize: '14px', fontWeight: 800, color: oledTheme.colors.text }}>
              DIAGNOSTICA &amp; MANUTENZIONE DATABASE
            </h3>
            <p style={{ margin: '2px 0 0 0', fontFamily: FONT_MONO, fontSize: '10px', color: oledTheme.colors.textMuted }}>
              STATISTICHE AGGREGATE SU D1/SQLITE E PURGE MANUALE RECORD SCADUTI
            </p>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
          {stats && (
            <Badge variant={expiredTotal > 0 ? 'warning' : 'success'}>
              {expiredTotal > 0 ? `${expiredTotal} DA PULIRE` : 'DATABASE PULITO'}
            </Badge>
          )}
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={loadStats}
            loading={loading}
            icon={<RefreshIcon size={13} color={oledTheme.colors.success} aria-hidden="true" />}
            aria-label="AGGIORNA STATISTICHE DATABASE"
          />
        </div>
      </div>

      {error && (
        <div
          role="alert"
          style={{
            padding: '10px 12px',
            backgroundColor: oledTheme.colors.errorSoft,
            border: `1px solid ${oledTheme.colors.error}`,
            borderRadius: oledTheme.radius.sm,
            color: oledTheme.colors.error,
            fontFamily: FONT_MONO,
            fontSize: '11px',
          }}
        >
          {error}
        </div>
      )}

      {statusMsg && (
        <div
          role="status"
          style={{
            padding: '10px 12px',
            backgroundColor: oledTheme.colors.successSoft,
            border: `1px solid ${oledTheme.colors.success}`,
            borderRadius: oledTheme.radius.sm,
            color: oledTheme.colors.success,
            fontFamily: FONT_MONO,
            fontSize: '11px',
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
          }}
        >
          <CheckIcon size={14} color={oledTheme.colors.success} aria-hidden="true" />
          <span>{statusMsg}</span>
        </div>
      )}

      {loading && !stats ? (
        <div style={{ padding: '20px 12px', textAlign: 'center', fontFamily: FONT_MONO, fontSize: '11px', color: oledTheme.colors.textMuted }}>
          CARICAMENTO METRICHE DATABASE...
        </div>
      ) : (
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fill, minmax(210px, 1fr))',
            gap: '10px',
          }}
        >
          {metricBoxes.map((item) => (
            <div
              key={item.label}
              style={{
                padding: '10px 12px',
                backgroundColor: oledTheme.colors.surfaceSubtle,
                border: `1px solid ${oledTheme.colors.border}`,
                borderRadius: oledTheme.radius.sm,
                display: 'flex',
                flexDirection: 'column',
                gap: '4px',
                fontFamily: FONT_MONO,
              }}
            >
              <span style={{ fontSize: '10px', color: oledTheme.colors.textMuted, fontWeight: 700 }}>
                {item.label}
              </span>
              <span
                style={{
                  fontSize: '13px',
                  fontWeight: 800,
                  color: item.accent || oledTheme.colors.text,
                }}
              >
                {item.value}
              </span>
            </div>
          ))}
        </div>
      )}

      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '10px',
          borderTop: `1px solid ${oledTheme.colors.border}`,
          paddingTop: '14px',
        }}
      >
        <span style={{ fontFamily: FONT_MONO, fontSize: '10px', color: oledTheme.colors.textMuted }}>
          {stats
            ? `ULTIMA LETTURA: ${new Date(stats.generatedAt).toLocaleTimeString().toUpperCase()}`
            : 'STATISTICHE NON DISPONIBILI'}
        </span>

        <Button
          type="button"
          variant="danger"
          size="sm"
          loading={running}
          onClick={() => setConfirmOpen(true)}
          icon={<TrashIcon size={13} color="currentColor" aria-hidden="true" />}
        >
          ESEGUI PULIZIA MANUTENZIONE
        </Button>
      </div>

      <ConfirmModal
        isOpen={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        onConfirm={handleRunMaintenance}
        title="ESEGUI PULIZIA MANUTENZIONE"
        message="ELIMINARE TOMBSTONES PIÙ VECCHI DI 90 GIORNI E CODICI PAIRING SCADUTI OLTRE 24 ORE?"
        submessage="I TOMBSTONES RECENTI (< 90 GG) E I CODICI PAIRING ATTIVI NON VERRANNO TOCCATI."
        confirmLabel="AVVIA PULIZIA"
        variant="danger"
        loading={running}
      />
    </Card>
  );
};

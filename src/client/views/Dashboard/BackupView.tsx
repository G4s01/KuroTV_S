import React, { useState, useEffect } from 'react';
import { oledTheme, FONT_MONO, commonStyles } from '../../theme';
import { Card } from '../../components/Card';
import { Button } from '../../components/Button';
import { DownloadIcon, UploadIcon, CheckIcon } from '../../components/Icons';
import { ConfirmModal } from '../../components/ConfirmModal';
import { api, type ProfileRecord } from '../../api';

interface BackupViewProps {
  profiles?: ProfileRecord[];
  onRestoreSuccess?: () => void;
}

export const BackupView: React.FC<BackupViewProps> = ({ profiles = [], onRestoreSuccess }) => {
  const [exportScope, setExportScope] = useState<'all' | 'profile'>('all');
  const [selectedExportProfileId, setSelectedExportProfileId] = useState<string>(
    profiles[0]?.id || ''
  );

  const [exporting, setExporting] = useState(false);
  const [importing, setImporting] = useState(false);
  const [importPayload, setImportPayload] = useState<any | null>(null);
  const [fileName, setFileName] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [confirmModal, setConfirmModal] = useState<{
    isOpen: boolean;
    title: string;
    message: string;
    submessage?: string;
    onConfirm: () => Promise<void> | void;
  }>({
    isOpen: false,
    title: '',
    message: '',
    onConfirm: () => {},
  });

  useEffect(() => {
    if (!selectedExportProfileId && profiles.length > 0) {
      setSelectedExportProfileId(profiles[0].id);
    }
  }, [profiles, selectedExportProfileId]);

  const handleExport = async () => {
    setExporting(true);
    setError(null);
    setSuccessMsg(null);
    try {
      const targetProfileId =
        exportScope === 'profile' && selectedExportProfileId ? selectedExportProfileId : undefined;
      const data = await api.exportBackup(targetProfileId);
      const jsonString = JSON.stringify(data, null, 2);
      const blob = new Blob([jsonString], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      const scopeSuffix = targetProfileId ? `profile-${targetProfileId}` : 'full';
      a.download = `kurosync-backup-${scopeSuffix}-${Date.now()}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      setSuccessMsg(
        targetProfileId
          ? 'ESPORTAZIONE PROFILO GENERATA E SCARICATA CON SUCCESSO.'
          : 'ESPORTAZIONE COMPLETA ISTANZA GENERATA E SCARICATA CON SUCCESSO.'
      );
    } catch (err: any) {
      setError(err?.message ? String(err.message).toUpperCase() : 'IMPOSSIBILE ESPORTARE IL BACKUP.');
    } finally {
      setExporting(false);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setError(null);
    setSuccessMsg(null);
    const file = e.target.files?.[0];
    if (!file) return;

    setFileName(file.name);
    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const parsed = JSON.parse(event.target?.result as string);
        setImportPayload(parsed);
      } catch {
        setError('IL FILE SELEZIONATO NON È UN JSON VALIDO.');
        setImportPayload(null);
      }
    };
    reader.readAsText(file);
  };

  const handleImport = () => {
    if (!importPayload) return;
    setConfirmModal({
      isOpen: true,
      title: 'RIPRISTINA BACKUP',
      message: 'SEI SICURO DI VOLER RIPRISTINARE QUESTO BACKUP SULLA TUA ISTANZA?',
      submessage:
        'I RECORD ESISTENTI VERRANNO AGGIORNATI CON I DATI DEL FILE E GLI EVENTUALI PROFILI MANCANTI VERRANNO CREATI.',
      onConfirm: async () => {
        setImporting(true);
        setError(null);
        setSuccessMsg(null);
        try {
          const res = await api.importBackup(importPayload);
          const restoredCount =
            typeof res.restoredCount === 'number' ? res.restoredCount : null;
          setSuccessMsg(
            restoredCount !== null
              ? `BACKUP RIPRISTINATO: ${restoredCount} OPERAZIONI APPLICATE SULL'ISTANZA.`
              : res.message
              ? String(res.message).toUpperCase()
              : "BACKUP RIPRISTINATO SULL'ISTANZA."
          );
          setImportPayload(null);
          setFileName(null);
          if (onRestoreSuccess) onRestoreSuccess();
        } catch (err: any) {
          setError(
            err?.message ? String(err.message).toUpperCase() : 'IMPOSSIBILE RIPRISTINARE IL BACKUP.'
          );
        } finally {
          setImporting(false);
          setConfirmModal((prev) => ({ ...prev, isOpen: false }));
        }
      },
    });
  };

  const previewRows = importPayload
    ? [
        { label: 'PROFILI', count: importPayload.profiles?.length || 0 },
        { label: 'CONTINUA A GUARDARE', count: importPayload.continueWatching?.length || 0 },
        { label: 'PREFERITI', count: importPayload.favorites?.length || 0 },
        { label: 'CRONOLOGIA VISIONE', count: importPayload.watchHistory?.length || 0 },
        { label: 'PROGRESSI EPISODI', count: importPayload.watchProgress?.length || 0 },
        { label: 'IMPOSTAZIONI CONDIVISE', count: importPayload.sharedSettings?.length || 0 },
        { label: 'CREDENZIALI MYANIMELIST', count: importPayload.malAuth?.length || 0 },
        { label: 'TOMBSTONES', count: importPayload.tombstones?.length || 0 },
      ]
    : [];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
      <div
        style={{
          borderBottom: `1px solid ${oledTheme.colors.border}`,
          paddingBottom: '16px',
        }}
      >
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
          <DownloadIcon size={20} color={oledTheme.colors.warning} aria-hidden="true" />
          <span>BACKUP &amp; RIPRISTINO</span>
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
          SNAPSHOT JSON COMPLETO O PER SINGOLO PROFILO
        </p>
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
            fontSize: '13px',
            fontFamily: FONT_MONO,
            textTransform: 'uppercase',
          }}
        >
          {error}
        </div>
      )}

      {successMsg && (
        <div
          role="status"
          style={{
            padding: '12px 14px',
            backgroundColor: oledTheme.colors.successSoft,
            border: `1px solid ${oledTheme.colors.success}`,
            borderRadius: oledTheme.radius.sm,
            color: oledTheme.colors.success,
            fontSize: '13px',
            fontFamily: FONT_MONO,
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            textTransform: 'uppercase',
          }}
        >
          <CheckIcon size={16} color={oledTheme.colors.success} aria-hidden="true" />
          <span>{successMsg}</span>
        </div>
      )}

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))',
          gap: '20px',
        }}
      >
        {/* Export Card */}
        <Card style={{ display: 'flex', flexDirection: 'column', gap: '16px', justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            <div>
              <h3
                style={{
                  fontFamily: FONT_MONO,
                  fontSize: '15px',
                  fontWeight: 700,
                  color: oledTheme.colors.text,
                  margin: '0 0 6px 0',
                  textTransform: 'uppercase',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px',
                }}
              >
                <DownloadIcon size={16} color={oledTheme.colors.success} aria-hidden="true" />
                <span>ESPORTA BACKUP JSON</span>
              </h3>
              <p
                style={{
                  fontFamily: FONT_MONO,
                  fontSize: '11px',
                  color: oledTheme.colors.textMuted,
                  margin: 0,
                  textTransform: 'uppercase',
                }}
              >
                INCLUDE PROFILI, LIBRERIA, PROGRESSI, IMPOSTAZIONI, MAL E TOMBSTONES
              </p>
            </div>

            <div>
              <span style={commonStyles.label}>AMBITO ESPORTAZIONE</span>
              <div role="group" aria-label="AMBITO ESPORTAZIONE" style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                <Button
                  type="button"
                  size="sm"
                  variant={exportScope === 'all' ? 'primary' : 'secondary'}
                  aria-pressed={exportScope === 'all'}
                  onClick={() => setExportScope('all')}
                >
                  INTERA ISTANZA
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant={exportScope === 'profile' ? 'primary' : 'secondary'}
                  aria-pressed={exportScope === 'profile'}
                  disabled={profiles.length === 0}
                  onClick={() => setExportScope('profile')}
                >
                  SINGOLO PROFILO
                </Button>
              </div>
            </div>

            {exportScope === 'profile' && profiles.length > 0 && (
              <div>
                <label htmlFor="backup-export-profile" style={commonStyles.label}>
                  SELEZIONA PROFILO DA ESPORTARE
                </label>
                <select
                  id="backup-export-profile"
                  value={selectedExportProfileId}
                  onChange={(e) => setSelectedExportProfileId(e.target.value)}
                  style={{ ...commonStyles.input, fontSize: '13px', cursor: 'pointer' }}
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
              </div>
            )}
          </div>

          <Button
            variant="primary"
            onClick={handleExport}
            loading={exporting}
            icon={<DownloadIcon size={16} color="currentColor" aria-hidden="true" />}
          >
            SCARICA BACKUP (.JSON)
          </Button>
        </Card>

        {/* Restore Card */}
        <Card style={{ display: 'flex', flexDirection: 'column', gap: '16px', justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            <div>
              <h3
                style={{
                  fontFamily: FONT_MONO,
                  fontSize: '15px',
                  fontWeight: 700,
                  color: oledTheme.colors.text,
                  margin: '0 0 6px 0',
                  textTransform: 'uppercase',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px',
                }}
              >
                <UploadIcon size={16} color={oledTheme.colors.warning} aria-hidden="true" />
                <span>RIPRISTINA BACKUP JSON</span>
              </h3>
              <p
                style={{
                  fontFamily: FONT_MONO,
                  fontSize: '11px',
                  color: oledTheme.colors.textMuted,
                  margin: 0,
                  textTransform: 'uppercase',
                }}
              >
                CARICA SNAPSHOT PER SINCRONIZZARE I RECORD SUL DATABASE
              </p>
            </div>

            <label
              style={{
                display: 'block',
                border: `2px dashed ${fileName ? oledTheme.colors.primary : oledTheme.colors.borderStrong}`,
                borderRadius: oledTheme.radius.md,
                padding: '24px 16px',
                textAlign: 'center',
                cursor: 'pointer',
                backgroundColor: oledTheme.colors.surfaceSubtle,
                transition: 'border-color 0.15s ease',
              }}
            >
              <input
                type="file"
                accept=".json"
                onChange={handleFileChange}
                style={{ display: 'none' }}
              />
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '8px' }}>
                <UploadIcon
                  size={24}
                  color={fileName ? oledTheme.colors.success : oledTheme.colors.warning}
                  aria-hidden="true"
                />
                <span
                  style={{
                    fontFamily: FONT_MONO,
                    fontSize: '12px',
                    fontWeight: 700,
                    color: fileName ? oledTheme.colors.text : oledTheme.colors.textSecondary,
                    textTransform: 'uppercase',
                  }}
                >
                  {fileName || 'CLICCA O TRASCINA IL FILE JSON QUI'}
                </span>
              </div>
            </label>

            {importPayload && (
              <div
                style={{
                  backgroundColor: oledTheme.colors.surfaceSubtle,
                  border: `1px solid ${oledTheme.colors.border}`,
                  borderRadius: oledTheme.radius.sm,
                  padding: '12px 14px',
                  fontSize: '11px',
                  fontFamily: FONT_MONO,
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '6px',
                  textTransform: 'uppercase',
                }}
              >
                <span style={{ color: oledTheme.colors.textMuted, fontWeight: 700 }}>
                  RIEPILOGO DATI:
                </span>
                {previewRows.map((row) => (
                  <div key={row.label} style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span style={{ color: oledTheme.colors.textSecondary }}>{row.label}:</span>
                    <span style={{ color: oledTheme.colors.text, fontWeight: 700 }}>{row.count}</span>
                  </div>
                ))}
              </div>
            )}
          </div>

          <Button
            variant="secondary"
            disabled={!importPayload}
            loading={importing}
            onClick={handleImport}
            icon={
              <UploadIcon
                size={16}
                color={importPayload ? oledTheme.colors.warning : 'currentColor'}
                aria-hidden="true"
              />
            }
          >
            RIPRISTINA SU ISTANZA
          </Button>
        </Card>
      </div>

      <ConfirmModal
        isOpen={confirmModal.isOpen}
        title={confirmModal.title}
        message={confirmModal.message}
        submessage={confirmModal.submessage}
        confirmLabel="RIPRISTINA"
        variant="primary"
        loading={importing}
        onConfirm={confirmModal.onConfirm}
        onClose={() => setConfirmModal((prev) => ({ ...prev, isOpen: false }))}
      />
    </div>
  );
};

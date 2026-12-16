import React, { useState, useEffect, useCallback } from 'react';
import { oledTheme, FONT_MONO, commonStyles } from '../../../theme';
import { Card } from '../../../components/Card';
import { Button } from '../../../components/Button';
import { Badge } from '../../../components/Badge';
import { RecoveryKeyBox } from '../../../components/RecoveryKeyBox';
import { ConfirmModal } from '../../../components/ConfirmModal';
import { AlertCircleIcon, CheckIcon, KeyIcon, RefreshIcon, ShieldIcon } from '../../../components/Icons';
import { api, type SecurityStatusResponse } from '../../../api';

export const SecurityPanel: React.FC = () => {
  const [status, setStatus] = useState<SecurityStatusResponse | null>(null);
  const [loadingStatus, setLoadingStatus] = useState(false);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPasswords, setShowPasswords] = useState(false);
  const [changingPwd, setChangingPwd] = useState(false);
  const [pwdError, setPwdError] = useState<string | null>(null);
  const [pwdSuccess, setPwdSuccess] = useState<string | null>(null);

  const [regenPassword, setRegenPassword] = useState('');
  const [regenerating, setRegenerating] = useState(false);
  const [regenError, setRegenError] = useState<string | null>(null);
  const [newRecoveryKey, setNewRecoveryKey] = useState<string | null>(null);
  const [confirmRegenOpen, setConfirmRegenOpen] = useState(false);

  const loadSecurityStatus = useCallback(async () => {
    setLoadingStatus(true);
    try {
      const res = await api.getSecurityStatus();
      setStatus(res);
    } catch {
      setStatus(null);
    } finally {
      setLoadingStatus(false);
    }
  }, []);

  useEffect(() => {
    loadSecurityStatus();
  }, [loadSecurityStatus]);

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwdError(null);
    setPwdSuccess(null);

    if (!currentPassword) {
      setPwdError('INSERISCI LA MASTER PASSWORD ATTUALE.');
      return;
    }
    if (newPassword.length < 8) {
      setPwdError('LA NUOVA PASSWORD DEVE CONTENERE ALMENO 8 CARATTERI.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setPwdError('LE NUOVE PASSWORD NON COINCIDONO.');
      return;
    }

    setChangingPwd(true);
    try {
      const res = await api.changeMasterPassword(currentPassword, newPassword);
      const revokedCount = res.revokedWebSessions || 0;
      setPwdSuccess(
        revokedCount > 0
          ? `MASTER PASSWORD AGGIORNATA. DISCONNESSE ${revokedCount} ALTRE SESSIONI WEB (SMARTPHONE E TV RESTANO ATTIVI).`
          : 'MASTER PASSWORD AGGIORNATA CON SUCCESSO (SMARTPHONE E TV RESTANO ATTIVI).'
      );
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      loadSecurityStatus();
    } catch (err: any) {
      if (err?.status === 401) {
        setPwdError('PASSWORD ATTUALE NON VALIDA.');
      } else if (err?.status === 429) {
        setPwdError('TROPPI TENTATIVI. ATTENDI 1 MINUTO.');
      } else {
        setPwdError(
          err?.message
            ? String(err.message).toUpperCase()
            : 'IMPOSSIBILE AGGIORNARE LA MASTER PASSWORD.'
        );
      }
    } finally {
      setChangingPwd(false);
    }
  };

  const requestRegenerateRecoveryKey = (e: React.FormEvent) => {
    e.preventDefault();
    setRegenError(null);

    if (!regenPassword) {
      setRegenError('INSERISCI LA MASTER PASSWORD PER RIGENERARE LA RECOVERY KEY.');
      return;
    }

    setConfirmRegenOpen(true);
  };

  const executeRegenerateRecoveryKey = async () => {
    setRegenerating(true);
    setRegenError(null);
    setNewRecoveryKey(null);
    try {
      const res = await api.regenerateRecoveryKey(regenPassword);
      setNewRecoveryKey(res.recoveryKey);
      setRegenPassword('');
      setConfirmRegenOpen(false);
      loadSecurityStatus();
    } catch (err: any) {
      setConfirmRegenOpen(false);
      if (err?.status === 401) {
        setRegenError('MASTER PASSWORD NON VALIDA.');
      } else if (err?.status === 429) {
        setRegenError('TROPPI TENTATIVI. ATTENDI 1 MINUTO.');
      } else {
        setRegenError(
          err?.message
            ? String(err.message).toUpperCase()
            : 'IMPOSSIBILE RIGENERARE LA RECOVERY KEY.'
        );
      }
    } finally {
      setRegenerating(false);
    }
  };

  return (
    <Card style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <ShieldIcon size={16} color={oledTheme.colors.primary} aria-hidden="true" />
          <h3 style={{ margin: 0, fontFamily: FONT_MONO, fontSize: '14px', fontWeight: 800, color: oledTheme.colors.text }}>
            SICUREZZA ISTANZA &amp; MASTER PASSWORD
          </h3>
        </div>
        <Badge variant="info">AMBITO: ISTANZA GLOBALE</Badge>
      </div>

      {loadingStatus && !status ? (
        <div
          style={{
            padding: '24px 12px',
            textAlign: 'center',
            fontFamily: FONT_MONO,
            fontSize: '12px',
            color: oledTheme.colors.textMuted,
          }}
        >
          CARICAMENTO STATO SICUREZZA...
        </div>
      ) : status?.adminSecretActive ? (
        <div
          style={{
            padding: '16px',
            backgroundColor: oledTheme.colors.warningSoft,
            border: `1px solid ${oledTheme.colors.warning}`,
            borderRadius: oledTheme.radius.sm,
            display: 'flex',
            flexDirection: 'column',
            gap: '10px',
            fontFamily: FONT_MONO,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: oledTheme.colors.warning, fontWeight: 700, fontSize: '12px' }}>
            <AlertCircleIcon size={16} color={oledTheme.colors.warning} aria-hidden="true" />
            <span>MODALITÀ SYNC_ADMIN_SECRET ATTIVA</span>
          </div>
          <p style={{ margin: 0, fontSize: '11px', color: oledTheme.colors.textSecondary, lineHeight: 1.5 }}>
            LA MASTER PASSWORD È GESTITA DALLA VARIABILE D&apos;AMBIENTE SYNC_ADMIN_SECRET (SU DOCKER O CLOUDFLARE SECRETS). IL CAMBIO PASSWORD E LA RECOVERY KEY VIA CONSOLE WEB SONO DISABILITATI.
          </p>
        </div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '16px' }}>
          {/* Change Master Password */}
          <form
            onSubmit={handleChangePassword}
            style={{
              display: 'flex',
              flexDirection: 'column',
              gap: '12px',
              padding: '16px',
              backgroundColor: oledTheme.colors.surfaceSubtle,
              border: `1px solid ${oledTheme.colors.border}`,
              borderRadius: oledTheme.radius.sm,
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontFamily: FONT_MONO, fontSize: '12px', fontWeight: 700, color: oledTheme.colors.text }}>
              <ShieldIcon size={15} color={oledTheme.colors.primary} aria-hidden="true" />
              <span>CAMBIA MASTER PASSWORD</span>
            </div>

            {pwdError && (
              <div
                role="alert"
                style={{
                  padding: '9px 12px',
                  backgroundColor: oledTheme.colors.errorSoft,
                  border: `1px solid ${oledTheme.colors.error}`,
                  borderRadius: oledTheme.radius.sm,
                  color: oledTheme.colors.error,
                  fontFamily: FONT_MONO,
                  fontSize: '11px',
                }}
              >
                {pwdError}
              </div>
            )}

            {pwdSuccess && (
              <div
                role="status"
                style={{
                  padding: '9px 12px',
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
                <span>{pwdSuccess}</span>
              </div>
            )}

            <div>
              <label htmlFor="sec-current-pwd" style={commonStyles.label}>
                PASSWORD ATTUALE
              </label>
              <input
                id="sec-current-pwd"
                type={showPasswords ? 'text' : 'password'}
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                placeholder="PASSWORD MASTER ATTUALE..."
                required
                style={{ ...commonStyles.input, fontSize: '13px' }}
              />
            </div>

            <div>
              <label htmlFor="sec-new-pwd" style={commonStyles.label}>
                NUOVA PASSWORD (MIN. 8 CARATTERI)
              </label>
              <input
                id="sec-new-pwd"
                type={showPasswords ? 'text' : 'password'}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="MIN. 8 CARATTERI..."
                required
                style={{ ...commonStyles.input, fontSize: '13px' }}
              />
            </div>

            <div>
              <label htmlFor="sec-confirm-pwd" style={commonStyles.label}>
                CONFERMA NUOVA PASSWORD
              </label>
              <input
                id="sec-confirm-pwd"
                type={showPasswords ? 'text' : 'password'}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="RIPETI NUOVA PASSWORD..."
                required
                style={{ ...commonStyles.input, fontSize: '13px' }}
              />
            </div>

            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px' }}>
              <label
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px',
                  fontSize: '11px',
                  fontFamily: FONT_MONO,
                  color: oledTheme.colors.textMuted,
                  cursor: 'pointer',
                }}
              >
                <input
                  type="checkbox"
                  checked={showPasswords}
                  onChange={(e) => setShowPasswords(e.target.checked)}
                />
                MOSTRA PASSWORD
              </label>

              <span style={{ fontFamily: FONT_MONO, fontSize: '10px', color: oledTheme.colors.textMuted }}>
                DISCONNETTE ALTRE SESSIONI WEB; MOBILE/TV RESTANO ATTIVI
              </span>
            </div>

            <Button type="submit" variant="primary" size="sm" loading={changingPwd}>
              AGGIORNA MASTER PASSWORD
            </Button>
          </form>

          {/* Recovery Key Regeneration */}
          <form
            onSubmit={requestRegenerateRecoveryKey}
            style={{
              display: 'flex',
              flexDirection: 'column',
              gap: '12px',
              padding: '16px',
              backgroundColor: oledTheme.colors.surfaceSubtle,
              border: `1px solid ${oledTheme.colors.border}`,
              borderRadius: oledTheme.radius.sm,
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px' }}>
              <span
                style={{
                  fontFamily: FONT_MONO,
                  fontSize: '12px',
                  fontWeight: 700,
                  color: oledTheme.colors.text,
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px',
                }}
              >
                <KeyIcon size={15} color={oledTheme.colors.warning} aria-hidden="true" />
                RECOVERY KEY DI EMERGENZA
              </span>

              <Badge variant={status?.recoveryConfigured ? 'success' : 'warning'}>
                {status?.recoveryConfigured ? 'ATTIVA' : 'NON CONFIGURATA'}
              </Badge>
            </div>

            <p style={{ margin: 0, fontFamily: FONT_MONO, fontSize: '11px', color: oledTheme.colors.textMuted, lineHeight: 1.45 }}>
              PERMETTE DI RESETTARE LA MASTER PASSWORD DAL LOGIN IN CASO DI SMARRIMENTO. LA RIGENERAZIONE INVALIDA L&apos;EVENTUALE RECOVERY KEY PRECEDENTE.
            </p>

            {regenError && (
              <div
                role="alert"
                style={{
                  padding: '9px 12px',
                  backgroundColor: oledTheme.colors.errorSoft,
                  border: `1px solid ${oledTheme.colors.error}`,
                  borderRadius: oledTheme.radius.sm,
                  color: oledTheme.colors.error,
                  fontFamily: FONT_MONO,
                  fontSize: '11px',
                }}
              >
                {regenError}
              </div>
            )}

            {newRecoveryKey && (
              <RecoveryKeyBox
                recoveryKey={newRecoveryKey}
                title="NUOVA RECOVERY KEY GENERATA"
                subtitle="COPIA O SCARICA QUESTA CHIAVE ORA. NON VERRÀ MOSTRATA NUOVAMENTE."
              />
            )}

            <div style={{ marginTop: 'auto', display: 'flex', flexDirection: 'column', gap: '10px' }}>
              <div>
                <label htmlFor="sec-regen-pwd" style={commonStyles.label}>
                  CONFERMA MASTER PASSWORD
                </label>
                <input
                  id="sec-regen-pwd"
                  type="password"
                  value={regenPassword}
                  onChange={(e) => setRegenPassword(e.target.value)}
                  placeholder="INSERISCI PASSWORD..."
                  style={{ ...commonStyles.input, fontSize: '13px' }}
                />
              </div>

              <Button
                type="submit"
                variant="secondary"
                size="sm"
                loading={regenerating}
                icon={<RefreshIcon size={13} color={oledTheme.colors.warning} aria-hidden="true" />}
              >
                {status?.recoveryConfigured ? 'RIGENERA KEY' : 'GENERA KEY'}
              </Button>
            </div>
          </form>
        </div>
      )}

      <ConfirmModal
        isOpen={confirmRegenOpen}
        onClose={() => setConfirmRegenOpen(false)}
        onConfirm={executeRegenerateRecoveryKey}
        title="RIGENERA RECOVERY KEY"
        message="CONFERMI DI VOLER GENERARE UNA NUOVA RECOVERY KEY?"
        submessage="L'EVENTUALE RECOVERY KEY PRECEDENTE NON SARÀ PIÙ VALIDA IMMEDIATAMENTE DOPO LA CONFERMA."
        confirmLabel="RIGENERA KEY"
        variant="danger"
        loading={regenerating}
      />
    </Card>
  );
};

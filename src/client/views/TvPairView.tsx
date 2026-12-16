import React, { useState, useEffect } from 'react';
import { oledTheme, FONT_MONO, commonStyles } from '../theme';
import { Card } from '../components/Card';
import { Button } from '../components/Button';
import { Badge } from '../components/Badge';
import { ThemeToggle } from '../components/ThemeToggle';
import { TvIcon, CheckIcon } from '../components/Icons';
import { api, type PairInfoResponse, type ProfileRecord } from '../api';

export interface TvPairViewProps {
  initialCode?: string;
  profiles: ProfileRecord[];
  onComplete?: () => void;
  onNavigateHome?: () => void;
  isModal?: boolean;
}

export const TvPairView: React.FC<TvPairViewProps> = ({
  initialCode = '',
  profiles,
  onComplete,
  onNavigateHome,
  isModal = false,
}) => {
  const [code, setCode] = useState(initialCode.toUpperCase());
  const [deviceLabel, setDeviceLabel] = useState('');
  const [selectedProfileId, setSelectedProfileId] = useState(
    profiles[0]?.id || api.getActiveProfileId() || ''
  );
  const [pairInfo, setPairInfo] = useState<PairInfoResponse | null>(null);
  const [loadingInfo, setLoadingInfo] = useState(false);
  const [approving, setApproving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const [timeLeft, setTimeLeft] = useState<number | null>(null);

  useEffect(() => {
    if (!pairInfo?.expiresAt) {
      setTimeLeft(null);
      return;
    }
    const updateCountdown = () => {
      setTimeLeft(Math.max(0, Math.floor((pairInfo.expiresAt - Date.now()) / 1000)));
    };
    updateCountdown();
    const timer = setInterval(updateCountdown, 1000);
    return () => clearInterval(timer);
  }, [pairInfo?.expiresAt]);

  const formatTime = (secs: number) => {
    const m = Math.floor(secs / 60);
    const s = secs % 60;
    return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  };

  useEffect(() => {
    if (!selectedProfileId && profiles.length > 0) {
      setSelectedProfileId(profiles[0].id);
    }
  }, [profiles, selectedProfileId]);

  const fetchPairInfo = async (pairCode: string) => {
    if (!pairCode || pairCode.trim().length !== 6) return;
    setLoadingInfo(true);
    setError(null);
    try {
      const info = await api.getPairInfo(pairCode);
      setPairInfo(info);
      setDeviceLabel((info.deviceName || 'ANDROID TV').toUpperCase());
    } catch (err: any) {
      setPairInfo(null);
      setError(
        err?.message ? String(err.message).toUpperCase() : 'CODICE TV NON VALIDO O SCADUTO.'
      );
    } finally {
      setLoadingInfo(false);
    }
  };

  useEffect(() => {
    if (code.length === 6) {
      fetchPairInfo(code);
    }
  }, [code]);

  const handleCodeChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
    setCode(val);
    if (val.length < 6) {
      setPairInfo(null);
      setError(null);
    }
  };

  const handleApprove = async () => {
    if (!code || code.length !== 6) {
      setError('INSERISCI UN CODICE VALIDO DI 6 CARATTERI.');
      return;
    }
    if (!selectedProfileId) {
      setError('SELEZIONA UN PROFILO DA ASSOCIARE ALLA TV.');
      return;
    }

    setApproving(true);
    setError(null);
    try {
      await api.approvePair(code, selectedProfileId, deviceLabel);
      setSuccess(true);
      if (onComplete) onComplete();
    } catch (err: any) {
      setError(
        err?.message ? String(err.message).toUpperCase() : 'IMPOSSIBILE AUTORIZZARE LA TV.'
      );
    } finally {
      setApproving(false);
    }
  };

  const renderForm = () => {
    if (success) {
      return (
        <div style={{ textAlign: 'center', padding: isModal ? '10px 0' : '16px 0' }}>
          <div
            style={{
              width: '44px',
              height: '44px',
              borderRadius: '50%',
              backgroundColor: oledTheme.colors.successSoft,
              border: `1px solid ${oledTheme.colors.success}`,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              margin: '0 auto 12px auto',
            }}
          >
            <CheckIcon size={22} color={oledTheme.colors.success} aria-hidden="true" />
          </div>
          <h2
            style={{
              fontFamily: FONT_MONO,
              fontSize: '16px',
              fontWeight: 700,
              color: oledTheme.colors.text,
              margin: '0 0 6px 0',
            }}
          >
            TV AUTORIZZATA CON SUCCESSO!
          </h2>
          <p
            style={{
              fontFamily: FONT_MONO,
              fontSize: '12px',
              color: oledTheme.colors.textSecondary,
              lineHeight: 1.5,
              margin: '0 0 18px 0',
            }}
          >
            LA TUA TV HA RICEVUTO LE CREDENZIALI DI SINCRONIZZAZIONE ED È ORA COLLEGATA. PUOI TORNARE ALLA TV.
          </p>
          {onNavigateHome && (
            <Button variant="primary" onClick={onNavigateHome} style={{ width: '100%' }}>
              {isModal ? 'CHIUDI' : 'TORNA ALLA DASHBOARD'}
            </Button>
          )}
        </div>
      );
    }

    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
        {error && (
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
            }}
          >
            {error}
          </div>
        )}

        <div>
          <label
            htmlFor="tv-pair-code-input"
            style={{ ...commonStyles.label, textAlign: 'center' }}
          >
            CODICE TV (6 CARATTERI)
          </label>
          <input
            id="tv-pair-code-input"
            type="text"
            value={code}
            onChange={handleCodeChange}
            placeholder="ES. K7R49P"
            maxLength={6}
            autoFocus
            style={{
              ...commonStyles.input,
              border: `2px solid ${
                code.length === 6 ? oledTheme.colors.primary : oledTheme.colors.borderStrong
              }`,
              borderRadius: oledTheme.radius.md,
              fontSize: '22px',
              fontWeight: 900,
              textAlign: 'center',
              letterSpacing: '0.25em',
              textTransform: 'uppercase',
            }}
          />
        </div>

        {loadingInfo && (
          <div style={{ textAlign: 'center', color: oledTheme.colors.textMuted, fontSize: '11px', fontFamily: FONT_MONO }}>
            VERIFICA CODICE IN CORSO...
          </div>
        )}

        {pairInfo && (
          <div
            style={{
              padding: '10px 14px',
              backgroundColor: oledTheme.colors.surfaceSubtle,
              borderRadius: oledTheme.radius.sm,
              border: `1px solid ${oledTheme.colors.border}`,
              display: 'flex',
              flexDirection: 'column',
              gap: '6px',
              fontSize: '11px',
              fontFamily: FONT_MONO,
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ color: oledTheme.colors.textMuted }}>DISPOSITIVO:</span>
              <span style={{ color: oledTheme.colors.text, fontWeight: 600 }}>{pairInfo.deviceName}</span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ color: oledTheme.colors.textMuted }}>PIATTAFORMA:</span>
              <span style={{ color: oledTheme.colors.text }}>{pairInfo.platform}</span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ color: oledTheme.colors.textMuted }}>STATO:</span>
              <div style={{ display: 'flex', gap: '6px', alignItems: 'center' }}>
                <Badge variant={pairInfo.status === 'pending' ? 'warning' : 'danger'}>
                  {pairInfo.status.toUpperCase()}
                </Badge>
                {timeLeft !== null && (
                  <Badge variant={timeLeft < 60 ? 'danger' : 'success'}>
                    {timeLeft > 0 ? `SCADENZA: ${formatTime(timeLeft)}` : 'SCADUTO'}
                  </Badge>
                )}
              </div>
            </div>
          </div>
        )}

        <div>
          <label htmlFor="tv-pair-profile-select" style={commonStyles.label}>
            ASSOCIA AL PROFILO
          </label>
          <select
            id="tv-pair-profile-select"
            value={selectedProfileId}
            onChange={(e) => setSelectedProfileId(e.target.value)}
            style={{
              ...commonStyles.input,
              padding: '8px 12px',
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
        </div>

        <div>
          <label htmlFor="tv-pair-device-label" style={commonStyles.label}>
            NOME DISPOSITIVO (OPZIONALE)
          </label>
          <input
            id="tv-pair-device-label"
            type="text"
            value={deviceLabel}
            onChange={(e) => setDeviceLabel(e.target.value)}
            placeholder="ES. SMART TV SALOTTO"
            style={{
              ...commonStyles.input,
              padding: '8px 12px',
              fontSize: '13px',
            }}
          />
        </div>

        <div style={{ display: 'flex', gap: '8px', marginTop: '6px' }}>
          {onNavigateHome && (
            <Button variant="secondary" onClick={onNavigateHome} style={{ flex: 1 }}>
              ANNULLA
            </Button>
          )}
          <Button
            variant="primary"
            onClick={handleApprove}
            loading={approving}
            disabled={code.length !== 6}
            style={{ flex: onNavigateHome ? 2 : 1 }}
          >
            AUTORIZZA TV
          </Button>
        </div>
      </div>
    );
  };

  if (isModal) {
    return (
      <div style={{ width: '100%' }}>
        <p
          style={{
            fontFamily: FONT_MONO,
            fontSize: '11px',
            color: oledTheme.colors.textMuted,
            margin: '0 0 14px 0',
            textTransform: 'uppercase',
            textAlign: 'center',
          }}
        >
          INSERISCI IL CODICE DI 6 CARATTERI MOSTRATO SULLA TV
        </p>
        {renderForm()}
      </div>
    );
  }

  return (
    <div
      style={{
        minHeight: '100vh',
        display: 'flex',
        flexDirection: 'column',
        backgroundColor: oledTheme.colors.background,
        padding: '24px 16px',
      }}
    >
      <div style={{ display: 'flex', justifyContent: 'flex-end', width: '100%', maxWidth: '440px', margin: '0 auto 12px auto' }}>
        <ThemeToggle variant="compact" />
      </div>

      <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <div style={{ width: '100%', maxWidth: '440px' }}>
          <div style={{ textAlign: 'center', marginBottom: '20px' }}>
            <div
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                width: '44px',
                height: '44px',
                borderRadius: '12px',
                backgroundColor: oledTheme.colors.primarySoft,
                border: `1px solid ${oledTheme.colors.primary}`,
                marginBottom: '12px',
              }}
            >
              <TvIcon size={24} color={oledTheme.colors.primary} aria-hidden="true" />
            </div>
            <h1
              style={{
                fontFamily: FONT_MONO,
                fontSize: '20px',
                fontWeight: 900,
                letterSpacing: '0.08em',
                textTransform: 'uppercase',
                color: oledTheme.colors.text,
                margin: '0 0 6px 0',
              }}
            >
              PAIR ANDROID TV
            </h1>
            <p
              style={{
                fontFamily: FONT_MONO,
                fontSize: '12px',
                color: oledTheme.colors.textSecondary,
                margin: 0,
              }}
            >
              INSERISCI IL CODICE DI 6 CARATTERI MOSTRATO SULLO SCHERMO DELLA TV.
            </p>
          </div>

          <Card style={{ backgroundColor: oledTheme.colors.card, border: `1px solid ${oledTheme.colors.border}`, padding: '20px' }}>
            {renderForm()}
          </Card>
        </div>
      </div>
    </div>
  );
};

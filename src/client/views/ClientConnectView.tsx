import React, { useEffect, useState } from 'react';
import { oledTheme, FONT_MONO, commonStyles } from '../theme';
import { Card } from '../components/Card';
import { Button } from '../components/Button';
import { Badge } from '../components/Badge';
import { ThemeToggle } from '../components/ThemeToggle';
import {
  DesktopIcon,
  MobileIcon,
  TvIcon,
  CheckIcon,
  CopyIcon,
  ExternalLinkIcon,
  AlertCircleIcon,
} from '../components/Icons';
import { api, type ProfileRecord } from '../api';
import { copyTextSafe } from '../malOAuth';
import {
  buildClientConnectCallbackUrl,
  validateClientConnectRedirectUri,
  validateClientConnectState,
  type ClientConnectDeviceType,
} from '../router';

export interface ClientConnectViewProps {
  redirectUri: string;
  state: string;
  deviceName: string;
  deviceType: ClientConnectDeviceType;
  platform: string;
  profiles: ProfileRecord[];
  activeProfileId?: string | null;
}

function getClientBadgeLabel(deviceType: ClientConnectDeviceType): string {
  switch (deviceType) {
    case 'desktop':
      return 'KUROTV DESKTOP';
    case 'mobile':
      return 'KUROTV MOBILE';
    case 'tv':
      return 'KUROTV TV';
  }
}

function renderClientIcon(deviceType: ClientConnectDeviceType, size: number, color: string) {
  switch (deviceType) {
    case 'desktop':
      return <DesktopIcon size={size} color={color} aria-hidden="true" />;
    case 'mobile':
      return <MobileIcon size={size} color={color} aria-hidden="true" />;
    case 'tv':
      return <TvIcon size={size} color={color} aria-hidden="true" />;
  }
}

function pickInitialProfileId(
  profiles: ProfileRecord[],
  activeProfileId?: string | null
): string {
  if (activeProfileId && profiles.some((p) => p.id === activeProfileId)) {
    return activeProfileId;
  }
  const stored = api.getActiveProfileId();
  if (stored && profiles.some((p) => p.id === stored)) {
    return stored;
  }
  return profiles[0]?.id || activeProfileId || stored || '';
}

export const ClientConnectView: React.FC<ClientConnectViewProps> = ({
  redirectUri,
  state,
  deviceName,
  deviceType,
  platform,
  profiles,
  activeProfileId,
}) => {
  const redirectValidation = validateClientConnectRedirectUri(redirectUri);
  const stateValidation = validateClientConnectState(state);
  const validationErrors: string[] = [];
  if (!redirectValidation.ok) validationErrors.push(redirectValidation.error);
  if (!stateValidation.ok) validationErrors.push(stateValidation.error);
  const isRequestValid = redirectValidation.ok && stateValidation.ok;

  const [selectedProfileId, setSelectedProfileId] = useState<string>(() =>
    pickInitialProfileId(profiles, activeProfileId)
  );
  const [authorizing, setAuthorizing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [callbackUrl, setCallbackUrl] = useState<string | null>(null);
  const [cancelledUrl, setCancelledUrl] = useState<string | null>(null);
  const [copyState, setCopyState] = useState<'idle' | 'copied' | 'error'>('idle');

  useEffect(() => {
    if (profiles.length === 0) return;
    if (selectedProfileId && profiles.some((p) => p.id === selectedProfileId)) {
      return;
    }
    setSelectedProfileId(pickInitialProfileId(profiles, activeProfileId));
  }, [profiles, activeProfileId, selectedProfileId]);

  const handleAuthorize = async () => {
    if (!redirectValidation.ok || !stateValidation.ok) {
      setError('RICHIESTA DI AUTORIZZAZIONE NON VALIDA.');
      return;
    }
    if (!selectedProfileId) {
      setError('SELEZIONA UN PROFILO DA ASSOCIARE AL DISPOSITIVO.');
      return;
    }

    setAuthorizing(true);
    setError(null);
    setCopyState('idle');

    try {
      const res = await api.createQrToken(selectedProfileId, {
        deviceName,
        deviceType,
        platform,
      });
      const targetUrl = buildClientConnectCallbackUrl(redirectValidation.redirectUri, {
        token: res.qrToken,
        state: stateValidation.state,
        profile: selectedProfileId,
      });
      setCallbackUrl(targetUrl);
      if (typeof window !== 'undefined' && window.location) {
        window.location.assign(targetUrl);
      }
    } catch (err: any) {
      setError(
        err?.message
          ? String(err.message).toUpperCase()
          : 'IMPOSSIBILE AUTORIZZARE IL DISPOSITIVO.'
      );
    } finally {
      setAuthorizing(false);
    }
  };

  const handleCancel = () => {
    if (!redirectValidation.ok || !stateValidation.ok) {
      return;
    }
    const targetUrl = buildClientConnectCallbackUrl(redirectValidation.redirectUri, {
      error: 'access_denied',
      state: stateValidation.state,
    });
    setCancelledUrl(targetUrl);
    if (typeof window !== 'undefined' && window.location) {
      window.location.assign(targetUrl);
    }
  };

  const handleCopyUrl = async (urlToCopy: string) => {
    const ok = await copyTextSafe(urlToCopy);
    setCopyState(ok ? 'copied' : 'error');
  };

  const renderContent = () => {
    if (!isRequestValid) {
      return (
        <div
          role="alert"
          style={{
            display: 'flex',
            flexDirection: 'column',
            gap: '12px',
          }}
        >
          <div
            style={{
              width: '44px',
              height: '44px',
              borderRadius: '50%',
              backgroundColor: oledTheme.colors.errorSoft,
              border: `1px solid ${oledTheme.colors.error}`,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              margin: '0 auto',
            }}
          >
            <AlertCircleIcon size={22} color={oledTheme.colors.error} aria-hidden="true" />
          </div>
          <h2
            style={{
              fontFamily: FONT_MONO,
              fontSize: '15px',
              fontWeight: 700,
              color: oledTheme.colors.error,
              margin: 0,
              textAlign: 'center',
            }}
          >
            RICHIESTA DI CONNESSIONE NON VALIDA
          </h2>
          <p
            style={{
              fontFamily: FONT_MONO,
              fontSize: '12px',
              color: oledTheme.colors.textSecondary,
              lineHeight: 1.5,
              margin: 0,
              textAlign: 'center',
            }}
          >
            PER SICUREZZA NON È POSSIBILE AUTORIZZARE O EFFETTUARE IL REDIRECT VERSO QUESTA DESTINAZIONE.
          </p>
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              gap: '8px',
              padding: '10px 12px',
              backgroundColor: oledTheme.colors.errorSoft,
              border: `1px solid ${oledTheme.colors.error}`,
              borderRadius: oledTheme.radius.sm,
              fontFamily: FONT_MONO,
              fontSize: '11px',
              color: oledTheme.colors.error,
            }}
          >
            {validationErrors.map((msg) => (
              <div key={msg}>{msg}</div>
            ))}
          </div>
        </div>
      );
    }

    if (callbackUrl) {
      return (
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            gap: '14px',
            textAlign: 'center',
          }}
        >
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
              margin: '0 auto',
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
              margin: 0,
            }}
          >
            DISPOSITIVO AUTORIZZATO!
          </h2>
          <p
            style={{
              fontFamily: FONT_MONO,
              fontSize: '12px',
              color: oledTheme.colors.textSecondary,
              lineHeight: 1.5,
              margin: 0,
            }}
          >
            REINDIRIZZAMENTO IN CORSO VERSO IL CLIENT. SE IL BROWSER BLOCCA L&apos;APERTURA AUTOMATICA, USA IL PULSANTE QUI SOTTO OPPURE COPIA L&apos;URL DI CALLBACK.
          </p>

          <a
            href={callbackUrl}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '8px',
              padding: '10px 16px',
              fontFamily: FONT_MONO,
              fontSize: '13px',
              fontWeight: 700,
              textDecoration: 'none',
              backgroundColor: oledTheme.colors.primary,
              color: oledTheme.colors.primaryInk,
              border: `1px solid ${oledTheme.colors.primary}`,
              borderRadius: oledTheme.radius.sm,
              letterSpacing: '0.05em',
            }}
          >
            <ExternalLinkIcon size={15} color="currentColor" aria-hidden="true" />
            APRI APPLICAZIONE
          </a>

          <div
            style={{
              textAlign: 'left',
              padding: '10px 12px',
              backgroundColor: oledTheme.colors.surfaceSubtle,
              border: `1px solid ${oledTheme.colors.border}`,
              borderRadius: oledTheme.radius.sm,
              display: 'flex',
              flexDirection: 'column',
              gap: '8px',
            }}
          >
            <span
              style={{
                fontFamily: FONT_MONO,
                fontSize: '10px',
                fontWeight: 700,
                color: oledTheme.colors.textMuted,
                letterSpacing: '0.05em',
              }}
            >
              URL DI CALLBACK (MONOUSO)
            </span>
            <code
              className="raw-token"
              data-testid="connect-callback-url"
              style={{
                fontFamily: FONT_MONO,
                fontSize: '11px',
                color: oledTheme.colors.text,
                wordBreak: 'break-all',
                lineHeight: 1.4,
              }}
            >
              {callbackUrl}
            </code>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => handleCopyUrl(callbackUrl)}
              icon={
                copyState === 'copied' ? (
                  <CheckIcon size={14} color={oledTheme.colors.success} aria-hidden="true" />
                ) : (
                  <CopyIcon size={14} color={oledTheme.colors.info} aria-hidden="true" />
                )
              }
            >
              {copyState === 'copied'
                ? 'URL COPIATO!'
                : copyState === 'error'
                ? 'COPIA FALLITA'
                : 'COPIA URL'}
            </Button>
          </div>
        </div>
      );
    }

    if (cancelledUrl) {
      return (
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            gap: '14px',
            textAlign: 'center',
          }}
        >
          <h2
            style={{
              fontFamily: FONT_MONO,
              fontSize: '15px',
              fontWeight: 700,
              color: oledTheme.colors.text,
              margin: 0,
            }}
          >
            AUTORIZZAZIONE ANNULLATA
          </h2>
          <p
            style={{
              fontFamily: FONT_MONO,
              fontSize: '12px',
              color: oledTheme.colors.textSecondary,
              lineHeight: 1.5,
              margin: 0,
            }}
          >
            IL RITORNO ALL&apos;APPLICAZIONE CON ERROR=ACCESS_DENIED È IN CORSO. SE NON SI APRE AUTOMATICAMENTE, CLICCA QUI SOTTO.
          </p>
          <a
            href={cancelledUrl}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '8px',
              padding: '10px 16px',
              fontFamily: FONT_MONO,
              fontSize: '13px',
              fontWeight: 700,
              textDecoration: 'none',
              backgroundColor: oledTheme.colors.surface,
              color: oledTheme.colors.text,
              border: `1px solid ${oledTheme.colors.borderStrong}`,
              borderRadius: oledTheme.radius.sm,
              letterSpacing: '0.05em',
            }}
          >
            <ExternalLinkIcon size={15} color={oledTheme.colors.info} aria-hidden="true" />
            TORNA ALL&apos;APPLICAZIONE
          </a>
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

        <div
          style={{
            display: 'flex',
            justifyContent: 'center',
          }}
        >
          <Badge variant="info" style={{ gap: '6px', padding: '4px 10px' }}>
            {renderClientIcon(deviceType, 13, oledTheme.colors.info)}
            {getClientBadgeLabel(deviceType)}
          </Badge>
        </div>

        <div
          style={{
            padding: '12px 14px',
            backgroundColor: oledTheme.colors.surfaceSubtle,
            borderRadius: oledTheme.radius.sm,
            border: `1px solid ${oledTheme.colors.border}`,
            display: 'flex',
            flexDirection: 'column',
            gap: '8px',
            fontSize: '11px',
            fontFamily: FONT_MONO,
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px' }}>
            <span style={{ color: oledTheme.colors.textMuted }}>DISPOSITIVO:</span>
            <span style={{ color: oledTheme.colors.text, fontWeight: 700, textAlign: 'right' }}>
              {deviceName.toUpperCase()}
            </span>
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px' }}>
            <span style={{ color: oledTheme.colors.textMuted }}>PIATTAFORMA:</span>
            <span style={{ color: oledTheme.colors.text, textAlign: 'right' }}>
              {platform.toUpperCase()}
            </span>
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px' }}>
            <span style={{ color: oledTheme.colors.textMuted }}>CALLBACK:</span>
            <span
              className="raw-token"
              style={{
                color: oledTheme.colors.success,
                fontWeight: 600,
                textAlign: 'right',
                wordBreak: 'break-all',
              }}
            >
              {redirectValidation.displayTarget}
            </span>
          </div>
        </div>

        <div>
          <label htmlFor="client-connect-profile-select" style={commonStyles.label}>
            ASSOCIA AL PROFILO
          </label>
          <select
            id="client-connect-profile-select"
            value={selectedProfileId}
            onChange={(e) => setSelectedProfileId(e.target.value)}
            disabled={profiles.length === 0 || authorizing}
            style={{
              ...commonStyles.input,
              padding: '8px 12px',
              fontSize: '13px',
              cursor: profiles.length === 0 ? 'not-allowed' : 'pointer',
            }}
          >
            {profiles.length === 0 ? (
              <option value="">CARICAMENTO PROFILI...</option>
            ) : (
              profiles.map((p) => (
                <option
                  key={p.id}
                  value={p.id}
                  style={{ backgroundColor: oledTheme.colors.card, color: oledTheme.colors.text }}
                >
                  {p.name.toUpperCase()}
                </option>
              ))
            )}
          </select>
        </div>

        <p
          style={{
            fontFamily: FONT_MONO,
            fontSize: '11px',
            color: oledTheme.colors.textMuted,
            lineHeight: 1.45,
            margin: 0,
          }}
        >
          AUTORIZZANDO VERRÀ GENERATO UN TOKEN MONOUSO VALIDO 5 MINUTI PER COLLEGARE QUESTO DISPOSITIVO AL PROFILO SELEZIONATO.
        </p>

        <div style={{ display: 'flex', gap: '8px', marginTop: '4px' }}>
          <Button
            type="button"
            variant="secondary"
            onClick={handleCancel}
            disabled={authorizing}
            style={{ flex: 1 }}
          >
            ANNULLA
          </Button>
          <Button
            type="button"
            variant="primary"
            onClick={handleAuthorize}
            loading={authorizing}
            disabled={!selectedProfileId || authorizing}
            style={{ flex: 2 }}
          >
            AUTORIZZA
          </Button>
        </div>
      </div>
    );
  };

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
      <div
        style={{
          display: 'flex',
          justifyContent: 'flex-end',
          width: '100%',
          maxWidth: '460px',
          margin: '0 auto 12px auto',
        }}
      >
        <ThemeToggle variant="compact" />
      </div>

      <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <div style={{ width: '100%', maxWidth: '460px' }}>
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
              {renderClientIcon(deviceType, 24, oledTheme.colors.primary)}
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
              AUTORIZZA DISPOSITIVO
            </h1>
            <p
              style={{
                fontFamily: FONT_MONO,
                fontSize: '12px',
                color: oledTheme.colors.textSecondary,
                margin: 0,
              }}
            >
              CONFERMA L&apos;ACCESSO DEL CLIENT AL TUO SERVER KUROSYNC.
            </p>
          </div>

          <Card
            style={{
              backgroundColor: oledTheme.colors.card,
              border: `1px solid ${oledTheme.colors.border}`,
              padding: '20px',
            }}
          >
            {renderContent()}
          </Card>
        </div>
      </div>
    </div>
  );
};

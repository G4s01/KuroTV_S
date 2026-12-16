import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import { oledTheme, FONT_MONO } from '../../theme';
import { Button } from '../../components/Button';
import { ConfirmModal } from '../../components/ConfirmModal';
import {
  AlertCircleIcon,
  CheckIcon,
  ExternalLinkIcon,
  MalIcon,
  RefreshIcon,
} from '../../components/Icons';
import { api, type MalAccountSummary, type ProfileRecord } from '../../api';
import {
  MAL_API_CONFIG_URL,
  MAL_MOBILE_REDIRECT_URI,
  beginMalOAuthRedirect,
  copyTextSafe,
  getSavedMalClientId,
  getWebMalRedirectUri,
  getWebOriginUrl,
  isValidMalClientId,
  normalizeMalClientId,
} from '../../malOAuth';
import { MalOAuthForm } from './mal/MalOAuthForm';
import { MalProfileList } from './mal/MalProfileList';
import { MalSyncSettingsCard } from './mal/MalSyncSettingsCard';
import type { CopyKey, MalViewStatusMessage } from './mal/malTypes';

export type { MalViewStatusMessage };

interface MalViewProps {
  profiles: ProfileRecord[];
  activeProfileId: string | null;
  preselectedProfileId?: string | null;
  onClearPreselectedProfile?: () => void;
  externalStatus?: MalViewStatusMessage | null;
  onClearExternalStatus?: () => void;
  refreshTrigger?: number;
  onAccountsUpdated?: (accounts: MalAccountSummary[]) => void;
}

export const MalView: React.FC<MalViewProps> = ({
  profiles,
  activeProfileId,
  preselectedProfileId,
  onClearPreselectedProfile,
  externalStatus,
  onClearExternalStatus,
  refreshTrigger = 0,
  onAccountsUpdated,
}) => {
  const [accounts, setAccounts] = useState<MalAccountSummary[]>([]);
  const [loading, setLoading] = useState(false);
  const [refreshingId, setRefreshingId] = useState<string | null>(null);
  const [disconnectingId, setDisconnectingId] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<MalViewStatusMessage | null>(null);

  const [targetProfileId, setTargetProfileId] = useState<string>(
    preselectedProfileId || activeProfileId || profiles[0]?.id || ''
  );
  const [clientIdInput, setClientIdInput] = useState<string>(() => getSavedMalClientId());
  const [clientIdTouched, setClientIdTouched] = useState(false);
  const [clientIdError, setClientIdError] = useState<string | null>(null);
  const [isConnecting, setIsConnecting] = useState(false);
  const [isGuideOpen, setIsGuideOpen] = useState(false);

  const [copiedKey, setCopiedKey] = useState<CopyKey | null>(null);
  const [copyAnnouncement, setCopyAnnouncement] = useState('');
  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastCopyAnnouncementRef = useRef('');

  const [brokenPictures, setBrokenPictures] = useState<Record<string, boolean>>({});
  const [confirmDisconnect, setConfirmDisconnect] = useState<{
    isOpen: boolean;
    account: MalAccountSummary | null;
  }>({ isOpen: false, account: null });

  const connectSectionRef = useRef<HTMLDivElement>(null);
  const clientIdInputRef = useRef<HTMLInputElement>(null);

  const webRedirectUri = useMemo(() => getWebMalRedirectUri(), []);
  const webOrigin = useMemo(() => getWebOriginUrl(), []);
  const bothRedirectUris = useMemo(
    () => `${webRedirectUri}\n${MAL_MOBILE_REDIRECT_URI}`,
    [webRedirectUri]
  );

  const fetchAccounts = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.listMalAccounts();
      const list = res.accounts || [];
      setAccounts(list);
      onAccountsUpdated?.(list);
    } catch (err: any) {
      setStatusMsg({
        type: 'error',
        text: err?.message
          ? String(err.message).toUpperCase()
          : 'IMPOSSIBILE CARICARE LE ASSOCIAZIONI MYANIMELIST.',
      });
    } finally {
      setLoading(false);
    }
  }, [onAccountsUpdated]);

  useEffect(() => {
    fetchAccounts();
  }, [fetchAccounts, profiles.length, refreshTrigger]);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (preselectedProfileId && profiles.some((p) => p.id === preselectedProfileId)) {
      setTargetProfileId(preselectedProfileId);
      onClearPreselectedProfile?.();
      clientIdInputRef.current?.focus();
      return;
    }

    if (targetProfileId && profiles.some((p) => p.id === targetProfileId)) {
      return;
    }

    const fallback = activeProfileId || profiles[0]?.id || '';
    if (fallback) setTargetProfileId(fallback);
  }, [profiles, activeProfileId, preselectedProfileId, targetProfileId, onClearPreselectedProfile]);

  useEffect(() => {
    if (clientIdInput.trim().length > 0) return;
    const selectedAcc = accounts.find((a) => a.profileId === targetProfileId);
    if (selectedAcc?.clientId) {
      setClientIdInput(selectedAcc.clientId);
      return;
    }
    const anyConnected = accounts.find((a) => a.connected && a.clientId);
    if (anyConnected?.clientId) {
      setClientIdInput(anyConnected.clientId);
    }
  }, [accounts, targetProfileId, clientIdInput]);

  const distinctSavedClientIds = useMemo(() => {
    const seen = new Set<string>();
    const items: Array<{ clientId: string; label: string }> = [];
    for (const acc of accounts) {
      if (acc.connected && acc.clientId && !seen.has(acc.clientId)) {
        seen.add(acc.clientId);
        items.push({ clientId: acc.clientId, label: acc.profileName });
      }
    }
    return items;
  }, [accounts]);

  const selectedAccount = useMemo(
    () => accounts.find((a) => a.profileId === targetProfileId) || null,
    [accounts, targetProfileId]
  );

  const handleCopy = async (key: CopyKey, value: string, description: string) => {
    const ok = await copyTextSafe(value);
    if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    setCopiedKey(ok ? key : null);

    let announcement = ok ? `${description.toUpperCase()} COPIATO` : 'COPIA NON RIUSCITA';
    if (announcement === lastCopyAnnouncementRef.current) {
      announcement += '\u00A0';
    }
    lastCopyAnnouncementRef.current = announcement;
    setCopyAnnouncement(announcement);

    copyTimerRef.current = setTimeout(() => {
      setCopiedKey(null);
      setCopyAnnouncement('');
    }, 2200);
  };

  const validateClientIdValue = (raw: string): string | null => {
    const clean = normalizeMalClientId(raw);
    if (!clean) {
      return 'INSERISCI IL CLIENT ID DELLA TUA APP MYANIMELIST.';
    }
    if (!isValidMalClientId(clean)) {
      return 'FORMATO NON VALIDO: SERVONO 16-128 CARATTERI ALFANUMERICI (SOLO LETTERE E CIFRE).';
    }
    return null;
  };

  const handleClientIdChange = (val: string) => {
    setClientIdInput(val);
    if (clientIdError) {
      const nextErr = validateClientIdValue(val);
      if (!nextErr) setClientIdError(null);
    }
  };

  const handleClientIdBlur = () => {
    if (!clientIdTouched && clientIdInput.trim().length === 0) return;
    setClientIdTouched(true);
    setClientIdError(validateClientIdValue(clientIdInput));
  };

  const handleConnectSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (isConnecting) return;

    setClientIdTouched(true);
    const validationErr = validateClientIdValue(clientIdInput);
    if (validationErr) {
      setClientIdError(validationErr);
      clientIdInputRef.current?.focus();
      return;
    }

    if (!targetProfileId) {
      setStatusMsg({ type: 'error', text: 'SELEZIONA UN PROFILO KUROSYNC VALIDO.' });
      return;
    }

    onClearExternalStatus?.();
    setStatusMsg(null);
    setIsConnecting(true);

    const authorizeUrl = beginMalOAuthRedirect({
      profileId: targetProfileId,
      clientId: clientIdInput,
    });
    window.location.assign(authorizeUrl);
  };

  const handleFocusConnectForProfile = (acc: MalAccountSummary) => {
    setTargetProfileId(acc.profileId);
    if (acc.clientId) {
      setClientIdInput(acc.clientId);
      setClientIdError(null);
    }
    connectSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    setTimeout(() => clientIdInputRef.current?.focus(), 60);
  };

  const handleRefreshAccount = async (acc: MalAccountSummary) => {
    setRefreshingId(acc.profileId);
    onClearExternalStatus?.();
    setStatusMsg(null);
    try {
      const res = await api.refreshMalAccount(acc.profileId);
      setStatusMsg({
        type: 'success',
        text: `TOKEN MAL AGGIORNATO PER ${acc.profileName.toUpperCase()}${
          res.account?.username ? ` (@${res.account.username.toUpperCase()})` : ''
        }.`,
      });
      await fetchAccounts();
    } catch (err: any) {
      setStatusMsg({
        type: 'error',
        text: err?.message
          ? String(err.message).toUpperCase()
          : `IMPOSSIBILE AGGIORNARE IL TOKEN MAL PER ${acc.profileName.toUpperCase()}.`,
      });
    } finally {
      setRefreshingId(null);
    }
  };

  const handleConfirmDisconnect = async () => {
    const acc = confirmDisconnect.account;
    if (!acc) return;

    setDisconnectingId(acc.profileId);
    onClearExternalStatus?.();
    setStatusMsg(null);
    try {
      await api.disconnectMalAccount(acc.profileId);
      setStatusMsg({
        type: 'success',
        text: `ACCOUNT MAL SCOLLEGATO DAL PROFILO ${acc.profileName.toUpperCase()}. I DISPOSITIVI SINCRONIZZATI RICEVERANNO LA DISCONNESSIONE.`,
      });
      setConfirmDisconnect({ isOpen: false, account: null });
      await fetchAccounts();
    } catch (err: any) {
      setStatusMsg({
        type: 'error',
        text: err?.message
          ? String(err.message).toUpperCase()
          : `IMPOSSIBILE SCOLLEGARE MAL DA ${acc.profileName.toUpperCase()}.`,
      });
    } finally {
      setDisconnectingId(null);
    }
  };

  const activeBanner = externalStatus || statusMsg;
  const connectedCount = accounts.filter((a) => a.connected).length;

  return (
    <div className="kuro-mal-view" style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
      <style>{`
        .kuro-mal-guide-grid {
          display: grid;
          grid-template-columns: minmax(150px, 210px) 1fr;
          gap: 10px 14px;
          align-items: start;
        }
        @media (max-width: 640px) {
          .kuro-mal-guide-grid {
            grid-template-columns: 1fr;
            gap: 4px 0;
          }
        }
      `}</style>

      <span
        role="status"
        aria-live="polite"
        style={{
          position: 'absolute',
          width: '1px',
          height: '1px',
          overflow: 'hidden',
          clipPath: 'inset(50%)',
          whiteSpace: 'nowrap',
        }}
      >
        {copyAnnouncement}
      </span>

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
            <MalIcon size={24} aria-hidden="true" />
            <span>ACCESSI MYANIMELIST ({connectedCount}/{accounts.length || profiles.length})</span>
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
            ASSOCIAZIONI OAUTH E PREFERENZE SYNC PER PROFILO • COMPATIBILE KUROTV_M
          </p>
        </div>

        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', alignItems: 'center' }}>
          <a
            href={MAL_API_CONFIG_URL}
            target="_blank"
            rel="noopener noreferrer"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              padding: '6px 12px',
              fontFamily: FONT_MONO,
              fontSize: '11px',
              fontWeight: 700,
              textTransform: 'uppercase',
              letterSpacing: '0.05em',
              color: oledTheme.colors.text,
              backgroundColor: oledTheme.colors.surface,
              border: `1px solid ${oledTheme.colors.borderStrong}`,
              borderRadius: oledTheme.radius.sm,
              textDecoration: 'none',
              minHeight: '30px',
            }}
          >
            <ExternalLinkIcon size={13} color={oledTheme.colors.info} aria-hidden="true" />
            APRI APICONFIG MAL
          </a>

          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={fetchAccounts}
            loading={loading}
            icon={<RefreshIcon size={14} color={oledTheme.colors.success} aria-hidden="true" />}
            aria-label="AGGIORNA ASSOCIAZIONI MYANIMELIST"
          />
        </div>
      </div>

      {activeBanner && (
        <div
          role={activeBanner.type === 'error' ? 'alert' : 'status'}
          aria-live={activeBanner.type === 'error' ? 'assertive' : 'polite'}
          style={{
            padding: '12px 14px',
            backgroundColor:
              activeBanner.type === 'success'
                ? oledTheme.colors.successSoft
                : activeBanner.type === 'error'
                ? oledTheme.colors.errorSoft
                : oledTheme.colors.infoSoft,
            border: `1px solid ${
              activeBanner.type === 'success'
                ? oledTheme.colors.success
                : activeBanner.type === 'error'
                ? oledTheme.colors.error
                : oledTheme.colors.info
            }`,
            borderRadius: oledTheme.radius.sm,
            color:
              activeBanner.type === 'success'
                ? oledTheme.colors.success
                : activeBanner.type === 'error'
                ? oledTheme.colors.error
                : oledTheme.colors.info,
            fontFamily: FONT_MONO,
            fontSize: '12px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '10px',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: 0 }}>
            {activeBanner.type === 'success' ? (
              <CheckIcon size={16} color={oledTheme.colors.success} aria-hidden="true" />
            ) : activeBanner.type === 'error' ? (
              <AlertCircleIcon size={16} color={oledTheme.colors.error} aria-hidden="true" />
            ) : (
              <RefreshIcon size={16} color={oledTheme.colors.info} aria-hidden="true" />
            )}
            <span>{activeBanner.text}</span>
          </div>
          {activeBanner.type !== 'loading' && (
            <button
              type="button"
              onClick={() => {
                setStatusMsg(null);
                onClearExternalStatus?.();
              }}
              aria-label="CHIUDI AVVISO"
              style={{
                background: 'transparent',
                border: 'none',
                color: 'inherit',
                fontSize: '16px',
                cursor: 'pointer',
                padding: '2px 6px',
                minWidth: '28px',
                minHeight: '28px',
              }}
            >
              &times;
            </button>
          )}
        </div>
      )}

      <div ref={connectSectionRef}>
        <MalOAuthForm
          profiles={profiles}
          accounts={accounts}
          targetProfileId={targetProfileId}
          onChangeTargetProfileId={setTargetProfileId}
          clientIdInput={clientIdInput}
          onClientIdChange={handleClientIdChange}
          onClientIdBlur={handleClientIdBlur}
          clientIdError={clientIdError}
          distinctSavedClientIds={distinctSavedClientIds}
          onSelectSavedClientId={(cid) => {
            setClientIdInput(cid);
            setClientIdError(null);
          }}
          selectedAccount={selectedAccount}
          isConnecting={isConnecting}
          onSubmit={handleConnectSubmit}
          isGuideOpen={isGuideOpen}
          onToggleGuide={() => setIsGuideOpen((v) => !v)}
          webRedirectUri={webRedirectUri}
          webOrigin={webOrigin}
          bothRedirectUris={bothRedirectUris}
          copiedKey={copiedKey}
          onCopy={handleCopy}
          clientIdInputRef={clientIdInputRef}
        />
      </div>

      {targetProfileId && (
        <MalSyncSettingsCard
          profiles={profiles}
          targetProfileId={targetProfileId}
          onChangeTargetProfileId={setTargetProfileId}
        />
      )}

      <MalProfileList
        accounts={accounts}
        activeProfileId={activeProfileId}
        targetProfileId={targetProfileId}
        brokenPictures={brokenPictures}
        onImageError={(pid) => setBrokenPictures((prev) => ({ ...prev, [pid]: true }))}
        copiedKey={copiedKey}
        onCopy={handleCopy}
        refreshingId={refreshingId}
        disconnectingId={disconnectingId}
        onRefreshAccount={handleRefreshAccount}
        onFocusConnect={handleFocusConnectForProfile}
        onRequestDisconnect={(acc) => setConfirmDisconnect({ isOpen: true, account: acc })}
      />

      <ConfirmModal
        isOpen={confirmDisconnect.isOpen}
        onClose={() => setConfirmDisconnect({ isOpen: false, account: null })}
        onConfirm={handleConfirmDisconnect}
        title="DISCONNETTI MYANIMELIST"
        message={`VUOI SCOLLEGARE L'ACCOUNT MAL${
          confirmDisconnect.account?.username
            ? ` (@${confirmDisconnect.account.username.toUpperCase()})`
            : ''
        } DAL PROFILO "${(confirmDisconnect.account?.profileName || '').toUpperCase()}"?`}
        submessage="I TOKEN VERRANNO RIMOSSI E VERRÀ REGISTRATO UN TOMBSTONE DI DISCONNESSIONE VERSO KUROTV MOBILE. CRONOLOGIA E PREFERITI RESTANO INTATTI."
        confirmLabel="DISCONNETTI MAL"
        variant="danger"
        loading={!!disconnectingId}
      />
    </div>
  );
};

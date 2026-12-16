import React from 'react';
import { oledTheme, FONT_MONO, commonStyles } from '../../../theme';
import { Card } from '../../../components/Card';
import { Button } from '../../../components/Button';
import {
  AlertCircleIcon,
  ChevronDownIcon,
  ExternalLinkIcon,
  HelpCircleIcon,
  KeyIcon,
  LinkIcon,
} from '../../../components/Icons';
import { isValidMalClientId, normalizeMalClientId } from '../../../malOAuth';
import type { MalAccountSummary, ProfileRecord } from '../../../api';
import { MalSetupGuide } from './MalSetupGuide';
import { formatClientIdPreview, type CopyKey } from './malTypes';

interface MalOAuthFormProps {
  profiles: ProfileRecord[];
  accounts: MalAccountSummary[];
  targetProfileId: string;
  onChangeTargetProfileId: (profileId: string) => void;
  clientIdInput: string;
  onClientIdChange: (value: string) => void;
  onClientIdBlur: () => void;
  clientIdError: string | null;
  distinctSavedClientIds: Array<{ clientId: string; label: string }>;
  onSelectSavedClientId: (clientId: string) => void;
  selectedAccount: MalAccountSummary | null;
  isConnecting: boolean;
  onSubmit: (e: React.FormEvent) => void;
  isGuideOpen: boolean;
  onToggleGuide: () => void;
  webRedirectUri: string;
  webOrigin: string;
  bothRedirectUris: string;
  copiedKey: CopyKey | null;
  onCopy: (key: CopyKey, value: string, description: string) => void;
  clientIdInputRef: React.RefObject<HTMLInputElement | null>;
}

export const MalOAuthForm: React.FC<MalOAuthFormProps> = ({
  profiles,
  accounts,
  targetProfileId,
  onChangeTargetProfileId,
  clientIdInput,
  onClientIdChange,
  onClientIdBlur,
  clientIdError,
  distinctSavedClientIds,
  onSelectSavedClientId,
  selectedAccount,
  isConnecting,
  onSubmit,
  isGuideOpen,
  onToggleGuide,
  webRedirectUri,
  webOrigin,
  bothRedirectUris,
  copiedKey,
  onCopy,
  clientIdInputRef,
}) => {
  return (
    <Card
      style={{
        border: `1px solid ${oledTheme.colors.border}`,
        display: 'flex',
        flexDirection: 'column',
        gap: '16px',
      }}
    >
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'flex-start',
          flexWrap: 'wrap',
          gap: '12px',
        }}
      >
        <div>
          <h3
            id="mal-connect-heading"
            style={{
              fontFamily: FONT_MONO,
              fontSize: '15px',
              fontWeight: 700,
              color: oledTheme.colors.text,
              margin: '0 0 4px 0',
              textTransform: 'uppercase',
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
            }}
          >
            <LinkIcon size={16} color={oledTheme.colors.primary} aria-hidden="true" />
            ASSOCIA PROFILO TRAMITE CLIENT ID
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
            AUTENTICAZIONE OAUTH 2.0 PKCE DIRETTA DAL PANNELLO WEB
          </p>
        </div>

        <button
          type="button"
          onClick={onToggleGuide}
          aria-expanded={isGuideOpen}
          aria-controls="mal-clientid-guide"
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '8px',
            padding: '7px 12px',
            backgroundColor: oledTheme.colors.surface,
            border: `1px solid ${
              isGuideOpen ? oledTheme.colors.primary : oledTheme.colors.borderStrong
            }`,
            borderRadius: oledTheme.radius.sm,
            color: oledTheme.colors.text,
            fontFamily: FONT_MONO,
            fontSize: '11px',
            fontWeight: 700,
            textTransform: 'uppercase',
            cursor: 'pointer',
            minHeight: '32px',
          }}
        >
          <HelpCircleIcon size={14} color={oledTheme.colors.warning} aria-hidden="true" />
          <span>{isGuideOpen ? 'NASCONDI GUIDA FORM MAL' : 'GUIDA COMPILAZIONE CLIENT ID'}</span>
          <span
            aria-hidden="true"
            style={{
              display: 'inline-flex',
              transform: isGuideOpen ? 'rotate(180deg)' : 'rotate(0deg)',
              transition: 'transform 0.15s ease',
            }}
          >
            <ChevronDownIcon size={14} color={oledTheme.colors.textSecondary} aria-hidden="true" />
          </span>
        </button>
      </div>

      {isGuideOpen && (
        <MalSetupGuide
          webRedirectUri={webRedirectUri}
          webOrigin={webOrigin}
          bothRedirectUris={bothRedirectUris}
          copiedKey={copiedKey}
          onCopy={onCopy}
        />
      )}

      <form
        onSubmit={onSubmit}
        aria-labelledby="mal-connect-heading"
        noValidate
        style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}
      >
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))',
            gap: '14px',
          }}
        >
          <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
            <label htmlFor="mal-profile-select" style={{ ...commonStyles.label, marginBottom: 0 }}>
              PROFILO DESTINAZIONE *
            </label>
            <span
              id="mal-profile-hint"
              style={{
                fontFamily: FONT_MONO,
                fontSize: '10px',
                color: oledTheme.colors.textMuted,
              }}
            >
              OGNI PROFILO MANTIENE UN ACCESSO E TOKEN MAL INDIPENDENTE.
            </span>
            <select
              id="mal-profile-select"
              name="profileId"
              required
              aria-describedby="mal-profile-hint"
              value={targetProfileId}
              onChange={(e) => onChangeTargetProfileId(e.target.value)}
              style={{
                ...commonStyles.input,
                fontSize: '13px',
                cursor: 'pointer',
                minHeight: '42px',
              }}
            >
              {profiles.map((p) => {
                const acc = accounts.find((a) => a.profileId === p.id);
                const malLabel = acc?.connected
                  ? acc.username
                    ? ` (@${acc.username.toUpperCase()})`
                    : ' (CONNESSO)'
                  : ' (NON ASSOCIATO)';
                return (
                  <option
                    key={p.id}
                    value={p.id}
                    style={{ backgroundColor: oledTheme.colors.card, color: oledTheme.colors.text }}
                  >
                    {p.name.toUpperCase()}
                    {malLabel}
                  </option>
                );
              })}
            </select>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
            <label htmlFor="mal-client-id" style={{ ...commonStyles.label, marginBottom: 0 }}>
              CLIENT ID MYANIMELIST *
            </label>
            <span
              id="mal-client-id-hint"
              style={{
                fontFamily: FONT_MONO,
                fontSize: '10px',
                color: oledTheme.colors.textMuted,
              }}
            >
              16–128 CARATTERI ALFANUMERICI DA APICONFIG. NON SERVE ALCUN CLIENT SECRET.
            </span>
            <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
              <input
                ref={clientIdInputRef}
                id="mal-client-id"
                name="clientId"
                type="text"
                required
                minLength={16}
                maxLength={128}
                pattern="[A-Za-z0-9]{16,128}"
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
                autoComplete="off"
                enterKeyHint="done"
                className="raw-token"
                value={clientIdInput}
                onChange={(e) => onClientIdChange(e.target.value)}
                onBlur={onClientIdBlur}
                aria-invalid={clientIdError ? 'true' : 'false'}
                aria-describedby={
                  clientIdError
                    ? 'mal-client-id-hint mal-client-id-error'
                    : 'mal-client-id-hint'
                }
                placeholder="INCOLLA IL CLIENT ID MAL..."
                style={{
                  ...commonStyles.input,
                  border: `1px solid ${
                    clientIdError
                      ? oledTheme.colors.error
                      : isValidMalClientId(clientIdInput)
                      ? oledTheme.colors.success
                      : oledTheme.colors.borderStrong
                  }`,
                  fontSize: '13px',
                  minHeight: '42px',
                }}
              />
            </div>
            {clientIdError && (
              <div
                id="mal-client-id-error"
                role="alert"
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px',
                  fontFamily: FONT_MONO,
                  fontSize: '11px',
                  color: oledTheme.colors.error,
                }}
              >
                <AlertCircleIcon size={13} color={oledTheme.colors.error} aria-hidden="true" />
                <span>{clientIdError}</span>
              </div>
            )}
          </div>
        </div>

        {distinctSavedClientIds.length > 0 && (
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              flexWrap: 'wrap',
              fontFamily: FONT_MONO,
              fontSize: '11px',
            }}
          >
            <span style={{ color: oledTheme.colors.textMuted }}>CLIENT ID IN USO:</span>
            {distinctSavedClientIds.map((entry) => {
              const isMatched = normalizeMalClientId(clientIdInput) === entry.clientId;
              return (
                <button
                  key={entry.clientId}
                  type="button"
                  onClick={() => onSelectSavedClientId(entry.clientId)}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '6px',
                    padding: '4px 9px',
                    backgroundColor: oledTheme.colors.surface,
                    border: `1px solid ${
                      isMatched ? oledTheme.colors.success : oledTheme.colors.borderStrong
                    }`,
                    borderRadius: oledTheme.radius.xs,
                    color: oledTheme.colors.text,
                    fontFamily: FONT_MONO,
                    fontSize: '11px',
                    cursor: 'pointer',
                  }}
                >
                  <KeyIcon
                    size={11}
                    color={isMatched ? oledTheme.colors.success : oledTheme.colors.warning}
                    aria-hidden="true"
                  />
                  <span>
                    {entry.label}:{' '}
                    <span className="raw-token">{formatClientIdPreview(entry.clientId)}</span>
                  </span>
                </button>
              );
            })}
          </div>
        )}

        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: '12px',
            borderTop: `1px solid ${oledTheme.colors.border}`,
            paddingTop: '12px',
          }}
        >
          <span
            style={{
              fontFamily: FONT_MONO,
              fontSize: '11px',
              color: selectedAccount?.connected ? oledTheme.colors.warning : oledTheme.colors.textMuted,
            }}
          >
            {selectedAccount?.connected
              ? `IL PROFILO È GIÀ COLLEGATO${
                  selectedAccount.username ? ` A @${selectedAccount.username.toUpperCase()}` : ''
                }: PROCEDENDO VERRÀ SOSTITUITO L'ACCESSO CORRENTE.`
              : 'VERRAI REINDIRIZZATO SU MYANIMELIST PER AUTORIZZARE IL PROFILO E TORNERAI QUI AUTOMATICAMENTE.'}
          </span>

          <Button
            type="submit"
            variant="primary"
            loading={isConnecting}
            icon={<ExternalLinkIcon size={14} color="currentColor" aria-hidden="true" />}
          >
            {selectedAccount?.connected ? 'RICOLLEGA ACCOUNT MAL' : 'CONNETTI CON MYANIMELIST'}
          </Button>
        </div>
      </form>
    </Card>
  );
};

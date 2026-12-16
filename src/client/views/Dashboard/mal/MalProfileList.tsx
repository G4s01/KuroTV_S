import React from 'react';
import { oledTheme, FONT_MONO, getContrastTextColor } from '../../../theme';
import { Card } from '../../../components/Card';
import { Button } from '../../../components/Button';
import { Badge } from '../../../components/Badge';
import {
  CheckIcon,
  CopyIcon,
  ExternalLinkIcon,
  LinkIcon,
  MalIcon,
  RefreshIcon,
  TrashIcon,
} from '../../../components/Icons';
import type { MalAccountSummary } from '../../../api';
import { formatClientIdPreview, formatMalDateTime, type CopyKey } from './malTypes';

interface MalProfileListProps {
  accounts: MalAccountSummary[];
  activeProfileId: string | null;
  targetProfileId: string;
  brokenPictures: Record<string, boolean>;
  onImageError: (profileId: string) => void;
  copiedKey: CopyKey | null;
  onCopy: (key: CopyKey, value: string, description: string) => void;
  refreshingId: string | null;
  disconnectingId: string | null;
  onRefreshAccount: (acc: MalAccountSummary) => void;
  onFocusConnect: (acc: MalAccountSummary) => void;
  onRequestDisconnect: (acc: MalAccountSummary) => void;
}

export const MalProfileList: React.FC<MalProfileListProps> = ({
  accounts,
  activeProfileId,
  targetProfileId,
  brokenPictures,
  onImageError,
  copiedKey,
  onCopy,
  refreshingId,
  disconnectingId,
  onRefreshAccount,
  onFocusConnect,
  onRequestDisconnect,
}) => {
  return (
    <div
      style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))',
        gap: '16px',
      }}
    >
      {accounts.map((acc) => {
        const isActiveProfile = acc.profileId === activeProfileId;
        const isSelectedTarget = acc.profileId === targetProfileId;
        const clientCopyKey: CopyKey = `client-${acc.profileId}`;
        const canShowPicture = Boolean(acc.picture && !brokenPictures[acc.profileId]);
        const avatarInk = getContrastTextColor(acc.avatarColor);

        return (
          <Card
            key={acc.profileId}
            style={{
              border: `1px solid ${
                isSelectedTarget ? oledTheme.colors.primary : oledTheme.colors.border
              }`,
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
              gap: '14px',
            }}
          >
            {/* Profile Header */}
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '10px',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0 }}>
                <div
                  aria-hidden="true"
                  style={{
                    width: '32px',
                    height: '32px',
                    borderRadius: '50%',
                    backgroundColor: acc.avatarColor,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    color: avatarInk,
                    fontFamily: FONT_MONO,
                    fontWeight: 700,
                    fontSize: '14px',
                    flexShrink: 0,
                  }}
                >
                  {acc.profileName.charAt(0).toUpperCase()}
                </div>

                <div style={{ minWidth: 0 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                    <span
                      style={{
                        fontFamily: FONT_MONO,
                        fontSize: '14px',
                        fontWeight: 700,
                        color: oledTheme.colors.text,
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        whiteSpace: 'nowrap',
                      }}
                    >
                      {acc.profileName}
                    </span>
                    {isActiveProfile && <Badge variant="info">ATTIVO</Badge>}
                  </div>
                </div>
              </div>

              <Badge variant={acc.connected ? (acc.isExpired ? 'warning' : 'success') : 'default'}>
                {acc.connected ? (acc.isExpired ? 'TOKEN SCADUTO' : 'CONNESSO') : 'NON ASSOCIATO'}
              </Badge>
            </div>

            {acc.connected ? (
              <div
                style={{
                  backgroundColor: oledTheme.colors.surfaceSubtle,
                  border: `1px solid ${oledTheme.colors.border}`,
                  borderRadius: oledTheme.radius.sm,
                  padding: '12px',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '10px',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                  {canShowPicture ? (
                    <img
                      src={acc.picture!}
                      alt={`AVATAR MYANIMELIST DI ${(acc.username || acc.profileName).toUpperCase()}`}
                      onError={() => onImageError(acc.profileId)}
                      style={{
                        width: '36px',
                        height: '36px',
                        borderRadius: '6px',
                        objectFit: 'cover',
                        border: `1px solid ${oledTheme.colors.border}`,
                        flexShrink: 0,
                      }}
                    />
                  ) : (
                    <div
                      style={{
                        width: '36px',
                        height: '36px',
                        borderRadius: '6px',
                        backgroundColor: oledTheme.colors.surface,
                        border: `1px solid ${oledTheme.colors.border}`,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        flexShrink: 0,
                      }}
                    >
                      <MalIcon size={22} aria-hidden="true" />
                    </div>
                  )}

                  <div style={{ minWidth: 0, flex: 1 }}>
                    {acc.username ? (
                      <a
                        href={`https://myanimelist.net/profile/${encodeURIComponent(acc.username)}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        style={{
                          color: oledTheme.colors.text,
                          fontFamily: FONT_MONO,
                          fontSize: '13px',
                          fontWeight: 700,
                          textDecoration: 'none',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '5px',
                        }}
                      >
                        <span>@{acc.username.toUpperCase()}</span>
                        <ExternalLinkIcon size={12} color={oledTheme.colors.info} aria-hidden="true" />
                      </a>
                    ) : (
                      <span
                        style={{
                          color: oledTheme.colors.text,
                          fontFamily: FONT_MONO,
                          fontSize: '13px',
                          fontWeight: 700,
                        }}
                      >
                        UTENTE MYANIMELIST
                      </span>
                    )}
                    {acc.userId ? (
                      <div
                        style={{
                          fontFamily: FONT_MONO,
                          fontSize: '10px',
                          color: oledTheme.colors.textMuted,
                          marginTop: '2px',
                        }}
                      >
                        MAL ID #{acc.userId}
                      </div>
                    ) : null}
                  </div>
                </div>

                <div
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '5px',
                    borderTop: `1px solid ${oledTheme.colors.border}`,
                    paddingTop: '8px',
                    fontFamily: FONT_MONO,
                    fontSize: '11px',
                  }}
                >
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      gap: '8px',
                    }}
                  >
                    <span style={{ color: oledTheme.colors.textMuted }}>CLIENT ID:</span>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                      <code className="raw-token" style={{ color: oledTheme.colors.text }}>
                        {acc.clientId ? formatClientIdPreview(acc.clientId) : 'N/D'}
                      </code>
                      {acc.clientId && (
                        <button
                          type="button"
                          onClick={() =>
                            onCopy(
                              clientCopyKey,
                              acc.clientId!,
                              `CLIENT ID PROFILO ${acc.profileName.toUpperCase()}`
                            )
                          }
                          aria-label={`COPIA CLIENT ID DI ${acc.profileName.toUpperCase()}`}
                          style={{
                            background: 'transparent',
                            border: `1px solid ${oledTheme.colors.borderStrong}`,
                            borderRadius: oledTheme.radius.xs,
                            color:
                              copiedKey === clientCopyKey
                                ? oledTheme.colors.success
                                : oledTheme.colors.textSecondary,
                            cursor: 'pointer',
                            display: 'inline-flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            minWidth: '24px',
                            minHeight: '24px',
                            padding: '2px',
                          }}
                        >
                          {copiedKey === clientCopyKey ? (
                            <CheckIcon size={12} color={oledTheme.colors.success} aria-hidden="true" />
                          ) : (
                            <CopyIcon size={12} color={oledTheme.colors.info} aria-hidden="true" />
                          )}
                        </button>
                      )}
                    </div>
                  </div>

                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: '8px' }}>
                    <span style={{ color: oledTheme.colors.textMuted }}>SCADENZA:</span>
                    <span
                      style={{
                        color: acc.isExpired ? oledTheme.colors.warning : oledTheme.colors.text,
                      }}
                    >
                      {formatMalDateTime(acc.expiresAt)}
                    </span>
                  </div>

                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: '8px' }}>
                    <span style={{ color: oledTheme.colors.textMuted }}>AGGIORNATO:</span>
                    <span style={{ color: oledTheme.colors.textSecondary }}>
                      {formatMalDateTime(acc.updatedAt)}
                    </span>
                  </div>
                </div>
              </div>
            ) : (
              <div
                style={{
                  backgroundColor: oledTheme.colors.surfaceSubtle,
                  border: `1px dashed ${oledTheme.colors.border}`,
                  borderRadius: oledTheme.radius.sm,
                  padding: '14px',
                  fontFamily: FONT_MONO,
                  fontSize: '11px',
                  color: oledTheme.colors.textMuted,
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '6px',
                }}
              >
                <span>NESSUN ACCOUNT MYANIMELIST ASSOCIATO A QUESTO PROFILO.</span>
                {acc.revokedAt ? (
                  <span style={{ fontSize: '10px', color: oledTheme.colors.warning }}>
                    SCOLLEGATO IL {formatMalDateTime(acc.revokedAt)} (TOMBSTONE ATTIVO PER I DEVICE).
                  </span>
                ) : null}
              </div>
            )}

            <div
              style={{
                display: 'flex',
                justifyContent: 'flex-end',
                alignItems: 'center',
                gap: '8px',
                flexWrap: 'wrap',
                borderTop: `1px solid ${oledTheme.colors.border}`,
                paddingTop: '10px',
              }}
            >
              {acc.connected ? (
                <>
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    loading={refreshingId === acc.profileId}
                    onClick={() => onRefreshAccount(acc)}
                    icon={<RefreshIcon size={12} color={oledTheme.colors.success} aria-hidden="true" />}
                    aria-label={`AGGIORNA TOKEN MAL (${acc.profileName.toUpperCase()})`}
                  >
                    AGGIORNA
                  </Button>
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    onClick={() => onFocusConnect(acc)}
                    icon={<LinkIcon size={12} color={oledTheme.colors.info} aria-hidden="true" />}
                    aria-label={`RICOLLEGA MAL (${acc.profileName.toUpperCase()})`}
                  >
                    RICOLLEGA
                  </Button>
                  <Button
                    type="button"
                    variant="danger"
                    size="sm"
                    loading={disconnectingId === acc.profileId}
                    onClick={() => onRequestDisconnect(acc)}
                    icon={<TrashIcon size={12} color="currentColor" aria-hidden="true" />}
                    aria-label={`DISCONNETTI MAL (${acc.profileName.toUpperCase()})`}
                  >
                    DISCONNETTI
                  </Button>
                </>
              ) : (
                <Button
                  type="button"
                  variant="primary"
                  size="sm"
                  onClick={() => onFocusConnect(acc)}
                  icon={<LinkIcon size={12} color="currentColor" aria-hidden="true" />}
                  aria-label={`ASSOCIA MAL (${acc.profileName.toUpperCase()})`}
                >
                  ASSOCIA MAL
                </Button>
              )}
            </div>
          </Card>
        );
      })}
    </div>
  );
};

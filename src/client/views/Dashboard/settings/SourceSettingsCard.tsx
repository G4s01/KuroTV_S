import React, { useState, useEffect } from 'react';
import { oledTheme, FONT_MONO, commonStyles } from '../../../theme';
import { Card } from '../../../components/Card';
import { Button } from '../../../components/Button';
import { Badge } from '../../../components/Badge';
import { LinkIcon, CheckIcon, RefreshIcon } from '../../../components/Icons';
import {
  buildSourceTldPatch,
  DEFAULT_SOURCE_TLD,
  SOURCE_TLD_CHIPS,
  validateAndNormalizeCustomDomain,
  type ProfileSyncSettings,
} from './settingsTypes';

interface SourceSettingsCardProps {
  settings: ProfileSyncSettings;
  saving: boolean;
  onSave: (patch: Partial<ProfileSyncSettings>) => Promise<void>;
}

export const SourceSettingsCard: React.FC<SourceSettingsCardProps> = ({
  settings,
  saving,
  onSave,
}) => {
  const [tld, setTld] = useState(settings.tld);
  const [customDomain, setCustomDomain] = useState(settings.customDomain);
  const [error, setError] = useState<string | null>(null);
  const [savedNotice, setSavedNotice] = useState(false);

  useEffect(() => {
    setTld(settings.tld);
    setCustomDomain(settings.customDomain);
    setError(null);
  }, [settings]);

  const effectiveUrl = customDomain.trim()
    ? customDomain.trim()
    : `https://www.animeworld.${tld || DEFAULT_SOURCE_TLD}`;

  const isDirty =
    tld !== settings.tld || customDomain.trim() !== (settings.customDomain || '').trim();

  const handleSelectChip = (chip: string) => {
    setError(null);
    const patch = buildSourceTldPatch(chip);
    setTld(patch.tld);
    setCustomDomain(patch.customDomain);
  };

  const handleResetDefault = () => {
    handleSelectChip(DEFAULT_SOURCE_TLD);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSavedNotice(false);

    if (customDomain.trim()) {
      const check = validateAndNormalizeCustomDomain(customDomain);
      if (!check.ok) {
        setError(check.error);
        return;
      }
      await onSave({
        customDomain: check.customDomain,
        tld: check.tld || tld,
      });
    } else {
      await onSave(buildSourceTldPatch(tld));
    }
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 2500);
  };

  return (
    <Card style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <LinkIcon size={16} color={oledTheme.colors.info} aria-hidden="true" />
          <h3 style={{ margin: 0, fontFamily: FONT_MONO, fontSize: '14px', fontWeight: 800, color: oledTheme.colors.text }}>
            SORGENTE ANIMEWORLD
          </h3>
        </div>
        <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
          {isDirty && <Badge variant="warning">MODIFICATO</Badge>}
          {savedNotice && <Badge variant="success">SALVATO</Badge>}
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

      <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
        <div>
          <span style={commonStyles.label}>ESTENSIONE DOMINIO RAPIDA (TLD)</span>
          <div role="group" aria-label="ESTENSIONE DOMINIO ANIMEWORLD" style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
            {SOURCE_TLD_CHIPS.map((chip) => {
              const active = !customDomain.trim() && tld === chip;
              return (
                <button
                  key={chip}
                  type="button"
                  aria-pressed={active}
                  onClick={() => handleSelectChip(chip)}
                  style={{
                    padding: '7px 14px',
                    borderRadius: oledTheme.radius.sm,
                    border: `1px solid ${active ? oledTheme.colors.primary : oledTheme.colors.borderStrong}`,
                    backgroundColor: active ? oledTheme.colors.primarySoft : oledTheme.colors.surface,
                    color: active ? oledTheme.colors.text : oledTheme.colors.textSecondary,
                    fontFamily: FONT_MONO,
                    fontSize: '12px',
                    fontWeight: 700,
                    cursor: 'pointer',
                  }}
                >
                  .{chip.toUpperCase()}
                </button>
              );
            })}
          </div>
          <p style={{ margin: '6px 0 0 0', fontFamily: FONT_MONO, fontSize: '10px', color: oledTheme.colors.textMuted }}>
            SELEZIONARE UN TLD STANDARD DISATTIVA L&apos;EVENTUALE DOMINIO PERSONALIZZATO.
          </p>
        </div>

        <div>
          <label htmlFor="settings-custom-domain" style={commonStyles.label}>
            DOMINIO PERSONALIZZATO / MIRROR (OPZIONALE)
          </label>
          <input
            id="settings-custom-domain"
            type="url"
            className="raw-token"
            value={customDomain}
            onChange={(e) => setCustomDomain(e.target.value)}
            placeholder="https://www.animeworld.so"
            style={commonStyles.input}
          />
        </div>

        <div
          style={{
            padding: '10px 12px',
            backgroundColor: oledTheme.colors.surfaceSubtle,
            border: `1px solid ${oledTheme.colors.border}`,
            borderRadius: oledTheme.radius.sm,
            fontFamily: FONT_MONO,
            fontSize: '11px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: '8px',
          }}
        >
          <span style={{ color: oledTheme.colors.textMuted }}>ENDPOINT EFFETTIVO:</span>
          <code className="raw-token" style={{ color: oledTheme.colors.info, fontWeight: 700 }}>
            {effectiveUrl}
          </code>
        </div>

        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: '10px',
            borderTop: `1px solid ${oledTheme.colors.border}`,
            paddingTop: '14px',
          }}
        >
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={handleResetDefault}
            icon={<RefreshIcon size={13} color={oledTheme.colors.warning} aria-hidden="true" />}
          >
            RIPRISTINA .SO DEFAULT
          </Button>

          <Button
            type="submit"
            variant="primary"
            size="sm"
            loading={saving}
            icon={<CheckIcon size={14} aria-hidden="true" />}
          >
            SALVA SORGENTE
          </Button>
        </div>
      </form>
    </Card>
  );
};

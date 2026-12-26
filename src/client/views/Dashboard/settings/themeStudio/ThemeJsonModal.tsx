import React, { useEffect, useRef, useState } from 'react';
import {
  parseThemePaletteJson,
  serializeThemePaletteJson,
  type AppThemeMode,
  type ThemeColors,
} from '@kurosync/sync-client';
import { FONT_MONO, oledTheme } from '../../../../theme';
import { Modal } from '../../../../components/Modal';
import { Button } from '../../../../components/Button';
import {
  AlertCircleIcon,
  CheckIcon,
  CopyIcon,
  DownloadIcon,
  UploadIcon,
} from '../../../../components/Icons';

export interface ThemeJsonModalProps {
  isOpen: boolean;
  onClose: () => void;
  studioMode: AppThemeMode;
  activeColors: ThemeColors;
  customPalettes: {
    dark: Partial<ThemeColors>;
    light: Partial<ThemeColors>;
  };
  onImportSingle: (colors: Partial<ThemeColors>, targetMode: AppThemeMode) => void;
  onImportDual: (palettes: {
    dark: Partial<ThemeColors>;
    light: Partial<ThemeColors>;
  }) => void;
}

type ExportScope = 'single' | 'dual';

export const ThemeJsonModal: React.FC<ThemeJsonModalProps> = ({
  isOpen,
  onClose,
  studioMode,
  activeColors,
  customPalettes,
  onImportSingle,
  onImportDual,
}) => {
  const [scope, setScope] = useState<ExportScope>('single');
  const [jsonText, setJsonText] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const buildPayload = (targetScope: ExportScope): string =>
    targetScope === 'dual'
      ? serializeThemePaletteJson({ kind: 'dual', customPalettes })
      : serializeThemePaletteJson({ kind: 'single', mode: studioMode, colors: activeColors });

  useEffect(() => {
    if (isOpen) {
      setScope('single');
      setJsonText(buildPayload('single'));
      setError(null);
      setNotice(null);
      setCopied(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, studioMode]);

  const handleScopeChange = (nextScope: ExportScope) => {
    setScope(nextScope);
    setJsonText(buildPayload(nextScope));
    setError(null);
    setNotice(null);
  };

  const handleCopy = async () => {
    setError(null);
    try {
      await navigator.clipboard.writeText(jsonText);
      setCopied(true);
      setNotice('PALETTE JSON COPIATA NEGLI APPUNTI.');
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setNotice('COPIA AUTOMATICA NON DISPONIBILE. USA CTRL+C SUL CAMPO JSON.');
    }
  };

  const handlePaste = async () => {
    setError(null);
    setNotice(null);
    try {
      const clip = await navigator.clipboard.readText();
      if (!clip || !clip.trim()) {
        setError('GLI APPUNTI SONO VUOTI.');
        return;
      }
      setJsonText(clip.trim());
      setNotice('TESTO INCOLLATO. PREMI APPLICA JSON PER IMPORTARE.');
    } catch {
      setError('IMPOSSIBILE LEGGERE GLI APPUNTI DEL BROWSER.');
    }
  };

  const handleDownloadFile = () => {
    const filename =
      scope === 'dual'
        ? 'kurotv-custom-palettes-dual.json'
        : `kurotv-theme-${studioMode}.json`;
    const blob = new Blob([jsonText || buildPayload(scope)], {
      type: 'application/json;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    setNotice(`FILE ${filename.toUpperCase()} SCARICATO.`);
  };

  const handleUploadFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const content = typeof reader.result === 'string' ? reader.result : '';
      setJsonText(content);
      setError(null);
      setNotice(`FILE ${file.name.toUpperCase()} CARICATO. PREMI APPLICA JSON.`);
    };
    reader.onerror = () => {
      setError('IMPOSSIBILE LEGGERE IL FILE JSON SELEZIONATO.');
    };
    reader.readAsText(file);
  };

  const handleApply = () => {
    setError(null);
    setNotice(null);
    const parsed = parseThemePaletteJson(jsonText, studioMode);
    if (!parsed.ok) {
      setError(parsed.error);
      return;
    }

    if (parsed.kind === 'dual') {
      onImportDual(parsed.customPalettes);
      setNotice(
        `IMPORTATI ${parsed.tokenCount} TOKEN (${parsed.darkCount} DARK, ${parsed.lightCount} LIGHT).`
      );
      return;
    }

    onImportSingle(parsed.colors, parsed.mode);
    setNotice(
      `IMPORTATI ${parsed.tokenCount} COLORI IN CUSTOM ${parsed.mode.toUpperCase()}.`
    );
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="IMPORTA / ESPORTA JSON PALETTE"
      maxWidth="620px"
    >
      <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: '8px',
          }}
        >
          <span
            style={{
              fontFamily: FONT_MONO,
              fontSize: '11px',
              color: oledTheme.colors.textMuted,
            }}
          >
            COMPATIBILE CON KUROTV MOBILE &amp; DESKTOP
          </span>

          <div
            role="group"
            aria-label="FORMATO ESPORTAZIONE JSON"
            style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}
          >
            <button
              type="button"
              aria-pressed={scope === 'single'}
              onClick={() => handleScopeChange('single')}
              style={{
                padding: '5px 10px',
                borderRadius: oledTheme.radius.sm,
                border: `1px solid ${
                  scope === 'single' ? oledTheme.colors.primary : oledTheme.colors.borderStrong
                }`,
                backgroundColor:
                  scope === 'single' ? oledTheme.colors.primarySoft : oledTheme.colors.surface,
                color:
                  scope === 'single' ? oledTheme.colors.text : oledTheme.colors.textSecondary,
                fontFamily: FONT_MONO,
                fontSize: '11px',
                fontWeight: 700,
                cursor: 'pointer',
              }}
            >
              MODALITÀ {studioMode.toUpperCase()}
            </button>
            <button
              type="button"
              aria-pressed={scope === 'dual'}
              onClick={() => handleScopeChange('dual')}
              style={{
                padding: '5px 10px',
                borderRadius: oledTheme.radius.sm,
                border: `1px solid ${
                  scope === 'dual' ? oledTheme.colors.primary : oledTheme.colors.borderStrong
                }`,
                backgroundColor:
                  scope === 'dual' ? oledTheme.colors.primarySoft : oledTheme.colors.surface,
                color:
                  scope === 'dual' ? oledTheme.colors.text : oledTheme.colors.textSecondary,
                fontFamily: FONT_MONO,
                fontSize: '11px',
                fontWeight: 700,
                cursor: 'pointer',
              }}
            >
              DUAL-MODE (DARK + LIGHT)
            </button>
          </div>
        </div>

        <div>
          <label
            htmlFor="theme-json-textarea"
            style={{
              display: 'block',
              fontFamily: FONT_MONO,
              fontSize: '11px',
              fontWeight: 700,
              color: oledTheme.colors.textSecondary,
              marginBottom: '6px',
            }}
          >
            PALETTE JSON (SUPPORTA{' '}
            <span className="raw-token">{`{ version, mode, colors }`}</span>, MAPPA PIATTA O{' '}
            <span className="raw-token">{`{ customPalettes }`}</span>)
          </label>
          <textarea
            id="theme-json-textarea"
            className="raw-token"
            value={jsonText}
            onChange={(e) => setJsonText(e.target.value)}
            spellCheck={false}
            autoCapitalize="off"
            autoCorrect="off"
            rows={13}
            aria-label="JSON PALETTE TEMA PERSONALIZZATO"
            style={{
              width: '100%',
              backgroundColor: oledTheme.colors.inputBg,
              color: oledTheme.colors.text,
              border: `1px solid ${
                error ? oledTheme.colors.error : oledTheme.colors.borderStrong
              }`,
              borderRadius: oledTheme.radius.sm,
              padding: '12px',
              fontFamily: FONT_MONO,
              fontSize: '12px',
              lineHeight: 1.45,
              resize: 'vertical',
            }}
          />
        </div>

        {error && (
          <div
            role="alert"
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              padding: '10px 12px',
              backgroundColor: oledTheme.colors.errorSoft,
              border: `1px solid ${oledTheme.colors.error}`,
              borderRadius: oledTheme.radius.sm,
              color: oledTheme.colors.error,
              fontFamily: FONT_MONO,
              fontSize: '11px',
            }}
          >
            <AlertCircleIcon size={15} aria-hidden="true" />
            <span>{error}</span>
          </div>
        )}

        {notice && (
          <div
            role="status"
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              padding: '10px 12px',
              backgroundColor: oledTheme.colors.successSoft,
              border: `1px solid ${oledTheme.colors.success}`,
              borderRadius: oledTheme.radius.sm,
              color: oledTheme.colors.success,
              fontFamily: FONT_MONO,
              fontSize: '11px',
            }}
          >
            <CheckIcon size={15} aria-hidden="true" />
            <span>{notice}</span>
          </div>
        )}

        <input
          ref={fileInputRef}
          type="file"
          accept=".json,application/json"
          onChange={handleUploadFile}
          style={{ display: 'none' }}
          aria-hidden="true"
          tabIndex={-1}
        />

        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={handleCopy}
            icon={
              copied ? (
                <CheckIcon size={13} color={oledTheme.colors.success} aria-hidden="true" />
              ) : (
                <CopyIcon size={13} color={oledTheme.colors.info} aria-hidden="true" />
              )
            }
          >
            {copied ? 'COPIATO' : 'COPIA'}
          </Button>
          <Button type="button" variant="secondary" size="sm" onClick={handlePaste}>
            INCOLLA
          </Button>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={handleDownloadFile}
            icon={<DownloadIcon size={13} color={oledTheme.colors.success} aria-hidden="true" />}
          >
            SCARICA .JSON
          </Button>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={() => fileInputRef.current?.click()}
            icon={<UploadIcon size={13} color={oledTheme.colors.warning} aria-hidden="true" />}
          >
            CARICA FILE .JSON
          </Button>
        </div>

        <div
          style={{
            display: 'flex',
            justifyContent: 'flex-end',
            gap: '8px',
            borderTop: `1px solid ${oledTheme.colors.border}`,
            paddingTop: '12px',
          }}
        >
          <Button type="button" variant="secondary" size="sm" onClick={onClose}>
            CHIUDI
          </Button>
          <Button
            type="button"
            variant="primary"
            size="sm"
            onClick={handleApply}
            icon={<CheckIcon size={13} aria-hidden="true" />}
          >
            APPLICA JSON
          </Button>
        </div>
      </div>
    </Modal>
  );
};

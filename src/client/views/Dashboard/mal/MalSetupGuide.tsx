import React from 'react';
import { oledTheme, FONT_MONO } from '../../../theme';
import { Button } from '../../../components/Button';
import { CheckIcon, CopyIcon, ExternalLinkIcon, MalIcon } from '../../../components/Icons';
import {
  MAL_API_CONFIG_CREATE_URL,
  MAL_API_CONFIG_URL,
  MAL_MOBILE_REDIRECT_URI,
  MAL_SAMPLE_DESCRIPTION,
} from '../../../malOAuth';
import type { CopyKey } from './malTypes';

interface MalSetupGuideProps {
  webRedirectUri: string;
  webOrigin: string;
  bothRedirectUris: string;
  copiedKey: CopyKey | null;
  onCopy: (key: CopyKey, value: string, description: string) => void;
}

export const MalSetupGuide: React.FC<MalSetupGuideProps> = ({
  webRedirectUri,
  webOrigin,
  bothRedirectUris,
  copiedKey,
  onCopy,
}) => {
  const codeBoxStyle: React.CSSProperties = {
    backgroundColor: oledTheme.colors.inputBg,
    border: `1px solid ${oledTheme.colors.border}`,
    borderRadius: oledTheme.radius.xs,
    padding: '5px 8px',
    color: oledTheme.colors.text,
    fontSize: '11px',
  };

  return (
    <div
      id="mal-clientid-guide"
      style={{
        backgroundColor: oledTheme.colors.surfaceSubtle,
        border: `1px solid ${oledTheme.colors.border}`,
        borderLeft: `3px solid ${oledTheme.colors.mal}`,
        borderRadius: oledTheme.radius.sm,
        padding: '16px',
        display: 'flex',
        flexDirection: 'column',
        gap: '14px',
      }}
    >
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '10px',
          borderBottom: `1px solid ${oledTheme.colors.border}`,
          paddingBottom: '12px',
        }}
      >
        <span
          style={{
            fontFamily: FONT_MONO,
            fontSize: '12px',
            fontWeight: 700,
            color: oledTheme.colors.text,
            textTransform: 'uppercase',
            display: 'inline-flex',
            alignItems: 'center',
            gap: '8px',
          }}
        >
          <MalIcon size={16} aria-hidden="true" />
          <span>COME COMPILARE MYANIMELIST.NET/APICONFIG/CREATE</span>
        </span>

        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
          <a
            href={MAL_API_CONFIG_CREATE_URL}
            target="_blank"
            rel="noopener noreferrer"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              padding: '6px 11px',
              backgroundColor: oledTheme.colors.primary,
              border: `1px solid ${oledTheme.colors.primary}`,
              borderRadius: oledTheme.radius.sm,
              color: '#FFFFFF',
              fontFamily: FONT_MONO,
              fontSize: '11px',
              fontWeight: 700,
              textTransform: 'uppercase',
              textDecoration: 'none',
            }}
          >
            <ExternalLinkIcon size={12} color="currentColor" aria-hidden="true" />
            APRI CREA APP MAL
          </a>

          <a
            href={MAL_API_CONFIG_URL}
            target="_blank"
            rel="noopener noreferrer"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              padding: '6px 11px',
              backgroundColor: oledTheme.colors.surface,
              border: `1px solid ${oledTheme.colors.borderStrong}`,
              borderRadius: oledTheme.radius.sm,
              color: oledTheme.colors.text,
              fontFamily: FONT_MONO,
              fontSize: '11px',
              fontWeight: 700,
              textTransform: 'uppercase',
              textDecoration: 'none',
            }}
          >
            <ExternalLinkIcon size={12} color={oledTheme.colors.info} aria-hidden="true" />
            LE TUE APP
          </a>
        </div>
      </div>

      <div className="kuro-mal-guide-grid" style={{ fontFamily: FONT_MONO, fontSize: '12px' }}>
        <span style={{ color: oledTheme.colors.textSecondary, fontWeight: 700 }}>
          APP NAME *
        </span>
        <span style={{ color: oledTheme.colors.text }}>
          ES. <code>KUROTV SYNC</code> (NOME LIBERO)
        </span>

        <span style={{ color: oledTheme.colors.textSecondary, fontWeight: 700 }}>
          APP TYPE *
        </span>
        <span style={{ color: oledTheme.colors.text }}>
          SELEZIONA{' '}
          <strong style={{ color: oledTheme.colors.success }}>ANDROID</strong> OPPURE{' '}
          <strong style={{ color: oledTheme.colors.success }}>OTHER</strong>{' '}
          <span style={{ color: oledTheme.colors.warning }}>
            (NON &quot;WEB&quot;, ALTRIMENTI MAL GENERA UN CLIENT SECRET INCOMPATIBILE CON
            L&apos;APP MOBILE KUROTV_M)
          </span>
        </span>

        <span style={{ color: oledTheme.colors.textSecondary, fontWeight: 700 }}>
          APP DESCRIPTION *
        </span>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
          <span style={{ color: oledTheme.colors.textSecondary }}>
            50–500 CARATTERI, SENZA SIMBOLI O CARATTERI SPECIALI. ESEMPIO PRONTO (69 CAR.):
          </span>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
            <code className="raw-token" style={codeBoxStyle}>
              {MAL_SAMPLE_DESCRIPTION}
            </code>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() =>
                onCopy('description', MAL_SAMPLE_DESCRIPTION, 'APP DESCRIPTION')
              }
              aria-label={
                copiedKey === 'description'
                  ? 'COPIATO APP DESCRIPTION'
                  : 'COPIA APP DESCRIPTION'
              }
              icon={
                copiedKey === 'description' ? (
                  <CheckIcon size={12} color={oledTheme.colors.success} aria-hidden="true" />
                ) : (
                  <CopyIcon size={12} color={oledTheme.colors.info} aria-hidden="true" />
                )
              }
            >
              {copiedKey === 'description' ? 'COPIATO' : 'COPIA'}
            </Button>
          </div>
        </div>

        <span style={{ color: oledTheme.colors.primary, fontWeight: 700 }}>
          APP REDIRECT URL *
        </span>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
          <span style={{ color: oledTheme.colors.textSecondary }}>
            INSERISCI ENTRAMBE LE URL SU RIGHE SEPARATE (&quot;SEPARATE MULTIPLE URLS WITH
            LINE BREAKS&quot;) PER USARE LO STESSO CLIENT ID SU WEB PANEL E MOBILE:
          </span>

          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
            <code
              className="raw-token"
              style={{
                ...codeBoxStyle,
                border: `1px solid ${oledTheme.colors.primary}`,
              }}
            >
              {webRedirectUri}
            </code>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() =>
                onCopy('web-redirect', webRedirectUri, 'REDIRECT URL WEB PANEL')
              }
              icon={
                copiedKey === 'web-redirect' ? (
                  <CheckIcon size={12} color={oledTheme.colors.success} aria-hidden="true" />
                ) : (
                  <CopyIcon size={12} color={oledTheme.colors.info} aria-hidden="true" />
                )
              }
            >
              {copiedKey === 'web-redirect' ? 'COPIATO' : 'COPIA WEB'}
            </Button>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
            <code className="raw-token" style={codeBoxStyle}>
              {MAL_MOBILE_REDIRECT_URI}
            </code>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() =>
                onCopy(
                  'mobile-redirect',
                  MAL_MOBILE_REDIRECT_URI,
                  'REDIRECT URL KUROTV MOBILE'
                )
              }
              icon={
                copiedKey === 'mobile-redirect' ? (
                  <CheckIcon size={12} color={oledTheme.colors.success} aria-hidden="true" />
                ) : (
                  <CopyIcon size={12} color={oledTheme.colors.info} aria-hidden="true" />
                )
              }
            >
              {copiedKey === 'mobile-redirect' ? 'COPIATO' : 'COPIA MOBILE'}
            </Button>
          </div>

          <div>
            <Button
              type="button"
              variant="primary"
              size="sm"
              onClick={() =>
                onCopy(
                  'both-redirects',
                  bothRedirectUris,
                  'ENTRAMBE LE REDIRECT URL'
                )
              }
              icon={
                copiedKey === 'both-redirects' ? (
                  <CheckIcon size={12} color="currentColor" aria-hidden="true" />
                ) : (
                  <CopyIcon size={12} color="currentColor" aria-hidden="true" />
                )
              }
            >
              {copiedKey === 'both-redirects'
                ? 'ENTRAMBE COPIATE!'
                : 'COPIA ENTRAMBE LE URL (SU 2 RIGHE)'}
            </Button>
          </div>
        </div>

        <span style={{ color: oledTheme.colors.textSecondary, fontWeight: 700 }}>
          HOMEPAGE URL *
        </span>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
          <code className="raw-token" style={codeBoxStyle}>
            {webOrigin}
          </code>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={() => onCopy('homepage', webOrigin, 'HOMEPAGE URL')}
            aria-label={
              copiedKey === 'homepage' ? 'COPIATO HOMEPAGE URL' : 'COPIA HOMEPAGE URL'
            }
            icon={
              copiedKey === 'homepage' ? (
                <CheckIcon size={12} color={oledTheme.colors.success} aria-hidden="true" />
              ) : (
                <CopyIcon size={12} color={oledTheme.colors.info} aria-hidden="true" />
              )
            }
          >
            {copiedKey === 'homepage' ? 'COPIATO' : 'COPIA'}
          </Button>
        </div>

        <span style={{ color: oledTheme.colors.textSecondary, fontWeight: 700 }}>
          LOGO / PRIVACY / TERMS
        </span>
        <span style={{ color: oledTheme.colors.textMuted }}>
          FACOLTATIVI (PUOI LASCIARLI VUOTI)
        </span>

        <span style={{ color: oledTheme.colors.textSecondary, fontWeight: 700 }}>
          COMMERCIAL *
        </span>
        <span style={{ color: oledTheme.colors.text }}>
          <strong style={{ color: oledTheme.colors.success }}>NON-COMMERCIAL</strong>
        </span>

        <span style={{ color: oledTheme.colors.textSecondary, fontWeight: 700 }}>
          NAME / COMPANY *
        </span>
        <span style={{ color: oledTheme.colors.text }}>
          IL TUO NOME O NICKNAME
        </span>

        <span style={{ color: oledTheme.colors.textSecondary, fontWeight: 700 }}>
          PURPOSE OF USE *
        </span>
        <span style={{ color: oledTheme.colors.text }}>
          <strong style={{ color: oledTheme.colors.success }}>HOBBYIST</strong> (OPPURE PERSONAL)
        </span>
      </div>
    </div>
  );
};

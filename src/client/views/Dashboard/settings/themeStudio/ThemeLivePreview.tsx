import React from 'react';
import {
  getContrastBadge,
  getContrastRatio,
  getContrastTextColor,
  type ContrastLevel,
  type ThemeColors,
} from '@kurotv/common/themes';
import { FONT_MONO, oledTheme } from '../../../../theme';
import { Card } from '../../../../components/Card';
import {
  AlertCircleIcon,
  AlertTriangleIcon,
  CheckIcon,
  ClockIcon,
  FilmIcon,
  HeartIcon,
  SearchIcon,
  SlidersIcon,
  UserIcon,
} from '../../../../components/Icons';

export interface ThemeLivePreviewProps {
  colors: ThemeColors;
  activeLabel: string;
}

function getLevelColor(level: ContrastLevel, colors: ThemeColors): string {
  if (level === 'AAA' || level === 'AA') return colors.success;
  if (level === 'AA*') return colors.warning;
  return colors.error;
}

function getLevelIcon(level: ContrastLevel, color: string): React.ReactNode {
  if (level === 'AAA' || level === 'AA') {
    return <CheckIcon size={12} color={color} aria-hidden="true" />;
  }
  if (level === 'AA*') {
    return <AlertTriangleIcon size={12} color={color} aria-hidden="true" />;
  }
  return <AlertCircleIcon size={12} color={color} aria-hidden="true" />;
}

export const ThemeLivePreview: React.FC<ThemeLivePreviewProps> = ({
  colors,
  activeLabel,
}) => {
  const primaryContrast = getContrastTextColor(colors.primary);
  const textBgBadge = getContrastBadge(getContrastRatio(colors.text, colors.background));
  const textCardBadge = getContrastBadge(getContrastRatio(colors.text, colors.card));
  const ctaBadge = getContrastBadge(getContrastRatio(primaryContrast, colors.primary));

  const contrastItems = [
    { label: 'TESTO / SFONDO', badge: textBgBadge },
    { label: 'TESTO / CARD', badge: textCardBadge },
    { label: 'TESTO / CTA', badge: ctaBadge },
  ];

  return (
    <Card
      style={{ display: 'flex', flexDirection: 'column', gap: '12px', padding: '16px' }}
      aria-label="ANTEPRIMA LIVE E CONTRASTO WCAG"
    >
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '6px',
        }}
      >
        <span
          style={{
            fontFamily: FONT_MONO,
            fontSize: '11px',
            fontWeight: 800,
            color: oledTheme.colors.text,
            letterSpacing: '0.05em',
          }}
        >
          ANTEPRIMA LIVE (FISSA)
        </span>
        <span
          style={{
            fontFamily: FONT_MONO,
            fontSize: '10px',
            fontWeight: 700,
            padding: '2px 7px',
            borderRadius: '4px',
            border: `1px solid ${colors.borderActive}`,
            backgroundColor: colors.focusCard,
            color: colors.text,
          }}
        >
          {activeLabel}
        </span>
      </div>

      {/* Realistic mini Kuro UI preview strictly painted with previewed ThemeColors */}
      <div
        style={{
          borderRadius: '10px',
          border: `1px solid ${colors.border}`,
          backgroundColor: colors.background,
          overflow: 'hidden',
          display: 'flex',
          flexDirection: 'column',
          boxShadow:
            colors.focusGlow && colors.focusGlow !== 'transparent'
              ? `0 0 16px ${colors.focusGlow}`
              : undefined,
        }}
      >
        <div
          style={{
            padding: '12px',
            display: 'flex',
            flexDirection: 'column',
            gap: '10px',
            backgroundColor: colors.background,
          }}
        >
          {/* Mini Search Bar */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              padding: '6px 10px',
              borderRadius: '6px',
              backgroundColor: colors.card,
              border: `1px solid ${colors.border}`,
            }}
          >
            <span
              style={{
                fontFamily: FONT_MONO,
                fontSize: '10px',
                color: colors.textMuted,
              }}
            >
              CERCA ANIME...
            </span>
            <SearchIcon size={12} color={colors.textMuted} aria-hidden="true" />
          </div>

          {/* Mini Content Row */}
          <div
            style={{
              display: 'flex',
              gap: '10px',
              alignItems: 'stretch',
            }}
          >
            {/* Poster */}
            <div
              style={{
                width: '74px',
                minHeight: '94px',
                borderRadius: '6px',
                border: `1px solid ${colors.borderActive}`,
                background: `linear-gradient(135deg, ${colors.surfaceSubtle}, ${colors.card})`,
                padding: '6px',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
                flexShrink: 0,
              }}
            >
              <span
                style={{
                  alignSelf: 'flex-start',
                  padding: '2px 4px',
                  borderRadius: '3px',
                  backgroundColor: colors.primary,
                  color: primaryContrast,
                  fontFamily: FONT_MONO,
                  fontSize: '8px',
                  fontWeight: 800,
                }}
              >
                SUB
              </span>
              <span
                style={{
                  fontFamily: FONT_MONO,
                  fontSize: '11px',
                  fontWeight: 800,
                  color: colors.text,
                }}
              >
                EP 12
              </span>
            </div>

            {/* Details */}
            <div
              style={{
                flex: 1,
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
                gap: '8px',
                minWidth: 0,
              }}
            >
              <div>
                <div
                  style={{
                    fontFamily: FONT_MONO,
                    fontSize: '12px',
                    fontWeight: 800,
                    color: colors.text,
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    whiteSpace: 'nowrap',
                  }}
                >
                  SCHEDA ANIME
                </div>
                <div
                  style={{
                    fontFamily: FONT_MONO,
                    fontSize: '10px',
                    color: colors.textSecondary,
                    marginTop: '1px',
                  }}
                >
                  24 EP · 1080P
                </div>
              </div>

              <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                <span
                  style={{
                    padding: '4px 9px',
                    borderRadius: '5px',
                    backgroundColor: colors.primary,
                    color: primaryContrast,
                    fontFamily: FONT_MONO,
                    fontSize: '10px',
                    fontWeight: 800,
                  }}
                >
                  RIPRODUCI
                </span>
                <span
                  style={{
                    padding: '4px 9px',
                    borderRadius: '5px',
                    backgroundColor: colors.surface,
                    border: `1px solid ${colors.border}`,
                    color: colors.text,
                    fontFamily: FONT_MONO,
                    fontSize: '10px',
                    fontWeight: 700,
                  }}
                >
                  LISTA
                </span>
              </div>

              <div style={{ display: 'flex', gap: '4px', flexWrap: 'wrap' }}>
                <span
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '3px',
                    padding: '2px 5px',
                    borderRadius: '3px',
                    border: `1px solid ${colors.success}`,
                    backgroundColor: colors.card,
                    color: colors.success,
                    fontFamily: FONT_MONO,
                    fontSize: '9px',
                    fontWeight: 700,
                  }}
                >
                  <CheckIcon size={9} color={colors.success} aria-hidden="true" />
                  OK
                </span>
                <span
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '3px',
                    padding: '2px 5px',
                    borderRadius: '3px',
                    border: `1px solid ${colors.warning}`,
                    backgroundColor: colors.card,
                    color: colors.warning,
                    fontFamily: FONT_MONO,
                    fontSize: '9px',
                    fontWeight: 700,
                  }}
                >
                  <AlertTriangleIcon size={9} color={colors.warning} aria-hidden="true" />
                  WAIT
                </span>
                <span
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '3px',
                    padding: '2px 5px',
                    borderRadius: '3px',
                    border: `1px solid ${colors.error}`,
                    backgroundColor: colors.card,
                    color: colors.error,
                    fontFamily: FONT_MONO,
                    fontSize: '9px',
                    fontWeight: 700,
                  }}
                >
                  <AlertCircleIcon size={9} color={colors.error} aria-hidden="true" />
                  ERR
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Mini Bottom Nav Bar */}
        <div
          aria-hidden="true"
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-around',
            padding: '7px 10px',
            borderTop: `1px solid ${colors.border}`,
            backgroundColor: colors.background,
          }}
        >
          <span
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              padding: '3px 10px',
              borderRadius: '999px',
              backgroundColor: colors.focusCard,
              border: `1px solid ${colors.borderActive}`,
            }}
          >
            <FilmIcon size={12} color={colors.primary} aria-hidden="true" />
          </span>
          <HeartIcon size={12} color={colors.textMuted} aria-hidden="true" />
          <ClockIcon size={12} color={colors.textMuted} aria-hidden="true" />
          <UserIcon size={12} color={colors.textMuted} aria-hidden="true" />
          <SlidersIcon size={12} color={colors.textMuted} aria-hidden="true" />
        </div>
      </div>

      {/* WCAG Contrast Strip */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
        {contrastItems.map((item) => {
          const levelColor = getLevelColor(item.badge.level, colors);
          return (
            <div
              key={item.label}
              style={{
                padding: '6px 9px',
                borderRadius: '6px',
                backgroundColor: colors.card,
                border: `1px solid ${colors.border}`,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '8px',
              }}
            >
              <span
                style={{
                  fontFamily: FONT_MONO,
                  fontSize: '10px',
                  fontWeight: 700,
                  color: colors.textMuted,
                }}
              >
                {item.label}
              </span>
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '4px',
                  color: levelColor,
                  fontFamily: FONT_MONO,
                  fontSize: '11px',
                  fontWeight: 800,
                }}
              >
                {getLevelIcon(item.badge.level, levelColor)}
                <span>
                  {item.badge.ratioText} {item.badge.level}
                </span>
              </div>
            </div>
          );
        })}
      </div>
    </Card>
  );
};

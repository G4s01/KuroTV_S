import React from 'react';
import { oledTheme, FONT_MONO } from '../theme';

export type BadgeVariant =
  | 'default'
  | 'in-pari'
  | 'success'
  | 'warning'
  | 'danger'
  | 'accent'
  | 'info';

interface BadgeProps {
  children?: React.ReactNode;
  variant?: BadgeVariant;
  style?: React.CSSProperties;
}

export const Badge: React.FC<BadgeProps> = ({
  children,
  variant = 'default',
  style,
}) => {
  let background: string = oledTheme.colors.badgeNeutralBg;
  let color: string = oledTheme.colors.textSecondary;
  let borderColor: string = oledTheme.colors.border;

  switch (variant) {
    case 'in-pari':
    case 'success':
      background = oledTheme.colors.successSoft;
      color = oledTheme.colors.success;
      borderColor = oledTheme.colors.success;
      break;
    case 'warning':
      background = oledTheme.colors.warningSoft;
      color = oledTheme.colors.warning;
      borderColor = oledTheme.colors.warning;
      break;
    case 'danger':
      background = oledTheme.colors.errorSoft;
      color = oledTheme.colors.error;
      borderColor = oledTheme.colors.error;
      break;
    case 'accent':
      background = oledTheme.colors.primarySoft;
      color = oledTheme.colors.primary;
      borderColor = oledTheme.colors.primary;
      break;
    case 'info':
      background = oledTheme.colors.infoSoft;
      color = oledTheme.colors.info;
      borderColor = oledTheme.colors.info;
      break;
    default:
      background = oledTheme.colors.badgeNeutralBg;
      color = oledTheme.colors.textSecondary;
      borderColor = oledTheme.colors.border;
  }

  const defaultContent = variant === 'in-pari' && !children ? 'IN PARI' : children;

  return (
    <span
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '2px 8px',
        borderRadius: oledTheme.radius.xs,
        backgroundColor: background,
        color,
        border: `1px solid ${borderColor}`,
        fontFamily: FONT_MONO,
        fontSize: '11px',
        fontWeight: 700,
        textTransform: 'uppercase',
        letterSpacing: '0.05em',
        lineHeight: 1.2,
        whiteSpace: 'nowrap',
        ...style,
      }}
    >
      {defaultContent}
    </span>
  );
};

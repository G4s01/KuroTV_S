import React, { useState } from 'react';
import { oledTheme, FONT_MONO } from '../theme';

export type ButtonVariant = 'primary' | 'secondary' | 'danger' | 'ghost';
export type ButtonSize = 'sm' | 'md' | 'lg';

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  icon?: React.ReactNode;
}

export const Button: React.FC<ButtonProps> = ({
  children,
  variant = 'primary',
  size = 'md',
  loading = false,
  icon,
  disabled,
  style,
  ...props
}) => {
  const [isHovered, setIsHovered] = useState(false);
  const [isActive, setIsActive] = useState(false);

  const isDisabled = disabled || loading;

  let bg: string = oledTheme.colors.primary;
  let textColor: string = oledTheme.colors.primaryInk;
  let borderColor: string = oledTheme.colors.primary;

  switch (variant) {
    case 'primary':
      bg = isActive
        ? oledTheme.colors.primaryActive
        : isHovered && !isDisabled
        ? oledTheme.colors.primaryHover
        : oledTheme.colors.primary;
      textColor = oledTheme.colors.primaryInk;
      borderColor = bg;
      break;
    case 'secondary':
      bg = isActive
        ? oledTheme.colors.surfaceActive
        : isHovered && !isDisabled
        ? oledTheme.colors.surfaceHover
        : oledTheme.colors.surface;
      textColor = oledTheme.colors.text;
      borderColor = oledTheme.colors.borderStrong;
      break;
    case 'danger':
      bg = isActive
        ? oledTheme.colors.dangerActive
        : isHovered && !isDisabled
        ? oledTheme.colors.dangerHover
        : oledTheme.colors.errorSoft;
      textColor = isHovered && !isDisabled ? '#FFFFFF' : oledTheme.colors.error;
      borderColor = oledTheme.colors.error;
      break;
    case 'ghost':
      bg = isHovered && !isDisabled ? oledTheme.colors.ghostHover : 'transparent';
      textColor = oledTheme.colors.textSecondary;
      borderColor = 'transparent';
      break;
  }

  let padding = '8px 16px';
  let fontSize = '13px';
  if (size === 'sm') {
    padding = '5px 10px';
    fontSize = '11px';
  } else if (size === 'lg') {
    padding = '12px 24px';
    fontSize = '15px';
  }

  return (
    <button
      disabled={isDisabled}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => {
        setIsHovered(false);
        setIsActive(false);
      }}
      onMouseDown={() => setIsActive(true)}
      onMouseUp={() => setIsActive(false)}
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        gap: '8px',
        padding,
        fontSize,
        fontFamily: FONT_MONO,
        fontWeight: 600,
        textTransform: 'uppercase',
        letterSpacing: '0.05em',
        backgroundColor: bg,
        color: textColor,
        border: `1px solid ${borderColor}`,
        borderRadius: oledTheme.radius.sm,
        cursor: isDisabled ? 'not-allowed' : 'pointer',
        opacity: isDisabled ? 0.6 : 1,
        transition: 'background-color 0.15s ease, color 0.15s ease, border-color 0.15s ease',
        ...style,
      }}
      {...props}
    >
      {loading ? (
        <span
          aria-hidden="true"
          style={{
            display: 'inline-block',
            width: '14px',
            height: '14px',
            border: '2px solid transparent',
            borderTopColor: 'currentColor',
            borderRightColor: 'currentColor',
            borderRadius: '50%',
            animation: 'kuro-spin 0.6s linear infinite',
          }}
        />
      ) : (
        icon
      )}
      {children}
    </button>
  );
};

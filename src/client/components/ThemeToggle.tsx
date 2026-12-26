import React from 'react';
import { Button } from './Button';
import { MoonIcon, SunIcon } from './Icons';
import { FONT_MONO, oledTheme, useTheme } from '../theme';

interface ThemeToggleProps {
  variant?: 'compact' | 'segmented';
  onToggle?: () => void;
  disabled?: boolean;
  titleOverride?: string;
}

export const ThemeToggle: React.FC<ThemeToggleProps> = ({
  variant = 'compact',
  onToggle,
  disabled = false,
  titleOverride,
}) => {
  const { theme, setTheme, toggleTheme } = useTheme();

  if (variant === 'segmented') {
    return (
      <div
        role="group"
        aria-label="SELEZIONE TEMA CONSOLE"
        style={{
          display: 'inline-flex',
          gap: '8px',
          flexWrap: 'wrap',
        }}
      >
        <button
          type="button"
          onClick={() => setTheme('dark')}
          aria-pressed={theme === 'dark'}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '8px',
            padding: '10px 14px',
            borderRadius: oledTheme.radius.sm,
            border: `1px solid ${theme === 'dark' ? oledTheme.colors.primary : oledTheme.colors.borderStrong}`,
            backgroundColor: theme === 'dark' ? oledTheme.colors.primarySoft : oledTheme.colors.surface,
            color: oledTheme.colors.text,
            fontFamily: FONT_MONO,
            fontSize: '12px',
            fontWeight: 700,
            cursor: 'pointer',
          }}
        >
          <MoonIcon
            size={15}
            color={theme === 'dark' ? oledTheme.colors.primary : oledTheme.colors.info}
            aria-hidden="true"
          />
          <span>SCURO</span>
        </button>

        <button
          type="button"
          onClick={() => setTheme('light')}
          aria-pressed={theme === 'light'}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '8px',
            padding: '10px 14px',
            borderRadius: oledTheme.radius.sm,
            border: `1px solid ${theme === 'light' ? oledTheme.colors.primary : oledTheme.colors.borderStrong}`,
            backgroundColor: theme === 'light' ? oledTheme.colors.primarySoft : oledTheme.colors.surface,
            color: oledTheme.colors.text,
            fontFamily: FONT_MONO,
            fontSize: '12px',
            fontWeight: 700,
            cursor: 'pointer',
          }}
        >
          <SunIcon
            size={15}
            color={theme === 'light' ? oledTheme.colors.primary : oledTheme.colors.warning}
            aria-hidden="true"
          />
          <span>CHIARO</span>
        </button>
      </div>
    );
  }

  const ariaLabel =
    titleOverride ?? (theme === 'dark' ? 'PASSA AL TEMA CHIARO' : 'PASSA AL TEMA SCURO');

  return (
    <Button
      type="button"
      variant="secondary"
      size="sm"
      disabled={disabled}
      onClick={onToggle ?? toggleTheme}
      title={ariaLabel}
      aria-label={ariaLabel}
      style={{ padding: '6px 8px' }}
      icon={
        theme === 'dark' ? (
          <SunIcon size={15} color={oledTheme.colors.warning} aria-hidden="true" />
        ) : (
          <MoonIcon size={15} color={oledTheme.colors.info} aria-hidden="true" />
        )
      }
    />
  );
};

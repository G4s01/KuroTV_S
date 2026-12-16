import React, { useEffect } from 'react';
import { oledTheme, FONT_MONO } from '../theme';

interface ModalProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
  maxWidth?: string;
}

export const Modal: React.FC<ModalProps> = ({
  isOpen,
  onClose,
  title,
  children,
  maxWidth = '480px',
}) => {
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen) {
        onClose();
      }
    };
    if (isOpen) {
      document.body.style.overflow = 'hidden';
      window.addEventListener('keydown', handleKeyDown);
    }
    return () => {
      document.body.style.overflow = '';
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={title}
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 1000,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: oledTheme.colors.overlay,
        backdropFilter: 'blur(8px)',
        padding: '16px',
        animation: 'kuro-modal-fade 0.2s ease-out',
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          onClose();
        }
      }}
    >
      <div
        style={{
          width: '100%',
          maxWidth,
          backgroundColor: oledTheme.colors.modalBg,
          border: `1px solid ${oledTheme.colors.border}`,
          borderTop: `2px solid ${oledTheme.colors.primary}`,
          borderRadius: oledTheme.radius.md,
          padding: '20px 22px',
          boxShadow: oledTheme.colors.modalShadow,
          display: 'flex',
          flexDirection: 'column',
          gap: '16px',
          maxHeight: '85vh',
          overflowY: 'auto',
          animation: 'kuro-modal-zoom 0.2s cubic-bezier(0.16, 1, 0.3, 1)',
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            borderBottom: `1px solid ${oledTheme.colors.border}`,
            paddingBottom: '12px',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <span
              aria-hidden="true"
              style={{
                display: 'inline-block',
                width: '6px',
                height: '6px',
                borderRadius: '50%',
                backgroundColor: oledTheme.colors.primary,
              }}
            />
            <h2
              style={{
                margin: 0,
                fontSize: '15px',
                fontFamily: FONT_MONO,
                fontWeight: 700,
                textTransform: 'uppercase',
                letterSpacing: '0.06em',
                color: oledTheme.colors.text,
              }}
            >
              {title}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="CHIUDI"
            style={{
              background: 'transparent',
              border: 'none',
              color: oledTheme.colors.textMuted,
              fontSize: '20px',
              lineHeight: 1,
              cursor: 'pointer',
              padding: '2px 6px',
              borderRadius: '4px',
              transition: 'background-color 0.15s ease, color 0.15s ease',
            }}
            onMouseEnter={(e) => {
              (e.currentTarget as HTMLElement).style.color = oledTheme.colors.text;
              (e.currentTarget as HTMLElement).style.backgroundColor = oledTheme.colors.surfaceHover;
            }}
            onMouseLeave={(e) => {
              (e.currentTarget as HTMLElement).style.color = oledTheme.colors.textMuted;
              (e.currentTarget as HTMLElement).style.backgroundColor = 'transparent';
            }}
          >
            &times;
          </button>
        </div>

        <div>{children}</div>
      </div>
    </div>
  );
};

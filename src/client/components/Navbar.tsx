import React, { useState, useEffect, useRef } from 'react';
import { oledTheme, FONT_MONO } from '../theme';
import { Badge } from './Badge';
import { Button } from './Button';
import { ThemeToggle } from './ThemeToggle';
import {
  TvIcon,
  MobileIcon,
  LogOutIcon,
  PlusIcon,
  CheckIcon,
  ChevronDownIcon,
} from './Icons';
import type { ProfileRecord } from '../api';
import { isPlainLeftClick } from '../router';

interface NavbarProps {
  profiles: ProfileRecord[];
  activeProfileId: string | null;
  onSelectProfile: (profileId: string) => void;
  onOpenCreateProfile?: () => void;
  onOpenMobilePair: () => void;
  onOpenTvPair: () => void;
  onLogout: () => void;
  onNavigate: (route: string) => void;
  onToggleThemeMode?: () => void;
  themeToggleDisabled?: boolean;
  themeToggleTitle?: string;
}

export const Navbar: React.FC<NavbarProps> = ({
  profiles,
  activeProfileId,
  onSelectProfile,
  onOpenCreateProfile,
  onOpenMobilePair,
  onOpenTvPair,
  onLogout,
  onNavigate,
  onToggleThemeMode,
  themeToggleDisabled,
  themeToggleTitle,
}) => {
  const [isOnline, setIsOnline] = useState(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const [isAddHover, setIsAddHover] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  useEffect(() => {
    if (!isDropdownOpen) return;

    const handlePointerDown = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setIsDropdownOpen(false);
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsDropdownOpen(false);
      }
    };

    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isDropdownOpen]);

  const activeProfile = profiles.find((p) => p.id === activeProfileId) || profiles[0];

  return (
    <header
      style={{
        position: 'sticky',
        top: 0,
        zIndex: 100,
        backgroundColor: oledTheme.colors.background,
        borderBottom: `1px solid ${oledTheme.colors.border}`,
        padding: '12px 20px',
      }}
    >
      <div
        style={{
          maxWidth: '1200px',
          margin: '0 auto',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '12px',
        }}
      >
        {/* Brand & Status */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
          <a
            href="/"
            aria-label="TORNA ALLA HOME KUROSYNC"
            onClick={(e) => {
              if (isPlainLeftClick(e)) {
                e.preventDefault();
                onNavigate('/');
              }
            }}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              cursor: 'pointer',
              userSelect: 'none',
              textDecoration: 'none',
            }}
          >
            <span
              aria-hidden="true"
              style={{
                display: 'inline-block',
                width: '12px',
                height: '12px',
                backgroundColor: oledTheme.colors.primary,
                borderRadius: '2px',
              }}
            />
            <span
              style={{
                fontFamily: FONT_MONO,
                fontWeight: 900,
                fontSize: '18px',
                letterSpacing: '0.1em',
                color: oledTheme.colors.text,
              }}
            >
              KUROSYNC
            </span>
          </a>

          <Badge variant={isOnline ? 'success' : 'danger'}>
            {isOnline ? 'ONLINE' : 'OFFLINE'}
          </Badge>
        </div>

        {/* Profile Switcher, Theme & Quick Pairing Actions */}
        <div style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
          {profiles.length > 0 && (
            <div ref={dropdownRef} style={{ position: 'relative' }}>
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  backgroundColor: oledTheme.colors.card,
                  border: `1px solid ${isDropdownOpen ? oledTheme.colors.primary : oledTheme.colors.borderStrong}`,
                  borderRadius: oledTheme.radius.sm,
                  transition: 'border-color 0.15s ease',
                }}
              >
                <button
                  type="button"
                  onClick={() => setIsDropdownOpen((prev) => !prev)}
                  aria-label="MENÙ PROFILI"
                  aria-expanded={isDropdownOpen}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '8px',
                    background: 'transparent',
                    border: 'none',
                    padding: '6px 10px',
                    cursor: 'pointer',
                    color: oledTheme.colors.text,
                    fontFamily: FONT_MONO,
                    fontSize: '12px',
                    fontWeight: 700,
                  }}
                >
                  <span
                    aria-hidden="true"
                    style={{
                      display: 'inline-block',
                      width: '10px',
                      height: '10px',
                      borderRadius: '50%',
                      backgroundColor: activeProfile?.avatarColor || activeProfile?.avatar_color || '#E50914',
                    }}
                  />
                  <span>{activeProfile?.name ? activeProfile.name.toUpperCase() : 'SELEZIONA PROFILO'}</span>
                  <span
                    aria-hidden="true"
                    style={{
                      display: 'inline-flex',
                      transform: isDropdownOpen ? 'rotate(180deg)' : 'rotate(0deg)',
                      transition: 'transform 0.15s ease',
                      color: oledTheme.colors.textMuted,
                    }}
                  >
                    <ChevronDownIcon size={14} aria-hidden="true" />
                  </span>
                </button>

                {onOpenCreateProfile && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setIsDropdownOpen(false);
                      onOpenCreateProfile();
                    }}
                    title="AGGIUNGI NUOVO PROFILO"
                    aria-label="AGGIUNGI NUOVO PROFILO"
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      width: '28px',
                      height: '26px',
                      background: 'transparent',
                      border: 'none',
                      borderLeft: `1px solid ${oledTheme.colors.border}`,
                      color: oledTheme.colors.success,
                      cursor: 'pointer',
                      padding: 0,
                      transition: 'background-color 0.15s ease',
                    }}
                    onMouseEnter={(e) => {
                      e.currentTarget.style.backgroundColor = oledTheme.colors.ghostHover;
                    }}
                    onMouseLeave={(e) => {
                      e.currentTarget.style.backgroundColor = 'transparent';
                    }}
                  >
                    <PlusIcon size={13} color={oledTheme.colors.success} aria-hidden="true" />
                  </button>
                )}
              </div>

              {isDropdownOpen && (
                <div
                  role="menu"
                  aria-label="ELENCO PROFILI"
                  style={{
                    position: 'absolute',
                    top: 'calc(100% + 6px)',
                    right: 0,
                    minWidth: '220px',
                    backgroundColor: oledTheme.colors.modalBg,
                    border: `1px solid ${oledTheme.colors.borderStrong}`,
                    borderRadius: oledTheme.radius.sm,
                    boxShadow: oledTheme.colors.modalShadow,
                    zIndex: 110,
                    overflow: 'hidden',
                    display: 'flex',
                    flexDirection: 'column',
                  }}
                >
                  <div
                    style={{
                      padding: '8px 12px',
                      borderBottom: `1px solid ${oledTheme.colors.border}`,
                      fontFamily: FONT_MONO,
                      fontSize: '10px',
                      color: oledTheme.colors.textMuted,
                      letterSpacing: '0.08em',
                      fontWeight: 700,
                    }}
                  >
                    PROFILI
                  </div>

                  <div style={{ maxHeight: '220px', overflowY: 'auto' }}>
                    {profiles.map((p) => {
                      const isActive = p.id === activeProfileId;
                      const color = p.avatarColor || p.avatar_color || '#E50914';
                      return (
                        <button
                          key={p.id}
                          type="button"
                          role="menuitemradio"
                          aria-checked={isActive}
                          onClick={() => {
                            onSelectProfile(p.id);
                            setIsDropdownOpen(false);
                          }}
                          style={{
                            width: '100%',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            padding: '9px 12px',
                            border: 'none',
                            backgroundColor: isActive ? oledTheme.colors.primarySoft : 'transparent',
                            color: oledTheme.colors.text,
                            fontFamily: FONT_MONO,
                            fontSize: '12px',
                            fontWeight: isActive ? 700 : 500,
                            cursor: 'pointer',
                            textAlign: 'left',
                            transition: 'background-color 0.12s ease',
                          }}
                          onMouseEnter={(e) => {
                            e.currentTarget.style.backgroundColor = isActive
                              ? oledTheme.colors.primarySoft
                              : oledTheme.colors.ghostHover;
                          }}
                          onMouseLeave={(e) => {
                            e.currentTarget.style.backgroundColor = isActive
                              ? oledTheme.colors.primarySoft
                              : 'transparent';
                          }}
                        >
                          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                            <span
                              aria-hidden="true"
                              style={{
                                width: '8px',
                                height: '8px',
                                borderRadius: '50%',
                                backgroundColor: color,
                              }}
                            />
                            <span>{p.name.toUpperCase()}</span>
                          </div>
                          {isActive && <CheckIcon size={14} color={oledTheme.colors.success} aria-hidden="true" />}
                        </button>
                      );
                    })}
                  </div>

                  {onOpenCreateProfile && (
                    <div
                      style={{
                        padding: '8px',
                        borderTop: `1px solid ${oledTheme.colors.border}`,
                        backgroundColor: oledTheme.colors.surfaceSubtle,
                      }}
                    >
                      <button
                        type="button"
                        onClick={() => {
                          setIsDropdownOpen(false);
                          onOpenCreateProfile();
                        }}
                        onMouseEnter={() => setIsAddHover(true)}
                        onMouseLeave={() => setIsAddHover(false)}
                        style={{
                          width: '100%',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          gap: '6px',
                          padding: '7px 10px',
                          borderRadius: oledTheme.radius.sm,
                          border: `1px solid ${oledTheme.colors.primary}`,
                          backgroundColor: isAddHover ? oledTheme.colors.primary : oledTheme.colors.primarySoft,
                          color: isAddHover ? oledTheme.colors.primaryInk : oledTheme.colors.primary,
                          fontFamily: FONT_MONO,
                          fontSize: '11px',
                          fontWeight: 700,
                          letterSpacing: '0.05em',
                          cursor: 'pointer',
                          transition: 'background-color 0.15s ease, color 0.15s ease',
                        }}
                      >
                        <PlusIcon size={13} color="currentColor" aria-hidden="true" />
                        <span>AGGIUNGI PROFILO</span>
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          <ThemeToggle
            variant="compact"
            onToggle={onToggleThemeMode}
            disabled={themeToggleDisabled}
            titleOverride={themeToggleTitle}
          />

          <Button
            variant="secondary"
            size="sm"
            onClick={onOpenMobilePair}
            icon={<MobileIcon size={14} color={oledTheme.colors.info} aria-hidden="true" />}
            title="COLLEGA SMARTPHONE"
          >
            ACCOPPIA MOBILE
          </Button>

          <Button
            variant="secondary"
            size="sm"
            onClick={onOpenTvPair}
            icon={<TvIcon size={14} color={oledTheme.colors.primary} aria-hidden="true" />}
            title="ACCOPPIA ANDROID TV"
          >
            ACCOPPIA TV
          </Button>

          <Button
            variant="ghost"
            size="sm"
            onClick={onLogout}
            icon={<LogOutIcon size={14} color={oledTheme.colors.error} aria-hidden="true" />}
            title="DISCONNETTI"
            aria-label="DISCONNETTI"
          />
        </div>
      </div>
    </header>
  );
};

import React, { useState } from 'react';
import { oledTheme, FONT_MONO, commonStyles, getContrastTextColor } from '../theme';
import { Card } from '../components/Card';
import { Button } from '../components/Button';
import { RecoveryKeyBox } from '../components/RecoveryKeyBox';
import { ThemeToggle } from '../components/ThemeToggle';
import { ShieldIcon, CheckIcon } from '../components/Icons';
import { api } from '../api';

const AVATAR_COLORS = [
  '#E50914',
  '#3B82F6',
  '#10B981',
  '#F59E0B',
  '#8B5CF6',
  '#EC4899',
  '#14B8A6',
  '#64748B',
];

interface SetupWizardProps {
  onSetupSuccess: () => void;
}

export const SetupWizard: React.FC<SetupWizardProps> = ({ onSetupSuccess }) => {
  const [masterPassword, setMasterPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [profileName, setProfileName] = useState('PRINCIPALE');
  const [avatarColor, setAvatarColor] = useState('#E50914');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [generatedRecoveryKey, setGeneratedRecoveryKey] = useState<string | null>(null);
  const [savedConfirmed, setSavedConfirmed] = useState(false);

  const generateSecurePassword = () => {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789!@#$%^&*';
    const array = new Uint32Array(16);
    crypto.getRandomValues(array);
    let pwd = '';
    for (let i = 0; i < array.length; i++) {
      pwd += chars[array[i] % chars.length];
    }
    setMasterPassword(pwd);
    setConfirmPassword(pwd);
    setShowPassword(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (masterPassword.length < 8) {
      setError('LA PASSWORD MASTER DEVE CONTENERE ALMENO 8 CARATTERI');
      return;
    }
    if (masterPassword !== confirmPassword) {
      setError('LE PASSWORD NON COINCIDONO');
      return;
    }
    if (!profileName.trim()) {
      setError('IL NOME PROFILO NON PUÒ ESSERE VUOTO');
      return;
    }

    setLoading(true);
    try {
      const res = await api.setup(masterPassword, profileName.trim(), avatarColor);
      if (res.recoveryKey) {
        setGeneratedRecoveryKey(res.recoveryKey);
      } else {
        onSetupSuccess();
      }
    } catch (err: any) {
      setError(err?.message ? err.message.toUpperCase() : 'INIZIALIZZAZIONE FALLITA. RIPROVA.');
    } finally {
      setLoading(false);
    }
  };

  const inputStyle: React.CSSProperties = {
    ...commonStyles.input,
    padding: '12px 14px',
  };

  return (
    <div
      style={{
        minHeight: '100vh',
        display: 'flex',
        flexDirection: 'column',
        backgroundColor: oledTheme.colors.background,
        padding: '20px',
      }}
    >
      <div style={{ display: 'flex', justifyContent: 'flex-end', width: '100%', maxWidth: '480px', margin: '0 auto 12px auto' }}>
        <ThemeToggle variant="compact" />
      </div>

      <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <div style={{ width: '100%', maxWidth: '480px' }}>
          <div style={{ textAlign: 'center', marginBottom: '28px' }}>
            <div
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                width: '48px',
                height: '48px',
                borderRadius: '12px',
                backgroundColor: oledTheme.colors.primarySoft,
                border: `1px solid ${oledTheme.colors.primary}`,
                marginBottom: '16px',
              }}
            >
              <ShieldIcon size={24} color={oledTheme.colors.primary} aria-hidden="true" />
            </div>
            <h1
              style={{
                fontFamily: FONT_MONO,
                fontSize: '24px',
                fontWeight: 900,
                letterSpacing: '0.08em',
                textTransform: 'uppercase',
                color: oledTheme.colors.text,
                margin: '0 0 8px 0',
              }}
            >
              KUROSYNC SETUP
            </h1>
            <p
              style={{
                fontFamily: FONT_MONO,
                fontSize: '11px',
                color: oledTheme.colors.textMuted,
                margin: 0,
                textTransform: 'uppercase',
              }}
            >
              CONFIGURAZIONE PRIMO AVVIO ISTANZA
            </p>
          </div>

          <Card style={{ backgroundColor: oledTheme.colors.card, border: `1px solid ${oledTheme.colors.border}` }}>
            {generatedRecoveryKey ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
                <RecoveryKeyBox
                  recoveryKey={generatedRecoveryKey}
                  title="SALVA LA TUA RECOVERY KEY"
                  subtitle="ISTANZA INIZIALIZZATA! CONSERVA QUESTA CHIAVE DI RECUPERO IN UN LUOGO SICURO: TI PERMETTERÀ DI RESETTARE LA MASTER PASSWORD SE LA DIMENTICHI."
                />

                <label
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '8px',
                    fontFamily: FONT_MONO,
                    fontSize: '11px',
                    color: oledTheme.colors.textSecondary,
                    cursor: 'pointer',
                  }}
                >
                  <input
                    type="checkbox"
                    checked={savedConfirmed}
                    onChange={(e) => setSavedConfirmed(e.target.checked)}
                  />
                  <span>HO SALVATO LA RECOVERY KEY IN UN LUOGO SICURO</span>
                </label>

                <Button
                  type="button"
                  variant="primary"
                  size="lg"
                  disabled={!savedConfirmed}
                  onClick={onSetupSuccess}
                  style={{ width: '100%' }}
                >
                  ACCEDI ALLA CONSOLE
                </Button>
              </div>
            ) : (
              <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
                {error && (
                  <div
                    role="alert"
                    style={{
                      padding: '12px 14px',
                      backgroundColor: oledTheme.colors.errorSoft,
                      border: `1px solid ${oledTheme.colors.error}`,
                      borderRadius: oledTheme.radius.sm,
                      color: oledTheme.colors.error,
                      fontSize: '12px',
                      fontFamily: FONT_MONO,
                      textTransform: 'uppercase',
                    }}
                  >
                    {error}
                  </div>
                )}

                <div>
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      marginBottom: '6px',
                    }}
                  >
                    <label htmlFor="setup-master-password" style={{ ...commonStyles.label, marginBottom: 0 }}>
                      MASTER PASSWORD
                    </label>
                    <button
                      type="button"
                      onClick={generateSecurePassword}
                      style={{
                        background: 'none',
                        border: 'none',
                        color: oledTheme.colors.primary,
                        fontFamily: FONT_MONO,
                        fontSize: '11px',
                        fontWeight: 700,
                        textTransform: 'uppercase',
                        cursor: 'pointer',
                        padding: 0,
                      }}
                    >
                      GENERA SICURA
                    </button>
                  </div>
                  <input
                    id="setup-master-password"
                    type={showPassword ? 'text' : 'password'}
                    value={masterPassword}
                    onChange={(e) => setMasterPassword(e.target.value)}
                    placeholder="MIN. 8 CARATTERI"
                    required
                    style={inputStyle}
                  />
                </div>

                <div>
                  <label htmlFor="setup-confirm-password" style={commonStyles.label}>
                    CONFERMA PASSWORD
                  </label>
                  <input
                    id="setup-confirm-password"
                    type={showPassword ? 'text' : 'password'}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="RIPETI MASTER PASSWORD"
                    required
                    style={inputStyle}
                  />
                  <div style={{ marginTop: '6px' }}>
                    <label
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '6px',
                        fontSize: '11px',
                        fontFamily: FONT_MONO,
                        color: oledTheme.colors.textMuted,
                        cursor: 'pointer',
                        textTransform: 'uppercase',
                      }}
                    >
                      <input
                        type="checkbox"
                        checked={showPassword}
                        onChange={(e) => setShowPassword(e.target.checked)}
                      />
                      MOSTRA PASSWORD
                    </label>
                  </div>
                </div>

                <div>
                  <label htmlFor="setup-profile-name" style={commonStyles.label}>
                    NOME PRIMO PROFILO
                  </label>
                  <input
                    id="setup-profile-name"
                    type="text"
                    value={profileName}
                    onChange={(e) => setProfileName(e.target.value)}
                    placeholder="ES. PRINCIPALE"
                    required
                    style={inputStyle}
                  />
                </div>

                <div>
                  <span style={commonStyles.label}>COLORE AVATAR</span>
                  <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                    {AVATAR_COLORS.map((color) => {
                      const isSelected = avatarColor === color;
                      const inkColor = getContrastTextColor(color);
                      return (
                        <button
                          key={color}
                          type="button"
                          onClick={() => setAvatarColor(color)}
                          aria-label={`SELEZIONA COLORE ${color}`}
                          aria-pressed={isSelected}
                          style={{
                            width: '32px',
                            height: '32px',
                            borderRadius: '50%',
                            backgroundColor: color,
                            border: isSelected
                              ? `2px solid ${oledTheme.colors.text}`
                              : '2px solid transparent',
                            cursor: 'pointer',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                          }}
                        >
                          {isSelected && <CheckIcon size={16} color={inkColor} aria-hidden="true" />}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <Button
                  type="submit"
                  variant="primary"
                  size="lg"
                  loading={loading}
                  style={{ width: '100%', marginTop: '8px' }}
                >
                  INIZIALIZZA ISTANZA
                </Button>
              </form>
            )}
          </Card>
        </div>
      </div>
    </div>
  );
};

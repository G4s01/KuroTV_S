import {
  normalizeMalSettings,
  DEFAULT_MAL_SETTINGS,
  MIN_MAL_WATCHING_THRESHOLD_EPISODES,
  MAX_MAL_WATCHING_THRESHOLD_EPISODES,
  type MalAutoSyncMode,
  type MalAudioPreference,
  type MalSettings,
} from '@kurosync/sync-client';

export {
  normalizeMalSettings,
  DEFAULT_MAL_SETTINGS,
  MIN_MAL_WATCHING_THRESHOLD_EPISODES,
  MAX_MAL_WATCHING_THRESHOLD_EPISODES,
  type MalAutoSyncMode,
  type MalAudioPreference,
  type MalSettings,
};

export interface MalViewStatusMessage {
  type: 'loading' | 'success' | 'error';
  text: string;
}

export type CopyKey =
  | 'web-redirect'
  | 'mobile-redirect'
  | 'both-redirects'
  | 'homepage'
  | 'description'
  | `client-${string}`;

export const MAL_AUTO_SYNC_OPTIONS: ReadonlyArray<{
  value: MalAutoSyncMode;
  label: string;
  description: string;
}> = [
  {
    value: 'off',
    label: 'OFF',
    description: "DISATTIVATO — AGGIORNA MAL SOLO MANUALMENTE DALL'APP.",
  },
  {
    value: 'episodes',
    label: 'EPISODI',
    description: 'AGGIORNA AUTOMATICAMENTE OGNI EPISODIO COMPLETATO NEL PLAYER.',
  },
  {
    value: 'completed_only',
    label: 'SOLO FINITI',
    description: 'AGGIORNA MAL SOLO AL COMPLETAMENTO FINALE DELLA SERIE (NON ONGOING).',
  },
];

export const MAL_AUDIO_OPTIONS: ReadonlyArray<{ value: MalAudioPreference; label: string }> = [
  { value: 'ask', label: 'CHIEDI' },
  { value: 'sub', label: 'SUB' },
  { value: 'ita', label: 'ITA' },
];

export function formatClientIdPreview(clientId: string): string {
  if (clientId.length <= 14) return clientId;
  return `${clientId.slice(0, 6)}...${clientId.slice(-6)}`;
}

export function formatMalDateTime(ts?: number | null): string {
  if (!ts || !Number.isFinite(ts) || ts <= 0) return 'N/D';
  return new Date(ts).toLocaleString().toUpperCase();
}

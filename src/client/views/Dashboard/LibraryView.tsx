import React, { useState, useEffect, useMemo } from 'react';
import { oledTheme, FONT_MONO, commonStyles } from '../../theme';
import { Card } from '../../components/Card';
import { Badge } from '../../components/Badge';
import { Button } from '../../components/Button';
import {
  TrashIcon,
  RefreshIcon,
  FilmIcon,
  PlayIcon,
  HeartIcon,
  ClockIcon,
  ActivityIcon,
  SearchIcon,
  AlertCircleIcon,
} from '../../components/Icons';
import { ConfirmModal } from '../../components/ConfirmModal';
import {
  getDashboardTabPath,
  isPlainLeftClick,
  type LibraryTab,
} from '../../router';
import {
  api,
  type ContinueWatchingViewItem,
  type FavoriteViewItem,
  type SearchHistoryViewItem,
  type TombstoneViewItem,
  type WatchHistoryViewItem,
  type WatchProgressViewItem,
} from '../../api';
import {
  buildAnimeTitleLookup,
  computeProgressKeysToDeleteForClearHistory,
  formatPlaybackTime,
  getUnprotectedWatchProgressKeyForHistoryItem,
  isContinueWatchingCaughtUp,
} from './library/libraryHelpers';
import { LibraryProgressPanel } from './library/LibraryProgressPanel';
import { LibrarySearchesPanel } from './library/LibrarySearchesPanel';
import { LibraryTombstonesPanel } from './library/LibraryTombstonesPanel';

interface LibraryViewProps {
  activeProfileId: string | null;
  activeSubTab?: LibraryTab;
  onSelectSubTab?: (tab: LibraryTab) => void;
}

type ContinueWatchingStatusFilter = 'all' | 'active' | 'caught_up';

export const LibraryView: React.FC<LibraryViewProps> = ({
  activeProfileId,
  activeSubTab,
  onSelectSubTab,
}) => {
  const [internalTab, setInternalTab] = useState<LibraryTab>('continue_watching');
  const tab = activeSubTab ?? internalTab;

  const handleSelectTab = (nextTab: LibraryTab) => {
    if (onSelectSubTab) {
      onSelectSubTab(nextTab);
    } else {
      setInternalTab(nextTab);
    }
  };

  const [continueWatching, setContinueWatching] = useState<ContinueWatchingViewItem[]>([]);
  const [favorites, setFavorites] = useState<FavoriteViewItem[]>([]);
  const [watchHistory, setWatchHistory] = useState<WatchHistoryViewItem[]>([]);
  const [watchProgress, setWatchProgress] = useState<WatchProgressViewItem[]>([]);
  const [searchHistory, setSearchHistory] = useState<SearchHistoryViewItem[]>([]);
  const [tombstones, setTombstones] = useState<TombstoneViewItem[]>([]);
  const [showTombstones, setShowTombstones] = useState(false);

  const [searchQuery, setSearchQuery] = useState('');
  const [cwFilter, setCwFilter] = useState<ContinueWatchingStatusFilter>('all');

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [deletingKey, setDeletingKey] = useState<string | null>(null);
  const [bulkBusy, setBulkBusy] = useState(false);

  const [confirmModal, setConfirmModal] = useState<{
    isOpen: boolean;
    title: string;
    message: string;
    submessage?: string;
    confirmLabel?: string;
    onConfirm: () => Promise<void> | void;
  }>({
    isOpen: false,
    title: '',
    message: '',
    onConfirm: () => {},
  });

  const fetchLibrary = async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await api.pullLibrary(0, activeProfileId || undefined);
      setContinueWatching(data.deltas.continueWatching || []);
      setFavorites(data.deltas.favorites || []);
      setWatchHistory(data.deltas.watchHistory || []);
      setWatchProgress(data.deltas.watchProgress || []);
      setSearchHistory(data.deltas.searchHistory || []);
      setTombstones(data.tombstones || []);
    } catch (err: any) {
      setError(err?.message ? String(err.message).toUpperCase() : 'IMPOSSIBILE CARICARE LA LIBRERIA.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchLibrary();
  }, [activeProfileId]);

  const titleLookup = useMemo(
    () => buildAnimeTitleLookup(favorites, continueWatching, watchHistory),
    [favorites, continueWatching, watchHistory]
  );

  const filteredContinueWatching = useMemo(() => {
    const needle = searchQuery.trim().toLowerCase();
    return continueWatching.filter((item) => {
      const caughtUp = isContinueWatchingCaughtUp(item);
      if (cwFilter === 'caught_up' && !caughtUp) return false;
      if (cwFilter === 'active' && caughtUp) return false;
      if (!needle) return true;
      return (
        item.title.toLowerCase().includes(needle) ||
        item.animeId.toLowerCase().includes(needle)
      );
    });
  }, [continueWatching, searchQuery, cwFilter]);

  const filteredFavorites = useMemo(() => {
    const needle = searchQuery.trim().toLowerCase();
    if (!needle) return favorites;
    return favorites.filter(
      (fav) =>
        fav.title.toLowerCase().includes(needle) ||
        (fav.japaneseTitle && fav.japaneseTitle.toLowerCase().includes(needle)) ||
        fav.id.toLowerCase().includes(needle)
    );
  }, [favorites, searchQuery]);

  const filteredWatchHistory = useMemo(() => {
    const needle = searchQuery.trim().toLowerCase();
    return [...watchHistory]
      .filter(
        (item) =>
          !needle ||
          item.title.toLowerCase().includes(needle) ||
          item.animeId.toLowerCase().includes(needle) ||
          String(item.episodeNumber).includes(needle)
      )
      .sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
  }, [watchHistory, searchQuery]);

  const promptDeleteItem = (
    type: 'continue_watching' | 'favorite' | 'watch_history' | 'watch_progress',
    key: string,
    label: string
  ) => {
    const typeLabel =
      type === 'continue_watching'
        ? 'CONTINUA A GUARDARE'
        : type === 'favorite'
        ? 'PREFERITI'
        : type === 'watch_progress'
        ? 'PROGRESSI EPISODI'
        : 'CRONOLOGIA VISIONE';

    setConfirmModal({
      isOpen: true,
      title: 'ELIMINA ELEMENTO',
      message: `SEI SICURO DI VOLER ELIMINARE "${label.toUpperCase()}"?`,
      submessage: `QUESTO ELEMENTO VERRÀ RIMOSSO DA ${typeLabel} PER IL PROFILO ATTIVO.`,
      confirmLabel: 'ELIMINA',
      onConfirm: async () => {
        setDeletingKey(key);
        setError(null);
        try {
          if (type === 'watch_history') {
            const [animeId, epStr] = key.split(':');
            const ep = parseInt(epStr, 10);
            const unprotectedProgressKey = getUnprotectedWatchProgressKeyForHistoryItem(
              animeId,
              ep,
              watchProgress,
              continueWatching
            );
            const deletions: Array<{ type: string; key: string }> = [
              { type: 'watch_history', key },
            ];
            if (unprotectedProgressKey) {
              deletions.push({ type: 'watch_progress', key: unprotectedProgressKey });
            }
            await api.deleteLibraryBatch(deletions, { profileId: activeProfileId || undefined });
            setWatchHistory((prev) =>
              prev.filter((item) => !(item.animeId === animeId && item.episodeNumber === ep))
            );
            if (unprotectedProgressKey) {
              setWatchProgress((prev) =>
                prev.filter((wp) => !(wp.animeId === animeId && wp.episodeNumber === ep))
              );
            }
          } else {
            await api.deleteLibraryItem(type, key, activeProfileId || undefined);
            if (type === 'continue_watching') {
              setContinueWatching((prev) => prev.filter((item) => item.animeId !== key));
            } else if (type === 'favorite') {
              setFavorites((prev) => prev.filter((item) => item.id !== key));
            } else if (type === 'watch_progress') {
              const [animeId, epStr] = key.split(':');
              const ep = parseInt(epStr, 10);
              setWatchProgress((prev) =>
                prev.filter((wp) => !(wp.animeId === animeId && wp.episodeNumber === ep))
              );
            }
          }
          setConfirmModal((prev) => ({ ...prev, isOpen: false }));
        } catch (err: any) {
          setError(
            `IMPOSSIBILE ELIMINARE L'ELEMENTO: ${(err?.message || 'ERRORE SCONOSCIUTO').toUpperCase()}`
          );
        } finally {
          setDeletingKey(null);
        }
      },
    });
  };

  const promptClearWatchHistory = () => {
    const progressKeys = computeProgressKeysToDeleteForClearHistory(
      watchProgress,
      continueWatching
    );
    setConfirmModal({
      isOpen: true,
      title: 'SVUOTA CRONOLOGIA VISIONE',
      message: `ELIMINARE TUTTI I ${watchHistory.length} ELEMENTI DALLA CRONOLOGIA?`,
      submessage:
        'VERRANNO PULITI ANCHE I PROGRESSI EPISODIO NON COLLEGATI A CONTINUA A GUARDARE (GLI EPISODI IN CONTINUA A GUARDARE RESTERANNO PROTETTI).',
      confirmLabel: 'SVUOTA CRONOLOGIA',
      onConfirm: async () => {
        setBulkBusy(true);
        setError(null);
        try {
          const now = Date.now();
          const deletions: Array<{ type: string; key: string; deletedAt: number }> = [
            ...watchHistory.map((item) => ({
              type: 'watch_history',
              key: `${item.animeId}:${item.episodeNumber}`,
              deletedAt: now,
            })),
            ...progressKeys.map((key) => ({
              type: 'watch_progress',
              key,
              deletedAt: now,
            })),
          ];
          if (deletions.length > 0) {
            await api.deleteLibraryBatch(deletions, { profileId: activeProfileId || undefined });
          }
          const deletedProgressSet = new Set(progressKeys);
          setWatchHistory([]);
          setWatchProgress((prev) =>
            prev.filter((wp) => !deletedProgressSet.has(`${wp.animeId}:${wp.episodeNumber}`))
          );
          setConfirmModal((prev) => ({ ...prev, isOpen: false }));
        } catch (err: any) {
          setError(
            `IMPOSSIBILE SVUOTARE LA CRONOLOGIA: ${(err?.message || 'ERRORE SCONOSCIUTO').toUpperCase()}`
          );
        } finally {
          setBulkBusy(false);
        }
      },
    });
  };

  const promptClearFavorites = () => {
    setConfirmModal({
      isOpen: true,
      title: 'SVUOTA PREFERITI',
      message: `ELIMINARE TUTTI I ${favorites.length} ANIME DAI PREFERITI?`,
      submessage: 'VERRANNO REGISTRATI I TOMBSTONES DI RIMOZIONE PER SINCRONIZZARE TUTTI I DISPOSITIVI DEL PROFILO.',
      confirmLabel: 'SVUOTA PREFERITI',
      onConfirm: async () => {
        setBulkBusy(true);
        setError(null);
        try {
          const now = Date.now();
          await api.deleteLibraryBatch(
            favorites.map((fav) => ({
              type: 'favorite',
              key: fav.id,
              deletedAt: now,
            })),
            { profileId: activeProfileId || undefined }
          );
          await fetchLibrary();
          setConfirmModal((prev) => ({ ...prev, isOpen: false }));
        } catch (err: any) {
          setError(
            `IMPOSSIBILE SVUOTARE I PREFERITI: ${(err?.message || 'ERRORE SCONOSCIUTO').toUpperCase()}`
          );
        } finally {
          setBulkBusy(false);
        }
      },
    });
  };

  const promptClearContinueWatching = () => {
    setConfirmModal({
      isOpen: true,
      title: 'SVUOTA CONTINUE WATCHING',
      message: `RIMUOVERE TUTTI I ${continueWatching.length} ELEMENTI DA CONTINUE WATCHING?`,
      submessage: 'I RECORD VERRANNO ELIMINATI CON TOMBSTONE PER QUESTO PROFILO. I PREFERITI RESTANO INTATTI.',
      confirmLabel: 'SVUOTA CONTINUE WATCHING',
      onConfirm: async () => {
        setBulkBusy(true);
        setError(null);
        try {
          const now = Date.now();
          await api.deleteLibraryBatch(
            continueWatching.map((item) => ({
              type: 'continue_watching',
              key: item.animeId,
              deletedAt: now,
            })),
            { profileId: activeProfileId || undefined }
          );
          await fetchLibrary();
          setConfirmModal((prev) => ({ ...prev, isOpen: false }));
        } catch (err: any) {
          setError(
            `IMPOSSIBILE SVUOTARE CONTINUE WATCHING: ${(err?.message || 'ERRORE SCONOSCIUTO').toUpperCase()}`
          );
        } finally {
          setBulkBusy(false);
        }
      },
    });
  };

  const promptDeleteAnimeProgressGroup = (
    animeId: string,
    resolvedTitle: string,
    episodes: WatchProgressViewItem[]
  ) => {
    setConfirmModal({
      isOpen: true,
      title: 'RIMUOVI PROGRESSI ANIME',
      message: `ELIMINARE TUTTI I ${episodes.length} PROGRESSI EPISODIO DI "${resolvedTitle.toUpperCase()}"?`,
      submessage: 'I TIMECODE SALVATI PER QUESTA SERIE VERRANNO AZZERATI CON TOMBSTONE SUL PROFILO.',
      confirmLabel: 'RIMUOVI ANIME',
      onConfirm: async () => {
        setDeletingKey(`group:${animeId}`);
        setError(null);
        try {
          const now = Date.now();
          await api.deleteLibraryBatch(
            episodes.map((ep) => ({
              type: 'watch_progress',
              key: `${ep.animeId}:${ep.episodeNumber}`,
              deletedAt: now,
            })),
            { profileId: activeProfileId || undefined }
          );
          await fetchLibrary();
          setConfirmModal((prev) => ({ ...prev, isOpen: false }));
        } catch (err: any) {
          setError(
            `IMPOSSIBILE ELIMINARE I PROGRESSI: ${(err?.message || 'ERRORE SCONOSCIUTO').toUpperCase()}`
          );
        } finally {
          setDeletingKey(null);
        }
      },
    });
  };

  const promptClearAllProgress = () => {
    setConfirmModal({
      isOpen: true,
      title: 'ELIMINA TUTTI I PROGRESSI',
      message: `ELIMINARE TUTTI I ${watchProgress.length} PROGRESSI EPISODIO DEL PROFILO?`,
      submessage: 'QUESTA OPERAZIONE RIMUOVE I TIMECODE PER TUTTI GLI EPISODI SALVATI SUL PROFILO.',
      confirmLabel: 'ELIMINA TUTTI',
      onConfirm: async () => {
        setBulkBusy(true);
        setError(null);
        try {
          const now = Date.now();
          await api.deleteLibraryBatch(
            watchProgress.map((wp) => ({
              type: 'watch_progress',
              key: `${wp.animeId}:${wp.episodeNumber}`,
              deletedAt: now,
            })),
            { profileId: activeProfileId || undefined }
          );
          await fetchLibrary();
          setConfirmModal((prev) => ({ ...prev, isOpen: false }));
        } catch (err: any) {
          setError(
            `IMPOSSIBILE ELIMINARE I PROGRESSI: ${(err?.message || 'ERRORE SCONOSCIUTO').toUpperCase()}`
          );
        } finally {
          setBulkBusy(false);
        }
      },
    });
  };

  const handleUnlockTombstone = (item: TombstoneViewItem) => {
    if (!activeProfileId) return;
    const compositeKey = `${item.type}:${item.key}`;
    setConfirmModal({
      isOpen: true,
      title: 'SBLOCCA TOMBSTONE',
      message: `RIMUOVERE IL TOMBSTONE "${item.key.toUpperCase()}" (${item.type.toUpperCase()})?`,
      submessage: 'I DISPOSITIVI CLIENT POTRANNO NUOVAMENTE SINCRONIZZARE QUESTO ELEMENTO AL PROSSIMO PUSH.',
      confirmLabel: 'SBLOCCA',
      onConfirm: async () => {
        setDeletingKey(compositeKey);
        setError(null);
        try {
          await api.clearTombstones({
            profileId: activeProfileId,
            entityType: item.type,
            entityKey: item.key,
          });
          setTombstones((prev) =>
            prev.filter((t) => !(t.type === item.type && t.key === item.key))
          );
          setConfirmModal((prev) => ({ ...prev, isOpen: false }));
        } catch (err: any) {
          setError(
            `IMPOSSIBILE SBLOCCARE IL TOMBSTONE: ${(err?.message || 'ERRORE SCONOSCIUTO').toUpperCase()}`
          );
        } finally {
          setDeletingKey(null);
        }
      },
    });
  };

  const promptClearAllTombstones = () => {
    if (!activeProfileId) return;
    setConfirmModal({
      isOpen: true,
      title: 'PULISCI TOMBSTONES PROFILO',
      message: `ELIMINARE TUTTI I ${tombstones.length} TOMBSTONES DEL PROFILO ATTIVO?`,
      submessage: 'GLI ELEMENTI ANCORA PRESENTI SUI CLIENT LOCALI NON VERRANNO PIÙ BLOCCATI DAL SERVER.',
      confirmLabel: 'PULISCI TOMBSTONES',
      onConfirm: async () => {
        setBulkBusy(true);
        setError(null);
        try {
          await api.clearTombstones({ profileId: activeProfileId });
          setTombstones([]);
          setConfirmModal((prev) => ({ ...prev, isOpen: false }));
        } catch (err: any) {
          setError(
            `IMPOSSIBILE PULIRE I TOMBSTONES: ${(err?.message || 'ERRORE SCONOSCIUTO').toUpperCase()}`
          );
        } finally {
          setBulkBusy(false);
        }
      },
    });
  };

  const handleDeleteSingleSearch = async (query: string) => {
    const key = `search:${query}`;
    setDeletingKey(key);
    setError(null);
    try {
      const remaining = searchHistory.filter((item) => item.query !== query);
      await api.deleteLibraryBatch([{ type: 'search_history', key: query }], {
        profileId: activeProfileId || undefined,
        searchHistory: remaining,
      });
      setSearchHistory(remaining);
    } catch (err: any) {
      setError(
        `IMPOSSIBILE RIMUOVERE LA RICERCA: ${(err?.message || 'ERRORE SCONOSCIUTO').toUpperCase()}`
      );
    } finally {
      setDeletingKey(null);
    }
  };

  const promptClearAllSearches = () => {
    setConfirmModal({
      isOpen: true,
      title: 'CANCELLA CRONOLOGIA RICERCHE',
      message: `ELIMINARE TUTTE LE ${searchHistory.length} RICERCHE DEL PROFILO?`,
      submessage: 'LA RIMOZIONE VERRÀ SINCRONIZZATA CON GLI ALTRI DISPOSITIVI TRAMITE TOMBSTONE.',
      confirmLabel: 'CANCELLA TUTTE',
      onConfirm: async () => {
        setBulkBusy(true);
        setError(null);
        try {
          const now = Date.now();
          await api.deleteLibraryBatch(
            searchHistory.map((item) => ({
              type: 'search_history',
              key: item.query,
              deletedAt: now,
            })),
            {
              profileId: activeProfileId || undefined,
              searchHistory: [],
            }
          );
          setSearchHistory([]);
          setConfirmModal((prev) => ({ ...prev, isOpen: false }));
        } catch (err: any) {
          setError(
            `IMPOSSIBILE CANCELLARE LE RICERCHE: ${(err?.message || 'ERRORE SCONOSCIUTO').toUpperCase()}`
          );
        } finally {
          setBulkBusy(false);
        }
      },
    });
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
      {/* Sub-Tabs Header */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '12px',
          borderBottom: `1px solid ${oledTheme.colors.border}`,
          paddingBottom: '16px',
        }}
      >
        <nav aria-label="SEZIONI LIBRERIA" style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
          {(
            [
              {
                id: 'continue_watching',
                label: `CONTINUE WATCHING (${continueWatching.length})`,
                icon: <PlayIcon size={14} color={oledTheme.colors.primary} aria-hidden="true" />,
              },
              {
                id: 'favorites',
                label: `FAVORITES (${favorites.length})`,
                icon: <HeartIcon size={14} color={oledTheme.colors.pink} aria-hidden="true" />,
              },
              {
                id: 'history',
                label: `WATCH HISTORY (${watchHistory.length})`,
                icon: <ClockIcon size={14} color={oledTheme.colors.info} aria-hidden="true" />,
              },
              {
                id: 'progress',
                label: `PROGRESSI (${watchProgress.length})`,
                icon: <ActivityIcon size={14} color={oledTheme.colors.success} aria-hidden="true" />,
              },
              {
                id: 'searches',
                label: `RICERCHE (${searchHistory.length})`,
                icon: <SearchIcon size={14} color={oledTheme.colors.warning} aria-hidden="true" />,
              },
            ] as const
          ).map((item) => {
            const isActive = tab === item.id;
            const href = getDashboardTabPath('library', item.id);
            return (
              <a
                key={item.id}
                href={href}
                aria-current={isActive ? 'page' : undefined}
                onClick={(e) => {
                  if (isPlainLeftClick(e)) {
                    e.preventDefault();
                    handleSelectTab(item.id);
                  }
                }}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '8px',
                  padding: '8px 14px',
                  fontFamily: FONT_MONO,
                  fontSize: '12px',
                  fontWeight: 700,
                  textTransform: 'uppercase',
                  textDecoration: 'none',
                  borderRadius: oledTheme.radius.sm,
                  border: `1px solid ${
                    isActive ? oledTheme.colors.primary : oledTheme.colors.border
                  }`,
                  backgroundColor: isActive ? oledTheme.colors.primarySoft : oledTheme.colors.card,
                  color: isActive ? oledTheme.colors.text : oledTheme.colors.textSecondary,
                  cursor: 'pointer',
                }}
              >
                {item.icon}
                <span>{item.label}</span>
              </a>
            );
          })}
        </nav>

        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', alignItems: 'center' }}>
          <Button
            type="button"
            variant={showTombstones ? 'primary' : 'secondary'}
            size="sm"
            aria-pressed={showTombstones}
            onClick={() => setShowTombstones((v) => !v)}
            icon={
              <AlertCircleIcon
                size={14}
                color={showTombstones ? 'currentColor' : oledTheme.colors.warning}
                aria-hidden="true"
              />
            }
          >
            TOMBSTONES ({tombstones.length})
          </Button>

          <Button
            variant="secondary"
            size="sm"
            onClick={fetchLibrary}
            loading={loading}
            icon={<RefreshIcon size={14} color={oledTheme.colors.success} aria-hidden="true" />}
          >
            AGGIORNA
          </Button>
        </div>
      </div>

      {showTombstones && (
        <LibraryTombstonesPanel
          tombstones={tombstones}
          searchQuery={searchQuery}
          clearingKey={deletingKey}
          bulkBusy={bulkBusy}
          onUnlockTombstone={handleUnlockTombstone}
          onClearAllTombstones={promptClearAllTombstones}
        />
      )}

      {/* Filter & Quick Action Bar */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '12px',
        }}
      >
        <div style={{ position: 'relative', flex: '1 1 260px', maxWidth: '420px' }}>
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="CERCA TITOLO, QUERY O ID..."
            aria-label="CERCA NELLA LIBRERIA"
            style={{
              ...commonStyles.input,
              padding: '8px 12px 8px 34px',
              fontSize: '12px',
            }}
          />
          <span
            aria-hidden="true"
            style={{
              position: 'absolute',
              left: '10px',
              top: '50%',
              transform: 'translateY(-50%)',
              display: 'inline-flex',
              pointerEvents: 'none',
            }}
          >
            <SearchIcon size={14} color={oledTheme.colors.textMuted} aria-hidden="true" />
          </span>
        </div>

        {tab === 'continue_watching' && (
          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', alignItems: 'center' }}>
            <div role="group" aria-label="FILTRO STATO CONTINUE WATCHING" style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
              {(
                [
                  { id: 'all', label: 'TUTTI' },
                  { id: 'active', label: 'DA VEDERE' },
                  { id: 'caught_up', label: 'IN PARI' },
                ] as const
              ).map((f) => {
                const active = cwFilter === f.id;
                return (
                  <Button
                    key={f.id}
                    type="button"
                    size="sm"
                    variant={active ? 'primary' : 'secondary'}
                    aria-pressed={active}
                    onClick={() => setCwFilter(f.id)}
                  >
                    {f.label}
                  </Button>
                );
              })}
            </div>

            {continueWatching.length > 0 && (
              <Button
                type="button"
                variant="danger"
                size="sm"
                onClick={promptClearContinueWatching}
                loading={bulkBusy}
                icon={<TrashIcon size={13} color="currentColor" aria-hidden="true" />}
              >
                SVUOTA CONTINUE WATCHING
              </Button>
            )}
          </div>
        )}

        {tab === 'favorites' && favorites.length > 0 && (
          <Button
            type="button"
            variant="danger"
            size="sm"
            onClick={promptClearFavorites}
            loading={bulkBusy}
            icon={<TrashIcon size={13} color="currentColor" aria-hidden="true" />}
          >
            SVUOTA PREFERITI
          </Button>
        )}

        {tab === 'history' && watchHistory.length > 0 && (
          <Button
            type="button"
            variant="danger"
            size="sm"
            onClick={promptClearWatchHistory}
            loading={bulkBusy}
            icon={<TrashIcon size={13} color="currentColor" aria-hidden="true" />}
          >
            SVUOTA CRONOLOGIA
          </Button>
        )}
      </div>

      {error && (
        <div
          role="alert"
          style={{
            padding: '12px 14px',
            backgroundColor: oledTheme.colors.errorSoft,
            border: `1px solid ${oledTheme.colors.error}`,
            borderRadius: oledTheme.radius.sm,
            color: oledTheme.colors.error,
            fontSize: '13px',
            fontFamily: FONT_MONO,
          }}
        >
          {error}
        </div>
      )}

      {/* Tab 1: Continue Watching */}
      {tab === 'continue_watching' && (
        <div>
          {filteredContinueWatching.length === 0 ? (
            <div
              style={{
                textAlign: 'center',
                padding: '60px 20px',
                color: oledTheme.colors.textMuted,
                fontFamily: FONT_MONO,
                fontSize: '12px',
                textTransform: 'uppercase',
              }}
            >
              {continueWatching.length === 0
                ? 'NESSUN ELEMENTO IN CONTINUA A GUARDARE'
                : 'NESSUN ELEMENTO CORRISPONDENTE AL FILTRO'}
            </div>
          ) : (
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))',
                gap: '16px',
              }}
            >
              {filteredContinueWatching.map((item) => {
                const caughtUp = isContinueWatchingCaughtUp(item);
                const pct = Math.min(100, Math.max(0, Math.round(item.percentage || 0)));

                return (
                  <Card
                    key={item.animeId}
                    style={{
                      display: 'flex',
                      flexDirection: 'column',
                      padding: 0,
                      overflow: 'hidden',
                      position: 'relative',
                    }}
                  >
                    <div
                      style={{
                        position: 'relative',
                        width: '100%',
                        height: '140px',
                        backgroundColor: oledTheme.colors.surfaceSubtle,
                        overflow: 'hidden',
                      }}
                    >
                      {item.thumbnail ? (
                        <img
                          src={item.thumbnail}
                          alt={item.title}
                          style={{
                            width: '100%',
                            height: '100%',
                            objectFit: 'cover',
                          }}
                        />
                      ) : (
                        <div
                          style={{
                            width: '100%',
                            height: '100%',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            color: oledTheme.colors.textMuted,
                          }}
                        >
                          <FilmIcon size={32} color={oledTheme.colors.primary} aria-hidden="true" />
                        </div>
                      )}

                      {caughtUp && (
                        <div style={{ position: 'absolute', top: '8px', left: '8px' }}>
                          <Badge variant="in-pari">IN PARI</Badge>
                        </div>
                      )}

                      <div style={{ position: 'absolute', bottom: '8px', right: '8px' }}>
                        <span
                          style={{
                            backgroundColor: 'rgba(9, 9, 11, 0.88)',
                            color: '#FFFFFF',
                            padding: '2px 6px',
                            borderRadius: '4px',
                            fontSize: '11px',
                            fontFamily: FONT_MONO,
                            fontWeight: 700,
                          }}
                        >
                          EP {item.episodeNumber}
                          {item.totalEpisodes ? ` / ${item.totalEpisodes}` : ''}
                        </span>
                      </div>

                      <div
                        aria-hidden="true"
                        style={{
                          position: 'absolute',
                          bottom: 0,
                          left: 0,
                          right: 0,
                          height: '4px',
                          backgroundColor: 'rgba(255, 255, 255, 0.2)',
                        }}
                      >
                        <div
                          style={{
                            height: '100%',
                            width: `${pct}%`,
                            backgroundColor: oledTheme.colors.primary,
                          }}
                        />
                      </div>
                    </div>

                    <div
                      style={{
                        padding: '12px 14px',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '8px',
                        flex: 1,
                        justifyContent: 'space-between',
                      }}
                    >
                      <div>
                        <h3
                          style={{
                            fontSize: '14px',
                            fontFamily: FONT_MONO,
                            fontWeight: 700,
                            color: oledTheme.colors.text,
                            margin: '0 0 4px 0',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                            whiteSpace: 'nowrap',
                          }}
                          title={item.title}
                        >
                          {item.title}
                        </h3>
                        <div
                          style={{
                            fontSize: '11px',
                            color: oledTheme.colors.textMuted,
                            fontFamily: FONT_MONO,
                          }}
                        >
                          {pct > 0
                            ? `${pct}% VISTO (${formatPlaybackTime(item.position)} / ${formatPlaybackTime(item.duration)})`
                            : 'IN CORSO'}
                        </div>
                        <div
                          style={{
                            fontSize: '10px',
                            color: oledTheme.colors.textMuted,
                            fontFamily: FONT_MONO,
                            marginTop: '2px',
                          }}
                        >
                          ID: {item.animeId}
                        </div>
                      </div>

                      <div
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          borderTop: `1px solid ${oledTheme.colors.border}`,
                          paddingTop: '8px',
                          gap: '8px',
                        }}
                      >
                        <span style={{ fontSize: '10px', color: oledTheme.colors.textMuted, fontFamily: FONT_MONO }}>
                          {item.updatedAt ? new Date(item.updatedAt).toLocaleDateString().toUpperCase() : ''}
                        </span>
                        <Button
                          variant="danger"
                          size="sm"
                          loading={deletingKey === item.animeId}
                          onClick={() => promptDeleteItem('continue_watching', item.animeId, item.title)}
                          icon={<TrashIcon size={12} aria-hidden="true" />}
                        >
                          ELIMINA
                        </Button>
                      </div>
                    </div>
                  </Card>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Tab 2: Favorites */}
      {tab === 'favorites' && (
        <div>
          {filteredFavorites.length === 0 ? (
            <div
              style={{
                textAlign: 'center',
                padding: '60px 20px',
                color: oledTheme.colors.textMuted,
                fontFamily: FONT_MONO,
                fontSize: '12px',
                textTransform: 'uppercase',
              }}
            >
              {favorites.length === 0
                ? 'NESSUN ANIME NEI PREFERITI'
                : 'NESSUN PREFERITO CORRISPONDENTE AL FILTRO'}
            </div>
          ) : (
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))',
                gap: '16px',
              }}
            >
              {filteredFavorites.map((fav) => (
                <Card
                  key={fav.id}
                  style={{
                    padding: 0,
                    overflow: 'hidden',
                    display: 'flex',
                    flexDirection: 'column',
                  }}
                >
                  <div
                    style={{
                      height: '240px',
                      backgroundColor: oledTheme.colors.surfaceSubtle,
                      overflow: 'hidden',
                      position: 'relative',
                    }}
                  >
                    {fav.thumbnail ? (
                      <img
                        src={fav.thumbnail}
                        alt={fav.title}
                        style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                      />
                    ) : (
                      <div
                        style={{
                          width: '100%',
                          height: '100%',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          color: oledTheme.colors.textMuted,
                        }}
                      >
                        <FilmIcon size={40} color={oledTheme.colors.primary} aria-hidden="true" />
                      </div>
                    )}
                    {fav.status && (
                      <div style={{ position: 'absolute', top: '8px', left: '8px' }}>
                        <Badge variant="accent">{fav.status}</Badge>
                      </div>
                    )}
                    {fav.subOrDub && (
                      <div style={{ position: 'absolute', top: '8px', right: '8px' }}>
                        <Badge variant="info">{fav.subOrDub}</Badge>
                      </div>
                    )}
                  </div>
                  <div style={{ padding: '12px 14px', flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
                    <div>
                      <h3
                        style={{
                          fontSize: '14px',
                          fontFamily: FONT_MONO,
                          fontWeight: 700,
                          color: oledTheme.colors.text,
                          margin: '0 0 4px 0',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                          whiteSpace: 'nowrap',
                        }}
                        title={fav.title}
                      >
                        {fav.title}
                      </h3>
                      <div
                        style={{
                          fontSize: '11px',
                          color: oledTheme.colors.textMuted,
                          fontFamily: FONT_MONO,
                        }}
                      >
                        {[fav.releaseYear, fav.type, fav.totalEpisodes ? `${fav.totalEpisodes} EP` : null]
                          .filter(Boolean)
                          .join(' • ') || 'ANIME'}
                      </div>
                      <div
                        style={{
                          fontSize: '10px',
                          color: oledTheme.colors.textMuted,
                          fontFamily: FONT_MONO,
                          marginTop: '2px',
                        }}
                      >
                        ID: {fav.id}
                      </div>
                    </div>
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'flex-end',
                        marginTop: '10px',
                        borderTop: `1px solid ${oledTheme.colors.border}`,
                        paddingTop: '8px',
                      }}
                    >
                      <Button
                        variant="danger"
                        size="sm"
                        loading={deletingKey === fav.id}
                        onClick={() => promptDeleteItem('favorite', fav.id, fav.title)}
                        icon={<TrashIcon size={12} aria-hidden="true" />}
                      >
                        ELIMINA
                      </Button>
                    </div>
                  </div>
                </Card>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Tab 3: Watch History */}
      {tab === 'history' && (
        <div>
          {filteredWatchHistory.length === 0 ? (
            <div
              style={{
                textAlign: 'center',
                padding: '60px 20px',
                color: oledTheme.colors.textMuted,
                fontFamily: FONT_MONO,
                fontSize: '12px',
                textTransform: 'uppercase',
              }}
            >
              {watchHistory.length === 0
                ? 'CRONOLOGIA DI VISIONE VUOTA'
                : 'NESSUN RECORD CORRISPONDENTE AL FILTRO'}
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              {filteredWatchHistory.map((item) => {
                const itemKey = `${item.animeId}:${item.episodeNumber}`;
                const pct = Math.min(100, Math.max(0, Math.round(item.progressPercent || 0)));
                return (
                  <div
                    key={itemKey}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      flexWrap: 'wrap',
                      gap: '10px',
                      padding: '12px 16px',
                      backgroundColor: oledTheme.colors.card,
                      border: `1px solid ${oledTheme.colors.border}`,
                      borderRadius: oledTheme.radius.sm,
                      fontFamily: FONT_MONO,
                      fontSize: '13px',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '12px', minWidth: 0, flex: '1 1 240px' }}>
                      <Badge variant="default">EP {item.episodeNumber}</Badge>
                      <span
                        style={{
                          color: oledTheme.colors.text,
                          fontWeight: 700,
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                          whiteSpace: 'nowrap',
                        }}
                        title={item.title}
                      >
                        {item.title}
                      </span>
                      {item.isCompleted && <Badge variant="success">COMPLETATO</Badge>}
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                      <span style={{ color: oledTheme.colors.textMuted, fontSize: '11px' }}>
                        {pct}% ({formatPlaybackTime(item.position)} / {formatPlaybackTime(item.duration)})
                      </span>
                      <span style={{ color: oledTheme.colors.textMuted, fontSize: '11px' }}>
                        {item.updatedAt ? new Date(item.updatedAt).toLocaleDateString().toUpperCase() : ''}
                      </span>
                      <Button
                        variant="ghost"
                        size="sm"
                        loading={deletingKey === itemKey}
                        onClick={() =>
                          promptDeleteItem(
                            'watch_history',
                            itemKey,
                            `${item.title} (EP ${item.episodeNumber})`
                          )
                        }
                        icon={<TrashIcon size={14} color={oledTheme.colors.error} aria-hidden="true" />}
                        title="ELIMINA RECORD"
                        aria-label={`ELIMINA RECORD ${item.title} EP ${item.episodeNumber}`}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Tab 4: Watch Progress */}
      {tab === 'progress' && (
        <LibraryProgressPanel
          items={watchProgress}
          titleLookup={titleLookup}
          searchQuery={searchQuery}
          deletingKey={deletingKey}
          bulkBusy={bulkBusy}
          onDeleteProgress={(ep, resolvedTitle) =>
            promptDeleteItem(
              'watch_progress',
              `${ep.animeId}:${ep.episodeNumber}`,
              `${resolvedTitle} (EP ${ep.episodeNumber})`
            )
          }
          onDeleteAnimeGroup={promptDeleteAnimeProgressGroup}
          onClearAllProgress={promptClearAllProgress}
        />
      )}

      {/* Tab 5: Search History */}
      {tab === 'searches' && (
        <LibrarySearchesPanel
          items={searchHistory}
          searchQuery={searchQuery}
          deletingKey={deletingKey}
          clearingAll={bulkBusy}
          onDeleteSingle={handleDeleteSingleSearch}
          onClearAll={promptClearAllSearches}
        />
      )}

      <ConfirmModal
        isOpen={confirmModal.isOpen}
        title={confirmModal.title}
        message={confirmModal.message}
        submessage={confirmModal.submessage}
        confirmLabel={confirmModal.confirmLabel || 'ELIMINA'}
        variant="danger"
        loading={!!deletingKey || bulkBusy}
        onConfirm={confirmModal.onConfirm}
        onClose={() => setConfirmModal((prev) => ({ ...prev, isOpen: false }))}
      />
    </div>
  );
};

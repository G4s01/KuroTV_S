import type {
  ContinueWatchingViewItem,
  FavoriteViewItem,
  SearchHistoryViewItem,
  WatchHistoryViewItem,
  WatchProgressViewItem,
} from '../../../api';

export function isContinueWatchingCaughtUp(item: ContinueWatchingViewItem): boolean {
  if (item.isCaughtUp === true) return true;
  const total =
    typeof item.totalEpisodes === 'number'
      ? item.totalEpisodes
      : typeof item.totalEpisodes === 'string'
      ? Number(item.totalEpisodes)
      : NaN;
  return Number.isFinite(total) && total > 0 && item.episodeNumber >= total;
}

export function formatPlaybackTime(seconds?: number): string {
  if (typeof seconds !== 'number' || !Number.isFinite(seconds) || seconds <= 0) {
    return '00:00';
  }
  const whole = Math.floor(seconds);
  const hrs = Math.floor(whole / 3600);
  const mins = Math.floor((whole % 3600) / 60);
  const secs = whole % 60;
  if (hrs > 0) {
    return `${hrs}:${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  }
  return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
}

export function buildAnimeTitleLookup(
  favorites: FavoriteViewItem[],
  continueWatching: ContinueWatchingViewItem[],
  watchHistory: WatchHistoryViewItem[]
): Map<string, string> {
  const map = new Map<string, string>();
  for (const fav of favorites) {
    if (fav.id && fav.title) map.set(fav.id, fav.title);
  }
  for (const hist of watchHistory) {
    if (hist.animeId && hist.title) map.set(hist.animeId, hist.title);
  }
  for (const cw of continueWatching) {
    if (cw.animeId && cw.title) map.set(cw.animeId, cw.title);
  }
  return map;
}

export function resolveProgressTitle(
  item: WatchProgressViewItem,
  titleMap: Map<string, string>
): string {
  if (item.animeTitle && item.animeTitle.trim().length > 0) {
    return item.animeTitle;
  }
  return titleMap.get(item.animeId) || item.animeId;
}

/**
 * Computes `watch_progress` keys (`animeId:episodeNumber`) safe to delete when clearing
 * watch history, protecting episodes still referenced by `continueWatching`
 * (matches KuroTV_M `AppStorage.clearWatchHistory()`).
 */
export function computeProgressKeysToDeleteForClearHistory(
  watchProgress: ReadonlyArray<{ animeId: string; episodeNumber: number }>,
  continueWatching: ReadonlyArray<{ animeId: string; episodeNumber: number }>
): string[] {
  const protectedKeys = new Set(
    continueWatching.map((cw) => `${cw.animeId}:${cw.episodeNumber}`)
  );
  const keys = new Set<string>();
  for (const wp of watchProgress) {
    const key = `${wp.animeId}:${wp.episodeNumber}`;
    if (!protectedKeys.has(key)) {
      keys.add(key);
    }
  }
  return Array.from(keys);
}

/**
 * Returns the `watch_progress` key to also delete when removing a single `watch_history` item,
 * or `null` if no unprotected progress entry exists.
 */
export function getUnprotectedWatchProgressKeyForHistoryItem(
  animeId: string,
  episodeNumber: number,
  watchProgress: ReadonlyArray<{ animeId: string; episodeNumber: number }>,
  continueWatching: ReadonlyArray<{ animeId: string; episodeNumber: number }>
): string | null {
  const targetKey = `${animeId}:${episodeNumber}`;
  const isProtected = continueWatching.some(
    (cw) => cw.animeId === animeId && cw.episodeNumber === episodeNumber
  );
  if (isProtected) return null;
  const hasProgress = watchProgress.some(
    (wp) => wp.animeId === animeId && wp.episodeNumber === episodeNumber
  );
  return hasProgress ? targetKey : null;
}

export function filterSortedSearchHistory(
  items: SearchHistoryViewItem[],
  queryFilter: string
): SearchHistoryViewItem[] {
  const needle = queryFilter.trim().toLowerCase();
  return [...items]
    .filter((item) => !needle || item.query.toLowerCase().includes(needle))
    .sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0));
}

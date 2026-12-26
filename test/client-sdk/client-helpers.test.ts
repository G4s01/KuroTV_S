import { describe, it, expect } from 'vitest';
import { getContrastTextColor } from '../../src/client/theme';
import {
  buildAnimeTitleLookup,
  computeProgressKeysToDeleteForClearHistory,
  filterSortedSearchHistory,
  formatPlaybackTime,
  getUnprotectedWatchProgressKeyForHistoryItem,
  isContinueWatchingCaughtUp,
  resolveProgressTitle,
} from '../../src/client/views/Dashboard/library/libraryHelpers';
import {
  buildSourceTldPatch,
  DEFAULT_PROFILE_SYNC_SETTINGS,
  parseSharedSettings,
  validateAndNormalizeCustomDomain,
} from '../../src/client/views/Dashboard/settings/settingsTypes';

describe('Web Console Helpers & Contrast Utilities', () => {
  it('getContrastTextColor picks high-contrast ink for dark and light swatches', () => {
    expect(getContrastTextColor('#E50914')).toBe('#FFFFFF');
    expect(getContrastTextColor('#3B82F6')).toBe('#FFFFFF');
    expect(getContrastTextColor('#2E51A2')).toBe('#FFFFFF');
    expect(getContrastTextColor('#F59E0B')).toBe('#09090B');
    expect(getContrastTextColor('#10B981')).toBe('#09090B');
    expect(getContrastTextColor('#FFFFFF')).toBe('#09090B');
    expect(getContrastTextColor('invalid')).toBe('#FFFFFF');
  });

  it('protects continueWatching episodes when computing watch_progress deletions for history clear', () => {
    const watchProgress = [
      { animeId: 'aot', episodeNumber: 1 },
      { animeId: 'aot', episodeNumber: 2 },
      { animeId: 'op', episodeNumber: 10 },
      { animeId: 'bleach', episodeNumber: 5 },
    ];
    const continueWatching = [
      { animeId: 'aot', episodeNumber: 2 },
      { animeId: 'op', episodeNumber: 10 },
    ];

    expect(computeProgressKeysToDeleteForClearHistory(watchProgress, continueWatching)).toEqual([
      'aot:1',
      'bleach:5',
    ]);

    expect(
      getUnprotectedWatchProgressKeyForHistoryItem('aot', 2, watchProgress, continueWatching)
    ).toBeNull();
    expect(
      getUnprotectedWatchProgressKeyForHistoryItem('aot', 1, watchProgress, continueWatching)
    ).toBe('aot:1');
    expect(
      getUnprotectedWatchProgressKeyForHistoryItem('missing', 1, watchProgress, continueWatching)
    ).toBeNull();
  });

  it('formats playback times, resolves titles, detects caught-up status, and filters search history', () => {
    expect(formatPlaybackTime(0)).toBe('00:00');
    expect(formatPlaybackTime(75)).toBe('01:15');
    expect(formatPlaybackTime(3665)).toBe('1:01:05');

    const titleMap = buildAnimeTitleLookup(
      [{ id: 'fav-1', title: 'FRIEREN' }],
      [
        {
          animeId: 'cw-1',
          title: 'SOLO LEVELING',
          episodeId: 'ep-1',
          episodeNumber: 12,
          totalEpisodes: 12,
          position: 100,
          duration: 1200,
          percentage: 8,
          isCaughtUp: false,
        },
      ],
      []
    );

    expect(
      resolveProgressTitle(
        {
          animeId: 'fav-1',
          animeTitle: '',
          episodeId: 'ep1',
          episodeNumber: 1,
          currentTime: 30,
          duration: 1400,
          percentage: 2,
          isCompleted: false,
        },
        titleMap
      )
    ).toBe('FRIEREN');

    expect(
      isContinueWatchingCaughtUp({
        animeId: 'cw-1',
        title: 'SOLO LEVELING',
        episodeId: 'ep-1',
        episodeNumber: 12,
        totalEpisodes: 12,
        position: 100,
        duration: 1200,
        percentage: 8,
        isCaughtUp: false,
      })
    ).toBe(true);

    const sorted = filterSortedSearchHistory(
      [
        { query: 'frieren', timestamp: 100 },
        { query: 'dandadan', timestamp: 300 },
        { query: 'frieren movie', timestamp: 200 },
      ],
      'frieren'
    );
    expect(sorted.map((s) => s.query)).toEqual(['frieren movie', 'frieren']);
  });

  it('normalizes sharedSettings, clears customDomain on TLD change, and validates custom domains', () => {
    expect(parseSharedSettings(undefined)).toEqual(DEFAULT_PROFILE_SYNC_SETTINGS);

    const parsed = parseSharedSettings({
      playerTapDelayMs: '150',
      endingThresholdSeconds: 60,
      preferredQuality: '1080p',
      autoplayNext: false,
      defaultServer: '4',
      tld: '.TV',
      customDomain: 'https://mirror.example.org/',
      historyRetentionDays: 30,
      searchHistoryRetentionDays: -1,
      aniSkipSettings: {
        mode: 'auto',
        enableOpening: true,
        enableEnding: false,
        enableRecap: true,
        buttonDuration: 0,
      },
    });

    expect(parsed).toEqual({
      playerTapDelayMs: 150,
      endingThresholdSeconds: 60,
      preferredQuality: '1080p',
      autoplayNext: false,
      defaultServer: '4',
      tld: 'tv',
      customDomain: 'https://mirror.example.org',
      historyRetentionDays: 30,
      searchHistoryRetentionDays: -1,
      aniSkipSettings: {
        mode: 'auto',
        enableOpening: true,
        enableEnding: false,
        enableRecap: true,
        buttonDuration: 0,
      },
      themeSettings: DEFAULT_PROFILE_SYNC_SETTINGS.themeSettings,
      notificationSettings: DEFAULT_PROFILE_SYNC_SETTINGS.notificationSettings,
      confirmSingleEpisodeDownload: false,
    });

    expect(buildSourceTldPatch('.AC')).toEqual({ tld: 'ac', customDomain: '' });

    expect(validateAndNormalizeCustomDomain('animeworld.ac/')).toEqual({
      ok: true,
      customDomain: 'https://animeworld.ac',
      tld: 'ac',
    });
    expect(validateAndNormalizeCustomDomain('invalid').ok).toBe(false);
  });
});

import React, { useMemo } from 'react';
import { oledTheme, FONT_MONO } from '../../../theme';
import { Card } from '../../../components/Card';
import { Badge } from '../../../components/Badge';
import { Button } from '../../../components/Button';
import { TrashIcon, ActivityIcon } from '../../../components/Icons';
import type { WatchProgressViewItem } from '../../../api';
import { formatPlaybackTime, resolveProgressTitle } from './libraryHelpers';

interface LibraryProgressPanelProps {
  items: WatchProgressViewItem[];
  titleLookup: Map<string, string>;
  searchQuery: string;
  deletingKey: string | null;
  bulkBusy?: boolean;
  onDeleteProgress: (item: WatchProgressViewItem, resolvedTitle: string) => void;
  onDeleteAnimeGroup?: (animeId: string, resolvedTitle: string, episodes: WatchProgressViewItem[]) => void;
  onClearAllProgress?: () => void;
}

export const LibraryProgressPanel: React.FC<LibraryProgressPanelProps> = ({
  items,
  titleLookup,
  searchQuery,
  deletingKey,
  bulkBusy = false,
  onDeleteProgress,
  onDeleteAnimeGroup,
  onClearAllProgress,
}) => {
  const grouped = useMemo(() => {
    const needle = searchQuery.trim().toLowerCase();
    const map = new Map<
      string,
      { animeId: string; title: string; latestAt: number; episodes: WatchProgressViewItem[] }
    >();

    for (const item of items) {
      const title = resolveProgressTitle(item, titleLookup);
      if (
        needle &&
        !title.toLowerCase().includes(needle) &&
        !item.animeId.toLowerCase().includes(needle) &&
        !String(item.episodeNumber).includes(needle)
      ) {
        continue;
      }

      const existing = map.get(item.animeId);
      if (existing) {
        existing.episodes.push(item);
        existing.latestAt = Math.max(existing.latestAt, item.updatedAt || 0);
      } else {
        map.set(item.animeId, {
          animeId: item.animeId,
          title,
          latestAt: item.updatedAt || 0,
          episodes: [item],
        });
      }
    }

    const groups = Array.from(map.values());
    groups.sort((a, b) => b.latestAt - a.latestAt);
    for (const group of groups) {
      group.episodes.sort((a, b) => a.episodeNumber - b.episodeNumber);
    }
    return groups;
  }, [items, titleLookup, searchQuery]);

  if (grouped.length === 0) {
    return (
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
        {items.length === 0
          ? 'NESSUN PROGRESSO EPISODIO REGISTRATO'
          : 'NESSUN PROGRESSO CORRISPONDENTE AL FILTRO'}
      </div>
    );
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
      {items.length > 0 && onClearAllProgress && (
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: '10px',
          }}
        >
          <span
            style={{
              fontFamily: FONT_MONO,
              fontSize: '11px',
              color: oledTheme.colors.textMuted,
              fontWeight: 700,
            }}
          >
            {grouped.length} SERIE · {items.length} PROGRESSI SINCRONIZZATI
          </span>
          <Button
            type="button"
            variant="danger"
            size="sm"
            loading={bulkBusy}
            onClick={onClearAllProgress}
            icon={<TrashIcon size={13} color="currentColor" aria-hidden="true" />}
          >
            ELIMINA TUTTI I PROGRESSI
          </Button>
        </div>
      )}

      {grouped.map((group) => (
        <Card key={group.animeId} style={{ padding: '16px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '12px',
              flexWrap: 'wrap',
              borderBottom: `1px solid ${oledTheme.colors.border}`,
              paddingBottom: '10px',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0 }}>
              <ActivityIcon size={16} color={oledTheme.colors.success} aria-hidden="true" />
              <div style={{ minWidth: 0 }}>
                <h3
                  style={{
                    margin: 0,
                    fontFamily: FONT_MONO,
                    fontSize: '14px',
                    fontWeight: 700,
                    color: oledTheme.colors.text,
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    whiteSpace: 'nowrap',
                  }}
                >
                  {group.title}
                </h3>
                <div style={{ fontFamily: FONT_MONO, fontSize: '10px', color: oledTheme.colors.textMuted }}>
                  ID: {group.animeId}
                </div>
              </div>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
              <Badge variant="info">{group.episodes.length} EPISODI</Badge>
              {onDeleteAnimeGroup && (
                <Button
                  type="button"
                  variant="danger"
                  size="sm"
                  loading={deletingKey === `group:${group.animeId}`}
                  onClick={() => onDeleteAnimeGroup(group.animeId, group.title, group.episodes)}
                  icon={<TrashIcon size={12} color="currentColor" aria-hidden="true" />}
                >
                  RIMUOVI ANIME
                </Button>
              )}
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            {group.episodes.map((ep) => {
              const key = `${ep.animeId}:${ep.episodeNumber}`;
              const pct = Math.min(100, Math.max(0, Math.round(ep.percentage || 0)));
              return (
                <div
                  key={key}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    flexWrap: 'wrap',
                    gap: '12px',
                    padding: '10px 12px',
                    backgroundColor: oledTheme.colors.surfaceSubtle,
                    border: `1px solid ${oledTheme.colors.border}`,
                    borderRadius: oledTheme.radius.sm,
                    fontFamily: FONT_MONO,
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap', flex: 1, minWidth: '200px' }}>
                    <Badge variant="default">EP {ep.episodeNumber}</Badge>
                    {ep.isCompleted && <Badge variant="success">COMPLETATO</Badge>}
                    <span style={{ fontSize: '12px', color: oledTheme.colors.text, fontWeight: 700 }}>
                      {pct}%
                    </span>
                    <span style={{ fontSize: '11px', color: oledTheme.colors.textMuted }}>
                      {formatPlaybackTime(ep.currentTime)} / {formatPlaybackTime(ep.duration)}
                    </span>
                    <div
                      aria-hidden="true"
                      style={{
                        flex: 1,
                        minWidth: '80px',
                        maxWidth: '180px',
                        height: '6px',
                        borderRadius: '999px',
                        backgroundColor: oledTheme.colors.border,
                        overflow: 'hidden',
                      }}
                    >
                      <div
                        style={{
                          width: `${pct}%`,
                          height: '100%',
                          backgroundColor: ep.isCompleted ? oledTheme.colors.success : oledTheme.colors.primary,
                        }}
                      />
                    </div>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                    {ep.updatedAt ? (
                      <span style={{ fontSize: '11px', color: oledTheme.colors.textMuted }}>
                        {new Date(ep.updatedAt).toLocaleDateString().toUpperCase()}
                      </span>
                    ) : null}
                    <Button
                      variant="ghost"
                      size="sm"
                      loading={deletingKey === key}
                      onClick={() => onDeleteProgress(ep, group.title)}
                      icon={<TrashIcon size={14} color={oledTheme.colors.error} aria-hidden="true" />}
                      title={`ELIMINA PROGRESSO EP ${ep.episodeNumber}`}
                      aria-label={`ELIMINA PROGRESSO ${group.title} EPISODIO ${ep.episodeNumber}`}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </Card>
      ))}
    </div>
  );
};

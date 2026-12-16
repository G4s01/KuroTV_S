import React, { useMemo, useState } from 'react';
import { oledTheme, FONT_MONO } from '../../../theme';
import { Card } from '../../../components/Card';
import { Badge } from '../../../components/Badge';
import { Button } from '../../../components/Button';
import { AlertCircleIcon, TrashIcon } from '../../../components/Icons';
import type { TombstoneViewItem } from '../../../api';

interface LibraryTombstonesPanelProps {
  tombstones: TombstoneViewItem[];
  searchQuery: string;
  clearingKey: string | null;
  bulkBusy: boolean;
  onUnlockTombstone: (item: TombstoneViewItem) => void;
  onClearAllTombstones: () => void;
}

const ENTITY_TYPE_LABELS: Record<string, string> = {
  favorite: 'FAVORITE',
  continue_watching: 'CONTINUE WATCHING',
  watch_history: 'WATCH HISTORY',
  watch_progress: 'WATCH PROGRESS',
  search_history: 'SEARCH HISTORY',
  shared_settings: 'SHARED SETTINGS',
  mal_auth: 'MAL AUTH',
};

export const LibraryTombstonesPanel: React.FC<LibraryTombstonesPanelProps> = ({
  tombstones,
  searchQuery,
  clearingKey,
  bulkBusy,
  onUnlockTombstone,
  onClearAllTombstones,
}) => {
  const [typeFilter, setTypeFilter] = useState<string>('');

  const availableTypes = useMemo(() => {
    const set = new Set<string>();
    for (const t of tombstones) set.add(t.type);
    return Array.from(set).sort();
  }, [tombstones]);

  const filtered = useMemo(() => {
    const needle = searchQuery.trim().toLowerCase();
    return [...tombstones]
      .filter((t) => {
        if (typeFilter && t.type !== typeFilter) return false;
        if (!needle) return true;
        return (
          t.key.toLowerCase().includes(needle) || t.type.toLowerCase().includes(needle)
        );
      })
      .sort((a, b) => (b.deletedAt || 0) - (a.deletedAt || 0));
  }, [tombstones, typeFilter, searchQuery]);

  return (
    <Card
      style={{
        border: `1px solid ${oledTheme.colors.warning}`,
        display: 'flex',
        flexDirection: 'column',
        gap: '14px',
      }}
    >
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '10px',
          borderBottom: `1px solid ${oledTheme.colors.border}`,
          paddingBottom: '10px',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <AlertCircleIcon size={16} color={oledTheme.colors.warning} aria-hidden="true" />
          <div>
            <h3
              style={{
                margin: 0,
                fontFamily: FONT_MONO,
                fontSize: '13px',
                fontWeight: 800,
                color: oledTheme.colors.text,
              }}
            >
              DIAGNOSTICA TOMBSTONES PROFILO ({tombstones.length})
            </h3>
            <p
              style={{
                margin: '2px 0 0 0',
                fontFamily: FONT_MONO,
                fontSize: '10px',
                color: oledTheme.colors.textMuted,
              }}
            >
              I TOMBSTONES IMPEDISCONO IL RIPRISTINO DI ELEMENTI ELIMINATI FINCHÉ NON SCADONO (90 GG) O VENGONO SBLOCCATI.
            </p>
          </div>
        </div>

        {tombstones.length > 0 && (
          <Button
            type="button"
            variant="danger"
            size="sm"
            loading={bulkBusy}
            onClick={onClearAllTombstones}
            icon={<TrashIcon size={12} color="currentColor" aria-hidden="true" />}
          >
            PULISCI TOMBSTONES PROFILO
          </Button>
        )}
      </div>

      {availableTypes.length > 1 && (
        <div role="group" aria-label="FILTRO TIPO TOMBSTONE" style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
          <Button
            type="button"
            size="sm"
            variant={typeFilter === '' ? 'primary' : 'secondary'}
            aria-pressed={typeFilter === ''}
            onClick={() => setTypeFilter('')}
          >
            TUTTI ({tombstones.length})
          </Button>
          {availableTypes.map((type) => (
            <Button
              key={type}
              type="button"
              size="sm"
              variant={typeFilter === type ? 'primary' : 'secondary'}
              aria-pressed={typeFilter === type}
              onClick={() => setTypeFilter(type)}
            >
              {ENTITY_TYPE_LABELS[type] || type.toUpperCase()}
            </Button>
          ))}
        </div>
      )}

      {filtered.length === 0 ? (
        <div
          style={{
            padding: '24px 12px',
            textAlign: 'center',
            fontFamily: FONT_MONO,
            fontSize: '11px',
            color: oledTheme.colors.textMuted,
          }}
        >
          {tombstones.length === 0
            ? 'NESSUN TOMBSTONE ATTIVO SU QUESTO PROFILO.'
            : 'NESSUN TOMBSTONE CORRISPONDENTE AL FILTRO.'}
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', maxHeight: '360px', overflowY: 'auto' }}>
          {filtered.map((item) => {
            const compositeKey = `${item.type}:${item.key}`;
            return (
              <div
                key={compositeKey}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  flexWrap: 'wrap',
                  gap: '10px',
                  padding: '10px 12px',
                  backgroundColor: oledTheme.colors.surfaceSubtle,
                  border: `1px solid ${oledTheme.colors.border}`,
                  borderRadius: oledTheme.radius.sm,
                  fontFamily: FONT_MONO,
                  fontSize: '12px',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0, flex: '1 1 220px' }}>
                  <Badge variant="warning">{ENTITY_TYPE_LABELS[item.type] || item.type.toUpperCase()}</Badge>
                  <code
                    className="raw-token"
                    style={{
                      color: oledTheme.colors.text,
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      whiteSpace: 'nowrap',
                    }}
                    title={item.key}
                  >
                    {item.key}
                  </code>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                  <span style={{ fontSize: '11px', color: oledTheme.colors.textMuted }}>
                    {item.deletedAt ? new Date(item.deletedAt).toLocaleString().toUpperCase() : 'N/D'}
                  </span>
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    loading={clearingKey === compositeKey}
                    onClick={() => onUnlockTombstone(item)}
                  >
                    SBLOCCA
                  </Button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </Card>
  );
};

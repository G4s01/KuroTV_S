import React from 'react';
import { oledTheme, FONT_MONO } from '../../../theme';
import { Button } from '../../../components/Button';
import { SearchIcon, TrashIcon } from '../../../components/Icons';
import type { SearchHistoryViewItem } from '../../../api';
import { filterSortedSearchHistory } from './libraryHelpers';

interface LibrarySearchesPanelProps {
  items: SearchHistoryViewItem[];
  searchQuery: string;
  deletingKey: string | null;
  clearingAll: boolean;
  onDeleteSingle: (query: string) => void;
  onClearAll: () => void;
}

export const LibrarySearchesPanel: React.FC<LibrarySearchesPanelProps> = ({
  items,
  searchQuery,
  deletingKey,
  clearingAll,
  onDeleteSingle,
  onClearAll,
}) => {
  const filtered = filterSortedSearchHistory(items, searchQuery);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
      {items.length > 0 && (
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
            {filtered.length} DI {items.length} RICERCHE SINCRONIZZATE
          </span>

          <Button
            variant="danger"
            size="sm"
            onClick={onClearAll}
            loading={clearingAll}
            disabled={clearingAll}
            icon={<TrashIcon size={13} aria-hidden="true" />}
          >
            CANCELLA TUTTE LE RICERCHE
          </Button>
        </div>
      )}

      {filtered.length === 0 ? (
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
            ? 'CRONOLOGIA RICERCHE VUOTA'
            : 'NESSUNA RICERCA CORRISPONDENTE AL FILTRO'}
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
          {filtered.map((item) => {
            const key = `search:${item.query}`;
            return (
              <div
                key={item.query}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '12px',
                  padding: '12px 16px',
                  backgroundColor: oledTheme.colors.card,
                  border: `1px solid ${oledTheme.colors.border}`,
                  borderRadius: oledTheme.radius.sm,
                  fontFamily: FONT_MONO,
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '12px', minWidth: 0 }}>
                  <SearchIcon size={15} color={oledTheme.colors.warning} aria-hidden="true" />
                  <span
                    style={{
                      fontSize: '13px',
                      fontWeight: 700,
                      color: oledTheme.colors.text,
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      whiteSpace: 'nowrap',
                    }}
                    title={item.query}
                  >
                    {item.query}
                  </span>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                  <span style={{ fontSize: '11px', color: oledTheme.colors.textMuted }}>
                    {item.timestamp ? new Date(item.timestamp).toLocaleString().toUpperCase() : ''}
                  </span>
                  <Button
                    variant="ghost"
                    size="sm"
                    loading={deletingKey === key}
                    onClick={() => onDeleteSingle(item.query)}
                    icon={<TrashIcon size={14} color={oledTheme.colors.error} aria-hidden="true" />}
                    title={`RIMUOVI "${item.query.toUpperCase()}"`}
                    aria-label={`RIMUOVI RICERCA ${item.query.toUpperCase()}`}
                  />
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

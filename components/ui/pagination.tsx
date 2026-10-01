'use client';

import { useId } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';

export interface PaginationProps {
  page: number;
  pageSize: number;
  totalCount: number;
  onPageChange: (page: number) => void;
  onPageSizeChange?: (size: number) => void;
}

export default function Pagination({
  page,
  pageSize,
  totalCount,
  onPageChange,
  onPageSizeChange,
}: PaginationProps) {
  const sizeId = useId();
  const totalPages = Math.ceil(totalCount / pageSize);
  const shownPage = Math.min(page, Math.max(totalPages, 1));
  const atFirst = page <= 1;
  // Also true when filtering left the current page past the last one.
  const atLast = page >= totalPages || totalCount === 0;
  const startItem = totalCount === 0 ? 0 : (page - 1) * pageSize + 1;
  const endItem = Math.min(page * pageSize, totalCount);

  function getPageNumbers(): (number | string)[] {
    if (totalPages <= 7) {
      return Array.from({ length: totalPages }, (_, i) => i + 1);
    }

    const pages: (number | string)[] = [1];

    if (page <= 3) {
      pages.push(2, 3, 4, '...', totalPages);
    } else if (page >= totalPages - 2) {
      pages.push('...', totalPages - 3, totalPages - 2, totalPages - 1, totalPages);
    } else {
      pages.push('...', page - 1, page, page + 1, '...', totalPages);
    }

    return pages;
  }

  const pageNumbers = getPageNumbers();

  return (
    <nav
      aria-label="Pagination"
      className="pagination"
      style={{
        display: 'flex',
        flexWrap: 'wrap',
        gap: '10px 16px',
        alignItems: 'center',
        justifyContent: 'space-between',
        padding: '12px 16px',
        borderTop: '1px solid var(--border)',
        fontSize: '13px',
      }}
    >
      <div style={{ color: 'var(--text-secondary)' }} aria-live="polite">
        Showing {startItem}–{endItem} of {totalCount}
        <span className="sr-only">
          , page {shownPage} of {Math.max(totalPages, 1)}
        </span>
      </div>

      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '12px 16px' }}>
        {onPageSizeChange && (
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <label htmlFor={sizeId} style={{ color: 'var(--text-secondary)', fontSize: '12px' }}>
              Rows per page:
            </label>
            <select
              id={sizeId}
              value={pageSize}
              onChange={(e) => onPageSizeChange(Number(e.target.value))}
              style={{
                padding: '4px 8px',
                border: '1px solid var(--border-strong)',
                borderRadius: 'var(--radius)',
                fontSize: '12px',
                background: 'var(--surface-2)',
                cursor: 'pointer',
              }}
            >
              <option value={25}>25</option>
              <option value={50}>50</option>
              <option value={100}>100</option>
            </select>
          </div>
        )}

        <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
          <button
            type="button"
            className="pagination-step"
            onClick={() => onPageChange(page - 1)}
            disabled={atFirst}
            style={{
              padding: '6px',
              border: '1px solid var(--border-strong)',
              borderRadius: 'var(--radius)',
              background: 'var(--surface-2)',
              cursor: atFirst ? 'not-allowed' : 'pointer',
              opacity: atFirst ? 0.5 : 1,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
            aria-label="Previous page"
          >
            <ChevronLeft size={14} aria-hidden="true" />
          </button>

          {/* Phones show this instead of the page numbers (responsive spec §5). */}
          <span className="pagination-context" aria-hidden="true">
            Page {shownPage} of {Math.max(totalPages, 1)}
          </span>

          {pageNumbers.map((num, idx) => {
            if (num === '...') {
              return (
                <span
                  key={`ellipsis-${idx}`}
                  className="pagination-num"
                  style={{
                    padding: '6px 12px',
                    color: 'var(--text-muted)',
                  }}
                >
                  ...
                </span>
              );
            }

            const pageNum = num as number;
            const isActive = pageNum === page;

            return (
              <button
                key={pageNum}
                type="button"
                className="pagination-num"
                onClick={() => onPageChange(pageNum)}
                style={{
                  padding: '6px 12px',
                  border: '1px solid var(--border-strong)',
                  borderRadius: 'var(--radius)',
                  background: isActive ? 'var(--accent)' : 'var(--surface-2)',
                  color: isActive ? '#fff' : 'var(--text-primary)',
                  cursor: 'pointer',
                  fontSize: '12px',
                  fontWeight: isActive ? 600 : 400,
                }}
                aria-label={`Page ${pageNum}`}
                aria-current={isActive ? 'page' : undefined}
              >
                {pageNum}
              </button>
            );
          })}

          <button
            type="button"
            className="pagination-step"
            onClick={() => onPageChange(page + 1)}
            disabled={atLast}
            style={{
              padding: '6px',
              border: '1px solid var(--border-strong)',
              borderRadius: 'var(--radius)',
              background: 'var(--surface-2)',
              cursor: atLast ? 'not-allowed' : 'pointer',
              opacity: atLast ? 0.5 : 1,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
            aria-label="Next page"
          >
            <ChevronRight size={14} aria-hidden="true" />
          </button>
        </div>
      </div>
    </nav>
  );
}

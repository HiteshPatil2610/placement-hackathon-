type AuroraTone = 'hero' | 'gold' | 'navy' | 'finale';

/**
 * A slowly shifting navy / blue / gold wash behind a chapter opening. It fades
 * out downward so the content over it stays readable. Decorative only.
 * The parent must be a positioned, isolated container (`.lp-art-host`).
 */
export function Aurora({ tone }: { tone: AuroraTone }) {
  return (
    <div className={`lp-aurora lp-aurora-${tone}`} aria-hidden>
      <span />
      <span />
      <span />
    </div>
  );
}

/**
 * The chapter's large outlined numeral, behind its opening heading, with a
 * small label. Decorative: the heading carries the meaning.
 */
export function ChapterMark({ number, label }: { number: string; label: string }) {
  return (
    <div className="lp-mark" aria-hidden>
      <span className="lp-mark-num">{number}</span>
      <span className="lp-mark-label">
        Chapter {number} · {label}
      </span>
    </div>
  );
}

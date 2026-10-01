'use client';

const OPTIONS = ['Male', 'Female', 'Other', 'Prefer not to say'] as const;

export interface GenderToggleProps {
  value: string;
  onChange: (value: string) => void;
  /** Id of the visible label that names the group. */
  labelledBy?: string;
}

export default function GenderToggle({ value, onChange, labelledBy }: GenderToggleProps) {
  return (
    <div className="gender-toggle" role="group" aria-labelledby={labelledBy}>
      {OPTIONS.map((opt) => (
        <button
          key={opt}
          type="button"
          className={`gender-btn ${value === opt ? 'active' : ''}`}
          aria-pressed={value === opt}
          onClick={() => onChange(opt)}
        >
          {opt}
        </button>
      ))}
    </div>
  );
}

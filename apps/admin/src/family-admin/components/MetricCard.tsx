import type { ReactNode } from 'react';

export function MetricCard({
  icon,
  label,
  value,
  hint,
  tone = 'jade',
}: {
  icon: ReactNode;
  label: string;
  value: ReactNode;
  hint: string;
  tone?: 'jade' | 'gold' | 'clay' | 'slate';
}) {
  return (
    <article className={`metric-card is-${tone}`}>
      <span className="metric-card__icon">{icon}</span>
      <small>{label}</small>
      <strong>{value}</strong>
      <p>{hint}</p>
    </article>
  );
}

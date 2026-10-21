import type { LucideIcon } from 'lucide-react';

type MetricCardProps = {
  label: string;
  value: number;
  unit: string;
  footnote: string;
  icon: LucideIcon;
  testId: string;
  attention?: boolean;
};

export function MetricCard({
  label,
  value,
  unit,
  footnote,
  icon: Icon,
  testId,
  attention = false,
}: MetricCardProps) {
  return (
    <div className={`stat-card ${attention && value > 0 ? 'stat-attention' : ''}`}>
      <div className="stat-label">
        {label}
        <Icon size={15} />
      </div>
      <div className="stat-value" data-testid={testId}>
        {value}
        <span className="stat-unit"> {unit}</span>
      </div>
      <div className="stat-foot">{footnote}</div>
    </div>
  );
}

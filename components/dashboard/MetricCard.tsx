import type { LucideIcon } from 'lucide-react';

type MetricCardProps = {
  label: string;
  value: number;
  unit: string;
  footnote: string;
  icon: LucideIcon;
  attention?: boolean;
};

export function MetricCard({
  label,
  value,
  unit,
  footnote,
  icon: Icon,
  attention = false,
}: MetricCardProps) {
  return (
    <div className={`stat-card ${attention && value > 0 ? 'stat-attention' : ''}`}>
      <div className="stat-label">
        <span>{label}</span>
        <Icon size={15} />
      </div>
      <div className="stat-value">
        {value}
        <span className="stat-unit"> {unit}</span>
      </div>
      <div className="stat-foot">{footnote}</div>
    </div>
  );
}

import type { LucideIcon } from 'lucide-react';

interface MetricCardProps {
  title: string;
  value: string | number;
  subtitle?: string;
  icon: LucideIcon;
  trend?: {
    value: number;
    positive: boolean;
  };
  variant?: 'default' | 'success' | 'warning' | 'error';
}

const variantStyles = {
  default: {
    bg: 'bg-white',
    icon: 'bg-neutral-100 text-neutral-600',
    border: 'border-neutral-200',
  },
  success: {
    bg: 'bg-white',
    icon: 'bg-green-50 text-green-600',
    border: 'border-green-100',
  },
  warning: {
    bg: 'bg-white',
    icon: 'bg-amber-50 text-amber-600',
    border: 'border-amber-100',
  },
  error: {
    bg: 'bg-white',
    icon: 'bg-red-50 text-red-600',
    border: 'border-red-100',
  },
};

export function MetricCard({
  title,
  value,
  subtitle,
  icon: Icon,
  trend,
  variant = 'default',
}: MetricCardProps) {
  const styles = variantStyles[variant];

  return (
    <div className={`${styles.bg} rounded-xl border ${styles.border} p-6 transition-shadow hover:shadow-sm`}>
      <div className="flex items-start justify-between">
        <div className="space-y-3">
          <p className="text-sm font-medium text-neutral-500">{title}</p>
          <div className="flex items-baseline gap-2">
            <p className="text-3xl font-semibold text-neutral-900 tracking-tight">
              {value}
            </p>
            {trend && (
              <span
                className={`text-sm font-medium ${
                  trend.positive ? 'text-green-600' : 'text-red-600'
                }`}
              >
                {trend.positive ? '+' : ''}{trend.value}%
              </span>
            )}
          </div>
          {subtitle && (
            <p className="text-sm text-neutral-500">{subtitle}</p>
          )}
        </div>
        <div className={`p-3 rounded-xl ${styles.icon}`}>
          <Icon className="w-6 h-6" />
        </div>
      </div>
    </div>
  );
}

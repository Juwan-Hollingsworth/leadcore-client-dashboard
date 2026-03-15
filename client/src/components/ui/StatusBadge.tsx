import type { LeadStatus } from '../../types';

interface StatusBadgeProps {
  status: LeadStatus;
}

const statusConfig: Record<LeadStatus, { label: string; className: string }> = {
  Qualifying: {
    label: 'Qualifying',
    className: 'bg-amber-50 text-amber-700 ring-amber-600/20',
  },
  Booked: {
    label: 'Booked',
    className: 'bg-green-50 text-green-700 ring-green-600/20',
  },
  Escalated: {
    label: 'Escalated',
    className: 'bg-red-50 text-red-700 ring-red-600/20',
  },
  DNC: {
    label: 'Do Not Contact',
    className: 'bg-neutral-100 text-neutral-600 ring-neutral-500/20',
  },
};

export function StatusBadge({ status }: StatusBadgeProps) {
  const config = statusConfig[status];

  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ring-1 ring-inset ${config.className}`}
    >
      {config.label}
    </span>
  );
}

import { Link } from 'react-router-dom';
import { ChevronRight } from 'lucide-react';
import type { Lead } from '../../types';
import { StatusBadge } from '../ui/StatusBadge';
import { formatRelativeTime } from '../../utils/formatters';

interface RecentLeadsProps {
  leads: Lead[];
}

export function RecentLeads({ leads }: RecentLeadsProps) {
  if (leads.length === 0) {
    return (
      <div className="px-6 py-12 text-center">
        <p className="text-neutral-500">No recent leads</p>
      </div>
    );
  }

  return (
    <div className="divide-y divide-neutral-100">
      {leads.map((lead) => (
        <Link
          key={lead.id}
          to={`/leads?selected=${lead.id}`}
          className="flex items-center justify-between px-6 py-4 hover:bg-neutral-50 transition-colors"
        >
          <div className="flex items-center gap-4 min-w-0">
            <div className="w-10 h-10 rounded-full bg-neutral-100 flex items-center justify-center flex-shrink-0">
              <span className="text-sm font-medium text-neutral-600">
                {lead.name.charAt(0)}
              </span>
            </div>
            <div className="min-w-0">
              <p className="text-sm font-medium text-neutral-900 truncate">
                {lead.name}
              </p>
              <p className="text-sm text-neutral-500 truncate">
                {lead.service_type}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-4">
            <div className="hidden sm:block text-right">
              <StatusBadge status={lead.status} />
              <p className="text-xs text-neutral-400 mt-1">
                {formatRelativeTime(lead.last_interaction)}
              </p>
            </div>
            <ChevronRight className="w-5 h-5 text-neutral-300" />
          </div>
        </Link>
      ))}

      <div className="px-6 py-3 bg-neutral-50">
        <Link
          to="/leads"
          className="text-sm font-medium text-neutral-600 hover:text-neutral-900 transition-colors"
        >
          View all leads
        </Link>
      </div>
    </div>
  );
}

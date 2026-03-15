import { Search, Filter } from 'lucide-react';
import type { LeadStatus } from '../../types';

interface LeadFiltersProps {
  searchQuery: string;
  onSearchChange: (query: string) => void;
  statusFilter: LeadStatus | 'all';
  onStatusChange: (status: LeadStatus | 'all') => void;
}

const statusOptions: { value: LeadStatus | 'all'; label: string }[] = [
  { value: 'all', label: 'All Status' },
  { value: 'Qualifying', label: 'Qualifying' },
  { value: 'Booked', label: 'Booked' },
  { value: 'Escalated', label: 'Escalated' },
  { value: 'DNC', label: 'Do Not Contact' },
];

export function LeadFilters({
  searchQuery,
  onSearchChange,
  statusFilter,
  onStatusChange,
}: LeadFiltersProps) {
  return (
    <div className="flex flex-col sm:flex-row gap-3 p-4 border-b border-neutral-200">
      <div className="relative flex-1">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-neutral-400" />
        <input
          type="text"
          placeholder="Search leads..."
          value={searchQuery}
          onChange={(e) => onSearchChange(e.target.value)}
          className="w-full pl-10 pr-4 py-2 text-sm border border-neutral-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-neutral-900 focus:border-transparent transition-shadow"
        />
      </div>

      <div className="relative">
        <Filter className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-neutral-400 pointer-events-none" />
        <select
          value={statusFilter}
          onChange={(e) => onStatusChange(e.target.value as LeadStatus | 'all')}
          className="w-full sm:w-auto pl-10 pr-8 py-2 text-sm border border-neutral-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-neutral-900 focus:border-transparent appearance-none bg-white cursor-pointer transition-shadow"
        >
          {statusOptions.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      </div>
    </div>
  );
}

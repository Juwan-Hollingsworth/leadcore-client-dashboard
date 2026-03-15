import { useState, useMemo, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useData } from '../context/DataContext';
import { LeadTable } from '../components/leads/LeadTable';
import { LeadFilters } from '../components/leads/LeadFilters';
import { ConversationSlideOver } from '../components/conversation/ConversationSlideOver';
import type { Lead, LeadStatus } from '../types';

export function Leads() {
  const { leads, getTranscripts } = useData();
  const [searchParams, setSearchParams] = useSearchParams();
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<LeadStatus | 'all'>('all');
  const [selectedLead, setSelectedLead] = useState<Lead | null>(null);

  useEffect(() => {
    const selectedId = searchParams.get('selected');
    if (selectedId) {
      const lead = leads.find(l => l.id === selectedId);
      if (lead) {
        setSelectedLead(lead);
      }
    }
  }, [searchParams, leads]);

  const filteredLeads = useMemo(() => {
    return leads.filter((lead) => {
      const matchesSearch =
        lead.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (lead.service_type?.toLowerCase().includes(searchQuery.toLowerCase()) ?? false) ||
        lead.phone.includes(searchQuery);

      const matchesStatus = statusFilter === 'all' || lead.status === statusFilter;

      return matchesSearch && matchesStatus;
    });
  }, [leads, searchQuery, statusFilter]);

  const handleSelectLead = (lead: Lead) => {
    setSelectedLead(lead);
    setSearchParams({ selected: lead.id });
  };

  const handleCloseSlideOver = () => {
    setSelectedLead(null);
    setSearchParams({});
  };

  const transcripts = selectedLead
    ? getTranscripts(selectedLead.id)
    : [];

  return (
    <div className="bg-white rounded-xl border border-neutral-200 overflow-hidden">
      <LeadFilters
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        statusFilter={statusFilter}
        onStatusChange={setStatusFilter}
      />

      <LeadTable leads={filteredLeads} onSelectLead={handleSelectLead} />

      <ConversationSlideOver
        isOpen={!!selectedLead}
        onClose={handleCloseSlideOver}
        lead={selectedLead}
        transcripts={transcripts}
      />
    </div>
  );
}

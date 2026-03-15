import { useState } from 'react';
import { X, Phone, MessageSquare, Code } from 'lucide-react';
import type { Lead, Transcript } from '../../types';
import { StatusBadge } from '../ui/StatusBadge';
import { ChatTranscript } from './ChatTranscript';
import { LogicLogs } from './LogicLogs';

interface ConversationSlideOverProps {
  isOpen: boolean;
  onClose: () => void;
  lead: Lead | null;
  transcripts: Transcript[];
}

type Tab = 'transcript' | 'logs';

export function ConversationSlideOver({
  isOpen,
  onClose,
  lead,
  transcripts,
}: ConversationSlideOverProps) {
  const [activeTab, setActiveTab] = useState<Tab>('transcript');

  if (!lead) return null;

  return (
    <>
      {isOpen && (
        <div
          className="fixed inset-0 bg-black/20 backdrop-blur-sm z-40"
          onClick={onClose}
        />
      )}

      <div
        className={`
          fixed top-0 right-0 z-50 h-full w-full max-w-lg bg-white shadow-2xl
          transform transition-transform duration-300 ease-out
          ${isOpen ? 'translate-x-0' : 'translate-x-full'}
        `}
      >
        <div className="flex flex-col h-full">
          <div className="flex items-center justify-between px-6 py-4 border-b border-neutral-200">
            <div className="min-w-0">
              <h2 className="text-lg font-semibold text-neutral-900 truncate">
                {lead.name}
              </h2>
              <div className="flex items-center gap-2 mt-1">
                <StatusBadge status={lead.status} />
                <span className="text-sm text-neutral-500">{lead.service_type}</span>
              </div>
            </div>
            <button
              onClick={onClose}
              className="p-2 rounded-lg hover:bg-neutral-100 transition-colors"
            >
              <X className="w-5 h-5 text-neutral-500" />
            </button>
          </div>

          <div className="px-6 py-3 border-b border-neutral-200 bg-neutral-50">
            <div className="flex flex-wrap gap-4 text-sm">
              <a
                href={`tel:${lead.phone}`}
                className="flex items-center gap-1.5 text-neutral-600 hover:text-neutral-900 transition-colors"
              >
                <Phone className="w-4 h-4" />
                {lead.phone}
              </a>
              {lead.booking_link && (
                <a
                  href={lead.booking_link}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-1.5 text-blue-600 hover:text-blue-800 transition-colors"
                >
                  View Booking
                </a>
              )}
            </div>
          </div>

          <div className="flex border-b border-neutral-200">
            <button
              onClick={() => setActiveTab('transcript')}
              className={`flex-1 flex items-center justify-center gap-2 px-4 py-3 text-sm font-medium transition-colors ${
                activeTab === 'transcript'
                  ? 'text-neutral-900 border-b-2 border-neutral-900'
                  : 'text-neutral-500 hover:text-neutral-700'
              }`}
            >
              <MessageSquare className="w-4 h-4" />
              Transcript
            </button>
            <button
              onClick={() => setActiveTab('logs')}
              className={`flex-1 flex items-center justify-center gap-2 px-4 py-3 text-sm font-medium transition-colors ${
                activeTab === 'logs'
                  ? 'text-neutral-900 border-b-2 border-neutral-900'
                  : 'text-neutral-500 hover:text-neutral-700'
              }`}
            >
              <Code className="w-4 h-4" />
              Logic Logs
            </button>
          </div>

          <div className="flex-1 overflow-y-auto scrollbar-thin">
            {activeTab === 'transcript' ? (
              <ChatTranscript transcripts={transcripts} />
            ) : (
              <LogicLogs transcripts={transcripts} />
            )}
          </div>
        </div>
      </div>
    </>
  );
}

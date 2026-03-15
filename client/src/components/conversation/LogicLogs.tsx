import { ChevronDown, ChevronRight, Gauge, Target, AlertCircle, Calendar } from 'lucide-react';
import { useState } from 'react';
import type { Transcript } from '../../types';
import { formatTime } from '../../utils/formatters';

interface LogicLogsProps {
  transcripts: Transcript[];
}

export function LogicLogs({ transcripts }: LogicLogsProps) {
  const aiTranscripts = transcripts.filter(
    (t) => (t.sender === 'ai' || t.sender === 'system') && t.metadata?.intentDetected
  );

  if (aiTranscripts.length === 0) {
    return (
      <div className="flex items-center justify-center h-full text-neutral-500">
        No AI response logs available
      </div>
    );
  }

  return (
    <div className="p-4 space-y-3">
      {aiTranscripts.map((transcript) => (
        <LogEntry key={transcript.id} transcript={transcript} />
      ))}
    </div>
  );
}

function LogEntry({ transcript }: { transcript: Transcript }) {
  const [isExpanded, setIsExpanded] = useState(false);
  const { metadata } = transcript;

  if (!metadata?.intentDetected) return null;

  const confidenceScore = metadata.confidenceScore ?? 0;

  const confidenceColor =
    confidenceScore >= 0.9
      ? 'text-green-600'
      : confidenceScore >= 0.7
      ? 'text-amber-600'
      : 'text-red-600';

  const confidenceBg =
    confidenceScore >= 0.9
      ? 'bg-green-50'
      : confidenceScore >= 0.7
      ? 'bg-amber-50'
      : 'bg-red-50';

  return (
    <div className="border border-neutral-200 rounded-lg overflow-hidden">
      <button
        onClick={() => setIsExpanded(!isExpanded)}
        className="w-full flex items-center justify-between px-4 py-3 text-left hover:bg-neutral-50 transition-colors"
      >
        <div className="flex items-center gap-3 min-w-0">
          <div className={`p-1.5 rounded-md ${confidenceBg}`}>
            <Gauge className={`w-4 h-4 ${confidenceColor}`} />
          </div>
          <div className="min-w-0">
            <p className="text-sm font-medium text-neutral-900 truncate">
              {metadata.intentDetected.replace(/_/g, ' ').toUpperCase()}
            </p>
            <p className="text-xs text-neutral-500">
              {formatTime(transcript.created_at)}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <span className={`text-sm font-mono font-medium ${confidenceColor}`}>
            {(confidenceScore * 100).toFixed(0)}%
          </span>
          {isExpanded ? (
            <ChevronDown className="w-4 h-4 text-neutral-400" />
          ) : (
            <ChevronRight className="w-4 h-4 text-neutral-400" />
          )}
        </div>
      </button>

      {isExpanded && (
        <div className="px-4 pb-4 pt-2 border-t border-neutral-100 space-y-3">
          <div className="flex items-start gap-2">
            <Target className="w-4 h-4 text-neutral-400 mt-0.5" />
            <div>
              <p className="text-xs font-medium text-neutral-500 uppercase">Intent</p>
              <p className="text-sm text-neutral-900">{metadata.intentDetected}</p>
            </div>
          </div>

          {metadata.escalationReason && (
            <div className="flex items-start gap-2">
              <AlertCircle className="w-4 h-4 text-red-400 mt-0.5" />
              <div>
                <p className="text-xs font-medium text-neutral-500 uppercase">Escalation Reason</p>
                <p className="text-sm text-red-600">{metadata.escalationReason}</p>
              </div>
            </div>
          )}

          {metadata.suggestedSlots && metadata.suggestedSlots.length > 0 && (
            <div className="flex items-start gap-2">
              <Calendar className="w-4 h-4 text-neutral-400 mt-0.5" />
              <div>
                <p className="text-xs font-medium text-neutral-500 uppercase">Suggested Slots</p>
                <div className="flex flex-wrap gap-1 mt-1">
                  {metadata.suggestedSlots.map((slot, i) => (
                    <span
                      key={i}
                      className="px-2 py-0.5 text-xs bg-blue-50 text-blue-700 rounded"
                    >
                      {new Date(slot).toLocaleString()}
                    </span>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

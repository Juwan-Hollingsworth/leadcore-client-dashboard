import { User, Bot, AlertTriangle } from 'lucide-react';
import type { Transcript } from '../../types';
import { formatTime } from '../../utils/formatters';

interface ChatTranscriptProps {
  transcripts: Transcript[];
}

export function ChatTranscript({ transcripts }: ChatTranscriptProps) {
  if (transcripts.length === 0) {
    return (
      <div className="flex items-center justify-center h-full text-neutral-500">
        No messages yet
      </div>
    );
  }

  return (
    <div className="p-4 space-y-4">
      {transcripts.map((transcript) => (
        <MessageBubble key={transcript.id} transcript={transcript} />
      ))}
    </div>
  );
}

function MessageBubble({ transcript }: { transcript: Transcript }) {
  const isLead = transcript.sender === 'lead';
  const isSystem = transcript.sender === 'system';

  if (isSystem) {
    return (
      <div className="flex justify-center">
        <div className="flex items-center gap-2 px-4 py-2 bg-red-50 border border-red-100 rounded-lg">
          <AlertTriangle className="w-4 h-4 text-red-500" />
          <span className="text-sm text-red-700">{transcript.message}</span>
        </div>
      </div>
    );
  }

  return (
    <div className={`flex gap-3 ${isLead ? 'flex-row' : 'flex-row-reverse'}`}>
      <div
        className={`w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0 ${
          isLead ? 'bg-neutral-100' : 'bg-blue-100'
        }`}
      >
        {isLead ? (
          <User className="w-4 h-4 text-neutral-600" />
        ) : (
          <Bot className="w-4 h-4 text-blue-600" />
        )}
      </div>

      <div className={`max-w-[75%] ${isLead ? '' : 'text-right'}`}>
        <div
          className={`inline-block px-4 py-2.5 rounded-2xl ${
            isLead
              ? 'bg-neutral-100 text-neutral-900 rounded-tl-sm'
              : 'bg-blue-500 text-white rounded-tr-sm'
          }`}
        >
          <p className="text-sm leading-relaxed">{transcript.message}</p>
        </div>
        <p className={`text-xs text-neutral-400 mt-1 ${isLead ? '' : 'text-right'}`}>
          {formatTime(transcript.created_at)}
        </p>
      </div>
    </div>
  );
}

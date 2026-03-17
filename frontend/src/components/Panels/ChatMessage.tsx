import { useState } from 'react';
import type { ChatMessage as ChatMessageType } from '../../stores/builderChatStore';

function timeAgo(ts: number): string {
  const diff = Date.now() - ts;
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return 'now';
  if (mins < 60) return `${mins}m`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h`;
  return `${Math.floor(hours / 24)}d`;
}

function summarizeOp(op: { tool: string; params: Record<string, unknown> }): { icon: string; text: string } {
  switch (op.tool) {
    case 'add_node':
      return { icon: '+', text: `Add ${op.params.type} node "${op.params.label}"` };
    case 'delete_node':
      return { icon: '−', text: `Delete node "${op.params.node_id}"` };
    case 'connect_nodes':
      return { icon: '→', text: `Connect "${op.params.source_id}" → "${op.params.target_id}"` };
    case 'update_node_config':
      return { icon: '⚙', text: `Update config on "${op.params.node_id}"` };
    case 'update_node_label':
      return { icon: '✏', text: `Rename "${op.params.node_id}" to "${op.params.label}"` };
    case 'remove_edge':
      return { icon: '✕', text: `Remove edge "${op.params.source_id}" → "${op.params.target_id}"` };
    default:
      return { icon: '?', text: `${op.tool}(${JSON.stringify(op.params)})` };
  }
}

interface Props {
  message: ChatMessageType;
  onApprove: () => void;
  onReject: () => void;
}

export function ChatMessageComponent({ message, onApprove, onReject }: Props) {
  const [showOps, setShowOps] = useState(true);
  const isUser = message.role === 'user';

  return (
    <div className={`flex ${isUser ? 'justify-end' : 'justify-start'} mb-2 animate-slideUp`}>
      <div
        className={`max-w-[85%] rounded-xl px-3.5 py-2.5 text-sm ${
          isUser
            ? 'bg-violet-600/30 text-white rounded-br-sm'
            : 'bg-slate-700 text-slate-200 rounded-bl-sm'
        }`}
      >
        {/* Message text */}
        {message.content && (
          <div className="whitespace-pre-wrap break-words">{message.content}</div>
        )}

        {/* Operations section */}
        {message.operations && message.operations.length > 0 && (
          <div className="mt-2.5 border-t border-slate-600/50 pt-2">
            <button
              onClick={() => setShowOps(!showOps)}
              className="text-xs text-slate-400 hover:text-slate-300 mb-1.5 flex items-center gap-1 transition-colors"
            >
              <svg
                width="10" height="10" viewBox="0 0 10 10" fill="currentColor"
                className={`transition-transform duration-150 ${showOps ? 'rotate-90' : ''}`}
              >
                <path d="M3 1l4 4-4 4z" />
              </svg>
              {message.operations.length} operation{message.operations.length !== 1 ? 's' : ''}
            </button>

            {showOps && (
              <div className="space-y-0.5 mb-2.5">
                {message.operations.map((op, i) => {
                  const { icon, text } = summarizeOp(op);
                  return (
                    <div key={i} className="flex items-start gap-1.5 text-xs text-slate-400 font-mono pl-1">
                      <span className="text-slate-500 w-3 text-center shrink-0">{icon}</span>
                      <span>{text}</span>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Action buttons */}
            {message.status === 'pending' && (
              <div className="flex gap-2 mt-2">
                <button
                  onClick={onApprove}
                  className="px-3.5 py-1.5 rounded-lg text-xs bg-green-600 hover:bg-green-500 text-white font-medium transition-colors"
                >
                  Approve
                </button>
                <button
                  onClick={onReject}
                  className="px-3.5 py-1.5 rounded-lg text-xs bg-slate-600 hover:bg-red-600/80 text-slate-300 hover:text-white font-medium transition-colors"
                >
                  Reject
                </button>
              </div>
            )}

            {message.status === 'applied' && (
              <div className="text-xs text-green-400 mt-1.5 flex items-center gap-1">
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3"><path d="M5 13l4 4L19 7" /></svg>
                Applied
              </div>
            )}

            {message.status === 'rejected' && (
              <div className="text-xs text-red-400 mt-1.5 flex items-center gap-1">
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3"><path d="M18 6L6 18M6 6l12 12" /></svg>
                Rejected
              </div>
            )}
          </div>
        )}

        {/* Timestamp */}
        <div className={`text-[10px] mt-1.5 ${isUser ? 'text-violet-300/50' : 'text-slate-500'}`}>
          {timeAgo(message.timestamp)}
        </div>
      </div>
    </div>
  );
}

import { useState, useRef, useEffect, useCallback } from 'react';
import { useBuilderChatStore } from '../../stores/builderChatStore';
import { ChatMessageComponent } from './ChatMessage';
import { ExecutionPanel } from './ExecutionPanel';

interface BuilderPanelProps {
  height: number;
}

export function BuilderPanel({ height }: BuilderPanelProps) {
  const [activeTab, setActiveTab] = useState<'chat' | 'run'>('chat');
  const [input, setInput] = useState('');
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const { messages, isLoading, sendMessage, approveOperations, rejectOperations, clearChat } =
    useBuilderChatStore();

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const autoResize = useCallback(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = Math.min(el.scrollHeight, 120) + 'px';
  }, []);

  useEffect(() => { autoResize(); }, [input, autoResize]);

  const handleSend = () => {
    const text = input.trim();
    if (!text || isLoading) return;
    setInput('');
    if (textareaRef.current) textareaRef.current.style.height = 'auto';
    sendMessage(text);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  return (
    <div className="bg-slate-800 border-t border-slate-700 flex flex-col overflow-hidden" style={{ height }}>
      {/* Tab bar */}
      <div className="flex items-center gap-0 border-b border-slate-700 shrink-0">
        <button
          onClick={() => setActiveTab('chat')}
          className={`px-4 py-2 text-xs font-medium transition-colors ${
            activeTab === 'chat'
              ? 'text-violet-400 border-b-2 border-violet-400 bg-slate-800'
              : 'text-slate-400 hover:text-slate-300 hover:bg-slate-750'
          }`}
        >
          Chat
        </button>
        <button
          onClick={() => setActiveTab('run')}
          className={`px-4 py-2 text-xs font-medium transition-colors ${
            activeTab === 'run'
              ? 'text-violet-400 border-b-2 border-violet-400 bg-slate-800'
              : 'text-slate-400 hover:text-slate-300 hover:bg-slate-750'
          }`}
        >
          Run
        </button>
        {activeTab === 'chat' && messages.length > 0 && (
          <button
            onClick={clearChat}
            className="ml-auto mr-3 text-[10px] text-slate-500 hover:text-slate-300 transition-colors"
          >
            Clear
          </button>
        )}
      </div>

      {/* Run tab */}
      {activeTab === 'run' && <ExecutionPanel />}

      {/* Chat tab */}
      {activeTab === 'chat' && (
        <div className="flex flex-col flex-1 min-h-0">
          {/* Messages area */}
          <div className="flex-1 overflow-y-auto p-3 space-y-1 min-h-0">
            {messages.length === 0 && (
              <div className="text-center py-8 animate-fadeIn">
                <p className="text-sm text-slate-400">Describe what you want to build or change.</p>
                <p className="text-xs text-slate-500 mt-1">
                  e.g., "Make an agent that researches a topic and writes a summary"
                </p>
              </div>
            )}
            {messages.map((msg) => (
              <ChatMessageComponent
                key={msg.id}
                message={msg}
                onApprove={() => approveOperations(msg.id)}
                onReject={() => rejectOperations(msg.id)}
              />
            ))}
            {isLoading && (
              <div className="flex justify-start mb-2 animate-slideUp">
                <div className="bg-slate-700 rounded-lg px-3 py-2 text-sm text-slate-400 flex items-center gap-2">
                  <svg className="animate-spin w-3.5 h-3.5 text-violet-400" viewBox="0 0 24 24" fill="none">
                    <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="3" className="opacity-30" />
                    <path d="M12 2a10 10 0 0 1 10 10" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
                  </svg>
                  Thinking...
                </div>
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>

          {/* Input area */}
          <div className="flex gap-2 p-3 pt-2 border-t border-slate-700 shrink-0">
            <textarea
              ref={textareaRef}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Describe what to build or change..."
              rows={1}
              className="flex-1 bg-slate-700 border border-slate-600 rounded-lg px-3 py-2 text-sm text-white resize-none placeholder-slate-400 focus:outline-none focus:border-violet-500 focus:ring-1 focus:ring-violet-500 transition-colors"
              disabled={isLoading}
            />
            <button
              onClick={handleSend}
              disabled={!input.trim() || isLoading}
              className="px-4 py-2 rounded-lg bg-violet-600 hover:bg-violet-500 disabled:opacity-40 disabled:cursor-not-allowed text-sm font-medium shrink-0 transition-colors"
              title="Send (Enter)"
            >
              Send
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

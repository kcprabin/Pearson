import React, { useState, useRef, useEffect } from 'react';
import {
  Plus,
  Send,
  Sparkles,
  PanelRight,
  MessageSquare,
  User,
} from 'lucide-react';
import { PromptChips } from './PromptChips';
import { ContextPanel } from './ContextPanel';
import type { AdminChatSession } from '../../types/dashboard';

interface AdminChatProps {
  sessions: AdminChatSession[];
  activeSession: AdminChatSession;
  activeSessionId: string;
  isSending: boolean;
  onSelectSession: (id: string) => void;
  onNewSession: () => void;
  onSendMessage: (message: string) => Promise<void>;
}

function renderInlineFormatting(text: string): React.ReactNode[] {
  const parts = text.split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
  return parts.map((part, idx) => {
    if (part.startsWith('**') && part.endsWith('**')) {
      return (
        <strong key={idx} className="font-semibold text-zinc-900 dark:text-zinc-100">
          {part.slice(2, -2)}
        </strong>
      );
    }
    if (part.startsWith('`') && part.endsWith('`')) {
      return (
        <code
          key={idx}
          className="rounded bg-zinc-200/70 px-1 py-0.5 font-['DM_Mono'] text-[11px] text-violet-700 dark:bg-zinc-800 dark:text-violet-300"
        >
          {part.slice(1, -1)}
        </code>
      );
    }
    return part;
  });
}

function MarkdownContent({ content }: { content: string }) {
  const lines = content.split('\n');
  const blocks: React.ReactNode[] = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];

    // Markdown table detection
    if (
      line.trim().startsWith('|') &&
      i + 1 < lines.length &&
      lines[i + 1].trim().startsWith('|') &&
      lines[i + 1].includes('---')
    ) {
      const headerCells = line
        .split('|')
        .map((c) => c.trim())
        .filter(Boolean);
      i += 2; // skip header + separator
      const rows: string[][] = [];
      while (i < lines.length && lines[i].trim().startsWith('|')) {
        rows.push(
          lines[i]
            .split('|')
            .map((c) => c.trim())
            .filter(Boolean),
        );
        i++;
      }

      blocks.push(
        <div
          key={`tbl-${i}`}
          className="my-2.5 overflow-x-auto rounded-lg border border-zinc-200 dark:border-zinc-700"
        >
          <table className="w-full border-collapse text-left text-xs">
            <thead className="bg-zinc-100/80 dark:bg-zinc-800/80">
              <tr>
                {headerCells.map((h, idx) => (
                  <th
                    key={idx}
                    className="border-b border-zinc-200 px-3 py-2 font-semibold text-zinc-800 dark:border-zinc-700 dark:text-zinc-200"
                  >
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((row, rIdx) => (
                <tr
                  key={rIdx}
                  className="border-b border-zinc-100 last:border-0 dark:border-zinc-800"
                >
                  {row.map((cell, cIdx) => (
                    <td
                      key={cIdx}
                      className="px-3 py-2 text-zinc-700 dark:text-zinc-300"
                    >
                      {renderInlineFormatting(cell)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>,
      );
      continue;
    }

    if (line.startsWith('### ')) {
      blocks.push(
        <h4
          key={`h3-${i}`}
          className="mt-2 mb-1 font-['Space_Grotesk'] text-sm font-semibold text-zinc-900 dark:text-zinc-100"
        >
          {renderInlineFormatting(line.slice(4))}
        </h4>,
      );
    } else if (line.trim().startsWith('- ')) {
      blocks.push(
        <li key={`li-${i}`} className="ml-4 list-disc text-xs leading-relaxed">
          {renderInlineFormatting(line.trim().slice(2))}
        </li>,
      );
    } else if (line.trim() === '') {
      blocks.push(<div key={`sp-${i}`} className="h-1.5" />);
    } else {
      blocks.push(
        <p key={`p-${i}`} className="text-xs leading-relaxed">
          {renderInlineFormatting(line)}
        </p>,
      );
    }
    i++;
  }

  return <div className="space-y-1">{blocks}</div>;
}

export const AdminChat: React.FC<AdminChatProps> = ({
  sessions,
  activeSession,
  activeSessionId,
  isSending,
  onSelectSession,
  onNewSession,
  onSendMessage,
}) => {
  const [input, setInput] = useState('');
  const [contextOpen, setContextOpen] = useState(true);
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [activeSession?.messages.length, isSending]);

  const handleSubmit = async () => {
    const trimmed = input.trim();
    if (!trimmed || isSending) return;
    setInput('');
    await onSendMessage(trimmed);
  };

  return (
    <div className="flex min-h-[calc(100vh-8.5rem)] flex-col overflow-hidden rounded-xl border border-zinc-200 bg-white shadow-2xs dark:border-zinc-800 dark:bg-zinc-900 lg:flex-row">
      {/* Left Session Drawer (250px) */}
      <aside className="flex w-full shrink-0 flex-col border-b border-zinc-200 bg-zinc-50/60 p-3 dark:border-zinc-800 dark:bg-zinc-950/50 lg:w-[250px] lg:border-b-0 lg:border-r">
        <button
          type="button"
          onClick={onNewSession}
          className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-violet-500 px-3 py-2 text-xs font-semibold text-white shadow-2xs transition hover:bg-violet-600"
        >
          <Plus size={14} />
          <span>New Chat</span>
        </button>

        <p className="mt-4 px-2 font-['DM_Mono'] text-[10px] font-medium uppercase tracking-wider text-zinc-400">
          Sessions
        </p>

        <div className="mt-2 flex flex-1 gap-1.5 overflow-x-auto lg:flex-col lg:overflow-y-auto">
          {sessions.map((session) => {
            const active = session.id === activeSessionId;
            return (
              <button
                key={session.id}
                type="button"
                onClick={() => onSelectSession(session.id)}
                className={`flex shrink-0 items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs transition lg:w-full ${
                  active
                    ? 'bg-violet-500/10 font-semibold text-violet-700 dark:bg-violet-500/15 dark:text-violet-300'
                    : 'text-zinc-600 hover:bg-zinc-200/60 dark:text-zinc-400 dark:hover:bg-zinc-800/70'
                }`}
              >
                <MessageSquare size={13} className="shrink-0" />
                <span className="truncate">{session.title}</span>
              </button>
            );
          })}
        </div>
      </aside>

      {/* Center Chat Canvas */}
      <div className="flex min-w-0 flex-1 flex-col">
        <div className="flex items-center justify-between border-b border-zinc-200 px-4 py-3 dark:border-zinc-800">
          <div className="flex items-center gap-2.5">
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-violet-500/15 text-violet-500">
              <Sparkles size={15} />
            </span>
            <div>
              <h2 className="font-['Space_Grotesk'] text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                Pearson Admin Copilot
              </h2>
              <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                LangGraph Operations &amp; pgvector Audit Agent
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setContextOpen((prev) => !prev)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 px-2.5 py-1.5 text-xs font-medium text-zinc-600 transition hover:bg-zinc-100 dark:border-zinc-800 dark:text-zinc-300 dark:hover:bg-zinc-800"
          >
            <PanelRight size={14} />
            <span className="hidden sm:inline">
              {contextOpen ? 'Hide Tools' : 'Show Tools'}
            </span>
          </button>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto p-4 sm:p-5">
          {activeSession?.messages.map((msg) => {
            const isAdmin = msg.role === 'admin';
            return (
              <div
                key={msg.id}
                className={`flex gap-3 ${isAdmin ? 'justify-end' : 'justify-start'}`}
              >
                {!isAdmin && (
                  <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-violet-500/15 text-violet-500">
                    <Sparkles size={14} />
                  </div>
                )}

                <div
                  className={`max-w-[85%] rounded-xl px-4 py-3 sm:max-w-[75%] ${
                    isAdmin
                      ? 'bg-emerald-500/10 text-zinc-900 ring-1 ring-emerald-500/20 dark:bg-emerald-500/15 dark:text-zinc-100'
                      : 'border-l-2 border-violet-500 bg-zinc-50 text-zinc-700 ring-1 ring-zinc-200 dark:bg-zinc-950/70 dark:text-zinc-300 dark:ring-zinc-800'
                  }`}
                >
                  {isAdmin ? (
                    <p className="whitespace-pre-wrap text-xs leading-relaxed">
                      {msg.content}
                    </p>
                  ) : (
                    <MarkdownContent content={msg.content} />
                  )}

                  {!isAdmin && msg.toolsUsed && msg.toolsUsed.length > 0 && (
                    <div className="mt-2.5 flex flex-wrap gap-1.5 border-t border-zinc-200/70 pt-2 dark:border-zinc-800">
                      {msg.toolsUsed.map((tool) => (
                        <span
                          key={tool}
                          className="rounded bg-violet-500/10 px-1.5 py-0.5 font-['DM_Mono'] text-[10px] text-violet-600 dark:text-violet-400"
                        >
                          {tool}
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                {isAdmin && (
                  <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-zinc-200 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300">
                    <User size={14} />
                  </div>
                )}
              </div>
            );
          })}

          {isSending && (
            <div className="flex gap-3">
              <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-violet-500/15 text-violet-500">
                <Sparkles size={14} className="animate-spin" />
              </div>
              <div className="w-64 space-y-2 rounded-xl border-l-2 border-violet-500 bg-zinc-50 p-3.5 ring-1 ring-zinc-200 dark:bg-zinc-950/70 dark:ring-zinc-800">
                <div className="h-3 w-3/4 animate-pulse rounded bg-zinc-200 dark:bg-zinc-800" />
                <div className="h-3 w-full animate-pulse rounded bg-zinc-200 dark:bg-zinc-800" />
                <div className="h-3 w-1/2 animate-pulse rounded bg-zinc-200 dark:bg-zinc-800" />
              </div>
            </div>
          )}

          <div ref={bottomRef} />
        </div>

        {/* Starter Chips & Composer */}
        <div className="border-t border-zinc-200 bg-zinc-50/50 p-4 dark:border-zinc-800 dark:bg-zinc-950/40">
          <PromptChips
            disabled={isSending}
            onSelectPrompt={(prompt) => void onSendMessage(prompt)}
          />

          <div className="mt-3 flex items-end gap-2 rounded-xl border border-zinc-200 bg-white p-2 focus-within:border-violet-500 focus-within:ring-2 focus-within:ring-violet-500/20 dark:border-zinc-800 dark:bg-zinc-900">
            <textarea
              rows={2}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  void handleSubmit();
                }
              }}
              placeholder="Ask Pearson Copilot about orders, revenue, or pgvector menu index… (Enter to send, Shift+Enter for newline)"
              className="max-h-32 flex-1 resize-none bg-transparent px-2 py-1 text-xs text-zinc-900 placeholder-zinc-400 outline-none dark:text-zinc-100"
            />
            <button
              type="button"
              disabled={!input.trim() || isSending}
              onClick={() => void handleSubmit()}
              aria-label="Send message"
              className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-violet-500 text-white transition hover:bg-violet-600 disabled:opacity-40"
            >
              <Send size={14} />
            </button>
          </div>
        </div>
      </div>

      {/* Right Context Drawer (260px, toggleable) */}
      <ContextPanel open={contextOpen} onClose={() => setContextOpen(false)} />
    </div>
  );
};

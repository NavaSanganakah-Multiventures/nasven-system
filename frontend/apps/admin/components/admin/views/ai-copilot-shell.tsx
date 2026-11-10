'use client';

/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * AI Copilot — layout parts (sidebar, header, empty state, typing, input)
 *
 * Presentational only: every piece receives data and callbacks, so the view
 * file keeps the state machine and this file keeps the markup.
 */

import React from 'react';
import { Bot, Send, Plus, Trash2, Sparkles, MessageSquare, Zap } from 'lucide-react';
import type { CopilotConversation } from './ai-copilot.types';

export function ConversationsSidebar({
  conversations,
  activeConvId,
  onSelect,
  onDelete,
  onNewChat,
}: {
  conversations: CopilotConversation[];
  activeConvId: string | null;
  onSelect: (id: string) => void;
  onDelete: (id: string, e: React.MouseEvent) => void;
  onNewChat: () => void;
}) {
  return (
    <div className="w-64 border-r border-slate-800/80 bg-slate-900/60 flex flex-col shrink-0">
      <div className="p-3 border-b border-slate-800">
        <button
          onClick={onNewChat}
          className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-xl bg-gradient-to-r from-amber-500 to-orange-600 hover:from-amber-400 hover:to-orange-500 text-slate-950 font-bold text-xs shadow-md transition-all cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>New Chat</span>
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-2 space-y-1">
        <div className="px-2 py-1 text-[10px] font-mono text-slate-400 uppercase tracking-wider">
          Recent Sessions
        </div>
        {conversations.map((c) => (
          <div
            key={c.id}
            onClick={() => onSelect(c.id)}
            className={`group flex items-center justify-between p-2.5 rounded-lg text-xs cursor-pointer transition-colors ${
              activeConvId === c.id
                ? 'bg-amber-500/10 text-amber-400 border border-amber-500/30'
                : 'text-slate-300 hover:bg-slate-800/60'
            }`}
          >
            <div className="flex items-center gap-2 truncate pr-2">
              <MessageSquare className="w-3.5 h-3.5 shrink-0 text-slate-400 group-hover:text-amber-400" />
              <span className="truncate">{c.title}</span>
            </div>
            <button
              onClick={(e) => onDelete(c.id, e)}
              className="opacity-0 group-hover:opacity-100 hover:text-rose-400 transition-opacity p-1"
              title="Delete Session"
            >
              <Trash2 className="w-3 h-3" />
            </button>
          </div>
        ))}
        {conversations.length === 0 && (
          <div className="p-4 text-center text-slate-500 text-xs">No saved chats yet</div>
        )}
      </div>
    </div>
  );
}

export function ChatHeader() {
  return (
    <div className="h-14 px-6 border-b border-slate-800/80 flex items-center justify-between bg-slate-900/40">
      <div className="flex items-center gap-3">
        <div className="w-8 h-8 rounded-lg bg-gradient-to-tr from-amber-500 to-amber-600 flex items-center justify-center text-slate-950 shadow-md">
          <Bot className="w-4 h-4" />
        </div>
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-sm font-bold text-slate-100 font-serif">NASVEN AI Staff Copilot</h2>
            <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 font-mono border border-emerald-500/20">
              Rule 14 Sovereign Engine
            </span>
          </div>
          <p className="text-[10px] text-slate-400 font-mono">
            Conversational Operations across LMS, Books, CRM, Desk & Telephony
          </p>
        </div>
      </div>
    </div>
  );
}

export function EmptyState({
  prompts,
  onPick,
}: {
  prompts: Array<{ label: string; prompt: string }>;
  onPick: (prompt: string) => void;
}) {
  return (
    <div className="max-w-2xl mx-auto py-12 text-center space-y-4">
      <div className="w-12 h-12 rounded-2xl bg-amber-500/10 border border-amber-500/20 text-amber-400 flex items-center justify-center mx-auto">
        <Sparkles className="w-6 h-6" />
      </div>
      <h3 className="text-base font-bold text-slate-100 font-serif">
        Aapka Samprabhu (Sovereign) AI Staff Taiyyar Hai
      </h3>
      <p className="text-xs text-slate-400 leading-relaxed">
        Aap ordinary Hindi ya English me baat karke reports nikal sakte hain, ticket triage kar sakte
        hain, ya naye swa-chalan (automation) niyam bana sakte hain jo 24x7 backend me chalenge.
      </p>

      <div className="pt-4 flex flex-wrap gap-2 justify-center">
        {prompts.map((qp, i) => (
          <button
            key={i}
            onClick={() => onPick(qp.prompt)}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-800 bg-slate-900/60 hover:border-amber-500/40 hover:bg-slate-900 text-xs text-slate-300 transition-colors cursor-pointer"
          >
            <Zap className="w-3 h-3 text-amber-400" />
            <span>{qp.label}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

export function TypingIndicator() {
  return (
    <div className="flex gap-3 max-w-xl mr-auto">
      <div className="w-7 h-7 rounded-lg bg-amber-500/20 text-amber-400 border border-amber-500/30 flex items-center justify-center shrink-0">
        <Bot className="w-4 h-4 animate-spin" />
      </div>
      <div className="p-3 rounded-2xl rounded-tl-none bg-slate-900 border border-slate-800 text-xs text-slate-400 font-mono">
        AI Staff is analyzing and querying cross-module mesh...
      </div>
    </div>
  );
}

export function ChatInput({
  value,
  onChange,
  onSubmit,
  disabled,
}: {
  value: string;
  onChange: (value: string) => void;
  onSubmit: () => void;
  disabled: boolean;
}) {
  return (
    <div className="p-4 border-t border-slate-800/80 bg-slate-900/60">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          onSubmit();
        }}
        className="flex items-center gap-2 max-w-3xl mx-auto"
      >
        <input
          type="text"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder="Ask anything or set a policy (e.g. 'Overdue bills dikhao' ya 'Har Somwar reminder bhejo')..."
          className="flex-1 px-4 py-3 rounded-xl border border-slate-700 bg-slate-950 text-slate-100 text-xs placeholder:text-slate-500 focus:outline-none focus:border-amber-500 shadow-inner"
        />
        <button
          type="submit"
          disabled={disabled || !value.trim()}
          className="px-4 py-3 rounded-xl bg-gradient-to-r from-amber-500 to-orange-600 hover:from-amber-400 hover:to-orange-500 text-slate-950 font-bold text-xs shadow-md transition-all disabled:opacity-50 cursor-pointer flex items-center gap-1.5"
        >
          <Send className="w-3.5 h-3.5" />
          <span>Send</span>
        </button>
      </form>
    </div>
  );
}

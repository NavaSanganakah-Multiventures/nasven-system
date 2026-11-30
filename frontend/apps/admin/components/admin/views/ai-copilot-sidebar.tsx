'use client';

import React from 'react';
import { Plus, Trash2, MessageSquare } from 'lucide-react';
import type { AiCopilotConversation } from '../../../lib/ai-staff-api';

interface AiCopilotSidebarProps {
  conversations: AiCopilotConversation[];
  activeConvId: string | null;
  onNewChat: () => void;
  onSelectConversation: (convId: string) => void;
  onDeleteConversation: (convId: string, e: React.MouseEvent) => void;
}

export function AiCopilotSidebar({
  conversations,
  activeConvId,
  onNewChat,
  onSelectConversation,
  onDeleteConversation,
}: AiCopilotSidebarProps) {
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
            onClick={() => onSelectConversation(c.id)}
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
              onClick={(e) => onDeleteConversation(c.id, e)}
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

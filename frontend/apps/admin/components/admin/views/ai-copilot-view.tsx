'use client';

import React, { useState, useEffect, useRef } from 'react';
import { Bot, Send, Sparkles, Zap } from 'lucide-react';
import {
  aiStaffApi,
  COPILOT_QUICK_PROMPTS,
  type AiCopilotConversation,
  type AiCopilotMessage,
} from '../../../lib/ai-staff-api';
import { AiCopilotSidebar } from './ai-copilot-sidebar';
import { AiCopilotResultCards } from './ai-copilot-cards';

interface AiCopilotViewProps {
  token: string | null;
}

export function AiCopilotView({ token }: AiCopilotViewProps) {
  const [conversations, setConversations] = useState<AiCopilotConversation[]>([]);
  const [activeConvId, setActiveConvId] = useState<string | null>(null);
  const [messages, setMessages] = useState<AiCopilotMessage[]>([]);
  const [inputPrompt, setInputPrompt] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const loadConversation = async (convId: string) => {
    if (!token) return;
    try {
      setActiveConvId(convId);
      const data = await aiStaffApi.getConversation(token, convId);
      if (data.success && data.data?.messages) {
        setMessages(data.data.messages);
      }
    } catch (err) {
      console.error('Failed to load conversation messages:', err);
    }
  };

  const fetchConversations = async () => {
    if (!token) return;
    try {
      const data = await aiStaffApi.listConversations(token);
      if (data.success && data.data?.conversations) {
        setConversations(data.data.conversations);
        if (!activeConvId && data.data.conversations.length > 0) {
          loadConversation(data.data.conversations[0].id);
        }
      }
    } catch (err) {
      console.error('Failed to load conversations:', err);
    }
  };

  useEffect(() => {
    fetchConversations();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isLoading]);

  const handleSendMessage = async (customText?: string) => {
    const textToSend = customText || inputPrompt;
    if (!textToSend.trim() || !token || isLoading) return;

    setMessages((prev) => [...prev, { role: 'user', content: textToSend }]);
    if (!customText) setInputPrompt('');
    setIsLoading(true);

    try {
      const data = await aiStaffApi.sendChat(token, {
        message: textToSend,
        conversationId: activeConvId || undefined,
      });

      if (data.success && data.data) {
        const assistantMsg: AiCopilotMessage = {
          role: 'assistant',
          content: data.data.reply,
          tool_calls: data.data.toolsCalled,
          tool_results: data.data.uiData,
        };
        setMessages((prev) => [...prev, assistantMsg]);
        if (!activeConvId) {
          setActiveConvId(data.data.conversationId);
          fetchConversations();
        }
      } else {
        setMessages((prev) => [
          ...prev,
          { role: 'assistant', content: `Error: ${data.error?.message || 'Failed to process prompt.'}` },
        ]);
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Network error';
      setMessages((prev) => [...prev, { role: 'assistant', content: `Network Error: ${msg}` }]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleNewChat = () => {
    setActiveConvId(null);
    setMessages([]);
  };

  const handleDeleteConversation = async (convId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!token) return;
    try {
      await aiStaffApi.deleteConversation(token, convId);
      setConversations((prev) => prev.filter((c) => c.id !== convId));
      if (activeConvId === convId) {
        handleNewChat();
      }
    } catch (err) {
      console.error('Failed to delete conversation:', err);
    }
  };

  return (
    <div className="flex h-[calc(100vh-4rem)] bg-slate-950 text-slate-100 overflow-hidden">
      <AiCopilotSidebar
        conversations={conversations}
        activeConvId={activeConvId}
        onNewChat={handleNewChat}
        onSelectConversation={loadConversation}
        onDeleteConversation={handleDeleteConversation}
      />

      <div className="flex-1 flex flex-col bg-slate-950 overflow-hidden">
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

        <div className="flex-1 overflow-y-auto p-6 space-y-4">
          {messages.length === 0 && (
            <div className="max-w-2xl mx-auto py-12 text-center space-y-4">
              <div className="w-12 h-12 rounded-2xl bg-amber-500/10 border border-amber-500/20 text-amber-400 flex items-center justify-center mx-auto">
                <Sparkles className="w-6 h-6" />
              </div>
              <h3 className="text-base font-bold text-slate-100 font-serif">
                Aapka Samprabhu (Sovereign) AI Staff Taiyyar Hai
              </h3>
              <p className="text-xs text-slate-400 leading-relaxed">
                Aap ordinary Hindi ya English me baat karke reports nikal sakte hain, ticket triage kar sakte hain, ya naye swa-chalan (automation) niyam bana sakte hain jo 24x7 backend me chalenge.
              </p>

              <div className="pt-4 flex flex-wrap gap-2 justify-center">
                {COPILOT_QUICK_PROMPTS.map((qp, i) => (
                  <button
                    key={i}
                    onClick={() => handleSendMessage(qp.prompt)}
                    className="flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-800 bg-slate-900/60 hover:border-amber-500/40 hover:bg-slate-900 text-xs text-slate-300 transition-colors cursor-pointer"
                  >
                    <Zap className="w-3 h-3 text-amber-400" />
                    <span>{qp.label}</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {messages.map((m, idx) => (
            <div
              key={idx}
              className={`flex gap-3 max-w-3xl ${m.role === 'user' ? 'ml-auto justify-end' : 'mr-auto justify-start'}`}
            >
              {m.role === 'assistant' && (
                <div className="w-7 h-7 rounded-lg bg-amber-500/20 text-amber-400 border border-amber-500/30 flex items-center justify-center shrink-0 mt-0.5">
                  <Bot className="w-4 h-4" />
                </div>
              )}

              <div
                className={`p-3.5 rounded-2xl text-xs space-y-2.5 max-w-xl leading-relaxed shadow-sm ${
                  m.role === 'user'
                    ? 'bg-amber-500 text-slate-950 font-medium rounded-tr-none'
                    : 'bg-slate-900 border border-slate-800 text-slate-200 rounded-tl-none'
                }`}
              >
                <div className="whitespace-pre-wrap">{m.content}</div>
                <AiCopilotResultCards toolResults={m.tool_results} />
              </div>
            </div>
          ))}

          {isLoading && (
            <div className="flex gap-3 max-w-xl mr-auto">
              <div className="w-7 h-7 rounded-lg bg-amber-500/20 text-amber-400 border border-amber-500/30 flex items-center justify-center shrink-0">
                <Bot className="w-4 h-4 animate-spin" />
              </div>
              <div className="p-3 rounded-2xl rounded-tl-none bg-slate-900 border border-slate-800 text-xs text-slate-400 font-mono">
                AI Staff is analyzing and querying cross-module mesh...
              </div>
            </div>
          )}

          <div ref={messagesEndRef} />
        </div>

        <div className="p-4 border-t border-slate-800/80 bg-slate-900/60">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleSendMessage();
            }}
            className="flex items-center gap-2 max-w-3xl mx-auto"
          >
            <input
              type="text"
              value={inputPrompt}
              onChange={(e) => setInputPrompt(e.target.value)}
              placeholder="Ask anything or set a policy (e.g. 'Overdue bills dikhao' ya 'Har Somwar reminder bhejo')..."
              className="flex-1 px-4 py-3 rounded-xl border border-slate-700 bg-slate-950 text-slate-100 text-xs placeholder:text-slate-500 focus:outline-none focus:border-amber-500 shadow-inner"
            />
            <button
              type="submit"
              disabled={isLoading || !inputPrompt.trim()}
              className="px-4 py-3 rounded-xl bg-gradient-to-r from-amber-500 to-orange-600 hover:from-amber-400 hover:to-orange-500 text-slate-950 font-bold text-xs shadow-md transition-all disabled:opacity-50 cursor-pointer flex items-center gap-1.5"
            >
              <Send className="w-3.5 h-3.5" />
              <span>Send</span>
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}

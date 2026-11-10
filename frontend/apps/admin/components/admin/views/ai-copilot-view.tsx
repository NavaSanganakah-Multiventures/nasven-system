'use client';

import React, { useState, useEffect, useRef } from 'react';
import {
  Bot,
  Send,
  Plus,
  Trash2,
  Sparkles,
  Receipt,
  Users,
  LifeBuoy,
  GitPullRequest,
  CheckCircle2,
  Clock,
  Shield,
  MessageSquare,
  Zap,
} from 'lucide-react';

interface Message {
  id?: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  tool_calls?: any[];
  tool_results?: any;
  created_at?: string;
}

interface Conversation {
  id: string;
  title: string;
  updated_at: string;
}

interface AiCopilotViewProps {
  token: string | null;
}

/** The API stores tool_results as an array, but an object card is also valid. */
const asCards = (value: any): any[] => (Array.isArray(value) ? value : value ? [value] : []);

export function AiCopilotView({ token }: AiCopilotViewProps) {
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [activeConvId, setActiveConvId] = useState<string | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [inputPrompt, setInputPrompt] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const fetchConversations = async () => {
    if (!token) return;
    try {
      const res = await fetch('/api/v1/ai-staff/conversations', {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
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

  const loadConversation = async (convId: string) => {
    if (!token) return;
    try {
      setActiveConvId(convId);
      const res = await fetch(`/api/v1/ai-staff/conversations/${convId}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (data.success && data.data?.messages) {
        setMessages(data.data.messages);
      }
    } catch (err) {
      console.error('Failed to load conversation messages:', err);
    }
  };

  useEffect(() => {
    fetchConversations();
  }, [token]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isLoading]);

  const handleSendMessage = async (customText?: string) => {
    const textToSend = customText || inputPrompt;
    if (!textToSend.trim() || !token || isLoading) return;

    const userMsg: Message = { role: 'user', content: textToSend };
    setMessages((prev) => [...prev, userMsg]);
    if (!customText) setInputPrompt('');
    setIsLoading(true);

    try {
      const res = await fetch('/api/v1/ai-staff/chat', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          message: textToSend,
          conversationId: activeConvId || undefined,
        }),
      });

      const data = await res.json();
      if (data.success && data.data) {
        const assistantMsg: Message = {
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
    } catch (err: any) {
      setMessages((prev) => [
        ...prev,
        { role: 'assistant', content: `Network Error: ${err.message}` },
      ]);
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
      await fetch(`/api/v1/ai-staff/conversations/${convId}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      setConversations((prev) => prev.filter((c) => c.id !== convId));
      if (activeConvId === convId) {
        handleNewChat();
      }
    } catch (err) {
      console.error('Failed to delete conversation:', err);
    }
  };

  const quickPrompts = [
    { label: 'Overdue Invoices', prompt: 'Overdue invoices dikhao aur kul bakaya batao' },
    { label: 'Today Absentees', prompt: 'Aaj kitne vidyarthi absent hain unki list nikalo' },
    { label: 'Open Support Tickets', prompt: 'Open support tickets ki priority aur SLA dikhao' },
    { label: 'Active Pipeline Deals', prompt: 'Active CRM deals aur pipeline summary dikhao' },
    { label: 'Automate Fee Reminder', prompt: 'Har Somwar subah 9 baje bakaya fees ka reminder bhejo' },
  ];

  return (
    <div className="flex h-[calc(100vh-4rem)] bg-slate-950 text-slate-100 overflow-hidden">
      {/* Left Sidebar: Conversations History */}
      <div className="w-64 border-r border-slate-800/80 bg-slate-900/60 flex flex-col shrink-0">
        <div className="p-3 border-b border-slate-800">
          <button
            onClick={handleNewChat}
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
              onClick={() => loadConversation(c.id)}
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
                onClick={(e) => handleDeleteConversation(c.id, e)}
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

      {/* Main Chat Interface */}
      <div className="flex-1 flex flex-col bg-slate-950 overflow-hidden">
        {/* Chat Header */}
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

        {/* Messages Stream */}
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
                {quickPrompts.map((qp, i) => (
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

                {/* Rich Data Cards (Invoices, Absentees, Tickets, Policy) */}
                {asCards(m.tool_results).length > 0 && (
                  <div className="pt-2 border-t border-slate-800/80 space-y-1.5 font-sans">
                    {/* Invoices Preview */}
                    {asCards(m.tool_results)[0]?.invoice_number && (
                      <div className="space-y-1">
                        {asCards(m.tool_results).slice(0, 5).map((inv: any) => (
                          <div
                            key={inv.id}
                            className="p-2 rounded-lg bg-slate-950/70 border border-slate-800 flex items-center justify-between"
                          >
                            <div>
                              <div className="font-mono font-bold text-amber-400">{inv.invoice_number}</div>
                              <div className="text-[10px] text-slate-400">{inv.customer_name} · Due: {inv.due_date || 'Receipt'}</div>
                            </div>
                            <div className="text-right">
                              <div className="font-mono font-bold text-rose-400">₹{Number(inv.balance || inv.total_amount).toLocaleString('en-IN')}</div>
                              <span className="text-[9px] px-1.5 py-0.5 rounded bg-rose-500/10 text-rose-400 font-mono">UNPAID</span>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}

                    {/* Absentees Preview */}
                    {asCards(m.tool_results)[0]?.class && (
                      <div className="space-y-1">
                        {asCards(m.tool_results).slice(0, 5).map((abs: any, i: number) => (
                          <div key={i} className="p-2 rounded-lg bg-slate-950/70 border border-slate-800 flex items-center justify-between">
                            <div>
                              <div className="font-medium text-slate-200">{abs.name} (Class {abs.class})</div>
                              <div className="text-[10px] text-slate-400">Parent: {abs.parent || 'Guardian'} · {abs.phone || 'No phone'}</div>
                            </div>
                            <span className="text-[9px] px-1.5 py-0.5 rounded bg-rose-500/10 text-rose-400 font-mono">ABSENT</span>
                          </div>
                        ))}
                      </div>
                    )}

                    {/* Support Tickets Preview */}
                    {asCards(m.tool_results)[0]?.subject && asCards(m.tool_results)[0]?.priority && (
                      <div className="space-y-1">
                        {asCards(m.tool_results).slice(0, 5).map((tkt: any) => (
                          <div key={tkt.id} className="p-2 rounded-lg bg-slate-950/70 border border-slate-800 flex items-center justify-between">
                            <div>
                              <div className="font-medium text-slate-200">{tkt.subject}</div>
                              <div className="text-[10px] text-slate-400">Client: {tkt.customer_name || 'Anonymous'}</div>
                            </div>
                            <span className={`text-[9px] px-1.5 py-0.5 rounded font-mono ${
                              tkt.priority === 'URGENT' ? 'bg-rose-500/20 text-rose-400' : 'bg-slate-800 text-slate-300'
                            }`}>{tkt.priority}</span>
                          </div>
                        ))}
                      </div>
                    )}

                    {/* Policy Draft (never auto-activated — needs confirmation) */}
                    {asCards(m.tool_results)[0]?.policy && (
                      <div className="p-2 rounded-lg bg-slate-950/70 border border-amber-500/30 space-y-1">
                        <div className="flex items-center justify-between gap-2">
                          <div className="font-medium text-amber-300">
                            {asCards(m.tool_results)[0].policy.name}
                          </div>
                          <span className="text-[9px] px-1.5 py-0.5 rounded bg-amber-500/10 text-amber-400 font-mono">
                            {asCards(m.tool_results)[0].policy.status}
                          </span>
                        </div>
                        <div className="text-[10px] text-slate-400 font-mono">
                          {asCards(m.tool_results)[0].policy.policy?.action?.tool} · {asCards(m.tool_results)[0].policy.autonomy}
                        </div>
                        {typeof asCards(m.tool_results)[0].preview?.affected === 'number' && (
                          <div className="text-[10px] text-slate-400">
                            Aaj prabhav: {asCards(m.tool_results)[0].preview.affected} records
                            {asCards(m.tool_results)[0].preview?.totalAmountPaise > 0
                              ? ` · ₹${(asCards(m.tool_results)[0].preview.totalAmountPaise / 100).toLocaleString('en-IN')}`
                              : ''}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                )}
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

        {/* Input Bar */}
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

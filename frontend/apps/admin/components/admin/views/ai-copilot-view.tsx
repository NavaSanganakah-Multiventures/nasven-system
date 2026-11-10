'use client';

/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * AI Copilot — admin console view (state machine + composition only)
 *
 * Markup lives in `ai-copilot-shell.tsx` (layout) and `ai-copilot-cards.tsx`
 * (result cards + message bubble), so every file stays inside the Rule 06
 * 250-line budget.
 */

import React, { useState, useEffect, useRef } from 'react';
import { MessageBubble } from './ai-copilot-cards';
import {
  ChatHeader,
  ChatInput,
  ConversationsSidebar,
  EmptyState,
  TypingIndicator,
} from './ai-copilot-shell';
import type { AiCopilotViewProps, CopilotConversation, CopilotMessage } from './ai-copilot.types';

const QUICK_PROMPTS = [
  { label: 'Overdue Invoices', prompt: 'Overdue invoices dikhao aur kul bakaya batao' },
  { label: 'Today Absentees', prompt: 'Aaj kitne vidyarthi absent hain unki list nikalo' },
  { label: 'Open Support Tickets', prompt: 'Open support tickets ki priority aur SLA dikhao' },
  { label: 'Active Pipeline Deals', prompt: 'Active CRM deals aur pipeline summary dikhao' },
  { label: 'Automate Fee Reminder', prompt: 'Har Somwar subah 9 baje bakaya fees ka reminder bhejo' },
];

export function AiCopilotView({ token }: AiCopilotViewProps) {
  const [conversations, setConversations] = useState<CopilotConversation[]>([]);
  const [activeConvId, setActiveConvId] = useState<string | null>(null);
  const [messages, setMessages] = useState<CopilotMessage[]>([]);
  const [inputPrompt, setInputPrompt] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);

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

  useEffect(() => {
    fetchConversations();
  }, [token]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isLoading]);

  const handleSendMessage = async (customText?: string) => {
    const textToSend = customText || inputPrompt;
    if (!textToSend.trim() || !token || isLoading) return;

    const userMsg: CopilotMessage = { role: 'user', content: textToSend };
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
        const assistantMsg: CopilotMessage = {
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
          {
            role: 'assistant',
            content: `Error: ${data.error?.message || 'Failed to process prompt.'}`,
          },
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

  return (
    <div className="flex h-[calc(100vh-4rem)] bg-slate-950 text-slate-100 overflow-hidden">
      <ConversationsSidebar
        conversations={conversations}
        activeConvId={activeConvId}
        onSelect={loadConversation}
        onDelete={handleDeleteConversation}
        onNewChat={handleNewChat}
      />

      <div className="flex-1 flex flex-col bg-slate-950 overflow-hidden">
        <ChatHeader />

        <div className="flex-1 overflow-y-auto p-6 space-y-4">
          {messages.length === 0 && (
            <EmptyState prompts={QUICK_PROMPTS} onPick={handleSendMessage} />
          )}

          {messages.map((m, idx) => (
            <MessageBubble key={idx} message={m} />
          ))}

          {isLoading && <TypingIndicator />}

          <div ref={messagesEndRef} />
        </div>

        <ChatInput
          value={inputPrompt}
          onChange={setInputPrompt}
          onSubmit={() => handleSendMessage()}
          disabled={isLoading}
        />
      </div>
    </div>
  );
}

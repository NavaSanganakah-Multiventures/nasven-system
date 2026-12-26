'use client';

// नास्वेन कोवर्क — Sarvam Cowork जैसी कार्यशाला, core-api से जुड़ी हुई।
// पहचान/डेटा सब core-api (single login) से; graph execution LangGraph सेवा से।

import { useCallback, useEffect, useRef, useState } from 'react';
import {
  fetchWithTimeout,
  getAccessToken,
  getCoreApiBaseUrl,
  notifySessionExpired,
} from '@/lib/api-client';
import { useAuth } from '@/components/AuthProvider';
import { AuthLoadingScreen, AuthStalledScreen, BrandMark, GuestLanding } from '@/components/AuthScreens';
import AiProvidersPanel from '@/components/AiProvidersPanel';
import IntegrationsPanel from '@/components/IntegrationsPanel';
import {
  activeAiProvider,
  AiProviderView,
  providerChipLabel,
  providerMeta,
  providerModelLabel,
  pruneSelectedAiProvider,
  selectableAiProviders,
} from '@/lib/ai-providers';
import {
  DOC_SOURCE_OPTIONS,
  DocSource,
  docSourceLabel,
  docSourceTone,
  IntegrationsData,
} from '@/lib/integrations';
import {
  CoworkStreamError,
  drainSseFrames,
  requireCompletedReply,
  type CoworkStreamEventPayload,
  sseFramePayload,
} from '@/lib/chat-stream';
import {
  canApplyConversationOpen,
  canApplyPickedImage,
  shouldRestoreChatComposer,
  createOpenSequencer,
  isCurrentConversation,
  switchBlockedNotice,
  type OpenSequencer,
} from '@/lib/conversation-open';
import { buildAdminReportMailto, captureAdminReport, safeReportReference, type AdminReportInput } from '@/lib/report-admin';
import { createComposerImeGuard, shouldSendOnEnter } from '@/lib/composer-keys';

type View = 'home' | 'chat' | 'agents' | 'skills' | 'connectors' | 'schedules' | 'kb' | 'settings';

interface Agent {
  id: string;
  name: string;
  description: string;
  skills: string[];
  graph_id: string;
  source: string;
}
interface Skill {
  id: string;
  user_id: string | null;
  name: string;
  description: string;
  instructions: string | null;
  source: string;
  enabled: boolean;
}
interface Schedule {
  id: string;
  name: string;
  prompt: string;
  cron_expr: string;
  enabled: boolean;
  last_run_at: string | null;
}
interface KbDoc {
  id: string;
  title: string;
  body: string;
  source?: string;
  source_ref?: string | null;
}
interface Kb {
  id: string;
  name: string;
  documents: KbDoc[];
}
interface Conversation {
  id: string;
  agent_id: string | null;
  graph_id: string;
  title: string;
  updated_at: string;
}
interface Msg {
  role: 'user' | 'assistant';
  text: string;
  imgPreview?: string;
  /** Original user text when this assistant bubble is a send failure. */
  failedText?: string;
  /** Session-only safe report captured at the failed send, never at render time. */
  errorReport?: AdminReportInput;
}
interface PendingImg {
  data: string;
  mime: string;
  preview: string;
  name: string;
}
interface ChatMentionUi {
  type: 'kb' | 'connector' | 'mcp';
  id?: string;
  provider?: string;
  toolName?: string;
  args?: Record<string, unknown>;
  label: string;
}
interface CoworkStatus {
  configured: boolean;
  reachable: boolean;
  secretConfigured?: boolean;
  graphs: string[];
}
interface UsageTotalsUi {
  events: number;
  conversationsCreated: number;
  messagesSent: number;
  messagesStreamed: number;
  runsFailed: number;
  schedulesFired: number;
  runNow: number;
  agentsCreated: number;
  skillsCreated: number;
  skillToggles: number;
  connectorsConnected: number;
  invoicesListed: number;
  tokensIn: number;
  tokensOut: number;
}
interface UsageDayUi {
  date: string;
  messages: number;
  tokensOut: number;
}
interface UsageMe {
  days: number;
  totals: UsageTotalsUi;
  daily: UsageDayUi[];
}
interface UsageAdmin {
  days: number;
  activeUsers: number;
  totals: UsageTotalsUi;
  daily: UsageDayUi[];
  topUsers: Array<{ userId: string; events: number; messages: number; tokensOut: number }>;
}
interface ConnectorInfo {
  id: string;
  name: string;
  configured: boolean;
  connection: { status: string; external_org_id?: string | null; scopes?: string | null; scopes_current?: boolean } | null;
  comingSoon?: boolean;
}
interface ZohoInvoice {
  id: string;
  number: string;
  customer: string;
  total: number;
  balance: number;
  status: string;
  date: string;
}
interface ZohoOrgOption {
  id: string;
  name: string;
}
interface GhWorkflow {
  id: string;
  name: string;
  path: string;
  state: string;
}
interface GhRun {
  id: string;
  name: string;
  status: string;
  conclusion: string | null;
  event: string;
  branch: string;
  createdAt: string;
  url: string;
}
type ApprovalUi =
  | { kind: 'zoho'; inv: ZohoInvoice }
  | { kind: 'github'; wf: GhWorkflow };

async function coworkCall<T>(path: string, init: RequestInit = {}, timeoutMs = 30000): Promise<T> {
  const token = getAccessToken();
  const res = await fetchWithTimeout(
    `${getCoreApiBaseUrl()}/cowork${path}`,
    {
      ...init,
      credentials: init.credentials ?? 'include',
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...((init.headers as Record<string, string> | undefined) ?? {}),
      },
    },
    timeoutMs
  );
  const data = (await res.json().catch(() => null)) as {
    success?: boolean;
    data?: T;
    error?: { message?: string; code?: string };
  } | null;
  if (res.status === 401) {
    notifySessionExpired();
    const error = new CoworkStreamError('आपका सत्र समाप्त हो गया है। कृपया पुनः लॉगिन करें।', { code: data?.error?.code || 'SESSION_EXPIRED' });
    throw Object.assign(error, { requestId: safeReportReference(res.headers.get('x-request-id')) });
  }
  if (!res.ok || !data?.success) {
    const error = new CoworkStreamError(data?.error?.message || `HTTP ${res.status}`, { code: data?.error?.code });
    throw Object.assign(error, { requestId: safeReportReference(res.headers.get('x-request-id')) });
  }
  return data.data as T;
}

/** Binary download via the same auth as coworkCall (e.g. document PDFs). */
async function coworkBlob(path: string, timeoutMs = 60000): Promise<Blob> {
  const token = getAccessToken();
  const res = await fetchWithTimeout(
    `${getCoreApiBaseUrl()}/cowork${path}`,
    {
      credentials: 'include',
      headers: { ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    },
    timeoutMs
  );
  if (res.status === 401) {
    notifySessionExpired();
    throw new Error('आपका सत्र समाप्त हो गया है। कृपया पुनः लॉगिन करें।');
  }
  if (!res.ok) {
    const data = (await res.json().catch(() => null)) as { error?: { message?: string } } | null;
    throw new Error(data?.error?.message || `HTTP ${res.status}`);
  }
  return res.blob();
}


/** SSE client for the cowork stream endpoint; onDelta per text chunk.
 *  Resolves only on a nonempty `done` event. A dispatched POST can already
 *  have started a run even when fetch rejects or receives zero bytes. Never
 *  automatically resend it (C3 — possible duplicate turn and billing). */
async function streamSend(
  convId: string,
  content: unknown,
  onDelta: (delta: string) => void,
  aiProvider?: string,
  mentionList?: Array<Record<string, unknown>>,
  onRequestId?: (id: string | null) => void
): Promise<string> {
  const token = getAccessToken();
  const controller = new AbortController();
  // Idle deadline resets only on real data events — `: ping` keep-alive
  // frames must not keep a hung run alive forever. An overall cap bounds
  // even a continuously-pinging stream.
  let idleTimer = setTimeout(() => controller.abort(), 240000);
  const overallTimer = setTimeout(() => controller.abort(), 900000);
  const resetIdleTimer = () => {
    clearTimeout(idleTimer);
    idleTimer = setTimeout(() => controller.abort(), 240000);
  };
  try {
    let res: Response;
    try {
      res = await fetch(`${getCoreApiBaseUrl()}/cowork/conversations/${convId}/messages/stream`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({ content, ...(aiProvider ? { aiProvider } : {}), ...(mentionList?.length ? { mentions: mentionList } : {}) }),
        signal: controller.signal,
      });
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') throw err;
      // Missing headers does not prove the server never accepted the POST.
      throw new CoworkStreamError('स्ट्रीम से संपर्क नहीं हो पाया', { code: 'AGENT_NETWORK_ERROR' });
    }
    onRequestId?.(safeReportReference(res.headers.get('x-request-id')));
    if (res.status === 401) {
      notifySessionExpired();
      throw new CoworkStreamError('आपका सत्र समाप्त हो गया है। कृपया पुनः लॉगिन करें।', { code: 'SESSION_EXPIRED' });
    }
    if (!res.ok || !res.body) {
      const detail = (await res.json().catch(() => null)) as {
        error?: { message?: string; code?: string };
      } | null;
      // The server answered (and rejected before any run): never auto re-run.
      throw new CoworkStreamError(
        detail?.error?.message || `HTTP ${res.status}`,
        { code: detail?.error?.code }
      );
    }
    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';
    let reply = '';
    let doneReceived = false;
    const handle = (payload: string) => {
      let ev: CoworkStreamEventPayload;
      try {
        ev = JSON.parse(payload) as typeof ev;
      } catch {
        return;
      }
      if (ev.type === 'delta' && ev.text) {
        reply += ev.text;
        onDelta(ev.text);
      } else if (ev.type === 'done' && typeof ev.reply === 'string') {
        reply = ev.reply;
        doneReceived = true;
      } else if (ev.type === 'error') {
        if ((ev.message || '').includes('Authorization')) {
          notifySessionExpired();
          throw new CoworkStreamError('आपका सत्र समाप्त हो गया है। कृपया पुनः लॉगिन करें।', { code: ev.code || 'SESSION_EXPIRED' });
        }
        throw new CoworkStreamError(ev.message || 'स्ट्रीम त्रुटि', { code: ev.code });
      }
    };
    const drainFrames = (flushTail: boolean) => {
      const { frames, rest } = drainSseFrames(buffer, flushTail);
      buffer = rest;
      const all = flushTail && buffer.trim() ? [...frames, buffer] : frames;
      if (flushTail) buffer = '';
      let sawData = false;
      for (const frame of all) {
        const payload = sseFramePayload(frame);
        if (payload === null) continue;
        sawData = true;
        handle(payload);
      }
      return sawData;
    };
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      if (drainFrames(false)) resetIdleTimer();
    }
    buffer += decoder.decode();
    drainFrames(true);
    return requireCompletedReply(doneReceived, reply);
  } catch (err) {
    controller.abort();
    throw err;
  } finally {
    clearTimeout(idleTimer);
    clearTimeout(overallTimer);
  }
}

function Icon({ d }: { d: string }) {
  return (
    <svg viewBox="0 0 24 24" className="cw-ic" aria-hidden="true">
      <path d={d} />
    </svg>
  );
}

/** User-facing copy for a failed send: keeps server Hindi detail, drops HTTP codes. */
function friendlySendError(e: unknown): string {
  const detail = e instanceof Error ? e.message.replace(/\s*\(HTTP \d+\)\s*$/, '').trim() : '';
  const aborted = e instanceof DOMException && e.name === 'AbortError';
  const base = aborted
    ? 'सहायक से समय पर उत्तर नहीं आया। यदि Vishtuti (स्वयं-होस्टेड) चुना है तो वह अभी धीमा है — विन्यास में दूसरा AI प्रदाता चुनकर फिर भेजिए। आपका संदेश ऊपर सुरक्षित है।'
    : 'माफ़ कीजिए, सहायक से अभी संपर्क नहीं हो पाया। थोड़ी देर में फिर प्रयास कीजिए — आपका संदेश ऊपर सुरक्षित है।';
  return detail && detail !== base && !aborted ? `${base} (${detail})` : base;
}

/** Grows a composer textarea with its content (capped in CSS). */
function autoGrowTextarea(el: HTMLTextAreaElement | null) {
  if (!el) return;
  el.style.height = 'auto';
  el.style.height = `${Math.min(el.scrollHeight, 168)}px`;
}

const NAV: Array<{ view: View; label: string; short: string; icon: string }> = [
  { view: 'home', label: 'मुख्य पृष्ठ', short: 'मुख्य', icon: 'M3 11.5 12 4l9 7.5 M5.5 9.5V20h13V9.5' },
  { view: 'agents', label: 'सहायकगण', short: 'सहायक', icon: 'M4.5 8h15v11a2 2 0 0 1-2 2h-11a2 2 0 0 1-2-2z M12 8V4.5 M9.5 14h5' },
  { view: 'skills', label: 'कौशल', short: 'कौशल', icon: 'M12 3.5 13.8 9l5.5.3-4.4 3.4 1.5 5.3L12 14.9 7.6 18l1.5-5.3L4.7 9.3 10.2 9z' },
  { view: 'connectors', label: 'बाह्य संयोजन', short: 'जोड़ें', icon: 'M9 7V3.5 M15 7V3.5 M7 7h10v4a5 5 0 0 1-10 0z M12 16v4.5' },
  { view: 'schedules', label: 'नियत कार्य', short: 'नियत', icon: 'M12 7.5V12l3 2' },
  { view: 'kb', label: 'ज्ञान आधार', short: 'ज्ञान', icon: 'M5 4.5A1.5 1.5 0 0 1 6.5 3H19v15H6.7A1.7 1.7 0 0 0 5 19.7z M9 7.5h6' },
];

export default function CoworkPage() {
  const { user, isLoggedIn, isAuthReady, isAuthChecking, isLoggingOut, logout } = useAuth();
  const authSettled = isAuthReady && !isAuthChecking;

  // A session check that takes longer than the API timeout budget means the
  // gateway is unreachable: offer a way out instead of an endless spinner.
  const [authStalled, setAuthStalled] = useState(false);
  useEffect(() => {
    if (authSettled) {
      setAuthStalled(false);
      return;
    }
    const timer = window.setTimeout(() => setAuthStalled(true), 12000);
    return () => window.clearTimeout(timer);
  }, [authSettled]);

  const [view, setView] = useState<View>('home');
  const [notice, setNotice] = useState<string>('');
  const noticeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [errorText, setErrorText] = useState<string>('');
  // One in-flight write at a time: the create/delete buttons stay enabled
  // during the request, so a double click used to create duplicates.
  const [mutating, setMutating] = useState(false);
  const [status, setStatus] = useState<CoworkStatus | null>(null);
  const [zohoConn, setZohoConn] = useState<{
    configured: boolean;
    connected: boolean;
    external_org_id?: string | null;
    scopes_current?: boolean;
  } | null>(null);
  const [connectorList, setConnectorList] = useState<ConnectorInfo[]>([]);
  const [zohoOrg, setZohoOrg] = useState('');
  const [zohoOrgs, setZohoOrgs] = useState<ZohoOrgOption[]>([]);
  const [zohoInvoices, setZohoInvoices] = useState<ZohoInvoice[]>([]);
  const [zohoBusy, setZohoBusy] = useState(false);
  const [approvalUi, setApprovalUi] = useState<ApprovalUi | null>(null);
  const [approvalStatus, setApprovalStatus] = useState('sent');
  const [approvalRef, setApprovalRef] = useState('main');
  const [approvalBusy, setApprovalBusy] = useState(false);
  const [ghRepo, setGhRepo] = useState('');
  const [ghWorkflows, setGhWorkflows] = useState<GhWorkflow[]>([]);
  const [ghRuns, setGhRuns] = useState<GhRun[]>([]);
  const [ghBusy, setGhBusy] = useState(false);
  const [usageMe, setUsageMe] = useState<UsageMe | null>(null);
  const [usageAdmin, setUsageAdmin] = useState<UsageAdmin | null>(null);
  const [aiProviders, setAiProviders] = useState<AiProviderView[]>([]);
  const [selectedAiProvider, setSelectedAiProvider] = useState('');
  const [chatMentions, setChatMentions] = useState<ChatMentionUi[]>([]);
  const [homeMentions, setHomeMentions] = useState<ChatMentionUi[]>([]);
  const [mentionOpenFor, setMentionOpenFor] = useState<'home' | 'chat' | null>(null);
  const [mcpPick, setMcpPick] = useState<{ id: string; label: string } | null>(null);
  const [mcpToolName, setMcpToolName] = useState('');
  const [mcpArgsText, setMcpArgsText] = useState('');
  const [aiProvidersLoading, setAiProvidersLoading] = useState(false);
  const [aiProvidersError, setAiProvidersError] = useState('');
  const [agents, setAgents] = useState<Agent[]>([]);
  const [skills, setSkills] = useState<Skill[]>([]);
  const [schedules, setSchedules] = useState<Schedule[]>([]);
  const [kbs, setKbs] = useState<Kb[]>([]);
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [conversationsLoading, setConversationsLoading] = useState(false);

  const [currentConvId, setCurrentConvId] = useState<string | null>(null);
  const [currentConv, setCurrentConv] = useState<Conversation | null>(null);
  const [messages, setMessages] = useState<Msg[]>([]);
  // Non-null when the opened conversation's history could not be loaded
  // from the agent service — rendered as a banner, never as empty chat
  // (H3). 'gone' (upstream thread vanished, HTTP 404) cannot be retried
  // into existence; 'unavailable' is transient and offers reload.
  const [historyStaleReason, setHistoryStaleReason] = useState<'gone' | 'unavailable' | null>(null);
  const historyStale = historyStaleReason !== null;
  const [historyLoading, setHistoryLoading] = useState(false);
  const historyPendingRef = useRef<number | null>(null);
  const [homeText, setHomeText] = useState('');
  const [chatText, setChatText] = useState('');
  const [homeAgentId, setHomeAgentId] = useState('');
  const [homeImg, setHomeImg] = useState<PendingImg | null>(null);
  const [chatImg, setChatImg] = useState<PendingImg | null>(null);
  const chatDraftsRef = useRef(new Map<string, { text: string; img: PendingImg | null; mentions: ChatMentionUi[] }>());
  const [sending, setSending] = useState(false);
  // Synchronous in-flight guard: state updates land after the awaits, so two
  // fast Enter presses could otherwise both pass the `sending` check and
  // create two conversations/messages.
  const sendingLockRef = useRef(false);
  const composerImeRef = useRef({ home: createComposerImeGuard(), chat: createComposerImeGuard() });
  const creatingLockRef = useRef(false);
  // Synchronous mirror of currentConvId for async send/open completions —
  // state values in closures can be stale by the time a stream finishes.
  const currentConvIdRef = useRef<string | null>(null);
  const openSequencerRef = useRef<OpenSequencer | null>(null);
  if (!openSequencerRef.current) openSequencerRef.current = createOpenSequencer();
  const messagesRef = useRef<HTMLDivElement | null>(null);
  const mentionPanelRef = useRef<HTMLDivElement | null>(null);

  /** Keyboard support for the @ mention panel (WCAG 2.1.1): arrow keys move
   *  between options, Enter picks, Escape closes and returns focus. */
  function handleMentionKeyDown(
    source: 'home' | 'chat',
    e: React.KeyboardEvent<HTMLTextAreaElement>
  ) {
    // Escape closes an open panel even when focus sits on an option button
    // (the textarea handler only fires while the textarea itself has focus).
    if (e.key === 'Escape' && (mentionOpenFor === source || mentionPanelRef.current?.contains(document.activeElement))) {
      e.preventDefault();
      setMentionOpenFor(null);
      setMcpPick(null);
      const back = document.getElementById(source === 'home' ? 'cw-home-input' : 'cw-chat-input') as HTMLTextAreaElement | null;
      back?.focus();
      return true;
    }
    if (mentionOpenFor !== source) return false;
    const items = (): HTMLButtonElement[] =>
      Array.from(mentionPanelRef.current?.querySelectorAll<HTMLButtonElement>('.cw-mentionitem') ?? []);
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      const list = items();
      if (!list.length) return true;
      const inside = list.indexOf(document.activeElement as HTMLButtonElement);
      const idx = e.key === 'ArrowDown'
        ? inside < 0 ? 0 : (inside + 1) % list.length
        : inside <= 0 ? list.length - 1 : inside - 1;
      list[idx].focus();
      return true;
    }
    if (e.key === 'Escape') {
      e.preventDefault();
      setMentionOpenFor(null);
      setMcpPick(null);
      const back = document.getElementById(source === 'home' ? 'cw-home-input' : 'cw-chat-input') as HTMLTextAreaElement | null;
      back?.focus();
      return true;
    }
    if (e.key === 'Enter' && !e.shiftKey) {
      // When an option has focus, Enter selects it instead of sending text.
      if (items().includes(document.activeElement as HTMLButtonElement)) {
        e.preventDefault();
        return true;
      }
    }
    return false;
  }

  const [agentFormOpen, setAgentFormOpen] = useState(false);
  const [agName, setAgName] = useState('');
  const [agDesc, setAgDesc] = useState('');
  const [agSkills, setAgSkills] = useState<string[]>([]);

  const [skillFormOpen, setSkillFormOpen] = useState(false);
  const [skName, setSkName] = useState('');
  const [skDesc, setSkDesc] = useState('');
  const [skBody, setSkBody] = useState('');

  const [scName, setScName] = useState('');
  const [scPrompt, setScPrompt] = useState('');
  const [scCron, setScCron] = useState('');

  const [kbName, setKbName] = useState('');
  const [kbSelectId, setKbSelectId] = useState('');
  const [docTitle, setDocTitle] = useState('');
  const [docBody, setDocBody] = useState('');
  const [docSource, setDocSource] = useState<DocSource>('manual');
  const [attachUrl, setAttachUrl] = useState('');
  const [attachIntegrationId, setAttachIntegrationId] = useState('');
  const [attachToolName, setAttachToolName] = useState('');
  const [attachArgs, setAttachArgs] = useState('');
  const [zohoInvoiceId, setZohoInvoiceId] = useState('');
  const [zohoModule, setZohoModule] = useState('invoices');
  const zohoModuleOptions: Array<{ value: string; label: string }> = [
    { value: 'invoices', label: 'इनवॉयस' },
    { value: 'contacts', label: 'संपर्क (ग्राहक/विक्रेता)' },
    { value: 'items', label: 'मदें (items)' },
    { value: 'estimates', label: 'अनुमान (estimates)' },
    { value: 'expenses', label: 'खर्च' },
    { value: 'bills', label: 'बिल (vendor bills)' },
    { value: 'customerpayments', label: 'ग्राहक भुगतान' },
    { value: 'salesorders', label: 'बिक्री आदेश' },
    { value: 'purchaseorders', label: 'खरीद आदेश' },
    { value: 'bankaccounts', label: 'बैंक खाते' },
  ];
  const zohoModuleLabel =
    zohoModuleOptions.find((o) => o.value === zohoModule)?.label ?? 'इनवॉयस';
  const [integrations, setIntegrations] = useState<IntegrationsData>({
    mcpServers: [],
    customApis: [],
  });
  const [integrationsLoading, setIntegrationsLoading] = useState(false);
  const [integrationsError, setIntegrationsError] = useState('');

  const showNotice = useCallback((msg: string) => {
    setNotice(msg);
    setErrorText('');
    // Re-arm per notice: without clearing, the first notice's timer cut the
    // second one short.
    if (noticeTimerRef.current) clearTimeout(noticeTimerRef.current);
    noticeTimerRef.current = setTimeout(() => {
      setNotice('');
      noticeTimerRef.current = null;
    }, 4200);
  }, []);
  const showError = useCallback((e: unknown) => {
    setErrorText(e instanceof Error ? e.message : 'कुछ गलत हो गया। कृपया पुनः प्रयास करें।');
    setNotice('');
  }, []);

  const loadAiProviders = useCallback(async () => {
    setAiProvidersLoading(true);
    setAiProvidersError('');
    try {
      const rows = await coworkCall<AiProviderView[]>('/ai-providers');
      setAiProviders(rows);
      // M10(d): a provider disabled/deleted since it was selected must not
      // stay selected — reset to the default choice instead of sending a
      // stale override the server now explicitly rejects.
      setSelectedAiProvider((cur) => pruneSelectedAiProvider(cur, rows));
    } catch (e) {
      setAiProvidersError(e instanceof Error ? e.message : 'AI प्रदाता सूची लोड नहीं हुई');
    } finally {
      setAiProvidersLoading(false);
    }
  }, []);

  const loadIntegrations = useCallback(async () => {
    setIntegrationsLoading(true);
    setIntegrationsError('');
    try {
      const data = await coworkCall<IntegrationsData>('/integrations');
      setIntegrations(data);
    } catch (e) {
      setIntegrationsError(
        e instanceof Error ? e.message : 'MCP/कस्टम API सूची लोड नहीं हुई'
      );
    } finally {
      setIntegrationsLoading(false);
    }
  }, []);

  const loadAll = useCallback(async () => {
    void loadAiProviders();
    void loadIntegrations();
    setConversationsLoading(true);
    try {
      const [st, ag, sk, sc, kb, cv, cn] = await Promise.all([
        coworkCall<CoworkStatus>('/status'),
        coworkCall<Agent[]>('/agents'),
        coworkCall<Skill[]>('/skills'),
        coworkCall<Schedule[]>('/schedules'),
        coworkCall<Kb[]>('/knowledge-bases'),
        coworkCall<Conversation[]>('/conversations'),
        coworkCall<ConnectorInfo[]>('/connectors').catch(() => [] as ConnectorInfo[]),
      ]);
      setStatus(st);
      setAgents(ag);
      setSkills(sk);
      setSchedules(sc);
      setKbs(kb);
      setConversations(cv);
      setConnectorList(cn);
      const zohoInfo = cn.find((x) => x.id === 'zoho_books');
      setZohoConn(
        zohoInfo
          ? {
              configured: zohoInfo.configured,
              connected: Boolean(zohoInfo.connection),
              external_org_id: zohoInfo.connection?.external_org_id ?? null,
              scopes_current: zohoInfo.connection?.scopes_current ?? true,
            }
          : null
      );
      const savedZohoOrg = zohoInfo?.connection?.external_org_id;
      if (savedZohoOrg) setZohoOrg((cur) => cur || savedZohoOrg);
      setHomeAgentId((cur) => cur || (ag.find((a) => a.name.includes('सामान्य'))?.id ?? ag[0]?.id ?? ''));
    } catch (e) {
      showError(e);
    } finally {
      setConversationsLoading(false);
    }
  }, [showError, loadAiProviders, loadIntegrations]);

  useEffect(() => {
    if (authSettled && isLoggedIn) {
      void loadAll();
    }
  }, [authSettled, isLoggedIn, loadAll]);

  async function loadUsage() {
    try {
      setUsageMe(await coworkCall<UsageMe>('/usage/me?days=30'));
    } catch {
      setUsageMe(null);
    }
    // Admin overview is OWNER/ADMIN-only server-side; calling it for every
    // user just yields a noisy 403. Skip it for non-admins.
    const isAdminUser = Boolean(
      user?.isSuperAdmin || user?.role === 'OWNER' || user?.role === 'ADMIN'
    );
    if (!isAdminUser) {
      setUsageAdmin(null);
      return;
    }
    try {
      setUsageAdmin(await coworkCall<UsageAdmin>('/usage/admin/overview?days=30'));
    } catch {
      setUsageAdmin(null);
    }
  }

  useEffect(() => {
    if (view === 'settings' && isLoggedIn) {
      void loadUsage();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view, isLoggedIn]);

  // Organization picker options for the connected Zoho Books token.
  // Errors (e.g. expired session) are surfaced instead of silently hiding
  // the picker, so the user knows to reconnect.
  useEffect(() => {
    if (view === 'connectors' && zohoConn?.connected) {
      coworkCall<ZohoOrgOption[]>('/connectors/zoho-books/organizations')
        .then((orgs) => setZohoOrgs(Array.isArray(orgs) ? orgs : []))
        .catch((e) => {
          setZohoOrgs([]);
          showError(e);
        });
    }
  }, [view, zohoConn?.connected, showError]);

  // Zoho OAuth callback lands here with ?cowork=connected
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('cowork') === 'connected') {
      showNotice('Connector jud gaya - list refresh ho rahi hai.');
      void loadAll();
      const url = new URL(window.location.href);
      url.searchParams.delete('cowork');
      window.history.replaceState({}, '', url.toString());
    }
  }, [showNotice, loadAll]);

  useEffect(() => {
    messagesRef.current?.scrollTo({ top: messagesRef.current.scrollHeight });
  }, [messages]);

  // Keep unsent chat input in memory by conversation; never reuse it for a different chat.
  useEffect(() => {
    if (!currentConvId) return;
    if (chatText || chatImg || chatMentions.length) {
      chatDraftsRef.current.set(currentConvId, { text: chatText, img: chatImg, mentions: chatMentions });
    } else {
      chatDraftsRef.current.delete(currentConvId);
    }
  }, [currentConvId, chatText, chatImg, chatMentions]);

  // Keep composer heights in sync when text is cleared/restored programmatically.
  useEffect(() => {
    autoGrowTextarea(document.getElementById('cw-home-input') as HTMLTextAreaElement | null);
    autoGrowTextarea(document.getElementById('cw-chat-input') as HTMLTextAreaElement | null);
  }, [homeText, chatText]);

  const skillName = useCallback(
    (id: string) => skills.find((s) => s.id === id)?.name ?? id.slice(0, 8),
    [skills]
  );

  function restoreChatComposer(id: string) {
    const draft = chatDraftsRef.current.get(id);
    setChatText(draft?.text ?? '');
    setChatImg(draft?.img ?? null);
    setChatMentions(draft?.mentions ?? []);
    setMentionOpenFor(null);
    setMcpPick(null);
  }

  async function createConversation(agentId?: string | null, fromSend = false): Promise<Conversation | null> {
    const blocked = switchBlockedNotice(!fromSend && sendingLockRef.current, creatingLockRef.current);
    if (blocked) {
      showNotice(blocked);
      return null;
    }
    creatingLockRef.current = true;
    // Invalidate an earlier pending open before the creation request starts.
    openSequencerRef.current?.next();
    historyPendingRef.current = null;
    setHistoryLoading(false);
    try {
      const row = await coworkCall<Conversation>('/conversations', {
        method: 'POST',
        body: JSON.stringify({ agentId: agentId ?? null }),
      });
      setConversations((prev) => [row, ...prev]);
      currentConvIdRef.current = row.id;
      setCurrentConvId(row.id);
      setCurrentConv(row);
      setMessages([]);
      setHistoryStaleReason(null);
      restoreChatComposer(row.id);
      return row;
    } finally {
      creatingLockRef.current = false;
    }
  }

  async function openConversation(id: string, retryControl?: HTMLButtonElement) {
    const blocked = switchBlockedNotice(sendingLockRef.current, creatingLockRef.current);
    if (blocked) {
      showNotice(blocked);
      return;
    }
    const sequence = openSequencerRef.current?.next() ?? 0;
    const isCurrent = () => openSequencerRef.current?.isCurrent(sequence) ?? false;
    historyPendingRef.current = sequence;
    setHistoryLoading(true);
    try {
      const detail = await coworkCall<{ conversation: Conversation; messages: Msg[]; messagesStale?: boolean; messagesStaleReason?: 'gone' | 'unavailable' | null }>(
        `/conversations/${id}`
      );
      if (!isCurrent()) return;
      if (!canApplyConversationOpen(isCurrent(), sendingLockRef.current, creatingLockRef.current)) {
        const waitNotice = switchBlockedNotice(sendingLockRef.current, creatingLockRef.current);
        if (waitNotice) showNotice(waitNotice);
        return;
      }
      const shouldRestore = shouldRestoreChatComposer(currentConvIdRef.current, id);
      currentConvIdRef.current = id;
      setCurrentConvId(id);
      setCurrentConv(detail.conversation);
      // When refreshing the same chat fails, keep any already displayed history.
      if (!detail.messagesStale || shouldRestore) {
        setMessages((detail.messages ?? []).filter((m) => m.text.trim()));
      }
      if (shouldRestore) restoreChatComposer(id);
      // If the retry control is about to disappear, preserve keyboard focus.
      // Do not steal focus if the user moved elsewhere while waiting.
      if (retryControl && document.activeElement === retryControl &&
          (!detail.messagesStale || detail.messagesStaleReason === 'gone')) {
        document.getElementById('cw-chat-input')?.focus();
      }
      setHistoryStaleReason(detail.messagesStale ? (detail.messagesStaleReason ?? 'unavailable') : null);
      setView('chat');
    } catch (e) {
      if (isCurrent()) showError(e);
    } finally {
      if (historyPendingRef.current === sequence) {
        historyPendingRef.current = null;
        setHistoryLoading(false);
      }
    }
  }

  async function retryHistory(control: HTMLButtonElement) {
    const id = currentConvIdRef.current;
    if (!id || historyPendingRef.current !== null || sendingLockRef.current || creatingLockRef.current) return;
    await openConversation(id, control);
  }

  function mentionPayload(source: 'home' | 'chat'): Array<Record<string, unknown>> | undefined {
    const mentions = source === 'home' ? homeMentions : chatMentions;
    if (!mentions.length) return undefined;
    return mentions.map((m) =>
      m.type === 'connector' && m.provider === 'zoho_books'
        ? {
            type: m.type,
            provider: m.provider,
            organizationId: zohoOrg.trim() || zohoConn?.external_org_id || undefined,
          }
        : m.type === 'kb'
          ? { type: m.type, id: m.id }
          : { type: m.type, id: m.id, toolName: m.toolName, args: m.args ?? {} }
    );
  }

  function addMention(source: 'home' | 'chat', m: ChatMentionUi) {
    const setMentions = source === 'home' ? setHomeMentions : setChatMentions;
    setMentions((prev) => {
      const exists = prev.some((x) => x.type === m.type && x.id === m.id && x.provider === m.provider && x.toolName === m.toolName);
      return exists ? prev : [...prev, m].slice(0, 5);
    });
  }

  function pickMention(source: 'home' | 'chat', m: ChatMentionUi) {
    addMention(source, m);
    const strip = (t: string) => t.replace(/(^|\s)@[\w-]*$/, '$1');
    if (source === 'home') setHomeText((t) => strip(t));
    else setChatText((t) => strip(t));
    // The picker has served its purpose: close it and return focus to the
    // composer so the user can keep typing the question right away.
    setMentionOpenFor(null);
    setMcpPick(null);
    const back = document.getElementById(source === 'home' ? 'cw-home-input' : 'cw-chat-input') as HTMLTextAreaElement | null;
    back?.focus();
  }

  function removeMention(source: 'home' | 'chat', index: number) {
    const setMentions = source === 'home' ? setHomeMentions : setChatMentions;
    setMentions((prev) => prev.filter((_, i) => i !== index));
  }

  function confirmMcpMention(source: 'home' | 'chat') {
    if (!mcpPick) return;
    if (!mcpToolName.trim()) {
      showError(new Error('MCP tool का नाम लिखना है'));
      return;
    }
    let args: Record<string, unknown> = {};
    if (mcpArgsText.trim()) {
      try {
        const parsed = JSON.parse(mcpArgsText) as unknown;
        if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
          showError(new Error('Tool args JSON ऑब्जेक्ट होना चाहिए'));
          return;
        }
        args = parsed as Record<string, unknown>;
      } catch {
        showError(new Error('Tool args का JSON अमान्य है'));
        return;
      }
    }
    pickMention(source, { type: 'mcp', id: mcpPick.id, toolName: mcpToolName.trim(), args, label: `${mcpPick.label}/${mcpToolName.trim()}` });
    setMcpPick(null);
    setMcpToolName('');
    setMcpArgsText('');
  }

  function mentionChips(source: 'home' | 'chat') {
    const mentions = source === 'home' ? homeMentions : chatMentions;
    if (!mentions.length) return null;
    return (
      <div className="cw-chips cw-mentionchips" aria-label="जुड़े संदर्भ">
        {mentions.map((m, i) => (
          <span key={i} className="cw-chip">
            {m.label}
            <button type="button" className="cw-chipx" aria-label={`संदर्भ हटाएँ: ${m.label}`} onClick={() => removeMention(source, i)}>
              ×
            </button>
          </span>
        ))}
      </div>
    );
  }

  function mentionPanel(source: 'home' | 'chat') {
    if (mentionOpenFor !== source) return null;
    const connected = connectorList.filter((c) => c.connection);
    return (
      <div
        className="cw-mentionpanel"
        role="group"
        aria-label="संदर्भ जोड़ें"
        ref={mentionPanelRef}
        onKeyDown={(e) => {
          if (e.key === 'Escape') {
            e.preventDefault();
            setMentionOpenFor(null);
            setMcpPick(null);
            const back = document.getElementById(source === 'home' ? 'cw-home-input' : 'cw-chat-input') as HTMLTextAreaElement | null;
            back?.focus();
          }
        }}
      >
        <div className="cw-mentionhead">
          <strong>संदर्भ जोड़ें</strong>
          <button type="button" className="cw-ghost" onClick={() => { setMentionOpenFor(null); setMcpPick(null); }}>
            बंद करें
          </button>
        </div>
        <div className="cw-mentiongroup">ज्ञान आधार</div>
        {kbs.length ? (
          kbs.map((kb) => (
            <button key={kb.id} type="button" className="cw-mentionitem" onClick={() => pickMention(source, { type: 'kb', id: kb.id, label: kb.name })}>
              {kb.name}
            </button>
          ))
        ) : (
          <p className="cw-formnote">अभी कोई ज्ञान आधार नहीं — पहले ज्ञान आधार बनाइए।</p>
        )}
        <div className="cw-mentiongroup">Connectors (जुड़े हुए)</div>
        {connected.length ? (
          connected.map((c) => (
            <button key={c.id} type="button" className="cw-mentionitem" onClick={() => pickMention(source, { type: 'connector', provider: c.id, label: c.name })}>
              {c.name} — live
            </button>
          ))
        ) : (
          <p className="cw-formnote">कोई connector जुड़ा नहीं — बाह्य संयोजन में Connect करें।</p>
        )}
        <div className="cw-mentiongroup">MCP servers</div>
        {integrations.mcpServers.length ? (
          integrations.mcpServers.map((srv) => (
            <button key={srv.id} type="button" className="cw-mentionitem" onClick={() => { setMcpPick({ id: srv.id, label: srv.name }); setMcpToolName(''); setMcpArgsText(''); }}>
              {srv.name}
            </button>
          ))
        ) : (
          <p className="cw-formnote">कोई MCP server नहीं — बाह्य संयोजन में जोड़िए।</p>
        )}
        {mcpPick ? (
          <div className="cw-mentionform">
            <label className="cw-field">
              Tool का नाम ({mcpPick.label})
              <input type="text" className="cw-input" placeholder="जैसे fetch_document" value={mcpToolName} onChange={(e) => setMcpToolName(e.target.value)} />
            </label>
            <label className="cw-field">
              Tool args (JSON, वैकल्पिक)
              <textarea className="cw-input" rows={2} placeholder={'{"id":"123"}'} value={mcpArgsText} onChange={(e) => setMcpArgsText(e.target.value)} />
            </label>
            <div className="cw-formactions">
              <button type="button" className="cw-accent" disabled={sending} onClick={() => confirmMcpMention(source)}>
                MCP जोड़ें
              </button>
              <button type="button" className="cw-ghost" onClick={() => setMcpPick(null)}>
                रद्द करें
              </button>
            </div>
          </div>
        ) : null}
      </div>
    );
  }

  function restoreFailedText(text: string) {
    setChatText(text);
    setView('chat');
    requestAnimationFrame(() => {
      const el = document.getElementById('cw-chat-input') as HTMLTextAreaElement | null;
      autoGrowTextarea(el);
      el?.focus();
    });
  }

  async function sendFrom(source: 'home' | 'chat', presetText?: string, convOverride?: Conversation | null) {
    const text = (presetText ?? (source === 'home' ? homeText : chatText)).trim();
    const img = presetText !== undefined ? null : source === 'home' ? homeImg : chatImg;
    if ((!text && !img) || sending || sendingLockRef.current) return;
    if (creatingLockRef.current) {
      const blocked = switchBlockedNotice(false, true);
      if (blocked) showNotice(blocked);
      return;
    }
    // Capture explicit composer input before creating/resetting a conversation.
    const mentionsPayload = presetText !== undefined ? undefined : mentionPayload(source);
    // Explicit selection is a request, not proof of what actually ran.
    const requestedProvider = selectedAiProvider || undefined;
    const requestedModel = aiProviders.find((p) => p.provider === requestedProvider)?.model;
    let responseRequestId: string | null = null;
    sendingLockRef.current = true;
    openSequencerRef.current?.next();
    historyPendingRef.current = null;
    setHistoryLoading(false);
    // Target conversation for this send, hoisted so the outer catch can
    // bind its error bubble to it as well (H4).
    let sendConvId: string | null = null;
    try {
      setErrorText('');
      let conv: Conversation | null = convOverride ?? currentConv;
      if (source === 'home' || !conv) {
        conv = await createConversation(source === 'home' ? homeAgentId || null : null, true);
      }
      if (!conv) return;
      sendConvId = conv.id;
      if (!isCurrentConversation(sendConvId, currentConvIdRef.current)) {
        showNotice('वार्तालाप बदल गया है — संदेश नहीं भेजा गया।');
        return;
      }
      const userMsg: Msg = {
        role: 'user',
        text: text || 'इस छवि में क्या है, बताओ।',
        imgPreview: img && img.preview.length <= 1_500_000 ? img.preview : undefined,
      };
      setMessages((prev) => [...prev, userMsg]);
      setView('chat');
      if (source === 'home') {
        setHomeText('');
        setHomeImg(null);
        setHomeMentions([]);
      } else {
        setChatText('');
        setChatImg(null);
        setChatMentions([]);
      }
      setSending(true);
      const content = img
        ? [
            { type: 'text', text: userMsg.text },
            { type: 'image', mimeType: img.mime, data: img.data },
          ]
        : userMsg.text;
      setMentionOpenFor(null);
      setMcpPick(null);
      setMessages((prev) => [...prev, { role: 'assistant', text: '' }]);
      // H4: stream updates are bound to the conversation the send started
      // in. If the user somehow ends up elsewhere, live messages/header are
      // left untouched (the reply is still in server history on reopen).
      const targetsCurrentConv = () => isCurrentConversation(conv.id, currentConvIdRef.current);
      const setAssistantText = (text: string) => {
        if (!targetsCurrentConv()) return;
        setMessages((prev) => {
          if (!targetsCurrentConv() || !prev.length || prev[prev.length - 1].role !== 'assistant') return prev;
          const copy = [...prev];
          copy[copy.length - 1] = { role: 'assistant', text };
          return copy;
        });
      };
      let streamedText = '';
      const appendDelta = (delta: string) => {
        streamedText += delta;
        if (!targetsCurrentConv()) return;
        setMessages((prev) => {
          if (!targetsCurrentConv() || !prev.length) return prev;
          const copy = [...prev];
          const last = copy[copy.length - 1];
          if (last.role !== 'assistant') return prev;
          copy[copy.length - 1] = { ...last, text: last.text + delta };
          return copy;
        });
      };
      try {
        // One user action dispatches one stream request. No automatic POST
        // retry on network failure, silent EOF or partial output, because
        // absence of a response cannot prove the upstream run never started.
        let reply: string;
        try {
          reply = await streamSend(conv.id, content, appendDelta, requestedProvider, mentionsPayload, (id) => { responseRequestId = id; });
        } catch (streamErr) {
          if (streamedText.trim()) {
            setAssistantText(
              `${streamedText}\n\n(स्ट्रीम टूटी — ऊपर आंशिक उत्तर दिख रहा है; फिर से भेजने के लिए स्वयं भेजिए।)`
            );
          }
          throw streamErr;
        }
        setAssistantText(reply);
        // A completed new run supersedes the missing-thread warning, but
        // does not prove that the former checkpoint/history was recovered.
        if (targetsCurrentConv() && historyStaleReason === 'gone') {
          setHistoryStaleReason(null);
          showNotice('नया उत्तर उपलब्ध है; पुराना इतिहास लौटने की पुष्टि नहीं है।');
        }
      } catch (e) {
        if (targetsCurrentConv()) {
          const errorReport = captureAdminReport(e, requestedProvider, requestedModel, conv.id, responseRequestId);
          const friendly = friendlySendError(e);
          setMessages((prev) => {
            if (!targetsCurrentConv() || !prev.length) return prev;
            const copy = [...prev];
            const last = copy[copy.length - 1];
            if (last.role !== 'assistant') return prev;
            copy[copy.length - 1] = {
              ...last, errorReport,
              ...(streamedText.trim() ? {} : { text: friendly, failedText: userMsg.text }),
            };
            return copy;
          });
        }
      }
      if (!targetsCurrentConv()) showNotice('मूल वार्तालाप खोलकर अनुरोध की स्थिति देखिए।');
      const refreshed = await coworkCall<Conversation[]>('/conversations').catch(() => null);
      if (refreshed) {
        setConversations(refreshed);
        // The server derives the title from the first message; mirror it in
        // the header instead of leaving the fresh "नवीन वार्तालाप" title.
        // Header (like messages) only updates when this conversation is
        // still the one on screen (H4).
        const fresh = conv ? refreshed.find((cv) => cv.id === conv.id) : undefined;
        if (fresh && isCurrentConversation(conv.id, currentConvIdRef.current)) setCurrentConv(fresh);
      }
    } catch (e) {
      // Outer failures (e.g. conversation creation): append the error bubble
      // only into the conversation this send targeted — never into one the
      // user has since opened (H4).
      if (sendConvId && isCurrentConversation(sendConvId, currentConvIdRef.current)) {
        const errorReport = captureAdminReport(e, requestedProvider, requestedModel, sendConvId, responseRequestId);
        setMessages((prev) => [
          ...prev,
          {
            role: 'assistant',
            text: friendlySendError(e),
            failedText: text || undefined,
            errorReport,
          },
        ]);
      } else {
        showError(e);
      }
    } finally {
      setSending(false);
      sendingLockRef.current = false;
    }
  }

  function startWithPrompt(prompt: string, agentNamePart?: string) {
    const agent = agentNamePart
      ? (agents.find((a) => a.name.includes(agentNamePart)) ?? null)
      : null;
    if (agent) setHomeAgentId(agent.id);
    void (async () => {
      try {
        // Pass the just-created conversation explicitly: reading currentConv
        // state here would be the stale pre-create value and sendFrom would
        // create a second (empty) conversation alongside this one.
        const conv = await createConversation(agent?.id ?? null);
        if (conv) await sendFrom('chat', prompt, conv);
      } catch (e) {
        showError(e);
      }
    })();
  }

  function onPickImage(source: 'home' | 'chat', file: File | undefined) {
    if (!file) return;
    if (file.size > 8 * 1024 * 1024) {
      showError(new Error('छवि बहुत बड़ी है (अधिकतम 8 MB)'));
      return;
    }
    const imageConvId = currentConvIdRef.current;
    const reader = new FileReader();
    reader.onload = () => {
      if (!canApplyPickedImage(source, imageConvId, currentConvIdRef.current)) {
        showNotice('वार्तालाप बदल गया — छवि जोड़ने के लिए उसे फिर चुनिए।');
        return;
      }
      const dataUrl = String(reader.result ?? '');
      const pending: PendingImg = {
        data: dataUrl.split(',')[1] ?? '',
        mime: file.type || 'image/jpeg',
        preview: dataUrl,
        name: file.name,
      };
      if (source === 'home') setHomeImg(pending);
      else setChatImg(pending);
    };
    reader.readAsDataURL(file);
  }

  async function handleCreateAgent() {
    if (mutating) return;
    if (!agName.trim() || !agDesc.trim()) {
      showError(new Error('सहायक का नाम और कार्य दोनों लिखना है'));
      return;
    }
    setMutating(true);
    try {
      const row = await coworkCall<Agent>('/agents', {
        method: 'POST',
        body: JSON.stringify({ name: agName.trim(), description: agDesc.trim(), skills: agSkills }),
      });
      setAgents((prev) => [...prev, row]);
      setAgName('');
      setAgDesc('');
      setAgSkills([]);
      setAgentFormOpen(false);
      showNotice(`सहायक बन गया: ${row.name}`);
    } catch (e) {
      showError(e);
    } finally {
      setMutating(false);
    }
  }

  async function handleDeleteAgent(id: string) {
    if (!window.confirm('यह सहायक हटाएँ?')) return;
    if (mutating) return;
    setMutating(true);
    try {
      await coworkCall(`/agents/${id}`, { method: 'DELETE' });
      setAgents((prev) => prev.filter((a) => a.id !== id));
      showNotice('सहायक हटा दिया');
    } catch (e) {
      showError(e);
    } finally {
      setMutating(false);
    }
  }

  async function handleToggleSkill(skill: Skill, enabled: boolean) {
    if (mutating) return;
    setMutating(true);
    try {
      await coworkCall(`/skills/${skill.id}/toggle`, {
        method: 'POST',
        body: JSON.stringify({ enabled }),
      });
      setSkills((prev) => prev.map((s) => (s.id === skill.id ? { ...s, enabled } : s)));
    } catch (e) {
      showError(e);
    } finally {
      setMutating(false);
    }
  }

  async function handleCreateSkill() {
    if (!skName.trim() || !skDesc.trim()) {
      showError(new Error('कौशल का नाम और विवरण लिखना है'));
      return;
    }
    if (mutating) return;
    setMutating(true);
    try {
      const row = await coworkCall<Skill>('/skills', {
        method: 'POST',
        body: JSON.stringify({
          name: skName.trim(),
          description: skDesc.trim(),
          instructions: skBody.trim() || undefined,
        }),
      });
      setSkills((prev) => [row, ...prev]);
      setSkName('');
      setSkDesc('');
      setSkBody('');
      setSkillFormOpen(false);
      showNotice(`कौशल सुरक्षित हो गया: ${row.name}`);
    } catch (e) {
      showError(e);
    } finally {
      setMutating(false);
    }
  }

  async function handleDeleteSkill(id: string) {
    if (!window.confirm('यह कौशल हटाएँ?')) return;
    if (mutating) return;
    setMutating(true);
    try {
      await coworkCall(`/skills/${id}`, { method: 'DELETE' });
      setSkills((prev) => prev.filter((s) => s.id !== id));
      showNotice('कौशल हटा दिया');
    } catch (e) {
      showError(e);
    } finally {
      setMutating(false);
    }
  }

  async function handleCreateSchedule() {
    if (!scName.trim() || !scPrompt.trim()) {
      showError(new Error('कार्य का नाम और सहायक के लिए निर्देश दोनों लिखना है'));
      return;
    }
    if (mutating) return;
    setMutating(true);
    try {
      const row = await coworkCall<Schedule>('/schedules', {
        method: 'POST',
        body: JSON.stringify({
          name: scName.trim(),
          prompt: scPrompt.trim(),
          cronExpr: scCron.trim() || '0 9 * * *',
        }),
      });
      setSchedules((prev) => [row, ...prev]);
      setScName('');
      setScPrompt('');
      setScCron('');
      showNotice(`नियत कार्य जुड़ गया: ${row.name}`);
    } catch (e) {
      showError(e);
    } finally {
      setMutating(false);
    }
  }

  async function handleRunSchedule(id: string) {
    if (mutating) return;
    setMutating(true);
    try {
      setErrorText('');
      const res = await coworkCall<{ conversationId: string; reply: string }>(
        `/schedules/${id}/run-now`,
        { method: 'POST', body: '{}' },
        180000
      );
      showNotice('नियत कार्य चल गया — वार्तालाप खुल रहा है');
      await openConversation(res.conversationId);
      const refreshed = await coworkCall<Schedule[]>('/schedules').catch(() => null);
      if (refreshed) setSchedules(refreshed);
    } catch (e) {
      showError(e);
    } finally {
      setMutating(false);
    }
  }

  async function handleToggleSchedule(s: Schedule, enabled: boolean) {
    if (mutating) return;
    setMutating(true);
    try {
      await coworkCall(`/schedules/${s.id}`, {
        method: 'PUT',
        body: JSON.stringify({ enabled }),
      });
      setSchedules((prev) => prev.map((x) => (x.id === s.id ? { ...x, enabled } : x)));
    } catch (e) {
      showError(e);
    } finally {
      setMutating(false);
    }
  }

  async function handleDeleteSchedule(id: string) {
    if (!window.confirm('यह नियत कार्य हटाएँ?')) return;
    if (mutating) return;
    setMutating(true);
    try {
      await coworkCall(`/schedules/${id}`, { method: 'DELETE' });
      setSchedules((prev) => prev.filter((s) => s.id !== id));
      showNotice('नियत कार्य हटा दिया');
    } catch (e) {
      showError(e);
    } finally {
      setMutating(false);
    }
  }

  async function handleCreateKb() {
    if (!kbName.trim()) {
      showError(new Error('ज्ञान आधार का नाम लिखना है'));
      return;
    }
    if (mutating) return;
    setMutating(true);
    try {
      const row = await coworkCall<Kb>('/knowledge-bases', {
        method: 'POST',
        body: JSON.stringify({ name: kbName.trim() }),
      });
      setKbs((prev) => [row, ...prev]);
      setKbSelectId(row.id);
      setKbName('');
      showNotice(`ज्ञान आधार बन गया: ${row.name}`);
    } catch (e) {
      showError(e);
    } finally {
      setMutating(false);
    }
  }

  async function handleAddDoc() {
    const kbId = kbSelectId || kbs[0]?.id;
    if (!kbId) {
      showError(new Error('पहले ज्ञान आधार बनाइए'));
      return;
    }
    if (!docTitle.trim() || !docBody.trim()) {
      showError(new Error('दस्तावेज़ का शीर्षक और सामग्री दोनों चाहिए'));
      return;
    }
    if (mutating) return;
    setMutating(true);
    try {
      const doc = await coworkCall<KbDoc>(`/knowledge-bases/${kbId}/documents`, {
        method: 'POST',
        body: JSON.stringify({ title: docTitle.trim(), body: docBody.trim() }),
      });
      setKbs((prev) =>
        prev.map((k) => (k.id === kbId ? { ...k, documents: [doc, ...k.documents] } : k))
      );
      setDocTitle('');
      setDocBody('');
      showNotice('दस्तावेज़ जुड़ गया');
    } catch (e) {
      showError(e);
    } finally {
      setMutating(false);
    }
  }

  async function handleAttachDoc() {
    const kbId = kbSelectId || kbs[0]?.id;
    if (!kbId) {
      showError(new Error('पहले ज्ञान आधार बनाइए'));
      return;
    }
    if (docSource === 'manual') return;
    let payload: Record<string, unknown>;
    if (docSource === 'url') {
      const url = attachUrl.trim();
      if (!url) {
        showError(new Error('दस्तावेज़ का URL लिखना है'));
        return;
      }
      if (!url.startsWith('https://')) {
        showError(new Error('दस्तावेज़ URL केवल HTTPS होना चाहिए'));
        return;
      }
      payload = { source: 'url', url };
    } else if (docSource === 'custom_api') {
      if (!attachIntegrationId) {
        showError(new Error('कस्टम API चुनिए'));
        return;
      }
      payload = { source: 'custom_api', integrationId: attachIntegrationId };
    } else if (docSource === 'mcp') {
      if (!attachIntegrationId) {
        showError(new Error('MCP सर्वर चुनिए'));
        return;
      }
      if (!attachToolName.trim()) {
        showError(new Error('MCP टूल का नाम लिखना है'));
        return;
      }
      let args: Record<string, unknown> = {};
      if (attachArgs.trim()) {
        try {
          const parsed = JSON.parse(attachArgs) as unknown;
          if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
            showError(new Error('टूल तर्क JSON ऑब्जेक्ट होना चाहिए'));
            return;
          }
          args = parsed as Record<string, unknown>;
        } catch {
          showError(new Error('टूल तर्क का JSON अमान्य है'));
          return;
        }
      }
      payload = {
        source: 'mcp',
        integrationId: attachIntegrationId,
        toolName: attachToolName.trim(),
        args,
      };
    } else if (docSource === 'connector') {
      if (!attachIntegrationId) {
        showError(new Error('कनेक्टर चुनिए'));
        return;
      }
      payload = {
        source: 'connector',
        provider: attachIntegrationId,
        query: attachUrl.trim() || undefined,
        max: 20,
      };
    } else {
      if (!zohoOrg.trim()) {
        showError(new Error('संगठन आईडी चाहिए'));
        return;
      }
      payload = {
        source: 'zoho',
        organizationId: zohoOrg.trim(),
        module: zohoModule,
        // Empty record id (or module without id) attaches a latest-records snapshot.
        invoiceId: zohoInvoiceId.trim() || undefined,
      };
    }
    if (mutating) return;
    setMutating(true);
    try {
      const added = await coworkCall<KbDoc[]>(`/knowledge-bases/${kbId}/documents/attach`, {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      setKbs((prev) =>
        prev.map((k) =>
          k.id === kbId ? { ...k, documents: [...added, ...k.documents] } : k
        )
      );
      if (docSource === 'url') setAttachUrl('');
      if (docSource === 'mcp') setAttachArgs('');
      if (docSource === 'zoho') {
        setZohoInvoiceId('');
        setZohoModule('invoices');
      }
      showNotice(
        added.length === 1 ? 'दस्तावेज़ जुड़ गया' : `${added.length} दस्तावेज़ जुड़ गए`
      );
    } catch (e) {
      showError(e);
    } finally {
      setMutating(false);
    }
  }

  async function handleDeleteKb(id: string) {
    if (!window.confirm('यह ज्ञान आधार और इसके सारे दस्तावेज़ हटाएँ?')) return;
    if (mutating) return;
    setMutating(true);
    try {
      await coworkCall(`/knowledge-bases/${id}`, { method: 'DELETE' });
      setKbs((prev) => prev.filter((k) => k.id !== id));
      showNotice('ज्ञान आधार हटा दिया');
    } catch (e) {
      showError(e);
    } finally {
      setMutating(false);
    }
  }

  async function handleDeleteDoc(kbId: string, docId: string) {
    if (mutating) return;
    setMutating(true);
    try {
      await coworkCall(`/knowledge-bases/${kbId}/documents/${docId}`, { method: 'DELETE' });
      setKbs((prev) =>
        prev.map((k) =>
          k.id === kbId ? { ...k, documents: k.documents.filter((d) => d.id !== docId) } : k
        )
      );
    } catch (e) {
      showError(e);
    } finally {
      setMutating(false);
    }
  }

  async function handleConnectorConnect(provider: string) {
    try {
      const res = await coworkCall<{ authorizeUrl: string }>(`/connectors/${provider}/start?format=json`);
      if (!res.authorizeUrl.startsWith('https://')) {
        showError(new Error('अमान्य authorize URL'));
        return;
      }
      window.location.href = res.authorizeUrl;
    } catch (e) {
      showError(e);
    }
  }

  async function handleConnectorDisconnect(provider: string) {
    if (!window.confirm('कनेक्शन हटाएँ?')) return;
    try {
      await coworkCall(`/connectors/${provider}`, { method: 'DELETE' });
      await loadAll();
      showNotice('कनेक्शन हटा दिया');
    } catch (e) {
      showError(e);
    }
  }

  async function handleConnectorTest(provider: string) {
    try {
      const docs = await coworkCall<any[]>(`/connectors/${provider}/documents?max=5`);
      showNotice(`${provider}: ${docs.length} दस्तावेज़ मिले`);
    } catch (e) {
      showError(e);
    }
  }

  async function handleZohoConnect() {
    try {
      const res = await coworkCall<{ authorizeUrl: string }>('/connectors/zoho-books/start?format=json');
      if (!res.authorizeUrl.startsWith('https://accounts.zoho.in/')) {
        showError(new Error('अमान्य संयोजन पता मिला — कनेक्ट नहीं किया गया'));
        return;
      }
      window.location.href = res.authorizeUrl;
    } catch (e) {
      showError(e);
    }
  }

  async function handleSaveZohoOrg(orgOverride?: string) {
    const orgId = (orgOverride ?? zohoOrg).trim();
    if (!orgId || !zohoConn?.connected || orgId === zohoConn.external_org_id) return;
    if (!/^\d{6,32}$/.test(orgId)) {
      showError(new Error('संगठन आईडी 6-32 अंकों की होनी चाहिए'));
      return;
    }
    try {
      await coworkCall('/connectors/zoho-books/org', {
        method: 'PATCH',
        body: JSON.stringify({ organizationId: orgId }),
      });
      setZohoConn((prev) => (prev ? { ...prev, external_org_id: orgId } : prev));
    } catch (e) {
      showError(e);
    }
  }

  async function handleZohoInvoices() {
    setZohoBusy(true);
    try {
      const org = zohoOrg.trim();
      // Empty org is allowed: the server falls back to the saved org, or
      // auto-detects when the connected token sees exactly one organization.
      const list = await coworkCall<ZohoInvoice[]>(
        org
          ? `/connectors/zoho-books/invoices?organization_id=${encodeURIComponent(org)}`
          : '/connectors/zoho-books/invoices'
      );
      setZohoInvoices(list);
      if (org) {
        setZohoConn((prev) => (prev ? { ...prev, external_org_id: org } : prev));
      } else {
        // Fill the org field from the server-saved (auto-detected) value.
        void loadAll();
      }
      if (!list.length) showNotice('कोई इनवॉयस नहीं मिला');
    } catch (e) {
      showError(e);
    } finally {
      setZohoBusy(false);
    }
  }

  async function downloadZohoPdf(inv: ZohoInvoice) {
    if (zohoBusy) return;
    setZohoBusy(true);
    try {
      const org = zohoOrg.trim() || zohoConn?.external_org_id || '';
      const path = `/connectors/zoho-books/invoices/${encodeURIComponent(inv.id)}/pdf${org ? `?organization_id=${encodeURIComponent(org)}` : ''}`;
      const blob = await coworkBlob(path, 60000);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `invoice-${inv.number || inv.id}.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (e) {
      showError(e);
    } finally {
      setZohoBusy(false);
    }
  }

  function openApproval(inv: ZohoInvoice) {
    setApprovalStatus('sent');
    setApprovalUi({ kind: 'zoho', inv });
  }

  function openGithubApproval(wf: GhWorkflow) {
    setApprovalRef('main');
    setApprovalUi({ kind: 'github', wf });
  }

  async function createApprovalForUi(allow: boolean): Promise<{ id: string }> {
    const target = approvalUi;
    if (!target) throw new Error('कोई कार्रवाई चयनित नहीं है');
    let provider: string;
    let action: string;
    let payload: Record<string, unknown>;
    if (target.kind === 'zoho') {
      const org = zohoOrg.trim() || zohoConn?.external_org_id || '';
      if (!org) throw new Error('पहले संगठन आईडी डालें या ऊपर से संगठन चुनें');
      provider = 'zoho_books';
      action = 'zoho_invoice_status';
      payload = { invoiceId: target.inv.id, organizationId: org, status: approvalStatus };
    } else {
      const parts = ghRepo.trim().split('/');
      provider = 'github';
      action = 'github_workflow_dispatch';
      payload = {
        owner: parts[0] ?? '',
        repo: parts[1] ?? '',
        workflowId: target.wf.id,
        ref: approvalRef.trim() || 'main',
      };
    }
    const created = await coworkCall<{ id: string }>('/approvals', {
      method: 'POST',
      body: JSON.stringify({ provider, action, payload }),
    });
    await coworkCall(`/approvals/${created.id}/decide`, {
      method: 'POST',
      body: JSON.stringify({ allow }),
    });
    return created;
  }

  async function handleApprovalAllow() {
    const target = approvalUi;
    if (!target || approvalBusy) return;
    setApprovalBusy(true);
    try {
      const created = await createApprovalForUi(true);
      await coworkCall(`/approvals/${created.id}/execute`, {
        method: 'POST',
        body: JSON.stringify({}),
      });
      setApprovalUi(null);
      if (target.kind === 'zoho') {
        showNotice('ज़ोहो बुक्स में invoice स्थिति बदल दी गई');
        void handleZohoInvoices();
      } else {
        showNotice('GitHub workflow चला दिया गया — runs में स्थिति देखिए');
        void handleGithubRuns();
      }
    } catch (e) {
      showError(e);
    } finally {
      setApprovalBusy(false);
    }
  }

  async function handleApprovalDeny() {
    const target = approvalUi;
    if (!target || approvalBusy) return;
    setApprovalBusy(true);
    try {
      await createApprovalForUi(false).catch(() => undefined);
      showNotice(
        target.kind === 'zoho'
          ? 'अस्वीकार किया गया — ज़ोहो बुक्स में कोई बदलाव नहीं हुआ'
          : 'अस्वीकार किया गया — workflow नहीं चला'
      );
    } finally {
      setApprovalBusy(false);
      setApprovalUi(null);
    }
  }

  async function handleGithubWorkflows() {
    if (ghBusy) return;
    if (!ghRepo.trim()) {
      showError(new Error('repository owner/repo प्रारूप में लिखिए'));
      return;
    }
    setGhBusy(true);
    try {
      const list = await coworkCall<GhWorkflow[]>(
        `/connectors/github/workflows?repo=${encodeURIComponent(ghRepo.trim())}`
      );
      setGhWorkflows(list);
      if (!list.length) showNotice('कोई workflow नहीं मिला');
    } catch (e) {
      showError(e);
    } finally {
      setGhBusy(false);
    }
  }

  async function handleGithubRuns(workflowId?: string) {
    if (ghBusy) return;
    if (!ghRepo.trim()) {
      showError(new Error('repository owner/repo प्रारूप में लिखिए'));
      return;
    }
    setGhBusy(true);
    try {
      const qs = workflowId ? `&workflow_id=${encodeURIComponent(workflowId)}` : '';
      const list = await coworkCall<GhRun[]>(
        `/connectors/github/runs?repo=${encodeURIComponent(ghRepo.trim())}${qs}`
      );
      setGhRuns(list);
      if (!list.length) showNotice('कोई run नहीं मिला');
    } catch (e) {
      showError(e);
    } finally {
      setGhBusy(false);
    }
  }

  async function handleZohoReconnect() {
    if (!window.confirm('ज़ोहो बुक्स रीकनेक्ट करें? नया consent screen खुलेगा और सभी modules के पूरे permissions मिलेंगे।')) return;
    try {
      await coworkCall('/connectors/zoho-books', { method: 'DELETE' });
      const res = await coworkCall<{ authorizeUrl: string }>('/connectors/zoho-books/start?format=json');
      if (!res.authorizeUrl.startsWith('https://accounts.zoho.in/')) {
        showError(new Error('अमान्य संयोजन पता मिला — कनेक्ट नहीं किया गया'));
        return;
      }
      window.location.href = res.authorizeUrl;
    } catch (e) {
      showError(e);
    }
  }

  async function handleGithubReconnect() {
    if (!window.confirm('GitHub रीकनेक्ट करें? नया consent screen खुलेगा (workflow अनुमति समेत)।')) return;
    try {
      await coworkCall('/connectors/github', { method: 'DELETE' });
      await handleConnectorConnect('github');
    } catch (e) {
      showError(e);
    }
  }

  async function handleZohoDisconnect() {
    if (!window.confirm('ज़ोहो बुक्स कनेक्शन हटाएँ?')) return;
    try {
      await coworkCall('/connectors/zoho-books', { method: 'DELETE' });
      setZohoConn((prev) => (prev ? { ...prev, connected: false, external_org_id: null } : prev));
      setZohoInvoices([]);
      showNotice('कनेक्शन हटा दिया');
    } catch (e) {
      showError(e);
    }
  }

  async function handleNewChat() {
    if (mutating) return;
    const blocked = switchBlockedNotice(sendingLockRef.current, creatingLockRef.current);
    if (blocked) {
      showNotice(blocked);
      return;
    }
    setMutating(true);
    try {
      const conv = await createConversation(null);
      if (conv) setView('chat');
    } catch (e) {
      showError(e);
    } finally {
      setMutating(false);
    }
  }

  const connOk = status?.configured && status?.reachable;
  // Hide leftover empty conversations (default title, never messaged) from
  // the sidebar clutter, except the one currently open.
  const visibleConvs = conversations.filter(
    (cv) => cv.id === currentConvId || cv.title !== 'नवीन वार्तालाप'
  );
  const githubInfo = connectorList.find((c) => c.id === 'github');
  const ghNeedsWorkflow = Boolean(
    githubInfo?.connection &&
      !(githubInfo.connection.scopes ?? '').split(/[\s,]+/).includes('workflow')
  );
  const activeAi = activeAiProvider(aiProviders);
  const aiChipLabel = activeAi ? providerChipLabel(activeAi) : 'डिफ़ॉल्ट AI इंजन';
  const displayName = user?.name?.trim() || 'नास्वेन उपयोगकर्ता';
  const userInitials = displayName
    .split(/\s+/)
    .map((w) => w[0])
    .slice(0, 2)
    .join('');

  if (!authSettled) {
    return authStalled ? <AuthStalledScreen /> : <AuthLoadingScreen />;
  }

  if (!isLoggedIn) {
    return <GuestLanding />;
  }

  return (
    <div className="cw-root">
      <aside className="cw-sidebar" aria-label="वर्कस्पेस नेविगेशन">
        <div className="cw-brand">
          <BrandMark />
          <div className="cw-brandtxt">
            <div className="cw-brand-name">नास्वेन</div>
            <div className="cw-brand-sub">कोवर्क वर्कस्पेस</div>
          </div>
        </div>

        <button
          type="button"
          className="cw-newchat"
          aria-label="नवीन वार्तालाप"
          onClick={() => void handleNewChat()}
        >
          <Icon d="M12 5v14M5 12h14" />
          <span className="cw-navlabel">नवीन वार्तालाप</span>
        </button>

        <nav className="cw-nav" aria-label="मुख्य मेनू">
          {NAV.map((n) => (
            <button
              type="button"
              key={n.view}
              aria-label={n.label}
              aria-current={view === n.view ? 'page' : undefined}
              className={`cw-navitem ${view === n.view ? 'cw-active' : ''}`}
              onClick={() => setView(n.view)}
            >
              <Icon d={n.icon} />
              <span className="cw-navlabel">{n.label}</span>
              <span className="cw-navlabel-m" aria-hidden="true">{n.short}</span>
            </button>
          ))}
        </nav>

        <div className="cw-recent">
          <div className="cw-recent-title cw-navlabel">पूर्व वार्तालाप</div>
          {conversationsLoading ? (
            <div className="cw-mutedtext" style={{ padding: '0 10px' }}>
              <span className="cw-skel" style={{ width: 120, height: 20 }} aria-hidden="true" />
            </div>
          ) : visibleConvs.length === 0 ? (
            <div className="cw-mutedtext" style={{ padding: '0 10px' }}>
              अभी कोई वार्तालाप नहीं
            </div>
          ) : (
            visibleConvs.slice(0, 14).map((cv) => (
              <button
                type="button"
                key={cv.id}
                className={`cw-recent-item ${cv.id === currentConvId ? 'cw-active' : ''}`}
                aria-current={cv.id === currentConvId ? 'true' : undefined}
                onClick={() => void openConversation(cv.id)}
              >
                {cv.title}
              </button>
            ))
          )}
        </div>

        <div className="cw-foot">
          <div className="cw-conn">
            <span
              className={`cw-dot ${status ? (connOk ? 'cw-dot-ok' : 'cw-dot-bad') : ''}`}
              aria-hidden="true"
            />
            <span className="cw-conntext">
              {status ? (connOk ? 'लैंगग्राफ़ सेवा चालू है' : 'लैंगग्राफ़ सेवा नहीं मिली') : 'सेवा-स्थिति देख रहे हैं…'}
            </span>
          </div>
          <button
            type="button"
            aria-label="विन्यास"
            aria-current={view === 'settings' ? 'page' : undefined}
            className={`cw-navitem ${view === 'settings' ? 'cw-active' : ''}`}
            onClick={() => setView('settings')}
          >
            <Icon d="M12 12h.01 M12 3v3 M12 18v3 M3 12h3 M18 12h3 M5.2 5.2l2.1 2.1 M16.7 16.7l2.1 2.1 M18.8 5.2l-2.1 2.1 M7.3 16.7l-2.1 2.1" />
            <span className="cw-navlabel">विन्यास</span>
            <span className="cw-navlabel-m" aria-hidden="true">विन्यास</span>
          </button>
          <div className="cw-usercard">
            <span className="cw-useravatar" aria-hidden="true">
              {userInitials || 'न'}
            </span>
            <div className="cw-userinfo">
              <div className="cw-username" title={displayName}>{displayName}</div>
              <div className="cw-useremail" title={user?.email || 'साइन-इन'}>{user?.email || 'साइन-इन'}</div>
            </div>
            <button
              type="button"
              className="cw-logout"
              aria-label="लॉगआउट करें"
              title="लॉगआउट करें"
              disabled={isLoggingOut}
              onClick={logout}
            >
              {isLoggingOut ? (
                <span className="cw-spinner cw-spinner-sm" aria-hidden="true" />
              ) : (
                <>
                  <Icon d="M15 4.5H6.5a2 2 0 0 0-2 2v11a2 2 0 0 0 2 2H15 M10 12h10 M17 8.5 20.5 12 17 15.5" />
                  <span className="cw-logout-label">लॉगआउट</span>
                </>
              )}
            </button>
          </div>
        </div>
      </aside>

      <a
        href="#main-content"
        className="cw-skip"
        onClick={(e) => {
          e.preventDefault();
          const el = document.getElementById('main-content');
          if (el) el.focus();
        }}
      >
        मुख्य सामग्री पर जाएँ
      </a>
      <main id="main-content" className="cw-main" tabIndex={-1}>
        {errorText ? (
          <div className="cw-banner cw-banner-err" role="alert">
            {errorText}
          </div>
        ) : null}
        {notice ? (
          <div className="cw-banner cw-banner-ok" role="status">
            {notice}
          </div>
        ) : null}

        {view === 'home' && (
          <div className="cw-home">
            <h1 className="cw-greeting">नमस्ते! आज क्या कार्य करवाना है?</h1>
            <p className="cw-greeting-sub">
              कार्य लिखिए — सहायक दस्तावेज़ों, आँकड़ों और साधनों के साथ कार्य करेगा। या पहले एक सहायक बना लीजिए जो
              बार-बार वही कार्य करे।
            </p>

            <div className="cw-composer">
              {homeImg ? (
                <div className="cw-imgchip">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={homeImg.preview} alt="" />
                  <span>{homeImg.name}</span>
                  <button
                    type="button"
                    className="cw-chipx"
                    onClick={() => setHomeImg(null)}
                    aria-label="छवि हटाइए"
                    title="छवि हटाइए"
                  >
                    ×
                  </button>
                </div>
              ) : null}
              <textarea
                id="cw-home-input"
                rows={2}
                maxLength={8000}
                aria-label="कार्य का निर्देश"
                aria-describedby="cw-home-limit"
                placeholder="कौन सा कार्य करवाना है? लिखिए या छवि लगाइए…"
                value={homeText}
                onChange={(e) => { autoGrowTextarea(e.currentTarget); setHomeText(e.target.value); if (/(^|\s)@[\w-]*$/.test(e.target.value)) setMentionOpenFor('home'); else setMentionOpenFor((cur) => (cur === 'home' ? null : cur)); }}
                onCompositionStart={() => composerImeRef.current.home.start()}
                onCompositionEnd={() => composerImeRef.current.home.end(performance.now())}
                onBlur={() => composerImeRef.current.home.reset()}
                onKeyDown={(e) => {
                  const event = { key: e.key, shiftKey: e.shiftKey, isComposing: e.nativeEvent.isComposing, keyCode: e.nativeEvent.keyCode };
                  if (composerImeRef.current.home.blocks(event, performance.now())) return;
                  if (handleMentionKeyDown('home', e)) return;
                  if (shouldSendOnEnter(event)) {
                    e.preventDefault();
                    void sendFrom('home');
                  }
                }}
              />
              <span id="cw-home-limit" className={`cw-fieldnote cw-limitnote ${homeText.length > 7600 ? 'cw-limit-near' : ''}`}>
                {homeText.length} / 8000 अक्षर
              </span>
              <div className="cw-bar">
                <label className="cw-toolbtn" title="छवि लगाइए">
                  <Icon d="M3.5 5h17v14h-17z M9 10h.01 M4 18l5.2-5.2 3.2 3.2L17 11.5l3 3.2" />
                  <input
                    type="file"
                    accept="image/*"
                    aria-label="छवि चुनें"
                    style={{ position: 'absolute', width: 1, height: 1, opacity: 0 }}
                    onChange={(e) => {
                      onPickImage('home', e.target.files?.[0]);
                      e.target.value = '';
                    }}
                  />
                </label>
                <button
                  type="button"
                  className="cw-toolbtn cw-mentionbtn"
                  aria-label="संदर्भ जोड़ें — ज्ञान आधार, connector या MCP"
                  title="@ संदर्भ जोड़ें"
                  onClick={() => { setMentionOpenFor((cur) => (cur === 'home' ? null : 'home')); setMcpPick(null); }}
                >
                  @
                </button>
                <select
                  className="cw-select"
                  aria-label="सहायक चुनिए"
                  value={homeAgentId}
                  onChange={(e) => setHomeAgentId(e.target.value)}
                >
                  {agents.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name}
                    </option>
                  ))}
                </select>
                {selectableAiProviders(aiProviders).length ? (
                  <select
                    className="cw-select cw-modelselect"
                    aria-label="AI मॉडल चुनें"
                    value={selectedAiProvider}
                    onChange={(e) => setSelectedAiProvider(e.target.value)}
                    disabled={sending}
                  >
                    <option value="">{aiChipLabel}</option>
                    {selectableAiProviders(aiProviders).map((p) => (
                      <option key={p.id} value={p.provider}>
                        {providerMeta(p.provider).label} — {providerModelLabel(p)}
                      </option>
                    ))}
                  </select>
                ) : (
                  <span className="cw-modelchip">{aiChipLabel}</span>
                )}
                <span className="cw-spacer" />
                <button
                  type="button"
                  className="cw-send"
                  disabled={sending}
                  onClick={() => void sendFrom('home')}
                  aria-label="भेजिए"
                  title="भेजिए"
                >
                  <Icon d="M12 19V5 M6 11l6-6 6 6" />
                </button>
              </div>
              {mentionChips('home')}
              {mentionPanel('home')}
            </div>

            <div className="cw-suggests">
              <button
                type="button"
                className="cw-suggest"
                disabled={mutating}
                onClick={() =>
                  startWithPrompt(
                    'इस दस्तावेज़ का मुख्य सारांश और कार्य-सूची बनाइए — पहले बताइए कि कौन-सी जानकारी चाहिए।'
                  )
                }
              >
                <div className="cw-suggest-t">दस्तावेज़ सारांश</div>
                <div className="cw-suggest-s">लंबे पाठ से मुख्य बिंदु और अगले कदम निकालिए</div>
              </button>
              <button
                type="button"
                className="cw-suggest"
                disabled={mutating}
                onClick={() =>
                  startWithPrompt(
                    'एक व्यावसायिक ईमेल ड्राफ़्ट बनाइए — मैं प्राप्तकर्ता और मुख्य संदेश देता हूँ।'
                  )
                }
              >
                <div className="cw-suggest-t">ईमेल ड्राफ़्ट</div>
                <div className="cw-suggest-s">शिष्टाचारी ईमेल कुछ ही पंक्तियों में तैयार</div>
              </button>
              <button
                type="button"
                className="cw-suggest"
                disabled={mutating}
                onClick={() =>
                  startWithPrompt(
                    'एक छोटी सी व्यावसायिक प्रतिवेदन का सारांश बनाओ — मैं आँकड़े देता हूँ।'
                  )
                }
              >
                <div className="cw-suggest-t">प्रतिवेदन सारांश</div>
                <div className="cw-suggest-s">आँकड़े दीजिए, सारांश पाइए</div>
              </button>
            </div>

            <div className="cw-note">
              <strong>सुझाव:</strong> कार्य लिखते समय @ दबाकर ज़ोहो बुक्स, GitHub या ज्ञान आधार जोड़ सकते हैं — सहायक
              असली डेटा देखकर उत्तर देगा। छवि भी लगा सकते हैं।
            </div>
          </div>
        )}

        {view === 'chat' && (
          <div className="cw-chatwrap">
            <div className="cw-chathead">
              <div>
                <div className="cw-chattitle">{currentConv?.title ?? 'नवीन वार्तालाप'}</div>
                <div className="cw-chatsub">
                  सहायक: {agents.find((a) => a.id === currentConv?.agent_id)?.name ?? 'सामान्य सहायक'}
                </div>
              </div>
              <span className="cw-enginechip">
                {connOk ? 'AI सेवा चालू है' : 'सेवा स्थिति देख रहे हैं…'}
              </span>
            </div>
            {historyStale ? (
              <div className="cw-note" role="status">
                {historyStaleReason === 'gone' ? (
                  <>
                    <strong>पुराना इतिहास उपलब्ध नहीं:</strong> इस वार्तालाप का इतिहास सर्वर पर नहीं मिला। नया संदेश
                    पुराने संदर्भ के बिना शुरू हो सकता है।
                  </>
                ) : (
                  <>
                    <strong>इतिहास लोड नहीं हो पाया:</strong> इस वार्तालाप का पुराना इतिहास अभी सर्वर से नहीं मिला।
                    इतिहास की पुष्टि नहीं हो सकी। कृपया फिर से लोड करके देखिए।{' '}
                    <button
                      type="button"
                      className="cw-retrybtn"
                      aria-disabled={!currentConvId || sending || historyLoading}
                      aria-busy={historyLoading}
                      onClick={(event) => void retryHistory(event.currentTarget)}
                    >
                      {historyLoading ? 'लोड हो रहा है…' : 'फिर देखें'}
                    </button>
                  </>
                )}
              </div>
            ) : null}

            <div className="cw-messages" ref={messagesRef} aria-live="polite">
              {messages.length === 0 && !historyStale ? (
                <div className="cw-empty">
                  इस सहायक को अपना पहला कार्य लिखिए — जैसे &ldquo;इस दस्तावेज़ का सारांश बनाइए।&rdquo;
                </div>
              ) : (
                messages.map((m, i) => {
                  const isUser = m.role === 'user';
                  const agentNm =
                    agents.find((a) => a.id === currentConv?.agent_id)?.name ?? 'सामान्य सहायक';
                  const initials = isUser
                    ? 'आप'
                    : /[ऀ-ॿ]/.test(agentNm)
                      ? (agentNm.trim().split(/\s+/)[0] || '').slice(0, 2)
                      : agentNm
                          .split(' ')
                          .map((w) => w[0])
                          .slice(0, 2)
                          .join('');
                  // The trailing assistant bubble is the single live region:
                  // thinking dots while it is still empty, a caret while its
                  // streamed text grows. (No separate placeholder box.)
                  const isStreamingTail = sending && !isUser && i === messages.length - 1;
                  return (
                    <div key={i}>
                      <div className={`cw-msgname ${isUser ? 'cw-msgrow-user-name' : ''}`}>
                        {isUser ? 'आप' : agentNm}
                      </div>
                      <div className={`cw-msgrow ${isUser ? 'cw-msgrow-user' : ''}`}>
                        <span className="cw-avatar">{initials}</span>
                        <div className="cw-bubble">
                          {m.imgPreview ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img src={m.imgPreview} alt="लगाई गई छवि" />
                          ) : null}
                          {m.text}
                          {isStreamingTail && !m.text ? (
                            <span className="cw-thinking" role="status" aria-label="सहायक सोच रहा है">
                              <span className="cw-dot" aria-hidden="true" />
                              <span className="cw-dot" aria-hidden="true" />
                              <span className="cw-dot" aria-hidden="true" />
                              <span className="cw-thinkingtext">सोच रहा है…</span>
                            </span>
                          ) : null}
                          {isStreamingTail && m.text ? (
                            <span className="cw-streamcaret" aria-hidden="true" />
                          ) : null}
                          {m.failedText || m.errorReport ? (
                            <span className="cw-bubbleactions">
                              {m.failedText ? (<button type="button" className="cw-retrybtn"
                                onClick={() => restoreFailedText(m.failedText as string)}>फिर से भेजिए</button>) : null}
                              {m.errorReport ? (<>
                                <span className="cw-errcode">त्रुटि कोड: {m.errorReport.errorCode}</span>
                                <a className="cw-retrybtn" href={buildAdminReportMailto(m.errorReport)}>Admin को रिपोर्ट करें</a>
                                <span className="cw-errcode">ईमेल मसौदा खुलेगा; स्वयं भेजें। विवरण केवल इस सत्र में रहता है।</span>
                              </>) : null}
                            </span>
                          ) : null}
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            <div className="cw-composer">
              {chatImg ? (
                <div className="cw-imgchip">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={chatImg.preview} alt="" />
                  <span>{chatImg.name}</span>
                  <button
                    type="button"
                    className="cw-chipx"
                    onClick={() => setChatImg(null)}
                    aria-label="छवि हटाइए"
                    title="छवि हटाइए"
                  >
                    ×
                  </button>
                </div>
              ) : null}
              <textarea
                id="cw-chat-input"
                rows={2}
                maxLength={8000}
                aria-label="सहायक को संदेश"
                aria-describedby="cw-chat-limit"
                placeholder="सहायक को लिखिए… (Enter = भेजिए)"
                value={chatText}
                onChange={(e) => { autoGrowTextarea(e.currentTarget); setChatText(e.target.value); if (/(^|\s)@[\w-]*$/.test(e.target.value)) setMentionOpenFor('chat'); else setMentionOpenFor((cur) => (cur === 'chat' ? null : cur)); }}
                onCompositionStart={() => composerImeRef.current.chat.start()}
                onCompositionEnd={() => composerImeRef.current.chat.end(performance.now())}
                onBlur={() => composerImeRef.current.chat.reset()}
                onKeyDown={(e) => {
                  const event = { key: e.key, shiftKey: e.shiftKey, isComposing: e.nativeEvent.isComposing, keyCode: e.nativeEvent.keyCode };
                  if (composerImeRef.current.chat.blocks(event, performance.now())) return;
                  if (handleMentionKeyDown('chat', e)) return;
                  if (shouldSendOnEnter(event)) {
                    e.preventDefault();
                    void sendFrom('chat');
                  }
                }}
              />
              <span id="cw-chat-limit" className={`cw-fieldnote cw-limitnote ${chatText.length > 7600 ? 'cw-limit-near' : ''}`}>
                {chatText.length} / 8000 अक्षर
              </span>
              <div className="cw-bar">
                <label className="cw-toolbtn" title="छवि लगाइए">
                  <Icon d="M3.5 5h17v14h-17z M9 10h.01 M4 18l5.2-5.2 3.2 3.2L17 11.5l3 3.2" />
                  <input
                    type="file"
                    accept="image/*"
                    aria-label="छवि चुनें"
                    style={{ position: 'absolute', width: 1, height: 1, opacity: 0 }}
                    onChange={(e) => {
                      onPickImage('chat', e.target.files?.[0]);
                      e.target.value = '';
                    }}
                  />
                </label>
                <button
                  type="button"
                  className="cw-toolbtn cw-mentionbtn"
                  aria-label="संदर्भ जोड़ें — ज्ञान आधार, connector या MCP"
                  title="@ संदर्भ जोड़ें"
                  onClick={() => { setMentionOpenFor((cur) => (cur === 'chat' ? null : 'chat')); setMcpPick(null); }}
                >
                  @
                </button>
                {selectableAiProviders(aiProviders).length ? (
                  <select
                    className="cw-select cw-modelselect"
                    aria-label="AI मॉडल चुनें"
                    value={selectedAiProvider}
                    onChange={(e) => setSelectedAiProvider(e.target.value)}
                    disabled={sending}
                  >
                    <option value="">{aiChipLabel}</option>
                    {selectableAiProviders(aiProviders).map((p) => (
                      <option key={p.id} value={p.provider}>
                        {providerMeta(p.provider).label} — {providerModelLabel(p)}
                      </option>
                    ))}
                  </select>
                ) : (
                  <span className="cw-modelchip">{aiChipLabel}</span>
                )}
                <span className="cw-spacer" />
                <button
                  type="button"
                  className="cw-send"
                  disabled={sending}
                  onClick={() => void sendFrom('chat')}
                  aria-label="भेजिए"
                  title="भेजिए"
                >
                  <Icon d="M12 19V5 M6 11l6-6 6 6" />
                </button>
              </div>
              {mentionChips('chat')}
              {mentionPanel('chat')}
            </div>
          </div>
        )}

        {view === 'agents' && (
          <div className="cw-page">
            <div className="cw-pagehead">
              <div>
                <h2>सहायकगण</h2>
                <p>
                  जो कार्य बार-बार आता है, उसे सहायक बना लीजिए — फिर उसे कभी भी चला सकते हैं, या नियत समय पर लगा
                  सकते हैं।
                </p>
              </div>
              <button type="button" className="cw-accent" onClick={() => setAgentFormOpen(true)}>
                + नवीन सहायक
              </button>
            </div>

            {agentFormOpen ? (
              <div className="cw-form">
                <h3>नवीन सहायक बनाइए</h3>
                <label>
                  सहायक का नाम
                  <input
                    type="text"
                    placeholder="जैसे दैनिक प्रतिवेदन सहायक"
                    value={agName}
                    onChange={(e) => setAgName(e.target.value)}
                  />
                </label>
                <label>
                  यह सहायक क्या कार्य करेगा? (सीधे शब्दों में लिखिए)
                  <textarea
                    rows={2}
                    placeholder="जैसे हर सोमवार साप्ताहिक बिक्री प्रतिवेदन का सारांश हिंदी में बनाओ"
                    value={agDesc}
                    onChange={(e) => setAgDesc(e.target.value)}
                  />
                </label>
                <div className="cw-formlabel">कौशल जोड़िए</div>
                <div className="cw-checkrow">
                  {skills.map((s) => (
                    <label key={s.id} className="cw-checkpill">
                      <input
                        type="checkbox"
                        checked={agSkills.includes(s.id)}
                        disabled={!s.enabled}
                        onChange={(e) =>
                          setAgSkills((prev) =>
                            e.target.checked ? [...prev, s.id] : prev.filter((x) => x !== s.id)
                          )
                        }
                      />
                      {s.name}
                      {!s.enabled ? ' (बंद)' : ''}
                    </label>
                  ))}
                </div>
                <div className="cw-formactions">
                  <button type="button" className="cw-ghost" onClick={() => setAgentFormOpen(false)}>
                    रद्द करें
                  </button>
                  <button type="button" className="cw-accent" disabled={mutating} onClick={() => void handleCreateAgent()}>
                    सहायक बनाइए
                  </button>
                </div>
                <p className="cw-formnote">
                  कौशल युक्त सहायक स्वयं `skill_agent` (डीपएजेंट्स) पर चलता है और कौशल संचिकाएँ पढ़ता है; बिना कौशल
                  वाला सहायक सामान्य वार्ता इंजन पर चलता है।
                </p>
              </div>
            ) : null}

            <div className="cw-grid">
              {agents.map((a) => (
                <div key={a.id} className="cw-card">
                  <div className="cw-between">
                    <div className="cw-cardtitle">{a.name}</div>
                    <span className="cw-badge cw-badge-m">{a.graph_id === 'skill_agent' ? 'कौशल युक्त' : 'सामान्य'}</span>
                  </div>
                  <div className="cw-carddesc">{a.description}</div>
                  <div className="cw-chips">
                    {a.skills.length ? (
                      a.skills.map((sid) => (
                        <span key={sid} className="cw-chip">
                          {skillName(sid)}
                        </span>
                      ))
                    ) : (
                      <span className="cw-chip">कोई कौशल नहीं</span>
                    )}
                  </div>
                  <div className="cw-actions">
                    <button type="button"
                      className="cw-accent"
                      style={{ marginRight: 'auto' }}
                      onClick={() => void createConversation(a.id).then((conv) => { if (conv) setView('chat'); }).catch(showError)}
                    >
                      चलाइए
                    </button>
                    {a.source === 'ui' ? (
                      <button type="button" className="cw-ghost cw-ghost-danger" disabled={mutating} onClick={() => void handleDeleteAgent(a.id)}>
                        हटाइए
                      </button>
                    ) : null}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {view === 'skills' && (
          <div className="cw-page">
            <div className="cw-pagehead">
              <div>
                <h2>कौशल</h2>
                <p>कौशल = किसी कार्य को करने की विधि। जब कार्य वैसा हो, सहायक संबंधित कौशल स्वयं पढ़ लेता है।</p>
              </div>
              <button type="button" className="cw-accent" onClick={() => setSkillFormOpen(true)}>
                + नवीन कौशल
              </button>
            </div>

            {skillFormOpen ? (
              <div className="cw-form">
                <h3>नवीन कौशल बनाइए</h3>
                <label>
                  कौशल का नाम
                  <input type="text" placeholder="जैसे इनवॉयस सारांश" value={skName} onChange={(e) => setSkName(e.target.value)} />
                </label>
                <label>
                  यह कौशल कब और कैसे उपयोग होगा?
                  <textarea
                    rows={2}
                    placeholder="जैसे जब यूज़र इनवॉयस की फ़ोटो दे, तो राशि, GST और कुल निकालकर तालिका में दो"
                    value={skDesc}
                    onChange={(e) => setSkDesc(e.target.value)}
                  />
                </label>
                <label>
                  पूर्ण निर्देश (चरण)
                  <textarea
                    rows={5}
                    placeholder={'1. फ़ोटो ध्यान से पढ़ो\n2. …'}
                    value={skBody}
                    onChange={(e) => setSkBody(e.target.value)}
                  />
                </label>
                <div className="cw-formactions">
                  <button type="button" className="cw-ghost" onClick={() => setSkillFormOpen(false)}>
                    रद्द करें
                  </button>
                  <button type="button" className="cw-accent" disabled={mutating} onClick={() => void handleCreateSkill()}>
                    सुरक्षित करें
                  </button>
                </div>
                <p className="cw-formnote">
                  यहाँ बनी कौशल कोर-एपीआई में सुरक्षित होती है और आपके ही सहायकों के रन में उनके निर्देश शामिल
                  किए जाते हैं — दूसरे उपयोगकर्ताओं की कौशलें कभी नहीं मिलतीं।
                </p>
              </div>
            ) : null}

            <div className="cw-grid">
              {skills.map((s) => (
                <div key={s.id} className="cw-card">
                  <div className="cw-between">
                    <div className="cw-cardtitle">{s.name}</div>
                    <span className="cw-badge">
                      {s.source === 'system' ? 'सिस्टम' : s.source === 'library' ? 'पुस्तकालय' : 'मेरी'}
                    </span>
                  </div>
                  <div className="cw-carddesc">{s.description}</div>
                  <div className="cw-chips">
                    <span className="cw-chip">{s.source === 'system' ? 'SKILL.md (सेवा में)' : 'SKILL.md (कोर-एपीआई)'}</span>
                  </div>
                  <div className="cw-actions">
                    <label className="cw-switch" title="इस कौशल को चालू/बंद करें">
                      <input
                        type="checkbox"
                        aria-label={`${s.name} कौशल ${s.enabled ? 'बंद करें' : 'चालू करें'}`}
                        checked={s.enabled}
                        onChange={(e) => void handleToggleSkill(s, e.target.checked)}
                      />
                      <span className="cw-slider" />
                    </label>
                    <span className="cw-status">{s.enabled ? 'चालू है' : 'बंद है'}</span>
                    <span className="cw-spacer" />
                    {s.source === 'ui' ? (
                      <button
                        type="button"
                        className="cw-ghost cw-ghost-danger"
                        disabled={mutating} onClick={() => void handleDeleteSkill(s.id)}
                      >
                        हटाइए
                      </button>
                    ) : null}
                  </div>
                </div>
              ))}
            </div>
            <p className="cw-footnote">
              सिस्टम और पुस्तकालय की साझा कौशलें सबको उपलब्ध रहती हैं; आपकी बनाई कौशलें केवल आपके ही सहायकों के रन में
              लगती हैं।
            </p>
          </div>
        )}

        {view === 'connectors' && (
          <div className="cw-page">
            <div className="cw-pagehead">
              <div>
                <h2>बाह्य संयोजन</h2>
                <p>
                  सहायक को अपने साधनों से जोड़िए — ईमेल, संचिकाएँ, खाते। सारे संयोजन कोर-एपीआई के ज़रिए होंगे, ताकि
                  सिंगल लॉगिन रहे।
                </p>
              </div>
            </div>
            <div className="cw-card cw-mb-16">
              <div className="cw-between-center">
                <span className="cw-badge cw-badge-m cw-connectorbadge">zoho books</span>
                <span className="cw-chip">
                  {zohoConn?.connected ? 'जुड़ा हुआ' : zohoConn?.configured ? 'तैयार' : 'सेट नहीं'}
                </span>
              </div>
              <h3 className="cw-cardtitle">ज़ोहो बुक्स</h3>
              <p className="cw-carddesc">
                सहायक सभी Books modules पढ़ सकेगा — इनवॉयस, संपर्क, मदें, अनुमान, खर्च, बिल, बिक्री/खरीद आदेश, ग्राहक भुगतान और
                बैंक खाते। कनेक्शन कोर-एपीआई के ज़रिए होगा — कोई अलग लॉगिन नहीं। Books MCP के लिए &ldquo;तैयार MCP presets&rdquo; में Zoho
                Books MCP (IN, direct) उपलब्ध है।
              </p>
              {!zohoConn?.configured ? (
                <p className="cw-formnote">
                  प्रशासक ने अभी ज़ोहो ऐप सेट नहीं किया है (ZOHO_BOOKS_CLIENT_ID / SECRET)। सेट होते ही यहाँ कनेक्ट
                  बटन आएगा।
                </p>
              ) : !zohoConn.connected ? (
                <div className="cw-actions">
                  <button type="button" className="cw-accent" aria-label="कनेक्ट करें: ज़ोहो बुक्स" onClick={() => void handleZohoConnect()}>
                    कनेक्ट करें
                  </button>
                </div>
              ) : (
                <>
                  {zohoConn.scopes_current === false ? (
                    <div className="cw-note" role="status">
                      <strong>नए permissions बाकी हैं।</strong> यह कनेक्शन पुराने scopes से बना है — रीकनेक्ट करने पर
                      सभी modules की पूरी पहुँच (ALL) मिलेगी, जिससे edits भी अनुमति के साथ हो सकेंगे।
                      <div className="cw-actions">
                        <button type="button" className="cw-accent" onClick={() => void handleZohoReconnect()}>
                          रीकनेक्ट करें
                        </button>
                      </div>
                    </div>
                  ) : null}
                  <label className="cw-field">
                    संगठन आईडी (organization_id)
                    <input
                      type="text"
                      className="cw-input"
                      placeholder="जैसे 123456789"
                      value={zohoOrg}
                      inputMode="numeric"
                      aria-describedby="zoho-org-note"
                      onChange={(e) => setZohoOrg(e.target.value)}
                      onBlur={() => void handleSaveZohoOrg()}
                    />
                  </label>
                  {zohoOrgs.length > 0 ? (
                    <label className="cw-field">
                      संगठन चुनें
                      <select
                        className="cw-input"
                        aria-label="ज़ोहो बुक्स संगठन चुनें"
                        value={zohoOrg}
                        onChange={(e) => {
                          setZohoOrg(e.target.value);
                          void handleSaveZohoOrg(e.target.value);
                        }}
                      >
                        <option value="">— संगठन चुनें —</option>
                        {zohoOrgs.map((o) => (
                          <option key={o.id} value={o.id}>
                            {o.name} ({o.id})
                          </option>
                        ))}
                      </select>
                    </label>
                  ) : null}
                  <p className="cw-formnote" id="zoho-org-note">
                    संगठन चुनते/डालते ही save हो जाएगा — chat में @Zoho Books mention या सीधा Books प्रश्न पूछने पर
                    भी वही संगठन उपयोग होगा। सभी modules के पूरे permissions (ALL) कनेक्ट करते समय माँगे जाएँगे; कोई भी
                    बदलाव (edit) आपकी Allow/Deny अनुमति के बाद ही होगा। पुराने कनेक्शन पर नए permissions न दिखें तो
                    &ldquo;कनेक्शन हटाइए&rdquo; करके फिर कनेक्ट करें।
                  </p>
                  <div className="cw-actions">
                    <button type="button" className="cw-accent" disabled={zohoBusy} onClick={() => void handleZohoInvoices()}>
                      इनवॉयस सूची देखें
                    </button>
                    <button type="button" className="cw-ghost cw-ghost-danger" aria-label="कनेक्शन हटाइए: ज़ोहो बुक्स" onClick={() => void handleZohoDisconnect()}>
                      कनेक्शन हटाइए
                    </button>
                  </div>
                  {zohoInvoices.length ? (
                    <div>
                      {zohoInvoices.map((inv) => (
                        <div key={inv.id} className="cw-row cw-invoicerow">
                          <span>
                            <strong>{inv.number || inv.id}</strong> — {inv.customer} · कुल {inv.total} · शेष{' '}
                            {inv.balance} · {inv.status} · {inv.date}
                          </span>
                          <span className="cw-rowactions">
                            <button
                              type="button"
                              className="cw-ghost cw-minibtn"
                              disabled={zohoBusy}
                              onClick={() => void downloadZohoPdf(inv)}
                              aria-label={`PDF डाउनलोड: ${inv.number || inv.id}`}
                            >
                              PDF डाउनलोड
                            </button>
                            <button
                              type="button"
                              className="cw-ghost cw-minibtn"
                              disabled={zohoBusy}
                              onClick={() => openApproval(inv)}
                              aria-label={`स्थिति बदलने की अनुमति माँगें: ${inv.number || inv.id}`}
                            >
                              स्थिति बदलें…
                            </button>
                          </span>
                        </div>
                      ))}
                    </div>
                  ) : null}
                  {approvalUi ? (
                    <div
                      className="cw-modalback"
                      onClick={() => {
                        if (!approvalBusy) setApprovalUi(null);
                      }}
                    >
                      <div
                        className="cw-modal"
                        role="dialog"
                        aria-modal="true"
                        aria-labelledby="cw-approval-title"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <h3 id="cw-approval-title" className="cw-modaltitle">
                          अनुमति आवश्यक है
                        </h3>
                        {approvalUi.kind === 'zoho' ? (
                          <>
                            <p className="cw-modaldesc">
                              ज़ोहो बुक्स में invoice <strong>{approvalUi.inv.number || approvalUi.inv.id}</strong> (
                              {approvalUi.inv.customer} · कुल {approvalUi.inv.total}) की स्थिति बदलेगी। बिना आपकी अनुमति
                              कोई बदलाव नहीं होगा।
                            </p>
                            <label className="cw-field">
                              नई स्थिति
                              <select
                                className="cw-input"
                                aria-label="नई invoice स्थिति चुनें"
                                value={approvalStatus}
                                disabled={approvalBusy}
                                onChange={(e) => setApprovalStatus(e.target.value)}
                              >
                                <option value="sent">भेजा गया चिह्नित करें</option>
                                <option value="void">शून्य करें (void)</option>
                                <option value="draft">ड्राफ़्ट में वापस करें</option>
                                <option value="cancel">रद्द करें</option>
                              </select>
                            </label>
                          </>
                        ) : (
                          <>
                            <p className="cw-modaldesc">
                              GitHub repository <strong>{ghRepo.trim()}</strong> में workflow{' '}
                              <strong>{approvalUi.wf.name}</strong> ({approvalUi.wf.path}) चलेगा। बिना आपकी अनुमति कोई
                              workflow नहीं चलेगा।
                            </p>
                            <label className="cw-field">
                              ब्रांच / ref
                              <input
                                type="text"
                                className="cw-input"
                                aria-label="workflow ref (ब्रांच)"
                                value={approvalRef}
                                disabled={approvalBusy}
                                onChange={(e) => setApprovalRef(e.target.value)}
                              />
                            </label>
                          </>
                        )}
                        <div className="cw-modalactions">
                          <button
                            type="button"
                            className="cw-ghost cw-ghost-danger"
                            disabled={approvalBusy}
                            onClick={() => void handleApprovalDeny()}
                          >
                            अस्वीकार करें (Deny)
                          </button>
                          <button
                            type="button"
                            className="cw-accent"
                            disabled={approvalBusy}
                            onClick={() => void handleApprovalAllow()}
                          >
                            {approvalBusy ? 'कृपया रुकें…' : 'हाँ, अनुमति देकर करें (Allow)'}
                          </button>
                        </div>
                      </div>
                    </div>
                  ) : null}
                </>
              )}
            </div>

                        <div className="cw-grid">
              {connectorList
                .filter((cn) => cn.id !== 'zoho_books')
                .map((cn) => (
                <div key={cn.id} className={cn.id === 'github' && cn.connection ? 'cw-card cw-ghfeatured' : 'cw-card'}>
                  <div className="cw-between-center">
                    <span className="cw-badge cw-badge-m cw-connectorbadge">{cn.id.replace(/_/g, ' ')}</span>
                    <span className="cw-chip">
                      {cn.connection ? 'जुड़ा हुआ' : cn.configured ? 'तैयार' : 'सेट नहीं'}
                    </span>
                  </div>
                  <h3 className="cw-cardtitle">{cn.name}</h3>
                  <p className="cw-carddesc">
                    {cn.comingSoon
                      ? 'जल्द आएगा'
                      : cn.id === 'github' && cn.connection
                        ? 'Repository के workflows देखें, हाल के runs देखें और workflow चलाएँ — चलाने से पहले आपकी Allow/Deny अनुमति ज़रूरी होगी।'
                        : 'OAuth से जुड़िए; दस्तावेज़ सीधे ज्ञान आधार में आएँगे।'}
                  </p>
                  <div className="cw-actions">
                    {!cn.configured ? (
                      <span className="cw-formnote">सर्वर env में client id/secret सेट करें।</span>
                    ) : !cn.connection ? (
                      <button type="button" className="cw-accent" aria-label={`कनेक्ट करें: ${cn.name}`} onClick={() => void handleConnectorConnect(cn.id)}>
                        कनेक्ट करें
                      </button>
                    ) : (
                      <>
                        <button type="button" className="cw-ghost" aria-label={`जाँचिए: ${cn.name}`} onClick={() => void handleConnectorTest(cn.id)}>
                          जाँचिए
                        </button>
                        <button type="button" className="cw-ghost cw-ghost-danger" aria-label={`हटाइए: ${cn.name}`} onClick={() => void handleConnectorDisconnect(cn.id)}>
                          हटाइए
                        </button>
                      </>
                    )}
                  </div>
                  {cn.id === 'github' && cn.connection ? (
                    <div className="cw-ghactions">
                      {ghNeedsWorkflow ? (
                        <div className="cw-note" role="status">
                          <strong>workflow अनुमति बाकी है।</strong> रीकनेक्ट करने पर workflow चलाने की अनुमति मिलेगी।
                          <div className="cw-actions">
                            <button type="button" className="cw-accent" onClick={() => void handleGithubReconnect()}>
                              रीकनेक्ट करें
                            </button>
                          </div>
                        </div>
                      ) : null}
                      <label className="cw-field">
                        Repository (owner/repo)
                        <input
                          type="text"
                          className="cw-input"
                          placeholder="जैसे NavaSanganakah-Multiventures/nasven-system"
                          value={ghRepo}
                          disabled={ghBusy}
                          onChange={(e) => setGhRepo(e.target.value)}
                        />
                      </label>
                      <div className="cw-actions">
                        <button type="button" className="cw-accent" disabled={ghBusy} onClick={() => void handleGithubWorkflows()}>
                          प्रवाह सूची देखें
                        </button>
                        <button type="button" className="cw-ghost" disabled={ghBusy} onClick={() => void handleGithubRuns()}>
                          हाल के रन देखें
                        </button>
                      </div>
                      {ghWorkflows.length ? (
                        <div className="cw-ghlist">
                          {ghWorkflows.map((wf) => (
                            <div key={wf.id} className="cw-row cw-invoicerow">
                              <span>
                                <strong>{wf.name}</strong> · {wf.path} · {wf.state}
                              </span>
                              <span className="cw-rowactions">
                                <button
                                  type="button"
                                  className="cw-ghost cw-minibtn"
                                  disabled={ghBusy || wf.state !== 'active'}
                                  onClick={() => openGithubApproval(wf)}
                                  aria-label={`workflow चलाने की अनुमति माँगें: ${wf.name}`}
                                >
                                  चलाएँ…
                                </button>
                              </span>
                            </div>
                          ))}
                        </div>
                      ) : null}
                      {ghRuns.length ? (
                        <div className="cw-ghlist">
                          {ghRuns.map((run) => (
                            <div key={run.id} className="cw-row">
                              #{run.id} {run.name} — {run.conclusion || run.status} · {run.event} · {run.branch} ·{' '}
                              {run.createdAt ? run.createdAt.slice(0, 10) : ''}
                              {run.url ? (
                                <>
                                  {' · '}
                                  <a href={run.url} target="_blank" rel="noreferrer">
                                    GitHub पर देखें
                                  </a>
                                </>
                              ) : null}
                            </div>
                          ))}
                        </div>
                      ) : null}
                    </div>
                  ) : null}
                </div>
              ))}
            </div>

            <IntegrationsPanel
              data={integrations}
              loading={integrationsLoading}
              error={integrationsError}
              onReload={loadIntegrations}
            />
          </div>
        )}

        {view === 'schedules' && (
          <div className="cw-page">
            <div className="cw-pagehead">
              <div>
                <h2>नियत कार्य</h2>
                <p>
                  कार्य तय कर दीजिए — सहायक स्वयं चलेगा, जैसे हर सोमवार प्रतिवेदन सारांश। (स्वतः चालन का डेमन अगले
                  चरण में कोर-एपीआई से जुड़ेगा; अभी &ldquo;अभी चलाइए&rdquo; से कार्य असल में चलता है।)
                </p>
              </div>
            </div>
            <div className="cw-form">
              <h3>नवीन नियत कार्य</h3>
              <label>
                कार्य का नाम
                <input
                  type="text"
                  placeholder="जैसे साप्ताहिक बिक्री सारांश"
                  value={scName}
                  onChange={(e) => setScName(e.target.value)}
                />
              </label>
              <label>
                सहायक को क्या करना है?
                <textarea
                  rows={2}
                  placeholder="जैसे पिछले सप्ताह की बिक्री के आँकड़ों का संक्षिप्त सारांश हिंदी में बनाओ"
                  value={scPrompt}
                  onChange={(e) => setScPrompt(e.target.value)}
                />
              </label>
              <label>
                समय (cron शैली — <code>0 9 * * *</code> मतलब प्रतिदिन प्रातः 9 बजे)
                <input type="text" placeholder="0 9 * * *" value={scCron} onChange={(e) => setScCron(e.target.value)} />
              </label>
              <div className="cw-formactions">
                <button type="button" className="cw-accent" disabled={mutating} onClick={() => void handleCreateSchedule()}>
                  नियत कार्य जोड़िए
                </button>
              </div>
            </div>

            {schedules.length === 0 ? (
              <div className="cw-empty">
                अभी कोई नियत कार्य नहीं है। ऊपर से पहला जोड़िए — जैसे रोज़ सुबह का प्रतिवेदन सारांश।
              </div>
            ) : (
              <div className="cw-list">
                {schedules.map((s) => (
                  <div key={s.id} className="cw-listcard">
                    <div className="cw-between">
                      <div>
                        <div className="cw-cardtitle cw-listtitle">{s.name}</div>
                        <div className="cw-subtext">
                          {s.prompt}
                          <br />
                          <span className="cw-chip cw-chipin">
                            cron: {s.cron_expr}
                          </span>{' '}
                          {s.last_run_at ? (
                            <span className="cw-chip cw-chipin">
                              अंतिम चालन: {new Date(s.last_run_at).toLocaleString('hi-IN')}
                            </span>
                          ) : null}
                        </div>
                      </div>
                      <div className="cw-actions cw-actions-nowrap">
                        <label className="cw-switch" title="चालू/बंद करें">
                          <input
                            type="checkbox"
                            aria-label={`${s.name} नियत कार्य ${s.enabled ? 'बंद करें' : 'चालू करें'}`}
                            checked={s.enabled}
                            onChange={(e) => void handleToggleSchedule(s, e.target.checked)}
                          />
                          <span className="cw-slider" />
                        </label>
                        <button type="button" className="cw-accent" disabled={mutating} onClick={() => void handleRunSchedule(s.id)}>
                          अभी चलाइए
                        </button>
                        <button
                          type="button"
                          className="cw-ghost cw-ghost-danger"
                          disabled={mutating} onClick={() => void handleDeleteSchedule(s.id)}
                        >
                          हटाइए
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {view === 'kb' && (
          <div className="cw-page">
            <div className="cw-pagehead">
              <div>
                <h2>ज्ञान आधार</h2>
                <p>
                  अपना ज्ञान यहाँ रखिए — खोज/एम्बेडिंग अगले चरण में आएगी; अभी दस्तावेज़ सुरक्षित और सूचीबद्ध होते
                  हैं।
                </p>
              </div>
            </div>
            <div className="cw-twocol">
              <div className="cw-form">
                <h3>नवीन ज्ञान आधार</h3>
                <label>
                  नाम
                  <input
                    type="text"
                    placeholder="जैसे कंपनी नीतियाँ और प्रक्रियाएँ"
                    value={kbName}
                    onChange={(e) => setKbName(e.target.value)}
                  />
                </label>
                <div className="cw-formactions">
                  <button type="button" className="cw-accent" disabled={mutating} onClick={() => void handleCreateKb()}>
                    बनाइए
                  </button>
                </div>
                <hr className="cw-sep" />
                <h3>दस्तावेज़ जोड़िए</h3>
                <label className="cw-field" htmlFor="doc-kb-select">
                  किस ज्ञान आधार में?
                  <select
                    id="doc-kb-select"
                    className="cw-select"
                    value={kbSelectId || kbs[0]?.id || ''}
                    onChange={(e) => setKbSelectId(e.target.value)}
                  >
                    {kbs.length === 0 ? <option value="">(पहले ज्ञान आधार बनाइए)</option> : null}
                    {kbs.map((k) => (
                      <option key={k.id} value={k.id}>
                        {k.name}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="cw-field" htmlFor="doc-source-select">
                  स्रोत
                  <select
                    id="doc-source-select"
                    className="cw-select"
                    value={docSource}
                    onChange={(e) => setDocSource(e.target.value as DocSource)}
                  >
                    {DOC_SOURCE_OPTIONS.map((opt) => (
                      <option key={opt.id} value={opt.id}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </label>

                {docSource === 'manual' ? (
                  <>
                    <label className="cw-field" htmlFor="doc-title-input">
                      दस्तावेज़ का शीर्षक
                      <input
                        id="doc-title-input"
                        type="text"
                        className="cw-input"
                        placeholder="जैसे अवकाश नीति 2026"
                        value={docTitle}
                        onChange={(e) => setDocTitle(e.target.value)}
                      />
                    </label>
                    <label className="cw-field" htmlFor="doc-body-input">
                      सामग्री
                      <textarea
                        id="doc-body-input"
                        className="cw-input"
                        rows={4}
                        placeholder="यहाँ दस्तावेज़ का पाठ दीजिए…"
                        value={docBody}
                        onChange={(e) => setDocBody(e.target.value)}
                      />
                    </label>
                    <div className="cw-formactions">
                      <button
                        type="button"
                        className="cw-accent"
                        disabled={mutating}
                        onClick={() => void handleAddDoc()}
                      >
                        दस्तावेज़ जोड़िए
                      </button>
                    </div>
                  </>
                ) : null}

                {docSource === 'url' ? (
                  <>
                    <label className="cw-field" htmlFor="doc-attach-url">
                      दस्तावेज़ URL (HTTPS)
                      <input
                        id="doc-attach-url"
                        type="url"
                        className="cw-input"
                        placeholder="https://docs.example.com/guide.md"
                        value={attachUrl}
                        aria-describedby="doc-attach-url-note"
                        onChange={(e) => setAttachUrl(e.target.value)}
                      />
                      <span id="doc-attach-url-note" className="cw-fieldnote">
                        पाठ/JSON दस्तावेज़ सीधे ज्ञान आधार में जुड़ जाएगा (अधिकतम 1MB)।
                      </span>
                    </label>
                    <div className="cw-formactions">
                      <button
                        type="button"
                        className="cw-accent"
                        disabled={mutating}
                        onClick={() => void handleAttachDoc()}
                      >
                        URL से जोड़िए
                      </button>
                    </div>
                  </>
                ) : null}

                {docSource === 'custom_api' ? (
                  <>
                    {integrations.customApis.length === 0 ? (
                      <p className="cw-formnote">
                        पहले &ldquo;बाह्य संयोजन&rdquo; में कोई कस्टम API जोड़िए।
                      </p>
                    ) : (
                      <label className="cw-field" htmlFor="doc-attach-api">
                        कस्टम API
                        <select
                          id="doc-attach-api"
                          className="cw-select"
                          value={attachIntegrationId}
                          onChange={(e) => setAttachIntegrationId(e.target.value)}
                        >
                          <option value="">चुनिए…</option>
                          {integrations.customApis.map((api) => (
                            <option key={api.id} value={api.id}>
                              {api.name}
                            </option>
                          ))}
                        </select>
                      </label>
                    )}
                    <div className="cw-formactions">
                      <button
                        type="button"
                        className="cw-accent"
                        disabled={mutating || integrations.customApis.length === 0}
                        onClick={() => void handleAttachDoc()}
                      >
                        API से जोड़िए
                      </button>
                    </div>
                  </>
                ) : null}

                {docSource === 'mcp' ? (
                  <>
                    {integrations.mcpServers.length === 0 ? (
                      <p className="cw-formnote">
                        पहले &ldquo;बाह्य संयोजन&rdquo; में कोई MCP सर्वर जोड़िए।
                      </p>
                    ) : (
                      <label className="cw-field" htmlFor="doc-attach-mcp">
                        MCP सर्वर
                        <select
                          id="doc-attach-mcp"
                          className="cw-select"
                          value={attachIntegrationId}
                          onChange={(e) => setAttachIntegrationId(e.target.value)}
                        >
                          <option value="">चुनिए…</option>
                          {integrations.mcpServers.map((m) => (
                            <option key={m.id} value={m.id}>
                              {m.name}
                            </option>
                          ))}
                        </select>
                      </label>
                    )}
                    <label className="cw-field" htmlFor="doc-attach-tool">
                      टूल का नाम
                      <input
                        id="doc-attach-tool"
                        type="text"
                        className="cw-input"
                        placeholder="जैसे fetch_document"
                        value={attachToolName}
                        onChange={(e) => setAttachToolName(e.target.value)}
                      />
                    </label>
                    <label className="cw-field" htmlFor="doc-attach-args">
                      टूल तर्क (JSON, वैकल्पिक)
                      <textarea
                        id="doc-attach-args"
                        className="cw-input"
                        rows={2}
                        placeholder='{"id": "123"}'
                        value={attachArgs}
                        onChange={(e) => setAttachArgs(e.target.value)}
                      />
                    </label>
                    <div className="cw-formactions">
                      <button
                        type="button"
                        className="cw-accent"
                        disabled={mutating || integrations.mcpServers.length === 0}
                        onClick={() => void handleAttachDoc()}
                      >
                        MCP टूल से जोड़िए
                      </button>
                    </div>
                  </>
                ) : null}

                {docSource === 'connector' ? (
                  <>
                    {connectorList.filter((c) => c.connection).length === 0 ? (
                      <p className="cw-formnote">
                        पहले &ldquo;बाह्य संयोजन&rdquo; में कोई कनेक्टर जोड़िए।
                      </p>
                    ) : (
                      <label className="cw-field" htmlFor="doc-attach-connector">
                        कनेक्टर
                        <select
                          id="doc-attach-connector"
                          className="cw-select"
                          value={attachIntegrationId}
                          onChange={(e) => setAttachIntegrationId(e.target.value)}
                        >
                          <option value="">चुनिए…</option>
                          {connectorList
                            .filter((c) => c.connection && c.id !== 'zoho_books')
                            .map((c) => (
                              <option key={c.id} value={c.id}>
                                {c.name}
                              </option>
                            ))}
                        </select>
                      </label>
                    )}
                    <label className="cw-field" htmlFor="doc-attach-connector-query">
                      खोज (वैकल्पिक)
                      <input
                        id="doc-attach-connector-query"
                        type="text"
                        className="cw-input"
                        placeholder="जैसे invoice, roadmap"
                        value={attachUrl}
                        onChange={(e) => setAttachUrl(e.target.value)}
                      />
                    </label>
                    <div className="cw-formactions">
                      <button
                        type="button"
                        className="cw-accent"
                        disabled={mutating || connectorList.filter((c) => c.connection).length === 0}
                        onClick={() => void handleAttachDoc()}
                      >
                        कनेक्टर से जोड़िए
                      </button>
                    </div>
                  </>
                ) : null}

                {docSource === 'zoho' ? (
                  <>
                    {!zohoConn?.connected ? (
                      <p className="cw-formnote">
                        पहले &ldquo;बाह्य संयोजन&rdquo; में ज़ोहो बुक्स कनेक्ट कीजिए।
                      </p>
                    ) : null}
                    <label className="cw-field" htmlFor="doc-attach-zoho-module">
                      Zoho Books module
                      <select
                        id="doc-attach-zoho-module"
                        className="cw-input"
                        value={zohoModule}
                        onChange={(e) => setZohoModule(e.target.value)}
                      >
                        {zohoModuleOptions.map((o) => (
                          <option key={o.value} value={o.value}>
                            {o.label}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="cw-field" htmlFor="doc-attach-invoice">
                      रिकॉर्ड आईडी (वैकल्पिक)
                      <input
                        id="doc-attach-invoice"
                        type="text"
                        className="cw-input"
                        placeholder={`${zohoModuleLabel} की आईडी — खाली छोड़ने पर नवीनतम सूची जुड़ेगी`}
                        value={zohoInvoiceId}
                        onChange={(e) => setZohoInvoiceId(e.target.value)}
                      />
                    </label>
                    <label className="cw-field" htmlFor="doc-attach-org">
                      संगठन आईडी (organization_id)
                      <input
                        id="doc-attach-org"
                        type="text"
                        className="cw-input"
                        placeholder="जैसे 123456789"
                        value={zohoOrg}
                        onChange={(e) => setZohoOrg(e.target.value)}
                      />
                    </label>
                    <div className="cw-formactions">
                      <button
                        type="button"
                        className="cw-accent"
                        disabled={mutating || !zohoConn?.connected}
                        onClick={() => void handleAttachDoc()}
                      >
                        {zohoModuleLabel} जोड़िए
                      </button>
                    </div>
                  </>
                ) : null}
              </div>

              {kbs.length === 0 ? (
                <div className="cw-empty">अभी कोई ज्ञान आधार नहीं है। बाईं ओर से पहला बनाइए।</div>
              ) : (
                <div className="cw-list">
                  {kbs.map((k) => (
                    <div key={k.id} className="cw-listcard">
                      <div className="cw-between">
                        <div>
                          <div className="cw-cardtitle cw-listtitle">{k.name}</div>
                          <div className="cw-subtext">{k.documents.length} दस्तावेज़</div>
                        </div>
                        <button
                          type="button"
                          className="cw-ghost cw-ghost-danger"
                          disabled={mutating} onClick={() => void handleDeleteKb(k.id)}
                        >
                          हटाइए
                        </button>
                      </div>
                      {k.documents.map((d) => (
                        <div key={d.id} className="cw-doc">
                          <div className="cw-between-center">
                            <span className="cw-docmeta">
                              <span className="cw-doctitle">{d.title}</span>
                              <span
                                className={`cw-chip${docSourceTone(d.source) === 'ok' ? ' cw-chip-ok' : ''}`}
                              >
                                {docSourceLabel(d.source)}
                              </span>
                            </span>
                            <button
                              type="button"
                              className="cw-ghost cw-ghost-danger"
                              disabled={mutating} onClick={() => void handleDeleteDoc(k.id, d.id)}
                            >
                              हटाइए
                            </button>
                          </div>
                          {d.source_ref ? (
                            <div className="cw-docref">{d.source_ref}</div>
                          ) : null}
                          <div className="cw-docbody">{d.body}</div>
                        </div>
                      ))}
                      {k.documents.length === 0 ? (
                        <div className="cw-mutedtext cw-mt-8">इस ज्ञान आधार में अभी कोई दस्तावेज़ नहीं।</div>
                      ) : null}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {view === 'settings' && (
          <div className="cw-page" style={{ maxWidth: 640 }}>
            <div className="cw-pagehead">
              <div>
                <h2>विन्यास</h2>
                <p>सिस्टम की स्थिति — सब कुछ कोर-एपीआई से आता है (सिंगल लॉगिन)।</p>
              </div>
              <button type="button" className="cw-ghost" onClick={() => void loadAll()}>
                स्थिति फिर देखें
              </button>
            </div>
            <div className="cw-form">
              <div className="cw-kv">
                <span>इंजन</span>
                <strong>लैंगग्राफ़ डेव सर्वर</strong>
              </div>
              <div className="cw-kv">
                <span>मॉडल</span>
                <strong>
                  {activeAi
                    ? `${providerMeta(activeAi.provider).label} — ${providerModelLabel(activeAi)}`
                    : 'प्रदाता विन्यास से चुनेगा (नीचे AI प्रदाता)'}
                </strong>
              </div>
              <div className="cw-kv">
                <span>लैंगग्राफ़ सेवा जुड़ी है?</span>
                <strong>{status ? (status.configured ? 'हाँ' : 'नहीं — COWORK_LANGGRAPH_URL सेट करें') : 'जाँच हो रही है…'}</strong>
              </div>
              <div className="cw-kv">
                <span>लैंगग्राफ़ सेवा चालू है?</span>
                <strong>{status ? (status.reachable ? 'हाँ' : 'नहीं') : 'जाँच हो रही है…'}</strong>
              </div>
              <div className="cw-kv">
                <span>लैंगग्राफ़ सीक्रेट सेट है?</span>
                <strong>{status ? (status.secretConfigured ? 'हाँ' : 'नहीं') : '—'}</strong>
              </div>
              <div className="cw-kv">
                <span>उपलब्ध इंजन</span>
                <strong>{status ? status.graphs.join(', ') : '—'}</strong>
              </div>
              <div className="cw-kv">
                <span>डेटा स्थान</span>
                <strong>कोर-एपीआई PostgreSQL (0089)</strong>
              </div>
              <div className="cw-kv">
                <span>लॉगिन</span>
                <strong>नास्वेन सिंगल लॉगिन (कोर-एपीआई)</strong>
              </div>
            </div>

            <div className="cw-form">
              <div className="cw-settings-user">
                <span className="cw-useravatar" aria-hidden="true">
                  {userInitials || 'न'}
                </span>
                <div className="cw-userinfo">
                  <div className="cw-username">{displayName}</div>
                  <div className="cw-useremail">{user?.email || '—'}</div>
                </div>
                <button
                  type="button"
                  className="cw-ghost cw-ghost-danger"
                  disabled={isLoggingOut}
                  onClick={logout}
                >
                  {isLoggingOut ? 'लॉगआउट हो रहा है…' : 'लॉगआउट करें'}
                </button>
              </div>
              <p className="cw-formnote">
                एक ही नास्वेन खाते से सभी उत्पादों में प्रवेश — लॉगआउट करने पर सत्र सभी उत्पादों से हट जाता है।
              </p>
            </div>

            <AiProvidersPanel
              providers={aiProviders}
              loading={aiProvidersLoading}
              error={aiProvidersError}
              onReload={loadAiProviders}
            />

            <div className="cw-card cw-mt-16">
              <div className="cw-between-center">
                <div className="cw-cardtitle">उपयोग — पिछले 30 दिन</div>
                <button type="button" className="cw-ghost" onClick={() => void loadUsage()}>
                  फिर देखें
                </button>
              </div>
              {usageMe ? (
                <>
                  <div className="cw-kv">
                    <span>वार्तालाप बनाए</span>
                    <strong>{usageMe.totals.conversationsCreated}</strong>
                  </div>
                  <div className="cw-kv">
                    <span>संदेश (साधारण · स्ट्रीम)</span>
                    <strong>
                      {usageMe.totals.messagesSent} · {usageMe.totals.messagesStreamed}
                    </strong>
                  </div>
                  <div className="cw-kv">
                    <span>असफल रन</span>
                    <strong>{usageMe.totals.runsFailed}</strong>
                  </div>
                  <div className="cw-kv">
                    <span>नियत चालन (स्वतः · तुरंत)</span>
                    <strong>
                      {usageMe.totals.schedulesFired} · {usageMe.totals.runNow}
                    </strong>
                  </div>
                  <div className="cw-kv">
                    <span>टोकन (आगत · निर्गत)</span>
                    <strong>
                      {usageMe.totals.tokensIn} · {usageMe.totals.tokensOut}
                    </strong>
                  </div>
                  <div className="cw-kv">
                    <span>सहायक बनाए · कौशल बनाए</span>
                    <strong>
                      {usageMe.totals.agentsCreated} · {usageMe.totals.skillsCreated}
                    </strong>
                  </div>
                  {usageMe.daily.slice(-7).reverse().map((d) => (
                    <div key={d.date} className="cw-row">
                      {d.date} — संदेश {d.messages} · निर्गत टोकन {d.tokensOut}
                    </div>
                  ))}
                </>
              ) : (
                <p className="cw-formnote">
                  उपयोग डेटा अभी लोड नहीं हुआ। (डेटाबेस जुड़े बिना यह खाली रहेगा।)
                </p>
              )}
              {usageAdmin ? (
                <div style={{ marginTop: 14 }}>
                  <div className="cw-cardtitle" style={{ fontSize: 15 }}>
                    मंच सारांश (प्रशासक)
                  </div>
                  <div className="cw-kv">
                    <span>सक्रिय उपयोगकर्ता</span>
                    <strong>{usageAdmin.activeUsers}</strong>
                  </div>
                  <div className="cw-kv">
                    <span>कुल संदेश</span>
                    <strong>{usageAdmin.totals.messagesSent + usageAdmin.totals.messagesStreamed}</strong>
                  </div>
                  <div className="cw-kv">
                    <span>कुल निर्गत टोकन</span>
                    <strong>{usageAdmin.totals.tokensOut}</strong>
                  </div>
                  {usageAdmin.topUsers.slice(0, 8).map((u) => (
                    <div key={u.userId} className="cw-row">
                      उपयोगकर्ता {u.userId.slice(0, 8)}… — {u.events} घटनाएँ · {u.messages} संदेश
                    </div>
                  ))}
                </div>
              ) : null}
            </div>
          </div>
        )}
      </main>
    </div>
  );
}

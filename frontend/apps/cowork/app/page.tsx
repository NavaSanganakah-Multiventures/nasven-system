'use client';

// नास्वेन कोवर्क — Sarvam Cowork जैसी कार्यशाला, core-api से जुड़ी हुई।
// पहचान/डेटा सब core-api (single login) से; graph execution LangGraph सेवा से।

import { useCallback, useEffect, useRef, useState } from 'react';
import {
  buildLoginUrl,
  fetchWithTimeout,
  getAccessToken,
  getCoreApiBaseUrl,
  notifySessionExpired,
} from '@/lib/api-client';
import { useAuth } from '@/components/AuthProvider';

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
}
interface PendingImg {
  data: string;
  mime: string;
  preview: string;
  name: string;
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
  connection: { status: string } | null;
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

async function coworkCall<T>(path: string, init: RequestInit = {}, timeoutMs = 30000): Promise<T> {
  const token = getAccessToken();
  const res = await fetchWithTimeout(
    `${getCoreApiBaseUrl()}/cowork${path}`,
    {
      ...init,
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
    error?: { message?: string };
  } | null;
  if (res.status === 401) {
    notifySessionExpired();
    throw new Error('आपका सत्र समाप्त हो गया है। कृपया पुनः लॉगिन करें।');
  }
  if (!res.ok || !data?.success) {
    throw new Error(data?.error?.message || `HTTP ${res.status}`);
  }
  return data.data as T;
}

const CSS = `
.cw-root{display:flex;min-height:100vh;background:#f7f6f3;color:#211d18;font-family:"Nirmala UI","Noto Sans Devanagari","Mangal","Segoe UI",system-ui,sans-serif}
.cw-sidebar{width:262px;flex:none;background:#fbfaf8;border-right:1px solid #e7e2d9;display:flex;flex-direction:column;padding:16px 12px 12px;gap:10px;position:sticky;top:0;height:100vh}
.cw-brand{display:flex;align-items:center;gap:10px;padding:2px 8px 8px}
.cw-brand-name{font-weight:800;letter-spacing:.1em;font-size:16px;line-height:1.1}
.cw-brand-sub{font-size:11.5px;color:#7a7368}
.cw-newchat{display:flex;align-items:center;gap:8px;border:none;cursor:pointer;background:#b3541e;color:#fff;font-weight:600;font-size:14.5px;padding:10px 14px;border-radius:12px;width:100%}
.cw-newchat:hover{background:#93420f}
.cw-nav{display:flex;flex-direction:column;gap:2px}
.cw-navitem{display:flex;align-items:center;gap:10px;border:none;background:transparent;cursor:pointer;color:#4d463c;font-size:14.5px;font-weight:500;padding:9px 10px;border-radius:10px;text-align:left;width:100%;font-family:inherit}
.cw-navitem:hover{background:#f1ede6}
.cw-navitem.cw-active{background:#f8ece2;color:#93420f;font-weight:650}
.cw-ic{width:19px;height:19px;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round;flex:none}
.cw-recent{flex:1;overflow-y:auto;padding-top:8px;min-height:60px}
.cw-recent-title{font-size:11.5px;font-weight:700;letter-spacing:.06em;color:#7a7368;padding:0 10px 6px}
.cw-recent-item{display:block;width:100%;text-align:left;border:none;background:transparent;cursor:pointer;font-size:13.5px;color:#4d463c;padding:7px 10px;border-radius:9px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-family:inherit}
.cw-recent-item:hover{background:#f1ede6}
.cw-recent-item.cw-active{background:#f8ece2;color:#93420f}
.cw-foot{border-top:1px solid #e7e2d9;padding-top:10px;display:flex;flex-direction:column;gap:2px}
.cw-conn{display:flex;align-items:center;gap:8px;font-size:12.5px;color:#7a7368;padding:4px 10px 8px}
.cw-dot{width:9px;height:9px;border-radius:50%;flex:none;background:#c9c2b4}
.cw-dot-ok{background:#2e7d4f}.cw-dot-bad{background:#b3261e}
.cw-main{flex:1;min-width:0}
.cw-home{max-width:880px;margin:0 auto;padding:8vh 28px 40px}
.cw-greeting{font-size:clamp(26px,3.4vw,38px);font-weight:750;margin:0 0 10px}
.cw-greeting-sub{color:#7a7368;font-size:16px;margin:0 0 30px;max-width:660px;line-height:1.6}
.cw-composer{background:#fff;border:1px solid #e7e2d9;border-radius:24px;box-shadow:0 10px 28px rgba(60,44,24,.10);padding:14px 16px 10px}
.cw-composer:focus-within{border-color:#d9c3ab}
.cw-composer textarea{width:100%;border:none;outline:none;resize:none;background:transparent;font:inherit;font-size:16px;line-height:1.55;color:#211d18;padding:2px 2px 6px}
.cw-bar{display:flex;align-items:center;gap:8px;padding-top:4px;flex-wrap:wrap}
.cw-toolbtn{display:inline-flex;align-items:center;justify-content:center;width:36px;height:36px;border-radius:50%;color:#7a7368;cursor:pointer;border:1px solid #e7e2d9;background:#fff}
.cw-toolbtn:hover{color:#93420f;border-color:#dcc7ae}
.cw-toolbtn:focus-within{outline:2px solid #b3541e;outline-offset:2px}
.cw-select{border:1px solid #e7e2d9;background:#fff;border-radius:999px;padding:6px 10px;font:inherit;font-size:13px;color:#4d463c;max-width:230px;cursor:pointer}
.cw-modelchip{font-size:12.5px;color:#7a7368;border:1px solid #e7e2d9;border-radius:999px;padding:5px 11px;background:#fbfaf8}
.cw-spacer{flex:1}
.cw-send{width:38px;height:38px;border-radius:50%;border:none;cursor:pointer;flex:none;background:#b3541e;color:#fff;display:inline-flex;align-items:center;justify-content:center}
.cw-send:hover{background:#93420f}
.cw-send:disabled{opacity:.45;cursor:default}
.cw-imgchip{display:flex;align-items:center;gap:8px;background:#f8ece2;border:1px solid #ecd9c6;border-radius:12px;padding:6px 10px;margin-bottom:8px;font-size:13px;color:#93420f;width:max-content;max-width:100%}
.cw-imgchip img{width:34px;height:34px;object-fit:cover;border-radius:8px}
.cw-chipx{border:none;background:transparent;font-size:17px;cursor:pointer;color:#93420f;line-height:1}
.cw-suggests{display:grid;grid-template-columns:repeat(auto-fit,minmax(230px,1fr));gap:14px;margin-top:26px}
.cw-suggest{text-align:left;background:#fff;border:1px solid #e7e2d9;border-radius:16px;padding:16px 18px;cursor:pointer;font:inherit}
.cw-suggest:hover{border-color:#dcc7ae;box-shadow:0 6px 18px rgba(60,44,24,.08)}
.cw-suggest-t{font-weight:650;font-size:15px;margin-bottom:4px;color:#211d18}
.cw-suggest-s{color:#7a7368;font-size:13px;line-height:1.45}
.cw-note{margin-top:26px;background:#fff;border:1px dashed #ddcbb6;border-radius:16px;padding:14px 18px;font-size:14px;line-height:1.65;color:#5b5245}
.cw-page{max-width:1040px;margin:0 auto;padding:34px 28px 48px}
.cw-pagehead{display:flex;justify-content:space-between;align-items:flex-start;gap:18px;margin-bottom:22px}
.cw-pagehead h2{margin:0 0 6px;font-size:26px;font-weight:750}
.cw-pagehead p{margin:0;color:#7a7368;line-height:1.6;max-width:660px}
.cw-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(285px,100%),1fr));gap:16px}
.cw-card{background:#fff;border:1px solid #e7e2d9;border-radius:16px;padding:18px;display:flex;flex-direction:column;gap:9px}
.cw-cardtitle{font-weight:700;font-size:16.5px}
.cw-carddesc{color:#7a7368;font-size:13.5px;line-height:1.6;flex:1}
.cw-chips{display:flex;flex-wrap:wrap;gap:6px}
.cw-chip{font-size:12px;background:#f4efe7;border:1px solid #e7e2d9;border-radius:999px;padding:3px 10px;color:#5b5245}
.cw-actions{display:flex;gap:8px;flex-wrap:wrap;align-items:center}
.cw-badge{font-size:11px;font-weight:700;border-radius:999px;padding:3px 9px;background:#f8ece2;color:#93420f;border:1px solid #ecd9c6}
.cw-badge-m{background:#f4f1ec;color:#7a7368;border-color:#e7e2d9}
.cw-accent{display:inline-flex;align-items:center;justify-content:center;min-height:44px;background:#b3541e;color:#fff;border:none;cursor:pointer;font:inherit;font-weight:600;font-size:15px;padding:12px 22px;border-radius:11px;text-decoration:none}
.cw-accent:hover{background:#93420f}
.cw-ghost{background:#fff;color:#4d463c;border:1px solid #e7e2d9;cursor:pointer;font:inherit;font-weight:550;font-size:13.5px;padding:8px 14px;border-radius:11px}
.cw-ghost:hover{border-color:#dcc7ae;color:#93420f}
.cw-ghost-danger:hover{color:#b3261e;border-color:#e3b3ae}
.cw-form{background:#fff;border:1px solid #e7e2d9;border-radius:16px;padding:20px;margin-bottom:20px;display:flex;flex-direction:column;gap:12px}
.cw-form h3{margin:0 0 2px;font-size:17px}
.cw-form label{display:flex;flex-direction:column;gap:5px;font-size:13.5px;font-weight:600;color:#4d463c}
.cw-form input[type=text],.cw-form textarea,.cw-form select{font:inherit;font-weight:400;font-size:14.5px;border:1px solid #e7e2d9;border-radius:11px;padding:9px 12px;background:#fff;color:#211d18;outline:none;width:100%}
.cw-form input:focus,.cw-form textarea:focus,.cw-form select:focus{border-color:#d9c3ab}
.cw-formactions{display:flex;gap:10px;justify-content:flex-end}
.cw-formnote{color:#7a7368;font-size:12.5px;line-height:1.6;margin:0}
.cw-checkrow{display:flex;flex-wrap:wrap;gap:8px}
.cw-checkpill{display:inline-flex;align-items:center;gap:7px;border:1px solid #e7e2d9;border-radius:999px;padding:7px 13px;font-size:13.5px;cursor:pointer;background:#fff;font-weight:400}
.cw-checkpill input{accent-color:#b3541e}
.cw-switch{position:relative;width:44px;height:24px;flex:none;cursor:pointer;display:inline-block}
.cw-switch input{opacity:0;width:0;height:0}
.cw-slider{position:absolute;inset:0;background:#d8d1c4;border-radius:999px;transition:.2s}
.cw-slider:before{content:"";position:absolute;width:18px;height:18px;border-radius:50%;background:#fff;top:3px;left:3px;transition:.2s;box-shadow:0 1px 3px rgba(0,0,0,.25)}
.cw-switch input:checked + .cw-slider{background:#2e7d4f}
.cw-switch input:checked + .cw-slider:before{transform:translateX(20px)}
.cw-chatwrap{max-width:860px;margin:0 auto;padding:22px 24px 18px;display:flex;flex-direction:column;min-height:100vh}
.cw-chathead{display:flex;justify-content:space-between;align-items:flex-start;gap:14px;padding-bottom:14px;border-bottom:1px solid #e7e2d9}
.cw-chattitle{font-size:19px;font-weight:700}
.cw-chatsub{color:#7a7368;font-size:13px;margin-top:2px}
.cw-enginechip{font-size:12px;color:#93420f;background:#f8ece2;border:1px solid #ecd9c6;border-radius:999px;padding:5px 11px;white-space:nowrap}
.cw-messages{flex:1;padding:20px 2px;display:flex;flex-direction:column;gap:14px}
.cw-msgrow{display:flex;gap:10px;max-width:88%}
.cw-msgrow-user{align-self:flex-end;flex-direction:row-reverse}
.cw-avatar{width:30px;height:30px;border-radius:50%;flex:none;display:inline-flex;align-items:center;justify-content:center;font-size:11px;font-weight:800;background:#f8ece2;color:#93420f;border:1px solid #ecd9c6;margin-top:2px}
.cw-msgrow-user .cw-avatar{background:#efe9df;color:#6b6152;border-color:#e7e2d9}
.cw-bubble{background:#fff;border:1px solid #e7e2d9;border-radius:16px;padding:11px 15px;line-height:1.65;white-space:pre-wrap;word-break:break-word;font-size:15px}
.cw-msgrow-user .cw-bubble{background:#b3541e;border-color:#b3541e;color:#fff}
.cw-bubble img{max-width:260px;border-radius:10px;display:block;margin-bottom:8px}
.cw-msgname{font-size:11.5px;color:#7a7368;margin:0 2px 3px}
.cw-msgrow-user-name{text-align:right}
.cw-typing{color:#7a7368;font-style:italic}
.cw-list{display:flex;flex-direction:column;gap:12px}
.cw-listcard{background:#fff;border:1px solid #e7e2d9;border-radius:16px;padding:16px 18px}
.cw-empty{color:#7a7368;font-size:14px;background:#fff;border:1px dashed #e7e2d9;border-radius:16px;padding:18px;text-align:center}
.cw-twocol{display:grid;grid-template-columns:380px 1fr;gap:20px;align-items:start}
.cw-kv{display:flex;justify-content:space-between;gap:16px;padding:8px 0;border-top:1px solid #e7e2d9;font-size:14px}
.cw-kv span{color:#7a7368}.cw-kv strong{text-align:right;font-weight:600}
.cw-banner{margin:14px 28px 0;border-radius:12px;padding:11px 16px;font-size:14px;line-height:1.55}
.cw-banner-err{background:#fbeae8;border:1px solid #e3b3ae;color:#8a2019}
.cw-banner-ok{background:#e9f4ec;border:1px solid #bcd8c6;color:#205c39}
.cw-sep{border:none;border-top:1px solid #e7e2d9;margin:4px 0;width:100%}
.cw-doc{border-top:1px solid #e7e2d9;padding:10px 0 2px;margin-top:10px}
.cw-doctitle{font-weight:650;font-size:13.5px}
.cw-docbody{color:#7a7368;font-size:13px;line-height:1.6;white-space:pre-wrap;margin-top:3px;max-height:120px;overflow:hidden}
@media (max-width:920px){.cw-twocol{grid-template-columns:1fr}}
@media (max-width:760px){
  .cw-sidebar{width:74px;padding:14px 9px 10px}
  .cw-brandtxt,.cw-navlabel,.cw-recent,.cw-conntext{display:none}
  .cw-navitem{justify-content:center;padding:10px 6px}
  .cw-newchat{justify-content:center;padding:10px 6px}
  .cw-home{padding:5vh 16px 32px}
  .cw-page{padding:22px 14px 36px}
  .cw-pagehead{flex-direction:column}
  .cw-modelchip{display:none}
}
`;

/** SSE client for the cowork stream endpoint; onDelta per text chunk. */
async function streamSend(
  convId: string,
  content: unknown,
  onDelta: (delta: string) => void
): Promise<string> {
  const token = getAccessToken();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 180000);
  try {
    const res = await fetch(`${getCoreApiBaseUrl()}/cowork/conversations/${convId}/messages/stream`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify({ content }),
      signal: controller.signal,
    });
    if (res.status === 401) {
      notifySessionExpired();
      throw new Error('आपका सत्र समाप्त हो गया है। कृपया पुनः लॉगिन करें।');
    }
    if (!res.ok || !res.body) throw new Error(`HTTP ${res.status}`);
    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';
    let reply = '';
    const handle = (payload: string) => {
      let ev: { type?: string; text?: string; reply?: string; message?: string };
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
      } else if (ev.type === 'error') {
        if ((ev.message || '').includes('Authorization')) {
          notifySessionExpired();
          throw new Error('आपका सत्र समाप्त हो गया है। कृपया पुनः लॉगिन करें।');
        }
        throw new Error(ev.message || 'स्ट्रीम त्रुटि');
      }
    };
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      let idx = buffer.indexOf('\n\n');
      while (idx >= 0) {
        const block = buffer.slice(0, idx);
        buffer = buffer.slice(idx + 2);
        for (const line of block.split('\n')) {
          if (line.startsWith('data:')) handle(line.slice(5).trim());
        }
        idx = buffer.indexOf('\n\n');
      }
    }
    if (buffer.trim()) {
      for (const line of buffer.split('\n')) {
        if (line.startsWith('data:')) handle(line.slice(5).trim());
      }
    }
    return reply;
  } finally {
    clearTimeout(timer);
  }
}

function Icon({ d }: { d: string }) {
  return (
    <svg viewBox="0 0 24 24" className="cw-ic" aria-hidden="true">
      <path d={d} />
    </svg>
  );
}

const NAV: Array<{ view: View; label: string; icon: string }> = [
  { view: 'home', label: 'मुख्य पृष्ठ', icon: 'M3 11.5 12 4l9 7.5 M5.5 9.5V20h13V9.5' },
  { view: 'agents', label: 'सहायकगण', icon: 'M4.5 8h15v11a2 2 0 0 1-2 2h-11a2 2 0 0 1-2-2z M12 8V4.5 M9.5 14h5' },
  { view: 'skills', label: 'कौशल', icon: 'M12 3.5 13.8 9l5.5.3-4.4 3.4 1.5 5.3L12 14.9 7.6 18l1.5-5.3L4.7 9.3 10.2 9z' },
  { view: 'connectors', label: 'बाह्य संयोजन', icon: 'M9 7V3.5 M15 7V3.5 M7 7h10v4a5 5 0 0 1-10 0z M12 16v4.5' },
  { view: 'schedules', label: 'नियत कार्य', icon: 'M12 7.5V12l3 2' },
  { view: 'kb', label: 'ज्ञान आधार', icon: 'M5 4.5A1.5 1.5 0 0 1 6.5 3H19v15H6.7A1.7 1.7 0 0 0 5 19.7z M9 7.5h6' },
];

const CONNECTORS = [
  { badge: 'जी', name: 'जीमेल', phase: 'चरण 2', desc: 'ईमेल पढ़ो, सारांश बनाओ, ड्राफ़्ट तैयार करो — भेजने से पहले अनुमति।' },
  { badge: 'गू', name: 'गूगल ड्राइव', phase: 'चरण 2', desc: 'अपनी संचिकाएँ सहायक को दो, वह उन पर कार्य करे।' },
  { badge: 'स्लै', name: 'स्लैक', phase: 'चरण 3', desc: 'टीम चैनल में सहायक से वार्ता करो।' },
  { badge: 'गि', name: 'गिटहब', phase: 'चरण 3', desc: 'Issues, PR और repo की जानकारी सहायक के पास।' },
  { badge: 'नो', name: 'नोट्शन', phase: 'चरण 3', desc: 'नोट्स और पेजों से ज्ञान उठाओ।' },
];

export default function CoworkPage() {
  const { isLoggedIn, isAuthReady, isAuthChecking } = useAuth();
  const authSettled = isAuthReady && !isAuthChecking;

  const [view, setView] = useState<View>('home');
  const [notice, setNotice] = useState<string>('');
  const [errorText, setErrorText] = useState<string>('');
  const [status, setStatus] = useState<CoworkStatus | null>(null);
  const [zohoConn, setZohoConn] = useState<{ configured: boolean; connected: boolean } | null>(null);
  const [zohoOrg, setZohoOrg] = useState('');
  const [zohoInvoices, setZohoInvoices] = useState<ZohoInvoice[]>([]);
  const [zohoBusy, setZohoBusy] = useState(false);
  const [usageMe, setUsageMe] = useState<UsageMe | null>(null);
  const [usageAdmin, setUsageAdmin] = useState<UsageAdmin | null>(null);
  const [agents, setAgents] = useState<Agent[]>([]);
  const [skills, setSkills] = useState<Skill[]>([]);
  const [schedules, setSchedules] = useState<Schedule[]>([]);
  const [kbs, setKbs] = useState<Kb[]>([]);
  const [conversations, setConversations] = useState<Conversation[]>([]);

  const [currentConvId, setCurrentConvId] = useState<string | null>(null);
  const [currentConv, setCurrentConv] = useState<Conversation | null>(null);
  const [messages, setMessages] = useState<Msg[]>([]);
  const [homeText, setHomeText] = useState('');
  const [chatText, setChatText] = useState('');
  const [homeAgentId, setHomeAgentId] = useState('');
  const [homeImg, setHomeImg] = useState<PendingImg | null>(null);
  const [chatImg, setChatImg] = useState<PendingImg | null>(null);
  const [sending, setSending] = useState(false);
  const messagesRef = useRef<HTMLDivElement | null>(null);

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

  const showNotice = useCallback((msg: string) => {
    setNotice(msg);
    setErrorText('');
    window.setTimeout(() => setNotice(''), 4200);
  }, []);
  const showError = useCallback((e: unknown) => {
    setErrorText(e instanceof Error ? e.message : 'कुछ गलत हो गया। कृपया पुनः प्रयास करें।');
    setNotice('');
  }, []);

  const loadAll = useCallback(async () => {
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
      const zohoInfo = cn.find((x) => x.id === 'zoho_books');
      setZohoConn(
        zohoInfo
          ? { configured: zohoInfo.configured, connected: Boolean(zohoInfo.connection) }
          : null
      );
      setHomeAgentId((cur) => cur || (ag.find((a) => a.name.includes('सामान्य'))?.id ?? ag[0]?.id ?? ''));
    } catch (e) {
      showError(e);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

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

  // Zoho OAuth callback lands here with ?cowork=connected
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('cowork') === 'connected') {
      showNotice('ज़ोहो बुक्स जुड़ गया — अब इनवॉयस देख सकते हैं');
      const url = new URL(window.location.href);
      url.searchParams.delete('cowork');
      window.history.replaceState({}, '', url.toString());
    }
  }, [showNotice]);

  useEffect(() => {
    messagesRef.current?.scrollTo({ top: messagesRef.current.scrollHeight });
  }, [messages]);

  const skillName = useCallback(
    (id: string) => skills.find((s) => s.id === id)?.name ?? id.slice(0, 8),
    [skills]
  );

  async function createConversation(agentId?: string | null): Promise<Conversation> {
    const row = await coworkCall<Conversation>('/conversations', {
      method: 'POST',
      body: JSON.stringify({ agentId: agentId ?? null }),
    });
    setConversations((prev) => [row, ...prev]);
    setCurrentConvId(row.id);
    setCurrentConv(row);
    setMessages([]);
    return row;
  }

  async function openConversation(id: string) {
    try {
      const detail = await coworkCall<{ conversation: Conversation; messages: Msg[] }>(
        `/conversations/${id}`
      );
      setCurrentConvId(id);
      setCurrentConv(detail.conversation);
      setMessages((detail.messages ?? []).filter((m) => m.text.trim()));
      setView('chat');
    } catch (e) {
      showError(e);
    }
  }

  async function sendFrom(source: 'home' | 'chat', presetText?: string) {
    const text = (presetText ?? (source === 'home' ? homeText : chatText)).trim();
    const img = source === 'home' ? homeImg : chatImg;
    if ((!text && !img) || sending) return;
    try {
      setErrorText('');
      let conv: Conversation | null = currentConv;
      if (source === 'home' || !conv) {
        conv = await createConversation(source === 'home' ? homeAgentId || null : null);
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
      } else {
        setChatText('');
        setChatImg(null);
      }
      setSending(true);
      const content = img
        ? [
            { type: 'text', text: userMsg.text },
            { type: 'image', mimeType: img.mime, data: img.data },
          ]
        : userMsg.text;
      setMessages((prev) => [...prev, { role: 'assistant', text: '' }]);
      const setAssistantText = (text: string) =>
        setMessages((prev) => {
          if (!prev.length) return prev;
          const copy = [...prev];
          copy[copy.length - 1] = { role: 'assistant', text };
          return copy;
        });
      let streamedText = '';
      const appendDelta = (delta: string) => {
        streamedText += delta;
        setMessages((prev) => {
          if (!prev.length) return prev;
          const copy = [...prev];
          const last = copy[copy.length - 1];
          if (last.role !== 'assistant') return prev;
          copy[copy.length - 1] = { ...last, text: last.text + delta };
          return copy;
        });
      };
      try {
        let reply = '';
        try {
          reply = await streamSend(conv.id, content, appendDelta);
          if (!reply.trim()) throw new Error('खाली उत्तर');
        } catch (streamErr) {
          // Never auto-retry a run that already streamed a partial reply:
          // the upstream run may have completed and billed already.
          if (streamedText.trim()) {
            setAssistantText(
              `${streamedText}\n\n(स्ट्रीम टूटी — ऊपर आंशिक उत्तर दिख रहा है; फिर से भेजने के लिए स्वयं भेजिए।)`
            );
            throw streamErr;
          }
          const res = await coworkCall<{ reply: string }>(
            `/conversations/${conv.id}/messages`,
            { method: 'POST', body: JSON.stringify({ content }) },
            180000
          );
          reply = res.reply;
        }
        setAssistantText(reply);
      } catch (e) {
        if (!streamedText.trim()) {
          setAssistantText(
            `सहायक से संपर्क नहीं हो पाया। ${e instanceof Error ? e.message : ''} विन्यास में सेवा-स्थिति देखिए।`
          );
        }
      }
      const refreshed = await coworkCall<Conversation[]>('/conversations').catch(() => null);
      if (refreshed) setConversations(refreshed);
    } catch (e) {
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          text: `सहायक से संपर्क नहीं हो पाया। ${e instanceof Error ? e.message : ''} विन्यास में सेवा-स्थिति देखिए।`,
        },
      ]);
    } finally {
      setSending(false);
    }
  }

  function startWithPrompt(agentNamePart: string, prompt: string) {
    const agent = agents.find((a) => a.name.includes(agentNamePart)) ?? null;
    setHomeAgentId(agent?.id ?? homeAgentId);
    void (async () => {
      try {
        await createConversation(agent?.id ?? null);
        await sendFrom('chat', prompt);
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
    const reader = new FileReader();
    reader.onload = () => {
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
    if (!agName.trim() || !agDesc.trim()) {
      showError(new Error('सहायक का नाम और कार्य दोनों लिखना है'));
      return;
    }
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
    }
  }

  async function handleDeleteAgent(id: string) {
    if (!window.confirm('यह सहायक हटाएँ?')) return;
    try {
      await coworkCall(`/agents/${id}`, { method: 'DELETE' });
      setAgents((prev) => prev.filter((a) => a.id !== id));
      showNotice('सहायक हटा दिया');
    } catch (e) {
      showError(e);
    }
  }

  async function handleToggleSkill(skill: Skill, enabled: boolean) {
    try {
      await coworkCall(`/skills/${skill.id}/toggle`, {
        method: 'POST',
        body: JSON.stringify({ enabled }),
      });
      setSkills((prev) => prev.map((s) => (s.id === skill.id ? { ...s, enabled } : s)));
    } catch (e) {
      showError(e);
    }
  }

  async function handleCreateSkill() {
    if (!skName.trim() || !skDesc.trim()) {
      showError(new Error('कौशल का नाम और विवरण लिखना है'));
      return;
    }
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
    }
  }

  async function handleDeleteSkill(id: string) {
    if (!window.confirm('यह कौशल हटाएँ?')) return;
    try {
      await coworkCall(`/skills/${id}`, { method: 'DELETE' });
      setSkills((prev) => prev.filter((s) => s.id !== id));
      showNotice('कौशल हटा दिया');
    } catch (e) {
      showError(e);
    }
  }

  async function handleCreateSchedule() {
    if (!scName.trim() || !scPrompt.trim()) {
      showError(new Error('कार्य का नाम और सहायक के लिए निर्देश दोनों लिखना है'));
      return;
    }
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
    }
  }

  async function handleRunSchedule(id: string) {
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
    }
  }

  async function handleToggleSchedule(s: Schedule, enabled: boolean) {
    try {
      await coworkCall(`/schedules/${s.id}`, {
        method: 'PUT',
        body: JSON.stringify({ enabled }),
      });
      setSchedules((prev) => prev.map((x) => (x.id === s.id ? { ...x, enabled } : x)));
    } catch (e) {
      showError(e);
    }
  }

  async function handleDeleteSchedule(id: string) {
    if (!window.confirm('यह नियत कार्य हटाएँ?')) return;
    try {
      await coworkCall(`/schedules/${id}`, { method: 'DELETE' });
      setSchedules((prev) => prev.filter((s) => s.id !== id));
      showNotice('नियत कार्य हटा दिया');
    } catch (e) {
      showError(e);
    }
  }

  async function handleCreateKb() {
    if (!kbName.trim()) {
      showError(new Error('ज्ञान आधार का नाम लिखना है'));
      return;
    }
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
    }
  }

  async function handleDeleteKb(id: string) {
    if (!window.confirm('यह ज्ञान आधार और इसके सारे दस्तावेज़ हटाएँ?')) return;
    try {
      await coworkCall(`/knowledge-bases/${id}`, { method: 'DELETE' });
      setKbs((prev) => prev.filter((k) => k.id !== id));
      showNotice('ज्ञान आधार हटा दिया');
    } catch (e) {
      showError(e);
    }
  }

  async function handleDeleteDoc(kbId: string, docId: string) {
    try {
      await coworkCall(`/knowledge-bases/${kbId}/documents/${docId}`, { method: 'DELETE' });
      setKbs((prev) =>
        prev.map((k) =>
          k.id === kbId ? { ...k, documents: k.documents.filter((d) => d.id !== docId) } : k
        )
      );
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

  async function handleZohoInvoices() {
    if (!zohoOrg.trim()) {
      showError(new Error('संगठन आईडी (organization_id) लिखना है'));
      return;
    }
    setZohoBusy(true);
    try {
      const list = await coworkCall<ZohoInvoice[]>(
        `/connectors/zoho-books/invoices?organization_id=${encodeURIComponent(zohoOrg.trim())}`
      );
      setZohoInvoices(list);
      if (!list.length) showNotice('कोई इनवॉयस नहीं मिला');
    } catch (e) {
      showError(e);
    } finally {
      setZohoBusy(false);
    }
  }

  async function handleZohoDisconnect() {
    if (!window.confirm('ज़ोहो बुक्स कनेक्शन हटाएँ?')) return;
    try {
      await coworkCall('/connectors/zoho-books', { method: 'DELETE' });
      setZohoConn((prev) => (prev ? { ...prev, connected: false } : prev));
      setZohoInvoices([]);
      showNotice('कनेक्शन हटा दिया');
    } catch (e) {
      showError(e);
    }
  }

  async function handleNewChat() {
    try {
      await createConversation(null);
      setView('chat');
    } catch (e) {
      showError(e);
    }
  }

  const connOk = status?.configured && status?.reachable;

  if (!authSettled) {
    return (
      <div className="cw-root">
        <style>{CSS}</style>
        <div className="cw-home">
          <p>लोड हो रहा है…</p>
        </div>
      </div>
    );
  }

  if (!isLoggedIn) {
    return (
      <div className="cw-root">
        <style>{CSS}</style>
        <div className="cw-home">
          <h1 className="cw-greeting">नास्वेन कोवर्क</h1>
          <p className="cw-greeting-sub">
            कार्यशाला देखने के लिए लॉगिन आवश्यक है — वही एक नास्वेन खाता सभी उत्पादों में चलता है।
          </p>
          <a className="cw-accent" href={buildLoginUrl('/')} style={{ textDecoration: 'none' }}>
            लॉगिन करें
          </a>
        </div>
      </div>
    );
  }

  return (
    <div className="cw-root">
      <style>{CSS}</style>

      <aside className="cw-sidebar">
        <div className="cw-brand">
          <svg className="cw-ic" viewBox="0 0 32 32" aria-hidden="true" style={{ width: 34, height: 34 }}>
            <circle cx="16" cy="16" r="6.5" fill="#b3541e" stroke="none" />
            <circle cx="16" cy="16" r="11.5" fill="none" stroke="#b3541e" strokeWidth="2" strokeDasharray="4 5" />
          </svg>
          <div className="cw-brandtxt">
            <div className="cw-brand-name">नास्वेन</div>
            <div className="cw-brand-sub">कोवर्क वर्कस्पेस</div>
          </div>
        </div>

        <button className="cw-newchat" aria-label="नवीन वार्तालाप" onClick={() => void handleNewChat()}>
          <Icon d="M12 5v14M5 12h14" />
          <span className="cw-navlabel">नवीन वार्तालाप</span>
        </button>

        <nav className="cw-nav">
          {NAV.map((n) => (
            <button
              key={n.view}
              aria-label={n.label}
              className={`cw-navitem ${view === n.view ? 'cw-active' : ''}`}
              onClick={() => setView(n.view)}
            >
              <Icon d={n.icon} />
              <span className="cw-navlabel">{n.label}</span>
            </button>
          ))}
        </nav>

        <div className="cw-recent">
          <div className="cw-recent-title cw-navlabel">पूर्व वार्तालाप</div>
          {conversations.length === 0 ? (
            <div style={{ fontSize: 12.5, color: '#7a7368', padding: '0 10px' }}>अभी कोई वार्तालाप नहीं</div>
          ) : (
            conversations.slice(0, 14).map((cv) => (
              <button
                key={cv.id}
                className={`cw-recent-item ${cv.id === currentConvId ? 'cw-active' : ''}`}
                onClick={() => void openConversation(cv.id)}
              >
                {cv.title}
              </button>
            ))
          )}
        </div>

        <div className="cw-foot">
          <div className="cw-conn">
            <span className={`cw-dot ${status ? (connOk ? 'cw-dot-ok' : 'cw-dot-bad') : ''}`} />
            <span className="cw-conntext">
              {status ? (connOk ? 'लैंगग्राफ़ सेवा चालू है' : 'लैंगग्राफ़ सेवा नहीं मिली') : 'सेवा-स्थिति देख रहे हैं…'}
            </span>
          </div>
          <button
            aria-label="विन्यास"
            className={`cw-navitem ${view === 'settings' ? 'cw-active' : ''}`}
            onClick={() => setView('settings')}
          >
            <Icon d="M12 12h.01 M12 3v3 M12 18v3 M3 12h3 M18 12h3 M5.2 5.2l2.1 2.1 M16.7 16.7l2.1 2.1 M18.8 5.2l-2.1 2.1 M7.3 16.7l-2.1 2.1" />
            <span className="cw-navlabel">विन्यास</span>
          </button>
        </div>
      </aside>

      <main className="cw-main">
        {errorText ? <div className="cw-banner cw-banner-err">{errorText}</div> : null}
        {notice ? <div className="cw-banner cw-banner-ok">{notice}</div> : null}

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
                  <button className="cw-chipx" onClick={() => setHomeImg(null)} title="छवि हटाइए">
                    ×
                  </button>
                </div>
              ) : null}
              <textarea
                rows={2}
                placeholder="कौन सा कार्य करवाना है? लिखिए या छवि लगाइए…"
                value={homeText}
                onChange={(e) => setHomeText(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    void sendFrom('home');
                  }
                }}
              />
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
                <select
                  className="cw-select"
                  value={homeAgentId}
                  onChange={(e) => setHomeAgentId(e.target.value)}
                  title="सहायक चुनिए"
                >
                  {agents.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name}
                    </option>
                  ))}
                </select>
                <span className="cw-modelchip">जेमिनी 3.5 फ़्लैश लाइट</span>
                <span className="cw-spacer" />
                <button className="cw-send" disabled={sending} onClick={() => void sendFrom('home')} title="भेजिए">
                  <Icon d="M12 19V5 M6 11l6-6 6 6" />
                </button>
              </div>
            </div>

            <div className="cw-suggests">
              <button
                className="cw-suggest"
                onClick={() =>
                  startWithPrompt(
                    'विश्लेषक',
                    'मेरी कुंडली का विश्लेषण करो — जन्म तिथि, समय और स्थान मैं देता हूँ, पहले पूछो क्या चाहिए।'
                  )
                }
              >
                <div className="cw-suggest-t">कुंडली विश्लेषण</div>
                <div className="cw-suggest-s">ज्योतिष विश्लेषक सहायक के साथ आरंभ करें</div>
              </button>
              <button
                className="cw-suggest"
                onClick={() =>
                  startWithPrompt('गणना', 'आज का पंचांग और ग्रह स्थिति बताओ — तिथि, नक्षत्र, शुभ मुहूर्त।')
                }
              >
                <div className="cw-suggest-t">आज का पंचांग-ग्रह स्थिति</div>
                <div className="cw-suggest-s">दिन की स्थिति एक झलक में</div>
              </button>
              <button
                className="cw-suggest"
                onClick={() =>
                  startWithPrompt(
                    'सामान्य',
                    'एक छोटी सी व्यावसायिक प्रतिवेदन का सारांश बनाओ — मैं आँकड़े देता हूँ।'
                  )
                }
              >
                <div className="cw-suggest-t">प्रतिवेदन सारांश</div>
                <div className="cw-suggest-s">आँकड़े दीजिए, सारांश पाइए</div>
              </button>
            </div>

            <div className="cw-note">
              <strong>अभी की स्थिति:</strong> वार्ता असल में कोर-एपीआई → लैंगग्राफ़ से जुड़ी है (छवि सहित)। ज्योतिष
              सहायकों के साथ स्किल इंजन जुड़ गया है — सहायक अब आपकी स्किल संचिकाएँ स्वयं पढ़ता है। बाह्य संयोजनों की
              असली कड़ियाँ (ज़ोहो बुक्स पहले) और नियत कार्यों का स्वतः चालन अगले चरणों में जुड़ेंगे; सिंगल लॉगिन
              कोर-एपीआई से ही आता है।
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
                इंजन: {currentConv?.graph_id ?? 'chat_agent'} (लैंगग्राफ़)
              </span>
            </div>

            <div className="cw-messages" ref={messagesRef}>
              {messages.length === 0 ? (
                <div className="cw-empty">
                  इस सहायक को अपना पहला कार्य लिखिए — जैसे &ldquo;मेरी कुंडली बनानी है, क्या-क्या चाहिए पूछो।&rdquo;
                </div>
              ) : (
                messages.map((m, i) => {
                  const isUser = m.role === 'user';
                  const agentNm =
                    agents.find((a) => a.id === currentConv?.agent_id)?.name ?? 'सामान्य सहायक';
                  const initials = isUser
                    ? 'आप'
                    : agentNm
                        .split(' ')
                        .map((w) => w[0])
                        .slice(0, 2)
                        .join('');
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
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
              {sending ? (
                <div>
                  <div className="cw-msgname">सहायक</div>
                  <div className="cw-msgrow">
                    <span className="cw-avatar">स</span>
                    <div className="cw-bubble cw-typing">सहायक कार्य कर रहा है…</div>
                  </div>
                </div>
              ) : null}
            </div>

            <div className="cw-composer">
              {chatImg ? (
                <div className="cw-imgchip">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={chatImg.preview} alt="" />
                  <span>{chatImg.name}</span>
                  <button className="cw-chipx" onClick={() => setChatImg(null)} title="छवि हटाइए">
                    ×
                  </button>
                </div>
              ) : null}
              <textarea
                rows={2}
                placeholder="सहायक को लिखिए… (Enter = भेजिए)"
                value={chatText}
                onChange={(e) => setChatText(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    void sendFrom('chat');
                  }
                }}
              />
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
                <span className="cw-modelchip">जेमिनी 3.5 फ़्लैश लाइट</span>
                <span className="cw-spacer" />
                <button className="cw-send" disabled={sending} onClick={() => void sendFrom('chat')} title="भेजिए">
                  <Icon d="M12 19V5 M6 11l6-6 6 6" />
                </button>
              </div>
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
              <button className="cw-accent" onClick={() => setAgentFormOpen(true)}>
                + नवीन सहायक
              </button>
            </div>

            {agentFormOpen ? (
              <div className="cw-form">
                <h3>नवीन सहायक बनाइए</h3>
                <label>
                  सहायक का नाम
                  <input type="text" placeholder="जैसे पंचांग दैनिक" value={agName} onChange={(e) => setAgName(e.target.value)} />
                </label>
                <label>
                  यह सहायक क्या कार्य करेगा? (सीधे शब्दों में लिखिए)
                  <textarea
                    rows={2}
                    placeholder="जैसे हर रोज़ प्रातः आज का पंचांग और ग्रह स्थिति हिंदी में बनाओ"
                    value={agDesc}
                    onChange={(e) => setAgDesc(e.target.value)}
                  />
                </label>
                <div style={{ fontSize: 13.5, fontWeight: 600, color: '#4d463c' }}>कौशल जोड़िए</div>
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
                  <button className="cw-ghost" onClick={() => setAgentFormOpen(false)}>
                    रद्द करें
                  </button>
                  <button className="cw-accent" onClick={() => void handleCreateAgent()}>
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
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10 }}>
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
                    <button
                      className="cw-accent"
                      style={{ marginRight: 'auto' }}
                      onClick={() => void createConversation(a.id).then(() => setView('chat')).catch(showError)}
                    >
                      चलाइए
                    </button>
                    {a.source === 'ui' ? (
                      <button className="cw-ghost cw-ghost-danger" onClick={() => void handleDeleteAgent(a.id)}>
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
              <button className="cw-accent" onClick={() => setSkillFormOpen(true)}>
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
                  <button className="cw-ghost" onClick={() => setSkillFormOpen(false)}>
                    रद्द करें
                  </button>
                  <button className="cw-accent" onClick={() => void handleCreateSkill()}>
                    सुरक्षित करें
                  </button>
                </div>
                <p className="cw-formnote">
                  यहाँ बनी कौशल कोर-एपीआई में सुरक्षित होती है और आपके ही सहायकों के रन में उनके निर्देश शामिल
                  किए जाते हैं — दूसरे उपयोगकर्ताओं की कौशलें कभी नहीं मिलतीं। सेवा में चलने वाली सिस्टम कौशलें
                  ज्योतिष वाली दो हैं।
                </p>
              </div>
            ) : null}

            <div className="cw-grid">
              {skills.map((s) => (
                <div key={s.id} className="cw-card">
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10 }}>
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
                        checked={s.enabled}
                        onChange={(e) => void handleToggleSkill(s, e.target.checked)}
                      />
                      <span className="cw-slider" />
                    </label>
                    <span style={{ fontSize: 13, color: '#7a7368' }}>{s.enabled ? 'चालू है' : 'बंद है'}</span>
                    <span className="cw-spacer" />
                    {s.source === 'ui' ? (
                      <button className="cw-ghost cw-ghost-danger" onClick={() => void handleDeleteSkill(s.id)}>
                        हटाइए
                      </button>
                    ) : null}
                  </div>
                </div>
              ))}
            </div>
            <p style={{ color: '#7a7368', fontSize: 13.5, lineHeight: 1.65, marginTop: 20, maxWidth: 760 }}>
              आपकी अपनी कौशलें: <strong>समग्र ज्योतिष विश्लेषण पद्धति</strong> और <strong>ज्योतिष गणना इंजन</strong>{' '}
              (सिस्टम कौशल के रूप में कोर-एपीआई में पंजीकृत; पूरी संचिकाएँ लैंगग्राफ़ सेवा में हैं)।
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
            <div className="cw-card" style={{ marginBottom: 16 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span className="cw-badge cw-badge-m" style={{ fontSize: 14, padding: '7px 11px' }}>
                  ज़ो
                </span>
                <span className="cw-chip">
                  {zohoConn?.connected ? 'जुड़ा हुआ' : zohoConn?.configured ? 'कनेक्ट उपलब्ध' : 'सेट नहीं'}
                </span>
              </div>
              <div className="cw-cardtitle">ज़ोहो बुक्स</div>
              <p className="cw-carddesc" style={{ margin: 0 }}>
                सहायक इनवॉयस और हिसाब पढ़ सकेगा। एन8एन ब्रिज इसी से जुड़ेगा — कोर-एपीआई के ज़रिए, कोई अलग लॉगिन नहीं।
              </p>
              {!zohoConn?.configured ? (
                <p className="cw-formnote">
                  प्रशासक ने अभी ज़ोहो ऐप सेट नहीं किया है (ZOHO_BOOKS_CLIENT_ID / SECRET)। सेट होते ही यहाँ कनेक्ट
                  बटन आएगा।
                </p>
              ) : !zohoConn.connected ? (
                <div className="cw-actions">
                  <button className="cw-accent" onClick={() => void handleZohoConnect()}>
                    कनेक्ट करें
                  </button>
                </div>
              ) : (
                <>
                  <label
                    style={{
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 5,
                      fontSize: 13.5,
                      fontWeight: 600,
                      color: '#4d463c',
                    }}
                  >
                    संगठन आईडी (organization_id)
                    <input
                      type="text"
                      placeholder="जैसे 123456789"
                      value={zohoOrg}
                      onChange={(e) => setZohoOrg(e.target.value)}
                      style={{
                        font: 'inherit',
                        fontWeight: 400,
                        fontSize: 14.5,
                        border: '1px solid #e7e2d9',
                        borderRadius: 11,
                        padding: '9px 12px',
                        background: '#fff',
                        color: '#211d18',
                        outline: 'none',
                        width: '100%',
                      }}
                    />
                  </label>
                  <div className="cw-actions">
                    <button className="cw-accent" disabled={zohoBusy} onClick={() => void handleZohoInvoices()}>
                      इनवॉयस सूची देखें
                    </button>
                    <button className="cw-ghost cw-ghost-danger" onClick={() => void handleZohoDisconnect()}>
                      कनेक्शन हटाइए
                    </button>
                  </div>
                  {zohoInvoices.length ? (
                    <div>
                      {zohoInvoices.map((inv) => (
                        <div
                          key={inv.id}
                          style={{ borderTop: '1px solid #e7e2d9', padding: '8px 0', fontSize: 13.5 }}
                        >
                          <strong>{inv.number || inv.id}</strong> — {inv.customer} · कुल {inv.total} · शेष{' '}
                          {inv.balance} · {inv.status} · {inv.date}
                        </div>
                      ))}
                    </div>
                  ) : null}
                </>
              )}
            </div>

            <div className="cw-grid">
              {CONNECTORS.map((cn) => (
                <div key={cn.name} className="cw-card">
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span className="cw-badge cw-badge-m" style={{ fontSize: 14, padding: '7px 11px' }}>
                      {cn.badge}
                    </span>
                    <span className="cw-chip">{cn.phase}</span>
                  </div>
                  <div className="cw-cardtitle">{cn.name}</div>
                  <p className="cw-carddesc" style={{ margin: 0 }}>
                    {cn.desc}
                  </p>
                  <div className="cw-actions">
                    <button
                      className="cw-ghost"
                      onClick={() =>
                        showNotice(
                          'यह संयोजन अगले चरण में कोर-एपीआई से जुड़ेगा — सिंगल लॉगिन वहीं से आएगा, कोई अलग पासवर्ड नहीं।'
                        )
                      }
                    >
                      कनेक्ट करें — बाद में
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {view === 'schedules' && (
          <div className="cw-page">
            <div className="cw-pagehead">
              <div>
                <h2>नियत कार्य</h2>
                <p>
                  कार्य तय कर दीजिए — सहायक स्वयं चलेगा, जैसे हर सुबह पंचांग। (स्वतः चालन का डेमन अगले चरण में
                  कोर-एपीआई से जुड़ेगा; अभी &ldquo;अभी चलाइए&rdquo; से कार्य असल में चलता है।)
                </p>
              </div>
            </div>
            <div className="cw-form">
              <h3>नवीन नियत कार्य</h3>
              <label>
                कार्य का नाम
                <input type="text" placeholder="जैसे सुबह का पंचांग" value={scName} onChange={(e) => setScName(e.target.value)} />
              </label>
              <label>
                सहायक को क्या करना है?
                <textarea
                  rows={2}
                  placeholder="जैसे आज की तिथि, नक्षत्र और शुभ मुहूर्त हिंदी में बताओ"
                  value={scPrompt}
                  onChange={(e) => setScPrompt(e.target.value)}
                />
              </label>
              <label>
                समय (cron शैली — <code>0 9 * * *</code> मतलब प्रतिदिन प्रातः 9 बजे)
                <input type="text" placeholder="0 9 * * *" value={scCron} onChange={(e) => setScCron(e.target.value)} />
              </label>
              <div className="cw-formactions">
                <button className="cw-accent" onClick={() => void handleCreateSchedule()}>
                  नियत कार्य जोड़िए
                </button>
              </div>
            </div>

            {schedules.length === 0 ? (
              <div className="cw-empty">अभी कोई नियत कार्य नहीं है। ऊपर से पहला जोड़िए — जैसे रोज़ सुबह पंचांग।</div>
            ) : (
              <div className="cw-list">
                {schedules.map((s) => (
                  <div key={s.id} className="cw-listcard">
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12 }}>
                      <div>
                        <div className="cw-cardtitle" style={{ fontSize: 15.5 }}>
                          {s.name}
                        </div>
                        <div style={{ color: '#7a7368', fontSize: 13, marginTop: 3, lineHeight: 1.55 }}>
                          {s.prompt}
                          <br />
                          <span className="cw-chip" style={{ marginTop: 6, display: 'inline-block' }}>
                            cron: {s.cron_expr}
                          </span>{' '}
                          {s.last_run_at ? (
                            <span className="cw-chip" style={{ marginTop: 6, display: 'inline-block' }}>
                              अंतिम चालन: {new Date(s.last_run_at).toLocaleString('hi-IN')}
                            </span>
                          ) : null}
                        </div>
                      </div>
                      <div className="cw-actions" style={{ flex: 'none' }}>
                        <label className="cw-switch" title="चालू/बंद करें">
                          <input
                            type="checkbox"
                            checked={s.enabled}
                            onChange={(e) => void handleToggleSchedule(s, e.target.checked)}
                          />
                          <span className="cw-slider" />
                        </label>
                        <button className="cw-accent" onClick={() => void handleRunSchedule(s.id)}>
                          अभी चलाइए
                        </button>
                        <button className="cw-ghost cw-ghost-danger" onClick={() => void handleDeleteSchedule(s.id)}>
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
                    placeholder="जैसे मेरी ज्योतिष नोट्स"
                    value={kbName}
                    onChange={(e) => setKbName(e.target.value)}
                  />
                </label>
                <div className="cw-formactions">
                  <button className="cw-accent" onClick={() => void handleCreateKb()}>
                    बनाइए
                  </button>
                </div>
                <hr className="cw-sep" />
                <h3>दस्तावेज़ जोड़िए</h3>
                <label>
                  किस ज्ञान आधार में?
                  <select value={kbSelectId || kbs[0]?.id || ''} onChange={(e) => setKbSelectId(e.target.value)}>
                    {kbs.length === 0 ? <option value="">(पहले ज्ञान आधार बनाइए)</option> : null}
                    {kbs.map((k) => (
                      <option key={k.id} value={k.id}>
                        {k.name}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  दस्तावेज़ का शीर्षक
                  <input
                    type="text"
                    placeholder="जैसे षड्बल नोट्स"
                    value={docTitle}
                    onChange={(e) => setDocTitle(e.target.value)}
                  />
                </label>
                <label>
                  सामग्री
                  <textarea
                    rows={4}
                    placeholder="यहाँ दस्तावेज़ का पाठ दीजिए…"
                    value={docBody}
                    onChange={(e) => setDocBody(e.target.value)}
                  />
                </label>
                <div className="cw-formactions">
                  <button className="cw-accent" onClick={() => void handleAddDoc()}>
                    दस्तावेज़ जोड़िए
                  </button>
                </div>
              </div>

              {kbs.length === 0 ? (
                <div className="cw-empty">अभी कोई ज्ञान आधार नहीं है। बाईं ओर से पहला बनाइए।</div>
              ) : (
                <div className="cw-list">
                  {kbs.map((k) => (
                    <div key={k.id} className="cw-listcard">
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12 }}>
                        <div>
                          <div className="cw-cardtitle" style={{ fontSize: 15.5 }}>
                            {k.name}
                          </div>
                          <div style={{ color: '#7a7368', fontSize: 13, marginTop: 3 }}>
                            {k.documents.length} दस्तावेज़
                          </div>
                        </div>
                        <button className="cw-ghost cw-ghost-danger" onClick={() => void handleDeleteKb(k.id)}>
                          हटाइए
                        </button>
                      </div>
                      {k.documents.map((d) => (
                        <div key={d.id} className="cw-doc">
                          <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10 }}>
                            <span className="cw-doctitle">{d.title}</span>
                            <button className="cw-ghost cw-ghost-danger" onClick={() => void handleDeleteDoc(k.id, d.id)}>
                              हटाइए
                            </button>
                          </div>
                          <div className="cw-docbody">{d.body}</div>
                        </div>
                      ))}
                      {k.documents.length === 0 ? (
                        <div style={{ color: '#7a7368', fontSize: 13, marginTop: 8 }}>
                          इस ज्ञान आधार में अभी कोई दस्तावेज़ नहीं।
                        </div>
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
              <button className="cw-ghost" onClick={() => void loadAll()}>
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
                <strong>जेमिनी 3.5 फ़्लैश लाइट (कुंजी सेवा की .env में)</strong>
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

            <div className="cw-card" style={{ marginTop: 16 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div className="cw-cardtitle">उपयोग — पिछले 30 दिन</div>
                <button className="cw-ghost" onClick={() => void loadUsage()}>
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
                    <div
                      key={d.date}
                      style={{ borderTop: '1px solid #e7e2d9', padding: '7px 0', fontSize: 13.5, color: '#5b5245' }}
                    >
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
                    <div
                      key={u.userId}
                      style={{ borderTop: '1px solid #e7e2d9', padding: '7px 0', fontSize: 13.5, color: '#5b5245' }}
                    >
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

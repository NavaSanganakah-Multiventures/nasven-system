import { NextResponse } from 'next/server';
import { GoogleGenAI } from '@google/genai';
import { clientIp, rateLimit } from '@/lib/rate-limit';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

const MAX_PROMPT_LENGTH = 2_000;
const DEFAULT_MODEL = 'gemini-2.5-flash';

const SYSTEM_INSTRUCTION = `You are the official AI representative for NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED.
Official Corporate Identity:
- Company Name: NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED
- Corporate Identity Number (CIN): U62011MP2026OPC087708
- Date of Incorporation: 16 October 2026
- Registered Office: C/O Dheerendra Tripathi, Ward No. 02, Gindorhaat, Biaora, Rajgarh - 465677, Madhya Pradesh, India
- Official Mobile / WhatsApp: +91 96695 09950
- Official Email: info@navasanganakah.com
- Founder & Director: Acharya Pandit Dheerendra Tripathi
- Regulatory Status: Incorporated under Companies Act, 2013, Ministry of Corporate Affairs (MCA), Government of India.
- Core Domains: Software Development, Artificial Intelligence & Paninian Grammar, Nava Sanskritam (.ns) language, ISBN Book Publishing, Cloud Infrastructure.
Important Directive: Do NOT display or request PAN or TAN numbers. When helping users or generating content, adhere strictly to these official corporate credentials.`;

let client: GoogleGenAI | null = null;
let clientApiKey = '';

function getClient(apiKey: string): GoogleGenAI {
  if (!client || clientApiKey !== apiKey) {
    client = new GoogleGenAI({ apiKey });
    clientApiKey = apiKey;
  }
  return client;
}

export async function POST(request: Request) {
  const limit = rateLimit(`ai:${clientIp(request)}`, 10, 60 * 60 * 1000);

  if (!limit.allowed) {
    return NextResponse.json(
      { error: 'Too many requests. Please try again later.' },
      {
        status: 429,
        headers: { 'Retry-After': String(limit.retryAfter) },
      },
    );
  }

  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body.' }, { status: 400 });
  }

  const prompt =
    payload && typeof payload === 'object' && typeof (payload as Record<string, unknown>).prompt === 'string'
      ? ((payload as Record<string, unknown>).prompt as string).trim()
      : '';

  if (!prompt) {
    return NextResponse.json({ error: 'A prompt is required.' }, { status: 400 });
  }

  if (prompt.length > MAX_PROMPT_LENGTH) {
    return NextResponse.json(
      { error: `Prompt must be at most ${MAX_PROMPT_LENGTH} characters.` },
      { status: 400 },
    );
  }

  const apiKey = process.env.GEMINI_API_KEY?.trim();

  if (!apiKey) {
    return NextResponse.json(
      { error: 'The AI assistant is not configured on this server yet.' },
      { status: 503 },
    );
  }

  try {
    const ai = getClient(apiKey);
    const response = await ai.models.generateContent({
      model: process.env.GEMINI_MODEL?.trim() || DEFAULT_MODEL,
      contents: prompt,
      config: {
        systemInstruction: SYSTEM_INSTRUCTION,
        temperature: 0.7,
        maxOutputTokens: 1_024,
      },
    });

    const text = response.text?.trim();

    if (!text) {
      return NextResponse.json(
        { error: 'The AI assistant returned an empty response. Please try again.' },
        { status: 502 },
      );
    }

    return NextResponse.json({ text });
  } catch (error) {
    console.error('[ai] Gemini request failed:', error);
    return NextResponse.json(
      { error: 'The AI assistant is unavailable right now. Please try again later.' },
      { status: 502 },
    );
  }
}

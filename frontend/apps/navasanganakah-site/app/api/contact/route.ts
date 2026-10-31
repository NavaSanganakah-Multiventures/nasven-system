import { NextResponse } from 'next/server';
import nodemailer from 'nodemailer';
import { clientIp, rateLimit } from '@/lib/rate-limit';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

const MAX_NAME_LENGTH = 120;
const MAX_EMAIL_LENGTH = 254;
const MAX_MESSAGE_LENGTH = 5_000;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function badRequest(error: string) {
  return NextResponse.json({ error }, { status: 400 });
}

export async function POST(request: Request) {
  const ip = clientIp(request);
  const limit = rateLimit(`contact:${ip}`, 5, 10 * 60 * 1000);

  if (!limit.allowed) {
    return NextResponse.json(
      { error: 'Too many messages. Please try again later.' },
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
    return badRequest('Invalid JSON body.');
  }

  if (!payload || typeof payload !== 'object') {
    return badRequest('Missing required fields.');
  }

  const { name, email, message } = payload as Record<string, unknown>;

  if (typeof name !== 'string' || typeof email !== 'string' || typeof message !== 'string') {
    return badRequest('Missing required fields.');
  }

  const trimmedName = name.trim();
  const trimmedEmail = email.trim();
  const trimmedMessage = message.trim();

  if (!trimmedName || !trimmedEmail || !trimmedMessage) {
    return badRequest('Missing required fields.');
  }

  if (trimmedName.length > MAX_NAME_LENGTH) {
    return badRequest(`Name must be at most ${MAX_NAME_LENGTH} characters.`);
  }

  if (trimmedEmail.length > MAX_EMAIL_LENGTH || !EMAIL_PATTERN.test(trimmedEmail)) {
    return badRequest('Please provide a valid email address.');
  }

  if (trimmedMessage.length > MAX_MESSAGE_LENGTH) {
    return badRequest(`Message must be at most ${MAX_MESSAGE_LENGTH} characters.`);
  }

  const gmailUser = process.env.GMAIL_USERNAME?.trim();
  const gmailPassword = process.env.GMAIL_APP_PASSWORD?.trim();

  if (!gmailUser || !gmailPassword) {
    console.error(
      '[contact] GMAIL_USERNAME and GMAIL_APP_PASSWORD are not configured; the message was not delivered.',
    );
    return NextResponse.json(
      { error: 'The contact form is not configured on this server yet.' },
      { status: 503 },
    );
  }

  const recipient = process.env.CONTACT_TO_EMAIL?.trim() || gmailUser;

  const transporter = nodemailer.createTransport({
    service: 'gmail',
    auth: {
      user: gmailUser,
      pass: gmailPassword,
    },
  });

  try {
    await transporter.sendMail({
      from: {
        name: 'NavaSanganakah Website',
        address: gmailUser,
      },
      to: recipient,
      replyTo: {
        name: trimmedName,
        address: trimmedEmail,
      },
      subject: `New contact message from ${trimmedName}`,
      text: `Name: ${trimmedName}\nEmail: ${trimmedEmail}\n\nMessage:\n${trimmedMessage}`,
      html: `
        <h2>New contact message</h2>
        <p><strong>Name:</strong> ${escapeHtml(trimmedName)}</p>
        <p><strong>Email:</strong> ${escapeHtml(trimmedEmail)}</p>
        <p><strong>Message:</strong></p>
        <p>${escapeHtml(trimmedMessage).replace(/\n/g, '<br />')}</p>
      `,
    });
  } catch (error) {
    console.error('[contact] Failed to send email:', error);
    return NextResponse.json(
      { error: 'Could not send your message right now. Please try again later.' },
      { status: 502 },
    );
  }

  return NextResponse.json({ success: true, message: 'Message received' });
}

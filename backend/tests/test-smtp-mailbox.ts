/** Offline regression suite: actual Hono controller, mocked DB/transport, real MIME composition. */
import assert from 'node:assert/strict';
import { Hono } from 'hono';
import nodemailer, { type SendMailOptions, type Transporter } from 'nodemailer';
import { db } from '../services/core-api/src/core/db/pool';
import { CryptoEngine } from '../services/core-api/src/core/security/crypto';
import { NodeMailAdapter } from '../services/core-api/src/core/adapters/mail/mail.node';
import { WorkersMailAdapter } from '../services/core-api/src/core/adapters/mail/mail.workers';
import { normalizeMailbox, requireMailboxAddress, smtpMailboxIdentity } from '../services/core-api/src/core/adapters/mail/mailbox';
import { SmtpSettingsController } from '../services/core-api/src/modules/settings/smtp-settings.controller';

const sender = 'sender+news@example.org';
const recipient = 'recipient@example.net';
const reply = 'replies@example.org';
const name = 'NASVEN "Jyotish" \\ Admissions';
const expectedFrom = 'From: "NASVEN \\"Jyotish\\" \\\\ Admissions" <' + sender + '>';

async function run() {
  for (const address of [sender, 'user@office', '"first last"@example.org', 'प्रयोगकर्ता@उदाहरण.भारत', 'user@[192.0.2.1]', 'user@[IPv6:2001:db8::1]']) {
    assert.equal(normalizeMailbox(address), address);
  }
  const invalid = [
    'not-an-email', 'sender@example.org trailing', 'Display <sender@example.org>', 'one@example.org,two@example.org',
    'bad..dots@example.org', 'user@-example.org', 'user@[IPv6:invalid]', 'user@example.org' + String.fromCharCode(13),
    false, { address: sender }, null,
  ];
  for (const address of invalid) assert.equal(normalizeMailbox(address), null);
  assert.equal(normalizeMailbox('  ' + sender + '  '), sender);
  assert.deepEqual(smtpMailboxIdentity(sender, name, reply), { from: { name, address: sender }, replyTo: reply });
  assert.deepEqual(smtpMailboxIdentity(sender, '', null), { from: { address: sender }, replyTo: null });
  assert.deepEqual(smtpMailboxIdentity(sender, 'नस्वेन ज्योतिष', reply), { from: { address: sender, name: 'नस्वेन ज्योतिष' }, replyTo: reply });
  assert.equal(smtpMailboxIdentity(sender, name + String.fromCharCode(10), reply), null);
  assert.throws(() => requireMailboxAddress('synthetic-invalid-mailbox'), { message: 'Invalid SMTP sender mailbox' });

  const app = new Hono();
  app.use('*', async (c, next) => {
    c.set('orgId' as never, 'smtp-fixture' as never);
    c.set('user' as never, { email: recipient } as never);
    await next();
  });
  app.post('/save', SmtpSettingsController.saveSmtpSettings);
  app.post('/test', SmtpSettingsController.testSmtpConnection);

  const stream = nodemailer.createTransport({ streamTransport: true, buffer: true, newline: 'unix' });
  let composed = 0;
  let verifications = 0;
  let failTransport = false;
  const transport = {
    verify: async () => { verifications++; return true; },
    sendMail: async (options: SendMailOptions) => {
      if (failTransport) throw Object.assign(new Error('private synthetic detail'), { code: 'EENVELOPE' });
      const info = await stream.sendMail(options);
      assert.equal(info.envelope.from, sender);
      assert.deepEqual(info.envelope.to, [recipient]);
      const mime = info.message.toString();
      assert.ok(mime.includes(expectedFrom), 'literal quotes and backslash preserved in From');
      assert.ok(mime.includes('Reply-To: ' + reply), 'optional reply-to remains intact');
      composed++;
      return info;
    },
  } as unknown as Transporter;
  const previous = { query: db.query, decrypt: CryptoEngine.decryptAes256Gcm, create: nodemailer.createTransport };
  const saved = { host: 'smtp.example.invalid', port: 587, secure: false, auth_user: 'fixture-user',
    auth_password_enc: 'existing-fixture', from_email: sender, from_name: name, reply_to: reply };
  const queries: { sql: string; params: unknown[] }[] = [];
  db.query = (async (sql: string, params: unknown[] = []) => {
    queries.push({ sql, params });
    const rows = sql.startsWith('SELECT') || sql.includes('RETURNING') ? [saved] : [];
    return { rows, rowCount: rows.length, command: 'TEST' };
  }) as typeof db.query;
  CryptoEngine.decryptAes256Gcm = () => 'fixture-value';
  nodemailer.createTransport = (() => transport) as typeof nodemailer.createTransport;

  const send = (path: string, body: object) =>
    app.request(path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  const settings = { smtpHost: saved.host, smtpUser: saved.auth_user, fromEmail: sender, fromName: name, replyTo: reply };
  try {
    for (const patch of [
      ...invalid.map(fromEmail => ({ fromEmail })),
      { fromName: name + String.fromCharCode(13) }, { replyTo: 'bad-reply' },
    ]) {
      const count = queries.length;
      const res = await send('/save', { ...settings, ...patch });
      assert.equal(res.status, 400);
      assert.equal((await res.json()).error.code, 'INVALID_INPUT');
      assert.equal(queries.length, count, 'invalid identity cannot reach persistence');
    }
    const ok = await send('/save', { ...settings, fromEmail: ' ' + sender + ' ' });
    assert.equal(ok.status, 201);
    const insert = queries.find(q => q.sql.includes('INSERT INTO organization_smtp_settings'));
    assert.deepEqual(insert?.params.slice(6, 9), [sender, name, reply]);
    const optional = await send('/save', { ...settings, fromName: '', replyTo: null });
    assert.equal(optional.status, 201);
    const lastInsert = queries.filter(q => q.sql.includes('INSERT INTO organization_smtp_settings')).at(-1);
    assert.deepEqual(lastInsert?.params.slice(6, 9), [sender, null, null]);

    for (const patch of [{ fromEmail: 'broken' }, { targetEmail: 'broken' }, { targetEmail: false }, { replyTo: 'broken' }]) {
      const res = await send('/test', { ...settings, smtpHost: 'smtp.example.com', ...patch });
      assert.equal(res.status, 400);
      assert.equal((await res.json()).error.code, 'INVALID_INPUT');
    }
    assert.equal(verifications, 0);
    saved.from_email = 'broken';
    const stale = await send('/test', { targetEmail: recipient });
    assert.equal(stale.status, 400);
    assert.equal((await stale.json()).error.code, 'INVALID_INPUT');
    saved.from_email = sender;
    assert.equal((await send('/test', { targetEmail: recipient })).status, 200);
    assert.equal(verifications, 1);
    assert.equal(composed, 1);

    for (const adapter of [new NodeMailAdapter(), new WorkersMailAdapter()]) {
      adapter.resolveTransport = async () => ({ from: { address: sender, name }, transporter: transport });
      const message = { orgId: 'smtp-fixture', to: recipient, subject: 'Test', html: '<p>Test</p>', replyTo: reply };
      assert.equal((await adapter.send(message)).success, true);
      assert.equal((await adapter.send({ ...message, fromEmail: sender, fromName: name })).success, true);
    }
    assert.equal(composed, 5, 'both runtime adapters compose configured and overridden From safely');

    failTransport = true;
    const failed = await send('/test', { targetEmail: recipient });
    assert.equal(failed.status, 400);
    const body = await failed.json();
    assert.equal(body.error.code, 'SMTP_TEST_FAILED');
    assert.ok(!JSON.stringify(body).includes('private synthetic detail'));
    assert.ok(queries.some(q => q.params[0] === 'EENVELOPE'));
    assert.ok(!JSON.stringify(queries).includes('private synthetic detail'));
    console.log('SMTP mailbox settings, diagnostics and runtime MIME composition: PASS');
  } finally {
    db.query = previous.query;
    CryptoEngine.decryptAes256Gcm = previous.decrypt;
    nodemailer.createTransport = previous.create;
  }
}

run().catch(error => { console.error(error); process.exitCode = 1; });

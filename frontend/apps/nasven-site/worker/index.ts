import { Hono } from "hono";
import type { Bindings } from "./types";
import {
  createSession,
  generateOtp,
  MAX_OTP_ATTEMPTS,
  OTP_TTL_MS,
  sha256Hex,
  upsertUser,
  type OtpRow,
  type SessionRow,
} from "./auth";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const app = new Hono<{ Bindings: Bindings }>();

app.get("/api/health", async (c) => {
  try {
    await c.env.DB.prepare("SELECT 1").first();
    return c.json({ ok: true, database: "connected" });
  } catch (error) {
    console.error("[health] database unavailable", error);
    return c.json({ ok: false, database: "unavailable" }, 503);
  }
});

app.post("/api/inquiry", async (c) => {
  try {
    let body: Record<string, unknown>;
    try {
      body = (await c.req.json()) as Record<string, unknown>;
    } catch {
      return c.json({ error: "Invalid request payload." }, 400);
    }

    const name = String(body.name ?? "").trim();
    const email = String(body.email ?? "").trim().toLowerCase();
    const organization = String(body.organization ?? "").trim();
    const subject = String(body.subject ?? "").trim();
    const message = String(body.message ?? "").trim();

    if (!name || name.length > 120) {
      return c.json({ error: "A valid name is required." }, 400);
    }
    if (!EMAIL_RE.test(email) || email.length > 254) {
      return c.json({ error: "A valid email address is required." }, 400);
    }
    if (!subject || subject.length > 200) {
      return c.json({ error: "Please select an inquiry focus area." }, 400);
    }
    if (message.length > 5000) {
      return c.json({ error: "Inquiry details are too long." }, 400);
    }

    const id = crypto.randomUUID();
    await c.env.DB
      .prepare(
        `INSERT INTO inquiries (id, name, email, organization, subject, message, status)
         VALUES (?, ?, ?, ?, ?, ?, 'new')`,
      )
      .bind(id, name, email, organization || null, subject, message)
      .run();

    return c.json({ ok: true, id }, 201);
  } catch (error) {
    console.error("[inquiry] failed", error);
    return c.json(
      { error: "Unable to transmit inquiry right now. Please try again." },
      500,
    );
  }
});

app.post("/api/auth/otp/send", async (c) => {
  try {
    let body: Record<string, unknown>;
    try {
      body = (await c.req.json()) as Record<string, unknown>;
    } catch {
      return c.json({ error: "Invalid request payload." }, 400);
    }

    const email = String(body.email ?? "").trim().toLowerCase();
    if (!EMAIL_RE.test(email) || email.length > 254) {
      return c.json({ error: "A valid email address is required." }, 400);
    }

    const otp = generateOtp(6);
    const otpHash = await sha256Hex(otp);
    const expiresAt = new Date(Date.now() + OTP_TTL_MS).toISOString();

    await c.env.DB.prepare("DELETE FROM email_otps WHERE email = ?").bind(email).run();

    const id = crypto.randomUUID();
    await c.env.DB
      .prepare(
        `INSERT INTO email_otps (id, email, otp_hash, attempts, is_verified, expires_at)
         VALUES (?, ?, ?, 0, 0, ?)`,
      )
      .bind(id, email, otpHash, expiresAt)
      .run();

    const from = c.env.OTP_FROM_ADDRESS || "auth@nasven.com";
    await c.env.EMAIL.send({
      to: email,
      from,
      subject: "Your Nasven SSO one-time code",
      text: `Your Nasven verification code is ${otp}. It expires in 10 minutes.`,
      html: `<p>Your Nasven verification code is:</p><p style="font-size:24px;font-weight:700;letter-spacing:6px;">${otp}</p><p>It expires in 10 minutes.</p>`,
    });

    if (c.env.ENVIRONMENT === "development") {
      console.log(`[otp/send][dev] ${email} -> ${otp}`);
    }

    return c.json({ ok: true });
  } catch (error) {
    console.error("[otp/send] failed", error);
    return c.json(
      { error: "Unable to dispatch the login code right now. Please try again." },
      500,
    );
  }
});

app.post("/api/auth/otp/verify", async (c) => {
  try {
    let body: Record<string, unknown>;
    try {
      body = (await c.req.json()) as Record<string, unknown>;
    } catch {
      return c.json({ error: "Invalid request payload." }, 400);
    }

    const email = String(body.email ?? "").trim().toLowerCase();
    const code = String(body.otp ?? body.code ?? "").trim();

    if (!EMAIL_RE.test(email)) {
      return c.json({ error: "A valid email is required." }, 400);
    }
    if (!/^\d{6}$/.test(code)) {
      return c.json({ error: "Enter the 6-digit code." }, 400);
    }

    const now = new Date().toISOString();
    const row = await c.env.DB
      .prepare(
        `SELECT id, otp_hash, attempts, is_verified, expires_at
         FROM email_otps
         WHERE email = ? AND is_verified = 0 AND expires_at > ?
         ORDER BY created_at DESC
         LIMIT 1`,
      )
      .bind(email, now)
      .first<OtpRow>();

    if (!row) {
      return c.json(
        { error: "Code expired or not found. Request a new code." },
        400,
      );
    }

    if (row.attempts >= MAX_OTP_ATTEMPTS) {
      return c.json(
        { error: "Too many attempts. Request a new code." },
        429,
      );
    }

    const hash = await sha256Hex(code);
    if (hash !== row.otp_hash) {
      await c.env.DB
        .prepare("UPDATE email_otps SET attempts = attempts + 1 WHERE id = ?")
        .bind(row.id)
        .run();
      return c.json({ error: "Invalid code." }, 400);
    }

    await c.env.DB
      .prepare("UPDATE email_otps SET is_verified = 1 WHERE id = ?")
      .bind(row.id)
      .run();

    const user = await upsertUser(c.env.DB, email);
    if (!user) {
      throw new Error("Failed to create or load user record.");
    }

    const ip = c.req.header("cf-connecting-ip") ?? "";
    const userAgent = c.req.header("user-agent") ?? "";
    const { token, sessionId } = await createSession(c.env.DB, user.id, ip, userAgent);

    return c.json({ ok: true, token, sessionId, user });
  } catch (error) {
    console.error("[otp/verify] failed", error);
    return c.json(
      { error: "Verification failed. Please try again." },
      500,
    );
  }
});

app.get("/api/auth/session", async (c) => {
  try {
    const auth = c.req.header("authorization") ?? "";
    const token = auth.startsWith("Bearer ") ? auth.slice(7).trim() : "";
    if (!token) {
      return c.json({ error: "Missing session token." }, 401);
    }

    const tokenHash = await sha256Hex(token);
    const session = await c.env.DB
      .prepare(
        `SELECT s.session_id, s.user_id, s.expires_at, u.email, u.full_name, u.role
         FROM auth_sessions s
         JOIN users u ON u.id = s.user_id
         WHERE s.token_hash = ? AND s.expires_at > ?
         LIMIT 1`,
      )
      .bind(tokenHash, new Date().toISOString())
      .first<SessionRow>();

    if (!session) {
      return c.json(
        { error: "Session invalid or expired." },
        401,
      );
    }

    return c.json({ ok: true, session });
  } catch (error) {
    console.error("[auth/session] failed", error);
    return c.json(
      { error: "Unable to resolve session." },
      500,
    );
  }
});

export default app;

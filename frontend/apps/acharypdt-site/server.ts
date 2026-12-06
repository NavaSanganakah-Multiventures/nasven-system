import express from 'express';
import { createServer as createViteServer } from 'vite';
import path from 'path';
import { fileURLToPath } from 'url';
import cors from 'cors';
import bodyParser from 'body-parser';
import Database from 'better-sqlite3';
import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';
import dotenv from 'dotenv';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Database Initialization (Simulating Cloudflare D1)
const db = new Database('acharya.db');

// Create Tables
db.exec(`
  CREATE TABLE IF NOT EXISTS slots (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    date TEXT NOT NULL,
    time TEXT NOT NULL,
    is_booked INTEGER DEFAULT 0
  );

  CREATE TABLE IF NOT EXISTS bookings (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    slot_id INTEGER,
    name TEXT NOT NULL,
    email TEXT NOT NULL,
    phone TEXT NOT NULL,
    purpose TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY(slot_id) REFERENCES slots(id)
  );

  CREATE TABLE IF NOT EXISTS admin_config (
    key TEXT PRIMARY KEY,
    value TEXT
  );

  CREATE TABLE IF NOT EXISTS admin_otps (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    otp TEXT NOT NULL,
    expires_at DATETIME NOT NULL
  );

  CREATE TABLE IF NOT EXISTS system_errors (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    error_message TEXT,
    stack_trace TEXT,
    context TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );
`);

// Seed Admin Password if not exists
const adminPassword = process.env.ADMIN_PASSWORD || 'acharya123';
const hashed = bcrypt.hashSync(adminPassword, 10);
db.prepare('INSERT OR IGNORE INTO admin_config (key, value) VALUES (?, ?)').run('admin_password', hashed);

// Seed default slots if no slots exist (Database Auto-Migration functionality)
// Note: In actual Cloudflare D1 worker, this logic would run on worker init using env.DB.
try {
  const slotCount = db.prepare('SELECT COUNT(*) as count FROM slots').get() as { count: number };
  if (slotCount && slotCount.count === 0) {
    console.log('No appointment slots found. Automatically generating default slots for DB...');
    const today = new Date();
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);

    const date1 = today.toISOString().split('T')[0];
    const date2 = tomorrow.toISOString().split('T')[0];

    // Standard timing slots
    const defaultSlots = [
      { date: date1, time: '10:00 AM' },
      { date: date1, time: '02:00 PM' },
      { date: date1, time: '04:00 PM' },
      { date: date2, time: '11:00 AM' },
      { date: date2, time: '03:00 PM' },
    ];

    const insertSlot = db.prepare('INSERT INTO slots (date, time, is_booked) VALUES (?, ?, 0)');
    const seedTransaction = db.transaction(() => {
      for (const slot of defaultSlots) {
        insertSlot.run(slot.date, slot.time);
      }
    });
    seedTransaction();
    console.log('Successfully seeded default appointment slots into the database.');
  }
} catch (err) {
  console.error('Failed to auto-seed database:', err);
}

const JWT_SECRET = process.env.JWT_SECRET || 'acharya_secret_key';

// Helper to get secrets
async function getSecret(env: any, key: string): Promise<string> {
  return (env && env.SECRETS_KV && await env.SECRETS_KV.get(key)) || process.env[key] || '';
}

import { Env } from './src/types';
import { handleGlobalError } from './src/errorHandler';
import { sendWhatsAppOTP } from './src/lib/whatsapp';

// Generate an Env mock for Express Local Dev
const mockEnv: Env = {
  SECRETS_KV: { get: async (key: string) => process.env[key] || null }
};

async function sendStartupEmail(env: any) {
  try {
    const adminEmail = await getSecret(env, 'ADMIN_CONTACT_EMAIL');

    if (!adminEmail) {
      console.warn('Admin Email credentials missing. Skipping startup email.');
      return;
    }

    try {
      // Use dynamic import to safely run within local dev (Express) which doesn't have "cloudflare:email"
      // @ts-ignore
      const { sendEmail } = await import('./src/lib/email.ts');
      
      await sendEmail(
        env,
        adminEmail,
        `[SYSTEM INFO] Platform Started Successfully`,
        `The Acharya PDT platform server has successfully started and is now online.\n\nTime: ${new Date().toISOString()}\nPlatform is ready to accept requests.`
      );
    } catch (bindErr: any) {
      console.log(`[Local Warning] Native Cloudflare EMAIL binding import skipped (expected in Dev): ${bindErr.message}`);
    }

  } catch (err) {
    console.error('Startup email failed', err);
  }
}

async function startServer() {
  const app = express();
  const PORT = Number(process.env.PORT) || 3000;

  app.use(cors());
  app.use(bodyParser.json());

  // Middleware for Admin Auth
  const authenticateAdmin = (req: any, res: any, next: any) => {
    const token = req.headers.authorization?.split(' ')[1];
    if (!token) return res.status(401).json({ error: 'Unauthorized' });
    try {
      jwt.verify(token, JWT_SECRET);
      next();
    } catch (err) {
      res.status(401).json({ error: 'Invalid token' });
    }
  };

  // --- API Routes ---

  // Request OTP for Admin Login via Infobip WhatsApp
  app.post('/api/admin/request-otp', async (req, res) => {
    try {
      const otp = Math.floor(100000 + Math.random() * 900000).toString(); // 6-digit OTP
      const expiresAt = new Date(Date.now() + 10 * 60000).toISOString(); // 10 minutes expiry

      // Clear old OTPs and insert new one
      db.prepare('DELETE FROM admin_otps').run();
      db.prepare('INSERT INTO admin_otps (otp, expires_at) VALUES (?, ?)').run(otp, expiresAt);

      const apiKey = process.env.INFOBIP_API_KEY;
      const baseUrl = process.env.INFOBIP_BASE_URL;
      const adminNumber = process.env.ADMIN_WHATSAPP_NUMBER;

      if (!apiKey || !baseUrl || !adminNumber) {
        console.warn('Infobip credentials missing. Falling back to console logging OTP.');
        console.log(`[DEV MODE] Admin OTP is: ${otp}`);
        return res.json({ success: true, message: 'OTP sent (check server console in dev mode)' });
      }

      await sendWhatsAppOTP({}, adminNumber, otp);

      res.json({ success: true, message: 'OTP sent to WhatsApp' });
    } catch (err: any) {
      await handleGlobalError(err, 'POST /api/admin/request-otp', mockEnv);
      res.status(500).json({ success: false, error: 'Internal Server Error. The administration team has been notified.' }); // Security: Hide raw details
    }
  });

  // Verify OTP and Login
  app.post('/api/admin/verify-otp', (req, res) => {
    const { otp } = req.body;
    
    const record = db.prepare('SELECT * FROM admin_otps ORDER BY id DESC LIMIT 1').get() as { otp: string, expires_at: string } | undefined;
    
    if (!record) {
      return res.status(401).json({ success: false, message: 'कोई OTP नहीं मिला। कृपया पुनः अनुरोध करें।' });
    }

    if (new Date() > new Date(record.expires_at)) {
      return res.status(401).json({ success: false, message: 'OTP समाप्त हो गया है।' });
    }

    if (record.otp === otp) {
      // Clear OTP after successful login
      db.prepare('DELETE FROM admin_otps').run();
      
      const token = jwt.sign({ role: 'admin' }, JWT_SECRET, { expiresIn: '24h' });
      res.json({ success: true, token });
    } else {
      res.status(401).json({ success: false, message: 'गलत OTP' });
    }
  });

  // Legacy Admin Login (Password) - Kept for fallback if needed, but we will use OTP in frontend
  app.post('/api/admin/login', (req, res) => {
    const { password } = req.body;
    const admin = db.prepare('SELECT value FROM admin_config WHERE key = ?').get('admin_password') as { value: string };
    
    if (bcrypt.compareSync(password, admin.value)) {
      const token = jwt.sign({ role: 'admin' }, JWT_SECRET, { expiresIn: '24h' });
      res.json({ success: true, token });
    } else {
      res.status(401).json({ success: false, message: 'Invalid password' });
    }
  });

  // Get All Slots (Admin)
  app.get('/api/admin/slots', authenticateAdmin, (req, res) => {
    const slots = db.prepare('SELECT * FROM slots ORDER BY date ASC, time ASC').all();
    res.json(slots);
  });

  // Add Slot (Admin)
  app.post('/api/admin/slots', authenticateAdmin, (req, res) => {
    const { date, time } = req.body;
    db.prepare('INSERT INTO slots (date, time) VALUES (?, ?)').run(date, time);
    res.json({ success: true });
  });

  // Delete Slot (Admin)
  app.delete('/api/admin/slots/:id', authenticateAdmin, (req, res) => {
    db.prepare('DELETE FROM slots WHERE id = ?').run(req.params.id);
    res.json({ success: true });
  });

  // Get Available Slots (Public)
  app.get('/api/slots', (req, res) => {
    const slots = db.prepare('SELECT * FROM slots WHERE is_booked = 0 ORDER BY date ASC, time ASC').all();
    res.json(slots);
  });

  // Book a Slot (Public)
  app.post('/api/book', async (req, res) => {
    try {
      const { slot_id, name, email, phone, purpose } = req.body;
      
      // Strict validation
      if (!slot_id || !name || !email || !phone) {
        return res.status(400).json({ success: false, message: 'All mandatory fields (slot, name, email, phone) are required.' });
      }
      
      const transaction = db.transaction(() => {
        // D1 Equivilant pattern: SELECT * FROM slots WHERE id = ?
        const slot = db.prepare('SELECT is_booked FROM slots WHERE id = ?').get(slot_id) as { is_booked: number };
        if (!slot) throw new Error('Selected slot does not exist.');
        if (slot.is_booked === 1) throw new Error('Slot is already booked. Please choose another time.');

        db.prepare('UPDATE slots SET is_booked = 1 WHERE id = ?').run(slot_id);
        db.prepare('INSERT INTO bookings (slot_id, name, email, phone, purpose) VALUES (?, ?, ?, ?, ?)').run(slot_id, name, email, phone, purpose || '');
      });

      transaction();
      res.json({ success: true, message: 'Appointment booked successfully!' });
    } catch (err: any) {
      await handleGlobalError(err, 'POST /api/book', mockEnv);
      res.status(400).json({ success: false, message: err.message });
    }
  });

  // Get Bookings (Admin)
  app.get('/api/admin/bookings', authenticateAdmin, (req, res) => {
    const bookings = db.prepare(`
      SELECT b.*, s.date, s.time 
      FROM bookings b 
      JOIN slots s ON b.slot_id = s.id 
      ORDER BY b.created_at DESC
    `).all();
    res.json(bookings);
  });

  // Delete Booking (Admin)
  app.delete('/api/admin/bookings/:id', authenticateAdmin, async (req, res) => {
    const bookingId = req.params.id;
    const transaction = db.transaction(() => {
      const booking = db.prepare('SELECT slot_id FROM bookings WHERE id = ?').get(bookingId) as { slot_id: number };
      if (booking) {
        db.prepare('UPDATE slots SET is_booked = 0 WHERE id = ?').run(booking.slot_id);
        db.prepare('DELETE FROM bookings WHERE id = ?').run(bookingId);
      }
    });
    try {
      transaction();
      res.json({ success: true });
    } catch (err: any) {
      await handleGlobalError(err, 'DELETE /api/admin/bookings/:id', mockEnv);
      res.status(500).json({ success: false, error: 'Internal Server Error. The administration team has been notified.' });
    }
  });

  app.get('/api/health', (req, res) => {
    res.json({ status: 'ok', message: 'Acharya Backend Active (SQL/D1 Simulation)' });
  });

  // Global Error Middleware
  app.use(async (err: any, req: any, res: any, next: any) => {
    await handleGlobalError(err, `${req.method} ${req.url}`, mockEnv);
    res.status(500).json({ success: false, error: 'Internal Server Error. The administration team has been notified.' });
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running on http://localhost:${PORT}`);
    // Server start hoty hi admin ko notification email bhejenge
    sendStartupEmail(process.env);
  });
}

startServer();

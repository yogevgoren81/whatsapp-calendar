import makeWASocket, {
  DisconnectReason,
  useMultiFileAuthState,
  fetchLatestBaileysVersion,
  WASocket,
} from '@whiskeysockets/baileys';
import { Boom } from '@hapi/boom';
import qrcode from 'qrcode';
import pino from 'pino';
import { upsertGroup, getEnabledGroups } from './config';
import { addEventLog } from './events';
import { parseMessage } from './parser';
import { createCalendarEvent, isCalendarConnected } from './calendar';

const silentLogger = pino({ level: 'silent' });

let currentQR: string | null = null;
let waConnected = false;
let sock: WASocket | null = null;

export function getCurrentQR(): string | null {
  return currentQR;
}

export function getWhatsAppConnected(): boolean {
  return waConnected;
}

export async function startWhatsApp(): Promise<void> {
  const { state, saveCreds } = await useMultiFileAuthState('./auth');
  const { version } = await fetchLatestBaileysVersion();

  sock = makeWASocket({
    version,
    auth: state,
    logger: silentLogger,
    printQRInTerminal: false,
  });

  sock.ev.on('creds.update', saveCreds);

  sock.ev.on('connection.update', async (update) => {
    const { connection, lastDisconnect, qr } = update;

    if (qr) {
      try {
        currentQR = await qrcode.toDataURL(qr);
      } catch {
        currentQR = null;
      }
    }

    if (connection === 'close') {
      waConnected = false;
      currentQR = null;
      const code = (lastDisconnect?.error as Boom)?.output?.statusCode;
      if (code !== DisconnectReason.loggedOut) {
        setTimeout(startWhatsApp, 5000);
      }
    } else if (connection === 'open') {
      waConnected = true;
      currentQR = null;
    }
  });

  sock.ev.on('messages.upsert', async ({ messages, type }) => {
    if (type !== 'notify') return;

    for (const msg of messages) {
      const jid = msg.key.remoteJid;
      if (!jid?.endsWith('@g.us') || msg.key.fromMe) continue;

      const text =
        msg.message?.conversation ||
        msg.message?.extendedTextMessage?.text ||
        msg.message?.imageMessage?.caption ||
        '';

      if (!text.trim()) continue;

      try {
        let groupName = jid;
        try {
          const meta = await sock!.groupMetadata(jid);
          groupName = meta.subject;
        } catch {
          // use jid as fallback name
        }

        upsertGroup(jid, groupName);

        const enabled = getEnabledGroups().some(g => g.jid === jid);
        if (!enabled || !isCalendarConnected()) continue;

        const today = new Date().toLocaleDateString('sv-SE', { timeZone: 'Asia/Jerusalem' });
        const parsed = await parseMessage(text, today);
        if (!parsed.isEvent) continue;

        const calendarLink = await createCalendarEvent(parsed, text);

        addEventLog({
          groupName,
          originalMessage: text,
          title: parsed.title,
          date: parsed.startDate,
          calendarLink,
        });
      } catch (err) {
        silentLogger.error(err);
      }
    }
  });
}

import { google } from 'googleapis';
import fs from 'fs';
import path from 'path';
import { ParsedEvent } from './types';

const DATA_DIR = path.join(process.cwd(), 'data');
const TOKENS_PATH = path.join(DATA_DIR, 'google-tokens.json');
const SCOPES = ['https://www.googleapis.com/auth/calendar'];
const TIME_ZONE = 'Asia/Jerusalem';

function getOAuth2Client() {
  return new google.auth.OAuth2(
    process.env.GOOGLE_CLIENT_ID,
    process.env.GOOGLE_CLIENT_SECRET,
    process.env.GOOGLE_REDIRECT_URI || 'http://localhost:3000/auth/google/callback'
  );
}

export function getAuthUrl(): string {
  return getOAuth2Client().generateAuthUrl({
    access_type: 'offline',
    scope: SCOPES,
    prompt: 'consent',
  });
}

export async function handleOAuthCallback(code: string): Promise<void> {
  const oauth2Client = getOAuth2Client();
  const { tokens } = await oauth2Client.getToken(code);
  if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.writeFileSync(TOKENS_PATH, JSON.stringify(tokens, null, 2));
}

export function isCalendarConnected(): boolean {
  return fs.existsSync(TOKENS_PATH);
}

function addOneDay(dateStr: string): string {
  const d = new Date(dateStr);
  d.setDate(d.getDate() + 1);
  return d.toISOString().split('T')[0];
}

export async function createCalendarEvent(event: ParsedEvent, originalText?: string): Promise<string> {
  const oauth2Client = getOAuth2Client();
  const tokens = JSON.parse(fs.readFileSync(TOKENS_PATH, 'utf-8'));
  oauth2Client.setCredentials(tokens);

  oauth2Client.on('tokens', (newTokens) => {
    const updated = { ...tokens, ...newTokens };
    fs.writeFileSync(TOKENS_PATH, JSON.stringify(updated, null, 2));
  });

  const calendar = google.calendar({ version: 'v3', auth: oauth2Client });

  const description = originalText
    ? `${event.description}\n\n---\nהודעה מקורית:\n${originalText}`
    : event.description;

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let eventResource: any;

  if (event.allDay) {
    eventResource = {
      summary: event.title,
      description,
      start: { date: event.startDate },
      end: { date: addOneDay(event.startDate) },
    };
  } else {
    const endTime = event.endTime || event.startTime;
    eventResource = {
      summary: event.title,
      description,
      start: { dateTime: `${event.startDate}T${event.startTime}:00`, timeZone: TIME_ZONE },
      end: { dateTime: `${event.startDate}T${endTime}:00`, timeZone: TIME_ZONE },
    };
  }

  const res = await calendar.events.insert({ calendarId: 'primary', requestBody: eventResource });
  return res.data.htmlLink || '';
}

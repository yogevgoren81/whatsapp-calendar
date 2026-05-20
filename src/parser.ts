import Anthropic from '@anthropic-ai/sdk';
import { ParsedEvent } from './types';

const client = new Anthropic();

const SYSTEM_PROMPT = `אתה מנתח הודעות מקבוצות הורים בוואטסאפ ומזהה אירועים.
עבור כל הודעה, החזר JSON בפורמט הבא בלבד, ללא טקסט נוסף:
{
  "isEvent": boolean,
  "type": "event|reminder|task|other",
  "title": "כותרת האירוע בעברית",
  "startDate": "YYYY-MM-DD",
  "startTime": "HH:MM",
  "endTime": "HH:MM",
  "allDay": boolean,
  "description": "תיאור קצר"
}

כללים:
- המר תאריכים יחסיים (מחר, ביום שלישי, בשבוע הבא, בשישי וכד') לתאריכים מוחלטים לפי תאריך היום שסופק
- אם אין שעה ספציפית, הגדר allDay: true ו-startTime/endTime כמחרוזות ריקות
- אם הודעה אינה אירוע קלנדרי, החזר isEvent: false וכל שאר השדות ריקים
- אזור זמן: Asia/Jerusalem
- החזר JSON תקני בלבד`;

const EMPTY_RESULT: ParsedEvent = {
  isEvent: false,
  type: 'other',
  title: '',
  startDate: '',
  startTime: '',
  endTime: '',
  allDay: false,
  description: '',
};

export async function parseMessage(message: string, currentDate: string): Promise<ParsedEvent> {
  try {
    const response = await client.messages.create({
      model: 'claude-sonnet-4-6',
      max_tokens: 1024,
      system: SYSTEM_PROMPT,
      messages: [
        {
          role: 'user',
          content: `תאריך היום: ${currentDate}\n\nהודעה לניתוח:\n${message}`,
        },
      ],
    });

    const content = response.content[0];
    if (content.type !== 'text') return EMPTY_RESULT;

    const match = content.text.match(/\{[\s\S]*\}/);
    if (!match) return EMPTY_RESULT;

    return JSON.parse(match[0]) as ParsedEvent;
  } catch {
    return EMPTY_RESULT;
  }
}

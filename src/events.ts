import { EventLog } from './types';

const events: EventLog[] = [];

export function addEventLog(data: Omit<EventLog, 'id' | 'createdAt'>): void {
  const entry: EventLog = {
    id: crypto.randomUUID(),
    ...data,
    createdAt: new Date().toISOString(),
  };
  events.unshift(entry);
  if (events.length > 100) events.length = 100;
}

export function getEvents(): EventLog[] {
  return events.slice(0, 100);
}

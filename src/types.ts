export interface ParsedEvent {
  isEvent: boolean;
  type: string;
  title: string;
  startDate: string;
  startTime: string;
  endTime: string;
  allDay: boolean;
  description: string;
}

export interface MonitoredGroup {
  jid: string;
  name: string;
  enabled: boolean;
}

export interface AppConfig {
  groups: MonitoredGroup[];
}

export interface EventLog {
  id: string;
  groupName: string;
  originalMessage: string;
  title: string;
  date: string;
  calendarLink: string;
  createdAt: string;
}

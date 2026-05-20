import fs from 'fs';
import path from 'path';
import { AppConfig, MonitoredGroup } from './types';

const DATA_DIR = path.join(process.cwd(), 'data');
const CONFIG_PATH = path.join(DATA_DIR, 'config.json');

function ensureDataDir(): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

export function loadConfig(): AppConfig {
  ensureDataDir();
  if (!fs.existsSync(CONFIG_PATH)) {
    return { groups: [] };
  }
  try {
    return JSON.parse(fs.readFileSync(CONFIG_PATH, 'utf-8')) as AppConfig;
  } catch {
    return { groups: [] };
  }
}

export function saveConfig(config: AppConfig): void {
  ensureDataDir();
  fs.writeFileSync(CONFIG_PATH, JSON.stringify(config, null, 2));
}

export function getEnabledGroups(): MonitoredGroup[] {
  return loadConfig().groups.filter(g => g.enabled);
}

export function upsertGroup(jid: string, name: string): void {
  const config = loadConfig();
  const existing = config.groups.find(g => g.jid === jid);
  if (existing) {
    existing.name = name;
  } else {
    config.groups.push({ jid, name, enabled: false });
  }
  saveConfig(config);
}

export function toggleGroup(jid: string): MonitoredGroup | null {
  const config = loadConfig();
  const group = config.groups.find(g => g.jid === jid);
  if (!group) return null;
  group.enabled = !group.enabled;
  saveConfig(config);
  return group;
}

import 'dotenv/config';
import express from 'express';
import path from 'path';
import { getAuthUrl, handleOAuthCallback, isCalendarConnected } from './calendar';
import { loadConfig, toggleGroup } from './config';
import { addEventLog, getEvents } from './events';
import { startWhatsApp, getCurrentQR, getWhatsAppConnected } from './whatsapp';

const app = express();
const PORT = parseInt(process.env.PORT || '3000', 10);

app.use(express.json());
app.use(express.static(path.join(process.cwd(), 'public')));

app.get('/api/status', (_req, res) => {
  res.json({
    whatsapp: getWhatsAppConnected(),
    calendar: isCalendarConnected(),
    qr: getCurrentQR(),
  });
});

app.get('/auth/google', (_req, res) => {
  res.redirect(getAuthUrl());
});

app.get('/auth/google/callback', async (req, res) => {
  const code = req.query.code as string;
  if (!code) {
    res.status(400).send('Missing code');
    return;
  }
  try {
    await handleOAuthCallback(code);
    res.redirect('/?connected=1');
  } catch (err) {
    res.status(500).send('OAuth error: ' + String(err));
  }
});

app.get('/api/groups', (_req, res) => {
  const config = loadConfig();
  res.json(config.groups);
});

app.post('/api/groups/:jid/toggle', (req, res) => {
  const jid = decodeURIComponent(req.params.jid);
  const group = toggleGroup(jid);
  if (!group) {
    res.status(404).json({ error: 'Group not found' });
    return;
  }
  res.json(group);
});

app.get('/api/events', (_req, res) => {
  res.json(getEvents());
});

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});

startWhatsApp().catch(console.error);

export { addEventLog };

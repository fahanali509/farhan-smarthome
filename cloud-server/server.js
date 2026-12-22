const express = require('express');
const cors = require('cors');
const path = require('path');

const app = express();
app.use(cors());
app.use(express.json());

// Serve the Farhan Electronics Mobile Web App
app.use(express.static(path.join(__dirname, '../mobile-app')));

const DEVICE_KEY = process.env.DEVICE_KEY || 'farhan1234';
let states = [false, false, false, false, false, false, false, false, false, false, false];
let lastEspSeen = 0;
let liftSafetyTimer = null;

function scheduleLiftSafetyStop() {
  clearTimeout(liftSafetyTimer);
  if (states[9] || states[10]) {
    liftSafetyTimer = setTimeout(() => {
      states[9] = false;
      states[10] = false;
    }, 30000);
  }
}

function authOk(key) {
  return key === DEVICE_KEY;
}

// Keep-awake endpoint for UptimeRobot / cron-job.org
app.get('/ping', (_req, res) => {
  res.json({ ok: true, service: 'farhan-smarthome', uptime: Math.round(process.uptime()) });
});

app.get('/api/state', (req, res) => {
  if (!authOk(req.query.key)) return res.status(401).json({ error: 'Invalid key' });
  const espOnline = (Date.now() - lastEspSeen) < 10000;
  res.json({ states, espOnline });
});

app.post('/api/toggle', (req, res) => {
  const { key, id, state } = req.body || {};
  if (!authOk(key)) return res.status(401).json({ error: 'Invalid key' });
  if (id >= 0 && id < states.length) {
    states[id] = !!state;
    // Safety interlock for Lift UP (9) and Lift DOWN (10)
    if (id === 9 && states[9]) states[10] = false;
    if (id === 10 && states[10]) states[9] = false;
    scheduleLiftSafetyStop();
  }
  res.json({ ok: true, states });
});

app.post('/api/lift-stop', (req, res) => {
  const { key } = req.body || {};
  if (!authOk(key)) return res.status(401).json({ error: 'Invalid key' });
  clearTimeout(liftSafetyTimer);
  states[9] = false;
  states[10] = false;
  res.json({ ok: true, states });
});

app.post('/api/all', (req, res) => {
  const { key, state } = req.body || {};
  if (!authOk(key)) return res.status(401).json({ error: 'Invalid key' });
  states = states.map((_, idx) => (idx >= 9 ? false : !!state));
  res.json({ ok: true, states });
});

// Called by ESP32 every 1.5 seconds to sync physical switches & get app changes
app.post('/api/esp-sync', (req, res) => {
  const { key, changedIdx, changedState } = req.body || {};
  if (!authOk(key)) return res.status(401).json({ error: 'Invalid key' });
  lastEspSeen = Date.now();
  if (typeof changedIdx === 'number' && changedIdx >= 0 && changedIdx < states.length) {
    states[changedIdx] = !!changedState;
  }
  res.json({ states });
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`Farhan Electronics Smart Home running on port ${PORT}`));

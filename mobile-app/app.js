const DEFAULT_CHANNELS = [
  { id: 0, name: 'Room Light 1', icon: '💡', room: 'Bedroom', state: false },
  { id: 1, name: 'Room Light 2', icon: '💡', room: 'Bedroom', state: false },
  { id: 2, name: 'TV Lounge', icon: '📺', room: 'Lounge', state: false },
  { id: 3, name: 'Outdoor Light', icon: '🌙', room: 'Gate', state: false },
  { id: 4, name: 'Fan 1', icon: '🌀', room: 'Bedroom', state: false },
  { id: 5, name: 'Fan 2', icon: '🌀', room: 'Lounge', state: false },
  { id: 6, name: 'Socket 1', icon: '🔌', room: 'Power', state: false },
  { id: 7, name: 'Socket 2', icon: '🔌', room: 'Power', state: false },
  { id: 8, name: 'AC Control', icon: '❄️', room: 'Air Conditioner', state: false },
  { id: 9, name: 'Lift UP', icon: '⬆️', room: 'Lift Control', state: false },
  { id: 10, name: 'Lift DOWN', icon: '⬇️', room: 'Lift Control', state: false }
];

let serverUrl = localStorage.getItem('fe_server_url') || (location.protocol.startsWith('http') ? location.origin : '');
let deviceKey = localStorage.getItem('fe_device_key') || 'farhan1234';
let channels = structuredClone(DEFAULT_CHANNELS);

function renderGrid() {
  const grid = document.getElementById('switchGrid');
  const mainChannels = channels.filter(ch => ch.id <= 8);
  const up = channels[9];
  const down = channels[10];

  grid.innerHTML = `
    <div class="lift-card" style="grid-column:1/-1;">
      <div class="lift-head">
        <span>🛗 <strong>Lift Control</strong></span>
        <span class="sw-pill ${up.state || down.state ? 'on' : ''}">${up.state ? 'GOING UP' : down.state ? 'GOING DOWN' : 'STOPPED'}</span>
      </div>
      <div class="lift-btns">
        <button class="lift-btn up ${up.state ? 'active' : ''}" onpointerdown="startLift(9, event)" onpointerup="stopLift()" onpointerleave="stopLift()" onpointercancel="stopLift()" oncontextmenu="return false;">⬆️<small>Lift UP (Hold)</small></button>
        <button class="lift-btn stop ${(!up.state && !down.state) ? 'active' : ''}" onclick="stopLift(true)">🛑<small>Lift STOP</small></button>
        <button class="lift-btn down ${down.state ? 'active' : ''}" onpointerdown="startLift(10, event)" onpointerup="stopLift()" onpointerleave="stopLift()" onpointercancel="stopLift()" oncontextmenu="return false;">⬇️<small>Lift DOWN (Hold)</small></button>
      </div>
    </div>
  ` + mainChannels.map(ch => `
    <div class="switch-card ${ch.state ? 'active' : ''}" onclick="toggleChannel(${ch.id})">
      <div class="sw-top">
        <div class="sw-icon">${ch.icon}</div>
        <span class="sw-pill">${ch.state ? 'ON' : 'OFF'}</span>
      </div>
      <div>
        <div class="sw-name">${ch.name}</div>
        <div class="sw-sub">${ch.room}</div>
      </div>
    </div>
  `).join('');
}

async function fetchState() {
  if (!serverUrl) return;
  try {
    const res = await fetch(`${serverUrl}/api/state?key=${encodeURIComponent(deviceKey)}`, { cache: 'no-store' });
    if (!res.ok) throw new Error('offline');
    const data = await res.json();
    if (Array.isArray(data.states)) {
      data.states.forEach((st, i) => {
        if ((i === 9 || i === 10) && liftActiveId !== null) return;
        if (channels[i]) channels[i].state = !!st;
      });
    }
    const badge = document.getElementById('connBadge');
    badge.textContent = data.espOnline ? '● ESP32 Online' : '● Cloud Ready';
    badge.className = 'badge online';
    renderGrid();
  } catch {
    const badge = document.getElementById('connBadge');
    badge.textContent = '● Offline';
    badge.className = 'badge offline';
  }
}

async function toggleChannel(id) {
  const nextState = !channels[id].state;
  channels[id].state = nextState;
  // Safety interlock: Lift UP (9) and Lift DOWN (10) cannot be ON at the same time
  if (id === 9 && nextState) channels[10].state = false;
  if (id === 10 && nextState) channels[9].state = false;
  renderGrid();
  if (!serverUrl) return;
  try {
    await fetch(`${serverUrl}/api/toggle`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ key: deviceKey, id, state: nextState })
    });
  } catch {}
}

let liftActiveId = null;
let liftHoldTimer = null;

async function startLift(id, e) {
  if (e && e.preventDefault) e.preventDefault();
  if (liftActiveId === id) return;
  liftActiveId = id;
  clearTimeout(liftHoldTimer);
  liftHoldTimer = setTimeout(() => stopLift(true), 30000);
  channels[9].state = (id === 9);
  channels[10].state = (id === 10);
  renderGrid();
  if (!serverUrl) return;
  try {
    await fetch(`${serverUrl}/api/toggle`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ key: deviceKey, id, state: true })
    });
  } catch {}
}

async function stopLift(force = false) {
  if (!force && liftActiveId === null && !channels[9].state && !channels[10].state) return;
  liftActiveId = null;
  clearTimeout(liftHoldTimer);
  channels[9].state = false;
  channels[10].state = false;
  renderGrid();
  if (!serverUrl) return;
  try {
    await fetch(`${serverUrl}/api/lift-stop`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ key: deviceKey })
    });
  } catch {}
}

async function setAll(on) {
  channels.forEach(c => c.state = on);
  renderGrid();
  if (!serverUrl) return;
  try {
    await fetch(`${serverUrl}/api/all`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ key: deviceKey, state: on })
    });
  } catch {}
}

function openSettings() {
  document.getElementById('serverUrlInput').value = serverUrl;
  document.getElementById('deviceKeyInput').value = deviceKey;
  document.getElementById('settingsModal').classList.remove('hidden');
}

function closeSettings() {
  document.getElementById('settingsModal').classList.add('hidden');
}

function saveSettings() {
  serverUrl = document.getElementById('serverUrlInput').value.trim().replace(/\/$/, '');
  deviceKey = document.getElementById('deviceKeyInput').value.trim() || 'farhan1234';
  localStorage.setItem('fe_server_url', serverUrl);
  localStorage.setItem('fe_device_key', deviceKey);
  closeSettings();
  fetchState();
}

renderGrid();
fetchState();
setInterval(fetchState, 2000);

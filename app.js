const DEFAULT_CHANNELS = [
  { id: 0, name: 'Room Light 1', icon: '💡', room: 'Bedroom', state: false },
  { id: 1, name: 'Room Light 2', icon: '💡', room: 'Bedroom', state: false },
  { id: 2, name: 'TV Lounge', icon: '📺', room: 'Lounge', state: false },
  { id: 3, name: 'Outdoor Light', icon: '🌙', room: 'Gate', state: false },
  { id: 4, name: 'Fan 1', icon: '🌀', room: 'Bedroom', state: false },
  { id: 5, name: 'Fan 2', icon: '🌀', room: 'Lounge', state: false },
  { id: 6, name: 'Socket 1', icon: '🔌', room: 'Power', state: false },
  { id: 7, name: 'Socket 2', icon: '🔌', room: 'Power', state: false }
];

let serverUrl = localStorage.getItem('fe_server_url') || (location.protocol.startsWith('http') ? location.origin : '');
let deviceKey = localStorage.getItem('fe_device_key') || 'farhan1234';
let channels = structuredClone(DEFAULT_CHANNELS);

function renderGrid() {
  const grid = document.getElementById('switchGrid');
  grid.innerHTML = channels.map(ch => `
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
  channels[id].state = !channels[id].state;
  renderGrid();
  if (!serverUrl) return;
  try {
    await fetch(`${serverUrl}/api/toggle`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ key: deviceKey, id, state: channels[id].state })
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

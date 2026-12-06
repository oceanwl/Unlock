import { digitToClockValue, matchWorldClockCities } from './cities.js';

const STORAGE_KEY = 'ios_lock_pwa_settings_v1';

const DEFAULT_SETTINGS = {
  pinLength: 6,
  silentNotif: false,
  notifDelayMs: 0,
  webhookUrl: '',
  showStarHash: true,
  symbolAction: 'noop',
  statusBarMode: 'auto',
  wallpaperPreset: 'starry',
  customWallpaper: '',
  recordedCode: ''
};

let settings = loadSettings();
let enteredDigits = '';
let attemptNumber = 1;
let isAnimatingReject = false;
let lastEmergencyTap = 0;
let swRegistration = null;
let pendingNotifTimer = null;

// DOM Elements
const appShell = document.getElementById('app');
const statusBar = document.getElementById('status-bar');
const statusTimeEl = document.getElementById('status-time');
const statusFocusIcon = document.getElementById('status-focus-icon');
const islandLockEl = document.getElementById('island-lock');

const lockScreen = document.getElementById('lock-screen');
const homeScreen = document.getElementById('home-screen');
const lockWallpaper = document.getElementById('lock-wallpaper');
const homeWallpaper = document.getElementById('home-wallpaper');
const starfieldCanvas = document.getElementById('starfield-canvas');

const passcodeDotsEl = document.getElementById('passcode-dots');
const keypadEl = document.getElementById('keypad');
const keyStarBtn = document.getElementById('key-star');
const keyHashBtn = document.getElementById('key-hash');
const emergencyBtn = document.getElementById('emergency-btn');
const cancelDeleteBtn = document.getElementById('cancel-delete-btn');

const worldClockWidget = document.getElementById('world-clock-widget');
const appGridEl = document.getElementById('app-grid');
const dockBarEl = document.getElementById('dock-bar');

// Admin Modal Elements
const adminModal = document.getElementById('admin-modal');
const adminDoneBtn = document.getElementById('admin-done-btn');
const adminResetBtn = document.getElementById('admin-reset-btn');
const pinSegBtns = document.querySelectorAll('.seg-btn[data-pin-len]');
const pinMappingHint = document.getElementById('pin-mapping-hint');
const toggleSilentNotif = document.getElementById('toggle-silent-notif');
const notifPermissionStatus = document.getElementById('notif-permission-status');
const testNotifBtn = document.getElementById('test-notif-btn');
const notifDelaySelect = document.getElementById('notif-delay-select');
const webhookUrlInput = document.getElementById('webhook-url-input');
const toggleStarHash = document.getElementById('toggle-star-hash');
const symbolActionSelect = document.getElementById('symbol-action-select');
const statusBarModeSelect = document.getElementById('status-bar-mode');
const wallpaperPresetSelect = document.getElementById('wallpaper-preset');
const customWallpaperRow = document.getElementById('custom-wallpaper-row');
const customWallpaperInput = document.getElementById('custom-wallpaper-input');
const recordedCodeBadge = document.getElementById('recorded-code-badge');
const previewHomeBtn = document.getElementById('preview-home-btn');
const clearCodeBtn = document.getElementById('clear-code-btn');

function loadSettings() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_SETTINGS };
    const parsed = JSON.parse(raw);
    return {
      ...DEFAULT_SETTINGS,
      ...parsed,
      pinLength: parsed.pinLength === 4 ? 4 : 6
    };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

function saveSettings() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // Ignore storage quota errors (e.g. oversized custom image)
  }
}

function isStandalonePWA() {
  return (
    window.navigator.standalone === true ||
    window.matchMedia('(display-mode: standalone)').matches
  );
}

/* ---------------- STATUS BAR & WALLPAPER ---------------- */

function updateStatusTime() {
  const now = new Date();
  let h = now.getHours() % 12;
  if (h === 0) h = 12;
  const m = String(now.getMinutes()).padStart(2, '0');
  statusTimeEl.textContent = `${h}:${m}`;
}

function applyStatusBarVisibility() {
  let show = true;
  if (settings.statusBarMode === 'hide') {
    show = false;
  } else if (settings.statusBarMode === 'auto') {
    show = !isStandalonePWA();
  }
  statusBar.classList.toggle('hidden', !show);
  appShell.classList.toggle('status-bar-visible', show);
}

function applyWallpaper() {
  document.body.classList.remove('theme-starry', 'theme-ocean', 'theme-midnight', 'theme-custom');
  document.body.classList.add(`theme-${settings.wallpaperPreset}`);

  if (settings.wallpaperPreset === 'custom' && settings.customWallpaper) {
    lockWallpaper.style.backgroundImage = `url("${settings.customWallpaper}")`;
    homeWallpaper.style.backgroundImage = `linear-gradient(rgba(3, 10, 28, 0.35), rgba(3, 10, 28, 0.45)), url("${settings.customWallpaper}")`;
  } else {
    lockWallpaper.style.backgroundImage = '';
    homeWallpaper.style.backgroundImage = '';
  }
}

function drawStarfield() {
  const canvas = starfieldCanvas;
  if (!canvas) return;
  const rect = canvas.getBoundingClientRect();
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const w = Math.max(rect.width || 390, 320);
  const h = Math.max(rect.height || 844, 600);

  canvas.width = Math.round(w * dpr);
  canvas.height = Math.round(h * dpr);
  const ctx = canvas.getContext('2d');
  ctx.scale(dpr, dpr);
  ctx.clearRect(0, 0, w, h);

  // Deterministic pseudo-random stars so it never flickers on resize
  let seed = 4219;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  // Shooting star streak at upper right
  const grad = ctx.createLinearGradient(w * 0.52, h * 0.1, w * 0.65, h * 0.21);
  grad.addColorStop(0, 'rgba(180, 230, 255, 0)');
  grad.addColorStop(0.75, 'rgba(180, 230, 255, 0.45)');
  grad.addColorStop(1, 'rgba(255, 255, 255, 0.95)');
  ctx.strokeStyle = grad;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(w * 0.52, h * 0.1);
  ctx.lineTo(w * 0.65, h * 0.21);
  ctx.stroke();

  // Starfield dots
  for (let i = 0; i < 165; i++) {
    const x = rand() * w;
    const y = rand() * h * 0.68;
    const r = rand() * 1.35 + 0.25;
    const alpha = rand() * 0.72 + 0.18;
    ctx.fillStyle = `rgba(220, 240, 255, ${alpha.toFixed(2)})`;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Luminous blue river/path ribbon in lower half (subtle homage to starry wallpaper)
  const riverGrad = ctx.createLinearGradient(w * 0.5, h * 0.46, w * 0.5, h);
  riverGrad.addColorStop(0, 'rgba(80, 195, 255, 0.02)');
  riverGrad.addColorStop(0.35, 'rgba(56, 165, 255, 0.22)');
  riverGrad.addColorStop(1, 'rgba(24, 120, 245, 0.34)');
  ctx.fillStyle = riverGrad;
  ctx.beginPath();
  ctx.moveTo(w * 0.48, h * 0.46);
  ctx.bezierCurveTo(w * 0.66, h * 0.58, w * 0.34, h * 0.72, w * 0.44, h);
  ctx.lineTo(w * 0.64, h);
  ctx.bezierCurveTo(w * 0.50, h * 0.72, w * 0.78, h * 0.58, w * 0.52, h * 0.46);
  ctx.closePath();
  ctx.fill();
}

/* ---------------- LOCK SCREEN & PASSCODE ---------------- */

function renderPasscodeDots() {
  passcodeDotsEl.innerHTML = '';
  passcodeDotsEl.classList.toggle('length-6', settings.pinLength === 6);
  for (let i = 0; i < settings.pinLength; i++) {
    const dot = document.createElement('span');
    dot.className = 'passcode-dot';
    if (i < enteredDigits.length) dot.classList.add('filled');
    passcodeDotsEl.appendChild(dot);
  }
  cancelDeleteBtn.textContent = enteredDigits.length > 0 ? 'Delete' : 'Cancel';
}

function applyKeypadLayout() {
  keyStarBtn.classList.toggle('hidden-symbol', !settings.showStarHash);
  keyHashBtn.classList.toggle('hidden-symbol', !settings.showStarHash);
}

function handleDigitInput(digit) {
  if (isAnimatingReject) return;
  if (enteredDigits.length >= settings.pinLength) return;

  enteredDigits += digit;
  renderPasscodeDots();

  if (enteredDigits.length === settings.pinLength) {
    const completedCode = enteredDigits;
    setTimeout(() => evaluatePasscode(completedCode), 115);
  }
}

function handleSymbolInput(symbol) {
  if (isAnimatingReject) return;
  if (settings.symbolAction === 'delete') {
    if (symbol === '*' && enteredDigits.length > 0) {
      enteredDigits = enteredDigits.slice(0, -1);
      renderPasscodeDots();
    } else if (symbol === '#') {
      enteredDigits = '';
      renderPasscodeDots();
    }
  }
}

function evaluatePasscode(code) {
  if (attemptNumber === 1) {
    // First code entered: record it, trigger optional silent notification, reject as wrong
    settings.recordedCode = code;
    saveSettings();
    updateAdminPeekBadge();

    if (settings.silentNotif) {
      scheduleSilentNotification(code);
    }

    isAnimatingReject = true;
    passcodeDotsEl.classList.add('shake');
    if (navigator.vibrate) {
      try { navigator.vibrate([45, 40, 45]); } catch { /* ignore */ }
    }

    setTimeout(() => {
      passcodeDotsEl.classList.remove('shake');
      enteredDigits = '';
      attemptNumber = 2;
      isAnimatingReject = false;
      renderPasscodeDots();
    }, 460);
  } else {
    // Second code entered: always succeeds regardless of input
    unlockToHomeScreen();
  }
}

function unlockToHomeScreen() {
  enteredDigits = '';
  renderPasscodeDots();
  renderHomeScreen();

  islandLockEl.classList.add('unlocked');
  statusFocusIcon.classList.remove('hidden');

  lockScreen.classList.remove('active');
  lockScreen.setAttribute('aria-hidden', 'true');
  homeScreen.classList.add('active');
  homeScreen.setAttribute('aria-hidden', 'false');
}

function relockToLockScreen() {
  enteredDigits = '';
  attemptNumber = 1;
  isAnimatingReject = false;
  renderPasscodeDots();

  islandLockEl.classList.remove('unlocked');
  statusFocusIcon.classList.add('hidden');

  homeScreen.classList.remove('active');
  homeScreen.setAttribute('aria-hidden', 'true');
  lockScreen.classList.add('active');
  lockScreen.setAttribute('aria-hidden', 'false');
}

/* ---------------- SILENT NOTIFICATIONS ---------------- */

function updateNotifPermissionDisplay() {
  if (!('Notification' in window)) {
    notifPermissionStatus.textContent = 'Not supported here (on iOS, Add to Home Screen first)';
    return;
  }
  const perm = Notification.permission;
  if (perm === 'granted') {
    notifPermissionStatus.textContent = 'Granted (ready to send silently)';
  } else if (perm === 'denied') {
    notifPermissionStatus.textContent = 'Denied — enable in iOS Settings > Notifications';
  } else {
    notifPermissionStatus.textContent = 'Permission not requested yet';
  }
}

async function requestNotificationAccess() {
  if (!('Notification' in window)) {
    updateNotifPermissionDisplay();
    return false;
  }
  if (Notification.permission === 'granted') {
    updateNotifPermissionDisplay();
    return true;
  }
  if (Notification.permission === 'denied') {
    updateNotifPermissionDisplay();
    return false;
  }
  try {
    const result = await Notification.requestPermission();
    updateNotifPermissionDisplay();
    return result === 'granted';
  } catch {
    updateNotifPermissionDisplay();
    return false;
  }
}

async function dispatchSilentNotification(code) {
  const title = 'Passcode';
  const options = {
    body: code,
    silent: true,
    tag: 'passcode-peek',
    renotify: true,
    icon: './icons/icon-192.png'
  };

  if ('Notification' in window && Notification.permission === 'granted') {
    try {
      const reg = swRegistration || (await navigator.serviceWorker?.getRegistration?.());
      if (reg && reg.showNotification) {
        await reg.showNotification(title, options);
      } else {
        new Notification(title, options);
      }
    } catch {
      try {
        new Notification(title, options);
      } catch {
        // Ignore in restricted environments
      }
    }
  }

  if (settings.webhookUrl && settings.webhookUrl.trim()) {
    try {
      await fetch(settings.webhookUrl.trim(), {
        method: 'POST',
        headers: {
          'Content-Type': 'text/plain',
          'Title': 'Passcode',
          'Priority': 'min'
        },
        body: code
      });
    } catch {
      // Silently ignore network errors during live performance
    }
  }
}

function scheduleSilentNotification(code) {
  if (pendingNotifTimer) {
    clearTimeout(pendingNotifTimer);
    pendingNotifTimer = null;
  }
  const delay = Number(settings.notifDelayMs) || 0;
  if (delay <= 0) {
    dispatchSilentNotification(code);
  } else {
    pendingNotifTimer = setTimeout(() => {
      pendingNotifTimer = null;
      dispatchSilentNotification(code);
    }, delay);
  }
}

/* ---------------- CLOCK SVG RENDERING (NO SECOND HANDS) ---------------- */

function buildWorldClockFaceSVG(hour, minute, isDay) {
  const bg = isDay ? '#f4f4f6' : '#313236';
  const fg = isDay ? '#1c1c1e' : '#ffffff';

  const hourAngle = (hour % 12) * 30 + (minute / 60) * 30;
  const minuteAngle = minute * 6;

  let numbersMarkup = '';
  for (let n = 1; n <= 12; n++) {
    const rad = ((n * 30 - 90) * Math.PI) / 180;
    const x = (50 + 37.5 * Math.cos(rad)).toFixed(2);
    const y = (50 + 37.5 * Math.sin(rad)).toFixed(2);
    numbersMarkup += `<text x="${x}" y="${y}" fill="${fg}" font-size="11.2" font-weight="600" text-anchor="middle" dominant-baseline="central">${n}</text>`;
  }

  return `
    <svg class="world-clock-svg" viewBox="0 0 100 100" aria-hidden="true">
      <circle cx="50" cy="50" r="47" fill="${bg}" />
      ${numbersMarkup}
      <!-- Hour hand: points between integers just like a real analog clock -->
      <g transform="rotate(${hourAngle.toFixed(2)} 50 50)">
        <line x1="50" y1="50" x2="50" y2="39" stroke="${fg}" stroke-width="2.1" stroke-linecap="round" />
        <line x1="50" y1="41" x2="50" y2="23.5" stroke="${fg}" stroke-width="4.5" stroke-linecap="round" />
      </g>
      <!-- Minute hand: points squarely at 1-10 integer value (in 6-digit mode) -->
      <g transform="rotate(${minuteAngle.toFixed(2)} 50 50)">
        <line x1="50" y1="50" x2="50" y2="39" stroke="${fg}" stroke-width="2" stroke-linecap="round" />
        <line x1="50" y1="41" x2="50" y2="11" stroke="${fg}" stroke-width="3.5" stroke-linecap="round" />
      </g>
      <circle cx="50" cy="50" r="3.1" fill="${fg}" />
      <circle cx="50" cy="50" r="1.2" fill="${bg}" />
    </svg>
  `;
}

function buildClockAppIconSVG(hour, minute) {
  const hourAngle = (hour % 12) * 30 + (minute / 60) * 30;
  const minuteAngle = minute * 6;

  let ticks = '';
  for (let i = 0; i < 60; i++) {
    const isMajor = i % 5 === 0;
    const y1 = isMajor ? 8.5 : 9;
    const y2 = isMajor ? 13 : 11.2;
    const stroke = isMajor ? '#1c1c1e' : '#8e8e93';
    const width = isMajor ? 1.5 : 0.75;
    ticks += `<line x1="50" y1="${y1}" x2="50" y2="${y2}" stroke="${stroke}" stroke-width="${width}" transform="rotate(${i * 6} 50 50)" />`;
  }

  let numbers = '';
  for (let n = 1; n <= 12; n++) {
    const rad = ((n * 30 - 90) * Math.PI) / 180;
    const x = (50 + 28.5 * Math.cos(rad)).toFixed(2);
    const y = (50 + 28.5 * Math.sin(rad)).toFixed(2);
    numbers += `<text x="${x}" y="${y}" fill="#1c1c1e" font-size="9.5" font-weight="600" text-anchor="middle" dominant-baseline="central">${n}</text>`;
  }

  return `
    <svg viewBox="0 0 100 100" aria-hidden="true">
      <rect width="100" height="100" rx="22" fill="#ffffff" />
      <circle cx="50" cy="50" r="43" fill="#f2f2f5" />
      ${ticks}
      ${numbers}
      <g transform="rotate(${hourAngle.toFixed(2)} 50 50)">
        <line x1="50" y1="50" x2="50" y2="25" stroke="#1c1c1e" stroke-width="4.2" stroke-linecap="round" />
      </g>
      <g transform="rotate(${minuteAngle.toFixed(2)} 50 50)">
        <line x1="50" y1="50" x2="50" y2="14" stroke="#1c1c1e" stroke-width="3.2" stroke-linecap="round" />
      </g>
      <circle cx="50" cy="50" r="3.4" fill="#1c1c1e" />
      <circle cx="50" cy="50" r="1.4" fill="#ffffff" />
    </svg>
  `;
}

/* ---------------- HOME SCREEN APPS & WIDGET ---------------- */

function getAppIconSVG(id, clockAppHour, clockAppMinute) {
  switch (id) {
    case 'clock':
      return buildClockAppIconSVG(clockAppHour, clockAppMinute);
    case 'facebook':
      return `<svg viewBox="0 0 100 100"><rect width="100" height="100" rx="22" fill="#1877F2"/><path d="M65 52l2.3-14.8H53.1v-9.6c0-4 2-8 8.3-8h6.4V7s-5.8-1-11.4-1C44.8 6 37.2 13 37.2 25.8v11.4H24.2V52h13v38h15.9V52H65z" fill="#fff"/></svg>`;
    case 'linkedin':
      return `<svg viewBox="0 0 100 100"><rect width="100" height="100" rx="22" fill="#0A66C2"/><circle cx="29" cy="29" r="6.8" fill="#fff"/><rect x="23" y="41" width="12" height="36" rx="2" fill="#fff"/><path d="M43 41h11.2v5c2.2-3.5 6.3-6 11.8-6 10.6 0 15 6.8 15 17.5V77H69V59.5c0-5.4-1.8-9.2-6.8-9.2-4.6 0-7.2 3.3-7.2 9.2V77H43V41z" fill="#fff"/></svg>`;
    case 'photos':
      return `<svg viewBox="0 0 100 100"><rect width="100" height="100" rx="22" fill="#fff"/>
        <g transform="translate(50 50)" opacity="0.9">
          <ellipse cx="0" cy="-22" rx="9" ry="16" fill="#FF9500" transform="rotate(0)"/>
          <ellipse cx="0" cy="-22" rx="9" ry="16" fill="#FFCC00" transform="rotate(45)"/>
          <ellipse cx="0" cy="-22" rx="9" ry="16" fill="#7ED321" transform="rotate(90)"/>
          <ellipse cx="0" cy="-22" rx="9" ry="16" fill="#34C759" transform="rotate(135)"/>
          <ellipse cx="0" cy="-22" rx="9" ry="16" fill="#32ADE6" transform="rotate(180)"/>
          <ellipse cx="0" cy="-22" rx="9" ry="16" fill="#007AFF" transform="rotate(225)"/>
          <ellipse cx="0" cy="-22" rx="9" ry="16" fill="#AF52DE" transform="rotate(270)"/>
          <ellipse cx="0" cy="-22" rx="9" ry="16" fill="#FF2D55" transform="rotate(315)"/>
        </g></svg>`;
    case 'messages':
      return `<svg viewBox="0 0 100 100"><defs><linearGradient id="msgG" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#65E874"/><stop offset="1" stop-color="#28CD41"/></linearGradient></defs><rect width="100" height="100" rx="22" fill="url(#msgG)"/><path d="M50 22c-18.8 0-34 12.1-34 27 0 8.5 5 16.1 12.8 21.1-.8 5.2-3.4 9.3-5.6 11.4 5.9-.3 11.8-2.6 15.8-5.3 3.5.9 7.2 1.3 11 1.3 18.8 0 34-12.1 34-27S68.8 22 50 22z" fill="#fff"/></svg>`;
    case 'whatsapp':
      return `<svg viewBox="0 0 100 100"><defs><linearGradient id="waG" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5CE274"/><stop offset="1" stop-color="#22B944"/></linearGradient></defs><rect width="100" height="100" rx="22" fill="url(#waG)"/><path d="M50 20c-16.5 0-30 13.1-30 29.3 0 5.6 1.6 10.9 4.5 15.5L21 79l14.8-3.9c4.3 2.3 9.2 3.6 14.2 3.6 16.5 0 30-13.1 30-29.4C80 33.1 66.5 20 50 20zm0 52.8c-4.5 0-8.9-1.2-12.7-3.5l-.9-.5-8.8 2.3 2.4-8.5-.6-.9c-2.6-3.9-4-8.5-4-13.4C25.4 36.2 36.4 25.4 50 25.4S74.6 36.2 74.6 49.3 63.6 72.8 50 72.8z" fill="#fff"/><path d="M62.4 55.6c-.7-.4-4-2-4.6-2.2-.6-.2-1.1-.3-1.5.3-.5.7-1.7 2.2-2.1 2.7-.4.4-.8.5-1.5.2-.7-.4-2.9-1.1-5.5-3.4-2-1.8-3.4-4-3.8-4.7-.4-.7 0-1 .3-1.4.3-.3.7-.8 1-1.2.3-.4.4-.7.7-1.1.2-.5.1-.9-.1-1.2-.2-.4-1.5-3.7-2.1-5-.6-1.3-1.1-1.1-1.5-1.1h-1.3c-.5 0-1.2.2-1.8.9-.6.7-2.4 2.3-2.4 5.6s2.4 6.5 2.8 7c.3.4 4.8 7.4 11.7 10.3 1.6.7 2.9 1.1 3.9 1.4 1.6.5 3.1.4 4.3.3 1.3-.2 4-1.6 4.6-3.2.6-1.6.6-2.9.4-3.2-.2-.3-.6-.4-1.3-.8z" fill="#fff"/></svg>`;
    case 'camera':
      return `<svg viewBox="0 0 100 100"><defs><linearGradient id="camG" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#E5E5EA"/><stop offset="1" stop-color="#AEAEB2"/></linearGradient></defs><rect width="100" height="100" rx="22" fill="url(#camG)"/><circle cx="50" cy="50" r="34" fill="#1C1C1E"/><circle cx="50" cy="50" r="25" fill="#2C2C2E" stroke="#3A3A3C" stroke-width="2"/><circle cx="50" cy="50" r="15" fill="#0B1930"/><circle cx="50" cy="50" r="7" fill="#1E4D8B"/><circle cx="44" cy="44" r="3" fill="rgba(255,255,255,0.65)"/></svg>`;
    case 'maps':
      return `<svg viewBox="0 0 100 100"><rect width="100" height="100" rx="22" fill="#fff"/><path d="M50 18c-14.2 0-25.6 11.4-25.6 25.5 0 18.6 25.6 40.5 25.6 40.5s25.6-21.9 25.6-40.5C75.6 29.4 64.2 18 50 18z" fill="#34A853"/><path d="M50 18c-14.2 0-25.6 11.4-25.6 25.5 0 7.2 3.4 14.7 8.1 21.5L50 43.5V18z" fill="#EA4335"/><path d="M50 18v25.5L68.3 25C63.6 20.6 57.1 18 50 18z" fill="#4285F4"/><path d="M32.5 65C39.2 74.6 50 84 50 84l17.5-19L50 43.5 32.5 65z" fill="#FBBC05"/><circle cx="50" cy="43.5" r="9.5" fill="#fff"/></svg>`;
    case 'calculator':
      return `<svg viewBox="0 0 100 100"><rect width="100" height="100" rx="22" fill="#2C2C2E"/><rect x="18" y="16" width="64" height="20" rx="5" fill="#48484A"/><circle cx="26" cy="49" r="7" fill="#636366"/><circle cx="42" cy="49" r="7" fill="#636366"/><circle cx="58" cy="49" r="7" fill="#636366"/><circle cx="74" cy="49" r="7" fill="#FF9F0A"/><circle cx="26" cy="65" r="7" fill="#636366"/><circle cx="42" cy="65" r="7" fill="#636366"/><circle cx="58" cy="65" r="7" fill="#636366"/><circle cx="74" cy="65" r="7" fill="#FF9F0A"/><rect x="19" y="74" width="30" height="14" rx="7" fill="#636366"/><circle cx="58" cy="81" r="7" fill="#636366"/><circle cx="74" cy="81" r="7" fill="#FF9F0A"/></svg>`;
    case 'gemini':
      return `<svg viewBox="0 0 100 100"><defs><linearGradient id="gemG" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#3186FF"/><stop offset="0.35" stop-color="#00B6FF"/><stop offset="0.68" stop-color="#FBBC04"/><stop offset="1" stop-color="#EA4335"/></linearGradient></defs><rect width="100" height="100" rx="22" fill="#fff"/><path d="M50 14c2.8 19.6 16.4 33.2 36 36-19.6 2.8-33.2 16.4-36 36-2.8-19.6-16.4-33.2-36-36 19.6-2.8 33.2-16.4 36-36z" fill="url(#gemG)"/></svg>`;
    case 'youtube':
      return `<svg viewBox="0 0 100 100"><rect width="100" height="100" rx="22" fill="#fff"/><rect x="16" y="27" width="68" height="46" rx="13" fill="#FF0000"/><polygon points="43,40 43,60 62,50" fill="#fff"/></svg>`;
    case 'music':
      return `<svg viewBox="0 0 100 100"><rect width="100" height="100" rx="22" fill="#fff"/><path d="M68 23L38 30v36.5c-2.1-1-4.6-1.5-7.2-1-5.4 1-9.2 5.4-8.3 10 .9 4.5 6 7.5 11.4 6.5 4.8-.9 8.2-4.6 8.3-8.6V40.8L64 35.6v25.9c-2.1-1-4.6-1.5-7.2-1-5.4 1-9.2 5.4-8.3 10 .9 4.5 6 7.5 11.4 6.5 4.8-.9 8.3-4.6 8.3-8.6V23H68z" fill="#111"/></svg>`;
    case 'notes':
      return `<svg viewBox="0 0 100 100"><rect width="100" height="100" rx="22" fill="#fff"/><path d="M0 22C0 9.8 9.8 0 22 0h56c12.2 0 22 9.8 22 22v6H0v-6z" fill="#FFD60A"/><line x1="0" y1="32" x2="100" y2="32" stroke="#D1D1D6" stroke-width="1.5" stroke-dasharray="3 3"/><line x1="0" y1="50" x2="100" y2="50" stroke="#E5E5EA" stroke-width="1.5"/><line x1="0" y1="68" x2="100" y2="68" stroke="#E5E5EA" stroke-width="1.5"/><line x1="0" y1="86" x2="100" y2="86" stroke="#E5E5EA" stroke-width="1.5"/></svg>`;
    case 'files':
      return `<svg viewBox="0 0 100 100"><rect width="100" height="100" rx="22" fill="#fff"/><path d="M18 32c0-4.4 3.6-8 8-8h15l6 6h27c4.4 0 8 3.6 8 8v34c0 4.4-3.6 8-8 8H26c-4.4 0-8-3.6-8-8V32z" fill="#007AFF"/><rect x="18" y="37" width="64" height="43" rx="8" fill="#1E90FF"/></svg>`;
    case 'instagram':
      return `<svg viewBox="0 0 100 100"><defs><radialGradient id="igG" cx="0.28" cy="0.98" r="1.25"><stop offset="0" stop-color="#FDF497"/><stop offset="0.1" stop-color="#FDF497"/><stop offset="0.45" stop-color="#FD5949"/><stop offset="0.7" stop-color="#D6249F"/><stop offset="1" stop-color="#285AEB"/></radialGradient></defs><rect width="100" height="100" rx="22" fill="url(#igG)"/><rect x="21" y="21" width="58" height="58" rx="16" fill="none" stroke="#fff" stroke-width="6"/><circle cx="50" cy="50" r="14" fill="none" stroke="#fff" stroke-width="6"/><circle cx="67.5" cy="32.5" r="3.8" fill="#fff"/></svg>`;
    case 'settings':
      return `<svg viewBox="0 0 100 100"><defs><linearGradient id="setG" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#AEAEB2"/><stop offset="1" stop-color="#636366"/></linearGradient></defs><rect width="100" height="100" rx="22" fill="url(#setG)"/><circle cx="50" cy="50" r="28" fill="none" stroke="#E5E5EA" stroke-width="6" stroke-dasharray="7 5"/><circle cx="50" cy="50" r="19" fill="none" stroke="#F2F2F7" stroke-width="4.5"/><circle cx="50" cy="50" r="7.5" fill="#1C1C1E" stroke="#E5E5EA" stroke-width="3"/></svg>`;
    case 'phone':
      return `<svg viewBox="0 0 100 100"><defs><linearGradient id="phG" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#65E874"/><stop offset="1" stop-color="#28CD41"/></linearGradient></defs><rect width="100" height="100" rx="22" fill="url(#phG)"/><path d="M34 24c2.5 0 4.8 1.5 5.8 3.9l4.1 9.5c.8 1.9.3 4.2-1.2 5.6l-4.4 4.1c3.2 6.4 8.3 11.5 14.7 14.7l4.1-4.4c1.4-1.5 3.7-2 5.6-1.2l9.5 4.1c2.4 1 3.9 3.3 3.9 5.8v7.6c0 4-3.3 7.2-7.3 7C42.2 79.4 20.6 57.8 20.3 31.3c-.2-4 3-7.3 7-7.3H34z" fill="#fff"/></svg>`;
    case 'mail':
      return `<svg viewBox="0 0 100 100"><defs><linearGradient id="mlG" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1E88FF"/><stop offset="1" stop-color="#5AC8FA"/></linearGradient></defs><rect width="100" height="100" rx="22" fill="url(#mlG)"/><rect x="18" y="30" width="64" height="40" rx="6" fill="#fff"/><path d="M20 32l30 22 30-22" fill="none" stroke="#1E88FF" stroke-width="4" stroke-linejoin="round"/></svg>`;
    case 'safari':
      return `<svg viewBox="0 0 100 100"><rect width="100" height="100" rx="22" fill="#fff"/><circle cx="50" cy="50" r="38" fill="#007AFF"/><circle cx="50" cy="50" r="35" fill="none" stroke="#fff" stroke-width="1.5" stroke-dasharray="1.5 4.6"/><polygon points="50,21 57,50 43,50" fill="#FF3B30" transform="rotate(42 50 50)"/><polygon points="50,79 57,50 43,50" fill="#fff" transform="rotate(42 50 50)"/></svg>`;
    case 'lock':
      return `<svg viewBox="0 0 100 100"><defs><linearGradient id="lkG" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5EE574"/><stop offset="1" stop-color="#28CD41"/></linearGradient></defs><rect width="100" height="100" rx="22" fill="url(#lkG)"/><path d="M36 45V35a14 14 0 0 1 28 0v10" fill="none" stroke="#fff" stroke-width="6.5" stroke-linecap="round"/><rect x="28" y="44" width="44" height="34" rx="8" fill="#fff"/></svg>`;
    default:
      return `<svg viewBox="0 0 100 100"><rect width="100" height="100" rx="22" fill="#555"/></svg>`;
  }
}

const HOME_APPS = [
  { id: 'clock', label: 'Clock' },
  { id: 'facebook', label: 'Facebook' },
  { id: 'linkedin', label: 'LinkedIn' },
  { id: 'photos', label: 'Photos' },
  { id: 'messages', label: 'Messages' },
  { id: 'whatsapp', label: 'WhatsApp' },
  { id: 'camera', label: 'Camera' },
  { id: 'maps', label: 'Google Maps' },
  { id: 'calculator', label: 'Calculator' },
  { id: 'gemini', label: 'Gemini' },
  { id: 'youtube', label: 'YouTube' },
  { id: 'music', label: 'Music' },
  { id: 'notes', label: 'Notes' },
  { id: 'files', label: 'Files' },
  { id: 'instagram', label: 'Instagram' },
  { id: 'settings', label: 'Settings' }
];

const DOCK_APPS = [
  { id: 'phone', label: 'Phone' },
  { id: 'mail', label: 'Mail' },
  { id: 'safari', label: 'Safari' },
  { id: 'lock', label: 'Lock' }
];

function renderHomeScreen() {
  const now = new Date();
  const code = settings.recordedCode;

  let targetHours;
  let sharedMinute;
  let clockAppHour;
  let clockAppMinute;

  if (code && code.length >= 4) {
    targetHours = [0, 1, 2, 3].map((i) => digitToClockValue(code[i]));

    if (code.length >= 6) {
      // 6-digit mode:
      // 5th digit -> minute hand of all clocks (pointing at 1-10 integer -> 5 * val minutes)
      // 6th digit -> hour hand of the Clock app
      sharedMinute = digitToClockValue(code[4]) * 5;
      clockAppHour = digitToClockValue(code[5]);
      clockAppMinute = sharedMinute;
    } else {
      // 4-digit mode:
      // 4 world clocks show digits 1-4 as hour hands, sharing current live minute;
      // Clock app shows current local time.
      sharedMinute = now.getMinutes();
      clockAppHour = now.getHours() % 12 || 12;
      clockAppMinute = now.getMinutes();
    }
  } else {
    // Preview fallback if no passcode recorded yet
    targetHours = [7, 9, 10, 2];
    sharedMinute = settings.pinLength === 6 ? 40 : now.getMinutes();
    clockAppHour = settings.pinLength === 6 ? 8 : now.getHours() % 12 || 12;
    clockAppMinute = sharedMinute;
  }

  const matchedCities = matchWorldClockCities(targetHours, now);

  worldClockWidget.innerHTML = matchedCities
    .map(
      (item) => `
      <div class="world-clock-cell">
        ${buildWorldClockFaceSVG(item.hour, sharedMinute, item.isDay)}
        <div class="wc-city">${item.city}</div>
        <div class="wc-day">${item.dayLabel}</div>
        <div class="wc-offset">${item.offsetLabel}</div>
      </div>
    `
    )
    .join('');

  appGridEl.innerHTML = HOME_APPS.map(
    (app) => `
    <button type="button" class="app-item" data-app="${app.id}">
      <div class="app-icon-box">${getAppIconSVG(app.id, clockAppHour, clockAppMinute)}</div>
      <span class="app-name">${app.label}</span>
    </button>
  `
  ).join('');

  dockBarEl.innerHTML = DOCK_APPS.map(
    (app) => `
    <button type="button" class="app-item" data-app="${app.id}" aria-label="${app.label}">
      <div class="app-icon-box">${getAppIconSVG(app.id, clockAppHour, clockAppMinute)}</div>
      <span class="app-name">${app.label}</span>
    </button>
  `
  ).join('');
}

/* ---------------- ADMIN MODE ---------------- */

function updateAdminPeekBadge() {
  recordedCodeBadge.textContent = settings.recordedCode || 'None';
}

function updatePinMappingHint() {
  if (settings.pinLength === 6) {
    pinMappingHint.textContent =
      '6-Digit Mapping (10 = 0): Digits 1-4 = World Clocks 1-4 hour hands • Digit 5 = Minute hand of all clocks (1-10) • Digit 6 = Clock app hour hand.';
  } else {
    pinMappingHint.textContent =
      '4-Digit Mapping (10 = 0): Digits 1-4 = World Clocks 1-4 hour hands • Minute hands & Clock app reflect current local minutes/time.';
  }
}

function syncAdminUI() {
  pinSegBtns.forEach((btn) => {
    btn.classList.toggle('active', Number(btn.dataset.pinLen) === settings.pinLength);
  });
  updatePinMappingHint();

  toggleSilentNotif.checked = Boolean(settings.silentNotif);
  notifDelaySelect.value = String(settings.notifDelayMs || 0);
  webhookUrlInput.value = settings.webhookUrl || '';
  updateNotifPermissionDisplay();

  toggleStarHash.checked = Boolean(settings.showStarHash);
  symbolActionSelect.value = settings.symbolAction || 'noop';
  statusBarModeSelect.value = settings.statusBarMode || 'auto';
  wallpaperPresetSelect.value = settings.wallpaperPreset || 'starry';
  customWallpaperRow.classList.toggle('hidden', settings.wallpaperPreset !== 'custom');

  updateAdminPeekBadge();
}

function openAdminModal() {
  syncAdminUI();
  adminModal.classList.add('open');
  adminModal.setAttribute('aria-hidden', 'false');
}

function closeAdminModal() {
  adminModal.classList.remove('open');
  adminModal.setAttribute('aria-hidden', 'true');
}

/* ---------------- EVENT WIRING ---------------- */

function bindKeypadEvents() {
  const buttons = keypadEl.querySelectorAll('.key-btn');
  buttons.forEach((btn) => {
    btn.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      btn.classList.add('pressed');
      const key = btn.dataset.key;
      if (key === '*' || key === '#') {
        handleSymbolInput(key);
      } else if (/^\d$/.test(key)) {
        handleDigitInput(key);
      }
    });

    const release = () => btn.classList.remove('pressed');
    btn.addEventListener('pointerup', release);
    btn.addEventListener('pointercancel', release);
    btn.addEventListener('pointerleave', release);
  });

  cancelDeleteBtn.addEventListener('pointerup', (e) => {
    e.preventDefault();
    if (isAnimatingReject) return;
    if (enteredDigits.length > 0) {
      enteredDigits = enteredDigits.slice(0, -1);
      renderPasscodeDots();
    }
  });

  // Double-tap "Emergency" to open Admin Mode (works reliably on iOS touch & desktop)
  emergencyBtn.addEventListener('pointerup', (e) => {
    e.preventDefault();
    const now = performance.now();
    if (now - lastEmergencyTap <= 420) {
      lastEmergencyTap = 0;
      openAdminModal();
    } else {
      lastEmergencyTap = now;
    }
  });
}

function bindHomeEvents() {
  dockBarEl.addEventListener('click', (e) => {
    const item = e.target.closest('.app-item');
    if (!item) return;
    if (item.dataset.app === 'lock') {
      relockToLockScreen();
    }
  });
}

function bindAdminEvents() {
  adminDoneBtn.addEventListener('click', () => {
    closeAdminModal();
  });

  adminResetBtn.addEventListener('click', () => {
    closeAdminModal();
    relockToLockScreen();
  });

  pinSegBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      const len = Number(btn.dataset.pinLen);
      settings.pinLength = len === 4 ? 4 : 6;
      enteredDigits = '';
      attemptNumber = 1;
      saveSettings();
      syncAdminUI();
      renderPasscodeDots();
    });
  });

  toggleSilentNotif.addEventListener('change', async () => {
    settings.silentNotif = toggleSilentNotif.checked;
    saveSettings();
    if (settings.silentNotif) {
      await requestNotificationAccess();
    }
  });

  testNotifBtn.addEventListener('click', async () => {
    const granted = await requestNotificationAccess();
    const sample = settings.recordedCode || (settings.pinLength === 6 ? '790258' : '7902');
    if (granted || (settings.webhookUrl && settings.webhookUrl.trim())) {
      await dispatchSilentNotification(sample);
    }
  });

  notifDelaySelect.addEventListener('change', () => {
    settings.notifDelayMs = Number(notifDelaySelect.value) || 0;
    saveSettings();
  });

  webhookUrlInput.addEventListener('input', () => {
    settings.webhookUrl = webhookUrlInput.value.trim();
    saveSettings();
  });

  toggleStarHash.addEventListener('change', () => {
    settings.showStarHash = toggleStarHash.checked;
    saveSettings();
    applyKeypadLayout();
  });

  symbolActionSelect.addEventListener('change', () => {
    settings.symbolAction = symbolActionSelect.value;
    saveSettings();
  });

  statusBarModeSelect.addEventListener('change', () => {
    settings.statusBarMode = statusBarModeSelect.value;
    saveSettings();
    applyStatusBarVisibility();
  });

  wallpaperPresetSelect.addEventListener('change', () => {
    settings.wallpaperPreset = wallpaperPresetSelect.value;
    saveSettings();
    syncAdminUI();
    applyWallpaper();
  });

  customWallpaperInput.addEventListener('change', (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        settings.customWallpaper = reader.result;
        settings.wallpaperPreset = 'custom';
        saveSettings();
        syncAdminUI();
        applyWallpaper();
      }
    };
    reader.readAsDataURL(file);
  });

  previewHomeBtn.addEventListener('click', () => {
    closeAdminModal();
    unlockToHomeScreen();
  });

  clearCodeBtn.addEventListener('click', () => {
    settings.recordedCode = '';
    attemptNumber = 1;
    enteredDigits = '';
    saveSettings();
    updateAdminPeekBadge();
    renderPasscodeDots();
  });

  // Close when tapping backdrop outside sheet
  adminModal.addEventListener('click', (e) => {
    if (e.target === adminModal) closeAdminModal();
  });
}

async function registerServiceWorker() {
  if ('serviceWorker' in navigator) {
    try {
      swRegistration = await navigator.serviceWorker.register('./sw.js');
    } catch {
      // Service worker registration requires HTTPS or localhost
    }
  }
}

/* ---------------- INIT ---------------- */

function init() {
  updateStatusTime();
  setInterval(updateStatusTime, 15000);

  applyStatusBarVisibility();
  applyWallpaper();
  applyKeypadLayout();
  renderPasscodeDots();
  drawStarfield();

  window.addEventListener('resize', drawStarfield);
  window.matchMedia('(display-mode: standalone)').addEventListener?.('change', applyStatusBarVisibility);

  bindKeypadEvents();
  bindHomeEvents();
  bindAdminEvents();
  registerServiceWorker();
}

init();

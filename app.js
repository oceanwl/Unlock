const STORAGE_KEY = 'ios_lock_pwa_settings_v3';
const PIN_LENGTH = 4;
const TRIPLE_TAP_INTERVAL_MS = 450;

const DEFAULT_SETTINGS = {
  silentNotif: false,
  notifDelayMs: 0,
  webhookUrl: '',
  statusBarMode: 'auto',
  islandMode: 'auto',
  wallpaperPreset: 'starry',
  customWallpaper: '',
  customWallpaperTopColor: '',
  homeScreenshot: '',
  homeScreenshotTopColor: '',
  recordedCode: ''
};

let settings = loadSettings();
let enteredDigits = '';
let attemptNumber = 1;
let isAnimatingReject = false;
let isSecondScreenActive = false;
let swRegistration = null;
let pendingNotifTimer = null;

// DOM Elements
const appShell = document.getElementById('app');
const statusBar = document.getElementById('status-bar');
const statusTimeEl = document.getElementById('status-time');
const dynamicIslandEl = document.getElementById('dynamic-island');
const batteryLevelEl = document.getElementById('battery-level');

const lockScreen = document.getElementById('lock-screen');
const secondScreen = document.getElementById('second-screen');
const secondScreenImg = document.getElementById('second-screen-img');
const lockWallpaper = document.getElementById('lock-wallpaper');
const starfieldCanvas = document.getElementById('starfield-canvas');

const passcodeDotsEl = document.getElementById('passcode-dots');
const keypadEl = document.getElementById('keypad');
const emergencyBtn = document.getElementById('emergency-btn');
const cancelDeleteBtn = document.getElementById('cancel-delete-btn');

// Admin Modal Elements
const adminModal = document.getElementById('admin-modal');
const adminDoneBtn = document.getElementById('admin-done-btn');
const adminResetBtn = document.getElementById('admin-reset-btn');
const homeScreenshotInput = document.getElementById('home-screenshot-input');
const screenshotUploadLabel = document.getElementById('screenshot-upload-label');
const screenshotStatusText = document.getElementById('screenshot-status-text');
const screenshotPreviewRow = document.getElementById('screenshot-preview-row');
const screenshotThumb = document.getElementById('screenshot-thumb');
const removeScreenshotBtn = document.getElementById('remove-screenshot-btn');
const toggleSilentNotif = document.getElementById('toggle-silent-notif');
const notifPermissionStatus = document.getElementById('notif-permission-status');
const testNotifBtn = document.getElementById('test-notif-btn');
const notifDelaySelect = document.getElementById('notif-delay-select');
const webhookUrlInput = document.getElementById('webhook-url-input');
const statusBarModeSelect = document.getElementById('status-bar-mode');
const islandModeSelect = document.getElementById('island-mode');
const wallpaperPresetSelect = document.getElementById('wallpaper-preset');
const customWallpaperRow = document.getElementById('custom-wallpaper-row');
const customWallpaperInput = document.getElementById('custom-wallpaper-input');
const recordedCodeBadge = document.getElementById('recorded-code-badge');
const previewHomeBtn = document.getElementById('preview-home-btn');
const clearCodeBtn = document.getElementById('clear-code-btn');

function loadSettings() {
  try {
    const raw =
      localStorage.getItem(STORAGE_KEY) ||
      localStorage.getItem('ios_lock_pwa_settings_v2') ||
      localStorage.getItem('ios_lock_pwa_settings_v1');
    if (!raw) return { ...DEFAULT_SETTINGS };
    const parsed = JSON.parse(raw);
    const merged = { ...DEFAULT_SETTINGS };
    for (const key of Object.keys(DEFAULT_SETTINGS)) {
      if (parsed[key] !== undefined) {
        merged[key] = parsed[key];
      }
    }
    if (merged.recordedCode && merged.recordedCode.length > PIN_LENGTH) {
      merged.recordedCode = merged.recordedCode.slice(0, PIN_LENGTH);
    }
    return merged;
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

function saveSettings() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
    return true;
  } catch {
    return false;
  }
}

function isStandalonePWA() {
  return (
    window.navigator.standalone === true ||
    window.matchMedia('(display-mode: standalone)').matches ||
    window.matchMedia('(display-mode: fullscreen)').matches
  );
}

function syncStandaloneHeight() {
  const standalone = isStandalonePWA() && window.innerWidth < 520;
  document.documentElement.classList.toggle('is-standalone', standalone);

  if (standalone && window.screen && window.screen.height > 0) {
    const fullH = Math.max(window.screen.height, window.innerHeight);
    document.documentElement.style.setProperty('--standalone-h', `${fullH}px`);
  } else {
    document.documentElement.style.removeProperty('--standalone-h');
  }
}

/* ---------------- LOCK SCREEN STATUS BAR ---------------- */

function updateStatusBar() {
  const now = new Date();
  let h = now.getHours() % 12;
  if (h === 0) h = 12;
  const m = String(now.getMinutes()).padStart(2, '0');
  statusTimeEl.textContent = `${h}:${m}`;
  batteryLevelEl.textContent = '84';

  applyStatusBarVisibility();
}

function applyStatusBarVisibility() {
  // Never show status bar on the 2nd screen — only display the raw attached screenshot
  let showBar = false;
  if (!isSecondScreenActive) {
    if (settings.statusBarMode === 'show') {
      showBar = true;
    } else if (settings.statusBarMode === 'auto') {
      showBar = !isStandalonePWA();
    }
  }

  statusBar.classList.toggle('hidden', !showBar);
  appShell.classList.toggle('status-bar-visible', showBar);

  let showIsland = true;
  if (settings.islandMode === 'hide') {
    showIsland = false;
  } else if (settings.islandMode === 'auto') {
    showIsland = !isStandalonePWA();
  }
  dynamicIslandEl.classList.toggle('hidden-island', !showIsland);
}

/* ---------------- WALLPAPER, TOP-EDGE COLOR & STARFIELD ---------------- */

function getActiveTopEdgeColor() {
  if (isSecondScreenActive) {
    return settings.homeScreenshotTopColor || '#000000';
  }
  if (settings.wallpaperPreset === 'custom' && settings.customWallpaper) {
    return settings.customWallpaperTopColor || '#020818';
  }
  if (settings.wallpaperPreset === 'ocean') return '#0a2a5e';
  if (settings.wallpaperPreset === 'midnight') return '#090b10';
  return '#020818';
}

function syncTopEdgeBackground() {
  const color = getActiveTopEdgeColor();
  document.documentElement.style.setProperty('--active-top-bg', color);
}

function applyWallpaper() {
  document.body.classList.remove('theme-starry', 'theme-ocean', 'theme-midnight', 'theme-custom');
  document.body.classList.add(`theme-${settings.wallpaperPreset}`);

  if (settings.wallpaperPreset === 'custom' && settings.customWallpaper) {
    lockWallpaper.style.backgroundImage = `url("${settings.customWallpaper}")`;
  } else {
    lockWallpaper.style.backgroundImage = '';
  }
  syncTopEdgeBackground();
}

function drawStarfield() {
  const canvas = starfieldCanvas;
  if (!canvas) return;
  const rect = canvas.getBoundingClientRect();
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const w = Math.max(rect.width || 402, 320);
  const h = Math.max(rect.height || 874, 600);

  canvas.width = Math.round(w * dpr);
  canvas.height = Math.round(h * dpr);
  const ctx = canvas.getContext('2d');
  ctx.scale(dpr, dpr);
  ctx.clearRect(0, 0, w, h);

  let seed = 4219;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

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

/* ---------------- LOCK SCREEN & 4-DIGIT PASSCODE ---------------- */

function renderPasscodeDots() {
  passcodeDotsEl.innerHTML = '';
  for (let i = 0; i < PIN_LENGTH; i++) {
    const dot = document.createElement('span');
    dot.className = 'passcode-dot';
    if (i < enteredDigits.length) dot.classList.add('filled');
    passcodeDotsEl.appendChild(dot);
  }
  cancelDeleteBtn.textContent = enteredDigits.length > 0 ? 'Delete' : 'Cancel';
}

function handleDigitInput(digit) {
  if (isAnimatingReject) return;
  if (enteredDigits.length >= PIN_LENGTH) return;

  enteredDigits += digit;
  renderPasscodeDots();

  if (enteredDigits.length === PIN_LENGTH) {
    const completedCode = enteredDigits;
    setTimeout(() => evaluatePasscode(completedCode), 115);
  }
}

function evaluatePasscode(code) {
  if (attemptNumber === 1) {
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
    unlockToSecondScreen();
  }
}

function renderSecondScreen() {
  if (settings.homeScreenshot) {
    secondScreenImg.src = settings.homeScreenshot;
    secondScreenImg.classList.remove('hidden');
  } else {
    secondScreenImg.removeAttribute('src');
    secondScreenImg.classList.add('hidden');
  }
}

function unlockToSecondScreen() {
  isSecondScreenActive = true;
  enteredDigits = '';
  renderPasscodeDots();
  renderSecondScreen();
  updateStatusBar();
  syncTopEdgeBackground();

  lockScreen.classList.remove('active');
  lockScreen.setAttribute('aria-hidden', 'true');
  secondScreen.classList.add('active');
  secondScreen.setAttribute('aria-hidden', 'false');
}

function relockToLockScreen() {
  isSecondScreenActive = false;
  enteredDigits = '';
  attemptNumber = 1;
  isAnimatingReject = false;
  renderPasscodeDots();
  updateStatusBar();
  syncTopEdgeBackground();

  secondScreen.classList.remove('active');
  secondScreen.setAttribute('aria-hidden', 'true');
  lockScreen.classList.add('active');
  lockScreen.setAttribute('aria-hidden', 'false');
}

function exitSecondScreen() {
  relockToLockScreen();
  try {
    window.close();
  } catch {
    // When window.close() is blocked (iOS PWA / standard browser tab),
    // the app remains cleanly reset on its initial Lock Screen.
  }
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
  const title = 'App Store';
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
          'Title': 'App Store',
          'Priority': 'min'
        },
        body: code
      });
    } catch {
      // Silently ignore network errors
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

/* ---------------- IMAGE PROCESSING (SCREENSHOT & WALLPAPER) ---------------- */

function sampleTopEdgeColor(ctx, w, h) {
  try {
    const y = Math.min(h - 1, 2);
    const xs = [Math.round(w * 0.15), Math.round(w * 0.5), Math.round(w * 0.85)];
    let rSum = 0;
    let gSum = 0;
    let bSum = 0;
    for (const x of xs) {
      const px = ctx.getImageData(Math.max(0, Math.min(w - 1, x)), y, 1, 1).data;
      rSum += px[0];
      gSum += px[1];
      bSum += px[2];
    }
    const r = Math.round(rSum / xs.length);
    const g = Math.round(gSum / xs.length);
    const b = Math.round(bSum / xs.length);
    return `rgb(${r}, ${g}, ${b})`;
  } catch {
    return '';
  }
}

function sampleTopEdgeFromDataUrl(dataUrl) {
  return new Promise((resolve) => {
    if (!dataUrl) {
      resolve('');
      return;
    }
    const img = new Image();
    img.onerror = () => resolve('');
    img.onload = () => {
      const w = Math.min(img.naturalWidth || 100, 300);
      const h = Math.max(4, Math.min(img.naturalHeight || 20, 20));
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d');
      ctx.drawImage(img, 0, 0, img.naturalWidth, h, 0, 0, w, h);
      resolve(sampleTopEdgeColor(ctx, w, h));
    };
    img.src = dataUrl;
  });
}

function processUploadedImage(file, { maxWidth = 1290, quality = 0.9 } = {}) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Failed to read file'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Invalid image'));
      img.onload = () => {
        const scale = img.naturalWidth > maxWidth ? maxWidth / img.naturalWidth : 1;
        const w = Math.max(1, Math.round(img.naturalWidth * scale));
        const h = Math.max(1, Math.round(img.naturalHeight * scale));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, w, h);

        const topColor = sampleTopEdgeColor(ctx, w, h);
        const dataUrl = canvas.toDataURL('image/jpeg', quality);
        resolve({ dataUrl, topColor });
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}

/* ---------------- ADMIN MODE ---------------- */

function updateAdminPeekBadge() {
  if (settings.recordedCode && settings.recordedCode.length === PIN_LENGTH) {
    recordedCodeBadge.textContent = settings.recordedCode;
  } else {
    recordedCodeBadge.textContent = 'None';
  }
}

function syncAdminUI() {
  if (settings.homeScreenshot) {
    screenshotStatusText.textContent = 'Screenshot attached (displayed on 2nd screen)';
    screenshotUploadLabel.textContent = 'Change';
    screenshotThumb.src = settings.homeScreenshot;
    screenshotPreviewRow.classList.remove('hidden');
  } else {
    screenshotStatusText.textContent = 'No screenshot attached yet';
    screenshotUploadLabel.textContent = 'Attach';
    screenshotThumb.removeAttribute('src');
    screenshotPreviewRow.classList.add('hidden');
  }

  toggleSilentNotif.checked = Boolean(settings.silentNotif);
  notifDelaySelect.value = String(settings.notifDelayMs || 0);
  webhookUrlInput.value = settings.webhookUrl || '';
  updateNotifPermissionDisplay();

  statusBarModeSelect.value = settings.statusBarMode || 'auto';
  islandModeSelect.value = settings.islandMode || 'auto';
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

/* ---------------- MULTI-TAP HELPER & EVENT WIRING ---------------- */

function bindTripleTap(element, callback) {
  let tapCount = 0;
  let lastTapTime = 0;

  element.addEventListener('pointerup', (e) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    e.preventDefault();

    const now = performance.now();
    if (now - lastTapTime <= TRIPLE_TAP_INTERVAL_MS) {
      tapCount += 1;
    } else {
      tapCount = 1;
    }
    lastTapTime = now;

    if (tapCount >= 3) {
      tapCount = 0;
      lastTapTime = 0;
      callback();
    }
  });
}

function bindKeypadEvents() {
  const buttons = keypadEl.querySelectorAll('.key-btn');
  buttons.forEach((btn) => {
    btn.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      btn.classList.add('pressed');
      const key = btn.dataset.key;
      if (/^\d$/.test(key)) {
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

  // 3x tap "Emergency" to open Admin Mode
  bindTripleTap(emergencyBtn, () => {
    openAdminModal();
  });
}

function bindSecondScreenEvents() {
  // 3x tap anywhere on the 2nd screen to exit back to the app's Lock Screen
  bindTripleTap(secondScreen, () => {
    exitSecondScreen();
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

  homeScreenshotInput.addEventListener('change', async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const prevScreenshot = settings.homeScreenshot;
    const prevTopColor = settings.homeScreenshotTopColor;
    try {
      let processed = await processUploadedImage(file, { maxWidth: 1290, quality: 0.92 });
      settings.homeScreenshot = processed.dataUrl;
      settings.homeScreenshotTopColor = processed.topColor;
      if (!saveSettings()) {
        // Fallback compression if localStorage quota is tight
        processed = await processUploadedImage(file, { maxWidth: 1080, quality: 0.78 });
        settings.homeScreenshot = processed.dataUrl;
        settings.homeScreenshotTopColor = processed.topColor;
        if (!saveSettings()) {
          settings.homeScreenshot = prevScreenshot;
          settings.homeScreenshotTopColor = prevTopColor;
          screenshotStatusText.textContent = 'Image too large to save locally';
          e.target.value = '';
          return;
        }
      }
      syncAdminUI();
      if (isSecondScreenActive) {
        renderSecondScreen();
        syncTopEdgeBackground();
      }
    } catch {
      settings.homeScreenshot = prevScreenshot;
      settings.homeScreenshotTopColor = prevTopColor;
      screenshotStatusText.textContent = 'Could not load image';
    }
    e.target.value = '';
  });

  removeScreenshotBtn.addEventListener('click', () => {
    settings.homeScreenshot = '';
    settings.homeScreenshotTopColor = '';
    saveSettings();
    syncAdminUI();
    if (isSecondScreenActive) {
      renderSecondScreen();
      syncTopEdgeBackground();
    }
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
    const sample = settings.recordedCode || '7892';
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

  statusBarModeSelect.value = settings.statusBarMode || 'auto';
  statusBarModeSelect.addEventListener('change', () => {
    settings.statusBarMode = statusBarModeSelect.value;
    saveSettings();
    applyStatusBarVisibility();
  });

  islandModeSelect.addEventListener('change', () => {
    settings.islandMode = islandModeSelect.value;
    saveSettings();
    applyStatusBarVisibility();
  });

  wallpaperPresetSelect.addEventListener('change', () => {
    settings.wallpaperPreset = wallpaperPresetSelect.value;
    saveSettings();
    syncAdminUI();
    applyWallpaper();
  });

  customWallpaperInput.addEventListener('change', async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const prevWallpaper = settings.customWallpaper;
    const prevTopColor = settings.customWallpaperTopColor;
    try {
      let processed = await processUploadedImage(file, { maxWidth: 1290, quality: 0.9 });
      settings.customWallpaper = processed.dataUrl;
      settings.customWallpaperTopColor = processed.topColor;
      settings.wallpaperPreset = 'custom';
      if (!saveSettings()) {
        processed = await processUploadedImage(file, { maxWidth: 1080, quality: 0.76 });
        settings.customWallpaper = processed.dataUrl;
        settings.customWallpaperTopColor = processed.topColor;
        saveSettings();
      }
      syncAdminUI();
      applyWallpaper();
    } catch {
      settings.customWallpaper = prevWallpaper;
      settings.customWallpaperTopColor = prevTopColor;
    }
    e.target.value = '';
  });

  previewHomeBtn.addEventListener('click', () => {
    closeAdminModal();
    unlockToSecondScreen();
  });

  clearCodeBtn.addEventListener('click', () => {
    settings.recordedCode = '';
    attemptNumber = 1;
    enteredDigits = '';
    saveSettings();
    updateAdminPeekBadge();
    renderPasscodeDots();
  });

  adminModal.addEventListener('click', (e) => {
    if (e.target === adminModal) closeAdminModal();
  });
}

async function registerServiceWorker() {
  if ('serviceWorker' in navigator) {
    try {
      swRegistration = await navigator.serviceWorker.register('./sw.js', {
        updateViaCache: 'none'
      });
      swRegistration.update().catch(() => {});
    } catch {
      // Service worker registration requires HTTPS or localhost
    }
  }
}

async function hydrateSavedTopColors() {
  let changed = false;
  if (settings.homeScreenshot && !settings.homeScreenshotTopColor) {
    const c = await sampleTopEdgeFromDataUrl(settings.homeScreenshot);
    if (c) {
      settings.homeScreenshotTopColor = c;
      changed = true;
    }
  }
  if (settings.customWallpaper && !settings.customWallpaperTopColor) {
    const c = await sampleTopEdgeFromDataUrl(settings.customWallpaper);
    if (c) {
      settings.customWallpaperTopColor = c;
      changed = true;
    }
  }
  if (changed) {
    saveSettings();
    syncTopEdgeBackground();
  }
}

/* ---------------- INIT ---------------- */

function init() {
  syncStandaloneHeight();
  updateStatusBar();
  setInterval(updateStatusBar, 15000);

  applyWallpaper();
  renderPasscodeDots();
  renderSecondScreen();
  drawStarfield();
  hydrateSavedTopColors();

  window.addEventListener('resize', () => {
    syncStandaloneHeight();
    drawStarfield();
  });
  window.matchMedia('(display-mode: standalone)').addEventListener?.('change', () => {
    syncStandaloneHeight();
    applyStatusBarVisibility();
  });

  bindKeypadEvents();
  bindSecondScreenEvents();
  bindAdminEvents();
  registerServiceWorker();
}

init();

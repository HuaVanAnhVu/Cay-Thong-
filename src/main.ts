import './styles/main.css';
import { ChristmasScene } from './scene/ChristmasScene';
import { ThemeId } from './scene/themes';
import { GiftItem } from './scene/GiftBoxes';
import { MusicBox } from './audio/MusicBox';

type PrankMode = 'runaway' | 'shrink-grow' | 'swap-places' | 'turn-into-yes' | 'dodge-slide' | 'clone-yes';

const PRANK_MODES: PrankMode[] = [
  'runaway',
  'shrink-grow',
  'swap-places',
  'turn-into-yes',
  'dodge-slide',
  'clone-yes',
];

const canvas = document.getElementById('christmas-canvas') as HTMLCanvasElement;
const loader = document.getElementById('loader') as HTMLDivElement;

const giftCounterEl = document.getElementById('gift-counter') as HTMLDivElement;
const giftCounterText = document.getElementById('gift-counter-text') as HTMLSpanElement;
const hoverTooltip = document.getElementById('hover-tooltip') as HTMLDivElement;
const hoverTooltipText = document.getElementById('hover-tooltip-text') as HTMLSpanElement;
const toastEl = document.getElementById('toast') as HTMLDivElement;

// Gift modal elements
const giftModal = document.getElementById('gift-modal') as HTMLDivElement;
const giftModalClose = document.getElementById('gift-modal-close') as HTMLButtonElement;
const giftQuestionView = document.getElementById('gift-question-view') as HTMLDivElement;
const giftAcceptedView = document.getElementById('gift-accepted-view') as HTMLDivElement;
const giftAcceptedClose = document.getElementById('gift-accepted-close') as HTMLButtonElement;

const giftModalBadge = document.getElementById('gift-modal-badge') as HTMLDivElement;
const giftModalEmoji = document.getElementById('gift-modal-emoji') as HTMLSpanElement;
const giftModalTitle = document.getElementById('gift-modal-title') as HTMLHeadingElement;
const giftModalWish = document.getElementById('gift-modal-wish') as HTMLParagraphElement;
const choiceArena = document.getElementById('choice-arena') as HTMLDivElement;
const btnYes = document.getElementById('btn-yes') as HTMLButtonElement;
const btnNo = document.getElementById('btn-no') as HTMLButtonElement;

const musicBox = new MusicBox();
let toastTimer: number | null = null;

// Prank state for currently opened gift modal
let currentPrank: PrankMode = 'runaway';
let lastPrank: PrankMode | null = null;
let noAttempts = 0;
let noBecameYes = false;
let yesScale = 1;
let noScale = 1;
let lastDodgeTimestamp = 0;

// Auto-play Christmas music on entering the website
musicBox.enableAutoPlay();

function showToast(message: string, duration = 3200): void {
  toastEl.textContent = message;
  toastEl.classList.remove('hidden');
  if (toastTimer !== null) window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => {
    toastEl.classList.add('hidden');
  }, duration);
}

function updateGiftCounterUI(opened: number, total: number): void {
  giftCounterText.textContent = `${opened} / ${total} hộp quà`;
  giftCounterEl.classList.add('bump');
  window.setTimeout(() => giftCounterEl.classList.remove('bump'), 320);
}

function pickRandomPrank(): PrankMode {
  const candidates = PRANK_MODES.filter((m) => m !== lastPrank);
  const chosen = candidates[Math.floor(Math.random() * candidates.length)];
  lastPrank = chosen;
  return chosen;
}

/** Restores both buttons to clean default layout before opening or after closing a gift */
function resetPrankButtons(): void {
  noAttempts = 0;
  noBecameYes = false;
  yesScale = 1;
  noScale = 1;
  lastDodgeTimestamp = 0;

  // Remove any cloned extra "Có" buttons from both choiceArena and document.body
  document.querySelectorAll('.cloned-yes-btn').forEach((el) => el.remove());

  // Re-attach btnNo back into choiceArena if it escaped onto document.body
  if (btnNo.parentElement !== choiceArena) {
    choiceArena.appendChild(btnNo);
  }

  // Ensure standard order: Yes first, No second
  choiceArena.appendChild(btnYes);
  choiceArena.appendChild(btnNo);

  btnYes.style.transform = '';
  btnYes.style.zIndex = '';
  btnYes.textContent = 'Có 💖';

  btnNo.classList.remove('no-floating', 'no-converted-yes', 'no-vanished');
  btnNo.style.position = '';
  btnNo.style.left = '';
  btnNo.style.top = '';
  btnNo.style.transform = '';
  btnNo.style.opacity = '';
  btnNo.style.pointerEvents = '';
  btnNo.textContent = 'Không 🙈';
}

function moveNoRandomlyOnScreen(): void {
  // Detach to body so position: fixed isn't constrained by modal backdrop transforms
  if (btnNo.parentElement !== document.body) {
    document.body.appendChild(btnNo);
  }
  btnNo.classList.add('no-floating');

  const rect = btnNo.getBoundingClientRect();
  const btnW = Math.max(rect.width, 128);
  const btnH = Math.max(rect.height, 46);
  const pad = 20;

  const maxX = Math.max(pad, window.innerWidth - btnW - pad);
  const maxY = Math.max(pad, window.innerHeight - btnH - pad);

  // Pick a spot far from its current location so it visibly darts away!
  let nextX = pad + Math.random() * (maxX - pad);
  let nextY = pad + Math.random() * (maxY - pad);
  for (let tries = 0; tries < 6; tries++) {
    const dist = Math.hypot(nextX - rect.left, nextY - rect.top);
    if (dist > 140) break;
    nextX = pad + Math.random() * (maxX - pad);
    nextY = pad + Math.random() * (maxY - pad);
  }

  btnNo.style.left = `${Math.round(nextX)}px`;
  btnNo.style.top = `${Math.round(nextY)}px`;
  const tilt = (Math.random() - 0.5) * 20;
  btnNo.style.transform = `rotate(${tilt.toFixed(1)}deg)`;
}

function handleYesAccepted(): void {
  resetPrankButtons();
  giftQuestionView.classList.add('hidden');
  giftAcceptedView.classList.remove('hidden');

  // Grand fireworks celebration on the 3D tree + cheerful music chimes!
  musicBox.playGiftOpenChime();
  window.setTimeout(() => musicBox.playStarChime(), 260);
  christmasScene.triggerSparkleCelebration();
  window.setTimeout(() => christmasScene.triggerSparkleCelebration(), 700);
}

/**
 * Triggers the active playful prank whenever the user tries to hover,
 * touch, focus, or click the "Không" button — making "Không" 100% unclickable!
 */
function evadeNoButton(e: Event): void {
  if (noBecameYes) {
    // In turn-into-yes mode, clicking the transformed button accepts!
    if (e.type === 'click') {
      handleYesAccepted();
    }
    return;
  }

  e.preventDefault();
  e.stopPropagation();

  // Prevent double-firing pointerenter + mouseover + pointerdown in the same 90ms window
  const now = performance.now();
  if (now - lastDodgeTimestamp < 90 && e.type !== 'click') return;
  lastDodgeTimestamp = now;

  noAttempts += 1;

  if (currentPrank === 'runaway') {
    // Mode 1: "Không" darts randomly all over the screen forever until she clicks "Có"
    moveNoRandomlyOnScreen();
  } else if (currentPrank === 'shrink-grow') {
    // Mode 2: "Không" keeps shrinking & dodging while "Có" keeps growing endlessly until clicked!
    noScale = Math.max(0.12, noScale * 0.78);
    yesScale = Math.min(6.5, yesScale + 0.28);

    btnYes.style.transform = `scale(${yesScale.toFixed(2)})`;
    btnYes.style.zIndex = '20';

    moveNoRandomlyOnScreen();
    const tilt = (Math.random() - 0.5) * 24;
    btnNo.style.transform = `scale(${noScale.toFixed(2)}) rotate(${tilt.toFixed(1)}deg)`;
  } else if (currentPrank === 'swap-places') {
    // Mode 3: "Có" and "Không" infinitely swap positions every time!
    if (choiceArena.firstElementChild === btnYes) {
      choiceArena.insertBefore(btnNo, btnYes);
    } else {
      choiceArena.insertBefore(btnYes, btnNo);
    }
  } else if (currentPrank === 'turn-into-yes') {
    // Mode 4: "Không" transforms into another glowing "Có 💖" button!
    noBecameYes = true;
    btnNo.classList.add('no-converted-yes');
    btnNo.textContent = 'Có 💖';
  } else if (currentPrank === 'dodge-slide') {
    // Mode 5: "Không" infinitely dodges around the card (bounded safely for mobile screens too!)
    const angle = Math.random() * Math.PI * 2;
    const maxRx = Math.min(115, Math.max(45, window.innerWidth * 0.24));
    const maxRy = Math.min(90, Math.max(36, window.innerHeight * 0.14));
    const dx = Math.cos(angle) * (maxRx * (0.55 + Math.random() * 0.45));
    const dy = Math.sin(angle) * (maxRy * (0.55 + Math.random() * 0.45)) - 12;
    const rot = (Math.random() - 0.5) * 26;
    btnNo.style.transform = `translate(${dx.toFixed(0)}px, ${dy.toFixed(0)}px) rotate(${rot.toFixed(1)}deg)`;
  } else if (currentPrank === 'clone-yes') {
    // Mode 6: Infinitely spawns new "Có 💖" buttons across the card & entire screen while "Không" keeps running!
    const extraYes = document.createElement('button');
    extraYes.type = 'button';
    extraYes.className = 'choice-btn choice-btn-yes cloned-yes-btn';
    extraYes.textContent = 'Có 💖';
    extraYes.addEventListener('click', handleYesAccepted);

    if (noAttempts <= 3) {
      choiceArena.insertBefore(extraYes, btnNo);
    } else {
      // Spawn floating "Có 💖" buttons endlessly all over the viewport!
      extraYes.classList.add('yes-floating');
      const pad = 20;
      const maxX = Math.max(pad, window.innerWidth - 150);
      const maxY = Math.max(pad, window.innerHeight - 64);
      extraYes.style.left = `${Math.round(pad + Math.random() * (maxX - pad))}px`;
      extraYes.style.top = `${Math.round(pad + Math.random() * (maxY - pad))}px`;
      const tilt = (Math.random() - 0.5) * 18;
      const sc = 0.92 + Math.random() * 0.38;
      extraYes.style.transform = `rotate(${tilt.toFixed(1)}deg) scale(${sc.toFixed(2)})`;
      document.body.appendChild(extraYes);
    }

    // Keep "Không" running away forever too!
    moveNoRandomlyOnScreen();
  }
}

function openGiftModal(item: GiftItem, opened: number, total: number): void {
  resetPrankButtons();
  currentPrank = pickRandomPrank();

  giftAcceptedView.classList.add('hidden');
  giftQuestionView.classList.remove('hidden');

  giftModalBadge.textContent = `Hộp quà #${item.id} / ${total}`;
  giftModalEmoji.textContent = item.data.emoji;
  giftModalTitle.textContent = item.data.title;
  giftModalWish.textContent = item.data.wish;
  updateGiftCounterUI(opened, total);
  giftModal.classList.remove('hidden');
}

function closeModals(): void {
  resetPrankButtons();
  giftModal.classList.add('hidden');
}

// Wire up "Có" and unclickable "Không" buttons
btnYes.addEventListener('click', handleYesAccepted);

// Block every possible interaction on "Không" (hover, touch, mousedown, click, keyboard focus)
btnNo.addEventListener('pointerenter', (e) => {
  if (e.pointerType !== 'touch') evadeNoButton(e);
});
btnNo.addEventListener('pointerdown', (e) => evadeNoButton(e));
btnNo.addEventListener('touchstart', (e) => evadeNoButton(e), { passive: false });
btnNo.addEventListener('click', (e) => evadeNoButton(e));
btnNo.addEventListener('focus', (e) => {
  if (!noBecameYes) {
    btnNo.blur();
    evadeNoButton(e);
  }
});

// Initialize 3D Christmas Scene with graceful WebGL fallback
let christmasScene: ChristmasScene;
try {
  christmasScene = new ChristmasScene(canvas, {
    onGiftSelected(item, _newlyOpened, totalOpened, totalGifts) {
      musicBox.playGiftOpenChime();
      openGiftModal(item, totalOpened, totalGifts);
    },
    onStarClicked() {
      musicBox.playStarChime();
      showToast('⭐ Ngôi sao Giáng Sinh đã tỏa sáng phép màu!');
    },
    onHoverChange(label, clientX, clientY) {
      if (!label || !giftModal.classList.contains('hidden')) {
        hoverTooltip.classList.add('hidden');
        return;
      }
      hoverTooltipText.textContent = label;
      hoverTooltip.style.left = `${clientX}px`;
      hoverTooltip.style.top = `${clientY}px`;
      hoverTooltip.classList.remove('hidden');
    },
    onReady() {
      window.setTimeout(() => {
        loader.classList.add('fade-out');
      }, 320);
    },
  });
} catch (err) {
  console.error('WebGL initialization failed:', err);
  loader.innerHTML =
    '<div class="loader-star">🎄</div><p class="loader-text">Trình duyệt hiện chưa bật WebGL để hiển thị cây thông 3D. Vui lòng bật tăng tốc phần cứng (Hardware Acceleration) và tải lại trang.</p>';
  throw err;
}

// 6-Color theme switcher
const themeButtons = document.querySelectorAll<HTMLButtonElement>('.theme-dot');
themeButtons.forEach((btn) => {
  btn.addEventListener('click', () => {
    const themeId = btn.dataset.theme as ThemeId | undefined;
    if (!themeId) return;
    themeButtons.forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
    const applied = christmasScene.setTheme(themeId);
    musicBox.playStarChime();
    showToast(`✨ Màu ánh sáng: ${applied.name}`);
  });
});

// Modal close listeners
giftModalClose.addEventListener('click', closeModals);
giftAcceptedClose.addEventListener('click', closeModals);
giftModal.addEventListener('click', (e) => {
  if (e.target === giftModal) closeModals();
});

window.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    closeModals();
  }
});

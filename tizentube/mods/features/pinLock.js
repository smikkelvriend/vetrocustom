import { hasPin, setPin, clearPin, checkPin, digitFromKey, PIN_LENGTH } from '../utils/pin.js';
import { showToast } from '../ui/ytUI.js';
import { t } from '../translations/t.js';

const MAX_TRIES = 5;
const LOCKOUT_SECONDS = 30;
// Back on Samsung (10009), LG (461), Android (27) and the Backspace key.
// Most TV remotes have no number keys: this row is walked with left and right, OK types the digit.
const DIGITS = '1234567890';
const LEFT = 37;
const RIGHT = 39;
const OK = 13;
const BACK_KEYS = [10009, 461, 27, 8];

let overlay = null;
let onKey = null;
let videoGuard = null;

function swallow(e) {
  e.preventDefault();
  e.stopImmediatePropagation();
}

function build() {
  const root = document.createElement('div');
  root.id = 'tizentube-pin';
  root.style.cssText = 'position:fixed;top:0;left:0;right:0;bottom:0;z-index:2147483647;background:#0a0a0a;color:#f5f5f5;'
    + 'display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;font-family:Roboto,Arial,sans-serif';
  const title = document.createElement('div');
  title.style.cssText = 'font-size:48px;line-height:56px;font-weight:700;letter-spacing:-0.02em';
  const dots = document.createElement('div');
  dots.style.cssText = 'font-size:56px;line-height:64px;letter-spacing:24px;margin:40px 0 40px 24px';
  const row = document.createElement('div');
  row.style.cssText = 'display:flex';
  const keys = DIGITS.split('').map((digit) => {
    const key = document.createElement('div');
    key.textContent = digit;
    row.appendChild(key);
    return key;
  });
  const note = document.createElement('div');
  note.style.cssText = 'font-size:28px;line-height:40px;color:#ff7a70;min-height:40px;margin-top:32px';
  root.appendChild(title);
  root.appendChild(dots);
  root.appendChild(row);
  root.appendChild(note);
  return { root, title, dots, keys, note };
}

function mount(root) {
  const add = () => document.body.appendChild(root);
  if (document.body) add();
  else document.addEventListener('DOMContentLoaded', add);
}

// Shows the pad and calls done(pin) with the digits, or done(null) when a dismissable pad is cancelled.
// Every key is swallowed while it is open, so the app underneath never sees the remote.
function ask({ title, note = '', dismissable, done }) {
  closePad();
  const view = build();
  overlay = view.root;
  let entered = '';
  let at = 0;
  const draw = () => {
    let dots = '';
    for (let i = 0; i < PIN_LENGTH; i++) dots += i < entered.length ? '●' : '○';
    view.dots.textContent = dots;
    view.keys.forEach((key, i) => {
      key.style.cssText = 'width:72px;height:72px;line-height:72px;margin:0 4px;border-radius:12px;font-size:32px;font-weight:500;'
        + (i === at ? 'background:#f5f5f5;color:#0a0a0a' : 'background:#1f1f1f;color:#f5f5f5');
    });
  };
  view.title.textContent = title;
  view.note.textContent = note;
  draw();

  onKey = (e) => {
    swallow(e);
    if (e.type !== 'keydown') return;
    if (e.keyCode === LEFT || e.keyCode === RIGHT) {
      at = (at + (e.keyCode === LEFT ? DIGITS.length - 1 : 1)) % DIGITS.length;
      return draw();
    }
    // A held OK types its digit once.
    const digit = e.keyCode === OK ? (e.repeat ? null : DIGITS[at]) : digitFromKey(e.keyCode);
    if (digit !== null) {
      view.note.textContent = '';
      entered += digit;
      draw();
      if (entered.length === PIN_LENGTH) {
        const pin = entered;
        entered = '';
        done(pin);
      }
    } else if (BACK_KEYS.includes(e.keyCode)) {
      if (entered) {
        entered = entered.slice(0, -1);
        draw();
      } else if (dismissable) {
        closePad();
        done(null);
      }
    }
  };
  for (const type of ['keydown', 'keyup', 'keypress']) window.addEventListener(type, onKey, true);
  mount(view.root);
  return view;
}

function closePad() {
  if (onKey) for (const type of ['keydown', 'keyup', 'keypress']) window.removeEventListener(type, onKey, true);
  onKey = null;
  if (overlay && overlay.parentNode) overlay.parentNode.removeChild(overlay);
  overlay = null;
}

function holdVideo() {
  const pause = () => {
    const videos = document.getElementsByTagName('video');
    for (let i = 0; i < videos.length; i++) if (!videos[i].paused) videos[i].pause();
  };
  pause();
  videoGuard = setInterval(pause, 500);
}

// The startup lock: not dismissable, five wrong tries cost a 30 second wait.
function lock() {
  holdVideo();
  let wrong = 0;
  let waitingUntil = 0;
  const prompt = (note) => {
    ask({
      title: t('pin.enter'),
      note,
      dismissable: false,
      done: (pin) => {
        if (Date.now() < waitingUntil) return prompt(t('pin.wait', { seconds: Math.ceil((waitingUntil - Date.now()) / 1000) }));
        if (checkPin(pin)) {
          closePad();
          clearInterval(videoGuard);
          return;
        }
        wrong++;
        if (wrong % MAX_TRIES === 0) {
          waitingUntil = Date.now() + LOCKOUT_SECONDS * 1000;
          return prompt(t('pin.wait', { seconds: LOCKOUT_SECONDS }));
        }
        prompt(t('pin.wrong'));
      },
    });
  };
  prompt('');
}

function askTwice(onPin) {
  ask({
    title: t('pin.choose'),
    dismissable: true,
    done: (first) => {
      if (first === null) return;
      ask({
        title: t('pin.repeat'),
        dismissable: true,
        done: (second) => {
          closePad();
          if (second === null) return;
          if (second !== first) return showToast(t('pin.mismatch'));
          onPin(first);
        },
      });
    },
  });
}

// Settings entry points. Changing or removing an existing PIN needs the current one first.
function verifyThen(next, note = '') {
  if (!hasPin()) return next();
  ask({
    title: t('pin.current'),
    note,
    dismissable: true,
    done: (pin) => {
      if (pin === null) return;
      if (checkPin(pin)) {
        closePad();
        next();
      } else {
        verifyThen(next, t('pin.wrong'));
      }
    },
  });
}

export function changePin() {
  verifyThen(() => askTwice((pin) => {
    if (setPin(pin)) showToast(t('pin.saved'));
  }));
}

export function removePin() {
  if (!hasPin()) return;
  verifyThen(() => {
    clearPin();
    showToast(t('pin.removed'));
  });
}

if (hasPin()) lock();

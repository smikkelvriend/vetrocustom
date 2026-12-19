import { hasPin, setPin, clearPin, checkPin, digitFromKey, PIN_LENGTH } from '../utils/pin.js';
import { showToast } from '../ui/ytUI.js';
import { t } from '../translations/t.js';

const MAX_TRIES = 5;
const LOCKOUT_SECONDS = 30;
// Back on Samsung (10009), LG (461), Android (27) and the Backspace key.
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
  root.style.cssText = 'position:fixed;top:0;left:0;right:0;bottom:0;z-index:2147483647;background:#0f0f0f;color:#fff;'
    + 'display:flex;flex-direction:column;align-items:center;justify-content:center;font-size:3rem;text-align:center';
  const title = document.createElement('div');
  const dots = document.createElement('div');
  dots.style.cssText = 'font-size:6rem;letter-spacing:2rem;margin:3rem 0';
  const note = document.createElement('div');
  note.style.cssText = 'font-size:2.4rem;color:#f66;min-height:3rem';
  root.appendChild(title);
  root.appendChild(dots);
  root.appendChild(note);
  return { root, title, dots, note };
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
  const draw = () => {
    let dots = '';
    for (let i = 0; i < PIN_LENGTH; i++) dots += i < entered.length ? '●' : '○';
    view.dots.textContent = dots;
  };
  view.title.textContent = title;
  view.note.textContent = note;
  draw();

  onKey = (e) => {
    swallow(e);
    if (e.type !== 'keydown') return;
    const digit = digitFromKey(e.keyCode);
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

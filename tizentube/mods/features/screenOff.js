// "Turn off screen": one black sheet over everything while the sound goes on. Hiding and showing every element instead
// brought up hidden panels when the picture came back, and lost the focus.
let sheet = null;
let since = 0;

export function screenOff() {
  if (sheet) return;
  sheet = document.createElement('div');
  sheet.id = 'tt-screen-off';
  sheet.style.cssText = 'position:fixed;left:0;top:0;right:0;bottom:0;background:#000;z-index:2147483646;';
  document.body.appendChild(sheet);
  since = Date.now();
}

// Any key brings the picture back; that key does nothing else. True while the key belongs to the sheet.
export function screenOnKey(type) {
  if (!sheet) return false;
  // The release of the OK that turned the screen off, and its repeats, do not count.
  if (type !== 'keydown' || Date.now() - since < 1000) return true;
  sheet.remove();
  // Swallow the rest of this key press too.
  sheet = { remove() {} };
  setTimeout(() => { sheet = null; }, 300);
  return true;
}

// Runs the home page and the menu of the two designs with a layout of their own (ui/ownView.js).
//
// YouTube's page is still there, invisible, and keeps the focus: our list is a view of its grid. The viewer moves
// through our list at once; the focus follows a moment later with ordinary arrow keys. That way YouTube keeps doing
// what it does: play with OK, the long-press menu, the preview of the focused video, loading more near the end.

import { configRead } from '../config.js';
import { stepKey } from '../utils/newDesignHome.js';
import { createOwnView, ownScreenCss, OWN_ACTIONS, PAPER_ROWS } from '../ui/ownView.js';

const UP = 38;
const DOWN = 40;
const LEFT = 37;
const RIGHT = 39;
const OK = 13;
const CHANNEL_UP = 427;
const CHANNEL_DOWN = 428;
const QUIET_AFTER = 6000; // Zapping: without a key the banner makes way for the picture
const BACK_KEYS = [8, 27, 461, 10009];

// ctx: { items(), focus() -> { index, bar, guide }, act(name, info), select(info), details(info), playing(), setMenu(on) }
export function createOwnScreen(ctx) {
  let design = null;
  let layer = null;
  let view = null;
  let style = null;
  let menu = null;
  let menuTimer = 0;
  let visible = false;
  let sel = 0;
  let action = -1;
  let sending = false; // our own arrow keys are on their way to YouTube
  let timer = 0; // set while the focus is behind the list, or on its way to the menu
  let okPassed = false;
  let comeBack = false; // after the menu or another page YouTube's focus may be on another video than the viewer was on
  let leaving = false; // a video or channel is opening: keep the choice, whatever YouTube has in focus
  let firstId = null;
  let quiet = false;
  let quietTimer = 0;
  let channelKeys = false;

  // The remote's channel keys belong to the TV until an app asks for them, and go back as soon as our page is gone.
  function useChannelKeys(on) {
    const device = window.tizen && window.tizen.tvinputdevice;
    if (!device || on === channelKeys) return;
    channelKeys = on;
    ['ChannelUp', 'ChannelDown'].forEach((name) => {
      try {
        if (on) device.registerKey(name);
        else device.unregisterKey(name);
      } catch (e) {
        console.warn('[nd] ' + name, e);
      }
    });
  }

  function wake() {
    clearTimeout(quietTimer);
    quietTimer = 0;
    quiet = false;
  }

  function build(next) {
    destroy();
    design = next;
    style = document.createElement('style');
    style.textContent = ownScreenCss(design);
    document.head.appendChild(style);
    layer = document.createElement('div');
    layer.id = 'tt-nd-own';
    document.body.appendChild(layer);
    view = createOwnView(design, layer);
  }

  function destroy() {
    stop();
    wake();
    useChannelKeys(false);
    closeMenu();
    if (layer && layer.parentNode) layer.parentNode.removeChild(layer);
    if (style && style.parentNode) style.parentNode.removeChild(style);
    layer = null;
    style = null;
    view = null;
    design = null;
    visible = false;
    sel = 0;
    action = -1;
    comeBack = false;
    leaving = false;
    firstId = null;
  }

  function stop() {
    clearTimeout(timer);
    timer = 0;
  }

  function send(code) {
    const target = document.activeElement || document.body;
    sending = true;
    try {
      ['keydown', 'keyup'].forEach((type) => {
        const event = new KeyboardEvent(type, { bubbles: true, cancelable: true });
        Object.defineProperty(event, 'keyCode', { get: () => code });
        Object.defineProperty(event, 'which', { get: () => code });
        target.dispatchEvent(event);
      });
    } finally {
      sending = false;
    }
  }

  // Press arrow keys until next() returns 0. A key is only repeated when the focus has not moved for a while.
  function follow(next, delay) {
    stop();
    let last = null;
    let waited = 0;
    let presses = 0;
    const step = () => {
      timer = 0;
      if (!visible) return;
      const at = ctx.focus();
      const here = at.guide ? 'guide' : at.index;
      // A menu or dialog took the focus: not ours to steer.
      if (!at.guide && !at.bar && at.index < 0) return;
      const code = next(at);
      if (!code || presses > 90) {
        render();
        return;
      }
      if (here !== last || waited >= 5) {
        last = here;
        waited = 0;
        presses++;
        send(code);
      } else waited++;
      timer = setTimeout(step, 60);
    };
    timer = setTimeout(step, delay);
  }

  function followList(delay) {
    follow((at) => (at.guide ? 0 : stepKey(at.index, sel)), delay);
  }

  function render() {
    if (!visible || !view) return;
    const items = ctx.items();
    if (sel >= items.length) sel = Math.max(0, items.length - 1);
    const info = items[sel];
    // Only when YouTube is previewing this very video.
    const playing = !!info && ctx.playing(info.id) && ctx.focus().index === sel;
    if (!playing || design.own !== 'zap' || action >= 0) wake();
    else if (!quiet && !quietTimer) {
      quietTimer = setTimeout(() => {
        quietTimer = 0;
        quiet = true;
        render();
      }, QUIET_AFTER);
    }
    view.render({
      items, sel, action, quiet, playing,
      details: info ? ctx.details(info) : null,
      twelve: configRead('isClock12HourFormat'),
    });
  }

  function move(by) {
    const items = ctx.items();
    const next = Math.max(0, Math.min(items.length - 1, sel + by));
    if (next === sel) return;
    sel = next;
    ctx.select(items[sel]);
    render();
    // Wait until the viewer stops, so running through the list does not press three keys per video.
    followList(300);
  }

  // Called on every focus change, key and response. `onHome`: YouTube's grid page is on screen.
  function update(next, onHome) {
    if (!next || !next.own) {
      if (design) destroy();
      return;
    }
    if (design !== next) build(next);
    const at = ctx.focus();
    updateMenu(at.guide);
    const show = onHome && ctx.items().length > 0;
    if (show !== visible) {
      visible = show;
      layer.style.display = show ? 'block' : 'none';
      useChannelKeys(show);
      if (!show) {
        stop();
        comeBack = true;
      }
      leaving = false;
    }
    if (!visible || leaving) return;
    const items = ctx.items();
    if (items[0] && items[0].id !== firstId) {
      // Another page of videos (home was loaded again): start where YouTube is.
      firstId = items[0].id;
      comeBack = false;
      stop();
      sel = Math.max(0, at.index);
    }
    if (at.guide) comeBack = true;
    else if (comeBack && at.index >= 0) {
      comeBack = false;
      if (at.index !== sel) followList(0);
    }
    if (!timer && at.index >= 0 && at.index !== sel) {
      sel = at.index;
      action = -1;
    }
    ctx.select(items[sel]);
    // YouTube starts on its search bar, which this page does not have.
    if (!timer && at.bar) followList(60);
    render();
  }

  // Returns true when the key is ours and YouTube must not see it.
  function key(event) {
    if (sending || !visible) return false;
    const at = ctx.focus();
    if (at.guide || (at.index < 0 && !at.bar)) return false;
    const code = event.keyCode;
    const down = event.type === 'keydown';
    if (down) {
      leaving = false; // still here, so nothing opened
      const wasQuiet = quiet;
      wake();
      if (wasQuiet) render();
    }
    if (code === CHANNEL_UP || code === CHANNEL_DOWN) {
      if (down) {
        action = -1;
        // Zapping: channel up is the next number. Newspaper: a page of titles at a time.
        if (design.own === 'zap') move(code === CHANNEL_UP ? 1 : -1);
        else move(code === CHANNEL_DOWN ? PAPER_ROWS : -PAPER_ROWS);
      }
      return true;
    }
    if (code === DOWN || code === UP) {
      if (down) {
        action = -1;
        move(code === DOWN ? 1 : -1);
        render();
      }
      return true;
    }
    if (code === RIGHT) {
      if (down && action < OWN_ACTIONS.length - 1) {
        action++;
        render();
      }
      return true;
    }
    if (code === LEFT) {
      if (!down) return true;
      if (action >= 0) {
        action--;
        render();
      } else if (!event.repeat) follow((now) => (now.guide ? 0 : now.bar ? DOWN : LEFT), 0);
      return true;
    }
    if (code === OK) {
      if (action >= 0) {
        if (down && !event.repeat) {
          if (OWN_ACTIONS[action] === 'channel') {
            stop();
            leaving = true;
          }
          ctx.act(OWN_ACTIONS[action], ctx.items()[sel]);
        }
        return true;
      }
      // YouTube itself opens the video, and its own menu when OK is held. Decided on the press, kept until the release.
      if (down && !event.repeat) {
        okPassed = at.index === sel;
        if (!okPassed) {
          stop(); // no more arrow keys: they would land in the player that is about to open
          leaving = true;
          ctx.act('play', ctx.items()[sel]);
        }
      }
      return !okPassed;
    }
    if (BACK_KEYS.indexOf(code) >= 0 && action >= 0) {
      if (down) {
        action = -1;
        render();
      }
      return true;
    }
    return false;
  }

  // ---------------------------------------------------------------- menu: a view of YouTube's own menu

  function closeMenu() {
    clearInterval(menuTimer);
    menuTimer = 0;
    if (menu && menu.parentNode) menu.parentNode.removeChild(menu);
    menu = null;
    ctx.setMenu(false);
  }

  function drawMenu() {
    if (!ctx.focus().guide) return closeMenu();
    const entries = [].slice.call(document.querySelectorAll('ytlr-guide-response ytlr-guide-entry-renderer'));
    const rows = entries.map((e) => {
      const label = e.querySelector('ytlr-avatar-lockup yt-formatted-string') || e.querySelector('yt-formatted-string') || e;
      const at = e.getBoundingClientRect();
      return { text: (label.textContent || '').trim(), on: e.contains(document.activeElement), y: at.top };
    }).filter((r) => r.text).sort((a, b) => a.y - b.y);
    // Something else than a list of entries: leave YouTube's own menu visible.
    if (!rows.some((r) => r.on)) return closeMenu();
    if (!menu) {
      menu = document.createElement('div');
      menu.id = 'tt-nd-menu';
      document.body.appendChild(menu);
    }
    while (menu.children.length > rows.length) menu.removeChild(menu.lastChild);
    while (menu.children.length < rows.length) menu.appendChild(document.createElement('div'));
    const on = rows.findIndex((r) => r.on);
    // Twelve entries of 80 px fit; the one you are on stays in view.
    const first = Math.max(0, Math.min(on - 5, rows.length - 12));
    rows.forEach((r, i) => {
      const e = menu.children[i];
      if (e.textContent !== r.text) e.textContent = r.text;
      const cls = 'tt-nd-menu-row' + (r.on ? ' tt-nd-menu-on' : '');
      if (e.className !== cls) e.className = cls;
      e.style.display = i >= first && i < first + 12 ? '' : 'none';
    });
    ctx.setMenu(true);
    return undefined;
  }

  function updateMenu(open) {
    if (!open) {
      if (menu || menuTimer) closeMenu();
      return;
    }
    drawMenu();
    if (!menuTimer) menuTimer = setInterval(drawMenu, 200);
  }

  return { update, key, render, destroy };
}

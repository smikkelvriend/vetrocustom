import { cloneJSON } from '../config.js';

// The copy of a video tile that goes with "add to queue" and "go to channel" in its own long-press menu.
//
// Every video of every page gets one, so a full JSON copy of each took most of the time (and memory) this script adds to
// opening a page. Only what is changed later on the tile itself is copied: its text and pictures (titles from DeArrow, the
// new design's lines) and the list of menu entries, which would otherwise contain itself. The commands are shared.

const copyOf = (value) => (value === undefined ? undefined : cloneJSON(value));

// A copy of `node` with its own objects along `path`, as far as that goes; everything beside the path is shared. Also when
// the menu at the end is missing: the tile then gets one, which must not show up in the copy.
function withOwnPath(node, path) {
  if (!node || typeof node !== 'object') return node;
  if (Array.isArray(node)) return node.slice();
  const copy = Object.assign({}, node);
  if (path.length && path[0] in copy) copy[path[0]] = withOwnPath(copy[path[0]], path.slice(1));
  return copy;
}

const MENU_ITEMS = ['showMenuCommand', 'menu', 'menuRenderer', 'items'];
const TILE_MENU = ['onLongPressCommand', ...MENU_ITEMS];
const LOCKUP_MENU = ['rendererContext', 'commandContext', 'onLongPress', 'innertubeCommand', ...MENU_ITEMS];

function copyRenderer(renderer, texts, menu) {
  const copy = withOwnPath(renderer, menu);
  for (const key of texts) if (key in copy) copy[key] = copyOf(copy[key]);
  return copy;
}

export function copyItem(item) {
  const copy = Object.assign({}, item);
  if (item.tileRenderer) copy.tileRenderer = copyRenderer(item.tileRenderer, ['metadata', 'header'], TILE_MENU);
  if (item.lockupViewModel) copy.lockupViewModel = copyRenderer(item.lockupViewModel, ['metadata', 'contentImage'], LOCKUP_MENU);
  return copy;
}

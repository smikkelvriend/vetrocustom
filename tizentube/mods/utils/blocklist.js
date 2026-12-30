import { configRead, configWrite } from '../config.js';

const MAX_HIDDEN_VIDEOS = 1000;

function textOf(text) {
  if (!text) return '';
  if (typeof text === 'string') return text;
  if (text.simpleText) return String(text.simpleText);
  if (text.content) return String(text.content);
  if (Array.isArray(text.runs)) return text.runs.map((run) => run?.text ?? '').join('');
  return '';
}

function findChannelId(obj, depth = 0) {
  if (!obj || typeof obj !== 'object' || depth > 14) return null;
  const browseId = obj.browseEndpoint?.browseId;
  if (typeof browseId === 'string' && browseId.startsWith('UC')) return browseId;
  for (const key in obj) {
    const id = findChannelId(obj[key], depth + 1);
    if (id) return id;
  }
  return null;
}

export function getVideoId(item) {
  return item?.tileRenderer?.contentId ?? item?.lockupViewModel?.contentId ?? null;
}

// The first metadata line of a video tile is the channel name.
export function getChannelInfo(item) {
  const nameNode = item?.tileRenderer
    ? item.tileRenderer.metadata?.tileMetadataRenderer?.lines?.[0]?.lineRenderer?.items?.[0]?.lineItemRenderer?.text
    : item?.lockupViewModel?.metadata?.lockupMetadataViewModel?.metadata?.contentMetadataViewModel?.metadataRows?.[0]?.metadataParts?.[0]?.text;
  const name = textOf(nameNode).trim();
  // Prefer the id attached to the channel name itself over any other id in the tile.
  const id = findChannelId(nameNode) ?? findChannelId(item);
  if (!name && !id) return null;
  return { id, name };
}

const idKey = (id) => `id:${id}`;
const nameKey = (name) => `name:${name.toLowerCase()}`;

export function blockChannel(channel) {
  const key = channel.id ? idKey(channel.id) : nameKey(channel.name);
  const blocked = configRead('blockedChannels');
  if (!blocked.includes(key)) configWrite('blockedChannels', [...blocked, key]);
  configWrite('blockedChannelNames', { ...configRead('blockedChannelNames'), [key]: channel.name || channel.id });
}

const MAX_KEYWORDS = 100;
const norm = (word) => String(word).trim().toLowerCase().replace(/\s+/g, ' ');

export function addKeyword(word) {
  const keyword = norm(word);
  const list = configRead('blockedKeywords');
  if (keyword.length < 2 || list.includes(keyword)) return false;
  configWrite('blockedKeywords', [...list, keyword].slice(-MAX_KEYWORDS));
  return true;
}

export function removeKeyword(word) {
  const keyword = norm(word);
  const list = configRead('blockedKeywords');
  if (!list.includes(keyword)) return false;
  configWrite('blockedKeywords', list.filter((k) => k !== keyword));
  return true;
}

// Typed into the TV's search box, ended with "!" so half-typed words are never saved:
//   ttblock cats!    ttunblock cats!
// Search suggestions fire while typing, and a word is only a command once it is closed.
export function parseKeywordCommand(query) {
  const match = /^tt(un)?block\s+(.{2,40}?)\s*!$/i.exec(String(query).trim());
  return match ? { remove: Boolean(match[1]), word: match[2] } : null;
}

// The channel of the video that is playing, from the player's own video data.
export function channelFromVideoData(videoData) {
  const name = String(videoData?.author ?? '').trim();
  const rawId = videoData?.ucid ?? videoData?.channelId ?? videoData?.channel_id;
  const id = typeof rawId === 'string' && rawId.startsWith('UC') ? rawId : null;
  return name || id ? { id, name } : null;
}

export function getTitle(item) {
  return textOf(item?.tileRenderer?.metadata?.tileMetadataRenderer?.title
    ?? item?.lockupViewModel?.metadata?.lockupMetadataViewModel?.title);
}

export function hideVideoLocally(videoId) {
  const hidden = configRead('hiddenVideos');
  if (!videoId || hidden.includes(videoId)) return;
  configWrite('hiddenVideos', [...hidden, videoId].slice(-MAX_HIDDEN_VIDEOS));
}

// Shorts too: YouTube mixes them with the videos in search results, with the same title and channel lines.
function isVideoTile(item) {
  return /^TILE_STYLE_YTLR_(DEFAULT|SHORTS)$/.test(item?.tileRenderer?.style ?? '')
    || /^LOCKUP_CONTENT_TYPE_(VIDEO|SHORT)$/.test(item?.lockupViewModel?.contentType ?? '');
}

// Library, history and playlist pages show items the user chose on purpose.
const EXEMPT_PAGES = /FElibrary|FEhistory|FEplaylist|\/playlist|[?&]list=/i;

// Drops video tiles of blocked channels and hidden videos from a list of renderer items.
export function removeBlocked(items) {
  try {
    return filterBlocked(items);
  } catch (err) {
    console.error('TizenTube: failed to filter blocked items:', err);
    return items;
  }
}

function filterBlocked(items) {
  if (!Array.isArray(items)) return items;
  if (EXEMPT_PAGES.test(window.location?.hash ?? '')) return items;
  const blockedKeys = configRead('blockedChannels');
  const hidden = new Set(configRead('hiddenVideos'));
  const keywords = configRead('blockedKeywords');
  if (!blockedKeys.length && !hidden.size && !keywords.length) return items;
  const blockedIds = new Set(blockedKeys.filter((k) => k.startsWith('id:')));
  const names = configRead('blockedChannelNames');
  const blockedNameOnly = new Set(blockedKeys.filter((k) => k.startsWith('name:')));
  // Names of id-blocked channels, used only for tiles that carry no channel id.
  const blockedIdNames = new Set(blockedKeys.filter((k) => k.startsWith('id:') && names[k]).map((k) => nameKey(names[k])));
  return items.filter((item) => {
    if (!isVideoTile(item)) return true;
    if (hidden.has(getVideoId(item))) return false;
    if (keywords.length) {
      const title = getTitle(item).toLowerCase();
      if (keywords.some((k) => title.includes(k))) return false;
    }
    const channel = getChannelInfo(item);
    if (!channel) return true;
    const nameBlocked = channel.name && (blockedNameOnly.has(nameKey(channel.name))
      || (!channel.id && blockedIdNames.has(nameKey(channel.name))));
    return !(channel.id && blockedIds.has(idKey(channel.id))) && !nameBlocked;
  });
}

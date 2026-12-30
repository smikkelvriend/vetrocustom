import { configRead } from '../config.js';
import { deArrowCacheLimit, deArrowFetchConcurrencyFor, deArrowWaitMs, getDeviceBudget } from '../utils/deviceBudget.js';
import { brandingStore } from '../utils/brandingStore.js';
import { brandedThumbnailTime, brandedTitle } from '../utils/deArrowChoice.js';

// DeArrow (https://dearrow.ajay.app/) titles and thumbnails.
//
// YouTube TV renders a tile as soon as it parses the API response, so branding that arrives later never shows.
// To get it in first, browse/search/next responses are held until branding arrives, bounded by the device budget.
// Lean TVs do not wait: a 2s hold plus a full JSON walk of the home feed is what makes those sets hitch.

const HELD_URL = /\/youtubei\/v1\/(browse|search|next)\b/;
const HELD_EVENTS = ['readystatechange', 'load', 'loadend'];
const CONTENT_ID = /"contentId"\s*:\s*"([A-Za-z0-9_-]{11})"/g;

const branding = brandingStore(deArrowCacheLimit);
const inFlight = new Map();  // videoID -> Promise of it
const fetchQueue = [];
let activeFetches = 0;

function pumpFetches() {
  const max = deArrowFetchConcurrencyFor(getDeviceBudget());
  while (activeFetches < max && fetchQueue.length) {
    const job = fetchQueue.shift();
    const known = branding.get(job.videoID);
    if (known !== undefined) {
      inFlight.delete(job.videoID);
      job.resolve(known);
      continue;
    }
    activeFetches++;
    fetch(`https://sponsor.ajay.app/api/branding?videoID=${job.videoID}`)
      .then(res => {
        if (!res.ok && res.status !== 404) throw new Error('DeArrow answered ' + res.status);
        return res.ok ? res.json() : null;
      })
      .then(data => {
        branding.answered(job.videoID, data);
        return data || null;
      })
      .catch(() => {
        branding.failed();
        return null;
      })
      .then(data => {
        inFlight.delete(job.videoID);
        activeFetches--;
        job.resolve(data);
        pumpFetches();
      });
  }
}

function fetchBranding(videoID) {
  const known = branding.get(videoID);
  if (known !== undefined) return Promise.resolve(known);
  if (inFlight.has(videoID)) return inFlight.get(videoID);
  const request = new Promise(resolve => {
    fetchQueue.push({ videoID, resolve });
    pumpFetches();
  });
  inFlight.set(videoID, request);
  return request;
}

function videoIdOf(item) {
  return item?.tileRenderer?.contentId || item?.lockupViewModel?.contentId;
}

function applyBranding(item, videoID, data) {
  const title = brandedTitle(data);
  if (title) {
    item.tileRenderer ?
      item.tileRenderer.metadata.tileMetadataRenderer.title.simpleText = title
      : item.lockupViewModel.metadata.lockupMetadataViewModel.title.content = title;
  }

  if (configRead('enableDeArrowThumbnails') && isVideo(item)) {
    const time = brandedThumbnailTime(data);
    if (time != null) {
      const thumbnails = [
        {
          url: `https://dearrow-thumb.ajay.app/api/v1/getThumbnail?videoID=${videoID}&time=${time}`,
          width: 1280,
          height: 640
        }
      ];
      item.tileRenderer ?
        item.tileRenderer.header.tileHeaderRenderer.thumbnail.thumbnails = thumbnails
        : item.lockupViewModel.contentImage.thumbnailViewModel.image.sources = thumbnails;
    }
  }
}

function isVideo(item) {
  return item.tileRenderer
    ? !item.tileRenderer.contentType || item.tileRenderer.contentType === 'TILE_CONTENT_TYPE_VIDEO'
    : item.lockupViewModel?.contentType === 'LOCKUP_CONTENT_TYPE_VIDEO';
}

/** Applies DeArrow branding to a tile or lockup, right away when it was prefetched, otherwise once it arrives. */
export function deArrowItem(item) {
  if (!configRead('enableDeArrow')) return;
  const videoID = videoIdOf(item);
  if (!videoID) return;
  const apply = data => {
    try {
      if (data) applyBranding(item, videoID, data);
    } catch { }
  };
  const known = branding.get(videoID);
  if (known !== undefined) apply(known);
  else fetchBranding(videoID).then(apply);
}

function idsFromText(text) {
  const ids = [];
  if (!text) return ids;
  // Scanning the whole home-feed string still beats a second JSON.parse of it.
  const sample = text.length > 1500000 ? text.slice(0, 1500000) : text;
  const cap = deArrowWaitMs() === 0 ? 8 : 30;
  const seen = new Set();
  CONTENT_ID.lastIndex = 0;
  let match;
  while (ids.length < cap && (match = CONTENT_ID.exec(sample))) {
    const id = match[1];
    if (seen.has(id) || branding.get(id) !== undefined) continue;
    seen.add(id);
    ids.push(id);
  }
  CONTENT_ID.lastIndex = 0;
  return ids;
}

function prefetchFor(xhr) {
  if (xhr.__deArrowPrefetch) return xhr.__deArrowPrefetch;
  let ids = [];
  try {
    if (xhr.responseType === '' || xhr.responseType === 'text') ids = idsFromText(xhr.responseText);
  } catch { }
  const wait = deArrowWaitMs();
  if (!ids.length || wait === 0) {
    for (let i = 0; i < ids.length; i++) fetchBranding(ids[i]);
    xhr.__deArrowPrefetch = Promise.resolve();
    return xhr.__deArrowPrefetch;
  }
  const fetched = Promise.all(ids.map(fetchBranding));
  const timeout = new Promise(resolve => setTimeout(resolve, wait));
  xhr.__deArrowPrefetch = Promise.race([fetched, timeout]);
  return xhr.__deArrowPrefetch;
}

const holders = new WeakMap();  // listener -> its holding wrapper

function holding(listener) {
  if (typeof listener !== 'function') return listener;
  let wrapper = holders.get(listener);
  if (!wrapper) {
    wrapper = function (event) {
      const xhr = this instanceof XMLHttpRequest ? this : event?.target;
      if (!xhr?.__deArrowHold || xhr.readyState !== 4) return listener.apply(this, arguments);
      const self = this, args = arguments;
      const pending = prefetchFor(xhr);
      // Lean budget: start the fetches, but do not delay YouTube's own listener.
      if (deArrowWaitMs() === 0) return listener.apply(self, args);
      pending.then(() => listener.apply(self, args));
    };
    wrapper.__deArrowListener = listener;
    holders.set(listener, wrapper);
  }
  return wrapper;
}

function holdTileResponses() {
  const proto = window.XMLHttpRequest?.prototype;
  if (!proto) return;

  const open = proto.open;
  proto.open = function (method, url) {
    this.__deArrowHold = configRead('enableDeArrow') && HELD_URL.test(String(url));
    return open.apply(this, arguments);
  };

  const add = proto.addEventListener;
  const remove = proto.removeEventListener;
  proto.addEventListener = function (type, listener, options) {
    return add.call(this, type, HELD_EVENTS.includes(type) ? holding(listener) : listener, options);
  };
  proto.removeEventListener = function (type, listener, options) {
    const wrapper = HELD_EVENTS.includes(type) && holders.get(listener);
    return remove.call(this, type, wrapper || listener, options);
  };

  for (const type of HELD_EVENTS) {
    const name = 'on' + type;
    let owner = proto;
    while (owner && !Object.getOwnPropertyDescriptor(owner, name)) owner = Object.getPrototypeOf(owner);
    const descriptor = owner && Object.getOwnPropertyDescriptor(owner, name);
    if (!descriptor?.get || !descriptor?.set) continue;
    Object.defineProperty(proto, name, {
      configurable: true,
      enumerable: descriptor.enumerable,
      get() {
        const wrapper = descriptor.get.call(this);
        return wrapper?.__deArrowListener || wrapper;
      },
      set(listener) {
        descriptor.set.call(this, holding(listener));
      }
    });
  }
}

holdTileResponses();

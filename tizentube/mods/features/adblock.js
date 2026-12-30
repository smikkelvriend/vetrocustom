import { configRead, cloneJSON } from '../config.js';
import { applyFormatPreferences } from '../utils/formatPreferences.js';
import { previewLimits } from '../utils/deviceBudget.js';
import { showToast, timelyAction, longPressData, MenuServiceItemRenderer, ShelfRenderer, TileRenderer, ButtonRenderer } from '../ui/ytUI.js';
import { findFeedbackToken } from '../utils/innerTubeCalls.js';
import { deArrowItem } from './deArrow.js';
import { copyItem } from '../utils/copyItem.js';
import { longPressExtras } from '../utils/longPressExtras.js';
import { removeByType, isHomeHash } from '../utils/contentFilter.js';
import { getVideoId, getChannelInfo, removeBlocked, parseKeywordCommand, addKeyword, removeKeyword } from '../utils/blocklist.js';
import { PatchSettings } from '../ui/customYTSettings.js';
import { t } from '../translations/t.js';
import { setCurrentChannelId } from '../utils/channelSpeed.js';
import { restoreFromQuery } from '../utils/searchRestore.js';
import { applyNewDesign } from './newDesign.js';
import { channelInSidebar } from '../utils/guideEntry.js';

// Whether a page of videos has come through here. On some TVs this script starts after YouTube has already loaded home;
// then that page still has its ads and Shorts, and ui/ui.js loads it once more.
export const filtered = { page: false };

/**
 * This is a minimal reimplementation of the following uBlock Origin rule:
 * https://github.com/uBlockOrigin/uAssets/blob/3497eebd440f4871830b9b45af0afc406c6eb593/filters/filters.txt#L116
 *
 * This in turn calls the following snippet:
 * https://github.com/gorhill/uBlock/blob/bfdc81e9e400f7b78b2abc97576c3d7bf3a11a0b/assets/resources/scriptlets.js#L365-L470
 *
 * Seems like for now dropping just the adPlacements is enough for YouTube TV
 */
function stripPlayerAds(obj) {
  if (!obj || typeof obj !== 'object') return;
  if (obj.adPlacements) obj.adPlacements = [];
  // Also set playerAds to false, just incase.
  if (obj.playerAds) obj.playerAds = false;
  // Also set adSlots to an empty array, emptying only the adPlacements won't work.
  if (obj.adSlots) obj.adSlots = [];
}

// Most JSON.parse calls are tiny blobs (settings, logging, captions). Walking those
// allocates nothing useful and stalls the main thread on a 1 GB TV.
function isInnertubePayload(r) {
  if (Array.isArray(r)) {
    const first = r[0];
    return !!(first && typeof first === 'object' && (first.playerResponse || first.adPlacements || first.videoDetails || first.streamingData));
  }
  return !!(r.adPlacements || r.adSlots || r.playerAds || r.playerResponse || r.streamingData
    || r.videoDetails || r.playbackContext || r.contents || r.continuationContents
    || r.onResponseReceivedActions || r.entries || r.endscreen || r.playerOverlays
    || r.transportControls || r.paidContentOverlay || r.messages || r.frameworkUpdates
    || (r.title && r.title.runs));
}

// YouTube asks for the next video's page before the address changes: the segments are then still those of this video.
function segmentsAreFor(r) {
  const videoId = r.currentVideoEndpoint?.watchEndpoint?.videoId;
  return !videoId || videoId === window.sponsorblock.videoID;
}

const processedPayloads = typeof WeakSet === 'function' ? new WeakSet() : null;

function processInnertube(r) {
  if (r === null || typeof r !== 'object') return r;
  if (processedPayloads) {
    if (processedPayloads.has(r)) return r;
  }
  if (!isInnertubePayload(r)) return r;
  if (processedPayloads) processedPayloads.add(r);
  try {
    const adBlockEnabled = configRead('enableAdBlock');
    const signinReminderEnabled = configRead('enableSigninReminder');

    if (r?.videoDetails?.channelId) setCurrentChannelId(r.videoDetails.channelId);

    if (adBlockEnabled) {
      stripPlayerAds(r);
      // Some endpoints (e.g. get_watch) nest the player response, either directly
      // or inside an array. Same paths as the uBlock Origin json-prune rule.
      stripPlayerAds(r?.playerResponse);
      if (Array.isArray(r)) {
        for (const entry of r) stripPlayerAds(entry?.playerResponse);
      }
    }

    if (r.paidContentOverlay && !configRead('enablePaidPromotionOverlay')) {
      r.paidContentOverlay = null;
    }

    if (Array.isArray(r?.streamingData?.adaptiveFormats)) {
      r.streamingData.adaptiveFormats = applyFormatPreferences(r.streamingData.adaptiveFormats, {
        videoCodec: configRead('preferredVideoCodec'),
        audioCodec: configRead('preferredAudioCodec'),
        audioQuality: configRead('preferredAudioQuality'),
        maxResolution: configRead('maxVideoResolution'),
        preferHighFrameRate: configRead('preferHighFrameRate'),
        priority: configRead('formatPriority'),
        originalAudio: configRead('originalAudio')
      });
    }

    // Drop "masthead" ad from home screen
    const homeSections = r?.contents?.tvBrowseRenderer?.content?.tvSurfaceContentRenderer?.content
      ?.sectionListRenderer;
    if (homeSections?.contents) {
      // Without videos (a guest who has not watched anything yet) the reminder is the whole page: it says to search or sign in.
      if (!signinReminderEnabled && homeSections.contents.some((elm) => elm.shelfRenderer)) {
        homeSections.contents = homeSections.contents.filter((elm) => !elm.feedNudgeRenderer);
      }

      if (adBlockEnabled) {
        homeSections.contents = homeSections.contents.filter((elm) => !elm.adSlotRenderer);

        for (const shelve of homeSections.contents) {
          const items = shelve.shelfRenderer?.content?.horizontalListRenderer?.items;
          if (items) {
            shelve.shelfRenderer.content.horizontalListRenderer.items = items.filter(
              (item) => !item.adSlotRenderer
            );
          }
        }
      }

      processShelves(homeSections.contents);
    }

    if (
      r?.contents?.tvBrowseRenderer?.content?.tvSurfaceContentRenderer?.content
        ?.gridRenderer?.items
    ) {
      const gridContent = r.contents.tvBrowseRenderer.content.tvSurfaceContentRenderer.content.gridRenderer;
      addLongPress(gridContent.items);
      gridContent.items = filterGridItems(gridContent.items);
    }

    if (r.endscreen && configRead('enableHideEndScreenCards')) {
      r.endscreen = null;
    }

    if (r.messages && Array.isArray(r.messages) && !configRead('enableYouThereRenderer')) {
      r.messages = r.messages.filter(
        (msg) => !msg?.youThereRenderer
      );
    }

    // Remove shorts ads
    if (!Array.isArray(r) && r?.entries && adBlockEnabled) {
      r.entries = r.entries?.filter(
        (elm) => !elm?.command?.reelWatchEndpoint?.adClientParams?.isAd
      );
    }

    // Patch settings

    if (r?.title?.runs && Array.isArray(r.items)) {
      PatchSettings(r);
    }

    // Refreshing the home feed returns a continuation instead of tvBrowseRenderer,
    // so the filtering above never sees its ad slots.
    if (adBlockEnabled && (r?.continuationContents || r?.onResponseReceivedActions || r?.contents)) {
      stripAdSlots(r);
    }

    // DeArrow Implementation. I think this is the best way to do it. (DOM manipulation would be a pain)

    if (r?.contents?.sectionListRenderer?.contents) {
      processShelves(r.contents.sectionListRenderer.contents);
    }

    if (r?.continuationContents?.sectionListContinuation?.contents) {
      processShelves(r.continuationContents.sectionListContinuation.contents);
    }

    const rowContinuation = r?.continuationContents?.horizontalListContinuation;
    if (rowContinuation?.items) {
      // Later tiles of a row arrive through this continuation; they need previews too.
      rowContinuation.items = processTiles(rowContinuation.items);
    }

    if (r?.continuationContents?.gridContinuation?.items) {
      addLongPress(r.continuationContents.gridContinuation.items);
      r.continuationContents.gridContinuation.items = filterGridItems(r.continuationContents.gridContinuation.items);
    }

    const secondaryNavSections = r?.contents?.tvBrowseRenderer?.content?.tvSecondaryNavRenderer?.sections;
    if (secondaryNavSections) {
      const sortTabs = configRead('sortSubscriptionsByAlphabet');
      for (const navSection of secondaryNavSections) {
        const section = navSection?.tvSecondaryNavSectionRenderer;
        if (!section || !Array.isArray(section.tabs)) continue;

        if (sortTabs) {
          section.tabs.sort((a, b) => {
            if (a?.tabRenderer?.selected && !b?.tabRenderer?.selected) return -1;
            if (!a?.tabRenderer?.selected && b?.tabRenderer?.selected) return 1;
            return String(a?.tabRenderer?.title ?? '').localeCompare(String(b?.tabRenderer?.title ?? ''));
          });
        }

        for (const tab of section.tabs) {
          const content = tab?.tabRenderer?.content?.tvSurfaceContentRenderer?.content;
          if (content?.sectionListRenderer?.contents) {
            processShelves(content.sectionListRenderer.contents);
          }
          if (content?.gridRenderer?.items) {
            addLongPress(content.gridRenderer.items);
            content.gridRenderer.items = filterGridItems(content.gridRenderer.items);
          }
        }
      }
    }

    const watchNext = r?.contents?.singleColumnWatchNextResults?.pivot?.sectionListRenderer;
    if (watchNext) {
      if (configRead('hideRelatedVideosPlayer')) {
        watchNext.contents = [{}]
        watchNext.continuations = []
      }
      if (!signinReminderEnabled) {
        watchNext.contents =
          watchNext.contents.filter(
            (elm) => !elm.alertWithActionsRenderer
          );
      }
      processShelves(watchNext.contents, false);
      if (window.queuedVideos.videos.length > 0) {
        const queuedVideosClone = queueTiles(window.queuedVideos.videos);
        queuedVideosClone.unshift(TileRenderer(
          t('player.queue.clear'),
          {
            customAction: {
              action: 'CLEAR_QUEUE'
            }
          }));
        watchNext.contents.unshift(ShelfRenderer(
          t('player.queue.title'),
          queuedVideosClone,
          // Queued videos are whole {tileRenderer|lockupViewModel} items, so contentId is nested.
          Math.max(0, queuedVideosClone.findIndex(v =>
            (v.tileRenderer?.contentId || v.lockupViewModel?.contentId || v.contentId) === window.queuedVideos.lastVideoId))
        ));
      }
    }

    // Manual SponsorBlock Skips

    if (r?.playerOverlays?.playerOverlayRenderer) {
      if (r.playerOverlays.playerOverlayRenderer.timelyActionRenderers) {
        r.playerOverlays.playerOverlayRenderer.timelyActionRenderers =
          r.playerOverlays.playerOverlayRenderer.timelyActionRenderers.filter(a => a?.timelyActionRenderer?.type !== 'TIMELY_ACTION_TYPE_SHOPPING' &&
            a?.timelyActionRenderer?.type !== 'TIMELY_ACTION_TYPE_NFL_WATERMARK');
      } else r.playerOverlays.playerOverlayRenderer.timelyActionRenderers = [];
      if (configRead('sponsorBlockManualSkips').length > 0) {
        const manualSkippedSegments = configRead('sponsorBlockManualSkips');
        if (window?.sponsorblock?.segments && segmentsAreFor(r)) {
          for (const segment of window.sponsorblock.segments) {
            if (manualSkippedSegments.includes(segment.category)) {
              const timelyActionData = timelyAction(
                t('sponsorblock.toasts.skip', { segment: t(`sponsorblock.segments.${segment.category}`) }),
                'SKIP_NEXT',
                {
                  clickTrackingParams: null,
                  showEngagementPanelEndpoint: {
                    customAction: {
                      action: 'SKIP',
                      parameters: {
                        time: segment.segment[1]
                      }
                    }
                  }
                },
                segment.segment[0] * 1000,
                segment.segment[1] * 1000 - segment.segment[0] * 1000
              );
              r.playerOverlays.playerOverlayRenderer.timelyActionRenderers.push(timelyActionData);
            }
          }
        }
      }
    }

    if (r?.transportControls?.transportControlsRenderer?.promotedActions && configRead('enableSponsorBlockHighlight')) {
      if (window?.sponsorblock?.segments && segmentsAreFor(r)) {
        const category = window.sponsorblock.segments.find(seg => seg.category === 'poi_highlight');
        if (category) {
          r.transportControls.transportControlsRenderer.promotedActions.push({
            type: 'TRANSPORT_CONTROLS_BUTTON_TYPE_SPONSORBLOCK_HIGHLIGHT',
            button: {
              buttonRenderer: ButtonRenderer(
                false,
                t('sponsorblock.toasts.skipToHighlight'),
                'STAR', // not SKIP_NEXT: that is the button for the next video
                {
                  clickTrackingParams: null,
                  customAction: {
                    action: 'SKIP',
                    parameters: {
                      time: category.segment[0]
                    }
                  }
                })
            }
          });
        }
      }
    }

    // Last, so the grid gets tiles that TizenTube's own filters, previews and menus already handled.
    applyNewDesign(r);
    if (r?.contents?.tvBrowseRenderer) filtered.page = true;

    if (r?.contents?.tvBrowseRenderer?.content?.tvSurfaceContentRenderer?.header?.channelHeaderRenderer?.buttons) {
      let browseId = null;
      const title = r.contents.tvBrowseRenderer.content.tvSurfaceContentRenderer.header.channelHeaderRenderer.title?.simpleText;
      for (const service of r.responseContext?.serviceTrackingParams || []) {
        for (const param of service.params || []) {
          if (param.key === 'browse_id') {
            browseId = param.value;
            break;
          }
        }
        if (browseId) break;
      }

      const inSidebar = channelInSidebar(configRead('sidebarContentsOrder'), configRead('disabledSidebarContents'), browseId);

      r.contents.tvBrowseRenderer.content.tvSurfaceContentRenderer.header.channelHeaderRenderer.buttons.push({
        buttonRenderer: ButtonRenderer(
          false,
          inSidebar ? t('settings.options.uiSettings.options.sortSidebarContents.removeFromSidebar') : t('settings.options.uiSettings.options.sortSidebarContents.addToSidebar'),
          inSidebar ? 'REMOVE' : 'ADD',
          {
            customAction: {
              action: 'ADD_OR_REMOVE_CHANNEL_TO_SIDEBAR',
              parameters: {
                browseId,
                title
              }
            }
          }
        )
      })
    }
  } catch (e) {
    console.error('An error occured while processing the JSON:', e);
  }

  return r;
}

const origParse = JSON.parse;
JSON.parse = function () {
  return processInnertube(origParse.apply(this, arguments));
};

// Fix playback issues. Set the flag on the object about to be sent instead of
// cloning the whole player request through parse+stringify (that doubled the
// allocation of every playback start).

// Typing a backup command into the search box restores settings (see utils/searchRestore.js).
function restoreFromSearch(query) {
  // Cheap prefix test first: this runs for every serialized request that has a query.
  if (query.length < 4 || (query.charAt(0) !== 't' && query.charAt(0) !== 'T')) return;
  try {
    const keyword = parseKeywordCommand(query);
    if (keyword) {
      const changed = keyword.remove ? removeKeyword(keyword.word) : addKeyword(keyword.word);
      if (changed) showToast('TizenTube', t(keyword.remove ? 'toasts.keywordUnblocked' : 'toasts.keywordBlocked', { word: keyword.word.trim().toLowerCase() }));
      return;
    }
    restoreFromQuery(query, {
      fetchText: (url) => window.fetch(url).then((r) => r.text()),
      notify: (ok, result) => showToast(
        t(ok ? 'toasts.settingsRestored.title' : 'toasts.settingsRestoreFailed.title'),
        ok ? t('toasts.settingsRestored.subtitle', { count: result.applied.length }) : t('toasts.settingsRestoreFailed.subtitle')
      )
    });
  } catch (err) {
    console.warn('Search restore failed:', err);
  }
}

const origStringify = JSON.stringify;
JSON.stringify = function (value, replacer, space) {
  if (typeof value?.query === 'string') restoreFromSearch(value.query);
  const ctx = value?.playbackContext?.contentPlaybackContext;
  if (ctx && !ctx.isInlinePlaybackNoAd) {
    try {
      ctx.isInlinePlaybackNoAd = true;
    } catch {
      const patched = Object.assign({}, value, {
        playbackContext: Object.assign({}, value.playbackContext, {
          contentPlaybackContext: Object.assign({}, ctx, { isInlinePlaybackNoAd: true })
        })
      });
      return origStringify.call(this, patched, replacer, space);
    }
  }
  return origStringify.call(this, value, replacer, space);
};

window.JSON.stringify = JSON.stringify;

// Patch JSON.parse to use the custom one
window.JSON.parse = JSON.parse;

// YouTube may keep its own reference to JSON in window._yttv, and that object can be
// populated after this script runs (or get its parse restored), which would let ad
// responses bypass the filter until the app is restarted. Re-apply the patch for a while.
const jsonHolders = []; // the entries of window._yttv that have a JSON object
function patchYttvJson(all) {
  if (all) {
    for (const key in window._yttv) {
      const entry = window._yttv[key];
      if (entry && entry.JSON && entry.JSON.parse && jsonHolders.indexOf(entry) === -1) jsonHolders.push(entry);
    }
  }
  for (const entry of jsonHolders) {
    if (entry.JSON && entry.JSON.parse && entry.JSON.parse !== JSON.parse) entry.JSON.parse = JSON.parse;
  }
}
patchYttvJson(true);
let yttvPatchRuns = 0;
const yttvPatchTimer = setInterval(() => {
  // Looking through all of its thousands of entries takes a TV several milliseconds: every second while YouTube starts,
  // then every five, and in between only the ones that were found.
  yttvPatchRuns++;
  patchYttvJson(yttvPatchRuns <= 10 || yttvPatchRuns % 5 === 0);
  if (yttvPatchRuns >= 60) clearInterval(yttvPatchTimer);
}, 1000);

// fetch().json() uses the native parser and skips JSON.parse. Run the same filter on
// the object it already built. Reading text() first would keep a second multi-megabyte
// string alive next to the object, which is enough to OOM a 1 GB TV on /player.
const INNERTUBE_JSON = /\/youtubei\/v1\/(player|browse|next|search|reel|guide|get_watch)\b/;
if (window.Response?.prototype?.json) {
  const origResponseJson = window.Response.prototype.json;
  window.Response.prototype.json = function () {
    const parsed = origResponseJson.apply(this, arguments);
    if (typeof this.url === 'string' && INNERTUBE_JSON.test(this.url)) {
      return parsed.then(processInnertube);
    }
    return parsed;
  };
}


function isShortItem(item) {
  return item?.tileRenderer?.tvhtml5ShelfRendererType === 'TVHTML5_TILE_RENDERER_TYPE_SHORTS'
    || item?.lockupViewModel?.contentType === 'LOCKUP_CONTENT_TYPE_SHORT'
    || !!item?.tileRenderer?.onSelectCommand?.reelWatchEndpoint;
}

// Shorts can be allowed everywhere except the home page.
function shortsAllowed() {
  return configRead('enableShorts') && !(configRead('hideShortsOnHome') && isHomeHash(window.location?.hash));
}

// Grid views (Subscriptions, channel pages) also carry Shorts, not just shelves.
function filterGridItems(items) {
  const visible = hideVideo(items);
  if (!Array.isArray(visible) || shortsAllowed()) return visible;
  return visible.filter((item) => !isShortItem(item));
}

// The per-tile pipeline shared by shelves and row continuations.
function processTiles(items, shouldAddPreviews = true) {
  deArrowify(items);
  hqify(items);
  addLongPress(items);
  if (shouldAddPreviews) addPreviews(items);
  return hideVideo(items);
}

function processShelves(shelves, shouldAddPreviews = true) {
  const allowShorts = shortsAllowed();
  const disableEnlarge = configRead('disableEnlargingThumbnails');
  const shrinkThumbs = configRead('enableShrinkingThumbnails');
  // Iterate a copy: removing a shelf below would otherwise skip the one after it.
  for (const shelve of shelves.slice()) {
    if (shelve.shelfRenderer) {
      if (!shelve.shelfRenderer.tvhtml5Style) shelve.shelfRenderer.tvhtml5Style = {};
      if (!shelve.shelfRenderer.tvhtml5Style.effects) shelve.shelfRenderer.tvhtml5Style.effects = {};
      if (disableEnlarge) shelve.shelfRenderer.tvhtml5Style.effects.enlarge = false;
      if (shrinkThumbs) shelve.shelfRenderer.tvhtml5Style.effects.shrink = true;
      if (!shelve.shelfRenderer.content?.horizontalListRenderer?.items) continue;
      const row = shelve.shelfRenderer.content.horizontalListRenderer;
      const hadItems = Array.isArray(row.items) && row.items.length > 0;
      row.items = processTiles(row.items, shouldAddPreviews);
      // A row whose videos were all hidden would show an empty titled shelf.
      if (hadItems && Array.isArray(row.items) && row.items.length === 0) {
        shelves.splice(shelves.indexOf(shelve), 1);
        continue;
      }
      if (!allowShorts) {
        if (shelve.shelfRenderer.tvhtml5ShelfRendererType === 'TVHTML5_SHELF_RENDERER_TYPE_SHORTS') {
          shelves.splice(shelves.indexOf(shelve), 1);
          continue;
        }
        shelve.shelfRenderer.content.horizontalListRenderer.items =
          shelve.shelfRenderer.content.horizontalListRenderer.items.filter((item) => !isShortItem(item));
      }
    }
  }
}

function addPreviews(items) {
  if (!configRead('enablePreviews')) return;
  const limits = previewLimits();
  if (!limits) return;
  for (const item of items) {
    if (item?.tileRenderer) {
      if (item.tileRenderer?.onFocusCommand?.playbackEndpoint) continue;
      if (item.tileRenderer?.onFocusCommand?.commandExecutorCommand) continue;
      const watchEndpoint = item.tileRenderer.onSelectCommand;
      // Only videos can be previewed; a tile without a watch endpoint must not abort the whole response.
      if (!watchEndpoint?.watchEndpoint) continue;
      const copiedEndpoint = cloneJSON(watchEndpoint);
      item.tileRenderer.onFocusCommand = {
        startInlinePlaybackCommand: {
          blockAdoption: true,
          caption: false,
          delayMs: limits.delayMs,
          durationMs: limits.durationMs,
          muted: limits.muted,
          restartPlaybackBeforeSeconds: 10,
          resumeVideo: true,
          playbackEndpoint: copiedEndpoint
        }
      };
    }
  }
}

function deArrowify(items) {
  // Iterate a copy: removing an ad slot below would otherwise skip the tile after it.
  for (const item of items.slice()) {
    if (item?.adSlotRenderer) {
      const index = items.indexOf(item);
      items.splice(index, 1);
      continue;
    }
    if (!item.tileRenderer && item?.lockupViewModel?.contentType !== 'LOCKUP_CONTENT_TYPE_VIDEO') continue;
    deArrowItem(item);
  }
}


function hqify(items) {
  for (const item of items) {
    if (!item?.tileRenderer && !item?.lockupViewModel) continue;
    if (item?.tileRenderer?.style !== 'TILE_STYLE_YTLR_DEFAULT' && item?.lockupViewModel?.contentType !== 'LOCKUP_CONTENT_TYPE_VIDEO') continue;
    if (configRead('enableHqThumbnails')) {
      if (!item?.tileRenderer?.onSelectCommand?.watchEndpoint?.videoId && !item?.lockupViewModel?.contentId) continue;
      if (!item?.tileRenderer?.header?.tileHeaderRenderer?.thumbnail?.thumbnails?.[0]?.url && !item?.lockupViewModel?.contentImage?.thumbnailViewModel?.image?.sources?.[0]?.url) continue;
      const videoID = item.tileRenderer ? item.tileRenderer.onSelectCommand.watchEndpoint.videoId : item.lockupViewModel.contentId;
      const queryArgs = item.tileRenderer ? item.tileRenderer.header.tileHeaderRenderer.thumbnail.thumbnails[0].url.split('?')[1] : item.lockupViewModel.contentImage.thumbnailViewModel.image.sources[0].url.split('?')[1];
      item.tileRenderer ? item.tileRenderer.header.tileHeaderRenderer.thumbnail.thumbnails = [
        {
          url: `https://i.ytimg.com/vi/${videoID}/sddefault.jpg${queryArgs ? `?${queryArgs}` : ''}`,
          width: 640,
          height: 480
        }
      ] : item.lockupViewModel.contentImage.thumbnailViewModel.image.sources = [
        {
          url: `https://i.ytimg.com/vi/${videoID}/sddefault.jpg${queryArgs ? `?${queryArgs}` : ''}`,
          width: 640,
          height: 480
        }
      ];
    }
  }
}

function addLongPress(items) {
  for (const item of items) {
    if (!item?.tileRenderer && !item?.lockupViewModel) continue;
    if (item?.tileRenderer?.style !== 'TILE_STYLE_YTLR_DEFAULT' && !/^LOCKUP_CONTENT_TYPE_(VIDEO|SHORT)$/.test(item?.lockupViewModel?.contentType ?? '')) continue;
    if (item?.tileRenderer?.onLongPressCommand?.showMenuCommand?.menu?.menuRenderer?.items
      || item?.lockupViewModel?.rendererContext?.commandContext?.onLongPress?.innertubeCommand?.showMenuCommand?.menu?.menuRenderer?.items) {
      const copiedItem = copyItem(item);
      const button = MenuServiceItemRenderer(t('videoMenu.addToQueue'), {
        clickTrackingParams: null,
        playlistEditEndpoint: {
          customAction: {
            action: 'ADD_TO_QUEUE',
            parameters: copiedItem
          }
        }
      })
      const menuItems = item.tileRenderer ? item.tileRenderer.onLongPressCommand.showMenuCommand.menu.menuRenderer.items
        : item.lockupViewModel.rendererContext.commandContext.onLongPress.innertubeCommand.showMenuCommand.menu.menuRenderer.items;
      menuItems.push(button);
      addFeedbackMenuItems(item, menuItems);
      continue;
    }
    if (!configRead('enableLongPress')) continue;
    if (!item.tileRenderer?.metadata?.tileMetadataRenderer && !item.lockupViewModel?.metadata?.lockupMetadataViewModel) continue;
    if (!item.tileRenderer?.header?.tileHeaderRenderer?.thumbnail?.thumbnails &&
      !item.lockupViewModel?.contentImage?.thumbnailViewModel?.image?.sources) continue;
    if (!item?.tileRenderer?.onSelectCommand?.watchEndpoint &&
      !item?.lockupViewModel?.rendererContext?.commandContext?.onTap?.innertubeCommand?.watchEndpoint) continue;
    const copiedItem = copyItem(item);
    const subtitleNode = copiedItem?.tileRenderer ? copiedItem.tileRenderer.metadata?.tileMetadataRenderer?.lines?.[0]?.lineRenderer?.items?.[0]?.lineItemRenderer?.text :
      copiedItem.lockupViewModel.metadata?.lockupMetadataViewModel?.metadata?.contentMetadataViewModel?.metadataRows?.[0]?.metadataParts?.[0]?.text?.content
    ;
    if (!subtitleNode) continue;
    const subtitle = subtitleNode;
    const data = longPressData({
      videoId: copiedItem?.tileRenderer?.contentId || copiedItem?.lockupViewModel?.contentId,
      thumbnails: copiedItem?.tileRenderer?.header?.tileHeaderRenderer?.thumbnail?.thumbnails || copiedItem?.lockupViewModel?.contentImage?.thumbnailViewModel?.image?.sources,
      title: copiedItem?.tileRenderer?.metadata?.tileMetadataRenderer?.title?.simpleText || copiedItem?.lockupViewModel?.metadata?.lockupMetadataViewModel?.title?.content,
      subtitle: subtitle.length && subtitle.length > 0 ? subtitle : subtitle.runs ? subtitle.runs[0].text : subtitle.simpleText,
      watchEndpointData: copiedItem?.tileRenderer?.onSelectCommand?.watchEndpoint || copiedItem?.lockupViewModel?.rendererContext?.commandContext?.onTap?.innertubeCommand?.watchEndpoint,
      item: copiedItem
    });
    addFeedbackMenuItems(item, data.showMenuCommand.menu.menuRenderer.items);
    item.tileRenderer ? item.tileRenderer.onLongPressCommand = data
    : item.lockupViewModel.rendererContext.commandContext.onLongPress = {
      innertubeCommand: data
    };
  }
}

// The queue as shown under the player: its long-press menu takes a video out instead of adding it again.
function queueTiles(videos) {
  const tiles = videos.map((video) => copyItem(video));
  addLongPress(tiles);
  for (const tile of tiles) {
    const command = originalLongPress(tile);
    for (const entry of (command?.innertubeCommand ?? command)?.showMenuCommand?.menu?.menuRenderer?.items ?? []) {
      const service = entry?.menuServiceItemRenderer;
      if (service?.serviceEndpoint?.playlistEditEndpoint?.customAction?.action !== 'ADD_TO_QUEUE') continue;
      entry.menuServiceItemRenderer = MenuServiceItemRenderer(t('videoMenu.removeFromQueue'), {
        clickTrackingParams: null,
        playlistEditEndpoint: { customAction: { action: 'REMOVE_FROM_QUEUE', parameters: { videoId: getVideoId(tile) } } }
      }).menuServiceItemRenderer;
    }
  }
  return tiles;
}

// YouTube moved the "Not interested" and "Don't recommend channel" items out of the
// long press menu into an engagement panel (panelId + params) that has to be fetched
// via /youtubei/v1/get_panel before the feedback tokens can be used. If the item
// carries such a panel reference and the menu doesn't already contain feedback items,
// add them back. The actual token fetching / feedback sending happens on click via
// the NOT_INTERESTED / DONT_RECOMMEND_CHANNEL custom actions (see resolveCommand.js).
function originalLongPress(item) {
  return item?.tileRenderer
    ? item.tileRenderer.onLongPressCommand
    : item?.lockupViewModel?.rendererContext?.commandContext?.onLongPress;
}

function getFeedbackPanel(item) {
  const onLongPress = originalLongPress(item);
  const endpoint = onLongPress?.showEngagementPanelEndpoint
    ?? onLongPress?.innertubeCommand?.showEngagementPanelEndpoint;
  if (endpoint?.identifier?.tag && endpoint?.globalConfiguration?.params) {
    return {
      panelId: endpoint.identifier.tag,
      params: endpoint.globalConfiguration.params
    };
  }
  return null;
}

function addFeedbackMenuItems(item, menuItems) {
  const hasBlockItem = menuItems?.some((menuItem) =>
    menuItem?.menuServiceItemRenderer?.serviceEndpoint?.playlistEditEndpoint?.customAction?.action === 'BLOCK_CHANNEL');
  if (hasBlockItem) return;
  const panel = getFeedbackPanel(item);
  const channel = getChannelInfo(item);
  if (!menuHasFeedbackItems(menuItems)) {
    for (const feedbackItem of feedbackMenuItems(panel, getVideoId(item), channel)) {
      menuItems.push(feedbackItem);
    }
  }
  if (configRead('longPressExtras')) {
    // On the History page the tile's own menu holds the "remove from history" token.
    const historyToken = /FEhistory/i.test(window.location?.hash ?? '') ? findFeedbackToken(originalLongPress(item)) : null;
    if (historyToken) {
      menuItems.push(MenuServiceItemRenderer(t('videoMenu.removeFromHistory'), {
        clickTrackingParams: null,
        playlistEditEndpoint: { customAction: { action: 'REMOVE_FROM_HISTORY', parameters: { token: historyToken } } }
      }));
    }
    for (const extra of longPressExtras({ videoId: getVideoId(item), item: copyItem(item), channel })) {
      menuItems.push(MenuServiceItemRenderer(t(extra.label), {
        clickTrackingParams: null,
        playlistEditEndpoint: { customAction: { action: extra.action, parameters: extra.parameters } }
      }));
    }
  }
  if (channel) {
    menuItems.push(MenuServiceItemRenderer(t('videoMenu.blockChannel'), {
      clickTrackingParams: null,
      playlistEditEndpoint: {
        customAction: {
          action: 'BLOCK_CHANNEL',
          parameters: channel
        }
      }
    }));
  }
}

function menuHasFeedbackItems(menuItems) {
  // Only look at the endpoints of the menu items themselves, not their
  // parameters (which may embed a full copy of the video item).
  return menuItems?.some((menuItem) =>
    !!findFeedbackToken(menuItem?.menuServiceItemRenderer?.serviceEndpoint)
      || !!findFeedbackToken(menuItem?.menuNavigationItemRenderer?.navigationEndpoint));
}

function feedbackMenuItems(panel, videoId, channel) {
  return [
    MenuServiceItemRenderer(t('videoMenu.notInterested'), {
      clickTrackingParams: null,
      playlistEditEndpoint: {
        customAction: {
          action: 'NOT_INTERESTED',
          parameters: { panel, videoId }
        }
      }
    }),
    MenuServiceItemRenderer(t('videoMenu.dontRecommendChannel'), {
      clickTrackingParams: null,
      playlistEditEndpoint: {
        customAction: {
          action: 'DONT_RECOMMEND_CHANNEL',
          parameters: { panel, channel }
        }
      }
    })
  ];
}

// A video counts as completely watched from this progress. YouTube shows the bar up to the last seconds and
// credits, so exactly 100 would almost never match; partly watched videos stay visible.
const FULLY_WATCHED_PERCENT = 95;

// Watched percentage of a tile (old tileRenderer or newer lockupViewModel layout); 0 when it has no progress bar.
function watchedPercent(item) {
  const resume = item?.tileRenderer?.header?.tileHeaderRenderer?.thumbnailOverlays
    ?.find((overlay) => overlay?.thumbnailOverlayResumePlaybackRenderer)?.thumbnailOverlayResumePlaybackRenderer;
  const bar = item?.lockupViewModel?.contentImage?.thumbnailViewModel?.overlays
    ?.find((overlay) => overlay?.thumbnailBottomOverlayViewModel?.progressBar)
    ?.thumbnailBottomOverlayViewModel?.progressBar?.thumbnailOverlayProgressBarViewModel;
  const percent = Number(resume?.percentDurationWatched ?? bar?.startPercent);
  return percent > 0 ? percent : 0;
}

// Blocked channels, hidden videos, hidden video types and (when enabled) completely watched videos.
function hideVideo(items) {
  const visible = removeByType(removeBlocked(items), {
    hideLive: configRead('hideLiveVideos'),
    hideShort: configRead('hideShortVideos'),
  });
  if (!Array.isArray(visible) || !configRead('enableHideWatchedVideos')) return visible;
  return visible.filter((item) => watchedPercent(item) < FULLY_WATCHED_PERCENT);
}

// Keys that never contain an ad slot. A browse response is mostly tracking,
// thumbnails and commands; walking those on every parse is what stalls the UI.
const AD_WALK_SKIP = {
  responseContext: 1,
  playbackTracking: 1,
  captions: 1,
  storyboards: 1,
  videoDetails: 1,
  microformat: 1,
  playerConfig: 1,
  streamingData: 1,
  attestation: 1,
  frameworkUpdates: 1,
  trackingParams: 1,
  clickTrackingParams: 1,
  thumbnail: 1,
  thumbnails: 1,
  navigationEndpoint: 1,
  onSelectCommand: 1,
  onLongPressCommand: 1,
  loggingDirectives: 1,
  menu: 1,
  playbackEndpoint: 1,
  watchEndpoint: 1,
  browseEndpoint: 1,
  commandMetadata: 1,
  webCommandMetadata: 1
};

function stripAdSlots(node, depth = 0) {
  if (!node || typeof node !== 'object' || depth > 32) return;
  if (Array.isArray(node)) {
    for (let i = node.length - 1; i >= 0; i--) {
      if (node[i]?.adSlotRenderer) node.splice(i, 1);
      else stripAdSlots(node[i], depth + 1);
    }
    return;
  }
  for (const key in node) {
    if (AD_WALK_SKIP[key]) continue;
    const child = node[key];
    if (child && typeof child === 'object') stripAdSlots(child, depth + 1);
  }
}

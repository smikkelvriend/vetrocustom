import { recommendedForNewInstall } from './utils/recommendedDefaults.js';
import { getDeviceBudget } from './utils/deviceBudget.js';

// Captured before any module patches JSON.parse; patched parsers call configRead(), so cloning defaults with the patched one recurses forever.
const nativeJSONParse = JSON.parse;
const CONFIG_KEY = 'ytaf-configuration';
export const defaultConfig = {
  language: 'auto',
  enableVersionCheck: false, // vetrocustom: updates come through Vetro
  lastVersionCheck: 0,
  lastUpdateCheck: 0,
  skipUpdateVersion: '',
  newDesign: true, // the redesigned look (features/newDesign.js); off = YouTube's original TV design
  designStyle: 'spotlight', // which of the designs in ui/designs.js
  designAccent: 'auto', // 'auto' = the design's own colour, else one of ACCENTS in ui/designs.js
  nightDesign: 'off', // from this hour ('20'-'23') until 7:00 the Night design is used
  enableAdBlock: true,
  enableSponsorBlock: true,
  enableSponsorBlockToasts: true,
  sponsorBlockManualSkips: ['intro', 'outro', 'filler'],
  enableSponsorBlockSponsor: true,
  enableSponsorBlockIntro: true,
  enableSponsorBlockOutro: true,
  enableSponsorBlockInteraction: true,
  enableSponsorBlockSelfPromo: true,
  enableSponsorBlockPreview: true,
  enableSponsorBlockMusicOfftopic: true,
  enableSponsorBlockFiller: false,
  enableSponsorBlockHighlight: true,
  videoSpeed: 1,
  resetSpeedEachVideo: false,
  preferredVideoQuality: 'auto',
  enableDeArrow: true,
  enableDeArrowThumbnails: false,
  focusContainerColor: '#0f0f0f',
  routeColor: '#0f0f0f',
  progressBarColor: '',
  trueBlackBackground: false,
  rememberSpeedPerChannel: false,
  channelSpeeds: {},
  sponsorBlockMinSegmentSeconds: 0,
  enableFixedUI: (window.h5vcc) ? false : true,
  enableHqThumbnails: false,
  enableLongPress: true,
  enableShorts: true,
  showSidebarRefresh: false,
  pinHash: '',
  autoRemoveWatchLater: false,
  captionAutoSelect: false,
  captionLanguages: [],
  captionAllowAuto: true,
  captionTranslateFallback: false,
  captionOffWhenNative: false,
  captionSkipMusic: false,
  captionSkipShorts: false,
  dontCheckUpdateUntil: 0,
  enableWhoIsWatchingMenu: false,
  permanentlyEnableWhoIsWatchingMenu: false,
  enableWhosWatchingMenuOnAppExit: false,
  enableShowUserLanguage: true,
  enableShowOtherLanguages: false,
  enableCaptionStylePersistence: true,
  captionStyleSettings: null,
  captionRawKeyBackups: {},
  showWelcomeToast: true,
  enablePreviousNextButtons: true,
  enableSuperThanksButton: false,
  enableAIAskButton: false,
  enableSpeedControlsButton: true,
  enablePatchingVideoPlayer: true,
  enableMPButton: true,
  enableSwapMPWithPIP: false,
  enablePreviews: true,
  enableHideWatchedVideos: false,
  longPressExtras: false,
  hideShortsOnHome: false,
  pauseWhenHidden: false,
  resumeLocally: false,
  resumePositions: {},
  speedCycleKey: false,
  seekButtonSeconds: 0,
  enablePlayerBlockChannel: false,
  hideLiveVideos: false,
  hideShortVideos: false,
  enableHideEndScreenCards: false,
  enableYouThereRenderer: true,
  lastAnnouncementCheck: 0,
  enableScreenDimming: false,
  dimmingTimeout: 60,
  dimmingOpacity: 0.5,
  enablePaidPromotionOverlay: true,
  speedSettingsIncrement: 0.25,
  // The settings menu and adblock.js use `preferredVideoCodec`; without this default it read as undefined.
  preferredVideoCodec: 'any',
  videoPreferredCodec: 'any',
  preferredAudioCodec: 'any',
  preferredAudioQuality: 'auto',
  originalAudio: false,
  maxVideoResolution: 'auto',
  formatPriority: 'codec',
  preferHighFrameRate: false,
  launchToOnStartup: null,
  reloadHomeOnStartup: true,
  disabledSidebarContents: [],
  sidebarContentsOrder: [],
  disableChannelsOnSidebar: false,
  enableUpdater: true,
  autoFrameRate: false,
  autoFrameRatePauseVideoFor: 0,
  enableSigninReminder: false,
  sortSubscriptionsByAlphabet: false,
  enableClock: false,
  isClock12HourFormat: false,
  clockShowSeconds: false,
  clockHideWhenVideoPlaying: false,
  clockBurnInShift: true,
  hideYouTubeLogo: false,
  sleepTimerMinutes: 0,
  disableEnlargingThumbnails: false,
  enableShrinkingThumbnails: false,
  hideRelatedVideosPlayer: false,
  blockedChannels: [],
  blockedChannelNames: {},
  blockedKeywords: [],
  hiddenVideos: [],
};

let localConfig;

try {
  localConfig = JSON.parse(window.localStorage[CONFIG_KEY]);
} catch (err) {
  console.warn('Config read failed:', err);
}

// Valid JSON such as "null", a number or an array would otherwise break every configRead.
if (!localConfig || typeof localConfig !== 'object' || Array.isArray(localConfig)) {
  localConfig = {};
}

// Keys the first-run preset changed on this TV, so the welcome message can say so.
export const appliedRecommendations = [];

// This TV has no settings of TizenTube yet: a new installation (utils/settingsCopy.js looks for a copy at Vetro then).
export const isNewInstall = window.localStorage[CONFIG_KEY] === undefined;

// Only a brand-new install has no stored settings at all; anyone who has used the app keeps their own.
if (isNewInstall) {
  try {
    const recommended = recommendedForNewInstall(getDeviceBudget());
    for (const key of Object.keys(recommended)) {
      localConfig[key] = recommended[key];
      appliedRecommendations.push(key);
    }
    if (appliedRecommendations.length) window.localStorage[CONFIG_KEY] = JSON.stringify(localConfig);
  } catch (err) {
    console.warn('First-run preset skipped:', err);
  }
}

// Deep-clones plain JSON data without going through patched JSON.parse hooks.
export function cloneJSON(value) {
  return nativeJSONParse(JSON.stringify(value));
}

export function configRead(key) {
  if (localConfig[key] === undefined) {
    console.warn('Populating key', key, 'with default value', defaultConfig[key]);
    const fallback = defaultConfig[key];
    localConfig[key] = typeof fallback === 'object' && fallback !== null ? nativeJSONParse(JSON.stringify(fallback)) : fallback;
  }

  return localConfig[key];
}

// False: never asked for or changed, so it has its default value.
export function configHas(key) {
  return localConfig[key] !== undefined;
}

export function configWrite(key, value) {
  console.info('Setting key', key);
  localConfig[key] = value;
  window.localStorage[CONFIG_KEY] = JSON.stringify(localConfig);
  configChangeEmitter.dispatchEvent(new CustomEvent('configChange', { detail: { key, value } }));
}

export const configChangeEmitter = {
  listeners: {},
  addEventListener(type, callback) {
    if (!this.listeners[type]) this.listeners[type] = [];
    this.listeners[type].push(callback);
  },
  removeEventListener(type, callback) {
    if (!this.listeners[type]) return;
    this.listeners[type] = this.listeners[type].filter(cb => cb !== callback);
  },
  dispatchEvent(event) {
    const type = event.type;
    if (!this.listeners[type]) return;
    this.listeners[type].forEach(cb => {
      try {
        cb.call(this, event)
      } catch {}
    });
  }
};

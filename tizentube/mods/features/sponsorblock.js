import sha256 from '../tiny-sha256.js';
import { configRead } from '../config.js';
import { showToast } from '../ui/ytUI.js';
import { t } from '../translations/t.js';
import { filterShortSegments, nextSkip, watchedVideoId } from '../utils/sponsorSegments.js';

// Copied from https://github.com/ajayyy/SponsorBlock/blob/da1a535de784540ee10166a75a3eb8537073838c/src/config.ts#L113-L134
const barTypes = {
  sponsor: {
    color: '#00d400',
    opacity: '0.7',
    name: t('sponsorblock.segments.sponsor') || 'sponsored segment'
  },
  intro: {
    color: '#00ffff',
    opacity: '0.7',
    name: t('sponsorblock.segments.intro') || 'intro'
  },
  outro: {
    color: '#0202ed',
    opacity: '0.7',
    name: t('sponsorblock.segments.outro') || 'outro'
  },
  interaction: {
    color: '#cc00ff',
    opacity: '0.7',
    name: t('sponsorblock.segments.interaction') || 'interaction reminder'
  },
  selfpromo: {
    color: '#ffff00',
    opacity: '0.7',
    name: t('sponsorblock.segments.selfpromo') || 'self-promotion'
  },
  preview: {
    color: '#008fd6',
    opacity: '0.7',
    name: t('sponsorblock.segments.preview') || 'recap or preview'
  },
  filler: {
    color: "#7300FF",
    opacity: "0.9",
    name: t('sponsorblock.segments.filler') || 'tangents'
  },
  music_offtopic: {
    color: '#ff9900',
    opacity: '0.7',
    name: t('sponsorblock.segments.music_offtopic') || 'non-music part'
  },
  poi_highlight: {
    color: '#9b044c',
    opacity: '0.7',
    name: t('sponsorblock.segments.poi_highlight') || 'highlight'
  }
};

const sponsorblockAPI = 'https://sponsor.ajay.app/api';

class SponsorBlockHandler {
  video = null;
  active = true;

  attachVideoTimeout = null;
  nextSkipTimeout = null;
  sliderInterval = null;

  observer = null;
  overlayTimeout = null;
  overlayHidden = false;
  scheduleSkipHandler = null;
  durationChangeHandler = null;
  segments = null;
  allSegments = null;
  skippableCategories = [];
  manualSkippableCategories = [];
  skippedCategories = new Map();
  // Until the first look at the time: the video may have started inside a segment before the segments arrived.
  firstLook = true;

  constructor(videoID) {
    this.videoID = videoID;
  }

  async init() {
    const videoHash = sha256(this.videoID).substring(0, 4);
    const categories = [
      'sponsor',
      'intro',
      'outro',
      'interaction',
      'selfpromo',
      'preview',
      'filler',
      'music_offtopic',
      'poi_highlight'
    ];
    const resp = await fetch(
      `${sponsorblockAPI}/skipSegments/${videoHash}?categories=${encodeURIComponent(
        JSON.stringify(categories)
      )}`
    );
    // The API answers 404 (plain text body) when a video has no segments.
    if (!resp.ok) {
      console.info(this.videoID, 'No segments found.');
      return;
    }
    const results = await resp.json();

    // The video may have changed while the request was in flight.
    if (!this.active) return;

    const result = Array.isArray(results) && results.find((v) => v.videoID === this.videoID);
    console.info(this.videoID, 'Got it:', result);

    if (!result || !result.segments || !result.segments.length) {
      console.info(this.videoID, 'No segments found.');
      return;
    }

    // Every segment is drawn on the progress bar; only the ones long enough are skipped.
    this.allSegments = result.segments.filter((s) => Array.isArray(s?.segment) && s.segment.length === 2);
    this.segments = filterShortSegments(this.allSegments, configRead('sponsorBlockMinSegmentSeconds'));
    this.manualSkippableCategories = configRead('sponsorBlockManualSkips');
    // The manual ones get a button in the player instead (features/adblock.js).
    this.skippableCategories = this.getSkippableCategories().filter((category) => !this.manualSkippableCategories.includes(category));

    this.scheduleSkipHandler = () => {
      this.placeOverlay();
      this.scheduleSkip();
    }
    this.durationChangeHandler = () => this.buildOverlay();

    this.attachVideo();
    this.buildOverlay();
  }

  getSkippableCategories() {
    const skippableCategories = [];
    if (configRead('enableSponsorBlockSponsor')) {
      skippableCategories.push('sponsor');
    }
    if (configRead('enableSponsorBlockIntro')) {
      skippableCategories.push('intro');
    }
    if (configRead('enableSponsorBlockOutro')) {
      skippableCategories.push('outro');
    }
    if (configRead('enableSponsorBlockInteraction')) {
      skippableCategories.push('interaction');
    }
    if (configRead('enableSponsorBlockSelfPromo')) {
      skippableCategories.push('selfpromo');
    }
    if (configRead('enableSponsorBlockPreview')) {
      skippableCategories.push('preview');
    }
    if (configRead('enableSponsorBlockFiller')) {
      skippableCategories.push('filler');
    }
    if (configRead('enableSponsorBlockMusicOfftopic')) {
      skippableCategories.push('music_offtopic');
    }
    return skippableCategories;
  }

  attachVideo() {
    clearTimeout(this.attachVideoTimeout);
    this.attachVideoTimeout = null;

    this.video = document.querySelector('video');
    if (!this.video) {
      console.info(this.videoID, 'No video yet...');
      this.attachVideoTimeout = setTimeout(() => this.attachVideo(), 100);
      return;
    }

    console.info(this.videoID, 'Video found, binding...');

    this.video.addEventListener('play', this.scheduleSkipHandler);
    this.video.addEventListener('pause', this.scheduleSkipHandler);
    this.video.addEventListener('timeupdate', this.scheduleSkipHandler);
    this.video.addEventListener('durationchange', this.durationChangeHandler);
  }

  buildOverlay() {
    if (!this.active || !this.allSegments || watchedVideoId(location.hash) !== this.videoID) return;

    if (this.segmentsoverlay) {
      console.info('Overlay already built');
      return;
    }

    if (!this.video || !this.video.duration) {
      console.info('No video duration yet');
      return;
    }

    const videoDuration = this.video.duration;
    const slider = document.querySelector('div[idomkey="slider"]');
    if (!slider) {
      clearTimeout(this.overlayTimeout);
      this.overlayTimeout = setTimeout(() => this.buildOverlay(), 250);
      return;
    }

    this.segmentsoverlay = document.createElement('div');

    this.segmentsoverlay.classList.add('ytLrProgressBarSlider', 'ytLrProgressBarSliderRectangularProgressBar');
    this.segmentsoverlay.style.setProperty('z-index', '10', 'important');
    this.segmentsoverlay.style.setProperty('background-color', 'rgba(0, 0, 0, 0)', 'important');
    this.segmentsoverlay.style.setProperty('width', '72rem', 'important');
    this.segmentsoverlay.style.setProperty('left', '4rem', 'important');
    const sliderRect = slider.getBoundingClientRect();
    if (!slider.classList.contains('ytLrProgressBarSlider')) {
      for (let i = 0; i < slider.classList.length; i++) {
        this.segmentsoverlay.classList.add(slider.classList[i]);
      }
      this.segmentsoverlay.style.setProperty('height', `${sliderRect.height}px`, 'important');
      this.segmentsoverlay.style.setProperty('bottom', `${sliderRect.bottom - sliderRect.top}px`, 'important');      
    }
    this.allSegments.forEach((segment) => {
      const [start, end] = segment.segment;
      const barType = barTypes[segment.category] || {
        color: 'blue',
        opacity: 0.7
      };

      const leftPercent = videoDuration ? (100.0 * start) / videoDuration : 0;
      const widthPercent = videoDuration ? (100.0 * (end - start)) / videoDuration : 0;

      const elm = document.createElement('div');
      elm.style.setProperty('background-color', barType.color, 'important');
      elm.style.setProperty('opacity', barType.opacity, 'important');
      elm.style.setProperty('height', '100%', 'important');
      elm.style.setProperty('width', `${segment.category === 'poi_highlight' ? 1 : widthPercent}%`, 'important');
      elm.style.setProperty('left', `${leftPercent}%`, 'important');
      elm.style.setProperty('position', 'absolute', 'important');
      console.info('Generated segment bar', segment.category);
      this.segmentsoverlay.appendChild(elm);
    });

    this.observer = new MutationObserver((mutations) => {
      for (let i = 0; i < mutations.length; i++) {
        const removed = mutations[i].removedNodes;
        if (!removed) continue;
        for (let j = 0; j < removed.length; j++) {
          if (removed[j] === this.segmentsoverlay) {
            this.slider.appendChild(this.segmentsoverlay);
          }
        }
      }
    });

    const progressBar = document.querySelector('ytlr-progress-bar');
    if (progressBar) {
      const syncOverlay = () => {
        // While seeking, YouTube marks the bar as not focusable too, but then it has the focus and is on screen:
        // that is exactly when the segments are needed.
        const hidden = progressBar.getAttribute('hybridnavfocusable') === 'false' && !progressBar.classList.contains('zylon-focus');
        this.overlayHidden = hidden;
        this.segmentsoverlay.style.setProperty('display', hidden ? 'none' : 'block', 'important');
        if (!hidden) this.placeOverlay();
      };
      this.progressObserver = new MutationObserver(syncOverlay);
      this.progressObserver.observe(progressBar, { attributes: true, attributeFilter: ['hybridnavfocusable', 'class'] });
      syncOverlay();
    }

    this.sliderInterval = setInterval(() => {
      this.slider = document.querySelector('ytlr-redux-connect-ytlr-progress-bar');
      if (this.slider) {
        clearInterval(this.sliderInterval);
        this.sliderInterval = null;
        this.observer.observe(this.slider, {
          childList: true
        });
        this.slider.appendChild(this.segmentsoverlay);
        this.alignOverlay();
      }
    }, 500);
  }

  // Four times a second during a video, and measuring makes the TV lay out the page: only while the bar is on screen.
  placeOverlay() {
    if (!this.segmentsoverlay || this.overlayHidden) return;
    const slider = document.querySelector('div[idomkey="slider"]');
    if (slider && !document.querySelector('div[idomkey="Metadata-Section"]')) {
      this.segmentsoverlay.style.setProperty('top', `${slider.getBoundingClientRect().top}px`, 'important');
    }
    this.alignOverlay();
  }

  // Follow the real bar, wherever the player (or the new design) puts it; 4rem/72rem is only the starting guess.
  alignOverlay() {
    const overlay = this.segmentsoverlay;
    const parent = overlay && overlay.parentNode;
    const slider = parent && document.querySelector('div[idomkey="slider"]');
    if (!slider || slider === overlay) return;
    const sliderRect = slider.getBoundingClientRect();
    const parentRect = parent.getBoundingClientRect();
    if (!(sliderRect.width > 0)) return;
    overlay.style.setProperty('left', `${Math.round(sliderRect.left - parentRect.left)}px`, 'important');
    overlay.style.setProperty('width', `${Math.round(sliderRect.width)}px`, 'important');
  }

  scheduleSkip() {
    clearTimeout(this.nextSkipTimeout);
    this.nextSkipTimeout = null;

    if (!this.active || this.video.paused) return;

    // Right after opening, the player can still hold the video before this one; on home it plays previews.
    if (!this.playerHasThisVideo()) return;
    const time = this.video.currentTime;
    const segment = nextSkip(this.segments, this.skippableCategories, time, this.firstLook);
    this.firstLook = false;
    if (!segment) return;

    const [start, end] = segment.segment;

    this.nextSkipTimeout = setTimeout(() => {
      if (this.video.paused) return;

      const skipName = barTypes[segment.category]?.name || segment.category;
      console.info(this.videoID, 'Skipping', segment);
      const wasSkippedBefore = this.skippedCategories.get(segment.UUID)
      if (wasSkippedBefore) {
        wasSkippedBefore.count++;
        wasSkippedBefore.lastSkipped = Date.now();
        this.skippedCategories.set(segment.UUID, wasSkippedBefore);

        if (wasSkippedBefore.lastSkipped - wasSkippedBefore.firstSkipped < 1000) {
          if (!wasSkippedBefore.hasShownToast) {
            if (configRead('enableSponsorBlockToasts')) {
              showToast('SponsorBlock', t('sponsorblock.toasts.notSkipping', { segment: skipName, count: wasSkippedBefore.count }));
            }
            wasSkippedBefore.hasShownToast = true;
            this.skippedCategories.set(segment.UUID, wasSkippedBefore);
          }
          return;
        }
      } else {
        this.skippedCategories.set(segment.UUID, {
          count: 1,
          firstSkipped: Date.now(),
          lastSkipped: Date.now(),
          hasShownToast: false
        });
      }
      if (configRead('enableSponsorBlockToasts')) {
        showToast('SponsorBlock', t('sponsorblock.toasts.skipping', { segment: skipName }));
      }
      if (this.video.duration - end < 1) {
        this.video.currentTime = end - 1;
      } else this.video.currentTime = end;
      this.scheduleSkip();
    }, Math.max(0, (start - time) * 1000 / (this.video.playbackRate || 1)));
  }

  playerHasThisVideo() {
    const id = document.querySelector('.html5-video-player')?.getVideoData?.()?.video_id;
    return !id || id === this.videoID;
  }

  destroy() {
    console.info(this.videoID, 'Destroying');

    this.active = false;

    if (this.nextSkipTimeout) {
      clearTimeout(this.nextSkipTimeout);
      this.nextSkipTimeout = null;
    }

    if (this.attachVideoTimeout) {
      clearTimeout(this.attachVideoTimeout);
      this.attachVideoTimeout = null;
    }

    this.removeOverlay();

    if (this.video) {
      this.video.removeEventListener('play', this.scheduleSkipHandler);
      this.video.removeEventListener('pause', this.scheduleSkipHandler);
      this.video.removeEventListener('timeupdate', this.scheduleSkipHandler);
      this.video.removeEventListener(
        'durationchange',
        this.durationChangeHandler
      );
    }

    this.skippedCategories.clear();
  }

  // The page of the video closes. The mini player can play it on, so only what was drawn goes.
  removeOverlay() {
    clearTimeout(this.overlayTimeout);
    this.overlayTimeout = null;

    if (this.sliderInterval) {
      clearInterval(this.sliderInterval);
      this.sliderInterval = null;
    }

    if (this.observer) {
      this.observer.disconnect();
      this.observer = null;
    }

    if (this.progressObserver) {
      this.progressObserver.disconnect();
      this.progressObserver = null;
    }

    if (this.segmentsoverlay) {
      this.segmentsoverlay.remove();
      this.segmentsoverlay = null;
    }
  }
}

// When this global variable was declared using let and two consecutive hashchange
// events were fired (due to bubbling? not sure...) the second call handled below
// would not see the value change from first call, and that would cause multiple
// SponsorBlockHandler initializations... This has been noticed on Chromium 38.
// This either reveals some bug in chromium/webpack/babel scope handling, or
// shows my lack of understanding of javascript. (or both)
window.sponsorblock = null;

window.addEventListener(
  'hashchange',
  () => {
    const videoID = watchedVideoId(location.hash);
    const current = window.sponsorblock;
    if (current && current.videoID === videoID) return current.buildOverlay();
    // Another page: nothing to ask the server for. The mini player plays the same video on, with its segments.
    if (!videoID) return current && current.removeOverlay();

    if (current) {
      try {
        current.destroy();
      } catch (err) {
        console.warn('window.sponsorblock.destroy() failed!', err);
      }
      window.sponsorblock = null;
    }

    if (configRead('enableSponsorBlock')) {
      window.sponsorblock = new SponsorBlockHandler(videoID);
      window.sponsorblock.init().catch((err) => {
        console.warn('SponsorBlock init failed:', err);
      });
    } else {
      console.info('SponsorBlock disabled, not loading');
    }
  },
  false
);

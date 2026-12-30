import { getComprehensiveLanguageList } from '../utils/captionLanguages.js';
import { configRead } from '../config.js';
import { showModal, buttonItem, overlayPanelItemListRenderer, scrollPaneRenderer, overlayMessageRenderer, QrCodeRenderer } from './ytUI.js';
import { qrDataUrl, targetSize } from '../utils/qr.js';
import { t } from '../translations/t.js';
import resolveCommand from '../resolveCommand.js';
import { LANGUAGES, nativeName } from '../translations/languages.js';
import { resolveLanguage, deviceLocale, cacheInfo, APP_VERSION } from '../translations/i18n.js';
import { orderSettings } from './settingsOrder.js';
import { MENUS, buildMenus, tag, chosenRow } from './settingsLayout.js';
import { currentStats } from '../features/speedLog.js';
import { speedLines } from '../utils/speedStats.js';
import { ACCENTS, DESIGNS, NIGHT_HOURS, designById } from './designs.js';

const qrcodes = {};

// [translation key, icon, endpoint] for each page the app can open on startup.
const LAUNCH_PAGES = [
    ['search', 'SEARCH', { searchEndpoint: { query: '' } }],
    ['home', 'WHAT_TO_WATCH', { browseEndpoint: { browseId: 'FEtopics' } }],
    ['sports', 'TROPHY', { browseEndpoint: { browseId: 'FEtopics_sports' } }],
    ['news', 'NEWS', { browseEndpoint: { browseId: 'FEtopics_news' } }],
    ['music', 'YOUTUBE_MUSIC', { browseEndpoint: { browseId: 'FEtopics_music' } }],
    ['podcasts', 'BROADCAST', { browseEndpoint: { browseId: 'FEtopics_podcasts' } }],
    ['moviesAndTv', 'CLAPPERBOARD', { browseEndpoint: { browseId: 'FEtopics_movies' } }],
    ['gaming', 'GAMING', { browseEndpoint: { browseId: 'FEtopics_gaming' } }],
    ['live', 'LIVE', { browseEndpoint: { browseId: 'FEtopics_live' } }],
    ['subscriptions', 'SUBSCRIPTIONS', { browseEndpoint: { browseId: 'FEsubscriptions' } }],
    ['library', 'TAB_LIBRARY', { browseEndpoint: { browseId: 'FElibrary' } }],
    ['more', 'TAB_MORE', { browseEndpoint: { browseId: 'FEtopics_more' } }],
];

// A "checked entries are blocked, uncheck to unblock" menu for a config array, or a short note when it is empty.
function blockedList(configKey, menuId, label) {
    const text = (part) => t(`settings.options.uiSettings.options.${configKey}.${part}`);
    const items = configRead(configKey);
    const title = text('title');
    const subtitle = text('subtitle');
    if (!items.length) {
        return {
            id: menuId,
            name: title,
            icon: 'NOT_INTERESTED',
            value: null,
            options: { title, subtitle, content: scrollPaneRenderer([overlayMessageRenderer(text('none'))]) }
        };
    }
    return {
        name: title,
        icon: 'NOT_INTERESTED',
        value: null,
        menuId,
        arrayToEdit: configKey,
        menuHeader: { title, subtitle },
        options: items.map((key) => ({ name: label(key), icon: 'NOT_INTERESTED', value: key }))
    };
}

// The language the setting resolves to right now ("Automatic" follows the TV/YouTube locale).
function activeLanguage() {
    return resolveLanguage(configRead('language'), deviceLocale());
}

function languageLabel() {
    const code = activeLanguage();
    return code === 'en' ? 'English' : nativeName(code);
}

function recacheSubtitle() {
    const code = activeLanguage();
    const info = code === 'en' ? null : cacheInfo(code);
    if (!info || !info.at) return t('settings.options.language.recache.never');
    return t('settings.options.language.recache.lastUpdated', { date: new Date(info.at).toLocaleDateString() });
}


function designsRow() {
    return {
        id: 'designs',
        name: t('newDesign.picker.title'),
        icon: 'TV',
        value: null,
        subtitle: t('newDesign.picker.row'),
        menuId: 'tt-designs',
        // Which row opens focused: the design in use.
        selectedIndex: configRead('newDesign') === false ? DESIGNS.length : DESIGNS.indexOf(designById(configRead('designStyle'))),
        menuHeader: { title: t('newDesign.picker.title'), subtitle: t('newDesign.picker.subtitle') },
        // features/designPicker.js shows a preview of the focused row next to this menu.
        options: DESIGNS.map(({ id }) => ({
            name: t(`newDesign.picker.${id}.name`),
            subtitle: t(`newDesign.picker.${id}.short`),
            icon: 'TV',
            writes: { newDesign: true, designStyle: id }
        })).concat({
            name: t('newDesign.picker.original.name'),
            subtitle: t('newDesign.picker.original.short'),
            icon: 'TV',
            writes: { newDesign: false }
        })
    };
}

// The red key opens the list of designs directly.
export function showDesigns() {
    const { options, selectedIndex, menuId, menuHeader } = designsRow();
    optionShow({ options, selectedIndex, menuId, menuHeader }, false);
}

export default function modernUI(update, parameters) {
    const hasInstaller = Boolean(window.h5vcc && window.h5vcc.tizentube);
    const runningVersion = hasInstaller ? window.h5vcc.tizentube.GetVersion() : APP_VERSION;
    const settings = [
        {
            id: 'support',
            name: t('settings.supportTT.title'),
            icon: 'MONEY_HEART',
            value: null,
            options: {
                title: t('settings.supportTT.title'),
                subtitle: t('settings.supportTT.subtitle'),
                content: scrollPaneRenderer([
                    overlayMessageRenderer(t('settings.supportTT.content.1')),
                    overlayMessageRenderer(t('settings.supportTT.content.2')),
                    overlayMessageRenderer(t('settings.supportTT.content.3')),
                    overlayMessageRenderer(t('settings.supportTT.content.4')),
                    overlayMessageRenderer(t('settings.supportTT.content.5')),
                    overlayMessageRenderer(t('settings.supportTT.content.6'))
                ])
            }
        },
        {
            id: 'about',
            name: t('settings.options.about.title'),
            icon: 'INFO',
            value: null,
            subtitle: t('settings.options.about.subtitle', { version: APP_VERSION }),
            options: {
                title: t('settings.options.about.title'),
                subtitle: t('settings.options.about.subtitle', { version: APP_VERSION }),
                content: scrollPaneRenderer([
                    overlayMessageRenderer(t('settings.options.about.fork')),
                    overlayMessageRenderer(t('settings.options.about.license')),
                    overlayMessageRenderer(t('settings.options.about.source')),
                    overlayMessageRenderer(t('settings.options.about.sponsor'))
                ])
            }
        },
        {
            id: 'links',
            name: t('settings.options.socialMedia.title'),
            icon: 'PRIVACY_UNLISTED',
            value: null,
            options: [
                {
                    name: 'GitHub',
                    link: 'https://github.com/whoisjayd/TizenTube',
                },
                {
                    name: t('settings.options.socialMedia.issues'),
                    link: 'https://github.com/whoisjayd/TizenTube/issues',
                },
                {
                    name: t('settings.options.socialMedia.githubSponsors'),
                    link: 'https://github.com/sponsors/whoisjayd',
                },
                {
                    name: t('settings.options.socialMedia.original'),
                    link: 'https://github.com/reisxd/TizenTube',
                }
            ].map((option) => {
                return {
                    name: option.name,
                    icon: 'OPEN_IN_NEW',
                    value: null,
                    options: {
                        title: option.name,
                        subtitle: option.link,
                        // Drawn when it is opened: the four codes together held up the first opening of the settings.
                        get content() {
                            if (!qrcodes[option.name]) {
                                qrcodes[option.name] = qrDataUrl(option.link, { level: 'M', size: targetSize(window.innerWidth, window.innerHeight) });
                            }
                            return overlayPanelItemListRenderer([
                                overlayMessageRenderer(t('settings.options.socialMedia.qrCodeScanMessage', { name: option.name })),
                                qrcodes[option.name] ? QrCodeRenderer(qrcodes[option.name]) : overlayMessageRenderer(option.link)
                            ]);
                        }
                    }
                }
            })
        },
        {
            id: 'language',
            name: t('settings.options.language.title'),
            icon: 'TRANSLATE',
            value: null,
            subtitle: t('settings.options.language.current', { name: languageLabel() }),
            menuId: 'tt-language',
            menuHeader: {
                title: t('settings.options.language.title'),
                subtitle: t('settings.options.language.subtitle')
            },
            options: [['auto', t('settings.options.language.auto')], ['en', 'English']]
                .concat(LANGUAGES.map(([code, name]) => [code, name]))
                .map(([code, name]) => ({ name, key: 'language', value: code }))
        },
        {
            id: 'recache',
            name: t('settings.options.language.recache.title'),
            icon: 'SYNC',
            value: null,
            subtitle: recacheSubtitle(),
            menuHeader: {
                title: t('settings.options.language.recache.title'),
                subtitle: t('settings.options.language.recache.subtitle')
            },
            options: [
                buttonItem(
                    { title: t('settings.options.language.recache.title') },
                    { icon: 'SYNC' },
                    [{ customAction: { action: 'RECACHE_LANGUAGE' } }]
                )
            ]
        },
        {
            id: 'design',
            name: t('settings.options.misc.options.newDesign'),
            subtitle: t('settings.options.misc.options.newDesignSubtitle'),
            icon: 'TV',
            value: 'newDesign'
        },
        designsRow(),
        {
            id: 'accent',
            name: t('newDesign.accent.title'),
            icon: 'TV',
            value: null,
            subtitle: t('newDesign.accent.row'),
            menuId: 'tt-design-accent',
            selectedIndex: ACCENTS.map((a) => a.id).indexOf(configRead('designAccent')) + 1,
            menuHeader: { title: t('newDesign.accent.title'), subtitle: t('newDesign.accent.subtitle') },
            options: ['auto'].concat(ACCENTS.map((a) => a.id)).map((id) => ({
                name: t(`newDesign.accent.${id}`),
                icon: 'TV',
                writes: { designAccent: id }
            }))
        },
        {
            id: 'night',
            name: t('newDesign.evening.title'),
            icon: 'SCHEDULE',
            value: null,
            subtitle: t('newDesign.evening.row'),
            menuId: 'tt-design-night',
            selectedIndex: NIGHT_HOURS.indexOf(configRead('nightDesign')) + 1,
            menuHeader: { title: t('newDesign.evening.title'), subtitle: t('newDesign.evening.subtitle') },
            options: ['off'].concat(NIGHT_HOURS).map((from) => ({
                name: from === 'off' ? t('newDesign.evening.off') : t('newDesign.evening.from', { hour: from }),
                icon: 'SCHEDULE',
                writes: { nightDesign: from }
            }))
        },
        {
            id: 'adblock',
            name: t('settings.options.adBlock'),
            icon: 'DOLLAR_SIGN',
            value: 'enableAdBlock'
        },
        {
            id: 'sponsorblock',
            name: t('settings.options.sponsorblock.title'),
            icon: 'MONEY_HAND',
            value: null,
            menuId: 'tt-sponsorblock-settings',
            menuHeader: {
                title: t('settings.options.sponsorblock.title'),
                subtitle: 'https://sponsor.ajay.app/'
            },
            options: [
                {
                    name: t('settings.options.sponsorblock.options.enableSB'),
                    icon: 'MONEY_HAND',
                    value: 'enableSponsorBlock'
                },
                {
                    name: t('settings.options.sponsorblock.options.manualSkip'),
                    icon: 'DOLLAR_SIGN',
                    value: null,
                    arrayToEdit: 'sponsorBlockManualSkips',
                    menuId: 'tt-sponsorblock-manual-segment-skip',
                    options: [
                        {
                            name: t('settings.options.sponsorblock.options.categories.sponsor'),
                            icon: 'MONEY_HEART',
                            value: 'sponsor'
                        },
                        {
                            name: t('settings.options.sponsorblock.options.categories.intro'),
                            icon: 'PLAY_CIRCLE',
                            value: 'intro'
                        },
                        {
                            name: t('settings.options.sponsorblock.options.categories.outro'),
                            value: 'outro'
                        },
                        {
                            name: t('settings.options.sponsorblock.options.categories.interaction'),
                            value: 'interaction'
                        },
                        {
                            name: t('settings.options.sponsorblock.options.categories.selfpromo'),
                            value: 'selfpromo'
                        },
                        {
                            name: t('settings.options.sponsorblock.options.categories.preview'),
                            value: 'preview'
                        },
                        {
                            name: t('settings.options.sponsorblock.options.categories.filler'),
                            value: 'filler'
                        },
                        {
                            name: t('settings.options.sponsorblock.options.categories.music_offtopic'),
                            value: 'music_offtopic'
                        }
                    ]
                },
                {
                    name: t('settings.options.sponsorblock.options.segments'),
                    icon: 'SETTINGS',
                    value: null,
                    menuId: 'tt-sponsorblock-segments',
                    options: [
                        {
                            name: t('settings.options.sponsorblock.options.categories.sponsor'),
                            icon: 'MONEY_HEART',
                            value: 'enableSponsorBlockSponsor'
                        },
                        {
                            name: t('settings.options.sponsorblock.options.categories.intro'),
                            icon: 'PLAY_CIRCLE',
                            value: 'enableSponsorBlockIntro'
                        },
                        {
                            name: t('settings.options.sponsorblock.options.categories.outro'),
                            value: 'enableSponsorBlockOutro'
                        },
                        {
                            name: t('settings.options.sponsorblock.options.categories.interaction'),
                            value: 'enableSponsorBlockInteraction'
                        },
                        {
                            name: t('settings.options.sponsorblock.options.categories.selfpromo'),
                            value: 'enableSponsorBlockSelfPromo'
                        },
                        {
                            name: t('settings.options.sponsorblock.options.categories.preview'),
                            value: 'enableSponsorBlockPreview'
                        },
                        {
                            name: t('settings.options.sponsorblock.options.categories.filler'),
                            value: 'enableSponsorBlockFiller'
                        },
                        {
                            name: t('settings.options.sponsorblock.options.categories.music_offtopic'),
                            value: 'enableSponsorBlockMusicOfftopic'
                        },
                        {
                            name: t('settings.options.sponsorblock.options.categories.highlights'),
                            icon: 'LOCATION_POINT',
                            value: 'enableSponsorBlockHighlight'
                        }
                    ]
                },
                {
                    name: t('settings.options.sponsorblock.options.showSBToasts'),
                    value: 'enableSponsorBlockToasts'
                },
                {
                    name: t('settings.options.sponsorblock.options.minSegmentLength.title'),
                    icon: 'TIMER',
                    value: null,
                    menuId: 'tt-sb-min-segment',
                    menuHeader: {
                        title: t('settings.options.sponsorblock.options.minSegmentLength.title'),
                        subtitle: t('settings.options.sponsorblock.options.minSegmentLength.subtitle')
                    },
                    options: [0, 1, 2, 3, 5, 10].map((seconds) => ({
                        name: seconds === 0
                            ? t('settings.options.sponsorblock.options.minSegmentLength.off')
                            : t('settings.options.time.seconds', { count: seconds }),
                        key: 'sponsorBlockMinSegmentSeconds',
                        value: seconds
                    }))
                }
            ]
        },
        {
            id: 'dearrow',
            name: t('settings.options.dearrow.title'),
            icon: 'VISIBILITY_OFF',
            value: null,
            menuHeader: {
                title: t('settings.options.dearrow.title'),
                subtitle: 'https://dearrow.ajay.app/'
            },
            options: [
                {
                    name: t('settings.options.dearrow.options.enableDA'),

                    icon: 'VISIBILITY_OFF',
                    value: 'enableDeArrow'
                },
                {
                    name: t('settings.options.dearrow.options.enableDAThumbnails'),
                    icon: 'TV',
                    value: 'enableDeArrowThumbnails'
                }
            ]
        },
        {
            id: 'misc',
            name: t('settings.options.misc.title'),
            icon: 'SETTINGS',
            value: null,
            options: [
                {
                    name: t('settings.options.misc.options.endScreenCards'),

                    icon: 'VISIBILITY_OFF',
                    value: 'enableHideEndScreenCards'
                },
                {
                    name: t('settings.options.misc.options.youThereRenderer'),
                    icon: 'HELP',
                    value: 'enableYouThereRenderer'
                },
                {
                    name: t('settings.options.misc.options.paidPromoOverlay'),
                    icon: 'MONEY_HAND',
                    value: 'enablePaidPromotionOverlay'
                },
                {
                    name: t('settings.options.misc.options.whosWatching.title'),
                    icon: 'ACCOUNT_CIRCLE',
                    menuId: 'tt-whos-watching-menu-settings',
                    value: null,
                    options: [
                        {
                            name: t('settings.options.misc.options.whosWatching.options.enableWW'),
                            value: 'enableWhoIsWatchingMenu'
                        },
                        {
                            name: t('settings.options.misc.options.whosWatching.options.permaEnableWW'),
                            value: 'permanentlyEnableWhoIsWatchingMenu'
                        },
                        {
                            name: t('settings.options.misc.options.whosWatching.options.enableWWOnExit'),
                            value: 'enableWhosWatchingMenuOnAppExit'
                        }
                    ]
                },
                {
                    name: t('settings.options.misc.options.fixUI'),
                    icon: 'STAR',
                    value: 'enableFixedUI'
                },
                {
                    name: t('settings.options.misc.options.hqThumbnails'),
                    icon: 'VIDEO_QUALITY',
                    value: 'enableHqThumbnails'
                },
                {
                    name: t('settings.options.misc.options.longPress'),
                    value: 'enableLongPress'
                },
                {
                    id: 'speed',
                    name: t('speed.title'),
                    subtitle: t('speed.subtitle'),
                    icon: 'TIMER',
                    value: null,
                    options: {
                        title: t('speed.title'),
                        subtitle: t('speed.note'),
                        content: scrollPaneRenderer(speedLines(currentStats(), t).map((line) => overlayMessageRenderer(line)))
                    }
                },
                tag(
                    'backup',
                    buttonItem(
                        { title: t('settings.options.backup.title'), subtitle: t('settings.options.backup.subtitle') },
                        { icon: 'SETTINGS' },
                        [{ customAction: { action: 'SHOW_SETTINGS_BACKUP' } }]
                    )
                ),
                tag(
                    'pinSet',
                    buttonItem(
                        { title: t('pin.set.title'), subtitle: t('pin.set.subtitle') },
                        { icon: 'LOCK' },
                        [{ customAction: { action: 'SET_PIN' } }]
                    )
                ),
                tag(
                    'pinRemove',
                    buttonItem(
                        { title: t('pin.remove.title'), subtitle: t('pin.remove.subtitle') },
                        { icon: 'LOCK_OPEN' },
                        [{ customAction: { action: 'REMOVE_PIN' } }]
                    )
                ),
                {
                    name: t('settings.options.misc.options.shorts'),
                    icon: 'YOUTUBE_SHORTS_FILL_24',
                    value: 'enableShorts'
                },
                {
                    name: t('settings.options.misc.options.videoPreviews'),
                    value: 'enablePreviews'
                },
                {
                    name: t('settings.options.misc.options.hideYouTubeLogo'),
                    icon: 'VISIBILITY_OFF',
                    value: 'hideYouTubeLogo'
                },
                {
                    name: t('settings.options.misc.options.sleepTimer.title'),
                    icon: 'TIMER',
                    value: null,
                    menuId: 'tt-sleep-timer',
                    menuHeader: {
                        title: t('settings.options.misc.options.sleepTimer.title'),
                        subtitle: t('settings.options.misc.options.sleepTimer.subtitle')
                    },
                    options: [0, 15, 30, 45, 60, 90, 120].map((minutes) => ({
                        name: minutes === 0
                            ? t('settings.options.misc.options.sleepTimer.off')
                            : t('settings.options.time.minutes', { count: minutes }),
                        key: 'sleepTimerMinutes',
                        value: minutes
                    }))
                },
                {
                    name: t('settings.options.misc.options.ttWelcomeMsg'),
                    value: 'showWelcomeToast',
                },
                {
                    name: t('settings.options.misc.options.guestSignInReminder'),
                    value: 'enableSigninReminder'
                },
                {
                    name: t('settings.options.misc.options.reloadHomeOnStartup'),
                    value: 'reloadHomeOnStartup'
                }
            ]
        },
        {
            id: 'subtitles',
            name: t('settings.options.subtitles.title'),
            icon: 'TRANSLATE',
            value: null,
            options: [
                {
                    name: t('settings.options.subtitles.options.showLocalSubtitle'),
                    value: 'enableShowUserLanguage'
                },
                {
                    name: t('settings.options.subtitles.options.showHiddenSubtitles'),
                    value: 'enableShowOtherLanguages'
                },
                {
                    name: t('settings.options.subtitles.options.persistCaptionStyle'),
                    value: 'enableCaptionStylePersistence'
                }
            ]
        },
        {
            id: 'video',
            name: t('settings.options.videoPlayer.title'),
            icon: 'VIDEO_YOUTUBE',
            value: null,
            menuHeader: {
                title: t('settings.options.videoPlayer.title'),
                subtitle: t('settings.options.videoPlayer.subtitle')
            },
            options: [
                {
                    name: t('settings.options.videoPlayer.options.patching.title'),
                    icon: 'SETTINGS',
                    value: null,
                    menuId: 'tt-video-player-ui-patching',
                    options: [
                        {
                            name: t('settings.options.videoPlayer.options.patching.options.enableVPUIPatching'),
                            icon: 'SETTINGS',
                            value: 'enablePatchingVideoPlayer'
                        },
                        {
                            name: t('settings.options.videoPlayer.options.patching.options.previousNextBtns'),
                            icon: 'SKIP_NEXT',
                            value: 'enablePreviousNextButtons'
                        },
                        {
                            name: t('settings.options.videoPlayer.options.patching.options.showSuperThxBtn'),
                            icon: 'MONEY_HEART',
                            value: 'enableSuperThanksButton'
                        },
                        {
                            name: t('settings.options.videoPlayer.options.patching.options.showAIAskBtn'),
                            icon: 'SPARK',
                            value: 'enableAIAskButton'
                        },
                        {
                            name: t('settings.options.videoPlayer.options.patching.options.showSpeedCtrlBtn'),
                            icon: 'SLOW_MOTION_VIDEO',
                            value: 'enableSpeedControlsButton'
                        },
                        {
                            name: t('settings.options.videoPlayer.options.patching.options.showBlockChannelBtn'),
                            icon: 'NOT_INTERESTED',
                            value: 'enablePlayerBlockChannel'
                        },
                        {
                            name: t('settings.options.videoPlayer.options.patching.options.addMPBtn'),
                            icon: 'CLEAR_COOKIES',
                            value: 'enableMPButton'
                        },
                        {
                            name: t('settings.options.videoPlayer.options.patching.options.swapMPWithPIP'),
                            icon: 'CLEAR_COOKIES',
                            value: 'enableSwapMPWithPIP'
                        }
                    ]
                },
                {
                    name: t('settings.options.videoPlayer.options.preferredVideoQuality.title'),
                    icon: 'VIDEO_QUALITY',
                    value: null,
                    menuId: 'tt-preferred-video-quality',
                    menuHeader: {
                        title: t('settings.options.videoPlayer.options.preferredVideoQuality.title'),
                        subtitle: t('settings.options.videoPlayer.options.preferredVideoQuality.subtitle')
                    },
                    options:
                        ['Auto', '2160p', '1440p', '1080p', '720p', '480p', '360p', '240p', '144p'].map((quality) => {
                            return {
                                name: quality === 'Auto' ? t('settings.options.videoPlayer.options.qualityAuto') : quality,
                                key: 'preferredVideoQuality',
                                value: quality.toLowerCase()
                            }
                        })

                },
                {
                    name: t('settings.options.videoPlayer.options.speedSettings.title'),
                    icon: 'SLOW_MOTION_VIDEO',
                    value: null,
                    menuId: 'tt-speed-settings-increments',
                    menuHeader: {
                        title: t('settings.options.videoPlayer.options.speedSettings.title'),
                        subtitle: t('settings.options.videoPlayer.options.speedSettings.subtitle')
                    },
                    options: [0.05, 0.1, 0.15, 0.2, 0.25, 0.3, 0.35, 0.4, 0.45, 0.5].map((increment) => {
                        return {
                            name: `${increment}x`,
                            key: 'speedSettingsIncrement',
                            value: increment
                        }
                    })
                },
                {
                    name: t('settings.options.videoPlayer.options.hideRelatedVideosPlayer'),
                    icon: 'VISIBILITY_OFF',
                    value: 'hideRelatedVideosPlayer'
                },
                {
                    name: t('settings.options.videoPlayer.options.preferredVideoCodec.title'),
                    icon: 'VIDEO_QUALITY',
                    value: null,
                    menuId: 'tt-preferred-video-codec',
                    menuHeader: {
                        title: t('settings.options.videoPlayer.options.preferredVideoCodec.title'),
                        subtitle: t('settings.options.videoPlayer.options.preferredVideoCodec.subtitle'),
                    },
                    options: ['any', 'vp9', 'av01', 'avc1'].map((codec) => {
                        return {
                            name: codec === 'any' ? t('settings.options.videoPlayer.options.codecAny') : codec.toUpperCase(),
                            key: 'preferredVideoCodec',
                            value: codec
                        }
                    })
                },
                {
                    name: t('settings.options.videoPlayer.options.preferredAudioCodec.title'),
                    icon: 'VIDEO_QUALITY',
                    value: null,
                    menuId: 'tt-preferred-audio-codec',
                    menuHeader: {
                        title: t('settings.options.videoPlayer.options.preferredAudioCodec.title'),
                        subtitle: t('settings.options.videoPlayer.options.preferredAudioCodec.subtitle'),
                    },
                    options: ['any', 'opus', 'mp4a'].map((codec) => {
                        return {
                            name: codec === 'any' ? t('settings.options.videoPlayer.options.codecAny') : codec.toUpperCase(),
                            key: 'preferredAudioCodec',
                            value: codec
                        }
                    })
                },
                {
                    name: t('settings.options.videoPlayer.options.preferredAudioQuality.title'),
                    icon: 'VIDEO_QUALITY',
                    value: null,
                    menuId: 'tt-preferred-audio-quality',
                    menuHeader: {
                        title: t('settings.options.videoPlayer.options.preferredAudioQuality.title'),
                        subtitle: t('settings.options.videoPlayer.options.preferredAudioQuality.subtitle'),
                    },
                    options: ['auto', 'highest'].map((quality) => {
                        return {
                            name: t(`settings.options.videoPlayer.options.preferredAudioQuality.${quality}`),
                            key: 'preferredAudioQuality',
                            value: quality
                        }
                    })
                },
                {
                    name: t('settings.options.videoPlayer.options.maxVideoResolution.title'),
                    icon: 'VIDEO_QUALITY',
                    value: null,
                    menuId: 'tt-max-video-resolution',
                    menuHeader: {
                        title: t('settings.options.videoPlayer.options.maxVideoResolution.title'),
                        subtitle: t('settings.options.videoPlayer.options.maxVideoResolution.subtitle'),
                    },
                    options: ['auto', '2160', '1440', '1080', '720', '480'].map((resolution) => {
                        return {
                            name: resolution === 'auto' ? t('settings.options.videoPlayer.options.maxVideoResolution.auto') : `${resolution}p`,
                            key: 'maxVideoResolution',
                            value: resolution
                        }
                    })
                },
                {
                    name: t('settings.options.videoPlayer.options.formatPriority.title'),
                    icon: 'VIDEO_QUALITY',
                    value: null,
                    menuId: 'tt-format-priority',
                    menuHeader: {
                        title: t('settings.options.videoPlayer.options.formatPriority.title'),
                        subtitle: t('settings.options.videoPlayer.options.formatPriority.subtitle'),
                    },
                    options: ['codec', 'resolution'].map((priority) => {
                        return {
                            name: t(`settings.options.videoPlayer.options.formatPriority.${priority}`),
                            key: 'formatPriority',
                            value: priority
                        }
                    })
                },
                {
                    name: t('settings.options.videoPlayer.options.preferHighFrameRate'),
                    icon: 'SLOW_MOTION_VIDEO',
                    value: 'preferHighFrameRate'
                },
                window.h5vcc && window.h5vcc.tizentube && window.h5vcc.tizentube.SetFrameRate ? {
                    name: t('settings.options.videoPlayer.options.afr'),
                    icon: 'SLOW_MOTION_VIDEO',
                    value: 'autoFrameRate'
                } : null,
                window.h5vcc && window.h5vcc.tizentube && window.h5vcc.tizentube.SetFrameRate ? {
                    name: t('settings.options.videoPlayer.options.afrPauseDuration.title'),
                    icon: 'TIMER',
                    value: null,
                    menuId: 'tt-auto-frame-rate-pause-duration',
                    menuHeader: {
                        title: t('settings.options.videoPlayer.options.afrPauseDuration.title'),
                        subtitle: t('settings.options.videoPlayer.options.afrPauseDuration.subtitle')
                    },
                    options: [0, 0.5, 1, 1.5, 2, 2.5, 3, 3.5, 4, 4.5, 5].map((seconds) => {
                        return {
                            name: t(seconds === 1 ? 'settings.options.time.second' : 'settings.options.time.seconds', { count: seconds }),                            
                            key: 'autoFrameRatePauseVideoFor',
                            value: seconds * 1000
                        }
                    })
                } : null
            ]
        },
        {
            id: 'interface',
            name: t('settings.options.uiSettings.title'),
            icon: 'SETTINGS',
            value: null,
            menuHeader: {
                title: t('settings.options.uiSettings.title'),
                subtitle: t('settings.options.uiSettings.subtitle')
            },
            options: [
                blockedList('blockedChannels', 'tt-blocked-channels', (key) => configRead('blockedChannelNames')[key] || key.replace(/^(id|name):/, '')),
                blockedList('blockedKeywords', 'tt-blocked-keywords', (word) => word),
                {
                    name: t('settings.options.uiSettings.options.hiddenVideos.title'),
                    icon: 'VISIBILITY_OFF',
                    value: null,
                    menuId: 'tt-hidden-videos',
                    menuHeader: {
                        title: t('settings.options.uiSettings.options.hiddenVideos.title'),
                        subtitle: t('settings.options.uiSettings.options.hiddenVideos.subtitle')
                    },
                    subtitle: t('settings.options.uiSettings.options.hiddenVideos.count', { count: configRead('hiddenVideos').length }),
                    options: [
                        buttonItem(
                            { title: t('settings.options.uiSettings.options.hiddenVideos.clear') },
                            { icon: 'VISIBILITY' },
                            [
                                {
                                    customAction: {
                                        action: 'CLEAR_HIDDEN_VIDEOS'
                                    }
                                }
                            ]
                        )
                    ]
                },
                {
                    name: t('settings.options.uiSettings.options.hideWatchedVideos'),
                    icon: 'VISIBILITY_OFF',
                    value: 'enableHideWatchedVideos'
                },
                {
                    name: t('settings.options.uiSettings.options.longPressExtras'),
                    icon: 'SETTINGS',
                    value: 'longPressExtras'
                },
                {
                    name: t('settings.options.uiSettings.options.hideShortsOnHome'),
                    icon: 'VISIBILITY_OFF',
                    value: 'hideShortsOnHome'
                },
                {
                    name: t('settings.options.uiSettings.options.originalAudio'),
                    icon: 'VIDEO_QUALITY',
                    value: 'originalAudio'
                },
                {
                    name: t('settings.options.uiSettings.options.resumeLocally'),
                    icon: 'PLAY_CIRCLE',
                    value: 'resumeLocally'
                },
                {
                    name: t('settings.options.uiSettings.options.speedCycleKey'),
                    icon: 'SLOW_MOTION_VIDEO',
                    value: 'speedCycleKey'
                },
                {
                    name: t('settings.options.uiSettings.options.seekButtons.title'),
                    icon: 'TIMER',
                    value: null,
                    menuId: 'tt-seek-buttons',
                    menuHeader: {
                        title: t('settings.options.uiSettings.options.seekButtons.title'),
                        subtitle: t('settings.options.uiSettings.options.seekButtons.subtitle')
                    },
                    options: [0, 5, 10, 30, 60].map((seconds) => ({
                        name: seconds === 0
                            ? t('settings.options.uiSettings.options.seekButtons.off')
                            : t('settings.options.time.seconds', { count: seconds }),
                        key: 'seekButtonSeconds',
                        value: seconds
                    }))
                },
                {
                    name: t('settings.options.uiSettings.options.pauseWhenHidden'),
                    icon: 'TV',
                    value: 'pauseWhenHidden'
                },
                {
                    name: t('settings.options.uiSettings.options.hideLiveVideos'),
                    icon: 'VISIBILITY_OFF',
                    value: 'hideLiveVideos'
                },
                {
                    name: t('settings.options.uiSettings.options.hideShortVideos'),
                    icon: 'VISIBILITY_OFF',
                    value: 'hideShortVideos'
                },
                {
                    name: t('captionRules.title'),
                    icon: 'CLOSED_CAPTION',
                    value: null,
                    menuId: 'tt-caption-rules',
                    options: [
                        { name: t('captionRules.auto'), value: 'captionAutoSelect' },
                        {
                            name: t('captionRules.languages'),
                            subtitle: t('captionRules.languagesSubtitle'),
                            value: null,
                            arrayToEdit: 'captionLanguages',
                            menuId: 'tt-caption-languages',
                            options: Object.entries(getComprehensiveLanguageList()).map(([code, name]) => ({ name, value: code }))
                        },
                        { name: t('captionRules.allowAuto'), value: 'captionAllowAuto' },
                        { name: t('captionRules.translate'), value: 'captionTranslateFallback' },
                        { name: t('captionRules.offWhenNative'), value: 'captionOffWhenNative' },
                        { name: t('captionRules.skipMusic'), value: 'captionSkipMusic' },
                        { name: t('captionRules.skipShorts'), value: 'captionSkipShorts' }
                    ]
                },
                {
                    name: t('settings.options.uiSettings.options.autoRemoveWatchLater'),
                    icon: 'SCHEDULE',
                    value: 'autoRemoveWatchLater'
                },
                {
                    name: t('settings.options.uiSettings.options.sidebarRefresh'),
                    icon: 'SYNC',
                    value: 'showSidebarRefresh'
                },
                {
                    name: t('settings.options.uiSettings.options.screenDimming.title'),
                    icon: 'EYE_OFF',
                    value: null,
                    menuId: 'tt-screen-dimming-settings',
                    options: [
                        {
                            name: t('settings.options.uiSettings.options.screenDimming.options.enableScreenDimming'),
                            icon: 'EYE_OFF',
                            value: 'enableScreenDimming'
                        },
                        {
                            name: t('settings.options.uiSettings.options.screenDimming.options.dimmingTimeout.title'),
                            icon: 'TIMER',
                            value: null,
                            menuId: 'tt-dimming-timeout',
                            menuHeader: {
                                title: t('settings.options.uiSettings.options.screenDimming.options.dimmingTimeout.title'),
                                subtitle: t('settings.options.uiSettings.options.screenDimming.options.dimmingTimeout.subtitle')
                            },
                            options: [10, 20, 30, 60, 120, 180, 240, 300].map((seconds) => {
                                const title = seconds >= 60 ? t(`settings.options.time.minute${seconds / 60 > 1 ? 's' : ''}`, { count: seconds / 60 }) : t('settings.options.time.seconds', { count: seconds });
                                return {
                                    name: title,
                                    key: 'dimmingTimeout',
                                    value: seconds
                                }
                            })
                        },
                        {
                            name: t('settings.options.uiSettings.options.screenDimming.options.dimmingOpacity.title'),
                            icon: 'LENS_BLUE',
                            value: null,
                            menuId: 'tt-dimming-opacity',
                            menuHeader: {
                                title: t('settings.options.uiSettings.options.screenDimming.options.dimmingOpacity.title'),
                                subtitle: t('settings.options.uiSettings.options.screenDimming.options.dimmingOpacity.subtitle')
                            },
                            options: [0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1.0].map((opacity) => {
                                return {
                                    name: `${Math.round(opacity * 100)}%`,
                                    key: 'dimmingOpacity',
                                    value: opacity
                                }
                            })
                        }
                    ]
                },
                {
                    name: t('settings.options.uiSettings.options.trueBlackBackground'),
                    icon: 'EYE_OFF',
                    value: 'trueBlackBackground'
                },
                {
                    name: t('settings.options.uiSettings.options.progressBarColor.title'),
                    icon: 'LENS_BLUE',
                    value: null,
                    menuId: 'tt-progress-bar-color',
                    menuHeader: {
                        title: t('settings.options.uiSettings.options.progressBarColor.title'),
                        subtitle: t('settings.options.uiSettings.options.progressBarColor.subtitle')
                    },
                    options: [
                        ['default', ''],
                        ['red', '#ff0000'],
                        ['orange', '#ff8c00'],
                        ['yellow', '#ffd400'],
                        ['green', '#00c853'],
                        ['cyan', '#00e5ff'],
                        ['blue', '#2979ff'],
                        ['purple', '#aa00ff'],
                        ['pink', '#ff4081'],
                        ['white', '#ffffff']
                    ].map(([id, color]) => ({
                        name: t(`settings.options.uiSettings.options.progressBarColor.colors.${id}`),
                        key: 'progressBarColor',
                        value: color
                    }))
                },
                {
                    name: t('settings.options.uiSettings.options.resetSpeedEachVideo'),
                    icon: 'TIMER',
                    value: 'resetSpeedEachVideo'
                },
                {
                    name: t('settings.options.uiSettings.options.rememberSpeedPerChannel'),
                    icon: 'TIMER',
                    value: 'rememberSpeedPerChannel'
                },
                {
                    id: 'sidebarItems',
                    name: t('settings.options.uiSettings.options.disableSidebarContents.title'),
                    icon: 'LIST',
                    value: null,
                    action: {
                        customAction: {
                            action: 'SHOW_GUIDE_SETTINGS',
                            parameters: 'disabledSidebarContents'
                        }
                    }
                },
                {
                    id: 'sidebarOrder',
                    name: t('settings.options.uiSettings.options.sortSidebarContents.title'),
                    icon: 'LIST',
                    value: null,
                    action: {
                        customAction: {
                            action: 'SHOW_GUIDE_SETTINGS',
                            parameters: 'sortSidebarContents'
                        }
                    }
                },
                {
                    name: t('settings.options.uiSettings.options.launchToOnStartup.title'),
                    icon: 'TV',
                    value: null,
                    menuId: 'tt-launch-to-on-startup',
                    menuHeader: {
                        title: t('settings.options.uiSettings.options.launchToOnStartup.title'),
                        subtitle: t('settings.options.uiSettings.options.launchToOnStartup.subtitle')
                    },
                    options: LAUNCH_PAGES.map(([category, icon, endpoint]) => ({
                        name: t(`settings.options.uiSettings.options.categories.${category}`),
                        icon,
                        key: 'launchToOnStartup',
                        value: JSON.stringify(endpoint)
                    }))
                },
                {
                    name: t('settings.options.uiSettings.options.sortSubscriptionsByAlphabet'),
                    icon: 'SUBSCRIPTIONS',
                    value: 'sortSubscriptionsByAlphabet'
                },
                {
                    name: t('settings.options.uiSettings.options.disableChannelsOnSidebar'),
                    value: 'disableChannelsOnSidebar'
                },
                {
                    name: t('settings.options.uiSettings.options.clock.title'),
                    value: null,
                    icon: 'TIMER',
                    menuId: 'tt-clock-settings',
                    menuHeader: {
                        title: t('settings.options.uiSettings.options.clock.title'),
                        subtitle: t('settings.options.uiSettings.options.clock.subtitle')
                    },
                    options: [
                        {
                            name: t('settings.options.uiSettings.options.clock.options.enableClock'),
                            icon: 'TIMER',
                            value: 'enableClock'
                        },
                        {
                            name: t('settings.options.uiSettings.options.clock.options.isClock12HourFormat'),
                            icon: 'TIMER',
                            value: 'isClock12HourFormat'
                        },
                        {
                            name: t('settings.options.uiSettings.options.clock.options.clockShowSeconds'),
                            icon: 'TIMER',
                            value: 'clockShowSeconds'
                        },
                        {
                            name: t('settings.options.uiSettings.options.clock.options.clockHideWhenVideoPlaying'),
                            icon: 'EYE_OFF',
                            value: 'clockHideWhenVideoPlaying'
                        },
                        {
                            name: t('settings.options.uiSettings.options.clock.options.clockBurnInShift'),
                            icon: 'TIMER',
                            value: 'clockBurnInShift'
                        }
                    ]
                },
                {
                    name: t('settings.options.uiSettings.options.disableEnlargingThumbnails'),
                    value: 'disableEnlargingThumbnails',
                    icon: null,
                },
                {
                    name: t('settings.options.uiSettings.options.enableShrinkingThumbnails'),
                    value: 'enableShrinkingThumbnails',
                    icon: null,
                }
            ]
        },
        {
            id: 'updates',
            name: t('settings.options.updater.title'),
            icon: 'SYSTEM_UPDATE',
            value: null,
            menuHeader: {
                title: t('settings.options.updater.title'),
                subtitle: t('settings.options.updater.menuSubtitle')
            },
            subtitle: t('settings.options.updater.versionSubtitle', { version: runningVersion }),
            options: [
                buttonItem(
                    { title: t('settings.options.updater.options.checkForUpdates') },
                    { icon: 'SYSTEM_UPDATE' },
                    [{ customAction: { action: 'CHECK_FOR_UPDATES' } }]
                ),
                // The release installer exists on Android/Cobalt only; other builds check the repository's version instead.
                {
                    name: t('settings.options.updater.options.checkForUpdatesOnStartup'),
                    icon: 'SYSTEM_UPDATE',
                    value: hasInstaller ? 'enableUpdater' : 'enableVersionCheck'
                }
            ]
        }
    ];

    // 'misc', 'interface', 'video' and 'subtitles' only hold their settings here. The menus the user sees are made from them
    // by topic in settingsLayout.js.
    const pooled = ['misc', 'interface', 'video', 'subtitles'];
    const pool = settings.filter((item) => item && pooled.includes(item.id)).flatMap((item) => item.options);
    const grouped = buildMenus(pool, (id) => ({
        name: t(`settings.groups.${id}.title`),
        subtitle: t(`settings.groups.${id}.subtitle`),
    }));
    const menus = settings.filter((item) => !(item && pooled.includes(item.id))).concat(grouped.menus);

    const buttons = [];

    let index = 0;
    for (const setting of orderSettings(menus)) {
        if (!setting) continue;
        const currentVal = setting.value ? configRead(setting.value) : null;
        buttons.push(
            buttonItem(
                { title: setting.name, subtitle: setting.subtitle },
                {
                    icon: setting.icon ? setting.icon : 'CHEVRON_DOWN',
                    secondaryIcon:
                        currentVal === null ? 'CHEVRON_RIGHT' : currentVal ? 'CHECK_BOX' : 'CHECK_BOX_OUTLINE_BLANK'
                },
                currentVal !== null
                    ? [
                        {
                            setClientSettingEndpoint: {
                                settingDatas: [
                                    {
                                        clientSettingEnum: {
                                            item: setting.value
                                        },
                                        boolValue: !configRead(setting.value)
                                    }
                                ]
                            }
                        },
                        {
                            customAction: {
                                action: 'SETTINGS_UPDATE',
                                parameters: [index]
                            }
                        }
                    ]
                    : [
                        {
                            customAction: {
                                action: 'OPTIONS_SHOW',
                                parameters: {
                                    options: setting.options,
                                    selectedIndex: setting.selectedIndex || chosenRow(setting.options, configRead),
                                    update: setting.options?.title ? 'customUI' : false,
                                    menuId: setting.menuId,
                                    arrayToEdit: setting.arrayToEdit,
                                    menuHeader: setting.menuHeader,
                                    action: setting.action
                                }
                            }
                        }
                    ]
            )
        );
        index++;
    }

    showModal(
        {
            title: t('settings.ttSettings.title'),
            subtitle: t('settings.ttSettings.madeByText', { version: APP_VERSION })
        },
        overlayPanelItemListRenderer(buttons, parameters && parameters.length > 0 ? parameters[0] : 0),
        'tt-settings',
        update
    );
}

export function optionShow(parameters, update) {
    if (update === 'customUI') {
        const option = parameters.options;
        showModal(
            {
                title: option.title,
                subtitle: option.subtitle
            },
            option.content,
            'tt-settings-support',
            false
        );
        return;
    }
    const buttons = [];

    // Check if this is the legacy sponsorBlockManualSkips (array-based) or new boolean-based options
    const isArrayBasedOptions = parameters.arrayToEdit !== undefined;

    if (parameters.action) {
        return resolveCommand(parameters.action);
    }

    if (isArrayBasedOptions) {
        // Legacy handling for sponsorBlockManualSkips
        const value = configRead(parameters.arrayToEdit);
        for (const option of parameters.options) {
            buttons.push(
                buttonItem(
                    { title: option.name, subtitle: option.subtitle },
                    {
                        icon: option.icon ? option.icon : 'CHEVRON_DOWN',
                        secondaryIcon: value.includes(option.value) ? 'CHECK_BOX' : 'CHECK_BOX_OUTLINE_BLANK'
                    },
                    [
                        {
                            setClientSettingEndpoint: {
                                settingDatas: [
                                    {
                                        clientSettingEnum: {
                                            item: parameters.arrayToEdit
                                        },
                                        arrayValue: option.value
                                    }
                                ]
                            }
                        },
                        {
                            customAction: {
                                action: 'OPTIONS_SHOW',
                                parameters: {
                                    options: parameters.options,
                                    selectedIndex: parameters.options.indexOf(option),
                                    update: true,
                                    menuId: parameters.menuId,
                                    arrayToEdit: parameters.arrayToEdit,
                                    menuHeader: parameters.menuHeader,
                                    action: parameters.action
                                }
                            }
                        }
                    ]
                )
            );
        }
    } else {
        // Boolean and radio options: write the setting, then redraw this menu on the same row.
        const reopen = (index) => ({
            customAction: {
                action: 'OPTIONS_SHOW',
                parameters: {
                    options: parameters.options,
                    selectedIndex: index,
                    update: parameters.options?.title ? 'customUI' : true,
                    menuId: parameters.menuId,
                    arrayToEdit: parameters.arrayToEdit,
                    menuHeader: parameters.menuHeader,
                    action: parameters.action
                }
            }
        });
        const writeSetting = (item, valueField) => ({
            setClientSettingEndpoint: { settingDatas: [{ clientSettingEnum: { item }, ...valueField }] }
        });

        let index = 0;
        for (const option of parameters.options) {
            if (!option) continue;
            if (option.compactLinkRenderer) {
                buttons.push(option);
                index++;
                continue;
            }
            const isRadioChoice = option.key !== null && option.key !== undefined;
            if (option.writes) {
                // One choice that writes several settings at once (the designs).
                const keys = Object.keys(option.writes);
                const chosen = keys.every((key) => configRead(key) === option.writes[key]);
                const settingDatas = keys.map((key) => ({
                    clientSettingEnum: { item: key },
                    [typeof option.writes[key] === 'boolean' ? 'boolValue' : 'stringValue']: option.writes[key]
                }));
                buttons.push(
                    buttonItem(
                        { title: option.name, subtitle: option.subtitle },
                        { icon: option.icon, secondaryIcon: chosen ? 'RADIO_BUTTON_CHECKED' : 'RADIO_BUTTON_UNCHECKED' },
                        [{ setClientSettingEndpoint: { settingDatas } }, reopen(index)]
                    )
                );
                index++;
                continue;
            }
            const currentVal = option.value === null ? undefined : configRead(isRadioChoice ? option.key : option.value);
            let commands;
            if (option.value === null) {
                commands = [{
                    customAction: {
                        action: 'OPTIONS_SHOW',
                        parameters: {
                            options: option.options,
                            selectedIndex: chosenRow(option.options, configRead),
                            update: option.options?.title ? 'customUI' : false,
                            menuId: option.menuId,
                            arrayToEdit: option.arrayToEdit,
                            menuHeader: option.menuHeader,
                            action: option.action
                        }
                    }
                }];
            } else if (isRadioChoice) {
                commands = [writeSetting(option.key, { stringValue: option.value }), reopen(index)];
            } else {
                commands = [writeSetting(option.value, { boolValue: !currentVal }), reopen(index)];
            }
            buttons.push(
                buttonItem(
                    { title: option.name, subtitle: option.subtitle },
                    {
                        icon: option.icon ? option.icon : 'CHEVRON_DOWN',
                        secondaryIcon: isRadioChoice ? currentVal === option.value ? 'RADIO_BUTTON_CHECKED' : 'RADIO_BUTTON_UNCHECKED' : option.value === null ? 'CHEVRON_RIGHT' : currentVal ? 'CHECK_BOX' : 'CHECK_BOX_OUTLINE_BLANK'
                    },
                    commands
                )
            );
            index++;
        }
    }

    showModal(parameters.menuHeader ? parameters.menuHeader : t('settings.ttSettings.title'), overlayPanelItemListRenderer(buttons, parameters.selectedIndex), parameters.menuId || 'tt-settings-options', update);
}

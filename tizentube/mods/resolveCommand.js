import { changePin, removePin } from './features/pinLock.js';
import { configWrite, configRead } from './config.js';
import { enablePip } from './features/pictureInPicture.js';
import modernUI, { optionShow } from './ui/settings.js';
import { speedSettings } from './ui/speedUI.js';
import { playerMenuRows, showChapters, showSleepTimer, setSleepTimer, seekTo } from './ui/playerMenu.js';
import { addLast, forgetWatched, insertAfterCurrent, removeQueued } from './utils/queueInsert.js';
import { saveQueue } from './utils/queueStore.js';
import { showToast, buttonItem, showModal, QrCodeRenderer, scrollPaneRenderer, overlayPanelItemListRenderer, overlayMessageRenderer } from './ui/ytUI.js';
import checkForUpdates from './features/updates.js';
import { startUpdate } from './features/updateDownload.js';
import { screenOff } from './features/screenOff.js';
import { t } from './translations/t.js';
import { recache, resolveLanguage, deviceLocale } from './translations/i18n.js';
import { nativeName } from './translations/languages.js';
import { pickSpeed } from './utils/channelSpeed.js';
import { playingVideoId } from './utils/Player.js';
import { requestNextAndNavigateChannel, getFeedbackPanelTokens, sendFeedbackToken, setSubscription } from './utils/innerTubeCalls.js';
import { exportSettings } from './utils/settingsBackup.js';
import { qrDataUrl, targetSize } from './utils/qr.js';
import { formatCode } from './utils/backupLayout.js';
import showGuideSettings from './ui/sidebarModification.js';
import { toggledChannel } from './utils/guideEntry.js';
import { blockChannel, hideVideoLocally, channelFromVideoData } from './utils/blocklist.js';

function showShareQr(videoId) {
    const link = `https://www.youtube.com/watch?v=${videoId}`;
    const url = qrDataUrl(link, { level: 'M', size: targetSize(window.innerWidth, window.innerHeight) });
    const items = [overlayMessageRenderer(t('player.share.qrCodeScanMessage'))];
    items.push(url ? QrCodeRenderer(url) : overlayMessageRenderer(link));
    showModal({ title: t('player.share.title') }, overlayPanelItemListRenderer(items), 'tt-share-modal');
}

function showBackupCode(code, instructions) {
    const lines = [t(instructions)].concat(formatCode(code)).map((line) => overlayMessageRenderer(line));
    showModal({ title: t('settings.options.backup.title') }, scrollPaneRenderer(lines), 'tt-settings-backup-code-modal');
}

export default function resolveCommand(cmd, _) {
    // resolveCommand function is pretty OP, it can do from opening modals, changing client settings and way more.
    // Because the client might change, we should find it first.

    for (const key in window._yttv) {
        if (window._yttv[key] && window._yttv[key].instance && window._yttv[key].instance.resolveCommand) {
            return window._yttv[key].instance.resolveCommand(cmd, _);
        }
    }
}

// Patch resolveCommand to be able to change TizenTube settings

// The sidebar's Shorts entry carries a reelWatchEndpoint that the client runs as soon as
// the entry is focused, so just moving past it opens the Shorts player. The Refresh entry
// would reload the app the same way. Hold such commands back and run them when OK is pressed. The client resolves the reel command
// again while opening it, so replayUntil lets those nested calls through.
let pendingHeldCommand = null;
let selectListenerAdded = false;
let replayUntil = 0;

function guardShortsKeys() {
    if (selectListenerAdded) return;
    selectListenerAdded = true;
    window.addEventListener('keydown', (e) => {
        if (e.keyCode === 13 && pendingHeldCommand) {
            const pending = pendingHeldCommand;
            pendingHeldCommand = null;
            replayUntil = Date.now() + 3000;
            setTimeout(pending, 150);
        } else if (e.keyCode !== 13) {
            pendingHeldCommand = null;
            replayUntil = 0;
        }
    }, true);
}

// Sidebar entries whose command must wait for OK instead of running on focus.
function isHeldCommand(cmd) {
    return cmd?.reelWatchEndpoint?.watchEndpointSource === 'REEL_WATCH_ENDPOINT_SOURCE_SHORTS_PIVOT_BAR'
        || cmd?.customAction?.action === 'REFRESH_HOME';
}

// Tells whether YouTube's command handler was there to patch.
export function patchResolveCommand() {
    guardShortsKeys();
    let patched = false;
    for (const key in window._yttv) {
        if (window._yttv[key] && window._yttv[key].instance && window._yttv[key].instance.resolveCommand) {

            const ogResolve = window._yttv[key].instance.resolveCommand;
            patched = true;
            window._yttv[key].instance.resolveCommand = function (cmd, _) {
                if (isHeldCommand(cmd) && Date.now() > replayUntil) {
                    // YouTube's own handler does not know the commands of TizenTube: it fails on them.
                    pendingHeldCommand = () => (cmd.customAction
                        ? customAction(cmd.customAction.action, cmd.customAction.parameters)
                        : ogResolve.call(this, cmd, _));
                    return true;
                }
                if (!cmd) return ogResolve.call(this, cmd, _);
                if (cmd.setClientSettingEndpoint) {
                    // Command to change client settings. Use TizenTube configuration to change settings.
                    for (const settings of cmd.setClientSettingEndpoint.settingDatas) {
                        if (!settings.clientSettingEnum.item.includes('_')) {
                            // Handle only the current entry; looping all entries here applied (and toggled) each one repeatedly.
                            for (const setting of [settings]) {
                                const valName = Object.keys(setting).find(key => key.includes('Value'));
                                const value = valName === 'intValue' ? Number(setting[valName]) : setting[valName];
                                if (valName === 'arrayValue') {
                                    const arr = configRead(setting.clientSettingEnum.item);
                                    if (arr.includes(value)) {
                                        arr.splice(arr.indexOf(value), 1);
                                    } else {
                                        arr.push(value);
                                    }
                                    configWrite(setting.clientSettingEnum.item, arr);
                                } else configWrite(setting.clientSettingEnum.item, value);
                            }
                        } else if (settings.clientSettingEnum.item === 'I18N_LANGUAGE') {
                            const lang = settings.stringValue;
                            const date = new Date();
                            date.setFullYear(date.getFullYear() + 10);
                            document.cookie = `PREF=hl=${lang}; expires=${date.toUTCString()};`;
                            resolveCommand({
                                signalAction: {
                                    signal: 'RELOAD_PAGE'
                                }
                            });
                            return true;
                        }
                    }
                } else if (cmd.customAction) {
                    customAction(cmd.customAction.action, cmd.customAction.parameters);
                    return true;
                } else if (cmd?.signalAction?.customAction) {
                    customAction(cmd.signalAction.customAction.action, cmd.signalAction.customAction.parameters);
                    return true;
                } else if (cmd?.showEngagementPanelEndpoint?.customAction) {
                    customAction(cmd.showEngagementPanelEndpoint.customAction.action, cmd.showEngagementPanelEndpoint.customAction.parameters);
                    return true;
                } else if (cmd?.playlistEditEndpoint?.customAction) {
                    customAction(cmd.playlistEditEndpoint.customAction.action, cmd.playlistEditEndpoint.customAction.parameters);
                    return true;
                } else if (cmd?.openPopupAction?.uniqueId === 'playback-settings') {
                    // Patch the playback settings popup to use TizenTube speed settings
                    const items = cmd.openPopupAction.popup.overlaySectionRenderer.overlay.overlayTwoPanelRenderer.actionPanel.overlayPanelRenderer.content.overlayPanelItemListRenderer.items;
                    for (const item of items) {
                        const iconType = item?.compactLinkRenderer?.icon?.iconType;
                        if (iconType === 'SLOW_MOTION_VIDEO' || iconType === 'SPEEDOMETER') {
                            item.compactLinkRenderer.subtitle && (item.compactLinkRenderer.subtitle.simpleText = t('player.withTizenTube'));
                            item.compactLinkRenderer.serviceEndpoint = {
                                clickTrackingParams: "null",
                                signalAction: {
                                    customAction: {
                                        action: 'TT_SPEED_SETTINGS_SHOW',
                                        parameters: []
                                    }
                                }
                            };
                        }
                    }

                    cmd.openPopupAction.popup.overlaySectionRenderer.overlay.overlayTwoPanelRenderer.actionPanel.overlayPanelRenderer.content.overlayPanelItemListRenderer.items.splice(2, 0,
                        buttonItem(
                            { title: t('player.miniPlayer') },
                            { icon: 'CLEAR_COOKIES' }, [
                            {
                                customAction: {
                                    action: 'ENTER_MP'
                                }
                            }
                        ])
                    );

                    cmd.openPopupAction.popup.overlaySectionRenderer.overlay.overlayTwoPanelRenderer.actionPanel.overlayPanelRenderer.content.overlayPanelItemListRenderer.items.splice(3, 0,
                        buttonItem(
                            { title: t('player.share.button') },
                            { icon: 'OPEN_IN_NEW' }, [
                            {
                                customAction: {
                                    action: 'SHARE'
                                }
                            }
                        ])
                    );

                    cmd.openPopupAction.popup.overlaySectionRenderer.overlay.overlayTwoPanelRenderer.actionPanel.overlayPanelRenderer.content.overlayPanelItemListRenderer.items.splice(3, 0,
                        buttonItem(
                            { title: t('player.screenOff') },
                            { icon: 'EYE_OFF' }, [
                            {
                                customAction: {
                                    action: 'SCREEN_OFF'
                                }
                            }
                        ])
                    );

                    items.splice(2, 0, ...playerMenuRows());

                    if (window.h5vcc && window.h5vcc.tizentube && window.h5vcc.tizentube.HasSystemFeature &&
                        window.h5vcc.tizentube.HasSystemFeature('android.software.picture_in_picture')) {
                        cmd.openPopupAction.popup.overlaySectionRenderer.overlay.overlayTwoPanelRenderer.actionPanel.overlayPanelRenderer.content.overlayPanelItemListRenderer.items.splice(3, 0,
                            buttonItem(
                                { title: t('player.pictureInPicture') },
                                { icon: 'TV' }, [
                                {
                                    customAction: {
                                        action: 'ENTER_PIP'
                                    }
                                },
                                {
                                    signalAction: {
                                        signal: 'POPUP_BACK'
                                    }
                                }
                            ])
                        );
                    }
                } else if (cmd?.watchEndpoint?.videoId) {
                    window.isPipPlaying = false;
                    const ytlrPlayerContainer = document.querySelector('ytlr-player-container');
                    if (ytlrPlayerContainer) ytlrPlayerContainer.style.removeProperty('z-index');
                }

                if (cmd.customAction) return window._yttv[key].instance.resolveCommand(cmd, _);

                if (cmd.commandExecutorCommand && cmd.commandExecutorCommand.commands) {
                    for (const command of cmd.commandExecutorCommand.commands) {
                        if (command.customAction) {
                            customAction(command.customAction.action, command.customAction.parameters);
                        } else if (command.signalAction?.customAction) {
                            customAction(command.signalAction.customAction.action, command.signalAction.customAction.parameters);
                        } else if (command.showEngagementPanelEndpoint?.customAction) {
                            customAction(command.showEngagementPanelEndpoint.customAction.action, command.showEngagementPanelEndpoint.customAction.parameters);
                        } else if (command.playlistEditEndpoint?.customAction) {
                            customAction(command.playlistEditEndpoint.customAction.action, command.playlistEditEndpoint.customAction.parameters);
                        } else {
                            window._yttv[key].instance.resolveCommand(command, _);
                        }
                    }
                    return true;
                }

                if (cmd?.requestAccountSelectorCommand
                    && cmd.requestAccountSelectorCommand?.identityActionContext?.eventTrigger === 'ACCOUNT_EVENT_TRIGGER_ON_EXIT') {
                    if (!configRead('enableWhosWatchingMenuOnAppExit')) {
                        ogResolve.call(this, {
                            signalAction: {
                                signal: 'EXIT_APP'
                            }
                        });
                        return false;
                    }
                }

                return ogResolve.call(this, cmd, _);
            }
        }
    }
    return patched;
}

function toggleChannel(channel) {
    const before = { order: configRead('sidebarContentsOrder'), hidden: configRead('disabledSidebarContents') };
    const after = toggledChannel(before.order, before.hidden, channel);
    if (after.hidden !== before.hidden) configWrite('disabledSidebarContents', after.hidden);
    if (after.order !== before.order) configWrite('sidebarContentsOrder', after.order);
}

function customAction(action, parameters) {
    switch (action) {
        case 'SETTINGS_UPDATE':
            modernUI(true, parameters);
            break;
        case 'OPTIONS_SHOW':
            optionShow(parameters, parameters.update);
            break;
        case 'SKIP':
            const kE = document.createEvent('Event');
            kE.initEvent('keydown', true, true);
            kE.keyCode = 27;
            kE.which = 27;
            document.dispatchEvent(kE);

            document.querySelector('video').currentTime = parameters.time;
            break;
        case 'REFRESH_HOME':
            resolveCommand({ signalAction: { signal: 'RELOAD_PAGE' } });
            break;
        case 'TT_SETTINGS_SHOW':
            modernUI();
            break;
        case 'TT_SPEED_SETTINGS_SHOW':
            speedSettings();
            break;
        case 'TT_CHAPTERS_SHOW':
            showChapters();
            break;
        case 'TT_SLEEP_SHOW':
            showSleepTimer();
            break;
        case 'TT_SLEEP_SET':
            setSleepTimer(Number(parameters));
            break;
        case 'TT_SEEK':
            seekTo(Number(parameters));
            break;
        case 'UPDATE_REMIND_LATER':
            configWrite('dontCheckUpdateUntil', parameters);
            break;
        case 'UPDATE_SKIP_VERSION':
            configWrite('skipUpdateVersion', String(parameters));
            break;
        case 'UPDATE_DOWNLOAD':
            startUpdate(parameters);
            break;
        case 'SET_PLAYER_SPEED':
            const speed = Number(parameters);
            document.querySelector('video').playbackRate = speed;
            pickSpeed(playingVideoId(), speed);
            break;
        case 'ENTER_MP':
            enablePip();
            break;
        case 'ENTER_PIP':
            window.h5vcc.tizentube.EnterPIP();
            break;
        case 'SHOW_TOAST':
            showToast('TizenTube', parameters);
            break;
        case 'ADD_TO_QUEUE':
            forgetIfWatched(parameters);
            window.queuedVideos.videos = addLast(window.queuedVideos.videos, parameters, playingVideoId(), window.queuedVideos.lastVideoId);
            saveQueue(window.queuedVideos);
            showToast('TizenTube', t('toasts.videoAddedToQueue'));
            break;
        case 'PLAY_NEXT': {
            forgetIfWatched(parameters);
            window.queuedVideos.videos = insertAfterCurrent(window.queuedVideos.videos, playingVideoId(), parameters, window.queuedVideos.lastVideoId);
            saveQueue(window.queuedVideos);
            showToast('TizenTube', t('toasts.playNextAdded'));
            break;
        }
        case 'REMOVE_FROM_HISTORY':
            sendFeedbackToken(parameters.token).then(
                () => showToast('TizenTube', t('toasts.removedFromHistory')),
                () => showToast('TizenTube', t('toasts.removeFromHistoryFailed'))
            );
            break;
        case 'HIDE_VIDEO':
            hideVideoLocally(parameters.videoId);
            showToast('TizenTube', t('toasts.videoHidden'));
            break;
        case 'SUBSCRIBE':
        case 'UNSUBSCRIBE': {
            const subscribe = action === 'SUBSCRIBE';
            setSubscription(parameters.id, subscribe).then(
                () => showToast('TizenTube', t(subscribe ? 'toasts.subscribed' : 'toasts.unsubscribed', { name: parameters.name || parameters.id })),
                () => showToast('TizenTube', t('toasts.subscriptionFailed'))
            );
            break;
        }
        case 'SHARE_VIDEO':
            showShareQr(parameters.videoId);
            break;
        case 'REMOVE_FROM_QUEUE': {
            const left = removeQueued(window.queuedVideos.videos, parameters.videoId, window.queuedVideos.lastVideoId);
            window.queuedVideos.videos = left.videos;
            window.queuedVideos.lastVideoId = left.lastId;
            saveQueue(window.queuedVideos);
            showToast('TizenTube', t('toasts.videoRemovedFromQueue'));
            break;
        }
        case 'CLEAR_QUEUE':
            window.queuedVideos.videos = [];
            window.queuedVideos.lastVideoId = null; // or a new queue with that video in it would start after it
            saveQueue(window.queuedVideos);
            showToast('TizenTube', t('toasts.videoQueueCleared'));
            break;
        case 'CHECK_FOR_UPDATES':
            checkForUpdates(true);
            break;
        case 'GO_TO_CHANNEL':
            requestNextAndNavigateChannel(parameters);
            break;
        case 'NOT_INTERESTED':
            hideVideoLocally(parameters.videoId);
            if (parameters.panel) markFeedback(parameters.panel, 0, true);
            showToast('TizenTube', t('toasts.videoHidden'));
            break;
        case 'DONT_RECOMMEND_CHANNEL':
            if (parameters.panel) {
                markFeedback(parameters.panel, 1, false);
                showToast('TizenTube', t('toasts.channelNotRecommended'));
            } else if (parameters.channel) {
                // No feedback panel on this item, so YouTube can't be told; block locally instead.
                blockChannel(parameters.channel);
                showToast('TizenTube', t('toasts.channelBlocked', { name: parameters.channel.name || parameters.channel.id }));
            }
            break;
        case 'RECACHE_LANGUAGE': {
            const code = resolveLanguage(configRead('language'), deviceLocale());
            if (code === 'en') {
                showToast('TizenTube', t('toasts.languageEnglish'));
                break;
            }
            const name = nativeName(code);
            recache(configRead('language')).then((result) => {
                showToast('TizenTube', result.ok && result.source === 'network'
                    ? t('toasts.languageRecached', { name, count: result.count })
                    : t('toasts.languageRecacheFailed', { name }));
            }, () => showToast('TizenTube', t('toasts.languageRecacheFailed', { name })));
            break;
        }
        case 'CLEAR_HIDDEN_VIDEOS':
            configWrite('hiddenVideos', []);
            showToast('TizenTube', t('toasts.hiddenVideosCleared'));
            break;
        case 'BLOCK_CHANNEL':
            blockChannel(parameters);
            showToast('TizenTube', t('toasts.channelBlocked', { name: parameters.name || parameters.id }));
            break;
        case 'BLOCK_PLAYING_CHANNEL': {
            const channel = channelFromVideoData(document.querySelector('.html5-video-player')?.getVideoData?.());
            if (!channel) break;
            blockChannel(channel);
            showToast('TizenTube', t('toasts.channelBlocked', { name: channel.name || channel.id }));
            break;
        }
        case 'FEEDBACK_REASON':
            sendFeedbackToken(parameters.token)
                .then(() => {
                    resolveCommand({
                        signalAction: {
                            signal: 'POPUP_BACK'
                        }
                    });
                    showToast('TizenTube', t('toasts.feedbackSent'));
                })
                .catch(err => console.error('TizenTube: failed to send feedback:', err));
            break;
        case 'SHARE':
            showShareQr(document.querySelector('.html5-video-player').getVideoData().video_id);
            break;
        case 'SET_PIN':
            changePin();
            break;
        case 'REMOVE_PIN':
            removePin();
            break;
        case 'SHOW_SETTINGS_BACKUP': {
            // YouTube's list gives every row the same height, so a QR code only fits as the last row and long text not at
            // all; its text pane fits any text but draws no QR code. Hence two screens: the QR code, then the code itself.
            const code = exportSettings();
            const qrUrl = qrDataUrl(code, { level: 'L', size: targetSize(window.innerWidth, window.innerHeight) });
            if (!qrUrl) {
                showBackupCode(code, 'settings.options.backup.instructionsNoQr');
                break;
            }
            showModal({ title: t('settings.options.backup.title') }, overlayPanelItemListRenderer([
                buttonItem(
                    { title: t('settings.options.backup.title'), subtitle: t('settings.options.backup.subtitle') },
                    { icon: 'SETTINGS', secondaryIcon: 'CHEVRON_RIGHT' },
                    [{ customAction: { action: 'SHOW_SETTINGS_BACKUP_CODE' } }]
                ),
                QrCodeRenderer(qrUrl)
            ]), 'tt-settings-backup-modal');
            break;
        }
        case 'SHOW_SETTINGS_BACKUP_CODE':
            showBackupCode(exportSettings(), 'settings.options.backup.instructions');
            break;
        case 'SHOW_GUIDE_BUTTONS':
            showGuideSettings('SHOW_GUIDE_BUTTONS', parameters);
            break;
        case 'RELOAD_GUIDE_OPTIONS':
            showGuideSettings(parameters.settingType, true);
            break;
        case 'MOVE_GUIDE_BUTTON':
            showGuideSettings('MOVE_GUIDE_BUTTON', parameters);
            break;
        case 'SHOW_GUIDE_SETTINGS':
            showGuideSettings(parameters);
            break;
        case 'ADD_OR_REMOVE_CHANNEL_TO_SIDEBAR':
            toggleChannel(parameters);
            showToast(t('toasts.sidebarContentsUpdated.title'), t('toasts.sidebarContentsUpdated.subtitle'));
            break;
        case 'SCREEN_OFF':
            screenOff();
            break;
    }
}

// YouTube moved the "Not interested" / "Don't recommend channel" feedback tokens
// out of the long press menu into an engagement panel (see getFeedbackPanel in
// adblock.js). Fetch the panel first, then send the feedback with the token it
// returns (token 0 = "Not interested", token 1 = "Don't recommend channel").
// If YouTube asks for a dismissal reason, present the reasons in a modal and send
// the selected one (see FEEDBACK_REASON).
async function markFeedback(parameters, tokenIndex, showReasons) {
    try {
        const tokens = await getFeedbackPanelTokens(parameters.panelId, parameters.params);
        const token = tokens[tokenIndex];
        if (!token) return;

        const response = await sendFeedbackToken(token);
        if (!showReasons) return;

        const dismissal = response?.feedbackResponses?.[0]?.followUpDialog?.dismissalFollowUpRenderer;
        const reasons = dismissal?.reasons;
        if (!Array.isArray(reasons) || !reasons.length) return;

        const buttons = reasons
            .map((reason) => reason?.dismissalReasonTextRenderer ?? reason)
            .map((reason) => ({
                title: extractText(reason.text ?? reason.title),
                token: reason.feedback?.feedbackEndpoint?.feedbackToken ?? reason.token
            }))
            .filter((reason) => reason.title && reason.token)
            .map((reason) => buttonItem(
                { title: reason.title },
                null,
                [
                    {
                        signalAction: {
                            signal: 'POPUP_BACK'
                        }
                    },
                    {
                        customAction: {
                            action: 'FEEDBACK_REASON',
                            parameters: { token: reason.token }
                        }
                    }
                ]
            ));
        if (!buttons.length) return;
        showModal(extractText(dismissal.dismissalReasonsPrompt), overlayPanelItemListRenderer(buttons), 'tt-feedback-reasons');
    } catch (err) {
        console.error('TizenTube: failed to mark feedback:', err);
    }
}

function extractText(text) {
    if (!text) return '';
    if (text.simpleText) return text.simpleText;
    if (text.content) return text.content;
    if (Array.isArray(text.runs)) return text.runs.map((run) => run?.text ?? '').join('');
    return String(text);
}

function forgetIfWatched(item) {
    const left = forgetWatched(window.queuedVideos.videos, item, playingVideoId(), window.queuedVideos.lastVideoId);
    window.queuedVideos.videos = left.videos;
    window.queuedVideos.lastVideoId = left.lastId;
}

// Update check for the Android / Cobalt build: reads this repository's latest GitHub release and offers the matching APK.
// Samsung and other builds have no installer; they use features/staleBuildNotice.js instead.

import { buttonItem, showModal, showToast, overlayPanelItemListRenderer, overlayMessageRenderer } from '../ui/ytUI.js';
import { configRead, configWrite } from '../config.js';
import { t } from '../translations/t.js';
import { compareVersions, getCompatibleApkUrl } from '../utils/updateRelease.js';
import { REMIND_LATER_SECONDS, assetSize, formatSize, isCheckDue, plainNotes, shouldAnnounce } from '../utils/updatePolicy.js';

const LATEST_RELEASE_URL = 'https://api.github.com/repos/whoisjayd/TizenTube/releases/latest';

// A few seconds after start, so the update pop-up is not wiped by the home page loading. Quiet when offline.
setTimeout(() => {
    if (!(window.h5vcc && window.h5vcc.tizentube && configRead('enableUpdater'))) return;
    const now = Date.now();
    if (!isCheckDue({ now, lastCheck: configRead('lastUpdateCheck'), remindUntilSeconds: configRead('dontCheckUpdateUntil') })) {
        console.info('Skipping the update check until it is due again.');
        return;
    }
    checkForUpdates(false);
}, 2500);

function getLatestRelease() {
    return fetch(LATEST_RELEASE_URL, { headers: { Accept: 'application/vnd.github+json' } }).then((response) => {
        if (!response.ok) throw new Error('GitHub answered ' + response.status);
        return response.json();
    });
}

function closePopup() {
    return { signalAction: { signal: 'POPUP_BACK' } };
}

function updateButtons(downloadUrl, latestVersion, size) {
    const subtitle = size ? t('settings.options.updater.updateNow.subtitleSize', { size }) : t('settings.options.updater.updateNow.subtitle');
    return [
        buttonItem({ title: t('settings.options.updater.updateNow.title'), subtitle }, { icon: 'DOWN_ARROW' }, [
            { customAction: { action: 'UPDATE_DOWNLOAD', parameters: downloadUrl } },
            closePopup(),
        ]),
        buttonItem({ title: t('settings.options.updater.remindLater.title'), subtitle: t('settings.options.updater.remindLater.subtitle') }, { icon: 'SEARCH_HISTORY' }, [
            { customAction: { action: 'UPDATE_REMIND_LATER', parameters: Math.floor(Date.now() / 1000) + REMIND_LATER_SECONDS } },
            closePopup(),
        ]),
        buttonItem({ title: t('settings.options.updater.skipVersion.title', { version: latestVersion }), subtitle: t('settings.options.updater.skipVersion.subtitle') }, { icon: 'NOT_INTERESTED' }, [
            { customAction: { action: 'UPDATE_SKIP_VERSION', parameters: latestVersion } },
            closePopup(),
        ]),
    ];
}

// manual = the person pressed "Check for updates": ignore the 12 hour limit and any skipped version, and always answer.
function checkForUpdates(manual) {
    const currentAppVersion = window.h5vcc.tizentube.GetVersion();
    configWrite('lastUpdateCheck', Date.now());

    return getLatestRelease()
        .then((release) => {
            const latestVersion = release.tag_name.replace(/^v/, '');

            if (compareVersions(latestVersion, currentAppVersion) <= 0) {
                console.info('You are using the latest version of tube.');
                if (manual) showToast(t('settings.options.updater.upToDate.title'), t('settings.options.updater.upToDate.subtitle', { version: currentAppVersion }), null);
                return;
            }
            if (!shouldAnnounce(latestVersion, configRead('skipUpdateVersion'), manual)) {
                console.info('Version ' + latestVersion + ' was skipped by the user.');
                return;
            }
            const architecture = window.h5vcc.tizentube.GetArchitecture ? window.h5vcc.tizentube.GetArchitecture() : null;
            const downloadUrl = getCompatibleApkUrl(release.assets, architecture);
            if (!downloadUrl) {
                console.error('No compatible update APK available for architecture:', architecture);
                if (manual) showToast(t('settings.options.updater.checkFailed.title'), t('settings.options.updater.noCompatibleApk'), null);
                return;
            }
            console.info(`New version available: ${latestVersion} (current: ${currentAppVersion})`);
            const published = release.published_at ? new Date(release.published_at).toLocaleDateString() : '';
            const notes = plainNotes(release.body);
            const buttons = updateButtons(downloadUrl, latestVersion, formatSize(assetSize(release.assets, downloadUrl)));
            // An empty message keeps the overlay CSS from breaking after the first button press.
            buttons.push(overlayMessageRenderer(' '));
            if (published) buttons.push(overlayMessageRenderer(t('settings.options.updater.releaseDate', { date: published })));
            if (notes) buttons.push(overlayMessageRenderer(notes));

            showModal(
                {
                    title: t('settings.options.updater.updateAvailable.title'),
                    subtitle: t('settings.options.updater.updateAvailable.subtitle', { latestVersion, currentVersion: currentAppVersion }),
                },
                overlayPanelItemListRenderer(buttons),
                'tt-update-modal',
                false
            );
        })
        .catch((error) => {
            console.error('Error fetching the latest release:', error);
            // Being offline at startup is normal; only a person who asked gets told.
            if (manual) showToast(t('settings.options.updater.checkFailed.title'), t('settings.options.updater.checkFailed.subtitle'), null);
        });
}

export default checkForUpdates;

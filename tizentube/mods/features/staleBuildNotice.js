// Version check for builds without an installer (Samsung through TizenBrew or the standalone app, and other browsers):
// is the repository ahead of the build this TV is running? TizenBrew serves tube through jsDelivr, which can keep a branch
// for up to 12 hours, so a TV can run an old build while a new one exists. raw.githubusercontent.com is cached for minutes,
// so it shows what jsDelivr has not served yet. The Android/Cobalt build has its own updater (features/updater.js).

import { configRead, configWrite } from '../config.js';
import { showModal, showToast, overlayPanelItemListRenderer, overlayMessageRenderer } from '../ui/ytUI.js';
import { t } from '../translations/t.js';
import { APP_VERSION } from '../translations/i18n.js';
import { newerVersion, REMOTE_PACKAGE_URL } from '../utils/staleBuild.js';
import { isCheckDue, shouldAnnounce } from '../utils/updatePolicy.js';

const hasInstaller = () => Boolean(window.h5vcc && window.h5vcc.tizentube);

function fetchRepositoryVersion() {
    return fetch(REMOTE_PACKAGE_URL, { cache: 'no-cache' }).then((response) => {
        if (!response.ok) throw new Error('GitHub answered ' + response.status);
        return response.json();
    });
}

// manual = the person pressed "Check for updates": always answer, with steps to take when a newer version exists.
export function checkRepositoryVersion(manual) {
    configWrite('lastVersionCheck', Date.now());
    return fetchRepositoryVersion()
        .then((pkg) => {
            const latest = newerVersion(APP_VERSION, pkg && pkg.version);
            if (!latest) {
                if (manual)
                    showToast(
                        t('settings.options.updater.upToDate.title'),
                        t('settings.options.updater.upToDate.subtitle', { version: APP_VERSION }),
                        null
                    );
                return;
            }
            if (!shouldAnnounce(latest, configRead('skipUpdateVersion'), manual)) return;
            if (!manual) {
                showToast('tube', t('toasts.staleBuild', { current: APP_VERSION, latest }));
                return;
            }
            showModal(
                {
                    title: t('settings.options.updater.updateAvailable.title'),
                    subtitle: t('settings.options.updater.updateAvailable.subtitle', {
                        latestVersion: latest,
                        currentVersion: APP_VERSION,
                    }),
                },
                overlayPanelItemListRenderer([
                    overlayMessageRenderer(t('settings.options.updater.howTo.restart')),
                    overlayMessageRenderer(t('settings.options.updater.howTo.pin', { version: latest })),
                ]),
                'tt-update-modal',
                false
            );
        })
        .catch((error) => {
            console.warn('Version check failed:', error);
            if (manual)
                showToast(t('settings.options.updater.checkFailed.title'), t('settings.options.updater.checkFailed.subtitle'), null);
        });
}

// Once every 12 hours, a few seconds after start, and quiet when offline.
setTimeout(() => {
    try {
        if (hasInstaller() || !configRead('enableVersionCheck') || APP_VERSION === 'dev') return;
        if (!isCheckDue({ now: Date.now(), lastCheck: configRead('lastVersionCheck') })) return;
        checkRepositoryVersion(false);
    } catch (err) {
        console.warn('Version check skipped:', err);
    }
}, 9000);

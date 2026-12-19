// "Check for updates" from the settings menu: the release installer on Android/Cobalt, the repository version check elsewhere.
import checkForCobaltUpdates from './updater.js';
import { checkRepositoryVersion } from './staleBuildNotice.js';

export default function checkForUpdates(manual) {
    return window.h5vcc && window.h5vcc.tizentube ? checkForCobaltUpdates(manual) : checkRepositoryVersion(manual);
}

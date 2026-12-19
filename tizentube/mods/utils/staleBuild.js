import { compareVersions } from './updateRelease.js';

// TizenBrew serves tube from jsDelivr, which can keep a branch file for up to 12 hours. When the repository already has a
// newer version than the build this TV is running, that is the cause; tell the person how to get it now.
// vetrocustom: this build is updated through Vetro, so the check (off by default) reads this repository, not whoisjayd's.
export const REMOTE_PACKAGE_URL = 'https://raw.githubusercontent.com/smikkelvriend/vetrocustom/claude/new-session-9kc512/tizentube/package.json';

// Returns the newer version string when the repository is ahead of this build, otherwise null.
export function newerVersion(running, remote) {
    if (typeof running !== 'string' || typeof remote !== 'string') return null;
    if (!/^\d+\.\d+\.\d+/.test(running) || !/^\d+\.\d+\.\d+/.test(remote)) return null;
    try {
        return compareVersions(remote, running) > 0 ? remote : null;
    } catch (err) {
        return null;
    }
}

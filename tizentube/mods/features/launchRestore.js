import { importSettings, readLaunchCode, LAUNCH_PARAM } from '../utils/settingsBackup.js';

// Restores a settings backup passed as a launch parameter, then removes it from the address so it is
// applied once and never again on a reload.
(function restoreFromLaunch() {
  try {
    const code = readLaunchCode(window.location);
    if (!code) return;
    const result = importSettings(code);
    console.info('Settings restore from launch:', result.ok ? `${result.applied.length} applied, ${result.skipped.length} skipped` : 'invalid code');
    const clean = (value) => value.replace(new RegExp('([?&#])' + LAUNCH_PARAM + '=[^&#]*&?'), '$1').replace(/[?&#]$/, '');
    if (window.history && window.history.replaceState) {
      window.history.replaceState(null, '', clean(window.location.pathname + window.location.search) + clean(window.location.hash));
    }
  } catch (err) {
    console.warn('Settings restore failed:', err);
  }
})();

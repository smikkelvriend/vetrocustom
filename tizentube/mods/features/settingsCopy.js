import { appliedRecommendations, configChangeEmitter, configRead, configWrite, defaultConfig, cloneJSON, isNewInstall } from '../config.js';
import { exportSettings, importSettings } from '../utils/settingsBackup.js';
import { keepSettingsCopy } from '../utils/settingsCopy.js';

// Changes all the time while watching, and says little after a new installation.
const NOT_KEPT = ['resumePositions'];
// The first start writes down the order of the sidebar by itself: not a choice that should win from the copy.
const FILLED_IN = 'sidebarContentsOrder';
const URL = '/tizentube/settings-copy';
const BACK_KEY = 'tt.copy.back'; // how many settings came back, for the message after the reload (ui/ui.js)

/** @returns {number} settings that came back at this start; asks once */
export function settingsCameBack() {
  const count = Number(window.sessionStorage && window.sessionStorage.getItem(BACK_KEY)) || 0;
  if (count) window.sessionStorage.removeItem(BACK_KEY);
  return count;
}

async function request(code) {
  const response = await fetch(URL, code === undefined ? {} : { method: 'POST', body: code });
  if (!response.ok) throw new Error('Settings copy: ' + response.status);
  const answer = await response.json();
  if (!answer || answer.ok !== true) throw new Error('Settings copy: no answer from Vetro');
  return answer;
}

function restore(code) {
  // A backup says nothing about settings at their default, so what the first start chose for this TV has to go first.
  const chosen = appliedRecommendations.map((key) => [key, configRead(key)]);
  for (const [key] of chosen) configWrite(key, cloneJSON(defaultConfig[key]));
  const count = importSettings(code).applied.length;
  // Nothing applied means nothing stored: the next start would look like a new installation again, and reload for ever.
  if (count) {
    window.sessionStorage.setItem(BACK_KEY, String(count));
    return true;
  }
  for (const [key, value] of chosen) configWrite(key, value);
  return false;
}

// Only the standalone app has its own service to ask.
if (window.location.hostname === 'localhost') {
  try {
    keepSettingsCopy({
      isNew: isNewInstall,
      storage: window.localStorage,
      request,
      current: () => exportSettings(NOT_KEPT),
      restore,
      onChange: (changed) => configChangeEmitter.addEventListener('configChange', (event) => changed(event.detail.key !== FILLED_IN)),
      reload: () => window.location.reload(),
    });
  } catch (err) {
    console.warn('Settings copy off:', err);
  }
}

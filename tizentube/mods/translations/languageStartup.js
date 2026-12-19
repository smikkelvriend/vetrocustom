import { configRead, configChangeEmitter } from '../config.js';
import { initLanguage, loadLanguage, recache, resolveLanguage, deviceLocale } from './i18n.js';

// Apply the saved language before the first screen is built. A cache hit is instant; a miss shows English until the download lands.
try {
    initLanguage(configRead('language')).catch((err) => console.warn('Language load failed:', err));
} catch (err) {
    console.warn('Language init failed:', err);
}

// Picking another language in settings loads it straight away; the menus are rebuilt each time they open, so no refresh is needed.
configChangeEmitter.addEventListener('configChange', (event) => {
    if (event.detail && event.detail.key === 'language') {
        loadLanguage(resolveLanguage(event.detail.value, deviceLocale())).catch((err) => console.warn('Language load failed:', err));
    }
});

export { recache };

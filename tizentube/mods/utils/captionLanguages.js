import languages from '../translations/languageNames.js';

// Languages YouTube can auto-translate captions into, shared by the caption features.
export const LANGUAGE_CODES = [
    "af", "sq", "am", "ar", "hy", "as", "az", "eu", "be", "bn", "bs", "bg",
    "my", "ca", "zh-CN", "zh-TW", "zh-HK", "hr", "cs", "da", "nl", "en", "et",
    "fil", "fi", "fr", "gl", "ka", "de", "el", "gu", "he", "hi", "hu", "is",
    "id", "ga", "it", "ja", "kn", "kk", "km", "ko", "ky", "lo", "lv", "lt",
    "mk", "ms", "ml", "mt", "mr", "mn", "ne", "no", "or", "fa", "pl", "pt",
    "pa", "ro", "ru", "sr", "si", "sk", "sl", "es", "sw", "sv", "ta", "te",
    "th", "tr", "uk", "ur", "uz", "vi", "cy", "yi", "yo", "zu"
];

// Return an object mapping language code -> localized language name.
export function getComprehensiveLanguageList() {
    try {
        const map = {};
        LANGUAGE_CODES.forEach((code) => {
            if (code.includes("-")) {
                const [lang, region] = code.split("-");
                const languageName = languages.language.standard.long[lang] || code;
                const regionName = languages.region.long[region] || region;
                map[code] = `${languageName} (${regionName})`;
            } else {
                const name = languages.language.standard.long[code] || code;
                map[code] = name;
            }
        });
        return map;
    } catch {
        const fallback = {};
        LANGUAGE_CODES.forEach((c) => (fallback[c] = c));
        return fallback;
    }
}

// First of the recommended languages. The titles are in the language of the TV, so they are told apart by their order:
// "Recommended languages" comes before "Other languages", and is left out when there are none.
export function userLanguagePlace(items) {
    const titles = [];
    items.forEach((item, index) => { if (item.overlayMessageRenderer) titles.push(index); });
    if (!titles.length) return 0;
    return titles.length > 1 ? titles[0] + 1 : titles[0];
}

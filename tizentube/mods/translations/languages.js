// Languages tube publishes (lang/<code>.json), by native name so a person can find theirs in any language.
// `rtl` is informational: YouTube's own renderers decide text direction, tube only supplies the strings.
// Add a language here and create lang/<code>.json; scripts/lang.mjs checks the files against this list.
export const LANGUAGES = [
    ['ar', 'العربية', true],
    ['az', 'Azərbaycanca'],
    ['bg', 'Български'],
    ['bn', 'বাংলা'],
    ['ca', 'Català'],
    ['cs', 'Čeština'],
    ['da', 'Dansk'],
    ['de', 'Deutsch'],
    ['el', 'Ελληνικά'],
    ['es', 'Español'],
    ['et', 'Eesti'],
    ['eu', 'Euskara'],
    ['fa', 'فارسی', true],
    ['fi', 'Suomi'],
    ['fr', 'Français'],
    ['ga', 'Gaeilge'],
    ['gl', 'Galego'],
    ['he', 'עברית', true],
    ['hi', 'हिन्दी'],
    ['hu', 'Magyar'],
    ['id', 'Bahasa Indonesia'],
    ['it', 'Italiano'],
    ['ja', '日本語'],
    ['ko', '한국어'],
    ['lt', 'Lietuvių'],
    ['lv', 'Latviešu'],
    ['ms', 'Bahasa Melayu'],
    ['nb', 'Norsk bokmål'],
    ['nl', 'Nederlands'],
    ['pl', 'Polski'],
    ['pb', 'Português (Brasil)'],
    ['pt', 'Português'],
    ['ro', 'Română'],
    ['ru', 'Русский'],
    ['sk', 'Slovenčina'],
    ['sl', 'Slovenščina'],
    ['sq', 'Shqip'],
    ['sv', 'Svenska'],
    ['sw', 'Kiswahili'],
    ['th', 'ไทย'],
    ['tl', 'Filipino'],
    ['tr', 'Türkçe'],
    ['uk', 'Українська'],
    ['ur', 'اردو', true],
    ['vi', 'Tiếng Việt'],
    ['zh', '中文（简体）'],
    ['zt', '中文（繁體）'],
];

const BY_CODE = {};
for (const [code, name, rtl] of LANGUAGES) BY_CODE[code] = { code, name, rtl: !!rtl };

export function isSupported(code) {
    return Object.prototype.hasOwnProperty.call(BY_CODE, code);
}

export function nativeName(code) {
    return isSupported(code) ? BY_CODE[code].name : code;
}

// Maps a browser or YouTube locale ("pt-BR", "zh_TW", "nb-NO") to a published language code, or 'en'.
export function matchLocale(locale) {
    if (typeof locale !== 'string' || !locale) return 'en';
    const lower = locale.replace('_', '-').toLowerCase();
    if (lower === 'zh-tw' || lower === 'zh-hk' || lower === 'zh-mo' || lower.indexOf('zh-hant') === 0) return 'zt';
    if (lower === 'pt-br') return 'pb';
    const base = lower.split('-')[0];
    if (base === 'no' || base === 'nn') return 'nb';
    if (base === 'iw') return 'he';
    if (base === 'in') return 'id';
    if (base === 'fil') return 'tl';
    return isSupported(base) ? base : 'en';
}

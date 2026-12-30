'use strict';
// Where everything sits in the dashboard: nine groups in the side menu, each with its parts (the tabs under the page title), the
// old addresses that lead to them, and one entry per setting for the search. Each setting has exactly one place; the dashboard's
// panels (sections and the containers its render functions paint) are unchanged and are only shown through these parts.
//
// A part names the panel it shows (a <section> id of the dashboard) and, where that panel has views of its own, which one:
//   ui        the Vetro UI view (overview, launcher, tuner, osd)
//   settings  the views of Settings and controls it shows (a key of SETTINGS_VIEWS)
//   quick     the Quick settings panel (its id is the section id; QUICK_READS says what each one reads)
// A setting names its group and part and how it is found on the page: `item` (a data-quick-item key), `id` (an element id), or
// neither (the part as a whole, for the TV's own values that the TV lists itself). `dock` is the launcher tab it sits in.
//
// Plain ES5: the dashboard embeds this as JSON, and the tests read it directly.

var GROUPS = [
    {id: 'launcher-home', label: 'Launcher & Home', desc: 'What the Home key opens, and what the TV shows when it comes on.', icon: 'home', parts: [
        {id: 'launcher', label: 'Launcher', panel: 'vetroui', ui: 'launcher'},
        {id: 'overview', label: 'Overview', panel: 'vetroui', ui: 'overview'},
        {id: 'arn0', label: 'Arn0 Home', panel: 'q-arn0', quick: true}]},
    {id: 'picture-sound', label: 'Picture & sound', desc: 'Live TV, the displays Vetro draws on the TV, and the TV’s own picture and sound.', icon: 'picture', parts: [
        {id: 'tuner', label: 'Live TV', panel: 'vetroui', ui: 'tuner'},
        {id: 'osd', label: 'On-screen displays', panel: 'vetroui', ui: 'osd'},
        {id: 'tv', label: 'TV picture and sound', panel: 'tvsettings', settings: 'picture-sound'},
        {id: 'inputs', label: 'Inputs', panel: 'tvsettings', settings: 'inputs'}]},
    {id: 'privacy-ads', label: 'Privacy & ads', desc: 'What the TV sends about you, and the voice assistants that listen.', icon: 'privacy', parts: [
        {id: 'tracking', label: 'Tracking', panel: 'q-tracking', quick: true},
        {id: 'voice', label: 'Voice assistants', panel: 'q-voice', quick: true},
        {id: 'status', label: 'Privacy status', panel: 'tvsettings', settings: 'privacy'}]},
    {id: 'performance', label: 'Performance', desc: 'Free memory and start faster: stop what you don’t use.', icon: 'performance', parts: [
        {id: 'background', label: 'Background services', panel: 'q-performance', quick: true}]},
    {id: 'remote', label: 'Remote', desc: 'Shortcuts on the remote, the key interception and Samsung’s key pop-ups.', icon: 'remote', parts: [
        {id: 'remapper', label: 'Remapper', panel: 'remote'},
        {id: 'keys', label: 'Send keys', panel: 'tvsettings', settings: 'keys'},
        {id: 'youtube', label: 'YouTube link', panel: 'q-youtube', quick: true}]},
    {id: 'apps', label: 'Apps', desc: 'Every app on the TV: switch off, remove, keep removed.', icon: 'apps', parts: [
        {id: 'list', label: 'Apps and processes', panel: 'apps'},
        {id: 'manage', label: 'Disable and keep removed', panel: 'q-apps', quick: true},
        {id: 'uninstall', label: 'Uninstall', panel: 'q-uninstall', quick: true, advanced: true}]},
    {id: 'shards', label: 'Shards', desc: 'Plugins written by other people. They run on your TV with Vetro’s own access.', icon: 'shards', parts: [
        {id: 'shards', label: 'Vetro Shards', panel: 'plugins'}]},
    {id: 'network', label: 'Network & integrations', desc: 'DNS blocking, Home Assistant and how the TV is connected.', icon: 'network', parts: [
        {id: 'dns', label: 'DNS blocking', panel: 'dns'},
        {id: 'home-assistant', label: 'Home Assistant', panel: 'mqtt'},
        {id: 'connection', label: 'Connection', panel: 'tvsettings', settings: 'network'},
        {id: 'advanced', label: 'Advanced', panel: 'q-network', quick: true, advanced: true}]},
    {id: 'system', label: 'System & maintenance', desc: 'Updates, backups, diagnostics and putting the TV back as it was.', icon: 'system', parts: [
        {id: 'general', label: 'Updates and backup', panel: 'q-system', quick: true},
        {id: 'monitor', label: 'Resource monitor', panel: 'dashboard'},
        {id: 'info', label: 'TV information', panel: 'tvsettings', settings: 'device'},
        {id: 'history', label: 'Session history', panel: 'actions'},
        {id: 'advanced', label: 'Advanced', panel: 'q-system-advanced', quick: true, advanced: true}]}
];

// The views of Settings and controls each part shows (its old group tabs are hidden; the section buttons stay for groups of two or more).
var SETTINGS_VIEWS = {'picture-sound': ['picture', 'audio', 'advanced'], inputs: ['sources'], privacy: ['privacy'], network: ['network'], device: ['device', 'catalog'], keys: []};

// What each Quick settings panel reads from the TV when it is shown (the readers of the dashboard's QUICK_READERS).
var QUICK_READS = {'q-tracking': ['wins', 'dns', 'hbbtv'], 'q-voice': [], 'q-performance': ['leftovers', 'wins', 'perf'], 'q-apps': ['wins', 'keep'],
    'q-uninstall': ['uninstall', 'keep'], 'q-network': ['sdb'], 'q-arn0': ['arn0home', 'arn0photos'], 'q-youtube': [], 'q-system': ['pairing', 'arn0', 'tizentube', 'speed'], 'q-system-advanced': ['wins'], remote: ['wins']};

// Old addresses (the side menu's tabs, their sub-tabs and the names the page used internally) and where they lead now.
var REDIRECTS = {
    quick: 'system/general', 'quick/general': 'system/general', 'quick/privacy': 'privacy-ads/tracking', 'quick/voice': 'privacy-ads/voice',
    'quick/memory': 'performance/background', 'quick/disable': 'performance/background', 'quick/uninstall': 'apps/uninstall',
    'quick/experimental': 'performance/background', 'quick/developer': 'system/general',
    vetroui: 'launcher-home/launcher', 'vetroui/overview': 'launcher-home/overview', 'vetroui/launcher': 'launcher-home/launcher', dock: 'launcher-home/launcher',
    'vetroui/tuner': 'picture-sound/tuner', tuner: 'picture-sound/tuner', 'vetroui/osd': 'picture-sound/osd', osd: 'picture-sound/osd',
    plugins: 'shards/shards', remote: 'remote/remapper', apps: 'apps/list', processes: 'apps/list', startup: 'apps/list',
    dashboard: 'system/monitor', tvsettings: 'picture-sound/tv', 'tvsettings/sound': 'picture-sound/tv', 'tvsettings/network': 'network/connection',
    'tvsettings/privacy': 'privacy-ads/status', 'tvsettings/device': 'system/info', 'tvsettings/keys': 'remote/keys',
    dns: 'network/dns', mqtt: 'network/home-assistant', actions: 'system/history'
};

// One entry per setting: what the search shows and finds, and where it sits. Keywords are extra words people search with.
function s(group, part, title, find, keywords, extra) {
    var e = {group: group, part: part, title: title, keywords: keywords || ''};
    if (find && find.charAt(0) === '#') e.id = find.slice(1); else if (find) e.item = find;
    if (extra) Object.keys(extra).forEach(function (k) { e[k] = extra[k]; });
    return e;
}
var SETTINGS = [
    s('launcher-home', 'launcher', 'What Home opens', 'launcher', 'home key dock vetro launcher samsung home choice', {dock: 'settings'}),
    s('launcher-home', 'launcher', 'Open at power-on', 'open-at-power-on', 'startup boot standby wake turn on arn0 autostart'),
    s('launcher-home', 'launcher', 'Also over an HDMI input', 'power-on-input', 'hdmi source console input power on arn0 cec'),
    s('launcher-home', 'launcher', 'Open at wake', 'show-on-wake', 'standby wake turn on launcher vetro open', {dock: 'settings'}),
    s('launcher-home', 'launcher', 'Arn0 in front when the TV goes off', 'park-at-standby', 'standby channel tv plus first front power off experimental'),
    s('launcher-home', 'launcher', 'Custom launcher', 'custom-launcher', 'own app another app home key arn0 projectivy', {dock: 'settings'}),
    s('launcher-home', 'launcher', 'App row', '#dockRow', 'order tiles samsung row custom tiles names pictures icon library', {dock: 'row'}),
    s('launcher-home', 'launcher', 'Clock', 'clock', 'time 12 24 hour above the bar', {dock: 'row'}),
    s('launcher-home', 'launcher', 'Name of the selected tile', 'name-labels', 'labels titles text icons dock names under icons', {dock: 'row'}),
    s('launcher-home', 'launcher', 'Reduce motion', 'reduce-motion', 'animations still', {dock: 'row'}),
    s('launcher-home', 'launcher', 'All apps', '#dockApps', 'hide apps store tv-store apps2samsung', {dock: 'apps'}),
    s('launcher-home', 'launcher', 'Control center', 'control-center', 'cards tasks audio picture sleep', {dock: 'cards'}),
    s('launcher-home', 'launcher', '“Control center” under the bar', 'cards-hint', 'hint label down', {dock: 'cards'}),
    s('launcher-home', 'launcher', 'Sources page', 'sources-page', 'hdmi inputs sources up', {dock: 'settings'}),
    s('launcher-home', 'launcher', 'Samsung’s pictures for HDMI tiles', 'useSourceImages', 'hdmi pictures source images', {dock: 'settings'}),
    s('launcher-home', 'launcher', 'Only connected inputs', 'connectedSourcesOnly', 'hdmi plugged connected sources', {dock: 'settings'}),
    s('launcher-home', 'launcher', 'Hide TV', 'hideTvSource', 'antenna tuner input sources', {dock: 'settings'}),
    s('launcher-home', 'launcher', 'Close idle Samsung Home', 'close-idle-home', 'memory standby', {dock: 'settings'}),
    s('launcher-home', 'launcher', 'Fix TizenTube', 'fix-tizentube', 'youtube icon', {dock: 'settings'}),
    s('launcher-home', 'launcher', 'Launcher troubleshooting', 'launcher-tools', 'rebuild app list log refresh', {dock: 'settings'}),
    s('launcher-home', 'launcher', 'Samsung Home', 'samsung-home', 'disable csfs smart hub advanced', {dock: 'settings', advanced: true}),
    s('launcher-home', 'arn0', 'Apps on Arn0’s Home', '#arn0Home', 'arn0 home row order rename apps consoles hdmi names'),
    s('picture-sound', 'tuner', 'Vetro TV Tuner', 'tuner', 'live tv channels guide epg banner'),
    s('picture-sound', 'osd', 'Volume bar', 'volume-pill', 'volume position edge pill'),
    s('picture-sound', 'osd', 'Receiver volume', 'receiver-volume', 'hdmi arc earc receiver volume level experimental'),
    s('picture-sound', 'osd', 'Bluetooth volume', 'bluetooth-volume', 'bluetooth speaker headphones volume level experimental'),
    s('picture-sound', 'osd', 'Optical volume', 'optical-volume', 'optical spdif toslink volume level experimental'),
    s('picture-sound', 'osd', 'Number pad', 'number-pad', '123 digits channel number'),
    s('picture-sound', 'tv', 'TV picture and sound settings', null, 'picture brightness contrast backlight sound mode audio volume mute advanced picture'),
    s('picture-sound', 'inputs', 'Inputs', null, 'hdmi source switch input'),
    s('privacy-ads', 'tracking', 'Stop viewing-data collection', 'telemetry', 'acr tracking logs telemetry'),
    s('privacy-ads', 'tracking', 'Disable Samsung remote support', 'remotesupport', 'support remote access'),
    s('privacy-ads', 'tracking', 'Disable Wi-Fi presence', 'wifipresence', 'wifi presence phone'),
    s('privacy-ads', 'tracking', 'All advertising and tracking', 'tracking-all', 'ads advertising tracking'),
    s('privacy-ads', 'tracking', 'Disable HbbTV', 'hbbtv', 'red button hbbtv'),
    s('privacy-ads', 'voice', 'All voice assistants', 'voice-all', 'microphone voice'),
    s('privacy-ads', 'voice', 'Alexa', 'alexa', 'amazon voice'),
    s('privacy-ads', 'voice', 'Google Assistant', 'google', 'voice'),
    s('privacy-ads', 'voice', 'Bixby', 'bixby', 'samsung voice'),
    s('privacy-ads', 'voice', 'Voice services', 'voice', 'microphone'),
    s('privacy-ads', 'status', 'Privacy status', null, 'do not track acr advertising id consent'),
    s('performance', 'background', 'Disable Multi View autostart', 'multiscreen', 'multi view'),
    s('performance', 'background', 'Stop Ambient', 'ambient', 'ambient mode'),
    s('performance', 'background', 'Disable AirPlay', 'airplay', 'apple cast'),
    s('performance', 'background', 'Samsung TV Plus', 'tvplus', 'tv plus channels'),
    s('performance', 'background', 'Vision AI', 'vision-ai', 'ai'),
    s('performance', 'background', 'Gaming Hub', 'gaming-hub', 'games cloud'),
    s('performance', 'background', 'SmartThings', 'smartthings', 'iot'),
    s('performance', 'background', 'SmartThings Find', 'smartthings-find', 'find'),
    s('performance', 'background', 'Sound Sensor and Pet Care', 'sound-sensor', 'microphone pet'),
    s('performance', 'background', 'Clear leftovers', 'leftovers', 'storage cache clean free space'),
    s('performance', 'background', 'Extra performance mode', 'performance', 'memory close apps experimental'),
    s('performance', 'background', 'Quick boot', 'quickboot', 'start faster boot experimental'),
    s('remote', 'remapper', 'Remapper shortcuts', '#saveRule', 'shortcut button key remap listen'),
    s('remote', 'remapper', 'Remote interception', '#filter', 'interception keys'),
    s('remote', 'remapper', 'Hide remote key guides', 'keyguides', 'guide pop-up picture remote experimental'),
    s('remote', 'keys', 'Send keys', null, 'remote buttons arrows ok back'),
    s('remote', 'youtube', 'Open a YouTube link on the TV', '#playLink', 'youtube link url send play video phone cast tizentube'),
    s('apps', 'list', 'Apps and processes', null, 'disable uninstall stop start at boot auto restart processes startup flags'),
    s('apps', 'manage', 'Netflix', 'app-netflix'), s('apps', 'manage', 'Prime Video', 'app-primevideo', 'amazon'),
    s('apps', 'manage', 'YouTube', 'app-youtube'), s('apps', 'manage', 'Apple TV', 'app-appletv'),
    s('apps', 'manage', 'Internet browser', 'app-browser', 'web'), s('apps', 'manage', 'Gallery', 'app-gallery', 'photos'),
    s('apps', 'manage', 'Disney+', 'app-disney'), s('apps', 'manage', 'Spotify', 'app-spotify', 'music'),
    s('apps', 'manage', 'Xbox', 'app-xbox', 'games'), s('apps', 'manage', 'GeForce NOW', 'app-geforce', 'games'),
    s('apps', 'manage', 'Amazon Luna', 'app-luna', 'games'), s('apps', 'manage', 'Samsung Health', 'app-health', 'fitness'),
    s('apps', 'manage', 'Keep removed apps removed', 'keep-removed', 'reinstall uninstall allow again'),
    s('apps', 'manage', 'Disable background app delivery', 'delivery', 'auto install updates samsung apps'),
    s('apps', 'manage', 'Keep TV-Store running with the TV', 'tvstoreboot', 'tv-store boot experimental'),
    s('apps', 'uninstall', 'Uninstall apps that came with the TV', '#quickUninstall', 'remove delete preinstalled factory apps', {advanced: true}),
    s('shards', 'shards', 'Vetro Shards', null, 'plugins install developer mode catalog'),
    s('network', 'dns', 'DNS blocking', '#dnsEnabled', 'ads domains block observe filter'),
    s('network', 'home-assistant', 'Home Assistant (MQTT)', '#mqttEnabled', 'mqtt broker home assistant rules'),
    s('network', 'connection', 'Network connection', null, 'ip address mac wifi ethernet gateway dns server'),
    s('network', 'advanced', 'Allow SDB from the local network', 'sdb-access', 'sdb apps2samsung tizen studio developer', {advanced: true}),
    s('system', 'general', 'Check this TV', 'self-check', 'check test works problem self test report arn0 tizentube'),
    s('system', 'general', 'Update everything', 'update-all', 'update all vetro arn0 tizentube at once'),
    s('system', 'general', 'Software update', '#checkUpdate', 'update version rollback previous'),
    s('system', 'general', 'Update notices', '#autoUpdateCheck', 'check for updates github'),
    s('system', 'general', 'Arn0 Launcher update', 'arn0-update', 'arn0 launcher update github custom launcher'),
    s('system', 'general', 'TizenTube update', 'tizentube-update', 'tizentube youtube tizentubeold update github'),
    s('system', 'general', 'Settings file', '#quickBackup', 'backup save load export import'),
    s('system', 'general', 'Diagnostic report', '#downloadDiagnostics', 'diagnostics report json'),
    s('system', 'general', 'Require pairing', 'pairing', 'code password security browser'),
    s('system', 'monitor', 'Resource monitor', null, 'cpu memory ram disk network live'),
    s('system', 'info', 'TV information', null, 'model firmware region tizen version catalog'),
    s('system', 'history', 'Session history', null, 'log changes'),
    s('system', 'advanced', 'Block firmware and software updates', 'firmware', 'firmware update root', {advanced: true}),
    s('system', 'advanced', 'Restore the TV', '#quickRestore', 'reset undo put back', {advanced: true}),
    s('system', 'advanced', 'Remove Vetro', '#quickRemove', 'uninstall vetro delete data', {advanced: true})
];

function findPart(group, part) {
    var g = GROUPS.filter(function (x) { return x.id === group; })[0];
    if (!g) return null;
    var p = part ? g.parts.filter(function (x) { return x.id === part; })[0] : g.parts[0];
    return p ? {group: g, part: p} : null;
}
// An address (a hash without '#': "group/part", "group", or an old name) to {group, part, item}: an unknown one is null.
// A trailing "/<setting>" (an item or id of SETTINGS) is kept for the page to scroll to.
function resolve(address) {
    var path = String(address || '').replace(/^#/, '').trim().toLowerCase();
    if (!path || path.length > 120 || !/^[a-z0-9/_-]+$/.test(path)) return null;
    var bits = path.split('/'), item = null;
    if (REDIRECTS[path]) { bits = REDIRECTS[path].split('/'); }
    else if (REDIRECTS[bits[0] + '/' + bits[1]]) { item = bits[2] || null; bits = REDIRECTS[bits[0] + '/' + bits[1]].split('/'); }
    else if (REDIRECTS[bits[0]] && !findPart(bits[0])) { item = bits[1] || null; bits = REDIRECTS[bits[0]].split('/'); }
    else item = bits[2] || null;
    var found = findPart(bits[0], bits[1]) || findPart(bits[0]);
    if (!found) return null;
    var setting = item ? SETTINGS.filter(function (e) { return (e.item && e.item.toLowerCase() === item) || (e.id && e.id.toLowerCase() === item); })[0] : null;
    return {group: found.group.id, part: found.part.id, setting: setting && setting.group === found.group.id ? setting : null};
}
// Settings that match a search: every word of the query in the title, the keywords, or the group's or part's name.
function search(query) {
    var words = String(query || '').toLowerCase().split(/\s+/).filter(Boolean);
    if (!words.length) return [];
    return SETTINGS.filter(function (e) {
        var where = findPart(e.group, e.part), text = (e.title + ' ' + e.keywords + ' ' + where.group.label + ' ' + where.part.label).toLowerCase();
        return words.every(function (w) { return text.indexOf(w) >= 0; });
    });
}

module.exports = {GROUPS: GROUPS, SETTINGS: SETTINGS, REDIRECTS: REDIRECTS, SETTINGS_VIEWS: SETTINGS_VIEWS, QUICK_READS: QUICK_READS,
    findPart: findPart, resolve: resolve, search: search};

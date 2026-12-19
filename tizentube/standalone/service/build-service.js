const ncc = require('@vercel/ncc');
const fs = require('fs');
const path = require('path');
const { XMLParser, XMLBuilder } = require('fast-xml-parser');

// chrome-remote-interface ships the whole DevTools protocol (730 KB of JSON). The injector only calls a few Runtime and
// Page commands, so the bundle gets a copy with just those domains, command names and event names.
function trimProtocol() {
    const file = path.join(__dirname, 'transpiled/node_modules/chrome-remote-interface/lib/protocol.json');
    const full = JSON.parse(fs.readFileSync(file, 'utf8'));
    const keep = ['Runtime', 'Page'];
    const names = (list) => (list || []).map((item) => ({ name: item.name }));
    const domains = full.domains
        .filter((d) => keep.indexOf(d.domain) !== -1)
        .map((d) => ({ domain: d.domain, commands: names(d.commands), events: names(d.events) }));
    fs.writeFileSync(file, JSON.stringify({ version: full.version, domains }));
}

// Express carries the full MIME database (150 KB). The service only answers with text, JSON, XML and a few binary types.
function trimMimeDb() {
    const file = path.join(__dirname, 'transpiled/node_modules/mime-db/db.json');
    const full = JSON.parse(fs.readFileSync(file, 'utf8'));
    const keep = /^(text\/|application\/(json|javascript|xml|octet-stream|x-www-form-urlencoded)$|image\/(png|jpeg|gif|svg\+xml|x-icon)$)/;
    const db = {};
    Object.keys(full).forEach((type) => {
        if (keep.test(type)) db[type] = full[type];
    });
    fs.writeFileSync(file, JSON.stringify(db));
}

async function build() {
    trimProtocol();
    trimMimeDb();
    const { code } = await ncc(path.join(__dirname, 'transpiled/index.js'), {
        minify: true
    });

    const fixedCode = code;

    const outDir = path.join(__dirname, 'dist');
    if (!fs.existsSync(outDir)) fs.mkdirSync(outDir);

    fs.writeFileSync(path.join(outDir, 'index.js'), fixedCode);

    // vetrocustom: ship the userscript and the translations inside the widget; the service serves them
    // (/tizentube/userScript.js, /tizentube/lang/<code>.json) instead of the TV loading them from jsDelivr.
    const userScript = path.join(__dirname, '../../dist/userScript.js');
    if (!fs.existsSync(userScript)) throw new Error('Build mods first: ' + userScript + ' is missing');
    fs.copyFileSync(userScript, path.join(outDir, 'userScript.js'));
    const langDir = path.join(__dirname, '../../lang'), langOut = path.join(outDir, 'lang');
    fs.mkdirSync(langOut, { recursive: true });
    fs.readdirSync(langDir).filter((n) => /^[a-z]{2,8}\.json$/.test(n) && n !== 'manifest.json').forEach((n) => {
        fs.copyFileSync(path.join(langDir, n), path.join(langOut, n));
    });

    fs.rmSync(path.join(__dirname, 'transpiled'), { recursive: true, force: true });
}

if (process.argv[2] === 'remove-cobalt-flags') {
    let configXml = fs.readFileSync(path.join(__dirname, '../config.xml'), 'utf8');
    fs.writeFileSync(path.join(__dirname, '../config.xml.bak'), configXml);
    configXml = configXml.replace(/^(\s*)\r?\n/gm, '$1<_blank_line_/>\n');

    const parser = new XMLParser({
        ignoreAttributes: false,
        attributeNamePrefix: '',
        parseAttributeValue: false,
        preserveOrder: true
    });
    const configObj = parser.parse(configXml);

    const widgetNode = configObj.find(node => node.widget);

    if (widgetNode && widgetNode.widget) {
        widgetNode.widget = widgetNode.widget.filter(child => {
            if (child['tizen:metadata']) {
                const attributes = child[':@'];
                if (attributes) {
                    const key = attributes.key;
                    if (
                        key === 'http://samsung.com/tv/metadata/pkgid' ||
                        key === 'http://samsung.com/tv/metadata/nativeID' ||
                        key === 'http://samsung.com/tv/metadata/native.userdata'
                    ) {
                        return false; // Remove these nodes
                    }
                }
            }
            return true;
        });

        const serviceNode = widgetNode.widget.find(child => child['tizen:service']);
        if (serviceNode && serviceNode[':@']) {
            delete serviceNode[':@']['auto-restart'];
            delete serviceNode[':@']['on-boot'];
        }
    }

    const builder = new XMLBuilder({
        ignoreAttributes: false,
        attributeNamePrefix: '',
        format: true,
        indentBy: '    ',
        suppressEmptyNode: false,
        preserveOrder: true
    });

    let updatedConfigXml = builder.build(configObj);
    updatedConfigXml = updatedConfigXml.replace(/^\s*<_blank_line_>([\s\S]*?)<\/_blank_line_>\r?\n/gm, '\n');
    updatedConfigXml = updatedConfigXml.replace(/^\s*<_blank_line_.*\/>\r?\n/gm, '\n');

    fs.writeFileSync(path.join(__dirname, '../config.xml'), updatedConfigXml);
} else if (process.argv[2] === 'set-cobalt-proxy') {
    const configXml = fs.readFileSync(path.join(__dirname, '../config.xml'), 'utf8');
    fs.writeFileSync(path.join(__dirname, '../config.xml.bak'), configXml);
    fs.writeFileSync(path.join(__dirname, '../config.xml'), configXml.replace('http://127.0.0.2:8101', 'http://tizentube:8101'));
} else build();
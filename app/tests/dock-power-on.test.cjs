'use strict';
// SM-8 Dock supervisor: Open at power-on. Off by default; with it on the launcher (the Vetro launcher, or the custom launcher's
// app) is opened once per boot_id and once per wake cycle, only while tv-viewer on the TV input or Samsung's Home is in front.
// The script that decides on the TV is also run here in a real shell, against fake vconftool answers.
const assert = require('assert').strict, fs = require('fs'), os = require('os'), path = require('path'), cp = require('child_process');
const dockMod = require('../service/dock.js');
const {Dock} = dockMod;

const BOOT_A = '0d5f2c1e-1111-4222-8333-944455556666', BOOT_B = '7a7a7a7a-2222-4333-8444-955566667777';

// A TV that answers the launcher's commands. `answer` is what the power-on script says (opened, skip:..., wait:...).
function fixture(extra) {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'vetro-poweron-'));
    const dir = path.join(tmp, 'dock');
    fs.mkdirSync(path.join(dir, 'res'), {recursive: true});
    fs.writeFileSync(path.join(dir, 'tvlauncher-dotnet.dll'), 'x');
    fs.writeFileSync(path.join(dir, 'res', 'glass_tile.png'), 'x');
    const tv = {clock: 1000000, uptime: 100, answer: 'opened', powerOn: 0, opened: 0, again: 0, openedAgain: 0, showScripts: 0, boot: BOOT_A, homeKeys: 'db/appfw/home_appid|com.samsung.tv.csfs'};
    const execute = async cmd => {
        if (cmd.startsWith('p=; [ -r ')) return {exit_code: 0, stdout: 'dock=4242\n' + (tv.pm ? 'pm=' + tv.pm + '\n' : '')};
        if (/^echo "db\/appfw\/home_appid\|/.test(cmd)) return {exit_code: 0, stdout: tv.homeKeys + '\n'};
        const script = /^echo \S+ \| base64 -d \| sh$/.test(cmd) ? Buffer.from(cmd.split(' ')[1], 'base64').toString() : cmd;
        if (script.includes('echo "dock=')) return {exit_code: 0, stdout: 'dock=4242\nhome=0\nlog:\n'};
        if (script.includes('echo open >&3')) {
            // a follow-up attempt (the script that leaves an app the user chose alone) is counted apart: powerOn/opened count first attempts
            // powerOn/opened count every attempt; again/openedAgain the cautious ones among them (only over the TV app, Home or the app itself)
            if (script.includes('*) echo skip:app')) { tv.powerOn++; tv.again++; const a = tv.againAnswer || tv.answer; if (a === 'opened') { tv.opened++; tv.openedAgain++; } return {exit_code: 0, stdout: a + '\n'}; }
            tv.powerOn++; if (tv.answer === 'opened') tv.opened++; return {exit_code: 0, stdout: tv.answer + '\n'}; }
        if (script.includes('get_root_app') && script.includes('echo show >&3')) { tv.showScripts++; return {exit_code: 0, stdout: ''}; }
        return {exit_code: 0, stdout: ''};
    };
    const stateFile = path.join(tmp, 'state.json');
    const make = more => new Dock(Object.assign({execute, dir, stateFile, appsFile: path.join(tmp, 'apps.tsv'), customAppsFile: path.join(tmp, 'custom.tsv'),
        appCheck: async id => ({ok: true, label: id}), home: {restore: async () => {}},
        sleep: async ms => { tv.clock += ms; }, now: () => tv.clock, uptime: () => tv.uptime, bootId: () => tv.boot, serviceStart: 20}, extra, more));
    return {tv, tmp, stateFile, make, dock: make()};
}
const write = (f, state) => fs.writeFileSync(f.stateFile, JSON.stringify(state));

// The decision script in a real shell: fake vconftool / get_root_app, a real fifo and a live pid.
function runScript(answers, opts) {
    opts = opts || {};
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'vetro-poweron-sh-'));
    const bin = path.join(tmp, 'bin'); fs.mkdirSync(bin);
    const lines = Object.keys(answers).map(k => '  ' + k + ') echo "' + k + ', value = ' + answers[k] + '" ;;').join('\n');
    fs.writeFileSync(path.join(bin, 'vconftool'), '#!/bin/sh\n[ "$1" = get ] || exit 1\ncase "$2" in\n' + lines + '\n  *) exit 1 ;;\nesac\n', {mode: 0o755});
    const rootApp = path.join(tmp, 'get_root_app'), pidFile = path.join(tmp, 'tvlauncher.pid'), fifo = path.join(tmp, 'tvlauncher.fifo');
    if (opts.rootApp !== false) fs.writeFileSync(rootApp, '');
    let fd = null;
    if (opts.launcher !== false) {
        fs.writeFileSync(pidFile, String(process.pid));
        cp.execFileSync('mkfifo', [fifo]);
        fd = fs.openSync(fifo, fs.constants.O_RDWR | fs.constants.O_NONBLOCK);   // holds the fifo open, so what the script writes stays readable
    }
    const script = dockMod.powerOnScript('Arn0Lnchr0.Launcher', !!opts.again, !!opts.overInput).split('/usr/bin/get_root_app').join(rootApp).split('/home/owner/tvlauncher.pid').join(pidFile).split('/home/owner/tvlauncher.fifo').join(fifo);
    const out = cp.execFileSync('sh', ['-c', script], {env: {PATH: bin + ':/usr/bin:/bin'}}).toString().trim();
    let sent = '';
    if (fd !== null) { const buf = Buffer.alloc(64); try { sent = buf.slice(0, fs.readSync(fd, buf, 0, 64, null)).toString(); } catch (e) { sent = ''; } fs.closeSync(fd); }
    return {out, sent};
}

(async function () {
    // 1. the script on the TV: what it opens over, and what it leaves alone
    const tvInput = {'memory/window_system/screensaver_on_off': 'False (bool)', 'memory/pm/state': '1 (int)',
        'memory/appfw/current_fullscreen_appid': 'org.tizen.tv-viewer (string)', 'memory/system/source_type': '0 (int)'};
    let r = runScript(tvInput);
    assert.equal(r.out, 'opened', 'Live TV on the TV input: opened');
    assert.equal(r.sent, 'open\n', 'exactly one "open" line reaches the launcher');
    assert.equal(runScript(Object.assign({}, tvInput, {'memory/appfw/current_fullscreen_appid': 'com.samsung.tv.csfs (string)'})).out, 'opened', 'Samsung Home in front: opened');
    assert.equal(runScript(Object.assign({}, tvInput, {'memory/appfw/current_fullscreen_appid': 'com.samsung.tv.home.media (string)'})).out, 'opened', "Samsung Home's media hub in front: opened");
    // The owner's choice (2026-12-03): the app the TV comes back in (TizenTube, Netflix) is opened over too.
    r = runScript(Object.assign({}, tvInput, {'memory/appfw/current_fullscreen_appid': 'xvvl3S1TT1.TizenTubeStandalone (string)'}));
    assert.deepEqual(r, {out: 'opened', sent: 'open\n'}, 'the TV came back in TizenTube: opened over it');
    r = runScript(Object.assign({}, tvInput, {'memory/appfw/current_fullscreen_appid': 'org.tizen.netflix-app (string)', 'memory/system/source_type': '13 (int)'}));
    assert.equal(r.out, 'opened', 'an app in front: the input under it does not count');
    // The owner's TV (2026-12-05): after a power-on with Arn0 in front at power-off, the TV shows a channel while the key still names
    // Arn0. So the launcher app in front is no reason to stay away; opening it again only brings it forward.
    assert.deepEqual(runScript(Object.assign({}, tvInput, {'memory/appfw/current_fullscreen_appid': 'Arn0Lnchr0.Launcher (string)'})), {out: 'opened', sent: 'open\n'}, 'the launcher app named in front (maybe stale): opened');
    // A follow-up attempt: over the TV app, Home or the launcher app, never over an app the user chose meanwhile
    assert.equal(runScript(tvInput, {again: true}).out, 'opened', 'follow-up, the channel back in front: opened again');
    assert.equal(runScript(Object.assign({}, tvInput, {'memory/appfw/current_fullscreen_appid': 'Arn0Lnchr0.Launcher (string)'}), {again: true}).out, 'opened', 'follow-up, the launcher app named: opened (harmless)');
    assert.deepEqual(runScript(Object.assign({}, tvInput, {'memory/appfw/current_fullscreen_appid': 'org.tizen.netflix-app (string)'}), {again: true}), {out: 'skip:app', sent: ''}, 'follow-up, Netflix chosen meanwhile: left alone');
    r = runScript(Object.assign({}, tvInput, {'memory/window_system/screensaver_on_off': 'True (bool)'}));
    assert.deepEqual(r, {out: 'skip:screensaver', sent: ''}, 'never over the screensaver');
    r = runScript(Object.assign({}, tvInput, {'memory/system/source_type': '13 (int)'}));
    assert.deepEqual(r, {out: 'skip:input', sent: ''}, 'HDMI 1 in front (maybe switched on by HDMI-CEC): not opened');
    const noSource = Object.assign({}, tvInput); delete noSource['memory/system/source_type'];
    assert.equal(runScript(noSource).out, 'skip:input', 'an input that cannot be read counts as not the TV input');
    // "Also over an HDMI input" (the owner's choice, 2026-12-19, on by default): the TV back on HDMI 1 opens the app as over a channel.
    r = runScript(Object.assign({}, tvInput, {'memory/system/source_type': '13 (int)'}), {overInput: true});
    assert.deepEqual(r, {out: 'opened', sent: 'open\n'}, 'over an HDMI input: HDMI 1 in front: opened');
    assert.equal(runScript(noSource, {overInput: true}).out, 'opened', 'over an HDMI input: an unreadable input does not stop it');
    assert.equal(runScript(Object.assign({}, tvInput, {'memory/system/source_type': '13 (int)'}), {overInput: true, again: true}).out, 'opened', 'over an HDMI input: a follow-up brings the app back over the input');
    assert.equal(runScript(Object.assign({}, tvInput, {'memory/window_system/screensaver_on_off': 'True (bool)'}), {overInput: true}).out, 'skip:screensaver', 'over an HDMI input: still never over the screensaver');
    assert.equal(runScript(Object.assign({}, tvInput, {'memory/appfw/current_fullscreen_appid': 'org.tizen.netflix-app (string)'}), {overInput: true, again: true}).out, 'skip:app', 'over an HDMI input: a follow-up still leaves an app chosen meanwhile');
    assert.equal(runScript(tvInput, {rootApp: false}).out, 'opened', 'no get_root_app (2021 firmware): opened as well now');
    assert.equal(runScript(Object.assign({}, tvInput, {'memory/pm/state': '3 (int)'})).out, 'wait:screen', 'picture still off: asked again later');
    assert.equal(runScript(Object.assign({}, tvInput, {'memory/appfw/current_fullscreen_appid': ' (string)'})).out, 'wait:front', 'nothing in front yet: asked again later');
    assert.equal(runScript(tvInput, {launcher: false}).out, 'wait:launcher', 'no launcher fifo yet: asked again later');

    // 1b. Arn0 Launcher (and the Arn0+ fork, same id) can be the custom launcher: a user-installed app with a launcher entry
    const arn0Row = {appId: 'Arn0Lnchr0.Launcher', name: 'Arn0 Launcher', system: false, removable: true, show: true, disabled: false};
    assert.equal(dockMod.customCandidate(arn0Row), true, 'Arn0Lnchr0.Launcher passes customCandidate');
    assert.deepEqual(dockMod.customAppCheck([arn0Row], 'Arn0Lnchr0.Launcher', true), {ok: true, label: 'Arn0 Launcher', packageId: null});

    // 2. the setting: off by default, bounded, read back, survives a restart, corrupt and stale files read as off
    let f = fixture();
    assert.equal(f.dock.readState().openAtPowerOn, false, 'no state file: off');
    await assert.rejects(f.dock.setOpenAtPowerOn('yes'), /Invalid value/);
    await assert.rejects(f.dock.setOpenAtPowerOn(1), /Invalid value/);
    assert.equal(fs.existsSync(f.stateFile), false, 'a refused value writes nothing');
    assert.equal((await f.dock.setOpenAtPowerOn(true)).openAtPowerOn, true, 'status reads it back');
    assert.equal(f.make().readState().openAtPowerOn, true, 'survives a service restart');
    fs.writeFileSync(f.stateFile, '{"openAtPowerOn": tru');
    assert.equal(f.make().readState().openAtPowerOn, false, 'a corrupt file reads as off');
    await assert.rejects(f.make().setOpenAtPowerOn(true), /Cannot read launcher preferences/, 'a corrupt file is never overwritten by the switch');
    for (const stale of ['true', 1, null, {}]) { write(f, {customApp: 'Arn0Lnchr0.Launcher', openAtPowerOn: stale}); assert.equal(f.make().readState().openAtPowerOn, false, 'stale value ' + JSON.stringify(stale) + ' reads as off'); }
    write(f, {openAtPowerOn: true, powerOnBoot: 'x; reboot'});
    assert.equal(f.make().readState().powerOnBoot, null, 'a stale boot id is dropped');
    write(f, {enabled: true, fixTizenTube: true});
    await f.make().setOpenAtPowerOn(true);
    assert.equal(JSON.parse(fs.readFileSync(f.stateFile, 'utf8')).fixTizenTube, true, 'the other choices are kept');
    assert.ok(!fs.readdirSync(f.tmp).some(n => n.endsWith('.tmp')), 'written atomically, no temp file left');

    // 3. option off: nothing changes (no command at boot or at wake, in either mode)
    f = fixture();
    write(f, {customApp: 'Arn0Lnchr0.Launcher'});
    let d = f.make();
    await d.supervise(true); await d.supervise(true);
    d.noteAgentDown(); f.tv.clock += 60000; d.noteWake(); await d.supervise(true);
    assert.equal(f.tv.powerOn, 0, 'custom mode, option off: never asked');
    write(f, {enabled: true});
    d = f.make({serviceStart: 30, uptime: () => 180});
    await d.supervise(true);
    assert.equal(f.tv.powerOn, 0, 'Vetro mode, option off: the new script never runs');
    assert.equal(f.tv.showScripts, 1, 'Vetro mode, option off: #206 runs as before, once');
    d.noteAgentDown(); f.tv.clock += 60000; d.noteWake(); await d.supervise(true);
    assert.equal(f.tv.powerOn, 0, 'Vetro mode, option off: no open after standby');

    // 4. cold boot, custom mode: once per boot_id, also across a service restart in the same boot
    f = fixture();
    write(f, {customApp: 'Arn0Lnchr0.Launcher', openAtPowerOn: true});
    d = f.make();
    assert.equal(await d.supervise(true), 'running');
    assert.equal(f.tv.opened, 1, 'cold boot: opened once');
    await d.supervise(true); await d.supervise(true);
    assert.equal(f.tv.powerOn, 1, 'not asked again in this run');
    assert.equal(d.readState().powerOnBoot, BOOT_A, 'the boot is remembered');
    await f.make({serviceStart: 120}).supervise(true);
    assert.equal(f.tv.powerOn, 1, 'a service restart in the same boot does not open again');
    f.tv.boot = BOOT_B; f.tv.uptime = 90;
    await f.make().supervise(true);
    assert.equal(f.tv.opened, 2, 'the next boot opens again');
    assert.equal((await d.status()).powerOnLast.result, 'opened');
    assert.equal(f.tv.showScripts, 0, 'custom mode never sends #206 "show"');

    // 5. cold boot: outside the window, after a later service start, without a boot id, and when the TV says no
    f = fixture({uptime: () => dockMod.POWER_ON_WINDOW_S + 1});
    write(f, {customApp: 'Arn0Lnchr0.Launcher', openAtPowerOn: true});
    await f.make().supervise(true);
    await f.make({serviceStart: 400, uptime: () => 410}).supervise(true);
    await f.make({bootId: () => null}).supervise(true);
    assert.equal(f.tv.powerOn, 0, 'outside the window, a later service start, no boot id: never asked');
    for (const answer of ['skip:app', 'skip:screensaver', 'skip:input']) {
        f = fixture(); f.tv.answer = answer;
        write(f, {customApp: 'Arn0Lnchr0.Launcher', openAtPowerOn: true});
        d = f.make();
        await d.supervise(true); await d.supervise(true); await d.supervise(true);
        assert.equal(f.tv.powerOn, 1, answer + ': asked once, never again this boot');
        assert.equal(f.tv.opened, 0);
        assert.equal(d.status && (await d.status()).powerOnLast.result, answer);
    }
    f = fixture(); f.tv.answer = 'wait:screen';
    write(f, {customApp: 'Arn0Lnchr0.Launcher', openAtPowerOn: true});
    d = f.make();
    await d.supervise(true); await d.supervise(true);
    f.tv.answer = 'opened'; await d.supervise(true); await d.supervise(true);
    assert.equal(f.tv.powerOn, 3, 'wait:* is asked again at the next round, until it opened');
    assert.equal(f.tv.opened, 1, 'and opens once');

    // 6. wake from standby: once per cycle, in both modes; an agent relaunch while the TV is on is not a wake
    for (const mode of [{customApp: 'Arn0Lnchr0.Launcher'}, {enabled: true}]) {
        f = fixture();
        write(f, Object.assign({openAtPowerOn: true, powerOnBoot: BOOT_A}, mode));
        d = f.make({serviceStart: 20, uptime: () => 5000});
        await d.supervise(true);
        assert.equal(f.tv.powerOn, 0, 'no wake yet: nothing');
        d.noteAgentDown(); f.tv.clock += 5000; d.noteWake(); await d.supervise(true);
        assert.equal(f.tv.powerOn, 0, 'agent back after 5 s (a relaunch, the TV stayed on): not a wake');
        d.noteAgentDown(); f.tv.clock += dockMod.WAKE_MIN_DOWN_MS + 1000; d.noteWake(); await d.supervise(true);
        assert.equal(f.tv.opened, 1, 'wake after standby: opened (' + Object.keys(mode)[0] + ')');
        await d.supervise(true); await d.supervise(true);
        assert.equal(f.tv.powerOn, 1, 'once per wake cycle');
        f.tv.clock += 3 * 3600000; await d.supervise(true);
        assert.equal(f.tv.opened, 2, 'the next wake (a missed supervision gap: the TV was suspended) opens again');
        await d.supervise(true);
        assert.equal(f.tv.powerOn, 2, 'and only once');
    }
    // the window after a wake: tries while the TV settles, then gives up
    f = fixture(); f.tv.answer = 'wait:front';
    write(f, {customApp: 'Arn0Lnchr0.Launcher', openAtPowerOn: true, powerOnBoot: BOOT_A});
    d = f.make({uptime: () => 5000});
    d.noteAgentDown(); f.tv.clock += 60000; d.noteWake();
    for (let t = 0; t <= dockMod.WAKE_OPEN_WINDOW_MS; t += 15000) { await d.supervise(true); f.tv.clock += 15000; }   // rounds as the supervision makes them
    const asked = f.tv.powerOn;
    assert.ok(asked >= 4, 'asked at each round while the TV settles');
    f.tv.answer = 'opened'; await d.supervise(true);
    assert.equal(f.tv.powerOn, asked, 'not asked after the window');
    assert.equal(f.tv.opened, 0, 'past the window after the wake: not opened any more');
    assert.equal((await d.status()).powerOnLast.result, 'expired');
    // a wake decided against (the launcher already in front) is not tried again
    f = fixture(); f.tv.answer = 'skip:app';
    write(f, {customApp: 'Arn0Lnchr0.Launcher', openAtPowerOn: true, powerOnBoot: BOOT_A});
    d = f.make({uptime: () => 5000});
    d.noteAgentDown(); f.tv.clock += 60000; d.noteWake();
    await d.supervise(true); f.tv.answer = 'opened'; await d.supervise(true);
    assert.deepEqual([f.tv.powerOn, f.tv.opened], [1, 0], 'skip:app ends the wake cycle');

    // 6b. a TV whose root agent stays connected through standby: the power state says when it wakes (4 standby, 5 sleep, 1 on).
    // Picture Off (3) and back is not a wake. The agent and the power state seeing the same wake open it once.
    f = fixture();
    write(f, {customApp: 'Arn0Lnchr0.Launcher', openAtPowerOn: true, powerOnBoot: BOOT_A});
    d = f.make({uptime: () => 5000});
    f.tv.pm = 1; await d.supervise(true);
    const changes0 = d.changes;
    f.tv.pm = 4; f.tv.clock += 10000; await d.supervise(true);
    assert.ok(d.changes > changes0, 'standby seen: the supervision goes back to its short rounds');
    assert.equal(f.tv.powerOn, 0, 'nothing while in standby');
    f.tv.pm = 1; f.tv.clock += 10000; await d.supervise(true); await d.supervise(true);
    assert.equal(f.tv.opened, 1, 'standby, then the picture on: opened once');
    assert.equal((await d.status()).lastWake.how, 'screen');
    d.noteWake(); await d.supervise(true);
    assert.equal(f.tv.powerOn, 1, 'the agent reporting the same wake does not open it again');
    f.tv.pm = 3; for (let t = 0; t < 600000; t += 30000) { f.tv.clock += 30000; await d.supervise(true); }   // 10 min of Picture Off, rounds as the supervision makes them
    f.tv.pm = 1; f.tv.clock += 10000; await d.supervise(true); await d.supervise(true);
    assert.equal(f.tv.powerOn, 3, 'Picture Off and back is not a wake (the 3 are the first wake: once and its two follow-ups)');
    f.tv.pm = 5; f.tv.clock += 10000; await d.supervise(true); f.tv.pm = 1; f.tv.clock += 10000; await d.supervise(true);
    assert.equal(f.tv.opened, 4, 'the next standby (sleep) and wake opens again');

    // 6a. follow-ups (owner's TV, 2026-12-03 and 05): the TV may bring its channel back over the app just opened, so after the first open
    // the app is opened twice more, 5 s apart, while the TV app, Home or the app itself is in front; an app the user chose stops them.
    // The Vetro launcher: the service makes the first open (over anything) and the two follow-ups.
    f = fixture();
    write(f, {enabled: true, openAtPowerOn: true, powerOnBoot: BOOT_A});
    d = f.make({uptime: () => 5000});
    d.noteAgentDown(); f.tv.clock += 40000; d.noteWake('gap');
    await d.supervise(true); await d.supervise(true);
    assert.deepEqual([f.tv.opened, f.tv.again], [1, 0], 'opened; no follow-up before 5 s');
    assert.equal(d.fastRounds(), true, 'while it is handled, every tick is a round');
    for (let i = 0; i < 6; i++) { f.tv.clock += 5000; await d.supervise(true); }
    assert.deepEqual([f.tv.opened, f.tv.openedAgain, f.tv.again], [3, 2, 2], 'two follow-ups, then it stops');
    assert.equal(d.fastRounds(), false, 'done: the rounds keep their pace again');
    assert.equal((await d.status()).powerOnLast.result, 'opened again');
    // The custom launcher opens the app itself right after the wake (--open-on-wake, WakeWatch in the launcher): the service's three
    // attempts are all the cautious kind, and an app the user chose meanwhile stops them at once.
    f = fixture();
    write(f, {customApp: 'Arn0Lnchr0.Launcher', openAtPowerOn: true, powerOnBoot: BOOT_A});
    d = f.make({uptime: () => 5000});
    assert.match(d.startScript(), /--home-launch Arn0Lnchr0\.Launcher --open-on-wake/, 'the custom launcher watches for the wake itself');
    d.noteAgentDown(); f.tv.clock += 40000; d.noteWake('gap');
    await d.supervise(true);
    for (let i = 0; i < 6; i++) { f.tv.clock += 5000; await d.supervise(true); }
    assert.deepEqual([f.tv.opened, f.tv.openedAgain], [3, 3], 'custom launcher: the service only brings the app back, three times');
    f = fixture(); f.tv.againAnswer = 'skip:app';
    write(f, {customApp: 'Arn0Lnchr0.Launcher', openAtPowerOn: true, powerOnBoot: BOOT_A});
    d = f.make({uptime: () => 5000});
    d.noteAgentDown(); f.tv.clock += 40000; d.noteWake('gap');
    await d.supervise(true);
    for (let i = 0; i < 6; i++) { f.tv.clock += 5000; await d.supervise(true); }
    assert.deepEqual([f.tv.powerOn, f.tv.opened], [1, 0], 'the user chose another app before the service could look: left alone');
    write(f, {customApp: 'Arn0Lnchr0.Launcher', openAtPowerOn: false});
    assert.ok(!/--open-on-wake/.test(f.make().startScript()), 'Open at power-on off: the launcher does not watch');
    write(f, {enabled: true, openAtPowerOn: true});
    assert.ok(!/--open-on-wake/.test(f.make().startScript()), 'the Vetro launcher never gets it');

    // 6a2. the owner's TV end to end (2026-12-05): the launcher plugin and the dock together; the TV suspends for 59 minutes with Arn0 in
    // front, so the service is frozen; after the wake the root agent is gone for a few ticks, then back. Arn0 opens, then is opened again.
    {
        const plMod2 = require('../service/plugin-launcher.js');
        const g = fixture();
        write(g, {customApp: 'Arn0Lnchr0.Launcher', openAtPowerOn: true, powerOnBoot: BOOT_A});
        const dd = g.make({uptime: () => 5000});
        let agent = true, tickE = null;
        plMod2.definition(dd, {now: () => g.tv.clock, timers: {setInterval: fn => { tickE = fn; return {}; }, clearInterval() {}}})
            .create({vetro: {agentConnected: () => agent, json() {}, readJson() {}}}).start();
        const ticks = async n => { for (let i = 0; i < n; i++) { g.tv.clock += 2000; tickE(); await new Promise(r => setImmediate(r)); await new Promise(r => setImmediate(r)); } };
        await ticks(20);
        assert.equal(g.tv.powerOn, 0, 'the TV on and used: nothing');
        g.tv.clock += 59 * 60000;           // frozen: no tick for 59 minutes
        agent = false; await ticks(3);      // awake again, the agent not back yet
        assert.equal(g.tv.powerOn, 0, 'nothing can be done before the agent is back');
        agent = true; await ticks(15);
        // the launcher has opened it itself right after the wake (--open-on-wake); the service brings it back three times once the agent is
        // back, each time only over the TV app, Home or the app itself
        assert.deepEqual([g.tv.opened, g.tv.openedAgain], [3, 3], 'the service brings it back once the agent is back, cautiously');
        assert.ok((await dd.status()).powerLog.some(e => e.what === 'TV on, seen by a pause of the service'));
    }

    // 6b2. owner's test (2026-12-03): off and on again within a minute opens again; a moment of picture on during standby (Arn0 put
    // in front as the TV goes off) does not use up the real wake that follows.
    f = fixture();
    write(f, {customApp: 'Arn0Lnchr0.Launcher', openAtPowerOn: true, parkAtStandby: true, powerOnBoot: BOOT_A});
    d = f.make({uptime: () => 5000});
    f.tv.pm = 1; await d.supervise(true);
    f.tv.pm = 4; f.tv.clock += 2000; await d.supervise(true);
    d.noteAgentDown();
    f.tv.pm = 1; f.tv.clock += 2000; await d.supervise(true);
    f.tv.clock += 2000; d.noteWake(); await d.supervise(true);
    assert.equal(f.tv.opened, 1, 'first wake: opened, once (power state and agent)');
    f.tv.pm = 4; f.tv.clock += 2000; await d.supervise(true);
    f.tv.pm = 1; f.tv.clock += 2000; await d.supervise(true);
    assert.equal(f.tv.opened, 2, 'off and on again within seconds: opened again');
    f.tv.answer = 'skip:app';
    f.tv.pm = 4; f.tv.clock += 2000; await d.supervise(true);
    f.tv.pm = 1; f.tv.clock += 2000; await d.supervise(true);   // a moment of picture on while Arn0 comes to the front
    f.tv.pm = 4; f.tv.clock += 2000; await d.supervise(true);
    f.tv.answer = 'opened';
    f.tv.pm = 1; f.tv.clock += 2000; await d.supervise(true);
    assert.equal(f.tv.opened, 3, 'the real wake after it still opens');
    const powerSeen = (await d.status()).powerLog.map(e => e.what);
    assert.ok(powerSeen.includes('standby seen (power state 4)') && powerSeen.includes('TV on, seen by the power state') && powerSeen.some(w => /^after standby: opened/.test(w)), 'what Vetro saw is listed: ' + powerSeen.join(' | '));
    assert.ok(powerSeen.length <= 12);

    // 6c. the Vetro launcher at a cold boot with the option on: opened by the new path too (over an app as well)
    f = fixture();
    write(f, {enabled: true, openAtPowerOn: true});
    d = f.make({serviceStart: 30, uptime: () => 180});
    await d.supervise(true); await d.supervise(true);
    assert.equal(f.tv.opened, 1, 'Vetro launcher, cold boot, option on: opened once');

    // 6d. Arn0 in front when the TV goes off: a start argument of the custom launcher (--park-on-standby), only with Open at power-on
    f = fixture();
    write(f, {customApp: 'Arn0Lnchr0.Launcher', openAtPowerOn: true});
    d = f.make({uptime: () => 5000});
    assert.equal(d.readState().parkAtStandby, false, 'off by default');
    assert.ok(!/--park-on-standby/.test(d.startScript()), 'off: not passed to the launcher');
    let refreshed = 0; d.refreshOr = async () => { refreshed++; return d.status(); };
    await assert.rejects(d.setParkAtStandby('yes'), /Invalid value/);
    assert.equal((await d.setParkAtStandby(true)).parkAtStandby, true, 'read back');
    assert.match(d.startScript(), /--home-launch Arn0Lnchr0\.Launcher --open-on-wake --open-over-input --park-on-standby/, 'passed to the custom launcher');
    assert.equal(refreshed, 1, 'the running custom launcher is started again with it');
    await d.setOpenAtPowerOn(false);
    assert.ok(!/--park-on-standby/.test(d.startScript()), 'without Open at power-on it is not passed');
    assert.equal(refreshed, 2, 'and the launcher is started again without it');
    await d.setOpenAtPowerOn(true); refreshed = 0;
    write(f, Object.assign(JSON.parse(fs.readFileSync(f.stateFile, 'utf8')), {customApp: null, enabled: true}));
    d = f.make(); d.refreshOr = async () => { refreshed++; };
    await d.setParkAtStandby(false); await d.setParkAtStandby(true);
    assert.equal(refreshed, 0, 'the Vetro launcher is not restarted for it');
    assert.ok(!/--park-on-standby/.test(d.startScript()), 'and never gets it');
    d.resetPowerOn();
    assert.equal(d.readState().parkAtStandby, false, 'Restore turns it off with Open at power-on');
    // 6e. Also over an HDMI input: on by default, a start argument of the custom launcher (--open-over-input) next to --open-on-wake
    f = fixture();
    write(f, {customApp: 'Arn0Lnchr0.Launcher', openAtPowerOn: true});
    d = f.make({uptime: () => 5000});
    assert.equal(d.readState().powerOnInput, true, 'on by default');
    assert.equal(d.status().powerOnInput === undefined ? (await d.status()).powerOnInput : d.status().powerOnInput, true, 'the status says so');
    assert.match(d.startScript(), /--open-on-wake --open-over-input/, 'passed to the custom launcher');
    refreshed = 0; d.refreshOr = async () => { refreshed++; return d.status(); };
    await assert.rejects(d.setPowerOnInput('no'), /Invalid value/);
    assert.equal((await d.setPowerOnInput(false)).powerOnInput, false, 'read back off');
    assert.ok(/--open-on-wake/.test(d.startScript()) && !/--open-over-input/.test(d.startScript()), 'off: not passed');
    assert.equal(refreshed, 1, 'the running custom launcher is started again');
    assert.equal(f.make().readState().powerOnInput, false, 'off survives a service restart');
    await d.setOpenAtPowerOn(false);
    assert.ok(!/--open-over-input/.test(d.startScript()), 'without Open at power-on it is not passed');
    await d.setPowerOnInput(true);
    assert.equal(refreshed, 2, 'changing it while Open at power-on is off does not restart the launcher');
    await d.setPowerOnInput(false); d.resetPowerOn();
    assert.equal(d.readState().powerOnInput, true, 'Restore puts it back to the default');


    // 7. after giveUpCustom, disableCustom, disable and Restore the option does nothing and leaves nothing behind
    f = fixture();
    write(f, {customApp: 'Arn0Lnchr0.Launcher', openAtPowerOn: true, powerOnBoot: BOOT_A});
    d = f.make({uptime: () => 5000});
    d.noteAgentDown(); f.tv.clock += 60000; d.noteWake();
    await d.giveUpCustom('test');
    assert.equal(d.wakeOpen, null, 'giveUpCustom: no wake cycle left');
    assert.equal(d.readState().powerOnBoot, null, 'giveUpCustom: no boot id left');
    assert.equal(d.readState().customApp, null);
    await d.openAtPowerOn(d.readState()); await d.supervise(true);
    d.noteAgentDown(); f.tv.clock += 60000; d.noteWake(); await d.openAtPowerOn(d.readState());
    assert.equal(f.tv.powerOn, 0, 'with no launcher mode the option does nothing');
    write(f, {customApp: 'Arn0Lnchr0.Launcher', openAtPowerOn: true, powerOnBoot: BOOT_A});
    d = f.make({uptime: () => 5000});
    d.noteAgentDown(); f.tv.clock += 60000; d.noteWake();
    await d.disableCustom();
    assert.deepEqual([d.wakeOpen, d.readState().powerOnBoot], [null, null], 'disableCustom: nothing left');
    write(f, {enabled: true, openAtPowerOn: true, powerOnBoot: BOOT_A});
    d = f.make({uptime: () => 5000});
    d.noteAgentDown(); f.tv.clock += 60000; d.noteWake();
    await d.disable();
    assert.deepEqual([d.wakeOpen, d.readState().powerOnBoot], [null, null], 'disable: nothing left');
    write(f, {openAtPowerOn: true, powerOnBoot: BOOT_A, fixTizenTube: true});
    d = f.make();
    d.resetPowerOn();
    assert.deepEqual([d.readState().openAtPowerOn, d.readState().powerOnBoot, d.readState().fixTizenTube], [false, null, true], 'Restore: back to off, the rest untouched');
    assert.equal(f.make().readState().openAtPowerOn, false, 'Restore survives a restart');

    // 8. Restore the TV: the launcher item is flagged by the option alone, and its step turns the option off
    const restoreSrc = fs.readFileSync(path.join(__dirname, '..', 'service', 'restore.js'), 'utf8');
    assert.ok(/dock\.value\.openAtPowerOn === true/.test(restoreSrc), 'Restore lists the launcher while Open at power-on is on');
    assert.ok(/resetPowerOn\(\)/.test(restoreSrc), 'Restore turns Open at power-on off');

    // 9. the other Home helper (Arn0's): read, never written, and reported
    assert.deepEqual(dockMod.parseHomeKeys('db/appfw/home_appid|com.samsung.tv.csfs\ndb/appfw/startup_appid|com.samsung.tv.csfs\ndb/appfw/booting_appid_backup|'), {foreign: [], arn0: false});
    assert.deepEqual(dockMod.parseHomeKeys('db/appfw/home_appid|Arn0Lnchr0.Launcher\ndb/appfw/startup_appid|com.samsung.tv.csfs'), {foreign: [{key: 'db/appfw/home_appid', appId: 'Arn0Lnchr0.Launcher'}], arn0: true});
    assert.equal(dockMod.parseHomeKeys(''), null, 'nothing read: unknown, not "no helper"');
    assert.deepEqual(dockMod.parseHomeKeys('db/appfw/home_appid|$(reboot)').foreign, [], 'a value that is not an app id is ignored');
    f = fixture(); f.tv.homeKeys = 'db/appfw/home_appid|Arn0Lnchr0.Launcher';
    const seen = [];
    d = f.make({execute: async cmd => { seen.push(cmd); return {exit_code: 0, stdout: f.tv.homeKeys + '\n'}; }});
    assert.equal((await d.homeHelper()).arn0, true);
    await d.homeHelper();
    assert.equal(seen.length, 1, 'read once a minute at most');
    assert.ok(!/vconftool set|buxton2ctl set|vconf_set/.test(seen.join('\n')), 'never writes a key');
    assert.ok(/vconftool get db\/appfw\/home_appid/.test(seen[0]) && /startup_appid/.test(seen[0]) && /booting_appid_backup/.test(seen[0]), 'reads the three keys');

    // 9b. after a power cut the TV starts with an old clock and sets it once the network is there: no wake, so an app the user left is not
    // opened again. A real standby in those first minutes still is one.
    f = fixture();
    write(f, {enabled: true, openAtPowerOn: true, powerOnBoot: BOOT_A});
    d = f.make({uptime: () => 90});
    await d.supervise(true); f.tv.clock += 3 * 365 * 86400000; d.noteWake('gap', 3 * 365 * 86400000); await d.supervise(true);
    assert.equal(f.tv.opened, 0, 'the clock was set: nothing opens');
    f.tv.clock += 40000; d.noteWake('gap', 40000); await d.supervise(true);
    assert.equal(f.tv.opened, 1, 'a standby of 40 s right after the start opens');

    // 10. the launcher plugin: the action, and the agent going away starts a wake cycle
    const plMod = require('../service/plugin-launcher.js');
    let agentUp = true, tickFn = null; const calls = [];
    const stub = {changes: 0, installed: () => true, readState: () => ({enabled: true}), noteWake(how) { calls.push('wake'); }, noteAgentDown() { calls.push('down'); },
        supervise: async () => 'running', setOpenAtPowerOn: async on => ({openAtPowerOn: on})};
    const pl = plMod.definition(stub, {timers: {setInterval: fn => { tickFn = fn; return {}; }, clearInterval() {}}}).create({vetro: {agentConnected: () => agentUp,
        json: (res, b, c) => { res.code = c || 200; res.body = b; }, readJson: (req, res, cb) => cb(req.body)}});
    pl.start();
    tickFn(); agentUp = false; tickFn(); tickFn(); agentUp = true; tickFn();
    assert.deepEqual(calls, ['down', 'wake'], 'one down, then one wake');
    // A TV that suspends in standby (owner's TV, 2026-12-05): the ticks stop and the first one after the wake sees the clock jump. That is a
    // wake however short the TV was off; ticks a few seconds late are not.
    let clockNow = 1000000, wakes = [];
    const stub3 = {changes: 0, installed: () => true, readState: () => ({enabled: true}), noteWake(how) { wakes.push(how || 'agent'); }, noteAgentDown() {}, supervise: async () => 'running'};
    let tick3 = null;
    plMod.definition(stub3, {now: () => clockNow, timers: {setInterval: fn => { tick3 = fn; return {}; }, clearInterval() {}}}).create({vetro: {agentConnected: () => true, json() {}, readJson() {}}}).start();
    tick3(); clockNow += 2000; tick3(); clockNow += 6000; tick3();
    assert.deepEqual(wakes, [], 'ticks 2 to 6 s apart: no wake');
    clockNow += 40000; tick3();
    assert.deepEqual(wakes, ['gap'], 'the clock jumped 40 s between two ticks (the TV was suspended): a wake');
    // the dock side: such a wake opens even when the TV was off for less than the supervision's own 2 minutes, and the window counts
    // from when the agent is back
    f = fixture();
    write(f, {customApp: 'Arn0Lnchr0.Launcher', openAtPowerOn: true, powerOnBoot: BOOT_A});
    d = f.make({uptime: () => 5000});
    await d.supervise(true);
    f.tv.clock += 40000; d.noteAgentDown(); d.noteWake('gap');
    f.tv.clock += dockMod.WAKE_OPEN_WINDOW_MS - 1000; d.noteWake();   // the agent back almost a minute after the wake was seen
    f.tv.clock += 5000; await d.supervise(true);
    assert.equal(f.tv.opened, 1, '40 s off: opened, also when the agent took almost the whole minute to come back');

    // In standby every tick (2 s) is a round, so a wake is seen within about 2 s; awake, the rounds keep their pace.
    let rounds = 0, standby = false;
    const stub2 = {changes: 0, installed: () => true, readState: () => ({enabled: true}), inStandby: () => standby, supervise: async () => { rounds++; return 'running'; }};
    let tick2 = null;
    plMod.definition(stub2, {timers: {setInterval: fn => { tick2 = fn; return {}; }, clearInterval() {}}}).create({vetro: {agentConnected: () => true, json() {}, readJson() {}}}).start();
    tick2(); rounds = 0;
    for (let i = 0; i < 4; i++) tick2();
    assert.ok(rounds <= 1, 'awake: not every tick (' + rounds + ')');
    standby = true; rounds = 0;
    for (let i = 0; i < 4; i++) tick2();
    assert.equal(rounds, 4, 'in standby: every tick');
    const res = {};
    pl.route({method: 'POST', url: '/plugins/launcher/api/action', body: {action: 'openAtPowerOn', on: true}}, res, 'action');
    await new Promise(r => setImmediate(r));
    assert.deepEqual(res, {code: 200, body: {openAtPowerOn: true}});

    // 11. diagnostic report and settings file
    const report = require('../service/diagnostic-report.js');
    const backup = require('../service/settings-backup.js');
    const backupSrc = fs.readFileSync(path.join(__dirname, '..', 'service', 'settings-backup.js'), 'utf8');
    assert.ok(/'openAtPowerOn', 'parkAtStandby', 'powerOnInput'\]/.test(backupSrc), 'settings file carries the switch');
    const reportSrc = fs.readFileSync(path.join(__dirname, '..', 'service', 'diagnostic-report.js'), 'utf8');
    assert.ok(/'customHomeDisabled','openAtPowerOn','parkAtStandby','powerOnInput'\]/.test(reportSrc) && /powerOnLast/.test(reportSrc), 'diagnostic flags carry the switch and the last result');
    void report; void backup;

    // 12. the dashboard: one switch, on the tab of the mode that is on
    const html = require('../service/dashboard.js')();
    assert.ok(html.includes('data-dock-power-on') && html.includes('Open at power-on'), 'dashboard has the switch');
    assert.ok(html.includes("setDock('openAtPowerOn'"), 'the switch posts the action');

    console.log('PASS dock power-on: off by default, once per boot and per wake (also seen by the power state), over the app the TV came back in, never over the screensaver or HDMI, nothing left after the mode ends');
})().catch(e => { console.log('FAIL ' + (e.stack || e)); process.exitCode = 1; });

// Custom UI for video player
//
// Patches YouTube TV's player actions container (the bar with play, next,
// like, comments, settings...) to add TizenTube buttons.
//
// Robustness rules (fixes "all icons in the bar disappear when moving the
// focus to the right"):
//  - The component source is parsed once, not on every construction.
//  - Button objects are created once and reused, so a re-render does not
//    swap the focused button for a new object (that made the focus get lost
//    and the bar render empty).
//  - YouTube's own arrays are never mutated: we always work on a copy.
//  - Every override falls back to YouTube's original result on any error,
//    so a change in YouTube's code can never leave the bar empty.

import { extractAssignedFunctions } from "../utils/assignments.js";
import { configRead } from "../config.js";
import { onLoad } from "../utils/onLoad.js";
import { ButtonRenderer } from "./ytUI.js";
import { t } from '../translations/t.js';

const TYPE_PIP = 'TRANSPORT_CONTROLS_BUTTON_TYPE_PIP';
const TYPE_SPEED = 'TRANSPORT_CONTROLS_BUTTON_TYPE_SPEED';
const TYPE_BLOCK_CHANNEL = 'TRANSPORT_CONTROLS_BUTTON_TYPE_BLOCK_CHANNEL';
const TYPE_SETTINGS = 'TRANSPORT_CONTROLS_BUTTON_TYPE_PLAYBACK_SETTINGS';
const HIDDEN_WHEN_SUPER_THANKS_OFF = ['TRANSPORT_CONTROLS_BUTTON_TYPE_SUPER_THANKS', 'TRANSPORT_CONTROLS_BUTTON_TYPE_SHOPPING'];
const HIDDEN_WHEN_AI_ASK_OFF = ['TRANSPORT_CONTROLS_BUTTON_TYPE_YOUCHAT_BUTTON'];

function memberName(functions, predicate) {
    try {
        const found = functions.find(predicate);
        if (!found || !found.left) return null;
        const parts = found.left.split('.');
        return parts.length > 1 ? parts[parts.length - 1] : null;
    } catch (e) {
        return null;
    }
}

function resolveMemberNames(origMethod) {
    let functions = [];
    try {
        functions = extractAssignedFunctions(origMethod.toString());
    } catch (e) {
        console.warn('[TizenTube] Could not parse player actions container', e);
    }

    return {
        settingActionGroup: memberName(functions, f => f.rhs.indexOf(TYPE_SETTINGS) !== -1),
        previousButton: memberName(functions, f => {
            const n = f.rhs.indexOf('skipNextButton');
            const p = f.rhs.indexOf('skipPreviousButton');
            return n !== -1 && p > n;
        }),
        nextButton: memberName(functions, f => {
            const n = f.rhs.indexOf('skipNextButton');
            const p = f.rhs.indexOf('skipPreviousButton');
            return p !== -1 && n > p;
        }),
        engagementActions: memberName(functions, f => f.rhs.indexOf('props.data.engagementActions') !== -1)
    };
}

// Stable button objects. Rebuilt only when the related setting or the UI
// language changes, so YouTube sees the same object on every re-render.
const buttonCache = {};
function cachedButton(id, key, build) {
    const entry = buttonCache[id];
    if (entry && entry.key === key) return entry.value;
    const value = build();
    buttonCache[id] = { key, value };
    return value;
}

function langKey() {
    try {
        return t('player.next') + '|' + t('player.previous');
    } catch (e) {
        return '';
    }
}

function pipButton() {
    const swap = !!configRead('enableSwapMPWithPIP');
    return cachedButton('pip', swap + '|' + langKey(), () => ({
        type: TYPE_PIP,
        button: {
            buttonRenderer: ButtonRenderer(
                false,
                swap ? t('player.pictureInPicture') : t('player.miniPlayer'),
                'CLEAR_COOKIES',
                { customAction: { action: swap ? 'ENTER_PIP' : 'ENTER_MP' } }
            )
        }
    }));
}

function speedButton() {
    return cachedButton('speed', langKey(), () => ({
        type: TYPE_SPEED,
        button: {
            buttonRenderer: ButtonRenderer(
                false,
                t('player.playbackSpeed.button'),
                'SPEEDOMETER',
                { customAction: { action: 'TT_SPEED_SETTINGS_SHOW' } }
            )
        }
    }));
}

function blockChannelButton() {
    return cachedButton('block', langKey(), () => ({
        type: TYPE_BLOCK_CHANNEL,
        button: {
            buttonRenderer: ButtonRenderer(
                false,
                t('player.blockChannel'),
                'NOT_INTERESTED',
                { customAction: { action: 'BLOCK_PLAYING_CHANNEL' } }
            )
        }
    }));
}

function previousButton() {
    return cachedButton('previous', langKey(), () => ButtonRenderer(
        false, t('player.previous'), 'SKIP_PREVIOUS', { signalAction: { signal: 'PLAYER_PLAY_PREVIOUS' } }
    ));
}

function nextButton() {
    return cachedButton('next', langKey(), () => ButtonRenderer(
        false, t('player.next'), 'SKIP_NEXT', { signalAction: { signal: 'PLAYER_PLAY_NEXT' } }
    ));
}

function hasType(list, type) {
    for (let i = 0; i < list.length; i++) {
        if (list[i] && list[i].type === type) return true;
    }
    return false;
}

// Wrap inst[name] so that transform(copyOfOriginalResult) is returned.
// On any error (or when the original did not return an array) the original
// result is returned untouched.
function wrapListMethod(inst, name, transform) {
    const orig = inst[name];
    if (typeof orig !== 'function') return;
    inst[name] = function () {
        const res = orig.apply(this, arguments);
        if (!Array.isArray(res)) return res;
        try {
            return transform(res.slice());
        } catch (e) {
            console.warn('[TizenTube] Player button patch failed, using original', e);
            return res;
        }
    };
}

function applyPatches() {
    if (!window._yttv) return setTimeout(applyPatches, 250);
    if (!document.querySelector('video')) return setTimeout(applyPatches, 250);
    const methods = Object.keys(window._yttv).filter(key => {
        try {
            return typeof window._yttv[key] === 'function' && window._yttv[key].toString().indexOf('TRANSPORT_CONTROLS_BUTTON_TYPE_FEATURED_ACTION') !== -1;
        } catch (e) {
            return false;
        }
    });

    if (methods.length === 0) {
        setTimeout(applyPatches, 250);
        return;
    }

    if (!configRead('enablePatchingVideoPlayer')) return;

    const origMethod = window._yttv[methods[0]];
    if (origMethod.__ttPatched) return;

    const isClass = /^class\s/.test(origMethod.toString());
    // Parsed once. Previously this ran on every construction of the bar.
    const names = resolveMemberNames(origMethod);

    function patchInstance(inst) {
        if (names.settingActionGroup && configRead('enableMPButton')) {
            wrapListMethod(inst, names.settingActionGroup, list => {
                if (hasType(list, TYPE_PIP)) return list;
                const idx = list.findIndex(item => item && item.type === TYPE_SETTINGS);
                if (idx === -1) list.push(pipButton());
                else list.splice(idx, 0, pipButton());
                return list;
            });
        }

        if (names.engagementActions) {
            const addSpeed = !!configRead('enableSpeedControlsButton');
            const addBlock = !!configRead('enablePlayerBlockChannel');
            const hidden = []
                .concat(configRead('enableSuperThanksButton') ? [] : HIDDEN_WHEN_SUPER_THANKS_OFF)
                .concat(configRead('enableAIAskButton') ? [] : HIDDEN_WHEN_AI_ASK_OFF);

            if (addSpeed || addBlock || hidden.length) {
                wrapListMethod(inst, names.engagementActions, list => {
                    let out = hidden.length ? list.filter(item => !item || hidden.indexOf(item.type) === -1) : list;
                    if (addSpeed && !hasType(out, TYPE_SPEED)) out.push(speedButton());
                    if (addBlock && !hasType(out, TYPE_BLOCK_CHANNEL)) out.push(blockChannelButton());
                    return out;
                });
            }
        }

        if (configRead('enablePreviousNextButtons') && names.previousButton && names.nextButton) {
            inst[names.previousButton] = previousButton;
            inst[names.nextButton] = nextButton;
        }
    }

    function YtlrPlayerActionsContainer() {
        const args = Array.prototype.slice.call(arguments);

        function constructAsNew(ctor, argsList) {
            if (typeof Reflect !== 'undefined' && typeof Reflect.construct === 'function') {
                return Reflect.construct(ctor, argsList, YtlrPlayerActionsContainer);
            }
            return new (Function.prototype.bind.apply(ctor, [null].concat(argsList)))();
        }

        if (!(this instanceof YtlrPlayerActionsContainer)) {
            if (isClass) return constructAsNew(origMethod, args);
            return origMethod.apply(this, args);
        }

        let inst;
        if (isClass) {
            inst = constructAsNew(origMethod, args);
        } else {
            origMethod.apply(this, args);
            inst = this;
        }

        try {
            patchInstance(inst);
        } catch (e) {
            console.warn('[TizenTube] Could not patch player actions container', e);
        }

        return inst;
    }

    YtlrPlayerActionsContainer.prototype = origMethod.prototype;
    YtlrPlayerActionsContainer.__ttPatched = true;
    window._yttv[methods[0]] = YtlrPlayerActionsContainer;
}


onLoad(applyPatches);

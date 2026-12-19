// vetrocustom: the player bar patch (ui/customUI.js) against a fake YouTube TV component. Runs under node --test.
// Tests the player bar patch against a fake YouTube TV component.
import { register } from 'node:module';
// Replace ytUI.js (which pulls in the whole app) by a tiny stub with ButtonRenderer.
const stub = 'export function ButtonRenderer(d,t,i,c){return{isDisabled:d,text:{runs:[{text:t}]},icon:{iconType:i},command:c};}';
register('data:text/javascript,' + encodeURIComponent(`
export async function resolve(spec, ctx, next) {
  if (spec === './ytUI.js') return { url: 'data:text/javascript,' + encodeURIComponent(${JSON.stringify(stub)}), shortCircuit: true };
  return next(spec, ctx);
}`));
const store = {};
globalThis.window = globalThis;
globalThis.localStorage = { getItem: k => store[k] ?? null, setItem: (k, v) => { store[k] = String(v); }, removeItem: k => { delete store[k]; } };
globalThis.document = { readyState: 'complete', querySelector: () => ({}), addEventListener() {}, createElement: () => ({ style: {} }), head: { appendChild() {} }, body: { appendChild() {} } };
Object.defineProperty(globalThis, 'navigator', { value: { userAgent: 'test', language: 'en' }, configurable: true });
globalThis.location = { href: 'http://localhost/' };
globalThis.addEventListener = () => {};

const frozenEngagement = Object.freeze([
  Object.freeze({ type: 'TRANSPORT_CONTROLS_BUTTON_TYPE_LIKE' }),
  Object.freeze({ type: 'TRANSPORT_CONTROLS_BUTTON_TYPE_COMMENTS' }),
  Object.freeze({ type: 'TRANSPORT_CONTROLS_BUTTON_TYPE_SUPER_THANKS' }),
  Object.freeze({ type: 'TRANSPORT_CONTROLS_BUTTON_TYPE_YOUCHAT_BUTTON' })
]);
const settingsGroup = Object.freeze([Object.freeze({ type: 'TRANSPORT_CONTROLS_BUTTON_TYPE_PLAYBACK_SETTINGS' })]);

class FakeActions {
  constructor(props) {
    this.props = props;
    this.featured = function () { return 'TRANSPORT_CONTROLS_BUTTON_TYPE_FEATURED_ACTION'; };
    this.settings = function () { return settingsGroup.length ? settingsGroup : 'TRANSPORT_CONTROLS_BUTTON_TYPE_PLAYBACK_SETTINGS'; };
    this.prev = function () { return [this.props.skipNextButton, this.props.skipPreviousButton]; };
    this.next = function () { return [this.props.skipPreviousButton, this.props.skipNextButton]; };
    this.engagement = function () { return this.props.data.engagementActions; };
  }
}
globalThis._yttv = { comp: FakeActions };

await import('../ui/customUI.js');
const { configRead } = await import('../config.js');
await new Promise(r => setTimeout(r, 50));

const Patched = globalThis._yttv.comp;
let ok = true;
const check = (name, cond) => { console.log((cond ? 'PASS ' : 'FAIL ') + name); if (!cond) ok = false; };
check('component replaced', Patched !== FakeActions && Patched.__ttPatched);

const props = { data: { engagementActions: frozenEngagement } };
const a = new Patched(props);
let r1, r2, threw = null;
try { r1 = a.engagement(); r2 = a.engagement(); } catch (e) { threw = e; }
check('engagement does not throw on frozen YouTube array', !threw);
check('speed button added', !configRead('enableSpeedControlsButton') || r1 && r1.some(i => i.type === 'TRANSPORT_CONTROLS_BUTTON_TYPE_SPEED'));
check('super thanks / AI hidden', r1 && !r1.some(i => /SUPER_THANKS|YOUCHAT/.test(i.type)));
check('block channel button follows its setting', r1 && r1.some(i => i.type === 'TRANSPORT_CONTROLS_BUTTON_TYPE_BLOCK_CHANNEL') === !!configRead('enablePlayerBlockChannel'));
check('comments still present', r1 && r1.some(i => i.type === 'TRANSPORT_CONTROLS_BUTTON_TYPE_COMMENTS'));
check('original array untouched', frozenEngagement.length === 4);
const s1 = r1.find(i => i.type.endsWith('SPEED')), s2 = r2.find(i => i.type.endsWith('SPEED'));
check('speed button object is stable between renders', s1 === s2);
const b = new Patched(props);
check('stable across new instances', b.engagement().find(i => i.type.endsWith('SPEED')) === s1);
check('next button stable', a.next() === a.next() && a.next() === b.next());
const st = a.settings();
check('PiP button inserted before settings', st.length === 2 && st[0].type.endsWith('PIP') && st[1].type.endsWith('PLAYBACK_SETTINGS'));
check('settings original untouched', settingsGroup.length === 1);

// Fallback: if YouTube returns something unexpected, return it unchanged
const weird = new Patched({ data: { engagementActions: 'not-an-array' } });
check('non-array result passed through', weird.engagement() === 'not-an-array');
process.exit(ok ? 0 : 1);

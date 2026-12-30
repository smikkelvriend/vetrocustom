// The weather's place: looked up by name, kept rounded, and an answer for the old place never shows for the new one.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import vm from 'node:vm';
import assert from 'node:assert/strict';

const src = resolve(import.meta.dirname, '..', 'src');
const requests = [];
const store = {};
class XMLHttpRequest {
    open(method, url) { this.url = url; }
    send() { requests.push(this); }
    answer(status, body) { this.status = status; this.responseText = typeof body === 'string' ? body : JSON.stringify(body); this.onload(); }
}
const w = {
    navigator: { language: 'nl-NL' }, document: { documentElement: {}, querySelectorAll: () => [] }, XMLHttpRequest, console,
    localStorage: { getItem: (k) => store[k] ?? null, setItem: (k, v) => { store[k] = v; }, removeItem: (k) => { delete store[k]; } },
    DevLog: { log() {}, errorText: String }, Lab: { register() {} }, UI: { toast() {} }, setTimeout, clearTimeout,
};
w.window = w;
vm.createContext(w);
for (const f of ['config', 'wallpapers', 'prefs', 'i18n', 'weather']) vm.runInContext(readFileSync(resolve(src, 'js', f + '.js'), 'utf8'), w, { filename: f });
const { Weather, Prefs } = w;
const last = () => requests[requests.length - 1];
const forecast = (t) => ({ current: { temperature_2m: t, weather_code: 3 }, daily: { temperature_2m_max: [t], temperature_2m_min: [t] } });

Weather.refresh(true);
assert.equal(requests.length, 0, 'nothing is asked without a place');
assert.equal(Weather.place(), null);

let found;
Weather.search("'s-Hertogenbosch & co", (places, failed) => { found = { places, failed }; });
assert.ok(last().url.includes("name='s-Hertogenbosch%20%26%20co") && last().url.includes('language=nl'));
last().answer(200, { results: [{ name: 'Den Bosch', latitude: 51.69917, longitude: 5.30417, country: 'Nederland', admin1: 'Noord-Brabant' }, { name: 'broken' }] });
assert.equal(found.places.length, 1);
assert.equal(found.places[0].detail, 'Noord-Brabant, Nederland');
const place = found.places[0];
for (const [status, body, failed] of [[200, {}, false], [500, '', true], [200, '<html>', true]]) {
    Weather.search('x', (places, f) => { found = { places, failed: !!f }; });
    last().answer(status, body);
    assert.deepEqual([found.places.length, found.failed], [0, failed]);
}

Weather.setPlace(place);
const old = last();
assert.ok(old.url.includes('latitude=51.7&longitude=5.3&'), old.url);
Weather.setPlace({ name: 'Elders', latitude: -10, longitude: 20 });
last().answer(200, forecast(30));
old.answer(200, forecast(5));
assert.equal(Weather.current().temp, '30°', 'the late answer for the old place is dropped');
Weather.setUnit('fahrenheit');
assert.equal(Weather.current(), null, 'no degrees Celsius under a Fahrenheit setting');
assert.ok(last().url.includes('fahrenheit'));
Weather.setPlace(null);
assert.equal(Weather.current(), null);
assert.equal(Prefs.get().weather.latitude, null);
console.log('PASS weather: place by name, rounded, late answers dropped, nothing asked without a place');

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { pickCaptionTrack } from '../utils/captionRules.js';
import { userLanguagePlace } from '../utils/captionLanguages.js';

const tr = (languageCode, kind) => ({ languageCode, kind });
const tracks = [tr('en', 'asr'), tr('hu'), tr('de'), tr('en-GB'), tr('hu', 'asr')];

test('captions: the first language in the list wins when it has human captions', () => {
    assert.deepEqual(pickCaptionTrack(tracks, ['hu', 'en']), tr('hu'));
    assert.deepEqual(pickCaptionTrack(tracks, ['de', 'hu']), tr('de'));
});

test('captions: every human track is tried before any auto-generated one', () => {
    // Hungarian manual, English manual, then Hungarian ASR, then English ASR.
    assert.deepEqual(pickCaptionTrack([tr('hu', 'asr'), tr('en')], ['hu', 'en']), tr('en'));
    assert.deepEqual(pickCaptionTrack([tr('en', 'asr'), tr('hu', 'asr')], ['hu', 'en']), tr('hu', 'asr'));
});

test('captions: auto-generated tracks can be switched off', () => {
    assert.equal(pickCaptionTrack([tr('hu', 'asr')], ['hu'], { allowAuto: false }), null);
    assert.deepEqual(pickCaptionTrack([tr('hu', 'asr'), tr('en')], ['hu', 'en'], { allowAuto: false }), tr('en'));
});

test('captions: a region variant matches the language, an exact region wins', () => {
    assert.deepEqual(pickCaptionTrack([tr('en-US'), tr('en-GB')], ['en-GB']), tr('en-GB'));
    assert.deepEqual(pickCaptionTrack([tr('pt-BR')], ['pt']), tr('pt-BR'));
    assert.deepEqual(pickCaptionTrack([tr('en-US')], ['EN']), tr('en-US'), 'case does not matter');
    assert.equal(pickCaptionTrack([tr('pt-BR')], ['en']), null);
});

test('captions: translation fallback picks a human track and asks for the first language', () => {
    const result = pickCaptionTrack([tr('ja', 'asr'), tr('fr')], ['hu', 'en'], { translateFallback: true });
    assert.deepEqual(result, { languageCode: 'fr', kind: undefined, translationLanguage: { languageCode: 'hu' } });
    assert.equal(pickCaptionTrack([tr('fr')], ['hu']), null, 'no translation unless asked');
    const asrOnly = pickCaptionTrack([tr('ja', 'asr')], ['hu'], { translateFallback: true });
    assert.equal(asrOnly.translationLanguage.languageCode, 'hu');
    assert.equal(pickCaptionTrack([tr('ja', 'asr')], ['hu'], { translateFallback: true, allowAuto: false }), null);
});

test('captions: unusable input never throws and never selects anything', () => {
    for (const badTracks of [null, undefined, [], 'x', 5, {}, [null], [undefined, {}], [{ languageCode: 5 }]]) {
        assert.equal(pickCaptionTrack(badTracks, ['en']), null);
    }
    for (const badLanguages of [null, undefined, [], 'en', {}]) {
        assert.equal(pickCaptionTrack(tracks, badLanguages), null);
    }
    assert.equal(pickCaptionTrack(tracks, [null, undefined, '', 5]), null);
});

test('captions: the tracks passed in are never changed', () => {
    const copy = JSON.stringify(tracks);
    pickCaptionTrack(tracks, ['xx'], { translateFallback: true });
    assert.equal(JSON.stringify(tracks), copy);
});

test('captions: the own language comes first among the recommended ones, whatever the language of the menu', () => {
    const title = (simpleText) => ({ overlayMessageRenderer: { subtitle: { simpleText } } });
    const language = { compactLinkRenderer: {} };
    assert.equal(userLanguagePlace([title('Aanbevolen talen'), language, title('Andere talen'), language]), 1);
    assert.equal(userLanguagePlace([language, title('Andere talen'), language]), 1);
    assert.equal(userLanguagePlace([title('Andere talen'), language]), 0);
    assert.equal(userLanguagePlace([language]), 0);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

globalThis.window = { location: { origin: 'http://localhost:8100' } };
const { redirectUrl } = await import('../features/standaloneUserscript.js');
// The port the service really listens on: 8099, used here before, is Vetro's.
const port = /const PORT = (\d+);/.exec(readFileSync(new URL('../../standalone/service/index.js', import.meta.url), 'utf8'))[1];
const own = 'http://localhost:' + port;

test('YouTube requests go to TizenTube\'s own service', () => {
  assert.equal(redirectUrl('https://www.youtube.com/api/lounge/bc/bind?a=1'), own + '/api/lounge/bc/bind?a=1');
  assert.equal(redirectUrl('//www.youtube.com/api/stats/playback'), own + '/api/stats/playback');
  assert.equal(redirectUrl('https://rr1.googlevideo.com/videoplayback?x=1'), own + '/cors-bypass/https://rr1.googlevideo.com/videoplayback?x=1');
  assert.equal(redirectUrl('http://www.google.com/js/th/x.js'), own + '/cors-bypass/https://www.google.com/js/th/x.js');
  assert.equal(redirectUrl('https://sponsor.ajay.app/api/x'), 'https://sponsor.ajay.app/api/x');
  assert.equal(redirectUrl('/youtubei/v1/browse'), '/youtubei/v1/browse');
});

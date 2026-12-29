'use strict';
const assert = require('node:assert/strict');
const { test } = require('node:test');
const target = require('../utils/target');

test('YouTube, other hosts and the DIAL service each get their own requests', () => {
    assert.deepEqual(target('/tv?x=1'), { kind: 'youtube', url: 'https://www.youtube.com/tv?x=1' });
    assert.equal(target('/cors-bypass/https://a.googlevideo.com/v?x=/dial/').url, 'https://a.googlevideo.com/v?x=/dial/');
    assert.equal(target('/cors-bypass/a.googlevideo.com/v').url, 'https://a.googlevideo.com/v');
    assert.deepEqual(target('/dial/apps/YouTube?a=1'), { kind: 'dial', url: 'http://127.0.0.1:8095/dial/apps/YouTube?a=1' });
});

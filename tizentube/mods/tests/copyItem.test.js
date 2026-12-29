import test from 'node:test';
import assert from 'node:assert/strict';

globalThis.window ??= { localStorage: {} };
const { copyItem } = await import('../utils/copyItem.js');

const menu = () => ({ showMenuCommand: { menu: { menuRenderer: { items: [{ a: 1 }, { b: 2 }] } } } });
const tile = (withMenu) => ({ tileRenderer: {
  contentId: 'x', metadata: { title: { simpleText: 'Old' } }, header: { thumbnails: [{ url: 'u' }] }, onSelectCommand: { watchEndpoint: { videoId: 'x' } },
  ...(withMenu ? { onLongPressCommand: menu() } : {}),
} });
const lockup = (withMenu) => ({ lockupViewModel: {
  contentId: 'x', metadata: { title: { content: 'Old' } }, contentImage: { sources: [{ url: 'u' }] },
  rendererContext: { commandContext: { onTap: { innertubeCommand: {} }, ...(withMenu ? { onLongPress: { innertubeCommand: menu() } } : {}) } },
} });

// What adblock.js and deArrow.js do to the tile after the copy was made; the copy must stay as it was, and never hold itself.
test('the copy keeps what the tile was, whatever is changed on the tile afterwards', () => {
  for (const make of [tile, lockup]) {
    for (const withMenu of [true, false]) {
      const item = make(withMenu);
      const before = JSON.stringify(item);
      const copy = copyItem(item);
      assert.equal(JSON.stringify(copy), before);
      const r = item.tileRenderer || item.lockupViewModel;
      const context = item.tileRenderer ? r : r.rendererContext.commandContext;
      const key = item.tileRenderer ? 'onLongPressCommand' : 'onLongPress';
      if (withMenu) (context[key].innertubeCommand || context[key]).showMenuCommand.menu.menuRenderer.items.push({ parameters: copy });
      else context[key] = { parameters: copy };
      r.metadata.title.simpleText = r.metadata.title.content = 'New';
      (r.header?.thumbnails || r.contentImage.sources)[0].url = 'new';
      r.onFocusCommand = {};
      assert.equal(JSON.stringify(copy), before, `${make.name}, menu: ${withMenu}`);
      assert.doesNotThrow(() => JSON.stringify(item));
    }
  }
});

# The new design

The new design is on by default. **Settings → "New design"** is the first entry of the TizenTube settings menu (green button). Turn it off to get YouTube's original design back. The page on screen switches at once.

Code:
- `mods/features/newDesign.js`: page behaviour (classes, featured area, preview).
- `mods/utils/newDesignHome.js`: pure response reshaping, unit-tested.
- `mods/ui/designs.js`: the designs to choose from, as data (colours, measurements).
- `mods/ui/newDesignStyle.js`: turns a design into the one stylesheet.
- `mods/features/designPicker.js`: the preview next to the "Choose a design" menu.
- `mods/ui/ownView.js` and `mods/features/ownScreen.js`: drawing and running the two designs with a layout of their own.

Tests: `mods/tests/newDesign*.test.js`.

## What the owner asked for, and must stay

- The home page shows **recommended videos only**. There are no topic chips and no page title. Shorts are left out. Live streams stay in.
- A **big featured area** at the top shows the focused video of the first row: the channel (avatar, name, subscribers), the title, views · age · duration, a two-line description, the buttons **Play / Watch later / Go to channel**, the clock top right and a **Preview** bar with a speaker. Up from the first row reaches the buttons; Down or Back leaves them.
- The featured area plays a **preview with sound**. The fallback, if a TV can't handle that well, is a silent preview, not a still picture.
- Under each video: the title (white), the channel on its own line, then views · age (grey).
- Player: YouTube's own player, restyled after the chosen mockup: **Back** and the clock at the top, the channel line above a large title, "elapsed / length" together, buttons without circles and a red **Subscribe** while not subscribed. It keeps the thumbs up/down buttons **without counts** and the row of videos under it. **Every SponsorBlock segment is drawn** on the progress bar.
- Comments: YouTube's own panel (video left, comments right), flat, without cards; the comment you are on gets the white ring.
- Menu (guide): Search, Home, Subscriptions, Library and Settings. Sign in stays. **No Shorts**, and none of the topic pages.
- **Never show like/dislike counts or a video end time**, not even as an option. Tests guard this.

## The designs

Settings → "Choose a design" (`designStyle`, default `spotlight`). The owner asked for five extra ones, two of which must not be recognisable as YouTube.

| Design | Home | Player |
|---|---|---|
| Spotlight (default) | Large picture on the right, text on the left | Title above the bar |
| Cinema | Picture over the full width, pure black, amber | Larger title |
| Compact | Low band, two rows of videos in view, blue-black | Title at the top |
| Night | No picture, softer text, only the focused video at full brightness | Smaller title |
| Newspaper (`paper`) | **Own layout**: numbered titles on light paper | Solid paper bar, square buttons |
| Zapping (`zap`) | **Own layout**: one full-screen video with a banner; up/down = next | Solid black bar, square buttons |

**The preview** is drawn from the same numbers as the stylesheet; for the two own layouts it is the same drawing code. It shows while a row of that menu has focus, also with YouTube's original design on.

**Own layouts are a view of YouTube's page.** YouTube's grid and guide stay in place at `opacity: 0` and keep the focus (never `display: none`, which would lose it). Our list moves at once; 300 ms after the last press, ordinary arrow keys bring YouTube's focus to the same video (`stepKey`). So OK, the long-press menu, the preview and loading more are YouTube's own. If the focus has not caught up, OK plays the chosen video directly. The menu mirrors the guide's entries; if they can't be read, YouTube's guide is shown. Search, channels, library and settings are still YouTube's pages, in the design's colours and square shapes; for Newspaper those are dark, because YouTube's texts are made for a dark page.

**The still picture stays until the preview plays** (`tt-nd-playing`, from the video's `playing` event); the player is put in place while it still loads.

## Design tokens (Spotlight)

| Token | Value |
|---|---|
| Background | `#0A0A0A` |
| Surface | `#141414` |
| Hairline | `rgba(255,255,255,.08)`, 1px |
| Text | `#F4F4F5` / `#A1A1AA` / `#71717A` |
| Accent | `#FF3B30`, primary actions only: exactly three uses, the Play button, Subscribe (player) and the live dot. A test counts them |
| Font | The app's own sans-serif. Headings at -0.02em, numbers `tabular-nums` |

Further rules:
- Focus is YouTube's white outline.
- Spacing is on an 8px grid.
- No shadows, gradients other than the picture shade, glass effects or animation beyond 0.2s fades.

## Why it is built this way

**It re-skins YouTube's TV app instead of replacing it.** Every TizenTube feature (ad block, SponsorBlock, DeArrow, long-press menu, queue, hidden or blocked channels, PIN, speed keys) keeps working, because the pages are still YouTube's. A from-scratch interface would have to rebuild all of that, and would break whenever YouTube changes its API.

**3 videos per row, not 4.** YouTube TV's grid hard-codes 3 columns for widescreen tiles. In `base.js` the column count is `3` for normal tiles, and 4 only for square, round and Shorts tiles. `gridColumnOverrideData` only affects a grid inside a shelf. Forcing 4 would mean taking over Up/Down/Left/Right navigation ourselves, and that is where bugs come from. The native grid keeps the column when you move up and down, and scrolls row by row.

**Home = one grid.** `homeToGrid` turns the home response (`tvSurfaceContentRenderer.content.sectionListRenderer` shelves) into one `gridRenderer`:
- It deduplicates by video id.
- It skips Shorts shelves and Shorts tiles.
- It keeps `tileRenderer` and `lockupViewModel` videos, both of which the grid draws.

"Load more" (`sectionListContinuation`) becomes `gridContinuation`. If a response doesn't look as expected, it is left untouched (`applyNewDesign` catches everything), so the page falls back to YouTube's own design rather than breaking.

**The featured area is an overlay.** It is a fixed layer (`#tt-nd-hero`, z-index 90: under YouTube's menus and messages, which start at 97; `pointer-events: none`). The grid is shifted down 400px under it while focus is in the first row. When focus moves down, the grid moves back up. Behaviour by where focus is:
- In the search bar, the featured area shows the first video.
- In the guide, it is hidden, the way YouTube shows the guide.
- In a side panel (long-press menu, TizenTube settings), the picture and text stay; the buttons, preview line and clock are hidden.
- In any other dialog, it is hidden.

The layer is built with `createElement`, because the page enforces Trusted Types, so `innerHTML` throws.

**The preview is YouTube's own inline preview, moved.** YouTube shrinks the full-screen player onto the focused tile (`ytlr-player#player-container`, inline `transform: … scale(0.275)`). For first-row tiles, a CSS `!important` rule moves it into the featured area at `translateX(480px) scale(0.75)`, clipped at the bottom of the area, and the picture fades out. Sound comes from TizenTube's preview setting, `enablePreviews`, which is on with sound and a 3 s delay.

**Featured area details** come from `/youtubei/v1/next` (`fetchWatchNext`, debounced 450 ms, 40 cached): avatar, subscribers, description, channel endpoint. Tiles carry none of these. Watch later uses `edit_playlist` on `WL` (works signed in; a guest gets a "could not save" toast).

**Tile metadata.** `twoLineMetadata` regroups YouTube's single line ("Channel ▷ 585K 12h ago") into two lines: the channel, then views · age (the age uses its spoken label). Parts are moved, never rewritten, so every language keeps working; anything else is left alone.

**Player.** CSS on YouTube's stable `idomkey` attributes (`Metadata-Section`, `title-text`, `time-label`, `transport-controls`, …); `#tt-nd-player` adds Back and the clock. `watchTick` (250 ms, only on `#/watch`) mirrors whether the controls show, and whether the subscribe button still reads "Subscribe" (`unsubscribedLabelOf` from the watch-next response). No ±10 s buttons: Left/Right on the bar seek, and TizenTube's seek keys stay.

**Chapters.** YouTube's TV app gets no chapter list for many videos, so `utils/chapters.js` reads them from the description in the watch-next response, by YouTube's own rules (first at 0:00, at least three, in order). `drawChapters` runs with `watchTick` while the controls show and takes the time from the bar itself, so the name also follows while seeking. No chapters found means nothing is drawn. In a video with chapters the remote's channel keys jump to the next chapter, or back to the start of this one (`chapterJump`); `utils/channelKeys.js` borrows those keys from the TV only while something uses them. The gear menu gets a chapter list and the sleep timer from `ui/playerMenu.js`; YouTube takes two "back" commands in a row for one, so closing both menus needs a pause in between.

**Accent and evening.** `withAccent` returns the same object for the same design and accent, so a changed design is a changed reference. `refreshDesign` is the only place that switches, and never while a video plays.

**SponsorBlock.** All segments are drawn (`allSegments`). They stay while seeking: YouTube then sets `hybridnavfocusable="false"` on the bar although it is on screen with focus. The minimum-length setting only decides what is skipped. The overlay is aligned to the slider's real position.

## Testing in a browser (guest mode)

The TV (Tizen 6) runs Chromium 76. Google's snapshot archive still has it (`chromium-browser-snapshots/Linux_x64/665006`); Playwright is too new to drive it, but the DevTools protocol works directly. Try the script both before the page loads and after it (`Runtime.evaluate`), because the TV can start it late.

A guest has no recommendations: `FEtopics` contains only a search bar. To see the design, treat a topic page as home by setting `localStorage['tt-nd-test-home'] = 'FEtopics_gaming'` (a comma list), then open `#/browse?c=FEtopics_gaming`. Use a TV user agent.

**Keys and layers.** With the new design on, the red key opens the list of designs (`showDesigns`); the old colour panel only exists for the original look. While the mini player is up (`window.isPipPlaying`, class `tt-nd-mini`) it lies above our layers and the "left-over player" rule does not apply. Our player layer is hidden on YouTube's end screen (the controls have no size there), and the chapter name while the progress bar is faded out.

**QR codes and long text.** YouTube's panel list gives every row the same height, so a QR code must be the last row; its text pane flows but cannot draw a QR code.

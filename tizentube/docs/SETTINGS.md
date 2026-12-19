# Settings

Open tube's settings from the sidebar entry or the settings button. The top level is grouped by what you want to change. Most items are switches; an item with an arrow opens a submenu or a list of choices.

| Menu | What is in it |
| --- | --- |
| [Video quality](#video-quality) | Resolution, codecs, 60 FPS, automatic frame rate |
| [Playback and player](#playback-and-player) | Speed, seeking, resume, and what the player screen shows |
| [Captions](#captions) | Caption languages and style |
| Ad blocking | One switch for ad blocking |
| [SponsorBlock](#sponsorblock) | Skip sponsor, intro, outro and other segments |
| [DeArrow](#dearrow) | Community titles and thumbnails |
| [Home, feeds and sidebar](#home-feeds-and-sidebar) | What is shown or hidden, and where the app opens |
| [Appearance](#appearance) | Colors, clock, thumbnails, screen care |
| [Privacy and access](#privacy-and-access) | PIN lock, Who's Watching, sign-in reminder |
| [This TV](#this-tv) | Sleep timer, settings backup, welcome message |
| [Language](#language) | Language of tube's own menus, and re-cache |
| [Updates](#updates) | Check for a new version, and whether to check at startup |
| About, Links and sponsor, Support tube | Version, license, credit to the original project, sponsor links |

A fresh install starts with defaults that suit the TV; for example previews stay off on a TV with little memory. Settings are kept on the TV and can be backed up (see [INSTALL.md](./INSTALL.md#back-up-and-restore-settings)).

## Video quality

| Setting | What it does |
| --- | --- |
| Maximum Resolution | Caps the highest resolution offered to the player. Ignored when no lower one exists. |
| Preferred Video Quality | The quality used when playback starts, or the next best one. |
| Codec or Resolution First | Decides what wins when the preferred codec is missing at the highest resolution. |
| Prefer 60 FPS | Picks the 60 FPS version of a format when there is one. |
| Preferred Video Codec, Preferred Audio Codec | Picks a codec. Playback falls back by itself when a video does not offer it. |
| Audio Quality | "Highest only" always plays the best audio bitrate and never switches down. |
| Auto Frame Rate, Auto Frame Rate Pause Duration | Matches the TV's output to the video's frame rate, pausing playback for the chosen time while it switches. Only shown on builds whose player can set the frame rate. |

## Playback and player

| Setting | What it does |
| --- | --- |
| Speed Settings Increments | Step size of the speed menu. |
| Reset Speed For Each Video | Starts every video at 1x. |
| Remember Speed Per Channel | Reuses the speed you last chose for a channel. |
| Yellow Button Cycles Playback Speed | The yellow remote button steps through 1x, 1.25x, 1.5x and 2x. The blue button still opens the full speed menu. |
| Rewind And Fast-Forward Buttons | How many seconds the remote's rewind and fast-forward buttons skip (5, 10, 30 or 60). |
| Resume Videos Where I Left Off (On This TV) | Saves the position every 15 seconds in the TV's own storage (the last 100 videos). Does nothing when the app already resumed the video. Not shared between devices. |
| Pause When App Goes To Background | Pauses when the TV changes input or sends the app to the background. Needs the TV to report that to the page. |
| Enable Video Previews | Plays a short preview when a video is focused. |
| Patch Video Player UI | Opens the list of extra player buttons: previous and next, Super Thanks, Ask, speed controls, block channel and the mini player button (which can be swapped with the picture-in-picture button). |
| Hide Related Videos | Removes the related videos from the player screen. |
| Show What Time the Video Ends | Shows the clock time at which the video will end. |
| Show Like and Dislike Counts | Shows dislike counts on the player. |
| Hide End Screen Cards | Removes the cards that cover the end of a video. |
| Enable 'Includes paid promotion' Overlay, Enable 'Are you still watching?' Renderer | Keep YouTube's own overlay and prompt (they are removed otherwise). |
| Enable Long Press Actions | Long press on a video opens its menu. |
| More Long-Press Options | Adds Play next, Share link (QR code), Hide this video, Subscribe and Unsubscribe to that menu, and Remove from history on the History page. Subscribe needs a signed-in account. |

## Captions

| Setting | What it does |
| --- | --- |
| Caption Rules | Pick caption languages in order. Human captions are tried for every language before auto-generated ones. Options: translate when nothing matches, turn captions off when the spoken language is one you listed, skip music "- Topic" channels and videos under a minute. A caption you choose yourself on a video is never overridden. Needs a player that offers caption track control. |
| Show Local Subtitle | Adds your own language to the caption language list. |
| Show Hidden Subtitles | Adds the other languages YouTube leaves out of that list. |
| Remember Caption Style | Keeps your caption size and colors between videos. |

## SponsorBlock

Turn it on, then choose which segment categories to skip automatically, which only to offer a manual skip, whether to show a notice when one is skipped, and the shortest segment worth skipping. Segments come from [sponsor.ajay.app](https://sponsor.ajay.app/).

## DeArrow

Replaces clickbait titles and thumbnails with community versions from [dearrow.ajay.app](https://dearrow.ajay.app/). Titles and thumbnails have separate switches.

## Home, feeds and sidebar

| Setting | What it does |
| --- | --- |
| Enable Shorts | On by default. Off hides Shorts in shelves, grids and the sidebar. |
| Hide Shorts On Home Page Only | Keeps Shorts everywhere except the home page. Only matters while Shorts are enabled. |
| Hide Videos Under 4 Minutes, Hide Live Streams | Hide short videos, or live and upcoming streams, from lists. Uses the time badge on each tile; tiles without one stay visible. |
| Hide Watched Videos | Hides videos you watched to 95% or more on home, search, subscriptions, recommendations and watch-next. Partly watched ones stay. A grid page that is entirely hidden may not load more by itself. Off by default. |
| Hidden Videos | The videos you hid with "Not interested", kept in a local list. |
| Blocked Channels | Channels hidden from lists. Uncheck one to unblock it. Add one with "Block channel" in a video's menu or the player button. |
| Blocked Words | Hides videos whose title has a blocked word. Type `ttblock word!` in the search box to add one and `ttunblock word!` to remove it. The closing `!` keeps half-typed words from being saved. |
| Remove Finished Videos from Watch Later | When a video you started from Watch Later ends, it is removed from the list. |
| Launch To on Startup | The page tube opens on. |
| Reload Home on Startup | Refreshes the home feed when the app starts. |
| Sort Subscriptions Alphabetically | Orders the subscriptions list by name. |
| Disable Sidebar Contents, Sort Sidebar Contents | Choose which sidebar entries to hide and reorder the rest. |
| Disable Channels on Sidebar | Removes the channel list from the sidebar. |
| Refresh Button in Sidebar | Adds a Refresh entry that reloads the app. It runs only when you press OK on it. |

## Appearance

| Setting | What it does |
| --- | --- |
| Fix UI | tube's workarounds for YouTube TV layout problems. Leave it on unless a page looks wrong. |
| True Black Background | Pure black instead of dark gray, for OLED TVs. |
| Progress Bar Color | Color of the video progress bar. |
| Clock | An on-screen clock: 12 or 24 hour, seconds, hide while a video plays, and a small shift over time to reduce OLED burn-in. |
| Screen Dimming | Dims the screen after a chosen idle time, with a chosen opacity. |
| Hide the YouTube Logo | Removes the logo. |
| Enable High Quality Thumbnails | Replaces list thumbnails with the 640-pixel version. |
| Do Not Enlarge Thumbnails on Focus, Shrink Thumbnails | Set YouTube's enlarge and shrink effects on shelves: the first stops focused tiles growing, the second turns the shrink effect on. |

## Privacy and access

| Setting | What it does |
| --- | --- |
| Set PIN, Remove PIN | Asks for a 4-digit PIN each time the app starts and keeps the video paused until it is entered. Five wrong tries cost a 30 second wait. Changing or removing the PIN asks for the current one. It keeps casual users out; it does not protect against someone who can read the TV's storage. The PIN is never part of a settings backup. |
| Who's Watching Menu | Turn YouTube's "Who's Watching" profile picker on, keep it on permanently, or show it when you exit the app. |
| Show Guest Sign In Reminder | Reminds you to sign in when you are using the app as a guest. |

## This TV

| Setting | What it does |
| --- | --- |
| Sleep Timer | Pauses playback after the chosen time. Works on Samsung and Android TV. |
| Back Up Settings | Shows a QR code and a text code for your settings. See [INSTALL.md](./INSTALL.md#back-up-and-restore-settings). |
| Show Welcome Message | The notice when tube starts. |

## Updates

| Setting | What it does |
| --- | --- |
| Check for updates | Checks now and always answers: a newer version, "up to date", or that the check failed. It ignores the 12 hour limit and any skipped version. |
| Check for updates on startup | Checks in the background after the app starts, at most once every 12 hours, and says nothing when offline. |

How an update is delivered depends on the build; see [Updating](./INSTALL.md#updating).

## Language

The language of tube's own menus and messages. **Automatic** follows the TV. YouTube's pages, titles and subtitles follow your YouTube account. **Re-cache translations** downloads the chosen language again. See [TRANSLATIONS.md](./TRANSLATIONS.md).

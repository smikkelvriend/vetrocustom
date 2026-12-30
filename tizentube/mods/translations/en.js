// All user-facing text. English is the only language.
export default {
    "__contributors": [
        "reisxd"
    ],
    "common": {
        "back": "Back"
    },
    "newDesign": {
        "own": {
            "next": "Next"
        },
        "accent": {
            "title": "Accent colour",
            "row": "The colour of Play and Subscribe",
            "subtitle": "Used for Play, Subscribe and the number in Zapping.",
            "auto": "The design's own colour",
            "red": "Red",
            "orange": "Orange",
            "yellow": "Yellow",
            "green": "Green",
            "blue": "Blue",
            "white": "White"
        },
        "evening": {
            "title": "Night in the evening",
            "row": "Switches to the Night design by itself",
            "subtitle": "Until 7:00 in the morning. Choosing another design yourself turns it off for that evening.",
            "off": "Off",
            "from": "From {{hour}}:00"
        },
        "picker": {
            "title": "Choose a design",
            "locale": "en-GB",
            "row": "Six designs, each with a preview",
            "subtitle": "Move through the list to see each design. Press OK to use it.",
            "home": "Home",
            "player": "Player",
            "sample": "Title of the video",
            "sampleChannel": "Channel",
            "spotlight": {
                "name": "Spotlight",
                "short": "Large picture with preview",
                "long": "The video you are on is shown large at the top, with a preview that plays with sound."
            },
            "cinema": {
                "name": "Cinema",
                "short": "Picture over the full width",
                "long": "The picture and the preview fill almost the whole screen. One row of videos below, on pure black."
            },
            "compact": {
                "name": "Compact",
                "short": "Two rows in view",
                "long": "A low band at the top, so you see more videos at once."
            },
            "night": {
                "name": "Night",
                "short": "Dim, for in the dark",
                "long": "Soft text on black. Only the video you are on is at full brightness."
            },
            "paper": {
                "name": "Newspaper",
                "short": "Numbered titles on light paper",
                "long": "A front page in large letters: a list of titles instead of pictures, with the video you are on next to it. Its own menu, without YouTube's layout."
            },
            "zap": {
                "name": "Zapping",
                "short": "One video fills the screen",
                "long": "Like television: up and down goes to the next video, which starts by itself with sound. Its own menu, without YouTube's layout."
            },
            "original": {
                "name": "Original YouTube",
                "short": "Without a TizenTube design",
                "long": "YouTube as it comes, with rows by topic and all menu items."
            }
        },
        "hero": {
            "recommended": "Recommended for you",
            "live": "Live now",
            "play": "Play",
            "later": "Watch later",
            "channel": "Go to channel",
            "preview": "Preview",
            "savedLater": "Saved to Watch later",
            "savedLaterFailed": "Could not save the video (are you signed in?)"
        }
    },
    "settings": {
        "groups": {
            "quality": { "title": "Video quality", "subtitle": "Resolution, codecs and frame rate" },
            "playback": { "title": "Playback and player", "subtitle": "Speed, seeking, resume and the player screen" },
            "captions": { "title": "Captions", "subtitle": "Which captions to show and how they look" },
            "feed": { "title": "Home, feeds and sidebar", "subtitle": "What shows up, what is hidden and where the app starts" },
            "appearance": { "title": "Appearance", "subtitle": "Colors, clock, thumbnails and screen care" },
            "security": { "title": "Privacy and access", "subtitle": "PIN lock, who is watching and sign-in reminders" },
            "device": { "title": "This TV", "subtitle": "Sleep timer, settings backup and the welcome message" }
        },
        "options": {
            "about": {
                "title": "About tube",
                "subtitle": "Version {{version}}",
                "fork": "tube is a maintained fork of TizenTube by Reis Can (reisxd), https://github.com/reisxd/TizenTube. Thank you for the original work.",
                "license": "Free software under the GNU General Public License v3.0. The original copyright notices are kept, see LICENSE and NOTICE.",
                "source": "Source code and issues: https://github.com/whoisjayd/TizenTube",
                "sponsor": "Sponsor the maintenance: https://github.com/sponsors/whoisjayd"
            },
            "socialMedia": {
                "title": "Links and sponsor",
                "qrCodeScanMessage": "You can visit the {{name}} page by scanning the QR code below.",
                "announcements": "Announcements",
                "group": "Group",
                "website": "Website",
                "githubSponsors": "Sponsor on GitHub",
                "issues": "Report an issue",
                "original": "Original TizenTube by Reis Can"
            },
            "language": {
                "title": "Language",
                "subtitle": "Language for TizenTube's own menus and messages. YouTube follows your YouTube account.",
                "auto": "Automatic",
                "current": "Now: {{name}}",
                "recache": {
                    "title": "Re-cache translations",
                    "subtitle": "Download this language again and replace the saved copy.",
                    "lastUpdated": "Saved {{date}}",
                    "never": "Not saved on this device yet"
                }
            },
            "adBlock": "Ad Block",
            "sponsorblock": {
                "title": "SponsorBlock Settings",
                "options": {
                    "enableSB": "Enable SponsorBlock",
                    "manualSkip": "Manual SponsorBlock Segment Skip",
                    "segments": "Segments",
                    "categories": {
                        "sponsor": "Skip Sponsor Segments",
                        "intro": "Skip Intro Segments",
                        "outro": "Skip Outro Segments",
                        "interaction": "Skip Interaction Reminder Segments",
                        "selfpromo": "Skip Self-Promotion Segments",
                        "preview": "Skip Preview/Recap Segments",
                        "filler": "Skip Tangents/Jokes Segments",
                        "music_offtopic": "Skip Off-Topic Music Segments",
                        "highlights": "Enable Highlights"
                    },
                    "showSBToasts": "Show SponsorBlock Toasts",
                    "minSegmentLength": {
                        "title": "Ignore Short Segments",
                        "subtitle": "Don't skip segments shorter than this",
                        "off": "Off (skip all)"
                    }
                }
            },
            "dearrow": {
                "title": "DeArrow Settings",
                "options": {
                    "enableDA": "Enable DeArrow",
                    "enableDAThumbnails": "Enable DeArrow Thumbnails"
                }
            },
            "misc": {
                "title": "Miscellaneous Settings",
                "options": {
                    "endScreenCards": "Hide End Screen Cards",
                    "youThereRenderer": "Enable 'Are you still watching?' Renderer",
                    "paidPromoOverlay": "Enable 'Includes paid promotion' Overlay",
                    "whosWatching": {
                        "title": "Who's Watching Menu",
                        "options": {
                            "enableWW": "Enable Who's Watching Menu",
                            "permaEnableWW": "Permanently Enable Who's Watching Menu",
                            "enableWWOnExit": "Enable Who's Watching Menu on App Exit"
                        }
                    },
                    "fixUI": "Fix UI",
                    "hqThumbnails": "Enable High Quality Thumbnails",
                    "longPress": "Enable Long Press Actions",
                    "shorts": "Enable Shorts",
                    "videoPreviews": "Enable Video Previews",
                    "hideYouTubeLogo": "Hide the YouTube Logo",
                    "newDesign": "New design",
                    "newDesignSubtitle": "Off = the original YouTube design",
                    "sleepTimer": {
                        "title": "Sleep Timer",
                        "subtitle": "Pauses the video after a while.",
                        "off": "Off"
                    },
                    "ttWelcomeMsg": "Show Welcome Message",
                    "guestSignInReminder": "Show Guest Sign In Reminder",
                    "reloadHomeOnStartup": "Reload Home on Startup"
                }
            },
            "subtitles": {
                "title": "Subtitle Settings",
                "options": {
                    "showLocalSubtitle": "Show Local Subtitle",
                    "showHiddenSubtitles": "Show Hidden Subtitles",
                    "persistCaptionStyle": "Remember Caption Style"
                }
            },
            "videoPlayer": {
                "title": "Video Player Settings",
                "subtitle": "Customize video player features",
                "options": {
                    "patching": {
                        "title": "Patch Video Player UI",
                        "options": {
                            "enableVPUIPatching": "Enable Video Player UI Patching",
                            "previousNextBtns": "Enable Previous and Next Buttons",
                            "showSuperThxBtn": "Show Super Thanks Button",
                            "showAIAskBtn": "Show Ask Button",
                            "showSpeedCtrlBtn": "Show Speed Controls Button",
                            "showBlockChannelBtn": "Show Block Channel Button",
                            "addMPBtn": "Show Mini Player Button",
                            "swapMPWithPIP": "Swap Mini Player Button with PiP Button"
                        }
                    },
                    "preferredVideoQuality": {
                        "title": "Preferred Video Quality",
                        "subtitle": "Choose the preferred or next best video quality applied when playback starts"
                    },
                    "speedSettings": {
                        "title": "Speed Settings Increments",
                        "subtitle": "Set the speed increments for video playback speed adjustments"
                    },
                    "preferredVideoCodec": {
                        "title": "Preferred Video Codec",
                        "subtitle": "Choose the preferred video codec for playback"
                    },
                    "preferredAudioCodec": {
                        "title": "Preferred Audio Codec",
                        "subtitle": "Choose the preferred audio codec. Falls back automatically if a video does not offer it"
                    },
                    "preferredAudioQuality": {
                        "title": "Audio Quality",
                        "subtitle": "Highest only plays the best bitrate audio track and never switches down",
                        "auto": "Auto",
                        "highest": "Highest"
                    },
                    "maxVideoResolution": {
                        "title": "Maximum Resolution",
                        "subtitle": "Limit the highest resolution offered to the player. Ignored if no lower resolution exists",
                        "auto": "No limit"
                    },
                    "formatPriority": {
                        "title": "Codec or Resolution First",
                        "subtitle": "Choose what wins when the preferred video codec is missing at the highest resolution",
                        "codec": "Codec first",
                        "resolution": "Resolution first"
                    },
                    "preferHighFrameRate": "Prefer 60 FPS",
                    "afr": "Auto Frame Rate",
                    "afrPauseDuration": {
                        "title": "Auto Frame Rate Pause Duration",
                        "subtitle": "Set the duration (in seconds) to pause video playback when adjusting frame rate"
                    },
                    "codecAny": "Any",
                    "qualityAuto": "Auto",
                    "hideRelatedVideosPlayer": "Hide Related Videos"
                }
            },
            "time": {
                "second": "{{count}} second",
                "seconds": "{{count}} seconds",
                "minute": "{{count}} minute",
                "minutes": "{{count}} minutes"
            },
            "uiSettings": {
                "title": "User Interface Settings",
                "subtitle": "Customize the UI to your liking",
                "options": {
                    "blockedChannels": {
                        "title": "Blocked Channels",
                        "subtitle": "Checked channels are hidden. Uncheck a channel to unblock it.",
                        "none": "No channels are blocked. Use \"Block channel\" in a video's menu to add one."
                    },
                    "blockedKeywords": {
                        "title": "Blocked Words",
                        "subtitle": "Videos with a checked word in the title are hidden. Uncheck a word to remove it.",
                        "none": "No words are blocked. Type \"ttblock word!\" into the search box to add one."
                    },
                    "hiddenVideos": {
                        "title": "Hidden Videos",
                        "subtitle": "Videos hidden with \"Not interested\" are kept in a local list.",
                        "count_one": "{{count}} video hidden",
                        "count_other": "{{count}} videos hidden",
                        "clear": "Show all hidden videos again"
                    },
                    "hideWatchedVideos": "Hide Watched Videos",
                    "longPressExtras": "More Long-Press Options",
                    "hideShortsOnHome": "Hide Shorts On Home Page Only",
                    "originalAudio": "Start Dubbed Videos In Their Original Language",
                    "resumeLocally": "Resume Videos Where I Left Off (On This TV)",
                    "speedCycleKey": "Yellow Button Cycles Playback Speed",
                    "seekButtons": {
                        "title": "Rewind And Fast-Forward Buttons",
                        "subtitle": "How far the remote's rewind and fast-forward buttons skip.",
                        "off": "Default"
                    },
                    "pauseWhenHidden": "Pause When App Goes To Background",
                    "hideLiveVideos": "Hide Live Streams",
                    "hideShortVideos": "Hide Videos Under 4 Minutes",
                    "sidebarRefresh": "Refresh Button in Sidebar",
                    "autoRemoveWatchLater": "Remove Finished Videos from Watch Later",
                    "trueBlackBackground": "True Black Background",
                    "resetSpeedEachVideo": "Reset Speed For Each Video",
                    "rememberSpeedPerChannel": "Remember Speed Per Channel",
                    "progressBarColor": {
                        "title": "Progress Bar Color",
                        "subtitle": "Choose the color of the video progress bar",
                        "colors": {
                            "default": "Default",
                            "red": "Red",
                            "orange": "Orange",
                            "yellow": "Yellow",
                            "green": "Green",
                            "cyan": "Cyan",
                            "blue": "Blue",
                            "purple": "Purple",
                            "pink": "Pink",
                            "white": "White"
                        }
                    },
                    "screenDimming": {
                        "title": "Screen Dimming",
                        "options": {
                            "enableScreenDimming": "Enable Screen Dimming",
                            "dimmingTimeout": {
                                "title": "Dimming Timeout",
                                "subtitle": "Set the inactivity timeout (in seconds) before the screen dims"
                            },
                            "dimmingOpacity": {
                                "title": "Dimming Opacity",
                                "subtitle": "Set the opacity level for screen dimming"
                            }
                        }
                    },
                    "disableSidebarContents": {
                        "title": "Disable Sidebar Contents",
                        "subtitle": "Select sidebar contents to disable"
                    },
                    "sortSidebarContents": {
                        "title": "Sort Sidebar Contents",
                        "subtitle": "Reorder sidebar contents to your preference",
                        "moveUp": {
                            "title": "Move Up",
                            "subtitle": "Move this item up in the sidebar"
                        },
                        "moveDown": {
                            "title": "Move Down",
                            "subtitle": "Move this item down in the sidebar"
                        },
                        "addToSidebar": "Add Channel to Sidebar",
                        "removeFromSidebar": "Remove Channel from Sidebar"
                    },
                    "launchToOnStartup": {
                        "title": "Launch To on Startup",
                        "subtitle": "Choose the default page TizenTube opens to on startup"
                    },
                    "categories": {
                        "search": "Search",
                        "home": "Home",
                        "sports": "Sports",
                        "news": "News",
                        "music": "Music",
                        "podcasts": "Podcasts",
                        "moviesAndTv": "Movies & TV",
                        "live": "Live",
                        "gaming": "Gaming",
                        "subscriptions": "Subscriptions",
                        "library": "Library",
                        "more": "More",
                        "shorts": "Shorts",
                        "searchResults": "Search Results"
                    },
                    "sortSubscriptionsByAlphabet": "Sort Subscriptions Alphabetically",
                    "disableChannelsOnSidebar": "Disable Channels on Sidebar",
                    "clock": {
                        "title": "Clock",
                        "subtitle": "Display a clock on the screen",
                        "options": {
                            "enableClock": "Enable Clock",
                            "isClock12HourFormat": "Use 12-Hour Format for Clock",
                            "clockShowSeconds": "Show Seconds on Clock",
                            "clockHideWhenVideoPlaying": "Hide Clock While Video is Playing",
                            "clockBurnInShift": "Shift Clock to Reduce OLED Burn-in"
                        }
                    },
                    "disableEnlargingThumbnails": "Do Not Enlarge Thumbnails on Focus",
                    "enableShrinkingThumbnails": "Shrink Thumbnails"
                }
            },
            "updater": {
                "title": "TizenTube Updater",
                "menuSubtitle": "Check for new versions of TizenTube",
                "versionSubtitle": "Current version: {{version}}",
                "options": {
                    "checkForUpdates": "Check for updates",
                    "checkForUpdatesOnStartup": "Check for updates on startup"
                },
                "updateAvailable": {
                    "title": "Update Available",
                    "subtitle": "A new version of TizenTube is available: {{latestVersion}}, current: {{currentVersion}}"
                },
                "releaseDate": "Release Date: {{date}}",
                "updateNow": {
                    "title": "Update Now",
                    "subtitle": "Download the new version and install it.",
                    "subtitleSize": "Download the new version ({{size}}) and install it."
                },
                "skipVersion": {
                    "title": "Skip Version {{version}}",
                    "subtitle": "Do not ask again about this version. A newer one will still be announced."
                },
                "howTo": {
                    "restart": "Close TizenTube and open it again. If this screen comes back, the TV is still using a saved copy of the old version.",
                    "pin": "To get it now, remove the module in TizenBrew and add it again as whoisjayd/TizenTube@v{{version}}. A saved copy expires by itself within 12 hours."
                },
                "remindLater": {
                    "title": "Remind Me Later",
                    "subtitle": "Check for updates later."
                },
                "upToDate": {
                    "title": "TizenTube is up to date",
                    "subtitle": "You are using the latest version ({{version}}) of TizenTube."
                },
                "noCompatibleApk": "No compatible update APK is available for this device.",
                "checkFailed": {
                    "title": "TizenTube update check failed",
                    "subtitle": "Could not check for updates."
                },
                "downloading": {
                    "title": "Preparing update",
                    "subtitle": "Opening the download and installation manager."
                },
                "startFailed": {
                    "title": "Could not start update",
                    "subtitle": "Please try again."
                }
            },
            "backup": {
                "title": "Back Up Settings",
                "subtitle": "Show a code that restores your settings on any TV",
                "instructions": "Scan the QR code, or write the code below down. To restore, type it into the search box and search. Spaces are ignored. You can also type ttrestore and a link to a text file that holds it.",
                "instructionsNoQr": "Your settings are too big for one QR code. Write the code below down. To restore, type it into the search box and search. Spaces are ignored. You can also type ttrestore and a link to a text file that holds it."
            }
        },
        "ttSettings": {
            "title": "TizenTube settings",
            "madeByText": "Version {{version}}. A maintained fork of TizenTube by Reis Can.",
            "summary": "Open TizenTube settings"
        },
        "supportTT": {
            "title": "Support tube",
            "subtitle": "tube is free and open source",
            "content": {
                "1": "tube is free, open source and has no ads. It is a maintained fork of TizenTube by Reis Can (reisxd).",
                "2": "1. Star the project: https://github.com/whoisjayd/TizenTube",
                "3": "2. Share tube with others, and report problems on GitHub.",
                "4": "If you would like to support the maintenance, you can sponsor it:",
                "5": "- GitHub Sponsors: https://github.com/sponsors/whoisjayd",
                "6": "Thank you. The original author's work is credited in the About screen."
            }
        }
    },
    "speed": {
        "title": "Speed Measurement",
        "subtitle": "How long starting and loading take on this TV",
        "note": "Measured on this TV and kept only here",
        "none": "Nothing measured yet. Start TizenTube again or open a video, then look here.",
        "lastStart": "Last start: {{seconds}} s until home",
        "service": "TizenTube's service ready: {{seconds}} s",
        "network": "Network checked and YouTube opened: {{seconds}} s",
        "script": "YouTube's page loaded: {{seconds}} s",
        "home": "Home on screen: {{seconds}} s",
        "starts": "Average start: {{seconds}} s (last {{count}})",
        "videos": "Opening a video: {{seconds}} s on average (last {{count}})",
        "pages": "Loading a page: {{seconds}} s on average (last {{count}})"
    },
    "captionRules": {
        "title": "Caption Rules",
        "auto": "Turn On Captions Automatically",
        "languages": "Caption Languages (in priority order)",
        "languagesSubtitle": "Select languages in the order you prefer them",
        "allowAuto": "Use Auto-Generated Captions",
        "translate": "Translate When Nothing Matches",
        "offWhenNative": "Turn Off Captions When Audio Is In My Language",
        "skipMusic": "Skip Music Topic Channels",
        "skipShorts": "Skip Videos Under 1 Minute"
    },
    "pin": {
        "enter": "Enter PIN",
        "wrong": "Wrong PIN",
        "wait": "Too many tries. Wait {{seconds}} seconds.",
        "choose": "Choose a 4-digit PIN",
        "repeat": "Repeat the PIN",
        "mismatch": "The PINs did not match. Nothing changed.",
        "saved": "PIN set. It is asked for every time the app starts.",
        "removed": "PIN removed.",
        "current": "Enter the current PIN",
        "set": {
            "title": "Set PIN",
            "subtitle": "Ask for a 4-digit PIN every time the app starts"
        },
        "remove": {
            "title": "Remove PIN",
            "subtitle": "Stop asking for a PIN"
        }
    },
    "sidebar": {
        "refresh": "Refresh"
    },
    "welcomeMsg": {
        "title": "TizenTube",
        "subtitle": "Version {{version}}. Open TizenTube settings to change anything.",
        "tunedTitle": "Tuned for your TV",
        "tunedSubtitle": "Video previews are off to keep this TV smooth. You can turn them on in TizenTube settings."
    },
    "sponsorblock": {
        "segments": {
            "sponsor": "sponsored segment",
            "intro": "intro",
            "outro": "outro",
            "interaction": "interaction reminder",
            "selfpromo": "self-promotion",
            "preview": "recap or preview",
            "filler": "tangents",
            "music_offtopic": "non-music part",
            "poi_highlight": "highlight"
        },
        "toasts": {
            "skipping": "Skipping {{segment}}",
            "notSkipping": "Not skipping {{segment}} (was skipped {{count}} times)",
            "skip": "Skip {{segment}}",
            "skipToHighlight": "Skip to highlight"
        }
    },
    "player": {
        "blockChannel": "Block Channel",
        "playbackSpeed": {
            "title": "Playback Speed",
            "button": "Speed Controls",
            "fixStuttering": "Fix stuttering (1.0001x)"
        },
        "miniPlayer": "Mini Player",
        "pictureInPicture": "Picture in Picture",
        "previous": "Previous",
        "next": "Next",
        "withTizenTube": "with TizenTube",
        "share": {
            "title": "Share",
            "button": "Share",
            "qrCodeScanMessage": "Scan the QR code below to share this video."
        },
        "chapters": "Chapters",
        "screenOff": "Turn off screen",
        "queue": {
            "title": "Queued Videos",
            "clear": "Clear Queue"
        },
        "subtitles": {
            "otherLanguages": "Other Languages"
        }
    },
    "videoMenu": {
        "notInterested": "Not interested",
        "dontRecommendChannel": "Don't recommend channel",
        "blockChannel": "Block channel",
        "playNext": "Play next",
        "shareQr": "Share link (QR code)",
        "hideVideo": "Hide this video",
        "removeFromHistory": "Remove from history",
        "subscribe": "Subscribe to channel",
        "unsubscribe": "Unsubscribe from channel",
        "play": "Play",
        "saveToWatchLater": "Save to Watch Later",
        "removeFromWatchLater": "Remove from Watch Later",
        "saveToPlaylist": "Save to Playlist",
        "addToQueue": "Add to Queue",
        "removeFromQueue": "Remove from Queue",
        "goToChannel": "Go To Channel",
        "videoOptions": "Video options"
    },
    "toasts": {
        "staleBuild": "TizenTube {{latest}} is out; this TV is still running {{current}}. Update it from the Vetro dashboard, then restart the TV.",
        "languageRecached": "{{name}} translations updated ({{count}} strings).",
        "languageRecacheFailed": "Could not download {{name}}. Check your connection. The saved copy is still in use.",
        "languageEnglish": "English is built in, so there is nothing to download.",
        "videoAddedToQueue": "Video added to queue.",
        "videoRemovedFromQueue": "Video removed from queue.",
        "videoHidden": "Video hidden. It disappears after the page refreshes.",
        "channelNotRecommended": "Channel won't be recommended anymore.",
        "hiddenVideosCleared": "Hidden videos cleared. They reappear after the page refreshes.",
        "channelBlocked": "{{name}} blocked. Its videos disappear after the page refreshes.",
        "removedFromHistory": "Removed from history.",
        "removeFromHistoryFailed": "Could not remove it from history.",
        "subscribed": "Subscribed to {{name}}.",
        "unsubscribed": "Unsubscribed from {{name}}.",
        "subscriptionFailed": "Could not change the subscription. Are you signed in?",
        "speedChanged": "Playback speed {{speed}}x",
        "playNextAdded": "This video plays next.",
        "keywordBlocked": "Videos with \"{{word}}\" in the title are hidden after the page refreshes.",
        "keywordUnblocked": "\"{{word}}\" is no longer blocked.",
        "videoQueueCleared": "Video queue cleared.",
        "removedFromWatchLater": "Removed from Watch Later.",
        "sleepTimerDone": "Sleep timer finished. Playback is paused.",
        "feedbackSent": "Feedback sent.",
        "sidebarContentsUpdated": {
            "title": "Sidebar Contents Updated",
            "subtitle": "The sidebar contents have been updated."
        },
        "settingsRestored": {
            "title": "Settings Restored",
            "subtitle": "{{count}} settings applied. Restart to use them everywhere."
        },
        "settingsRestoreFailed": {
            "title": "Restore Failed",
            "subtitle": "That backup code or link could not be read."
        }
    }
};

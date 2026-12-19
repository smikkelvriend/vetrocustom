// The optional extra entries of a video's long-press menu, as plain descriptors:
// { label: translation key, action: custom action name, parameters }.
// Channel actions need a channel id; tiles that only carry a name get none of them.
export function longPressExtras({ videoId, item, channel }) {
  const extras = [
    { label: 'videoMenu.playNext', action: 'PLAY_NEXT', parameters: item },
    { label: 'videoMenu.shareQr', action: 'SHARE_VIDEO', parameters: { videoId } },
    { label: 'videoMenu.hideVideo', action: 'HIDE_VIDEO', parameters: { videoId } },
  ];
  if (channel?.id) {
    extras.push(
      { label: 'videoMenu.subscribe', action: 'SUBSCRIBE', parameters: channel },
      { label: 'videoMenu.unsubscribe', action: 'UNSUBSCRIBE', parameters: channel },
    );
  }
  return videoId ? extras : extras.filter((e) => e.action === 'PLAY_NEXT' || e.action.endsWith('SUBSCRIBE'));
}

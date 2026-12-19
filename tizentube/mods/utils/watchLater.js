// A video counts as played from Watch Later when its playlist is the "WL" list, whichever way the
// player reports it: in the video data, or in the address the TV navigated to.
export function isWatchLaterPlayback(videoData, href) {
  if (videoData && (videoData.list === 'WL' || videoData.playlist_id === 'WL' || videoData.playlistId === 'WL')) return true;
  return /[?&#]list=WL(?:&|$)/.test(String(href || ''));
}

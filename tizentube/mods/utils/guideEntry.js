// Stable key for a sidebar (guide) entry, shared by sorting, hiding and reordering.
// Entries without a browse endpoint used to be keyed 'search', so hiding Shorts hid Search too.
export function guideEntryKey(entry) {
  const endpoint = entry?.navigationEndpoint;
  if (!endpoint) return null;
  if (endpoint.browseEndpoint?.browseId) return endpoint.browseEndpoint.browseId;
  if (endpoint.searchEndpoint) return 'search';
  if (endpoint.reelWatchEndpoint) return 'shorts';
  return null;
}

// The new design keeps the menu to what you use daily: Search, Home, Subscriptions, Library, Settings, your
// account and channels you pinned. Shorts and the topic pages (Music, Live, Gaming, Sports, ...) are left out.
export function hiddenByNewDesign(key) {
  if (!key) return false;
  return key === 'shorts' || key === 'FEshorts' || /^FEtopics_/.test(key);
}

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

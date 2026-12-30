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

const idOf = (entry) => (entry && typeof entry === 'object' ? entry.browseId : entry);

// Is this channel in the sidebar? The stored order also holds YouTube's own entries, by id; a hidden one does not count.
export function channelInSidebar(order, hidden, browseId) {
  return !!browseId && (order || []).some((entry) => idOf(entry) === browseId) && !(hidden || []).includes(browseId);
}

// The stored order and hidden entries after the "add to / remove from sidebar" button on a channel's page. A channel that
// YouTube itself puts in the sidebar can only be hidden: taken out of the order, it would come back.
export function toggledChannel(order, hidden, { browseId, title }) {
  const entry = order.find((item) => idOf(item) === browseId);
  if (channelInSidebar(order, hidden, browseId)) {
    return typeof entry === 'object'
      ? { order: order.filter((item) => idOf(item) !== browseId), hidden }
      : { order, hidden: hidden.concat(browseId) };
  }
  return {
    order: entry ? order : order.concat({ browseId, title }),
    hidden: hidden.includes(browseId) ? hidden.filter((id) => id !== browseId) : hidden,
  };
}

// The order after one step up or down in the sorting list. The stored order is shared by all profiles, so it also holds
// entries this list does not show: those are passed, or a press would seem to do nothing.
export function movedInOrder(order, browseId, direction, shown) {
  const from = order.findIndex((entry) => idOf(entry) === browseId);
  if (from === -1) return order;
  const step = direction === 'up' ? -1 : 1;
  let to = from + step;
  while (to >= 0 && to < order.length && Array.isArray(shown) && !shown.includes(idOf(order[to]))) to += step;
  if (to < 0 || to >= order.length) return order;
  const moved = order.slice();
  moved.splice(to, 0, moved.splice(from, 1)[0]);
  return moved;
}

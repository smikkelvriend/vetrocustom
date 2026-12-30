// The video another part of this TV asked for: "Continue watching" in Arn0 Launcher, or a link sent from Vetro's dashboard.
const EVERY_MS = 4000;
const TRIES = 20; // YouTube can still be starting when the video is handed over

/**
 * `ask()` gives the video id once, or null; `open(id)` says whether YouTube took it; `address()` is the page's address.
 * Returns look(), for when the app comes back on screen.
 */
export function watchForVideo({ ask, open, address, hidden, later }) {
  let gone = false; // an older service still runs after an update: it does not know the question
  const hand = (id, left) => {
    // Started with it, or already on it.
    if (address().indexOf(id) !== -1 || open(id) || !left) return;
    later(() => hand(id, left - 1), 1000);
  };
  const look = () => gone ? Promise.resolve() : ask().then((id) => { if (id) hand(id, TRIES); }, () => { gone = true; });
  // On screen nothing tells the app that a link was sent, so it asks. This goes to its own service on the TV.
  const next = () => {
    if (!gone) later(() => (hidden() ? Promise.resolve() : look()).then(next), EVERY_MS);
  };
  look().then(next);
  return look;
}

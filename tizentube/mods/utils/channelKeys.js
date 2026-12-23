// The remote's channel keys belong to the TV until an app asks for them. Whoever needs them says so by name, and they go
// back to the TV as soon as nobody does.
export const CHANNEL_UP = 427;
export const CHANNEL_DOWN = 428;

const users = new Set();

export function useChannelKeys(user, on) {
  const before = users.size > 0;
  if (on) users.add(user);
  else users.delete(user);
  const now = users.size > 0;
  if (now === before) return;
  const device = typeof window !== 'undefined' && window.tizen && window.tizen.tvinputdevice;
  if (!device) return;
  ['ChannelUp', 'ChannelDown'].forEach((name) => {
    try {
      if (now) device.registerKey(name);
      else device.unregisterKey(name);
    } catch (e) {
      console.warn('[nd] ' + name, e);
    }
  });
}

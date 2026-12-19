import sha256 from '../tiny-sha256.js';
import { configRead, configWrite } from '../config.js';

// The PIN is stored as "salt:sha256(salt:pin)". It keeps a casual user out of the app; it is not
// protection against someone who can read this TV's storage.
export const PIN_LENGTH = 4;
const STORED = /^[0-9a-z]+:[0-9a-f]{64}$/;

const digest = (salt, pin) => sha256(`${salt}:${pin}`);
const newSalt = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36);

export const isValidPin = (pin) => typeof pin === 'string' && new RegExp(`^\\d{${PIN_LENGTH}}$`).test(pin);

export function hasPin() {
  return STORED.test(configRead('pinHash'));
}

export function setPin(pin) {
  if (!isValidPin(pin)) return false;
  const salt = newSalt();
  configWrite('pinHash', `${salt}:${digest(salt, pin)}`);
  return true;
}

export function clearPin() {
  configWrite('pinHash', '');
}

export function checkPin(pin) {
  if (!hasPin() || !isValidPin(pin)) return false;
  const [salt, hash] = configRead('pinHash').split(':');
  return digest(salt, pin) === hash;
}

// Digit keys on the top row, the number pad and the remote's number buttons.
export function digitFromKey(keyCode) {
  if (keyCode >= 48 && keyCode <= 57) return String(keyCode - 48);
  if (keyCode >= 96 && keyCode <= 105) return String(keyCode - 96);
  return null;
}

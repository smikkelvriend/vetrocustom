// Settings tuned to the TV, applied once on a brand-new install (no stored settings at all).
// An existing install is never touched, and everything here stays one toggle away in Settings.
//
// Lean TVs (about 1 GB, or Tizen 4 and older) get video previews off: users on old Tizen report
// previews stalling and playback stutter, and previews are the heaviest feature that is on by default.
// Every other TV keeps the normal defaults.
export function recommendedForNewInstall(budget) {
  return budget === 'lean' ? { enablePreviews: false } : {};
}

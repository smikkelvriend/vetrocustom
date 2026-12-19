using System;

namespace Launcher.Core
{
    /// <summary>
    /// "Open at power-on" in the launcher process itself (`--open-on-wake`, custom launcher mode): the app opens about a second after the TV
    /// comes back from standby, without waiting for Vetro's service and its root agent (which on a TV that suspends in standby can take many
    /// seconds to come back). Fed twice a second with two clocks and the power state:
    /// <list type="bullet">
    /// <item>bootSeconds: a clock that runs on while the TV is suspended (/proc/uptime, CLOCK_BOOTTIME);</item>
    /// <item>monoSeconds: a clock that stops while it is suspended (CLOCK_MONOTONIC, the Stopwatch);</item>
    /// <item>pm: deviced's memory/pm/state (1 picture on, 2 dimmed, 3 Picture Off, 4 standby, 5 sleep; negative when unreadable).</item>
    /// </list>
    /// A wake is: the boot clock ran on more than <see cref="SuspendSeconds"/> past the monotonic one between two looks (the TV was suspended),
    /// the monotonic clock jumped more than <see cref="FrozenSeconds"/> between two looks of a 0.5 s timer (the process was frozen), or the
    /// power state went from standby or sleep to on. The wall clock is never used: setting the time (NTP) is not a wake. Picture Off is not
    /// a power-off. After a wake the app is opened once the picture is on (or the state cannot be read), within <see cref="WaitSeconds"/>.
    /// </summary>
    internal sealed class WakeWatch
    {
        public const double SuspendSeconds = 3.0;
        public const double FrozenSeconds = 8.0;
        public const double WaitSeconds = 20.0;

        private double _boot = double.NaN, _mono = double.NaN, _pendingSince = double.NaN;
        private bool _standby;

        /// <summary>True while a wake is due and the picture is on: the caller looks at the screen (<see cref="Decide"/>) and calls
        /// <see cref="Finish"/> once it opened or decided against it; a wake left waiting ends by itself after <see cref="WaitSeconds"/>.</summary>
        public bool Step(double bootSeconds, double monoSeconds, int pm)
        {
            bool wake = false;
            if (!double.IsNaN(_mono))
            {
                double mono = monoSeconds - _mono, boot = bootSeconds - _boot;
                if (mono > FrozenSeconds) wake = true;                                  // the process was not run for a while
                if (!double.IsNaN(bootSeconds) && !double.IsNaN(_boot) && boot - mono > SuspendSeconds) wake = true;   // the TV was suspended
            }
            _boot = bootSeconds; _mono = monoSeconds;
            if (pm == 4 || pm == 5) _standby = true;
            else if ((pm == 1 || pm == 2) && _standby) { _standby = false; wake = true; }
            if (wake) _pendingSince = monoSeconds;
            if (double.IsNaN(_pendingSince)) return false;
            if (monoSeconds - _pendingSince > WaitSeconds) { _pendingSince = double.NaN; return false; }
            if (pm == 1 || pm == 2 || pm < 0) return true;
            return false;   // standby or Picture Off still: wait for the picture
        }

        /// <summary>This wake is handled.</summary>
        public void Finish() { _pendingSince = double.NaN; }

        /// <summary>What to do once a wake is due, from what is on screen: never over the screensaver; not on an HDMI input under the TV app
        /// (a console or set-top box may have switched the TV on through HDMI-CEC) unless <paramref name="overInput"/> (Vetro's "Also over
        /// an HDMI input", --open-over-input: the owner's choice); wait while no app is in front yet; otherwise open (also
        /// over the app the TV came back in, and over the launcher app itself, whose key may still name it from before the standby).</summary>
        public static Decision Decide(bool screensaver, string front, int sourceType, bool overInput = false)
        {
            if (screensaver) return Decision.Skip;
            if (string.IsNullOrEmpty(front)) return Decision.Wait;
            if (front == "org.tizen.tv-viewer" && sourceType != 0 && !overInput) return Decision.Skip;
            return Decision.Open;
        }

        public enum Decision { Open, Wait, Skip }
    }
}

namespace Launcher.Core
{
    /// <summary>
    /// "Put Arn0 in front at standby" (Vetro's Open at power-on, `--park-on-standby`): the TV comes back from standby in the app that
    /// was in front, so the custom launcher's app is brought to the front the moment the TV goes to standby. Fed with deviced's
    /// memory/pm/state twice a second: 1 picture on, 2 dimmed, 3 Picture Off (sound on), 4 standby, 5 sleep. True once for each step
    /// from on (1, 2) to standby or sleep (4, 5). Picture Off is neither: it is not a power-off, and a state that cannot be read
    /// (negative) changes nothing.
    /// </summary>
    internal sealed class StandbyPark
    {
        private bool _on;

        public bool Step(int state)
        {
            if (state == 1 || state == 2) { _on = true; return false; }
            if ((state == 4 || state == 5) && _on) { _on = false; return true; }
            return false;
        }
    }
}

import { configChangeEmitter, configRead } from '../config.js';

configChangeEmitter.addEventListener('configChange', (e) => {
    if (e.detail.key === 'enableClock') {
        toggleClock(e.detail.value);
    }
});

let actualClock;
let clockInterval;

function toggleClock(value) {
    const existingClock = document.getElementById('tizentube-clock');
    if (value && existingClock) return;
    if (!value && existingClock) {
        // Stop the ticker too, otherwise every off/on toggle leaves another interval running.
        clearInterval(clockInterval);
        clockInterval = null;
        existingClock.remove();
        return;
    }
    if (!value && !existingClock) {
        return;
    } else {
        const clock = document.createElement('div');
 
        clock.id = 'tizentube-clock';
        clock.style.height = '45rem';
        clock.style.width = '80rem';
        clock.style.position = 'absolute';
        clock.style.top = '50%';
        clock.style.left = '50%';
        clock.style.marginTop = '-22.5rem';
        clock.style.marginLeft = '-40rem';

        actualClock = document.createElement('div');

        actualClock.style.position = 'absolute';
        actualClock.style.zIndex = '9999';
        actualClock.style.right = '5%';
        actualClock.style.top = '2%';
        actualClock.style.fontSize = '1.5em';
        clock.appendChild(actualClock);
        document.body.appendChild(clock);

        function updateClock() {
            const now = new Date();
            const is12HourFormat = configRead('isClock12HourFormat');
            const secondsEnabled = configRead('clockShowSeconds');
            const shouldHideWhenVideoPlaying = configRead('clockHideWhenVideoPlaying');
            const ytlrWatchDefault = document.querySelector('ytlr-watch-default');
            
            if (shouldHideWhenVideoPlaying) {
                if (ytlrWatchDefault && ytlrWatchDefault.getAttribute('hybridnavfocusable') === 'true')
                    actualClock.style.display = 'none';
                else actualClock.style.display = 'block';
            } else actualClock.style.display = 'block';

            let hours = now.getHours();
            if (is12HourFormat) {
                hours = hours % 12 || 12;
            }

            hours = hours.toString().padStart(2, '0');
            const minutes = now.getMinutes().toString().padStart(2, '0');
            const seconds = now.getSeconds().toString().padStart(2, '0');
            const text = `${hours}:${minutes}${secondsEnabled ? `:${seconds}` : ''}${is12HourFormat ? (now.getHours() >= 12 ? ' PM' : ' AM') : ''}`;
            // Only when it changed: every write makes the TV lay out the page again.
            if (actualClock.textContent !== text) actualClock.textContent = text;
            // Nudge the clock a few pixels each minute so a static clock does not burn an OLED.
            if (configRead('clockBurnInShift')) {
                const step = Math.floor(now.getTime() / 60000) % 5;
                actualClock.style.top = `${2 + step * 0.35}%`;
                actualClock.style.right = `${5 + (step % 3) * 0.5}%`;
            }
        }

        updateClock();
        clearInterval(clockInterval);
        clockInterval = setInterval(updateClock, 1000);
    }
}

// Injectors that run at document start execute this before <body> exists, and a throw here would stop every
// module imported after the clock from starting. toggleClock is idempotent, so a second call is harmless.
if (document.body) {
    toggleClock(configRead('enableClock'));
} else {
    document.addEventListener('DOMContentLoaded', () => toggleClock(configRead('enableClock')));
}

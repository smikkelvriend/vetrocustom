#!/usr/bin/env python3
"""Leest en meet de tv vanaf een computer op hetzelfde netwerk. Verandert niets aan de tv.

    python3 tv-meten.py <ip-adres van de tv>

Vraagt de tv om een koppelcode, dan staat die in de Vetro-app op de tv: typ hem hier in. Aan het eind meldt dit script zich
weer af. De uitvoer bevat versies, tijden, geheugen en aantallen; geen serienummer, netwerkadres, apps of kijkgedrag.
"""
import json
import re
import sys
import time
import urllib.error
import urllib.request

PORT = 8099
# Alleen deze velden komen in de uitvoer.
SHOW = [
    ('status', ['mode', 'app.version', 'self.node', 'agent.connected', 'rootCommands.lastTenMinutes', 'rootCommands.sinceStart', 'rootCommands.queued']),
    ('telemetry', ['loadavg', 'cpu_cores', 'cpu_freq_khz', 'cpu_gov', 'uptime_s', 'zram_mm_stat', 'meminfo']),
    ('screen', ['memory.availableMb', 'launcher.enabled', 'launcher.running', 'launcher.failures', 'launcher.hasError', 'input.connected']),
    ('dock', ['enabled', 'mode', 'failures', 'openAtPowerOn', 'closeIdleHome', 'idleHomeClears', 'idleHomeReturns', 'noMotion', 'fixTizenTube']),
    ('performance', ['on', 'status', 'closed', 'idleMinutes', 'lowMemoryMiB']),
    ('update', ['version', 'pending.version', 'canRollBack']),
    ('app-update', ['installed', 'packageVersion', 'applied.version', 'canGoBack']),
    ('tizentube-update', ['installed', 'packageVersion', 'applied.version', 'canGoBack']),
]
MEMORY = ('MemTotal', 'MemFree', 'MemAvailable', 'Cached', 'SwapTotal', 'SwapFree')


class Failed(Exception):
    def __init__(self, status, text):
        Exception.__init__(self, text)
        self.status = status


def ask(base, path, key=None, body=None, timeout=30):
    """(antwoord, milliseconden). Zonder proxy: de tv staat op het eigen netwerk."""
    headers = {'Authorization': 'Bearer ' + key} if key else {}
    data = None
    if body is not None:
        data = json.dumps(body).encode()
        headers['Content-Type'] = 'application/json'
    opener = urllib.request.build_opener(urllib.request.ProxyHandler({}))
    started = time.time()
    try:
        with opener.open(urllib.request.Request(base + path, data, headers), timeout=timeout) as answer:
            raw = answer.read()
    except urllib.error.HTTPError as error:
        try:
            text = json.loads(error.read().decode()).get('error')
        except (ValueError, AttributeError):
            text = None
        raise Failed(error.code, text or 'HTTP %d' % error.code)
    except (OSError, ValueError) as error:
        raise Failed(0, str(error))
    took = (time.time() - started) * 1000
    try:
        return json.loads(raw.decode()), took
    except ValueError:
        raise Failed(0, 'geen leesbaar antwoord')


def pair(base):
    waiting, _ = ask(base, '/auth/pair', body={'name': 'tv-meten'})
    print('Open Vetro op de tv. Daar staat nu een code van zes cijfers.', file=sys.stderr)
    for _ in range(3):
        print('Code: ', end='', file=sys.stderr, flush=True)
        try:
            return ask(base, '/auth/confirm', body={'id': waiting['id'], 'code': sys.stdin.readline().strip()})[0]['token']
        except Failed as error:
            print(error, file=sys.stderr)
            if error.status != 403:
                break
    raise Failed(401, 'niet gekoppeld')


def pick(answer, field):
    for part in field.split('.'):
        answer = answer.get(part) if isinstance(answer, dict) else None
    if field == 'meminfo' and answer:
        found = dict(re.findall(r'(\w+):\s+(\d+) kB', answer))
        return ', '.join('%s %d MB' % (k, int(found[k]) // 1024) for k in MEMORY if k in found)
    return answer


def main():
    if len(sys.argv) != 2 or not re.match(r'^\d{1,3}(\.\d{1,3}){3}(:\d+)?$', sys.argv[1]):
        sys.exit(__doc__)
    address = sys.argv[1]
    base = 'http://' + (address if ':' in address else '%s:%d' % (address, PORT))
    key = paired = None
    try:
        try:
            ask(base, '/status')
        except Failed as error:
            if error.status != 401:
                sys.exit('Vetro antwoordt niet op %s: %s' % (base, error))
            key = paired = pair(base)
        for route, fields in SHOW:
            times, answer = [], None
            try:
                for _ in range(3):
                    answer, took = ask(base, '/' + route, key)
                    times.append(took)
            except Failed as error:
                print('%s: MISLUKT, %s' % (route, error))
                continue
            print('%s: %s ms' % (route, ' / '.join('%d' % t for t in times)))
            for field in fields:
                value = pick(answer, field)
                if value is not None:
                    print('    %s = %s' % (field, value))
    except Failed as error:
        sys.exit(str(error))
    finally:
        if paired:
            try:
                ask(base, '/auth/signout', key, {})
            except Failed as error:
                print('Afmelden lukte niet (%s): haal "tv-meten" weg in het dashboard.' % error, file=sys.stderr)


if __name__ == '__main__':
    main()

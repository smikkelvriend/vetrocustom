# Following the official Vetro and Arn0

This repository is a custom build of [Vetro](https://github.com/andrearicci93/vetro) with
[Arn0 Launcher](https://github.com/NelsonEU/arn0-tv) in `arn0/`. `upstream.json` records which official
release each is based on. A daily scheduled check follows this procedure; it can also be done by hand.

## 1. Is there something new?

```sh
git ls-remote --tags https://github.com/andrearicci93/vetro | grep -o 'refs/tags/v[0-9.]*$' | sort -V | tail -1
git ls-remote https://github.com/NelsonEU/arn0-tv HEAD
```

New Vetro = a release tag `vX.Y.Z` newer than `upstream.json` → `vetro.tag` (only release tags, never `main` in between).
New Arn0 = a `HEAD` commit other than `arn0.commit`. Nothing new: stop, change nothing.
TizenTube (`tizentube/`, whoisjayd's maintained fork; `upstream.json` → `tizentube`) carries its own fixes and is not part of this check: it is only merged
by hand, when the owner asks for it.

## 2. Merge

Work on the default branch `claude/new-session-9kc512`.

- **Vetro:** `git remote add upstream https://github.com/andrearicci93/vetro; git fetch upstream --tags; git merge vX.Y.Z`.
- **Arn0:** clone NelsonEU/arn0-tv, `git diff <old commit> <new commit>` and apply that diff inside `arn0/` (`git apply --directory=arn0`). Its tests: `cd arn0 && npm test` if it has them.

When resolving conflicts, keep both sides. These are this fork's own and must stay:

| What | Where |
|---|---|
| Updates come from this repository, signed with this fork's key | `app/service/update-key.js` (never take upstream's), the update source in `app/service/main.js` (`smikkelvriend/vetrocustom/updates`), changelog links in `app/service/dashboard.js` |
| Open at power-on, Arn0 in front at standby | `app/service/dock.js`, `app/service/plugin-launcher.js`, `dock/src/Core/WakeWatch.cs`, `dock/src/Core/StandbyPark.cs`, `dock/src/Program.cs` (`--open-on-wake`, `--park-on-standby`) |
| The grouped dashboard | `app/service/dashboard-layout.js`, the `q-*` sections in `app/service/dashboard.js`. A new upstream setting gets a line in `dashboard-layout.js` (the test `dashboard-layout.test.cjs` names any that are missing) |
| Arn0 updates | `app/service/app-update.js`, `/app-update` in `app/service/main.js`, `arn0/` |
| Settings backup and report | `openAtPowerOn`, `parkAtStandby` in `settings-backup.js`, `diagnostic-report.js` |
| Release | `.github/workflows/release.yml`, `release/NOTES.md` (Dutch, for the owner) |

Version numbers (`app/config.xml`, `app/package.json`, `app/service/build-info.js`) conflict on every merge. New version =
the higher of upstream's version and this fork's version + 0.0.1 (e.g. fork 0.7.11 + upstream 0.7.5 → 0.7.12;
fork 0.7.12 + upstream 0.8.0 → 0.8.0). Keep upstream's `shell` number: if upstream raised it, the update cannot be installed
from the dashboard and the owner must reinstall the `.wgt` once with Apps2Samsung; say so in `release/NOTES.md`.

`app/native/dock/tvlauncher-dotnet.dll` always conflicts when both sides changed the dock: rebuild it from the merged source
(below), never pick a side.

## 3. Test (all must pass)

```sh
apt-get install -y sqlite3 zip dotnet-sdk-10.0      # if missing
(cd dock && dotnet run -c Release --project tests)
(cd dock && dotnet build -c Release Launcher.csproj "-p:PathMap=$PWD=/src/dock" && cp bin/Release/netcoreapp3.1/tvlauncher-dotnet.dll ../app/native/dock/)
(cd app && npm test)
node rooting/tests/run.cjs
python3 .github/scripts/test_parse_log.py
python3 .github/scripts/audit_release.py
```

Fix what fails in the merged code. Never skip, delete or weaken a test to make it pass.

## 4. Publish

1. Add a `## X.Y.Z (custom, smikkelvriend/vetrocustom)` entry on top of `CHANGELOG.md`, mark upstream's merged sections
   `(official Vetro)`, and a Dutch "Nieuw in X.Y.Z" section on top of `release/NOTES.md`.
2. Update `upstream.json`, commit, push to `claude/new-session-9kc512`.
3. Start the release (it runs the tests again, builds both packages, signs the updates with the `VETRO_UPDATE_KEY`
   secret, publishes the GitHub release and the `updates` branch):
   ```sh
   gh api -X POST repos/smikkelvriend/vetrocustom/actions/workflows/release.yml/dispatches \
     -f ref=claude/new-session-9kc512 -f 'inputs[tag]=custom-X.Y.Z'
   ```
4. Check that `https://raw.githubusercontent.com/smikkelvriend/vetrocustom/updates/update-index.json` names X.Y.Z.
   The TV then finds it under *System & maintenance → Software update* (and Arn0 under *Arn0 Launcher*).

If a merge cannot be made to pass the tests, publish nothing: leave the work on a branch `upstream-vX.Y.Z` and report.

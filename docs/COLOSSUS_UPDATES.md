# Updating Colossus from inside the app

Settings → About & updates → **Check for updates** asks GitHub for this repository's latest release,
shows what changed, downloads the APK, checks it against its SHA-256 and opens Android's installer.
The first time, Android asks to allow Colossus to install apps. The workouts stay.

## Only what changed is downloaded

Nearly all of the APK is exercise animations, the same in every release. From Colossus 3 on, a release
also carries `Colossus-N.apk.recipe` (`scripts/android/apk-recipe.mjs`, about 0.6 MB): where the data of
each file sits in the APK, and all the bytes in between. The app copies what it has from its own
installed APK, fetches the rest from the release's APK by range (`ApkPatch.java`), and checks the result
against the same SHA-256. It works from any version, also from a build that was never released. From
release 1 to release 2 it would have been 14 MB instead of 227. If anything goes wrong, the whole APK
comes down as before. The updater in releases 1 and 2 does not know recipes yet: their next update is a
whole download.

No GitHub token: the repository is public, so its releases are too.

## What it means for the network

Only the `personal` build has the updater. It is openGym Offline in everything else:

- GitHub hears from the app when **Check for updates** or the update is tapped, never by itself. It
  sees what any website sees (the address of the connection, the app's version), and no training data.
- The page cannot reach the network at all (`PageNetworkPlugin`). Only native code can, and the parts
  that would use it (sync, Coach, webhooks...) are hidden, as in the offline build.
- openGym Offline is guaranteed by Android, as it has no internet permission. This build has the
  permission, so here it is the code that keeps to it. Settings → Network log lists every request.

## Making a release

Public releases were chosen on 2026-12-23. Each carries NOTICE.md and LICENSE: the exercise animations
are licensed, not free.

Run the **Tests** workflow by hand on the branch, with the next number and what changed as `- ` lines:

```bash
gh api -X POST repos/evernerve/Colossus/actions/workflows/test.yml/dispatches -f ref=<branch> \
  -f 'inputs[release]=3' -f 'inputs[notes]=- Faster tab switching'
```

When every test has passed, `colossus-release.yml` builds the `personal` debug APK, checks it
(`scripts/android/check-personal.sh`) and publishes it as Colossus 3.

- The number is Colossus's version: the app shows v3, the file is `Colossus-3.apk`. openGym's version
  it is built on stays in `frontend/package.json` and in the release's text. Release 1 and
  the first release 2, replaced on 2026-12-28, still showed both (1.4.7+2).
- Replacing a release under its own number: delete it on GitHub, then publish that number again. A
  phone that has it is not offered the new one; there the APK is installed by hand, over the app.
- The tag is `colossus-3.0.0-3`. Keep that shape: the updater in the installed apps takes no other tag
  for an update, and reads only the last number.
- The number must go up. The version code is 100000 + the number, and Android refuses a lower one: the
  `opengym-offline-debug-apk` of the Tests workflow (20059) no longer installs over a release.
- Always the committed `debug.keystore` and the package `com.evernerve.colossus.offline.test`, which
  nobody sees: the app is called Colossus. With another key or package Android will not update the
  app that holds the workouts.

## Trying a build without a release

Run the **Tests** workflow by hand without a number and download its `colossus-apk` (kept 7 days, a zip
with the APK in it). It carries the last release's number, so it installs over that release and over
older builds, keeps the workouts, and the next release installs over it. The app shows that release's
version and finds nothing newer until the next one is out.

# Sunder — desktop launcher

An installable Windows build of Sunder with a launcher that checks GitHub for new versions, downloads them in the background, and installs them on restart.

```
main.js                       desktop shell: launcher window, game window, auto-updater
preload.js                    safe bridge between the launcher page and the shell
launcher/index.html           launcher screen (Play button, update progress, patch notes)
game/index.html               the game itself
build/icon.png                app icon
.github/workflows/release.yml builds and publishes installers when you push a version tag
```

## One-time setup

1. Install **Node.js LTS** from nodejs.org and **Git** from git-scm.com.
2. On GitHub, create a repository named **Sunder** under **SmoughTech**. It must be **public**: installed launchers download updates from its Releases without signing in.
3. Open a terminal in this folder and push it:

   ```
   git init
   git add .
   git commit -m "Sunder 0.1.0"
   git branch -M main
   git remote add origin https://github.com/SmoughTech/Sunder.git
   git push -u origin main
   ```

## Try it locally

```
npm install
npm start
```

`npm start` runs the launcher straight from the source. It skips the update check, which only happens in the installed game.

To build the installer on your own machine, run `npm run dist`. It ends up at `dist/Sunder-Setup-0.1.0.exe`.

## Publishing a release (players get it automatically)

1. Change `"version"` in `package.json`, for example from `0.1.0` to `0.1.1`. Also add a line to `LOCAL_NOTES` in `launcher/index.html` if you like.
2. Commit, then tag with the **same** version number, prefixed with `v`:

   ```
   git commit -am "v0.1.1"
   git tag v0.1.1
   git push --follow-tags
   ```

3. GitHub Actions (the **Actions** tab) builds the Windows installer and creates the release. It takes about five minutes.
4. Optional: edit the release text on GitHub. The launcher shows it as patch notes.

The next time anyone opens the launcher, it finds the new version, downloads it with a progress bar, and offers **Restart & update**. If a player ignores that, the update installs the next time they quit.

**Give people this link to install:** `https://github.com/SmoughTech/Sunder/releases/latest`. They download `Sunder-Setup-x.y.z.exe`.

## Things to know

- **"Windows protected your PC" warning:** the installer isn't code-signed, so SmartScreen warns on first run. Players click **More info → Run anyway**. Buying a code-signing certificate removes this; electron-builder picks it up from the `CSC_LINK` and `CSC_KEY_PASSWORD` secrets.
- **The tag and version must match.** Releases are published under `v` + the `package.json` version. Pushing tag `v0.2.0` while the file still says `0.1.9` publishes the wrong number.
- **Mac and Linux:** Linux AppImage builds work. Uncomment the Linux job in the workflow, or run `npm run dist:all`. Mac auto-update requires a paid Apple developer account for signing, so it's left out for now.
- **Controls in the game window:** F11 toggles fullscreen. Ctrl+Shift+I opens developer tools if something breaks. Closing the game window returns to the launcher.

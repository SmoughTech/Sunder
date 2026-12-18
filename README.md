# Sunder — desktop launcher

An installable Windows build of Sunder with a launcher that checks GitHub for new versions, downloads them in the background, and installs them on restart.

```
main.js                       desktop shell: launcher, game window, auto-updater, local hosting
preload.js                    safe bridge between the launcher page and the shell
launcher/index.html           launcher screen (Host & Play, Join, update progress, patch notes)
game/index.html               the game client (built from client/ — don't edit by hand)
client/                       game client sources; run `npm run build:client` after editing
shared/shared.js              rules shared by server and client (items, recipes, world generation)
server/server.js              authoritative multiplayer server (also runs inside the launcher)
server/Dockerfile             container image for a rented server
build/icon.png                app icon
.github/workflows/release.yml builds and publishes installers when the version changes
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
2. Commit and push to `main`:

   ```
   git commit -am "v0.1.1"
   git push
   ```

3. GitHub Actions (the **Actions** tab) sees the new version number, builds the Windows installer, and creates release `v0.1.1`. It takes about five minutes. A push that doesn't change the version doesn't release anything.
4. Optional: edit the release text on GitHub. The launcher shows it as patch notes.

The next time anyone opens the launcher, it finds the new version, downloads it with a progress bar, and offers **Restart & update**. If a player ignores that, the update installs the next time they quit.

**Give people this link to install:** `https://github.com/SmoughTech/Sunder/releases/latest`. They download `Sunder-Setup-x.y.z.exe`.

## Playing together

- **Host & Play** starts a world on your computer and joins it. The world is saved in your user data folder, so it's still there next time.
- Friends **on the same network** type the address the launcher shows (for example `ws://192.168.1.20:7777`) into **Server to join** and click **Join**.
- Friends **over the internet** need either port 7777 forwarded on your router to your PC, or a rented server (below).
- Debug console: press `~` in game and enter `7771`, then `help`.

## Running a dedicated server

On any Linux server with Docker installed:

```
git clone https://github.com/SmoughTech/Sunder.git && cd Sunder
docker build -f server/Dockerfile -t sunder-server .
docker run -d --name sunder -p 7777:7777 -v sunder-data:/data \
  -e SUNDER_ADMIN_CODE=7771 -e SERVER_NAME="Sunder" --restart unless-stopped sunder-server
```

Players join with `ws://YOUR_SERVER_IP:7777`. Open port 7777 (TCP) in the provider's firewall. Change `SUNDER_ADMIN_CODE` to keep strangers out of the debug console. Without Docker, run `cd server && npm install && node server.js`.

## Things to know

- **"Windows protected your PC" warning:** the installer isn't code-signed, so SmartScreen warns on first run. Players click **More info → Run anyway**. Buying a code-signing certificate removes this; electron-builder picks it up from the `CSC_LINK` and `CSC_KEY_PASSWORD` secrets.
- **Never reuse a version number.** If `v0.1.1` already exists, the workflow skips the build. Bump the number for every release.
- **Mac and Linux:** Linux AppImage builds work. Uncomment the Linux job in the workflow, or run `npm run dist:all`. Mac auto-update requires a paid Apple developer account for signing, so it's left out for now.
- **Controls in the game window:** F11 toggles fullscreen. Ctrl+Shift+I opens developer tools if something breaks. Closing the game window returns to the launcher.

## Expansion layers (0.100.0)

The game in `server/`, `shared/` and `client/` is extended by the layers in `Local/` (with art sources in `Studio/`, `Djinn/`, `Frogman/` and `Underworld/`):

- **Server:** `server/live.js` is the live entry (`npm run server`, and the Docker image's command). It loads `server/server.js` through `Local/Races/server.cjs`, which applies the new races, Ascension (Galaxy, magic, cards), mine workings and roads in memory. Each patch is anchored to exact source text and refuses to start if `server.js` has changed under it.
- **Client:** `sh client/build.sh` runs `Local/Ascension/build.cjs`, which builds `game/index.html` with the shared rules, the new UI and the display layers (character models, environment, lighting, workings) baked in, and adds the character model picker to `launcher/index.html`.
- **Wipe:** `server/live.js` moves the existing world aside once per `WIPE` id and starts a new one. Change the id to wipe again.
- **Checks:** `node checks/cards.cjs`, `cards-hero.cjs`, `galaxy.cjs`, `galaxy-host.cjs`, `magic.cjs`.
- **Local play:** `npx electron Local` starts a private world on 127.0.0.1 with its data in `SunderData/`.

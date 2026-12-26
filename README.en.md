# Responsive_Liko

[中文](README.md) | **English**

A standalone plugin for Bondage Club (BC). Its settings page is a DOM overlay on the game's 2000×1000 canvas, scaled to the canvas size, with the exit button fixed at `(1815,75,90,90)`.

Repository: <https://github.com/awdrrawd/BC-Responsive>. Source, build scripts and loaders live in the repository root; `TEMP/` holds local reference files and is neither built nor tracked.

`dist/` is build output and is **not committed**: `main.js` (a tiny entry point that prevents duplicate loading) and `app-<hash>.js` (the actual code) are built by GitHub Actions and deployed to Pages whenever `main` changes.

## Installation

- **Release**: install `loader.user.js` from the repository root (or <https://awdrrawd.github.io/BC-Responsive/loader.user.js>; `@updateURL` is set). It loads `https://awdrrawd.github.io/BC-Responsive/dist/main.js` from GitHub Pages with a timestamp to avoid stale caches, and retries once on failure.
- **Other plugin managers**: load that `main.js` directly (a plain `<script>` works; it loads `app-<hash>.js` from the same directory). `dist/` is not in the repository, so there is no jsDelivr `gh/...@main/dist` URL.
- **Local build**: see [Local testing](#local-testing). Do not run it alongside the release build.

### Bookmarklet

Create a bookmark and paste the whole line below into its URL field. Click it once BC is open (click again after a reload).

```javascript
javascript:(function(){var s=document.createElement('script');s.src='https://awdrrawd.github.io/BC-Responsive/dist/main.js?v='+Date.now();document.head.appendChild(s);})();
```

### Browser console

In BC, press F12 → Console and paste the code below.

```javascript
(function () {
  const s = document.createElement('script');
  s.src = 'https://awdrrawd.github.io/BC-Responsive/dist/main.js?v=' + Date.now();
  document.head.appendChild(s);
})();
```

After loading, open **Responsive_Liko** in the game preferences. New installs are disabled: import or create a persona first, then enable. Disable the old Responsive plugin first so two reply engines do not both send messages.

ModSDK is not bundled. The plugin uses the copy BC loads itself, `Scripts/lib/bcmodsdk.min.js` (`window.bcModSdk`, 1.2.0). If the plugin runs before it, it waits for the SDK before starting.

Use `window.Liko?.Responsive_Liko?.getState()` to confirm initialization. `window.Liko.Responsive_LikoLoader` reports download status; duplicate loads are blocked and load failures are logged to the console.

## Automation

- **Pages deployment** (`.github/workflows/static.yml`): on every push to `main`, checks the shared i18n copy and formatting, runs tests, builds, and publishes `dist/` (under the site's `dist/` path, which installed loaders read), `loader.user.js`, `licenses/` and `assets/`.
- **PR checks** (`.github/workflows/checks.yml`): rejects committed `dist/`, runs the same checks and comments the bundle size difference on the PR (`scripts/bundle-size.mjs`).
- **Shared i18n sync** (`.github/workflows/sync-i18n.yml`, `scripts/sync-i18n.mjs`): `src/core/i18n-engine.js` is a copy of the engine shared from liko-Plugin-Repository; do not edit it by hand. Its source and SHA-256 are recorded in `scripts/i18n-source.json`. It is downloaded only when run manually (`workflow_dispatch` or `npm run sync:i18n`); a difference opens a PR for manual review.
- **Dependabot** (`.github/dependabot.yml`): weekly npm and GitHub Actions updates, proposed once a release is 7 days old (security updates are immediate).
- **BC hook check** (`.github/workflows/bc-compat.yml`, `scripts/check-bc-compat.mjs`): every week, compares the BC functions hooked through ModSDK with `scripts/bc-compat-baseline.json`. Differences open or update a `bc-compat` issue, which closes once they disappear; it never blocks a PR or deployment. After confirming the hooks still work, rewrite the baseline with `--update`.
- **Repository rule tests** (`tests/repo.test.js`): the workflow publish path must match the loader's request path, and dependency licences must ship with the site.

## Features

- Switches for the whole plugin, reactions, expressions, mouth animation, interruption and BCX preflight. Disabling cancels scheduled work and temporary animations.
- Multiple personas: add, switch, rename, Base64 import/export. Data is stored in `ExtensionSettings.Responsive_Liko`.
- Five trigger types: interaction, orgasm, flavour (arousal), room event and speech habit.
- The activity list comes from the activities registered in the game, with names from BC's dictionaries (falling back to the raw ID).
- Activity search follows AEE's `searchText.ts`: NFKC, case and Traditional/Simplified Chinese folding, substring match first, then ordered fuzzy match. The character table is `src/integrations/action-variants.json`.
- One random choice is picked from all matching responses. Each rule may mark one main response, which runs first, followed 50 ms later by another choice from the same rule.
- Speech habits insert phrases into your own messages at four strengths with a 0–100% trigger chance. The draft is restored if BC blocks the message.
- Special animations alternate ears (HairAccessory2), tail (TailStraps) and wings (Wings) between states A and B, editable through the wardrobe. Items return to their original state when the animation ends or is cancelled.
- Imported JSON may contain timed expressions and multi-step responses. Editing a multi-step response in the settings page changes the first step and keeps the rest.
- Replies to the same person share a 300 ms cooldown; visitor welcomes have a 15 s cooldown per person. Automatic activities are tagged so that other copies of this plugin do not reply to them.
- Mouth animation is local only. Expression steps are synchronized, restored when they expire, and yield to HSC; with an LCE/WCE animation engine active they are handed to that engine.
- Built-in languages: EN, TW, CN, DE, FR, RU, UA (`Translation/`).

## Importing old personas

Settings home → Import → paste → Save. Imported personas are added without overwriting; a repeated name gets a numeric suffix.

- `BCResponsive-master` LZString/Base64 personas and V2 personalities containers.
- This version's Base64 export, or its raw JSON.
- `Responsive-main` `ResponsesModule`, `{name,data:{ResponsesModule}}` and mainResponses JSON.
- Unknown activity IDs are kept and match once the providing mod is loaded.
- Blacklists missing from old exports cannot be recovered. Unrecognized or damaged data is rejected without changing settings.
- Global enable state and V1 whole-profile settings are not imported.

## Combined responses

The settings editor creates one step per response. Multiple steps or timed expressions can be written as persona JSON and added with Import (there is no JSON editor in the settings page).

This persona has one rule that greets and hugs a visitor. `Hug` and the body part must exist in the current game's activity list; availability is checked again before running.

```json
{
  "name": "Welcome persona",
  "rules": [
    {
      "id": "welcome-friend",
      "name": "Welcome a friend",
      "enabled": true,
      "trigger": { "kind": "event", "event": "visitor" },
      "delayMs": 5000,
      "choices": [
        {
          "id": "hello-hug",
          "steps": [
            { "type": "chat", "text": "Welcome, {other}!" },
            { "type": "activity", "activity": "Hug", "group": "ItemArms" }
          ]
        }
      ]
    }
  ]
}
```

Timed expression step: `{"type":"expression","group":"Mouth","value":"Smile","durationMs":2000}`. Only expressions the worn item supports are accepted.

## Public API and LCE

`window.Liko.Responsive_Liko`:

- `getState()`: apiVersion, version, ready, enabled, activePersona, desired, capabilities, scope.
- `isActive('mouth' | 'expressions')`: whether the capability is currently owned.
- `subscribe(callback)`: sends a snapshot immediately and on every change; returns an unsubscribe function.
- `registerConsumer(name, handler)`: ownership negotiation. The handler receives `desired`, stops its competing writer synchronously and returns true. Do not call `refresh` inside it.
- `refresh()`: renegotiate.
- `stop()`: stop for this page load.
- `lastDiagnostic`: the latest skip or error reason.
- The browser event `Responsive_Liko:state` helps late-loading plugins discover the API.

BC-LCE ships a receiver that registers as `'LCE'`. That consumer is only asked to yield mouth animation; expressions are managed by each side, and the settings page warns when both are on.

## Limits

BCX preflight is a conservative block, not a complete sentence validator, and it never changes BCX rules. There is no targeted (both-parties-only) welcome: text replies are public. Members already in a room you enter are not treated as visitors.

Keep your original persona as a backup and try it in a suitable test room first. Automated tests and the preview do not prove compatibility with live BC or every third-party plugin.

## Documents

These are in Chinese: [architecture review](docs/architecture-review.md), [interactive architecture map](docs/responsive-architecture.html), [code health log](docs/code-health.md), [try / catch audit](docs/try-catch-audit.md).

## Licence

MIT. The build includes LZString 1.5.0 (Pieroxy, MIT); see `licenses/`. ModSDK is provided by BC and is only a development dependency for tests and the offline preview.

## Local testing

Requires Node.js 22 or later (CI uses Node 24). Run all commands from the repository root.

### 1. Install and run automated tests

```sh
npm ci --ignore-scripts                 # install from package-lock.json
npm test                                # all tests
node --test tests/engine.test.js        # one test file
npm run build                           # build dist/ (not committed)
npm run check                           # format:check + test + build, run before pushing
npm run format                          # auto-format
```

### 2. Offline preview (no game needed)

```sh
npm run dev
```

Open <http://127.0.0.1:5175>. It is a mock of the BC API that never connects to or messages the game. Sources are watched and rebuilt, so just reload after saving. On Windows you can run `run_dev.bat`.

Running it again for the same checkout reuses the existing server. If another program holds the port, stop it with Ctrl+C first.

### 3. Test inside the game

1. Keep `npm run dev` running.
2. Disable the release loader and install `loader.local.user.js` in your userscript manager.
3. Reload BC; the plugin loads from `http://127.0.0.1:5175/main.js`. Allow local network access if the browser asks.
4. Verify in a suitable test room, and export your persona as a backup first.

### 4. Other checks

```sh
npm run check:i18n     # shared i18n copy matches its record
npm run docs:check     # doc links and architecture map (warnings only)
npm run docs:map       # update the map after adding, removing or moving files
```

To check whether hooked BC functions changed (needs the BC source):

```sh
git clone --depth 1 --branch bondageclub https://github.com/awdrrawd/Bondage-College-Mirror.git ../bc-source
npm run check:bc -- --bc-dir ../bc-source
```

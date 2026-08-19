# Themes

Quilt Live ships with a single dark theme (the default). The CSS is in
`index.html` (look for `:root { --bg: ... }` at the top of the
`<style>` block).

## Using a theme

1. Open `dist/quilt-live.html` in a text editor.
2. Find the `<style>` block.
3. Edit the variables in `:root`.
4. Save the file.
5. Open it in a browser.

Or, more pragmatically: change the colors in the running app's
DevTools (they're CSS custom properties), then download the .html.
The downloaded file will have your theme baked in.

## Variables

| Variable        | Default  | What it controls               |
| --------------- | -------- | ------------------------------ |
| `--bg`          | `#0d0f12` | App background                  |
| `--bg-2`        | `#14171c` | Sidebar / status bar            |
| `--bg-3`        | `#1c2027` | Buttons, inputs                 |
| `--fg`          | `#e6e6e6` | Default text                    |
| `--fg-dim`      | `#8a8f99` | Muted text                      |
| `--border`      | `#2a2f37` | Borders                         |
| `--accent`      | `#4ea1ff` | Selection, primary button       |
| `--accent-2`    | `#67e8f9` | Secondary accent                |
| `--ok`          | `#4ade80` | Success status                  |
| `--warn`        | `#facc15` | Warning / stale status          |
| `--err`         | `#ef4444` | Error status                    |
| `--value`       | `#4ea1ff` | Value cell kind color           |
| `--formula`     | `#4ade80` | Formula cell kind color         |
| `--program`     | `#c084fc` | Program cell kind color         |
| `--sensor`      | `#67e8f9` | Sensor cell kind color          |
| `--listener`    | `#f87171` | Listener cell kind color        |
| `--router`      | `#c084fc` | Router cell kind color          |
| `--io`          | `#facc15` | IO cell kind color              |

## Adding a theme

Want to ship a theme? Add a CSS file that overrides `:root` with
your color palette. Then add a `<link>` to the file in the
`<head>` of `index.html`. Run `node build.js`. Submit a PR.

## Examples

### Light theme

```css
:root {
  --bg: #ffffff;
  --bg-2: #f6f7f9;
  --bg-3: #eef0f3;
  --fg: #1a1a1a;
  --fg-dim: #6b7280;
  --border: #d1d5db;
  --accent: #2563eb;
  --accent-2: #0891b2;
  --ok: #16a34a;
  --warn: #ca8a04;
  --err: #dc2626;
  /* …kind colors stay the same… */
}
```

### Solarized dark

```css
:root {
  --bg: #002b36;
  --bg-2: #073642;
  --bg-3: #586e75;
  --fg: #93a1a1;
  --fg-dim: #657b83;
  --border: #586e75;
  --accent: #268bd2;
  --accent-2: #2aa198;
  --ok: #859900;
  --warn: #b58900;
  --err: #dc322f;
}
```

### Solarized light

```css
:root {
  --bg: #fdf6e3;
  --bg-2: #eee8d5;
  --bg-3: #ddd6c1;
  --fg: #586e75;
  --fg-dim: #93a1a1;
  --border: #d1cdb6;
  --accent: #268bd2;
  --accent-2: #2aa198;
  --ok: #859900;
  --warn: #b58900;
  --err: #dc322f;
}
```

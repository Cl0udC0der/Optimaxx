# Optimaxx — Design System

Living document. This is the source of truth for visual decisions; update it whenever a decision changes.
Status markers: **[decided]** · **[tentative]** (to confirm while prototyping) · **[open]**.

## 1. Direction

- **[decided]** Colour scheme follows **GitHub Dark** (Primer dark palette).
- **[decided]** Minimal, and close to an **analog / old computer interface** look: flat, crisp, functional.
  Think terminal and early workstation UIs, not glossy modern dashboards.
- **[decided]** Dark theme only for v1.

### Principles

1. **Flat.** No gradients, glassmorphism, blur or soft drop shadows.
2. **Crisp lines.** 1px solid borders define surfaces. Corners are small or square.
3. **Monospace everywhere.** Text and digits sit on a fixed character grid. Numbers use tabular figures so timers never jitter.
4. **Quiet by default, loud when it matters.** Mostly greys. Colour is reserved for state: running, done, warning, danger.
5. **Instant, mechanical motion.** Short, linear or stepped transitions; nothing bouncy or springy.
6. **Restrained retro.** No CRT effects (scanlines, glow, phosphor tint, blinking cursors) in the core UI.
7. **Decorative visuals use dithering or ASCII art.** Any richer look, such as a background pattern, an empty-state illustration or a focus-mode backdrop, is made from ordered/Bayer dithering or ASCII art in palette colours. Never photos, gradients or blurred shapes.

## 2. Colour tokens (GitHub Dark)

Use these tokens in code (CSS custom properties) and never raw hex values in components.

### Surfaces

| Token               | Hex       | Use                                        |
| ------------------- | --------- | ------------------------------------------ |
| `--bg-inset`        | `#010409` | Page background behind the grid, dock base |
| `--bg-default`      | `#0d1117` | App canvas                                 |
| `--bg-subtle`       | `#161b22` | Tiles / cards                              |
| `--bg-muted`        | `#21262d` | Hover, pressed, input fields, ring track   |
| `--border-default`  | `#30363d` | Tile borders, dividers                     |
| `--border-muted`    | `#21262d` | Subtle separators inside tiles             |

### Text

| Token          | Hex       | Use                                    |
| -------------- | --------- | -------------------------------------- |
| `--fg-default` | `#e6edf3` | Primary text, timer digits             |
| `--fg-muted`   | `#7d8590` | Labels, secondary info, idle icons     |
| `--fg-subtle`  | `#6e7681` | Disabled controls (e.g. idle reset)    |

### State / accent

| Token            | Hex       | Use                                                  |
| ---------------- | --------- | ---------------------------------------------------- |
| `--accent-fg`    | `#58a6ff` | Interactive accent: play button, active dock icon, keyboard focus outline |
| `--accent-emph`  | `#1f6feb` | Pressed / emphasised accent                          |
| `--success-fg`   | `#3fb950` | Running timer ring, habit done, completed phase      |
| `--success-emph` | `#238636` | Success buttons/fills                                |
| `--attention-fg` | `#d29922` | Break phases, warnings, timer about to end           |
| `--danger-fg`    | `#f85149` | Delete (edit-mode ✕), errors                         |
| `--done-fg`      | `#a371f7` | Spare accent (e.g. long break) **[tentative]**       |

### Contribution graph (GitHub Dark scale)

| Level | Hex       | Meaning (share of scheduled habits done) |
| ----- | --------- | ---------------------------------------- |
| 0     | `#161b22` | 0% / nothing scheduled                   |
| 1     | `#0e4429` | 1–24%                                    |
| 2     | `#006d32` | 25–49%                                   |
| 3     | `#26a641` | 50–74%                                   |
| 4     | `#39d353` | 75–100%                                  |

Level thresholds **[tentative]**. Level 0 is the same colour as a tile, so every cell also gets a thin `--border-default` outline.

## 3. Typography

- **[decided]** Monospace for all UI text.
- **[decided]** Font family: `"IBM Plex Mono", ui-monospace, "Cascadia Mono", Consolas, monospace`. Self-hosted with the app so it works offline.
- **[decided]** `font-variant-numeric: tabular-nums` on every number.
- Scale **[tentative]**: 12 / 14 / 16 / 20 px for UI. Timer digits scale with tile size (clamp-based), light weight.
- Tile titles in regular weight, optionally uppercase with letter spacing, terminal-label style.

## 4. Shape and surfaces

- **[decided]** Tiles: `--bg-subtle` fill + 1px `--border-default` border. This merges the outlined sketches with the filled Clock cards.
- **[tentative]** Corner radius: 2–4px (close to square).
- **[decided]** No shadows. Elevation is shown with border colour and background step only.
- Grid gap **[tentative]**: 8px. Page padding 16px.

## 5. Layout

- **[decided]** Primary grid: **2 rows × 3 columns** per screen (desktop / landscape first).
- **[decided]** Timer tiles snap to whole blocks, 1×1 up to 2×3 (rows × columns), and keep fixed positions. Gaps stay open until something fills them.
- **[decided]** Timer page grows by extra rows and scrolls. The homepage layout is fixed in v1.
- **[decided]** Phones: a single stacked column in the same order, with the dock fixed at the bottom.

### Homepage (v1, fixed)

- Row 1: Tasks (1×1) · Habits (1×1) · Clock + Calendar / Upcoming (1×1)
- Row 2: Contribution Graph (1×3)

Reference: `References/Homepage.png`.

### Timer page

Independent timer tiles of different sizes. Reference: `References/Timerpage.png`; card anatomy from `References/Clock.png`.

## 6. Components

### Dock

- **[decided]** A small bar at the bottom. The four icons are always visible: small when docked, larger when the pointer nears the bottom edge or an icon has keyboard focus, then small again after a short delay. Always large on touch devices.
- Icons, left to right: Statistics · Home · Timer · **+**. The same four on every page; no edit/pencil button.
- Active page icon in `--accent-fg`; others in `--fg-muted`.
- **+** does nothing on the homepage in v1; on the Timer page it opens a small menu above the icon (timer, screen, screen copy).
- Line icons, 1.5–2px stroke, matching the sketch.

### Screen bar (Timer page)

- A 48px row above the grid: previous button at the left edge, title and marks in the centre, next button at the right edge. Equal side columns keep all three in place whatever the names' lengths.
- Prev/next are 40px tall (44px arrow-only on phones) and carry the neighbour's name, so you know where you're going.
- Marks are 6px squares. The open screen's is 18px wide; `--success-fg` means a timer is running there.
- The new screen slides in 32px from the side you're heading towards, 120ms in 4 steps. Off with reduced motion.
- The title edits in place. "delete screen" replaces the marks while editing, in `--danger-fg`.
- With one screen there are no buttons or marks. The bar is hidden in the focus view.
- An empty screen offers an "Add a timer" button in the middle.

### Timer tile

- Header: name (top left); focus/expand icon (top right).
- Body: circular ring around large monospace digits (`hh:mm:ss`).
  - Ring track `--bg-muted`. Remaining time drawn in `--success-fg` (countdown and focus) or `--attention-fg` (break).
  - **[decided]** Analog dial: 60 minor and 12 major tick marks around the ring in `--border-default`, like a stopwatch bezel. Remaining time is a solid arc.
- Footer controls: round play/pause (accent), reset (disabled `--fg-subtle` until the timer has run).
- Pomodoro mode adds a phase label (Focus / Short break / Long break) and 4 cycle-progress dots.
- **[decided]** Editing: clicking anywhere on a tile outside its buttons opens that tile's edit panel (time picker, name, mode, repeat, habit link). Delete lives in the edit panel as a `--danger-fg` action. There is no page-level edit mode.
- **[decided]** Resizing: edges and corners are draggable with resize cursors (rules in `PRD.md` §6.2). The hint is a 2px outline filled with a sparse dither (2px dots on an 8px grid, so the timer stays readable), in `--accent-fg`, or `--attention-fg` when a neighbour or the grid limit blocks it. The tile changes only on release.
- Header icons in v1: focus/expand only. Resizing is done on the edges, and deleting in the edit panel. Keep-on-top is hidden until it's built.

### Habits tile

- One row per habit. Tap to check (binary) or +1 (count, shown as `n/target`).
- Done state in `--success-fg`. A "manage" button opens the create/edit/archive panel.

### Tasks tile

- Add-input at the top; checklist rows with optional due date in `--fg-muted`.

## 7. Motion

- **[decided]** Minimal and mechanical. Durations ≤150ms, linear or `steps()`.
- Respect `prefers-reduced-motion`: no animation beyond state changes.

## 8. Open items

- Type scale (prototyping).
- Dithered backdrop in the timer focus view: on trial. Bayer 8×8, 4px dots, fading up from the bottom; `--bg-muted` idle, `--graph-1` running, `--border-default` on a break.
- Empty space in wide timer tiles: left empty for now.

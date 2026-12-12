# 出图 / Clean figure export

`jiangshan.py --out` (the upstream agent helper) captures the **whole application**:
navigation bar, timeline, and the 史志 chronicle pane. The export added here renders a
**print plate** instead — historical territory + modern province boundaries, English
lettering, no side pane — in a reproducible size.

Two entry points share the same layout:

1. **In the atlas:** the **出图 / Export** button in the toolbar. Choose a year, layers,
   output size and title, then preview or download a 2× PNG.
2. **Command line:** `scripts/export_figure.py`, for archival sizes and batch work.

---

## 1. The requested figure (Western Han, 108 BCE)

The delivered files were produced with:

```bash
python scripts/export_figure.py \
  --year -108 \
  --layers polities,provinces,terrain \
  --lang en \
  --only-main --hide-hydro-labels \
  --width 3600 --height 2400 \
  --out exports/western-han-108bce-modern-china-capitals-3600.png
```

- **Time:** 108 BCE (西汉武帝元封三年; the 108 BCE snapshot `s_xihan_b3`)
- **Layers:** historical territory (`polities`), modern province boundaries
  (`provinces`), terrain relief (`terrain`)
- **Only the Han:** surrounding/rival polities, their labels, and modern
  neighbour-country outlines are hidden (`--only-main`)
- **No river names:** all river/lake/range labels are hidden while the
  hydrography itself remains (`--hide-hydro-labels`)
- **Capitals:** Chang'an (Western Han capital) and Beijing (PRC capital) are
  marked with stars and two-line labels
- **Text:** English (`lang=en`)
- **Side pane:** hidden (`?export=1` removes the 史志 pane, navigation and timeline)
- **Title:** “Western Han and Modern China”
- **Subtitle:** “Territorial comparison, 108 BCE · Historical territory over the
  provincial boundaries of the People's Republic of China”

The same command with `--width 2400 --height 1600` produces the smaller web/ebook
file. Drop `--only-main` / `--hide-hydro-labels` to restore the surrounding
polities and river names. Capitals are on by default; pass `--no-capitals` to
omit them.

---

## 2. In-app dialog

Open the atlas normally, click **出图 / Export** in the top toolbar, and set:

| Field | Meaning |
| :-- | :-- |
| **Year / 年份** | Any year in the atlas range (-403 to 2026); negative values are BCE |
| **Layers / 图层** | `polities` = 历史疆域, `provinces` = 现代省界, plus terrain, prefectures, places, passes, events, province names |
| **Annotations / 标注** | `Main polity only` hides surrounding/rival polities; `River names` toggles river/lake labels; `Capitals` marks the historical capital and Beijing |
| **Output / 输出** | 2400×1600, 3200×2000 or 3600×2400 PNG (2× device pixels) |
| **Title / 标题** | Figure title; auto-filled from the dynasty and updated when the year changes |

**Preview** opens the plate in a new window. **Download PNG** opens the same plate and
automatically saves a PNG rendered by the in-page canvas compositor. The download is
a WYSIWYG render of the window; use the CLI for exact, reproducible pixel sizes.

---

## 3. CLI options

Install the one dependency:

```bash
pip install -r scripts/requirements-export.txt   # selenium
```

Selenium Manager locates the installed Chrome/Chromium and its matching driver. The
script starts its own local HTTP server, so no separate `http.server` is needed.

| Option | Default | Notes |
| :-- | :-- | :-- |
| `--year` | required | Negative for BCE, e.g. `-108` |
| `--layers` | `polities,provinces,terrain` | Comma-separated keys |
| `--lang` | `en` | `en`, `zh`, `zh-tw` |
| `--width` / `--height` | `2400` / `1600` | Output PNG pixels |
| `--scale` | `2` | CSS viewport is `width/scale` × `height/scale` |
| `--title` / `--subtitle` | auto | Override the masthead |
| `--only-main` | off | Hide surrounding/rival polities, their labels, and modern neighbour outlines |
| `--hide-hydro-labels` | off | Hide river/lake/range names, keep the water lines |
| `--no-capitals` | off | Do not mark the historical capital and Beijing |
| `--bbox` | `70,16,138,54.5` | `west,south,east,north` map frame |
| `--method` | `screenshot` | `screenshot` = browser plate; `canvas` = dialog compositor |
| `--out` | `exports/jiangshan-<year>-<lang>.png` | Output path |
| `--url` | — | Reuse an already-running local server |
| `--timeout` | `45` | Seconds to wait for the plate |

Layer keys: `polities`, `prefectures`, `settlements`, `corridors`, `milestones`,
`terrain`, `provinces`, `provinceNames`.

Example — a Tang comparison figure:

```bash
python scripts/export_figure.py --year 741 --lang en \
  --layers polities,provinces,terrain \
  --width 3600 --height 2400 --out exports/tang-741.png
```

---

## 4. Export-mode URL

The CLI and dialog both use the same URL protocol, so a figure can be opened directly
in a browser:

```text
/?export=1&year=-108&lang=en&layers=polities,provinces,terrain&title=Western+Han+and+Modern+China
```

| Parameter | Effect |
| :-- | :-- |
| `export=1` | Plate layout: paper margins, masthead/footer, no nav/timeline/史志 |
| `year` | Boots directly at that year |
| `layers` | Comma-separated layer keys (default `polities,provinces,terrain`) |
| `lang` | `en`, `zh`, `zh-tw` |
| `title`, `subtitle` | Override the masthead text |
| `bbox` | `west,south,east,north`; defaults to all of the PRC plus neighbours |
| `onlyMain=1` | Hide surrounding/rival polities and their labels |
| `hydroLabels=0` | Hide river/lake/range names, keep the hydrography |
| `capitals=0` | Do not mark the historical capital and Beijing (on by default) |
| `chrome=0` | Hide the floating Save/Back toolbar (used by the CLI screenshot) |
| `download=1` | Auto-download the canvas PNG after the plate is ready |
| `scale` | Device pixel ratio for the canvas download |

---

## 5. What the plate does

- Hides `#nav-bar`, `#scrubber-dock`, `#chronicle-pane`, the search box, map legend,
  reset button and floating cards.
- Promotes the modern province group **above** the historical territory fill, so the
  dashed teal province lines stay readable over the Han wash.
- Recolors the province layer teal and hides its white casing; the national land
  boundary is the heavier solid teal line.
- Fits 70°E–138°E / 16°N–54.5°N, which includes all of the PRC and enough neighbours
  for context.
- Culls polity labels that would be cut in half by the frame edge.
- `onlyMain` hides `.neighbor` / `.rival` polity shapes and labels, plus the
  `#grp-neighbors` modern-country outlines (a protectorate such as the Western
  Regions Protectorate stays with the main realm).
- `hydroLabels=0` hides every `.hydro-label`; river, lake and coast lines remain.
- Capitals are drawn into the map SVG: a star badge plus a two-line
  name/role label. The historical seat comes from the dynasty's `seat` resolved
  through the atlas gazetteer; Beijing is fixed at 116.4074°E, 39.9042°N. If a
  dynasty also sat at Beijing, one marker carries both roles.
- Applies English letter spacing and a serif face; `--lang zh` / `zh-tw` keeps the
  atlas's Chinese typography.
- Hides the South China Sea maritime dash: at this land-territory frame it would be a
  half-visible tail. The solid teal line is the **land** national boundary; the
  subtitle and legend say “provincial boundaries”, not an official maritime map.
- Renders the terrain relief as the base, historical polities as translucent washes,
  and the modern boundaries as a reference overlay.

---

## 6. Attribution and limits

- Historical territory (`polity`) and the app are **GPL-3.0**; credit
  *江山时序 Jiangshan Atlas* and link to
  <https://github.com/DeanChensj/jiangshan-map>.
- **Modern provinces** come from **DataV GeoAtlas** and remain subject to its terms.
  The footer says `Modern provinces: DataV GeoAtlas`.
- **Prefecture-level boundaries** (the `prefectures` layer) derive from **CHGIS V6**
  and are **academic, non-commercial only**. The requested figure does **not** use
  that layer. If you enable it, the footer automatically adds the CHGIS line; do not
  republish such a figure commercially.
- Boundaries are **schematic approximations**, not surveyed borders; the footer says
  so. Do not cite them as authoritative.
- The plate reads the live atlas SVG; label collisions are inherited from the app.
  If a very long custom title wraps in the browser, the canvas download draws it as
  one line — keep titles short.

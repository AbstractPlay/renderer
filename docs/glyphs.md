# Glyphs

The `legend` maps keys used in `pieces` to visual definitions. Each entry is either a **sheet piece name** (like `piece` or `meeple`), a **glyph object** with transforms and colours, or an **array of glyph objects** composited into one piece.

**Sheet glyphs** (`name`) use optional **`paint`** — a map of slot names to colours (`fill`, `border`, and where the glyph defines them, `detail`). See [Glyph paint slots](/renderer/glyph-slots/) for per-glyph slot lists. **Text glyphs** (`text`) use the same **`paint`** model for **`fill`** and **`border`** (legacy **`colour`** maps to **`paint.fill`**). Omit both **`colour`** and **`paint.fill`** for automatic contrast against the layer below; **`paint.border`: `"auto"`** (with **`paint`** set and **`fill`** omitted) pairs that contrast fill with an opposite outline.

Player-owned sheet pieces should set `paint.fill` to a player number (`1`, `2`, …) so user colour settings apply. Use hex colours or colour functions only when the colour is fixed.

See the [contact sheet](/renderer/contact-sheet/) for every available sheet piece name.

For game-authored SVG (shared definitions and `def` legend layers), see [Custom glyph definitions](/renderer/custom-glyphs/).

## Simple glyphs

A legend entry can be a plain string (the sheet piece name) or an object with `name` and optional properties:

```json
"P1": { "name": "piece", "paint": { "fill": 1 } }
```

Legacy **`colour`** / **`colour2`** on sheet glyphs still render the same way during the transition (`colour2` maps to `border` on most pieces and `detail` on dice pips). New JSON should prefer **`paint`**.

*Example games:* [Arimaa](https://play.abstractplay.com/games/arimaa), [Go](https://play.abstractplay.com/games/go)

{% renderWidget "samples/pieces-simple.json" %}

### Border and duotone paint

Use **`paint.border`** for a second player colour on rims and outlines (disc tokens, chess, arimaa). On dice, **`paint.detail`** recolours pips; the die face uses **`paint.fill`**.

{% renderWidget "samples/pieces-border.json" %}

{% renderWidget "samples/pieces-duotone.json" %}

{% renderWidget "samples/pieces-dice-pips.json" %}

## Composite glyphs

An array of glyph objects is drawn **bottom to top** — the first entry sits underneath later ones. Each layer can have its own `name`, `paint`, `scale`, `rotate`, and other properties. Sheet layers without `paint` keep the artwork from the sheet. Text layers may omit `colour` so the renderer picks black or white for contrast against the layer below.

*Example games:* [Alfred's Wyke](https://play.abstractplay.com/games/wyke), [Cannon](https://play.abstractplay.com/games/cannon)

{% renderWidget "samples/pieces-layered.json" %}

## Gradients

`paint` slot values (and legacy text **`colour`**) accept linear gradients with `stops` and optional `x1`/`y1`/`x2`/`y2` (0–1, relative to the glyph bounds).

{% renderWidget "samples/pieces-gradients.json" %}

## Colour functions

Colours throughout render JSON (glyphs, markers, board fills, and more) can use **colour functions** instead of a literal hex value or player number.

| Function | Purpose |
| --- | --- |
| `flatten` | Blend a semi-transparent foreground over a background into one opaque colour. |
| `lighten` | Lighten or darken a base colour by saturation (`ds`) and luminance (`dl`) deltas. |
| `bestContrast` | Pick the most readable colour from a list against a given background. |
| `custom` | Use a game-specific default while still respecting player or context customizations. |

### `flatten`

Returns the fully opaque colour equivalent to painting `fg` at `opacity` over `bg`.

```json
{
  "func": "flatten",
  "fg": "_context_fill",
  "bg": "_context_background",
  "opacity": 0.25
}
```

### `lighten`

Adjusts saturation and luminance. Positive `ds`/`dl` lighten; negative values darken. Arguments can themselves be player numbers, hex strings, context tokens, or nested functions.

```json
{
  "func": "lighten",
  "colour": 3,
  "ds": 3,
  "dl": 1
}
```

### `bestContrast`

Chooses the entry from `fg` with the best contrast against `bg`.

```json
{
  "func": "bestContrast",
  "bg": "_context_background",
  "fg": ["#000", "#fff"]
}
```

### `custom`

Ties a `default` colour to a `palette` value (player number or `_context_*` token). The renderer uses `default` when the user has not customized that palette slot; otherwise it uses `palette`. Set `paletteType` to `"player"` or `"context"` when `palette` is itself a function.

{% renderWidget "samples/niche-functions.json" %}

### Patterns and colour functions

When a player assigns a **pattern** to a palette slot (for accessibility), colour functions degrade gracefully instead of erroring:

| Function | When an operand is a pattern | Fallback |
| --- | --- | --- |
| `lighten` | `colour` | Return the pattern unchanged. |
| `flatten` | `fg` | Return the pattern unchanged. |
| `flatten` | `bg` only | Compute flatten using hex `fg` over `_context_background`. |
| `bestContrast` | `bg` | Use `_context_background` as the contrast reference. |
| `bestContrast` | `fg` entry | Ignore pattern entries; if all `fg` values are patterns, use `_context_strokes`. |
| `custom` | either branch | Resolves to hex or pattern directly. |

Pattern player slots apply to **`paint.fill`** on sheet and text glyphs (and to legacy text **`colour`**). Text **`paint.border`** strokes use the resolved border colour.

### Patterns as colours

Named patterns are valid **colour** values anywhere a hex string or player number is accepted:

`microbial`, `chevrons`, `honeycomb`, `triangles`, `wavy`, `slant`, `dots`, `starsWhite`, `cross`, `houndstooth`

```json
"PATTERN": { "name": "piece", "paint": { "fill": "dots" } }
```

Use `custom` to offer a pattern default while still honouring player palette overrides:

```json
{
  "func": "custom",
  "default": "chevrons",
  "palette": 1
}
```

{% renderWidget "samples/formatting-mixed-patterns.json" %}

### Colour value types

Any colour property accepts one of:

| Form | Example | Notes |
| --- | --- | --- |
| Player number | `1` | Uses that player's palette slot (hex or pattern per user settings). |
| Hex string | `"#ff6633"` | Fixed colour. |
| Pattern name | `"dots"` | Fixed black-and-white fill pattern. |
| Context token | `"_context_strokes"` | Resolved from the active colour context (`strokes`, `fill`, `background`, `borders`, `labels`, `annotations`, `board`). |
| Gradient | `{ "stops": […] }` | Linear gradient; see Gradients above. Pattern stops use `_context_strokes` as a stand-in. |
| Colour function | `{ "func": "lighten", … }` | See table above. |

## Rotated glyphs

{% renderWidget "samples/pieces-rotated.json" %}

*Example games:* [Crosshairs](https://play.abstractplay.com/games/crosshairs), [Pikemen](https://play.abstractplay.com/games/pikemen)

## Stacked pieces (`stacking-offset`)

*Example games:* [Abande](https://play.abstractplay.com/games/abande), [Accasta](https://play.abstractplay.com/games/accasta)

{% renderWidget "samples/pieces-stacked.json" %}

## Dice and text

*Example games:* [Cephalopod](https://play.abstractplay.com/games/cephalopod), [Cubeo](https://play.abstractplay.com/games/cubeo), [Boom & Zoom](https://play.abstractplay.com/games/boom)

{% renderWidget "samples/pieces-dice.json" %}

Text glyphs use `orientation: "vertical"` so labels stay legible when the board rotates.

## Glyph object properties

Each glyph object in the legend supports these properties. `name` and `text` are mutually exclusive.

| Property | Type | Default | Description |
| --- | --- | --- | --- |
| `name` | string | — | Sheet piece id (no whitespace). Searched across loaded glyph sheets. |
| `text` | string | — | Short text rendered as a glyph instead of sheet artwork. |
| `paint` | object | — | Per-slot colours. Sheet glyphs: any slot from [Glyph paint slots](/renderer/glyph-slots/). Text glyphs: **`fill`**, **`border`** (or **`"auto"`** for paired contrast outline). |
| `colour` | colour | — | **Deprecated** fill shim → **`paint.fill`** (sheet and text). |
| `colour2` | colour | — | **Legacy** second tone on sheet glyphs; prefer `paint.border` or `paint.detail`. |
| `scale` | number | `1` | Proportional size; values below 1 shrink, above 1 enlarge. |
| `opacity` | number | `1` | Layer multiplier on the placed glyph (0–1). With legacy **`colour`** only, opacity tints **`paint.fill`**; with explicit **`paint`**, opacity applies to the whole layer. |
| `rotate` | number \| null | `0` | Degrees, −360 to 360. Negative is counter-clockwise. |
| `orientation` | `"fluid"` \| `"vertical"` | `"fluid"` | After rotation, `"vertical"` keeps text upright. |
| `flipx` | boolean | `false` | Mirror horizontally. With **`fluid`** (default sheet glyphs), flip is in piece/board coordinates and rotates with the board. With **`vertical`** or text glyphs, flip is relative to the **screen** (left/right stays fixed when `board.rotate` changes). |
| `flipy` | boolean | `false` | Mirror vertically. Same **`fluid`** vs **`vertical`** / text behaviour as `flipx`. |
| `nudge` | `{ dx, dy, relativeTo? }` | see below | Offset from the layer centre in legend cell units (500-unit composite); negative `dx`/`dy` move left/up. |
| `fontFamily` | string | — | CSS font family for text glyphs. |
| `fontWeight` | string \| number | — | CSS font weight for text glyphs. |

### `nudge` and `relativeTo`

Legend composites stack several glyph layers in one nested symbol (for example plane art plus altitude digits). Each layer can carry a `nudge` `{ dx, dy }`. The optional **`relativeTo`** field chooses which coordinate system those offsets use:

| Value | When applied | Axes | Typical use |
| --- | --- | --- | --- |
| **`piece`** | **Before** this layer’s `rotate`, `scale`, and `flip` | **Composite / legend-nested** space (shared with sibling layers in the same legend key) | Offsets authored “beside the plane”, “on the card corner”, or “with the piece” as the board spins |
| **`glyph`** | **After** this layer’s `rotate`, `scale`, and `flip` | **This layer’s local** axes (legacy behaviour) | Fine tweaks in the layer’s own rotated/scaled frame |

**Defaults** (when `relativeTo` is omitted), similar to `orientation`:

| Layer kind | Default `relativeTo` |
| --- | --- |
| **`text`** glyph | **`piece`** |
| Sheet glyph (`name`, no `text`) | **`glyph`** |

Set **`relativeTo: "piece"`** explicitly on a sheet layer when you want composite-space offsets (for example a fluid `name: "plane"` layer or stacked `piece` icons). Set **`relativeTo: "glyph"`** on text when you need the older glyph-local offset after counter-rotation.

Board **marker** nudges (labels, halos, and so on) are unrelated; they use the marker schema, not legend glyph `nudge`.

**Upright** layers counter-rotate using **`board.rotate` plus `opts.rotate`** so they stay readable when the playground spins the board. That includes **text** (default upright unless `orientation: "fluid"`) and sheet glyphs with **`orientation: "vertical"`**. Piece-relative nudges on those layers are authored in the **`board.rotate` frame** from the render JSON; any extra **`opts.rotate`** is applied to the nudge vector before the layer’s counter-rotate so composite offsets stay aligned with sibling layers.

The legend also supports **`polymatrix`** (square row/column matrices), **`polymatrixHex`** (flat axial `[q, r, desc]` triples for hex icons), and **isoPiece** entries (isometric renderer). Square cells may be a colour, `0`/`null`, or `{ "fill", "glyph?" }`. Hex triples omit empty cells and put colour or `{ "fill", "glyph?" }` in the third slot. See [Engines](/renderer/engines/) and [niche-polyhex](/renderer/samples/niche-polyhex.json).

With **`board: null`** (single inline icon, `renderLegendGlyph`, Dokuwiki), **square** polymatrices render as rects; **axial** `polymatrixHex` keys render as honeycomb hexes without a board style hint. Use render `options: ["hex-poly-flat"]` (or `repOptions` on `renderLegendGlyph`) when flat-top hex polys are required. The full `legend` is always built into defs.

### Isometric face overlays

When `renderer` is `isometric`, an `isoPiece` legend entry may layer contact-sheet glyphs onto solid faces:

| Property | Use on | Meaning |
| --- | --- | --- |
| `top` | `cylinder`, `hexp`, `hexf`, hex lintels | Array of glyph objects stacked on the top face (bottom to top), same fields as flat legend glyphs. |
| `decor` | `cube`, cube lintels (`lintelN` … `lintelEW`, …) | Map of intrinsic face (`top`, `north`, `east`, `south`, `west`) to glyph arrays. Uses the same N/E/S/W convention as `faces` on multi-colour cubes—not screen left/right. |
| `opacity` | coloured `isoPiece` entries | Face fill opacity (`0`–`1`). Strokes and `top`/`decor` overlays stay fully opaque. Omitted means `1`. |

Glyphs are isometrically projected with the active `board.projection` preset and rotate with piece yaw like face colours. Include the sheets that define overlay artwork in render options (for example `piecepack`); the default sheet list is unchanged.

Face decor is **centered** on each face using the glyph **viewBox** (square `use`, same idea as flat legends) and sized to **fill the visible face square** (viewBox-uniform fit to the long side). The legend entry’s **`scale`** multiplies that budget (default **1**; use e.g. **`scale: 0.75`** to shrink decor while keeping piece size unchanged). Sheet glyphs are fitted from their **viewBox** into the visible face region (cube/lintel parallelogram inset, cylinder/hex projected top silhouette). Per-glyph `scale` on each layer still multiplies that baseline. Overlays use the same face transforms as the painted mesh (no separate clip mask).

**Rotation and orientation** (sheet `name` vs `text`):

| Kind | Default | `orientation: "vertical"` | `orientation: "fluid"` |
| --- | --- | --- | --- |
| Sheet glyph | **fluid** | **vertical** (no board bake on **iso tops**) | fluid |
| Text | **vertical** (no board bake on **iso tops**) | same as default | **fluid** |

**Top faces only** (`top` on cylinder/hex, `decor.top` on cubes/lintels): `board.rotate` and render `rotate` affect orientation. On the **isometric** renderer (which does not spin `#board` like flat layouts), **fluid** glyphs get **`+board.rotate` baked into the overlay** so they stay aligned with board edges; **vertical** / default **text** get **no board rotation bake** — cube yaw and the top-face projection already reorient the face so labels stay aligned with board edges (north at 0°, east at 90°, etc.). **Flat legend** layout still **counter-rotates** upright glyphs (`-board.rotate`) so screen orientation stays fixed when `#board` is spun. **Cube/lintel side** `decor` (north/east/south/west): art stays in default face-UV orientation; board spin only changes which side is visible (piece yaw), not rotation on the side. Set `rotate: null` on a glyph to disable rotation for that layer.

**Domino-style blocks:** place complementary cube lintels in adjacent cells (for example `lintelE` and `lintelW`) with different `decor` per cell so shared edges are omitted but each half keeps its own face art.

[Schema reference — legend](/renderer/schema-reference/)

## Contact sheet

All sheet piece names (`piece`, `piece-square`, `meeple`, `d6-1`, chessmen, and so on) are listed in the contact sheet, grouped by sheet:

**[Contact sheet](/renderer/contact-sheet/)**

The image is maintained manually in the renderer repo (`docs/contact-sheet.svg`) and updated when new pieces are added. See [Adding pieces](/renderer/adding-pieces/) for contributor workflow.

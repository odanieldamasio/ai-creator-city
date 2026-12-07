# UI Contract: City View Model

**Feature**: `001-city-core` | **Related**: [openapi.yaml](openapi.yaml) (`GET /city`), [research R4](../research.md)

The pixel-art renderer is a pure presentation layer (Constitution VII). It receives the view model
below and emits selection events. It does not fetch data, decide which companies are visible,
compute statuses, or hold authoritative state.

## Input

```ts
type CityViewModel = {
  layout: { version: number; columns: number };
  buildings: ReadonlyArray<{
    companyId: string;      // used only to emit selection events
    label: string;          // accessible name: "<company name>, <Active|Paused>"
    status: 'ACTIVE' | 'PAUSED';
    plot: { column: number; row: number }; // derived from plotIndex by the domain layout function
    variantId: string;      // predefined sprite variant
  }>;
  state: 'loading' | 'ready' | 'empty' | 'error';
};
```

- The view model is built from the `GET /city` response by a mapping function in the web app.
  It is the only input to the renderer.
- `ARCHIVED` companies never appear in `buildings` (FR-007).
- `empty` means the city has no active or paused companies; the page shows guidance to create the
  first company (US1, scenario 2).
- `error` means the city could not be loaded; the page still offers the non-visual company list
  (FR-012).

## Output

```ts
type CityRendererEvents = {
  onSelectBuilding: (companyId: string) => void; // pointer click, Enter, or Space
};
```

The page handles navigation to `/companies/{companyId}` after selection.

## Rendering rules

| Rule | Source |
|------|--------|
| Each building is a focusable button with a visible focus indicator and the `label` as accessible name | FR-009 |
| Arrow keys move focus between buildings on the grid; Tab enters and leaves the city as one stop | FR-009, SC-007 |
| `PAUSED` buildings use a distinct, non-animated appearance and the label says "Paused" (not color alone) | FR-008, Constitution VII |
| No animation suggests production or activity (no agents, smoke, or lights implying work) | FR-008 |
| Sprites use pixel-art scaling (`image-rendering: pixelated`) at integer scale factors | FR-006 |
| On narrow screens the city scrolls or scales by integer factors; the company list remains reachable | FR-037 |
| If sprites fail to load, buildings still render as labeled buttons | Edge case "city visuals fail to load" |

## Non-goals

Moving buildings, animations of agents, day/night cycles, and any game economy are out of scope
for this feature.

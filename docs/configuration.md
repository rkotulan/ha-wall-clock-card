# Configuration

New cards are created directly with the zone-layout configuration and are
customized in Designer. The legacy form remains available only for existing
2.x configurations until they are migrated.

Version 3.0 stores the card as card-wide settings plus widgets in a 3×3 zone grid.
The visual Designer is the recommended configuration method; YAML exposes the same
model. Existing 2.x configuration is migrated automatically.

## Designer workflow

1. Put the Home Assistant dashboard in edit mode.
2. Select **Configure card** on a regular card. Panel/full-screen placements open the
   Designer directly.
3. The Designer initially selects **Card settings**:
   - **General** — card appearance followed by language and diagnostics;
   - **Layout** — layout format and visual preset followed by card, zone and widget
     spacing;
   - **Background** — image source, image appearance and rotation.
4. Drag a widget by its handle. Select a widget to edit its **Content**,
   **Appearance** and **Behavior** tabs. Select a zone label to edit the zone.
5. The lower-left status shows **Saved** or **Unsaved changes**. Changes are written
   continuously; use the Designer **Done** button to return to the dashboard editor.

The compact Home Assistant card editor deliberately contains only a link/instruction
to use the Designer. It does not duplicate the full 3.0 settings UI.

The Designer shows the real physical panels for the selected layout while keeping
the ordered widgets directly editable:

![Wall Clock Designer with a vertical 1/3 + 2/3 layout](../images/wall-panel-editor.png)

## Widget settings organization

The widget inspector keeps the editable fields in their natural context:

| Widget | Content | Appearance | Behavior |
| --- | --- | --- | --- |
| Clock and date | Time or date format | Shared typography, size and placement | Zone priority |
| Sensors | Ordered entities, labels, icons, [state values and tap actions](sensors.md#sensor-indicators-and-tap-actions) | Orientation, separators, sizes and spacing | Zone priority |
| Weather | Provider, location/entity and displayed forecast | Icon set, orientation and sizing | Availability and refresh |
| Calendar | Sources, event range and event details | Event background, typography and layout | Filtering, empty visibility and refresh |
| Transportation | Provider and stops/profiles | Inline/modal presentation and departure count | Auto-hide and refresh |
| Action bar | Actions and their targets | Grid, button surface, spacing and icon size | Availability |
| Home Assistant card | Embedded card configuration | Transparent surface and shared placement | Zone priority |
| Separator | — | Orientation, color, opacity, thickness and length | — |

Shared widget color, font, width and margins stay on **Appearance**. **Priority** is
shown on **Behavior** only in exclusive zones where widgets compete for visibility.
Per-action icons and colors remain with the action itself so each action can be
configured as one unit.

## Conditional visibility

Since 3.19.0, select a widget and open **Behavior → Visibility**. For one sensor
or action button, expand the item on **Content** and find **Visibility** below
its appearance settings. Select **Add condition**, choose an entity and enter
its raw state or numeric limits. The editor shows whether the conditions match
the current Home Assistant states. Incomplete edits stay local until the list is
valid. Remove the last condition to restore unconditional visibility.

The following configuration shows a clean dishwasher, a temperature outside
the 5–30 range and a fireplace switch while it is on. The whole sensor list is
conditional on the panel being enabled. Replace the entity IDs and state names
with values from **Developer Tools → States**.

```yaml
type: custom:wall-clock-card
layout:
  zones:
    top-left:
      direction: column
      widgets:
        - type: sensors
          orientation: vertical
          visibility:
            - condition: state
              entity: input_boolean.panel_enabled
              state: "on"
          sensors:
            - entity: sensor.dishwasher
              label: Dishwasher
              visibility:
                - condition: state
                  entity: sensor.dishwasher
                  state: clean
            - entity: sensor.temperature
              label: Temperature
              visibility:
                - condition: or
                  conditions:
                    - condition: numeric_state
                      entity: sensor.temperature
                      below: 5
                    - condition: numeric_state
                      entity: sensor.temperature
                      above: 30
        - type: action-bar
          actions:
            - actionId: switch-toggle
              title: Fireplace
              icon: mdi:fireplace
              entity_id: switch.fireplace
              visibility:
                - condition: state
                  entity: switch.fireplace
                  state: "on"
```

Each `visibility` list requires all top-level conditions to match. A widget and
its individual items can depend on different entities. Both levels must match
for an item to appear. The supported subset of [Home Assistant dashboard
conditions](https://www.home-assistant.io/dashboards/conditional/) includes

- `condition: state` with `state` for an exact match or `state_not` for exclusion.
  Both accept one value or a list, such as `state_not: [unknown, unavailable]`.
  Quote `"on"` and `"off"` in YAML. The editor writes the standard `state_not`
  field. The alias `condition: state_not` with `state` is also accepted.
- `condition: numeric_state` with literal `above`, `below` or both. The bounds
  are exclusive. Use raw numbers without units.
- `condition: and`, `or` and `not` with a nested `conditions` list. AND requires
  every child, OR requires at least one, and NOT requires at least one child
  to be false. Missing entities and nonnumeric readings in numeric comparisons
  are indeterminate, so negating them alone does not produce a match.

Hidden items leave no gaps. Visible items keep configuration order in either
orientation. When every item is hidden, the widget leaves the zone. In exclusive
zones, priority applies only to visible, active widgets. Visibility only controls
display and does not change Home Assistant permissions.

**Upgrading from 3.18 or earlier** — the card now evaluates previously ignored
widget `visibility` lists. Unsupported conditions such as `time` or `user` cannot
match. Remove or replace them in the Designer if a widget disappears.

## 3.0 YAML structure

```yaml
type: custom:wall-clock-card
logLevel: info

appearance:
  fontColor: '#FFFFFF'
  fontFamily: 'Roboto, sans-serif'
  textShadow: '0 2px 4px rgba(0, 0, 0, 0.8)'
  language: cs
  timeZone: Europe/Prague
  size: medium              # small | medium | large | custom

background:
  source: local             # none | local | picsum | unsplash | sensor | media-source
  opacity: 0.3              # black overlay, 0–1
  rotationInterval: 90      # seconds
  objectFit: cover          # fill | contain | cover | none | scale-down
  blur: 6                   # pixels, 0–30
  grayscale: 0.5            # 0 = full color, 1 = fully grayscale
  images:
    - url: /local/images/day.jpg
      weather: all
      timeOfDay: day
    - url: /local/images/night.jpg
      weather: all
      timeOfDay: night

layout:
  spacing: normal           # compact | normal | spacious
  zones:
    center:
      widgets:
        - type: clock
          timeFormat:
            hour: 2-digit
            minute: 2-digit
            second: 2-digit
            hour12: false
        - type: date
          dateFormat:
            weekday: long
            year: numeric
            month: long
            day: numeric
```

`background.opacity` defaults to `0.3`, rotation to `90` seconds, `objectFit` to
`cover`, and both image filters to `0`. See [Zone layout](layout.md) for all zone/widget fields and
[Image sources](image-sources.md) for source-specific settings.

## Common appearance values

| Key | Default | Description |
|---|---|---|
| `appearance.fontColor` | `#FFFFFF` | Static CSS color or a reactive Home Assistant Jinja template |
| `appearance.fontFamily` | Home Assistant font | CSS font family/stack; the font must already be loaded |
| `appearance.textShadow` | `none` | Card-wide CSS `text-shadow`; use `none` to disable it |
| `appearance.language` | HA language | UI/date/weather language where supported |
| `appearance.timeZone` | HA time zone | IANA time-zone name such as `Europe/Prague` |
| `appearance.size` | `medium` | Built-in component size preset |
| `appearance.contentScale` | `100` | Content size in percent, from 50 to 200 |
| `logLevel` | `info` | `debug`, `info`, `warn`, `error` or `none` |

Per-widget appearance can override the card defaults. Widget-specific size controls
(for example `clockSize`, `dateSize`, `labelSize`, `valueSize`, `iconSize` or `titleSize`) take
precedence over `appearance.size`. Set `style.textShadow` on a widget to override the
card shadow; use `none` to disable the shadow for that widget.

## Content scale

In **Card settings → General**, use **Content scale** to resize content from
50% to 200% in steps of 5%. The legacy visual editor exposes the same setting.

```yaml
appearance:
  contentScale: 120
```

At 120%, a configured 48px clock becomes 57.6px and a 24px icon becomes 28.8px.
The original widget configuration is preserved. Text, icons, internal gaps,
padding, borders and fixed content dimensions (such as buttons and minimum
calendar cell heights) scale together. This applies to clock, date, sensors,
weather, transportation, action bar, calendar agenda and monthly overview widgets.
Explicit widget size overrides remain the base values; there is no second font
size multiplier. Reset to 100% to restore the original appearance.

Card dimensions, background, zone placement rules, zone padding and gaps between
widgets are unchanged. Content participates in normal layout: text may wrap and
intrinsic tracks can grow to accommodate it. Widget-specific fixed bounds and
`style.margin` scale with their widget. Existing maximum-height scrolling and the
monthly calendar's horizontal scrolling remain in effect; content which was
configured not to wrap retains that behavior.

Separators, embedded Home Assistant cards and custom widgets are not scaled by
default. Calendar and transportation dialogs retain their normal size so that
they stay within the browser window. The editor itself is also unchanged.
Custom widget plugins may opt in with `supportsContentScale: true`; their content
must not apply the multiplier again. The implementation uses CSS `zoom`, supported
by current Home Assistant browsers. On older browsers without CSS zoom support,
content remains at its original size.

Omitting the setting or providing an invalid non-numeric value uses 100%.
Numeric YAML values outside the supported range are clamped to 50–200%.

## Dynamic font color

`appearance.fontColor` accepts either a normal CSS color or a Home Assistant Jinja
template. Template configuration is available in the YAML code editor; the Designer
shows when a template is active but keeps its color palette for switching back to a
static value.

The template is rendered by Home Assistant and automatically updates when any entity
referenced by it changes. The result must be a valid CSS color. Until the first valid
result arrives the card uses `#FFFFFF`; a later invalid result or transient template
error keeps the last valid color.

```yaml
type: custom:wall-clock-card
appearance:
  fontColor: >
    {% set light = 'light.ensuite' %}
    {% if is_state(light, 'on') %}
      {% set rgb = state_attr(light, 'rgb_color') or [255, 255, 255] %}
      {% set brightness = (state_attr(light, 'brightness') | int(255)) / 255 %}
      rgb(
        {{ (rgb[0] * brightness) | round }},
        {{ (rgb[1] * brightness) | round }},
        {{ (rgb[2] * brightness) | round }}
      )
    {% else %}
      #202020
    {% endif %}
```

The inherited `--wall-clock-font-color` CSS custom property can override the
configured or rendered color. This is useful for themes and optionally for card-mod:

```yaml
type: custom:wall-clock-card
appearance:
  fontColor: '#FFFFFF'  # fallback when the CSS variable is not set
card_mod:
  style: |
    ha-card {
      --wall-clock-font-color: rgb(255, 120, 160);
    }
```

A widget's `style.color` remains the fallback for that widget. When
`--wall-clock-font-color` is defined, the CSS variable intentionally has the highest
priority across the card.

## Loading custom fonts

`fontFamily` only selects a font already available in the browser. The card does not
download font files itself.

### Google Fonts

In **Settings → Dashboards → Resources**, add a stylesheet URL and select
**CSS / Stylesheet**:

```text
https://fonts.googleapis.com/css2?family=Roboto+Condensed:wght@300;400;700&display=swap
```

Then use the exact CSS family name:

```yaml
appearance:
  fontFamily: '"Roboto Condensed", sans-serif'
```

Every display device must be able to reach Google Fonts.

### Locally hosted font

Store the files under `/config/www`, for example:

```text
/config/www/fonts/my-font.woff2
/config/www/fonts/fonts.css
```

`fonts.css`:

```css
@font-face {
  font-family: "My Custom Font";
  src: url("/local/fonts/my-font.woff2") format("woff2");
  font-weight: 100 900;
  font-style: normal;
  font-display: swap;
}
```

Register `/local/fonts/fonts.css?v=1` as a CSS dashboard resource, then configure:

```yaml
appearance:
  fontFamily: '"My Custom Font", sans-serif'
```

Increment the resource query (`?v=2`, `?v=3`, …) after replacing the CSS or font
file to invalidate browser caches.

## Compatibility with 2.x

The 2.x root keys (`timeFormat`, `dateFormat`, `sensors`, `showWeather`,
`weather*`, `transportation`, `actionBar`, `imageSource`, `backgroundImages`,
`fontColor`, `fontFamily`, `textShadow`, `language`, `size` and `customSizes`) remain accepted. They are converted
in memory to the equivalent 3.0 layout. The Designer writes the normalized 3.0 form
after the first change. See the [migration table](layout.md#migration-from-2x).

### Matching widget typography

Set `appearance.fontWeight: 300` (or another weight from 100 to 900) to give
built-in widgets a common font weight. A widget's `style.fontWeight` overrides
this value. Leaving these options unset preserves each component's original
weight. Both options are available in the Designer's appearance settings.

Use matching `clockSize` and sensor `valueSize` values, such as `3rem`, for
matching text sizes. Sensor values and clock digits use a line height of 1.
Labels and icons can still affect the surrounding widget layout; this does not
add baseline alignment between widgets with different font sizes.

Unitless custom `clockSize`, `dateSize`, `labelSize`, and `valueSize` values are
interpreted as rem: `2` means `2rem`. The Designer saves these with the unit.
Explicit CSS units and expressions are preserved.

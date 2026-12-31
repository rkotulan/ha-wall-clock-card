// Types for the 3.0 zone layout system.
// Design: docs/developer/design-3.0-zones.md

// Type-only imports from concrete files (not barrels) so that node-based Jest
// tests importing this module never pull in LitElement components.
import type {BackgroundImage, ImageSourceConfig} from '../image-sources/types';
import type {Size} from './types';

/** The nine named zones of the 3×3 layout grid. */
export type ZoneId =
    | 'top-left' | 'top-center' | 'top-right'
    | 'middle-left' | 'center' | 'middle-right'
    | 'bottom-left' | 'bottom-center' | 'bottom-right';

export const ZONE_IDS: ZoneId[] = [
    'top-left', 'top-center', 'top-right',
    'middle-left', 'center', 'middle-right',
    'bottom-left', 'bottom-center', 'bottom-right',
];

/**
 * Geometry of the layout canvas. The nine logical zones stay available in
 * every format; split formats group them into two physical panels.
 */
export type LayoutFormat =
    | 'grid-3x3'
    | 'vertical-2-1'
    | 'vertical-1-2'
    | 'horizontal-2-1'
    | 'horizontal-1-2';

export const LAYOUT_FORMATS: LayoutFormat[] = [
    'grid-3x3',
    'vertical-2-1',
    'vertical-1-2',
    'horizontal-2-1',
    'horizontal-1-2',
];

/** Visual treatment applied on top of a format without moving widgets. */
export type LayoutVisualPreset = 'none' | 'glass';

export const LAYOUT_VISUAL_PRESETS: LayoutVisualPreset[] = ['none', 'glass'];

/** Layout of repeated items inside widgets that support it. */
export type WidgetOrientation = 'auto' | 'horizontal' | 'vertical';

/** Horizontal placement of a widget's own content. */
export type WidgetAlignment = 'auto' | 'left' | 'center' | 'right';

/** Home Assistant-style condition, also used on individual sensors and actions. */
export interface WidgetCondition {
    condition?: string;
    entity?: string;
    state?: string | number | (string | number)[];
    state_not?: string | number | (string | number)[];
    above?: number | string;
    below?: number | string;
    conditions?: WidgetCondition[];
    [key: string]: unknown;
}

export type WidgetWidthMode = 'auto' | 'fill' | 'content';

/** Small set of safe per-widget style overrides. */
export interface WidgetStyle {
    fontSize?: string;
    /** CSS font-family value; the font itself must be available in HA/browser. */
    fontFamily?: string;
    /** Optional CSS font weight; omitted preserves component defaults. */
    fontWeight?: number;
    color?: string;
    /** CSS text-shadow value; use 'none' to disable the card-wide shadow. */
    textShadow?: string;
    /** Width policy inside a row zone; auto selects a suitable policy by widget type. */
    widthMode?: WidgetWidthMode;
    /** Relative share of available width when the hosting zone uses row direction. */
    grow?: number;
    maxWidth?: string;
    maxHeight?: string;
    /** Per-instance escape hatch (CSS margin shorthand). Widgets must not ship their own outer margins. */
    margin?: string;
}

/** Common fields every widget instance shares; widget-specific keys ride along untyped. */
export interface WidgetConfig {
    /** Widget plugin id ('clock', 'weather', ...). */
    type: string;
    /** Stable key for the editor; generated when missing. */
    id?: string;
    /** Only meaningful in mode: 'exclusive' zones. */
    priority?: number;
    style?: WidgetStyle;
    /** All conditions must match. An omitted or empty list is unconditional. */
    visibility?: WidgetCondition[];
    [key: string]: unknown;
}

export interface ZoneConfig {
    widgets: WidgetConfig[];
    /**
     * 'stack' renders all widgets; 'exclusive' renders the highest-priority
     * widget whose isActive is true (generalized BottomBarManager behavior).
     */
    mode?: 'stack' | 'exclusive';
    direction?: 'column' | 'row';
    align?: 'start' | 'center' | 'end';
    /** Vertical alignment of widgets in row zones; column zones ignore it. */
    crossAlign?: 'start' | 'center' | 'end' | 'baseline';
    /** Overrides the spacing preset's widgetGap for this zone. */
    gap?: string;
    /** Inner inset of the zone box. */
    padding?: string;
    /** CSS length translating the complete zone vertically; negative moves it up. */
    offsetY?: string;
    /** Let a sole physical area fill the cross-axis of its split panel. */
    span?: 'panel';
}

/** Horizontal default follows the grid column unless the zone overrides it. */
export function defaultZoneAlignment(zoneId?: ZoneId): NonNullable<ZoneConfig['align']> {
    if (zoneId?.endsWith('-left')) return 'start';
    if (zoneId?.endsWith('-right')) return 'end';
    return 'center';
}

export type SpacingPreset = 'compact' | 'normal' | 'spacious';

export interface SpacingConfig {
    /** Inset between the card edge and the 3×3 grid. */
    padding?: string;
    /** Gap between zone tracks (rows and columns). */
    zoneGap?: string;
    /** Default gap between widgets inside every zone. */
    widgetGap?: string;
}

/** Preset values; 'normal' matches the pre-3.0 visual density. */
export const SPACING_PRESETS: Record<SpacingPreset, Required<SpacingConfig>> = {
    compact: {padding: '8px', zoneGap: '8px', widgetGap: '4px'},
    normal: {padding: '16px', zoneGap: '16px', widgetGap: '8px'},
    spacious: {padding: '32px', zoneGap: '24px', widgetGap: '16px'},
};

export interface LayoutConfig {
    zones: Partial<Record<ZoneId, ZoneConfig>>;
    /** Restore compact top/bottom grouping across an empty middle row (3×3 only). Defaults to false. */
    compactRows?: boolean;
    /** Align zone boxes at the top within each 3×3 row, preserving the row's anchor. */
    alignZoneTopEdges?: boolean;
    spacing?: SpacingPreset | SpacingConfig;
    /** Defaults to the original 3x3 geometry for backwards compatibility. */
    format?: LayoutFormat;
    /** Optional visual treatment; it never changes entities or widget placement. */
    preset?: LayoutVisualPreset;
}

/** Card-level background layer (not a widget). Groups the v2 image* keys. */
export interface BackgroundConfig {
    /** Image source plugin id ('none', 'local', 'picsum', ...). */
    source?: string;
    config?: ImageSourceConfig;
    images?: BackgroundImage[];
    opacity?: number;
    /** Remove the card surface, border and shadow to reveal the dashboard. */
    transparent?: boolean;
    /** Optional solid fill behind images, including contain-mode bars. */
    color?: string;
    rotationInterval?: number;
    objectFit?: string;
    /** Background image blur radius in pixels. */
    blur?: number;
    /** Background image grayscale amount from 0 (color) to 1 (fully grayscale). */
    grayscale?: number;
}

/** Card-wide appearance defaults; widgets may override via WidgetStyle. */
export interface AppearanceConfig {
    /** Content magnification in percent (50–200); defaults to 100. */
    contentScale?: number;
    fontColor?: string;
    /** Card-wide CSS font-family value inherited by widgets. */
    fontFamily?: string;
    /** Optional CSS font weight; omitted preserves component defaults. */
    fontWeight?: number;
    /** Card-wide CSS text-shadow value inherited by widgets. */
    textShadow?: string;
    language?: string;
    timeZone?: string;
    size?: Size;
}

/** The normalized v3 configuration shape all rendering code consumes. */
export interface WallClockConfigV3 {
    layout: LayoutConfig;
    background?: BackgroundConfig;
    appearance?: AppearanceConfig;
    logLevel?: string;
    /** Lovelace card type and any passthrough keys (e.g. grid_options). */
    [key: string]: unknown;
}

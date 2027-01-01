import type {WidgetCondition} from '../../core/layout-types';
import type {HomeAssistantActionConfig} from '../action-bar/types';

export type SensorColorOperator = '<' | '<=' | '>' | '>=' | '=' | '!=';

export interface SensorColorRule {
    operator: SensorColorOperator;
    /** Numeric threshold or raw Home Assistant state for equality rules. */
    value: number | string;
    /** Any valid CSS color value. */
    color: string;
}

export interface SensorConfig {
    entity: string;
    visibility?: WidgetCondition[];
    /** Custom label; unset falls back to the entity's friendly_name, '' hides the label. */
    label?: string;
    /** Hide only the formatted value. Raw state still drives colors and visibility. */
    showValue?: boolean;
    /** Defaults to opening the entity's More Info dialog. */
    tap_action?: HomeAssistantActionConfig;
    /** Custom icon; unset follows Home Assistant's entity/device-class icon. */
    icon?: string;
    /** Decimal places override; unset falls back to HA display precision. */
    precision?: number;
    /** Default CSS color for this sensor item. */
    color?: string;
    /** Ordered raw-state rules; the first matching rule wins. */
    colorRules?: SensorColorRule[];
    /** Legacy fields retained for configuration compatibility. */
    name?: string;
    unit?: string;
}

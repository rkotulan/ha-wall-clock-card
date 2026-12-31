import type {WidgetCondition, WidgetConfig} from './layout-types';

type ReadState = (entity: string) => string | undefined;
type ConditionalItem = {visibility?: WidgetCondition[]};

function numeric(value: unknown): number | undefined {
    if (typeof value !== 'number' && (typeof value !== 'string' || !value.trim())) return undefined;
    const number = Number(value);
    return Number.isFinite(number) ? number : undefined;
}

export function validBounds({above, below}: WidgetCondition): boolean {
    if (above === undefined && below === undefined) return false;
    const low = above === undefined ? -Infinity : numeric(above);
    const high = below === undefined ? Infinity : numeric(below);
    return low !== undefined && high !== undefined && low < high;
}

function validLeaf(rule: WidgetCondition): boolean {
    if (typeof rule.entity !== 'string' || !rule.entity.trim()) return false;
    if (rule.condition === 'numeric_state') return validBounds(rule);
    if (rule.condition !== undefined && rule.condition !== 'state' && rule.condition !== 'state_not') return false;
    if (rule.state !== undefined && rule.state_not !== undefined) return false;
    const expected = rule.state_not ?? rule.state;
    const values = Array.isArray(expected) ? expected : [expected];
    return values.length > 0 && values.every(value =>
        (typeof value === 'string' && value.length > 0) || Number.isFinite(value));
}

/** Validate drafts without requiring the referenced entities to be online. */
export function completeCondition(rule: WidgetCondition): boolean {
    if (!rule) return false;
    if (rule.condition === 'and' || rule.condition === 'or' || rule.condition === 'not') {
        return Array.isArray(rule.conditions) && rule.conditions.length > 0 && rule.conditions.every(completeCondition);
    }
    return validLeaf(rule);
}

// Indeterminate inputs (including incomplete editor drafts) must not become
// successful matches just because an enclosing group negates the result.
function evaluate(rule: WidgetCondition, read: ReadState): boolean | undefined {
    if (!rule) return undefined;
    const {condition, conditions, entity, above, below} = rule;
    if (condition === 'and' || condition === 'or' || condition === 'not') {
        if (!Array.isArray(conditions) || !conditions.length) return undefined;
        const results = conditions.map(child => evaluate(child, read));
        if (condition === 'or') {
            if (results.includes(true)) return true;
            return results.includes(undefined) ? undefined : false;
        }
        // HA's "not" negates the conjunction of its children.
        if (results.includes(false)) return condition === 'not';
        return results.includes(undefined) ? undefined : condition === 'and';
    }
    if (!entity || !validLeaf(rule)) return undefined;
    const raw = read(entity);
    if (raw === undefined) return undefined;
    if (condition === 'numeric_state') {
        const value = numeric(raw);
        if (value === undefined) return undefined;
        return (above === undefined || value > Number(above)) && (below === undefined || value < Number(below));
    }
    const expected = rule.state_not ?? rule.state;
    const values = Array.isArray(expected) ? expected : [expected];
    const negate = condition === 'state_not' || rule.state_not !== undefined;
    return values.some(value => String(value) === raw) !== negate;
}

export function isVisible(item: ConditionalItem, read: ReadState): boolean {
    const rules = item.visibility;
    return rules == null || (Array.isArray(rules) && rules.every(rule => evaluate(rule, read) === true));
}

/** Project only visible items into the runtime config. The Designer keeps the
 * complete source, and widget controllers retain their config on unrelated changes. */
export function visibleWidget(
    source: WidgetConfig, read: ReadState, previous?: WidgetConfig,
): WidgetConfig | undefined {
    if (!isVisible(source, read)) return undefined;
    const field = source.type === 'sensors' ? 'sensors' : source.type === 'action-bar' ? 'actions' : undefined;
    if (!field) return source;
    const items = source[field];
    if (!Array.isArray(items) || !items.length) return undefined;
    if (!items.some(item => item?.visibility != null)) return source;
    const visible = items.filter(item => isVisible(item, read));
    if (!visible.length) return undefined;
    if (visible.length === items.length) return source;
    const last = previous?.[field];
    if (Array.isArray(last) && last.length === visible.length && visible.every((item, i) => item === last[i])) {
        return previous;
    }
    return {...source, [field]: visible};
}

import {css, html, LitElement, nothing, PropertyValues, TemplateResult} from 'lit';
import {customElement, property, state} from 'lit/decorators.js';
import type {HomeAssistant} from 'custom-card-helpers';
import type {WidgetCondition} from '../core/layout-types';
import {completeCondition, isVisible, validBounds} from '../core/visibility';
import {localize} from '../utils/localize';

type UpdateRule = (rule: WidgetCondition) => void;

@customElement('wcc-visibility-editor')
export class VisibilityEditor extends LitElement {
    @property({attribute: false}) hass?: HomeAssistant;
    @property({attribute: false}) rules?: WidgetCondition[];
    @property({attribute: false}) defaultEntity?: string;
    @property({attribute: false}) contextKey?: string;
    @state() private draft?: WidgetCondition[];

    protected willUpdate(changes: PropertyValues): void {
        if (changes.has('contextKey') || changes.has('defaultEntity') ||
            (this.draft && changes.has('rules') && JSON.stringify(changes.get('rules')) !== JSON.stringify(this.rules))) {
            this.draft = undefined;
        }
    }

    private commit(next: WidgetCondition[]): void {
        // Designer autosaves every change. Keep incomplete nested edits local.
        if (!next.every(completeCondition)) {
            this.draft = next;
            return;
        }
        this.draft = undefined;
        this.dispatchEvent(new CustomEvent('visibility-changed', {
            detail: {value: next.length ? next : undefined},
        }));
    }

    static styles = css`
        :host { display: block; min-width: 0; color: var(--primary-text-color); }
        header, .row { display: flex; align-items: center; gap: 6px; }
        header { justify-content: space-between; flex-wrap: wrap; margin: 10px 0 4px; }
        small, p { color: var(--secondary-text-color); font-size: 13px; }
        p { margin: 4px 0 8px; }
        .warning { color: var(--warning-color, #e89718); }
        .rule { margin: 8px 0; padding: 6px 0 6px 10px; border-left: 2px solid var(--divider-color, #888); }
        ha-row-selector, label { display: block; flex: 1; min-width: 0; }
        label { font-size: 13px; }
        input { display: block; box-sizing: border-box; width: 100%; margin-top: 5px;
            padding: 10px; background: var(--secondary-background-color, transparent);
            color: inherit; border: 1px solid var(--divider-color, #888); border-radius: 6px; font: inherit; }
        button { display: inline-flex; align-items: center; gap: 4px; font: inherit; font-size: 13px;
            cursor: pointer; min-height: 36px; border: none; border-radius: 6px;
            background: transparent; color: var(--primary-color, #03a9f4); }
        button:hover { background: color-mix(in srgb, currentColor 12%, transparent); }
        .remove { color: var(--secondary-text-color); }
        .remove:hover { color: var(--error-color, #db4437); }
        ha-icon { --mdc-icon-size: 20px; }
    `;

    private t(key: string, fallback: string): string {
        return localize('editor.visibility.' + key, this.hass, fallback);
    }

    private newRule(kind: string, old?: WidgetCondition): WidgetCondition {
        if (kind === 'numeric_state' && old?.condition === kind) return old;
        const entity = old?.entity || this.defaultEntity || '';
        if (['or', 'and', 'not'].includes(kind)) {
            return {condition: kind, conditions: old?.conditions ?? []};
        }
        if (kind === 'numeric_state') return {condition: kind, entity};
        const values = old?.state ?? old?.state_not ?? '';
        return {condition: 'state', entity, [kind]: values};
    }

    private renderList(rules: WidgetCondition[], update: (rules: WidgetCondition[]) => void): TemplateResult {
        const options = [
            {value: 'state', label: this.t('state', 'State equals')},
            {value: 'state_not', label: this.t('state_not', 'State differs from')},
            {value: 'numeric_state', label: this.t('numeric', 'Numeric state')},
            {value: 'and', label: this.t('and', 'All conditions (AND)')},
            {value: 'or', label: this.t('or', 'Any condition (OR)')},
            {value: 'not', label: this.t('not', 'At least one condition is false (NOT)')},
        ];
        return html`
            ${rules.map((rule, index) => {
                const change: UpdateRule = next => update(rules.map((r, i) => i === index ? next : r));
                const type = rule?.condition ?? 'state';
                const kind = type === 'state' && rule?.state_not !== undefined ? 'state_not' : type;
                const known = options.some(option => option.value === kind);
                return html`
                    <div class="rule">
                        <div class="row">
                            <ha-row-selector .hass=${this.hass} propertyName="condition"
                                .label=${this.t('condition', 'Condition')}
                                .selector=${{select: {options, mode: 'dropdown'}}} .value=${kind}
                                @value-changed=${(ev: CustomEvent) => change(this.newRule(ev.detail.value, rule))}>
                            </ha-row-selector>
                            <button type="button" class="remove" aria-label=${this.t('remove', 'Remove condition')}
                                @click=${() => update(rules.filter((_, i) => i !== index))}>
                                <ha-icon icon="mdi:delete-outline"></ha-icon>
                            </button>
                        </div>
                        ${!known || !rule ? html`<p class="warning">${this.t('unsupported',
                            'Remove or replace this unsupported condition to save changes')} (${kind})</p>`
                            : ['and', 'or', 'not'].includes(kind)
                                ? this.renderList(Array.isArray(rule.conditions) ? rule.conditions : [],
                                    conditions => change({...rule, conditions}))
                                : this.renderFields(rule, kind, change)}
                    </div>
                `;
            })}
            <button type="button" class="add" @click=${() => update([...rules, this.newRule('state')])}>
                <ha-icon icon="mdi:plus"></ha-icon>${this.t('add', 'Add condition')}
            </button>
        `;
    }

    private renderFields(rule: WidgetCondition, kind: string, change: UpdateRule): TemplateResult {
        const expected = rule.state ?? rule.state_not;
        const values = Array.isArray(expected) ? (expected.length ? expected : ['']) : [expected ?? ''];
        const setStates = (next: unknown[]) => change({
            condition: 'state', entity: rule.entity, [kind]: next.length === 1 ? next[0] : next,
        });
        const bound = (key: 'above' | 'below', label: string) => html`
            <label>${label}
                <input type="number" step="any" name=${key} .value=${String(rule[key] ?? '')}
                    @input=${(ev: Event) => {
                        const field = ev.target as HTMLInputElement;
                        const next = {...rule};
                        if (field.value === '') delete next[key];
                        else next[key] = field.valueAsNumber;
                        change(next);
                    }}>
            </label>
        `;
        return html`
            <ha-row-selector .hass=${this.hass} propertyName="entity" .selector=${{entity: {}}}
                .label=${this.t('entity', 'Entity')} .value=${rule.entity || undefined}
                @value-changed=${(ev: CustomEvent) => change({...rule, entity: ev.detail.value})}>
            </ha-row-selector>
            ${kind === 'numeric_state' ? html`
                ${validBounds(rule)
                    ? html`<p>${this.t('bounds', 'Set one or both limits. Exact boundary values are excluded.')}</p>`
                    : html`<p class="warning">${this.t('invalid_bounds', 'Enter a limit. If both are set, Above must be less than Below.')}</p>`}
                <div class="row">
                    ${bound('above', this.t('above', 'Above'))}
                    ${bound('below', this.t('below', 'Below'))}
                </div>
            ` : html`
                ${values.map((value, index) => html`
                    <div class="row">
                        <ha-row-selector .hass=${this.hass} propertyName="state" .selector=${{text: {}}}
                            .label=${this.t('raw', 'Raw state (e.g. on)')} .value=${value}
                            @value-changed=${(ev: CustomEvent) =>
                                setStates(values.map((v, i) => i === index ? ev.detail.value ?? '' : v))}>
                        </ha-row-selector>
                        ${values.length > 1 ? html`
                            <button type="button" class="remove" aria-label=${this.t('remove_state', 'Remove state')}
                                @click=${() => setStates(values.filter((_, i) => i !== index))}>
                                <ha-icon icon="mdi:minus"></ha-icon>
                            </button>
                        ` : nothing}
                    </div>
                `)}
                <button type="button" @click=${() => setStates([...values, ''])}>
                    <ha-icon icon="mdi:plus"></ha-icon>${this.t('add_state', 'Add state')}
                </button>
            `}
        `;
    }

    render(): TemplateResult {
        const rules = this.draft ?? (Array.isArray(this.rules) ? this.rules : []);
        const match = isVisible({visibility: rules}, id => this.hass?.states?.[id]?.state);
        return html`
            <header>
                <strong>${this.t('title', 'Visibility')}</strong>
                ${rules.length && !this.draft ? html`<small role="status">${match
                    ? this.t('match', 'Conditions met') : this.t('miss', 'Conditions not met')}</small>` : nothing}
            </header>
            <p>${this.t('help', 'Show when all conditions match. Leave empty to always show.')}</p>
            ${this.renderList(rules, next => this.commit(next))}
            ${this.draft ? html`
                <p role="status" class="warning">${this.t('draft',
                    'Incomplete condition. Changes here will be saved once all conditions are complete.')}</p>
                <button type="button" class="discard" @click=${() => { this.draft = undefined; }}>
                    ${this.t('discard', 'Discard unfinished changes')}
                </button>
            ` : nothing}
        `;
    }
}

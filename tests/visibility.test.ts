import {completeCondition, isVisible, visibleWidget} from '../src/core/visibility';
import type {WidgetCondition, WidgetConfig} from '../src/core/layout-types';
import {fromEditorConfig, toEditorConfig} from '../src/editors/widget-editor-adapters';

const states: Record<string, string> = {door: 'on', temperature: '-1.5', washer: 'clean', alarm: 'unavailable'};
const read = (id: string) => states[id];
const on = {condition: 'state', entity: 'door', state: 'on'};
const off = {...on, state: 'off'};
const cold = {condition: 'numeric_state', entity: 'temperature', below: 0};
const matches = (...visibility: WidgetCondition[]) => isVisible({visibility}, read);
const not = (...conditions: WidgetCondition[]) => ({condition: 'not', conditions});

describe('visibility conditions', () => {
    it('defaults to visible and requires every top-level condition', () => {
        expect(isVisible(JSON.parse('{"visibility":null}'), read)).toBe(true);
        expect(isVisible({}, read)).toBe(true);
        expect(matches()).toBe(true);
        expect(matches(on, cold)).toBe(true);
        expect(matches(on, off)).toBe(false);
    });

    it('matches exact raw states, state lists and both negative spellings', () => {
        expect(matches({entity: 'temperature', state: -1.5})).toBe(true);
        expect(matches({...on, state: 'ON'})).toBe(false);
        expect(matches({...on, state: ['other', 'on']})).toBe(true);
        expect(matches({condition: 'state', entity: 'washer', state_not: ['clean', 'idle']})).toBe(false);
        expect(matches({...off, condition: 'state_not'})).toBe(true);
        expect(matches({...on, entity: 'alarm', state: 'unavailable'})).toBe(true);
    });

    it('excludes bounds and handles zero, negative decimals and numeric strings', () => {
        expect(matches({...cold, above: '-1.51'})).toBe(true);
        expect(matches({...cold, above: -1.5})).toBe(false);
        expect(matches({...cold, below: '-1.5'})).toBe(false);
        expect(matches({...cold, above: -2, below: undefined})).toBe(true);
        expect(matches({...cold, entity: 'alarm'})).toBe(false);
    });

    it('validates nested drafts before saving, independently of live values', () => {
        expect(completeCondition(not({...on, entity: 'missing'}))).toBe(true);
        expect(completeCondition(not({...cold, above: 2}))).toBe(false);
        expect(completeCondition(not())).toBe(false);
        expect(completeCondition({...on, state: ['on', '']})).toBe(false);
    });

    it('nests AND, OR and NOT (at least one false)', () => {
        expect(matches({condition: 'or', conditions: [off, {condition: 'and', conditions: [on, cold]}]})).toBe(true);
        expect(matches(not(on, off))).toBe(true);
        expect(matches(not(on, cold))).toBe(false);
        expect(matches(not({condition: 'or', conditions: [on, off]}))).toBe(false);
        expect(matches({condition: 'or', conditions: [{...on, entity: 'missing'}, on]})).toBe(true);
    });

    it('does not accidentally match missing entities or incomplete rules under NOT', () => {
        for (const rule of [
            {...on, entity: 'missing'}, {...on, state: ''}, {...on, state: []},
            {...cold, above: 'bad'}, {...cold, below: ''}, {...cold, entity: 'alarm'},
            {condition: 'or', conditions: []}, {condition: 'time'}, {condition: 'numeric_state', entity: 'door'},
        ]) {
            expect(matches(rule)).toBe(false);
            expect(matches(not(rule))).toBe(false);
        }
    });
});

describe.each([['sensors', 'sensors'], ['action-bar', 'actions']])('%s visibility', (type, key) => {
    const first = {entity: 'door', visibility: [on]};
    const second = {entity: 'washer', visibility: [off]};
    const last = {entity: 'alarm', visibility: [on]};
    const widget: WidgetConfig = {type, visibility: [cold], [key]: [first, second, last]};

    it('filters in order without losing hidden editor data or resetting unchanged config', () => {
        const rendered = visibleWidget(widget, read);
        expect(rendered?.[key]).toEqual([first, last]);
        expect(visibleWidget(widget, read, rendered)).toBe(rendered);
        expect(visibleWidget(widget, id => id === 'door' ? 'off' : read(id), rendered)?.[key]).toEqual([second]);
        expect(widget[key]).toEqual([first, second, last]);
        const saved = fromEditorConfig(widget, toEditorConfig(widget));
        expect(saved.visibility).toEqual([cold]);
        expect(saved[key]).toEqual(widget[key]);
    });

    it('removes the host when every item is hidden or the widget itself is hidden', () => {
        expect(visibleWidget({...widget, [key]: []}, read)).toBeUndefined();
        expect(visibleWidget({...widget, [key]: [second]}, read)).toBeUndefined();
        expect(visibleWidget({...widget, visibility: [off]}, read)).toBeUndefined();
        expect(visibleWidget({type: 'clock', visibility: [off]}, read)).toBeUndefined();
    });
});

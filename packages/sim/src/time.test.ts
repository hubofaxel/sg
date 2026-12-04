import { expect, it } from 'vitest';
import { toTicks } from './time';

it.each([
	[0, 0],
	[0.25, 15],
	[0.22, 13],
	[0.18, 11],
	[0.005, 1],
])('converts %d seconds to %d ticks', (seconds, ticks) => {
	expect(toTicks(seconds)).toBe(ticks);
});
it('rejects invalid authored durations', () => {
	for (const seconds of [-1, NaN, Infinity]) expect(() => toTicks(seconds)).toThrow();
});

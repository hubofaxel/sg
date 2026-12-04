import { expect, it } from 'vitest';
import { hash32, rand01 } from './rand';

it('pins keyed layout and drop vectors', () => {
	expect([
		hash32(0, 0),
		hash32(1, 1, 0, 0, 2, 0, 3),
		hash32(0xffffffff, 7, 42),
		hash32(1, 2, 3, 4),
		hash32(1, 2, 4, 3),
	]).toEqual([2856213345, 867307868, 2895375373, 2067195151, 2532012931]);
});
it('samples [0, 1) independently by structural key', () => {
	for (const domain of [1, 2, 3]) {
		const values = Array.from({ length: 10000 }, (_, i) => rand01(41, domain, i));
		expect(Math.min(...values)).toBeGreaterThanOrEqual(0);
		expect(Math.max(...values)).toBeLessThan(1);
		expect(Math.abs(values.reduce((s, n) => s + n, 0) / values.length - 0.5)).toBeLessThan(0.02);
	}
});

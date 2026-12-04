import { expect, it } from 'vitest';
import { hitTime } from './collision';

function segment(fromX: number, fromY: number, x: number, y: number) {
	return { fromX, fromY, x, y, w: 2, h: 2, offsetX: 0, offsetY: 0, vx: 0, vy: 0 };
}
it('uses relative motion across both axes and respects authored offsets', () => {
	const a = segment(0, 0, 10, 10),
		b = segment(10, 10, 0, 0);
	expect(hitTime(a, b)).toBe(0.4);
	expect(hitTime(segment(0, 0, 10, 0), { ...segment(4, 3, 4, 3), offsetY: -2 })).toBe(0.2);
});
it('excludes edge contact, including one endpoint and a grazed corner', () => {
	expect(hitTime(segment(0, 0, 10, 0), segment(4, 2, 4, 2))).toBeNull();
	expect(hitTime(segment(0, 0, 2, 0), segment(4, 0, 4, 0))).toBeNull();
	expect(hitTime(segment(0, 0, 10, 10), segment(6, 2, 6, 2))).toBeNull();
	expect(hitTime(segment(0, 0, 0, 0), segment(1, 1, 1, 1))).toBe(0);
});

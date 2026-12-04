import type { Body } from './model';

// Relative segment against the open Minkowski rectangle. An edge-only graze or
// contact solely at the final endpoint has zero overlap duration.
export function hitTime(a: Body, b: Body): number | null {
	const startX = a.fromX + a.offsetX - b.fromX - b.offsetX;
	const startY = a.fromY + a.offsetY - b.fromY - b.offsetY;
	const dx = a.x - a.fromX - (b.x - b.fromX);
	const dy = a.y - a.fromY - (b.y - b.fromY);
	let enter = 0,
		leave = 1;
	function axis(start: number, delta: number, half: number): boolean {
		if (delta === 0) return Math.abs(start) < half;
		const edge1 = (-half - start) / delta;
		const edge2 = (half - start) / delta;
		enter = Math.max(enter, Math.min(edge1, edge2));
		leave = Math.min(leave, Math.max(edge1, edge2));
		return enter < leave;
	}
	if (!axis(startX, dx, (a.w + b.w) / 2) || !axis(startY, dy, (a.h + b.h) / 2)) return null;
	return enter;
}

const PI = Math.PI;
const HALF_PI = PI / 2;
const TWO_PI = 2 * PI;

// Reduce to [-π/2, π/2], then evaluate sin's odd Taylor polynomial through x^13.
export function dsin(radians: number): number {
	let x = radians % TWO_PI;
	if (x > PI) x -= TWO_PI;
	if (x < -PI) x += TWO_PI;
	if (x > HALF_PI) x = PI - x;
	if (x < -HALF_PI) x = -PI - x;
	const x2 = x * x;
	let series = 1 / 6227020800;
	series = -1 / 39916800 + x2 * series;
	series = 1 / 362880 + x2 * series;
	series = -1 / 5040 + x2 * series;
	series = 1 / 120 + x2 * series;
	series = -1 / 6 + x2 * series;
	return x * (1 + x2 * series);
}

export function dcos(radians: number): number {
	return dsin(radians + HALF_PI);
}

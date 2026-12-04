export const TICK_HZ = 60;
export const DT = 1 / TICK_HZ;
export const SIM_VERSION = 1;

export function toTicks(seconds: number): number {
	if (!Number.isFinite(seconds) || seconds < 0)
		throw new RangeError('Expected finite, nonnegative seconds');
	return seconds === 0 ? 0 : Math.max(1, Math.round(seconds * TICK_HZ));
}

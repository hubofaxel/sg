import { TICK_HZ } from '@sg/sim';

/** Impact holds affect drawing only. Pause/resume discards all intervening wall time. */
export class FixedStepClock {
	private accumulated = 0;
	private impactMs = 0;
	private discardNextDelta = false;

	holdImpact(ms: number): void {
		this.impactMs = Math.max(this.impactMs, ms);
	}

	resetAfterPause(): void {
		this.accumulated = 0;
		this.impactMs = 0;
		this.discardNextDelta = true;
	}

	frame(deltaMs: number, takeStep: () => void, draw: () => void): void {
		const elapsed = this.discardNextDelta ? 0 : Math.min(Math.max(0, deltaMs), 100);
		this.discardNextDelta = false;
		this.impactMs -= elapsed;
		// Units of ms × Hz avoid accumulating roundoff from repeated 1000/60 subtraction.
		this.accumulated += elapsed * TICK_HZ;
		let steps = 0;
		while (this.accumulated >= 1000 && steps < 5) {
			this.accumulated -= 1000;
			takeStep();
			steps++;
		}
		if (steps === 5) this.accumulated %= 1000;
		if (this.impactMs <= 0) draw();
	}
}

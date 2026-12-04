import { firstContactContent, tuning } from '@sg/content';
import { createSim, hashState, initialState, type SimEvent, step, type TickInput } from '@sg/sim';
import { expect, it } from 'vitest';
import { FixedStepClock } from './FixedStepClock';

it('takes at most five steps and preserves the fractional remainder, then drops stale pause time', () => {
	const clock = new FixedStepClock();
	let ticks = 0;
	const frame = (ms: number) =>
		clock.frame(
			ms,
			() => ticks++,
			() => {},
		);
	frame(8);
	frame(800);
	expect(ticks).toBe(5);
	frame(9);
	expect(ticks).toBe(6);
	frame(12);
	clock.resetAfterPause();
	frame(1200);
	frame(8);
	expect(ticks).toBe(6);
	frame(9);
	expect(ticks).toBe(7);
});

function runWithImpact(impact: boolean) {
	const sim = createSim({ content: firstContactContent, tuning });
	const state = initialState(sim, { stageIndex: 0, runSeed: 42 });
	const clock = new FixedStepClock();
	const inputs: TickInput[] = [],
		events: SimEvent[] = [],
		hashes: string[] = [];
	let draws = 0;
	for (let frame = 0; frame < 225; frame++) {
		const dt = frame % 7 === 0 ? 90 : 13;
		const target = frame < 70 ? 184 : 328;
		let action: TickInput['action'] = frame % 7 === 0 ? 'advance' : undefined;
		clock.frame(
			dt,
			() => {
				const input: TickInput = {
					move: { mode: 'target', x: target, y: 520 },
					...(action ? { action } : {}),
				};
				action = undefined;
				inputs.push(input);
				const emitted: SimEvent[] = [];
				step(sim, state, input, emitted);
				events.push(...emitted);
				hashes.push(hashState(state));
				if (impact && emitted.some((e) => e.type === 'enemy-killed')) clock.holdImpact(50);
			},
			() => draws++,
		);
	}
	return { inputs, events, hashes, draws };
}

it('samples absolute targets and single actions on catch-up ticks even when the impact pose is held', () => {
	const baseline = runWithImpact(false),
		withImpact = runWithImpact(true);
	expect(withImpact.draws).toBeLessThan(baseline.draws);
	expect(withImpact.inputs).toEqual(baseline.inputs);
	expect(withImpact.events).toEqual(baseline.events);
	expect(withImpact.hashes).toEqual(baseline.hashes);
	expect(withImpact.inputs.slice(0, 5).map((i) => i.action)).toEqual([
		'advance',
		undefined,
		undefined,
		undefined,
		undefined,
	]);
	expect(withImpact.inputs.slice(0, 5).map((i) => i.move.x)).toEqual([184, 184, 184, 184, 184]);
});

import { firstContactContent, resolveTuning } from '@sg/content';
import { createSim, initialState, type SimEvent, step } from '@sg/sim';
import { expect, it } from 'vitest';
import { BreachFeedback, warningFrame, warningSpans } from './BreachFeedback';

it('maps hitbox offsets and widths to clipped spans, starting exactly 90 units above the edge', () => {
	const enemy = { id: 1, x: 0, y: 500, w: 30, h: 10, offsetX: 5, offsetY: 5 };
	expect(
		warningSpans(
			[
				enemy,
				{ ...enemy, id: 2, x: 100, y: 499 },
				{ ...enemy, id: 3, x: 799 },
				{ ...enemy, id: 4, x: 850 },
			],
			800,
			600,
		),
	).toEqual([
		{ id: 1, left: 0, right: 20 },
		{ id: 3, left: 789, right: 800 },
	]);
});

it('keeps the bright warning frame under reduced motion while normal warnings pulse', () => {
	const ticks = [6, 12, 23, 24];
	expect(ticks.map((tick) => warningFrame(tick, true))).toEqual([0, 0, 0, 0]);
	expect(ticks.map((tick) => warningFrame(tick, false))).toEqual([0, 1, 1, 0]);
});

function play(rule: 'life' | 'meter') {
	const sim = createSim({
		content: firstContactContent,
		tuning: resolveTuning('landscape-baseline', rule),
	});
	const state = initialState(sim, { stageIndex: 0, runSeed: 42 });
	const feedback = new BreachFeedback(sim.tuning.escape, state.run.lives);
	const frames: {
		event: string;
		message: string[];
		sounds: string[];
		marks: number;
		lives: number;
	}[] = [];
	let warnings = 0;
	for (
		let tick = 0;
		tick < 1500 && state.phase === 'playing' && state.progress.waveIndex < 2;
		tick++
	) {
		const events: SimEvent[] = [];
		const move =
			state.progress.waveIndex === 0
				? { mode: 'velocity' as const, x: 0, y: 0 }
				: { mode: 'target' as const, x: state.enemies[0]?.x ?? 184, y: 520 };
		step(sim, state, { move }, events);
		const cues = feedback.update(warningSpans(state.enemies, 800, 600), events);
		warnings += cues.filter((c) => c.sound === 'sfx-telegraph').length;
		for (const event of events.filter(
			(e) =>
				e.type === 'enemy-escaped' || e.type === 'breach-marks-changed' || e.type === 'player-hit',
		)) {
			frames.push({
				event: event.type,
				message: cues.flatMap((c) => (c.message ? [c.message] : [])),
				sounds: cues.flatMap((c) => (c.sound ? [c.sound] : [])),
				marks: feedback.marks,
				lives: feedback.lives,
			});
		}
		expect([feedback.marks, feedback.lives]).toEqual([state.breach.marks, state.run.lives]);
	}
	return { frames, feedback, warnings };
}

it('legacy HUD explains all three life losses even muted, and sounds a single warning per approaching enemy', () => {
	const { frames, feedback, warnings } = play('life');
	expect(feedback.hint).toBe('Each escape costs one life');
	const escapes = frames.filter((f) => f.event === 'enemy-escaped');
	expect(escapes.map((f) => f.lives)).toEqual([2, 1, 0]);
	expect(escapes.every((f) => f.message.includes('BREACH · LIFE LOST'))).toBe(true);
	expect(escapes.filter((f) => f.sounds.includes('sfx-low-health')).map((f) => f.lives)).toEqual([
		1,
	]);
	// The fourth drone enters the band just before the third escape ends this run.
	expect(warnings).toBe(4);
});

it('shows every mark, reset and clean-wave recovery from the recoverable fixture and clears on a fresh run', () => {
	const { frames, feedback } = play('meter');
	const markFrames = frames.filter((f) => f.event === 'breach-marks-changed');
	expect(markFrames.map((f) => [f.marks, f.lives])).toEqual([
		[1, 3],
		[2, 3],
		[0, 2],
		[1, 2],
		[0, 2],
	]);
	expect(markFrames.at(-1)?.message).toContain('CLEAN WAVE · BREACH RECOVERED');
	expect(feedback.hint).toContain('0/3');
	const fresh = new BreachFeedback(resolveTuning('landscape-baseline', 'meter').escape, 3);
	expect([fresh.marks, fresh.escapes, fresh.lives]).toEqual([0, 0, 3]);
	const [hit] = fresh.update(
		[],
		[{ type: 'player-hit', cause: 'bullet', lives: 2, tick: 1, waveIndex: 0 }],
	);
	expect(hit).toEqual({ message: 'HIT BY ENEMY FIRE', sound: 'sfx-hit' });
	expect(markFrames[0].sounds).not.toContain('sfx-hit');
});

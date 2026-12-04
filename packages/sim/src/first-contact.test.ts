import { firstContactContent as content, resolveTuning, tuning } from '@sg/content';
import { expect, it } from 'vitest';
import {
	type Bullet,
	cloneState,
	createSim,
	hashData,
	hashState,
	initialState,
	rand01,
	type SimEvent,
	type SimState,
	step,
	type TickInput,
} from './index';

const idle: TickInput = { move: { mode: 'velocity', x: 0, y: 0 } };
const baseline = createSim({ content, tuning });
const start = (runSeed = 0) => initialState(baseline, { stageIndex: 0, runSeed });
function intercept(state: SimState): TickInput {
	return { move: { mode: 'target', x: state.enemies[0]?.x ?? 184, y: 520 } };
}
function bullet(state: SimState, x: number, y: number, vx = 0, vy = 0): Bullet {
	return {
		id: state.nextId++,
		x,
		y,
		fromX: x,
		fromY: y,
		vx,
		vy,
		w: 4,
		h: 8,
		offsetX: 0,
		offsetY: 0,
		damage: 10,
	};
}

it('pins the legacy opening escape sequence from the fixed tick schedule', () => {
	const state = start();
	const events: SimEvent[] = [];
	for (let t = 0; t < 500; t++) step(baseline, state, idle, events);
	expect(events.filter((e) => e.type === 'enemy-spawned').map((e) => [e.tick, e.x])).toEqual([
		[120, 184],
		[150, 328],
		[180, 472],
		[210, 616],
	]);
	// At tick 375 the first drone touches the line: -20 + 256 * 2.5 = 620.
	// Strict crossing occurs on its next integration step. Other drones follow 30 ticks apart.
	expect(
		events.filter((e) => e.type === 'player-hit').map((e) => [e.tick, e.cause, e.lives]),
	).toEqual([
		[376, 'escape', 2],
		[406, 'escape', 1],
		[436, 'escape', 0],
	]);
	expect([state.tick, state.outcome]).toEqual([436, 'game-over']);
	expect(events.filter((e) => e.type === 'run-ended')).toHaveLength(1);
});
it('can intercept all four opening drones without a lost life', () => {
	const state = start();
	const events: SimEvent[] = [];
	for (let t = 0; t < 500 && state.progress.waveIndex === 0; t++)
		step(baseline, state, intercept(state), events);
	expect(events.filter((e) => e.type === 'enemy-killed').map((e) => e.tick)).toEqual([
		125, 191, 233, 275,
	]);
	expect([state.tick, state.progress.waveIndex, state.run.score, state.run.lives]).toEqual([
		275, 1, 40, 3,
	]);
});
it.each([
	['landscape-baseline', [287, 589, 940]],
	['portrait-trial', [306, 586, 943]],
] as const)('clears all three waves with the starter ship in %s', (field, clearTicks) => {
	for (const breach of ['life', 'meter'] as const) {
		const sim = createSim({ content, tuning: resolveTuning(field, breach) });
		const state = initialState(sim, { stageIndex: 0, runSeed: 42 });
		const events: SimEvent[] = [];
		expect(state.run.lives).toBe(3);
		// Track the oldest visible enemy and hold position between targets.
		while (state.phase === 'playing' && state.tick < 3600) {
			const x = state.enemies[0]?.x ?? state.player.x;
			const y = sim.tuning.player.startY;
			step(sim, state, { move: { mode: 'target', x, y } }, events);
		}
		expect(events.filter((e) => e.type === 'wave-cleared').map((e) => e.tick)).toEqual(clearTicks);
		expect([state.outcome, state.tick, state.run.lives, state.run.score]).toEqual([
			'pilot-complete',
			clearTicks[2],
			3,
			185,
		]);
	}
});
it('keeps the six scattered drones fixed across run seeds and completes the three-wave pilot', () => {
	const traces = Array.from({ length: 20 }, (_, seed) => {
		const state = start(seed);
		state.run.lives = 100;
		const events: SimEvent[] = [];
		for (let t = 0; t < 3600 && state.phase === 'playing'; t++) step(baseline, state, idle, events);
		expect(state.outcome).toBe('pilot-complete');
		expect(events.filter((e) => e.type === 'wave-cleared').map((e) => e.waveIndex)).toEqual([
			0, 1, 2,
		]);
		return events
			.filter((e) => e.type === 'enemy-spawned')
			.filter((e) => e.waveIndex === 2)
			.map((e) => [e.enemyId, e.x]);
	});
	expect(traces[0].filter(([id]) => id === 'enemy-drone')).toHaveLength(6);
	expect(traces[0]).toContainEqual(['enemy-weaver', 400]);
	for (const trace of traces.slice(1)) expect(trace).toEqual(traces[0]);
	const variant = createSim({
		content: { ...content, campaign: { ...content.campaign, layoutSeed: 12345 } },
		tuning,
	});
	expect(variant.waves[2]).not.toEqual(baseline.waves[2]);
	expect(variant.waves[0]).toEqual(baseline.waves[0]);
});
it('matches normalized opening spacing and breach timing in both field profiles', () => {
	const portrait = createSim({ content, tuning: resolveTuning('portrait-trial', 'life') });
	const state = initialState(portrait, { stageIndex: 0, runSeed: 0 });
	const events: SimEvent[] = [];
	for (let t = 0; t < 500; t++) step(portrait, state, idle, events);
	expect(events.filter((e) => e.type === 'player-hit').map((e) => e.tick)).toEqual([376, 406, 436]);
	const spawned = events.filter((e) => e.type === 'enemy-spawned');
	for (const [i, x] of [184, 328, 472, 616].entries())
		expect(spawned[i].x / portrait.tuning.field.width).toBeCloseTo(x / 800, 12);
});
it('resolves a fast touch crossing a moving bullet and caps the alternate follow mode', () => {
	const state = start();
	state.enemyBullets.push(bullet(state, 300, 520, 60));
	step(baseline, state, { move: { mode: 'target', x: 184, y: 520 } }, []);
	expect(state.run.lives).toBe(2);
	expect(state.player.x).toBe(184);
	const capped = createSim({
		content,
		tuning: { ...tuning, player: { ...tuning.player, follow: 'capped' } },
	});
	const capState = initialState(capped, { stageIndex: 0, runSeed: 1 });
	step(capped, capState, { move: { mode: 'target', x: 184, y: 520 } }, []);
	expect(capState.player.x).toBe(395);
});
it('opens the hit window precisely 96 ticks after a bullet hit', () => {
	const state = start();
	const events: SimEvent[] = [];
	state.enemyBullets.push(bullet(state, 400, 520));
	step(baseline, state, idle, events);
	for (let n = 0; n < 9; n++) step(baseline, state, idle, events);
	state.enemyBullets.push(bullet(state, 400, 520));
	while (state.tick < 96) step(baseline, state, idle, events);
	expect(state.run.lives).toBe(2);
	step(baseline, state, idle, events);
	expect(events.filter((e) => e.type === 'player-hit').map((e) => e.tick)).toEqual([1, 97]);
	const guarded = createSim({
		content,
		tuning: { ...tuning, escape: { ...tuning.escape, respectsInvulnerability: true } },
	});
	const guardedState = initialState(guarded, { runSeed: 0, stageIndex: 0 });
	for (let t = 0; t < 436; t++) step(guarded, guardedState, idle, []);
	expect(guardedState.run.lives).toBe(2);
});
it('tracks three breaches per life and only recovers marks on a clean wave', () => {
	const sim = createSim({ content, tuning: resolveTuning('landscape-baseline', 'meter') });
	const state = initialState(sim, { runSeed: 5, stageIndex: 0 });
	const events: SimEvent[] = [];
	while (state.progress.waveIndex === 0) step(sim, state, idle, events);
	expect(state.breach.marks).toBe(1);
	expect(state.run.lives).toBe(2);
	expect(events.filter((e) => e.type === 'breach-marks-changed').map((e) => e.marks)).toEqual([
		1, 2, 0, 1,
	]);
	while (state.progress.waveIndex === 1) step(sim, state, intercept(state), events);
	expect(state.breach.marks).toBe(0);
	expect(events.filter((e) => e.waveIndex === 1 && e.type === 'enemy-escaped')).toHaveLength(0);
	expect(events.filter((e) => e.waveIndex === 1 && e.type === 'breach-marks-changed')).toHaveLength(
		1,
	);
});

it('applies a lethal same-tick interception before breach and picks the earliest hit on a bullet path', () => {
	const state = start(),
		events: SimEvent[] = [];
	while (state.tick < 180) step(baseline, state, idle, events);
	state.playerBullets.length = 0;
	const [older, younger] = state.enemies;
	older.x = 200;
	older.y = 619;
	younger.x = 200;
	younger.y = 400;
	state.playerBullets.push(bullet(state, 200, 700, 0, -20000));
	step(baseline, state, idle, events);
	expect(events.filter((e) => e.type === 'enemy-killed').map((e) => e.id)).toEqual([older.id]);
	expect(events.filter((e) => e.type === 'enemy-escaped')).toHaveLength(0);
	expect(state.run.lives).toBe(3);
	// Now put the older ID later in the shot's path.
	const other = start();
	while (other.tick < 180) step(baseline, other, idle, []);
	other.playerBullets.length = 0;
	other.enemies[0].x = other.enemies[1].x = 200;
	other.enemies[0].y = 300;
	other.enemies[1].y = 500;
	const targetId = other.enemies[1].id;
	other.playerBullets.push(bullet(other, 200, 600, 0, -22000));
	const frame: SimEvent[] = [];
	step(baseline, other, idle, frame);
	expect(frame.find((e) => e.type === 'enemy-killed')?.id).toBe(targetId);
});

it('resumes a cloned run with identical per-tick hashes and events', () => {
	const state = start(31415);
	state.run.lives = 100;
	for (let t = 0; t < 186; t++) step(baseline, state, idle, []);
	const copy = cloneState(state);
	for (let i = 0; i < 3600; i++) {
		const tick: TickInput = {
			move: { mode: 'velocity', x: rand01(31, 1, i) * 2 - 1, y: rand01(31, 2, i) * 2 - 1 },
		};
		const a: SimEvent[] = [],
			b: SimEvent[] = [];
		step(baseline, state, tick, a);
		step(baseline, copy, tick, b);
		if (hashState(state) !== hashState(copy) || JSON.stringify(a) !== JSON.stringify(b))
			throw new Error(`Diverged at tick ${i}`);
	}
	copy.player.x += 1;
	expect(state.player.x).not.toBe(copy.player.x);
	expect(hashData({ z: [1, 2], a: -0 })).toBe(hashData({ a: -0, z: [1, 2] }));
	expect(hashData(-0)).not.toBe(hashData(0));
});
it('keeps finite coordinates, ordered live entity IDs, positive bounds and nonnegative lives', () => {
	for (let seed = 0; seed < 200; seed++) {
		const state = start(seed);
		for (let tick = 0; tick < 1800; tick++) {
			const x = rand01(seed, 1, tick),
				y = rand01(seed, 2, tick);
			const mode = tick % 2 === 0 ? 'velocity' : 'target';
			step(
				baseline,
				state,
				{
					move: {
						mode,
						x: mode === 'velocity' ? 2 * x - 1 : x * 1000 - 100,
						y: mode === 'velocity' ? 2 * y - 1 : y * 800 - 100,
					},
				},
				[],
			);
			const { player } = state;
			const margin = tuning.player.clampMargin;
			if (
				state.run.lives < 0 ||
				!Number.isFinite(player.x + player.y) ||
				player.x < margin ||
				player.x > tuning.field.width - margin ||
				player.y < margin ||
				player.y > tuning.field.height - margin
			)
				throw new Error(`Invalid player state at ${seed}/${tick}`);
			for (const list of [state.enemies, state.playerBullets, state.enemyBullets]) {
				let previous = 0;
				for (const obj of list) {
					if (obj.id <= previous || !Number.isFinite(obj.x + obj.y))
						throw new Error(`Invalid entity at ${seed}/${tick}`);
					previous = obj.id;
				}
			}
		}
	}
});

import { readFileSync, writeFileSync } from 'node:fs';
import { firstContactContent, resolveTuning } from '@sg/content';
import {
	createSim,
	hashState,
	initialState,
	type SimEvent,
	type SimState,
	step,
	type TickInput,
} from '@sg/sim';
import { makeReplayHeader, parsePilotReplay, ReplayCursor, ReplayRecorder } from '@sg/sim/replay';

const idle: TickInput = { move: { mode: 'velocity', x: 0, y: 0 } };
const MAX_PILOT_TICKS = 7200;

function record(scenario: string, path: string) {
	if (!['idle', 'intercept', 'sweep'].includes(scenario))
		throw new Error(`Unknown pilot scenario ${scenario}`);
	const sim = createSim({
		content: firstContactContent,
		tuning: resolveTuning('landscape-baseline', 'life'),
	});
	const state = initialState(sim, { runSeed: 42, stageIndex: 0 });
	const writer = new ReplayRecorder(
		makeReplayHeader(sim, 'landscape-baseline', 'life', 'uncapped', 42),
	);
	let swept = false;
	for (let i = 0; i < MAX_PILOT_TICKS; i++) {
		let input = idle;
		if (scenario !== 'idle')
			input =
				scenario === 'sweep' && state.progress.waveIndex === 2
					? sweepInput(state)
					: { move: { mode: 'target', x: state.enemies[0]?.x ?? 184, y: 520 } };
		const events: SimEvent[] = [];
		const previousX = state.player.x,
			previousY = state.player.y;
		step(sim, state, input, events);
		writer.append(input, state, events);
		if (
			scenario === 'sweep' &&
			events.some((e) => e.type === 'player-hit' && e.cause === 'bullet') &&
			Math.abs(state.player.x - previousX) + Math.abs(state.player.y - previousY) > 100
		)
			swept = true;
		const reached =
			scenario === 'idle'
				? state.phase === 'ended'
				: scenario === 'intercept'
					? events.some((e) => e.type === 'wave-cleared')
					: swept;
		if (reached) {
			writeFileSync(path, writer.serialize(state));
			return { scenario, path, tick: state.tick, score: state.run.score, swept };
		}
		if (state.phase === 'ended') break;
	}
	throw new Error(`Fixture failed to reach ${scenario} acceptance`);
}

function sweepInput(state: SimState): TickInput {
	// Wait at the right edge, then cross an aimed shot while both endpoints are clear.
	const shot = state.enemyBullets.find((b) => b.y > 80 && b.y < 530 && b.x > 40 && b.x < 740);
	if (shot && Math.abs(state.player.x - shot.x) > 55) {
		const x = state.player.x > shot.x ? Math.max(12, shot.x - 100) : Math.min(788, shot.x + 100);
		return {
			move: {
				mode: 'target',
				x,
				y: shot.y + ((shot.y - state.player.y) * 100) / Math.abs(state.player.x - shot.x),
			},
		};
	}
	return { move: { mode: 'target', x: 782, y: 170 } };
}

function replay(path: string) {
	const data = parsePilotReplay(readFileSync(path, 'utf8'));
	const { fieldProfile, breach, follow, runSeed } = data.header;
	const sim = createSim({
		content: firstContactContent,
		tuning: resolveTuning(fieldProfile, breach, follow),
	});
	const state = initialState(sim, { stageIndex: 0, runSeed });
	const cursor = new ReplayCursor(
		data,
		makeReplayHeader(sim, fieldProfile, breach, follow, runSeed),
	);
	let eventCount = 0;
	while (!cursor.finished) {
		const events: SimEvent[] = [];
		step(sim, state, cursor.nextInput(), events);
		cursor.verify(state, events);
		eventCount += events.length;
	}
	return {
		status: 'passed',
		tick: state.tick,
		events: eventCount,
		stateHash: hashState(state),
		outcome: state.outcome,
	};
}
try {
	const [command, arg, path, ...extra] = process.argv.slice(2);
	if (extra.length) throw new Error('Unexpected trailing arguments');
	if (command === 'record' && arg && path) console.log(JSON.stringify(record(arg, path)));
	else if (command === 'replay' && arg && !path) console.log(JSON.stringify(replay(arg)));
	else
		throw new Error(
			'Usage: pnpm sim record <idle|intercept|sweep> <output.jsonl> or pnpm sim replay <file.jsonl>',
		);
} catch (error) {
	console.error(error instanceof Error ? error.message : String(error));
	process.exitCode = 1;
}

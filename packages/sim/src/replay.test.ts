import { firstContactContent as content, resolveTuning } from '@sg/content';
import { describe, expect, it } from 'vitest';
import { createSim, hashState, initialState, type SimEvent, step, type TickInput } from './index';
import { makeReplayHeader, parsePilotReplay, ReplayCursor, ReplayRecorder } from './replay';

const sim = createSim({ content, tuning: resolveTuning('landscape-baseline', 'life') });
const header = makeReplayHeader(sim, 'landscape-baseline', 'life', 'uncapped', 42);
const idle: TickInput = { move: { mode: 'velocity', x: 0, y: 0 } };
const right: TickInput = { move: { mode: 'velocity', x: 1, y: 0 } };
const target: TickInput = { move: { mode: 'target', x: 520, y: 520 } };
const start = () => initialState(sim, { stageIndex: 0, runSeed: header.runSeed });

function record(ticks: number, inputFor: (tick: number) => TickInput = () => idle) {
	const state = start();
	const recorder = new ReplayRecorder(header);
	for (let tick = 1; tick <= ticks && state.phase === 'playing'; tick++) {
		const events: SimEvent[] = [];
		const input = inputFor(tick);
		step(sim, state, input, events);
		recorder.append(input, state, events);
	}
	return { text: recorder.serialize(state), state };
}

function play(source: string) {
	const replay = parsePilotReplay(source);
	const cursor = new ReplayCursor(replay, header);
	const state = start();
	while (!cursor.finished) {
		const events: SimEvent[] = [];
		step(sim, state, cursor.nextInput(), events);
		cursor.verify(state, events);
	}
	return state;
}

function encode(replay: ReturnType<typeof parsePilotReplay>): string {
	return [replay.header, ...replay.inputs, ...replay.frames, replay.end]
		.map((record) => JSON.stringify(record))
		.join('\n');
}

const partial = record(12, (t) => (t <= 3 ? idle : t <= 6 ? right : target));

describe('pilot replay round trips', () => {
	it('records individual changes and compresses held human input, including a partial run', () => {
		const replay = parsePilotReplay(partial.text.replaceAll('\n', '\r\n'));
		expect(replay.inputs).toEqual([
			{ n: 3, move: ['v', 0, 0] },
			{ n: 3, move: ['v', 1, 0] },
			{ n: 6, move: ['t', 520, 520] },
		]);
		expect(replay.end).toEqual({ end: true, t: 12, h: hashState(partial.state), outcome: null });
		expect(play(partial.text)).toEqual(partial.state);
	});
	it('plays and verifies every tick, event and final outcome of an idle complete run', () => {
		const result = record(600);
		const replay = parsePilotReplay(result.text);
		expect(replay.inputs).toEqual([{ n: 436, move: ['v', 0, 0] }]);
		expect(replay.frames[435].e?.map((e) => e.type)).toEqual([
			'player-fired',
			'enemy-escaped',
			'player-hit',
			'run-ended',
		]);
		expect(play(result.text)).toEqual(result.state);
		expect(replay.end.outcome).toBe('game-over');
	});
	it.each(['advance', { pick: 1 }] as const)(
		'preserves one %j action during an otherwise constant drag',
		(action) => {
			const capture = record(7, (tick) => (tick === 4 ? { ...target, action } : target));
			const replay = parsePilotReplay(capture.text);
			expect(replay.inputs).toEqual([
				{ n: 3, move: ['t', 520, 520] },
				{ n: 1, move: ['t', 520, 520], action },
				{ n: 3, move: ['t', 520, 520] },
			]);
			const cursor = new ReplayCursor(replay, header);
			const state = start();
			const actions = [];
			while (!cursor.finished) {
				const input = cursor.nextInput();
				const events: SimEvent[] = [];
				step(sim, state, input, events);
				if (input.action !== undefined) actions.push([state.tick, input.action]);
				cursor.verify(state, events);
			}
			expect(actions).toEqual([[4, action]]);
			expect(state).toEqual(capture.state);
			replay.inputs[1].n = 2;
			replay.inputs[2].n--;
			expect(() => parsePilotReplay(encode(replay))).toThrow(/one-shot action/);
		},
	);
	it('checks recorder/cursor sequencing', () => {
		const rec = new ReplayRecorder(header);
		expect(() => rec.append(idle, start(), [])).toThrow(/tick/);
		const state = start();
		const data = parsePilotReplay(record(1).text);
		const cursor = new ReplayCursor(data, header);
		expect(() => cursor.verify(state, [])).toThrow();
		const events: SimEvent[] = [];
		step(sim, state, cursor.nextInput(), events);
		expect(() => cursor.nextInput()).toThrow();
		cursor.verify(state, events);
		expect(cursor.finished).toBe(true);
		expect(() => cursor.nextInput()).toThrow();
	});
});

describe('input and checkpoint diagnostics', () => {
	it('identifies the first differing state field for an altered drag with identical events', () => {
		const replay = parsePilotReplay(partial.text);
		replay.inputs[1].move = ['v', -1, 0];
		expect(() => play(encode(replay))).toThrow(/tick 4: state\.player\b/);
	});
	it('identifies the first differing event and tick from a modified input', () => {
		const replay = parsePilotReplay(partial.text);
		replay.inputs[0].move = ['t', 200, 520];
		expect(() => play(encode(replay))).toThrow(/tick 1: event 1\b.*player-fired/);
	});
	it('rejects an altered event while the state checkpoint still matches', () => {
		const replay = parsePilotReplay(partial.text);
		replay.frames[0].e?.shift();
		expect(() => play(encode(replay))).toThrow(/tick 1: event 0/);
	});
	it('rejects a syntactically valid but incorrect state hash at its own tick', () => {
		const replay = parsePilotReplay(partial.text);
		replay.frames[7].h = '0'.repeat(16);
		expect(() => play(encode(replay))).toThrow(/tick 8/);
	});
	it('rejects incompatible content, resolved rule, seed or field before sampling input', () => {
		for (const replacement of [
			{ contentHash: '0000000000000000' },
			{ runSeed: 43 },
			{ layoutSeed: (header.layoutSeed + 1) >>> 0 },
			{ fieldProfile: 'portrait-trial' },
			{ breach: 'meter' },
			{ follow: 'capped' },
		]) {
			const replay = parsePilotReplay(partial.text);
			Object.assign(replay.header, replacement);
			expect(() => new ReplayCursor(replay, header)).toThrow(/header/);
		}
		expect(() => makeReplayHeader(sim, 'portrait-trial', 'life', 'uncapped', 42)).toThrow();
	});
	it('rejects a final outcome inconsistent with a complete or partial capture', () => {
		const replay = parsePilotReplay(partial.text);
		replay.end.outcome = 'game-over';
		expect(() => play(encode(replay))).toThrow(/tick 12: outcome/);
	});
	it('reports an invalid field digest even when the aggregate hash matches', () => {
		const replay = parsePilotReplay(partial.text);
		replay.frames[4].d.player = '0'.repeat(16);
		expect(() => play(encode(replay))).toThrow(/tick 5.*player/);
	});
	it('rejects a missing initial field digest', () => {
		const replay = parsePilotReplay(partial.text);
		delete replay.frames[0].d.seeds;
		expect(() => play(encode(replay))).toThrow(/tick 1.*seeds/);
	});
	it('rejects a field digest with an unknown state key', () => {
		const replay = parsePilotReplay(partial.text);
		replay.frames[5].d.unexpected = '0'.repeat(16);
		expect(() => play(encode(replay))).toThrow(/tick 6.*unexpected/);
	});
});

describe('malformed and truncated files', () => {
	it.each([
		{ version: 2 },
		{ simVersion: header.simVersion + 1 },
		{ layoutSeed: -1 },
		{ runSeed: 4294967296 },
		{ fieldProfile: ['portrait-trial'] },
		{ follow: ['capped'] },
		{ breach: ['life'] },
		{ fieldProfile: 'wide' },
	])('rejects malformed or incompatible header %#', (replacement) => {
		const replay = parsePilotReplay(partial.text);
		Object.assign(replay.header, replacement);
		expect(() => parsePilotReplay(encode(replay))).toThrow(/header/);
	});
	it('rejects a missing end marker, dropped input or out-of-order/tampered checkpoint', () => {
		const replay = parsePilotReplay(partial.text);
		const lines = encode(replay).split('\n');
		expect(() => parsePilotReplay(lines.slice(0, -1).join('\n'))).toThrow();
		for (const change of [
			(r: typeof replay) => r.inputs.shift(),
			(r: typeof replay) => r.inputs[0].n++,
			(r: typeof replay) => r.frames.splice(3, 1),
			(r: typeof replay) => r.frames[2].t++,
			(r: typeof replay) => (r.frames[3].h = 'invalid'),
			(r: typeof replay) => (r.end.h = '0'.repeat(16)),
		]) {
			const data = parsePilotReplay(partial.text);
			change(data);
			expect(() => parsePilotReplay(encode(data))).toThrow();
		}
	});
});

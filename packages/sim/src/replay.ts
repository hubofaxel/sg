import type { FieldProfile, Tuning } from '@sg/contracts';
import {
	hashData,
	hashState,
	SIM_VERSION,
	type Sim,
	type SimEvent,
	type SimState,
	type TickInput,
} from './index';

type Rule = Tuning['escape']['penalty'];
type Follow = Tuning['player']['follow'];

export function makeReplayHeader(
	sim: Sim,
	fieldProfile: FieldProfile,
	breach: Rule,
	follow: Follow,
	runSeed: number,
) {
	if (
		sim.tuning.field.id !== fieldProfile ||
		sim.tuning.escape.penalty !== breach ||
		sim.tuning.player.follow !== follow
	)
		throw new Error('Replay profile disagrees with resolved tuning');
	return {
		format: 'sg-replay' as const,
		version: 1,
		simVersion: SIM_VERSION,
		contentHash: hashData({ content: sim.content, tuning: sim.tuning }),
		fieldProfile,
		breach,
		follow,
		layoutSeed: sim.content.campaign.layoutSeed,
		runSeed,
		stageIndex: 0,
	};
}
export type ReplayHeader = ReturnType<typeof makeReplayHeader>;
type InputSpan = { n: number; move: ['v' | 't', number, number]; action?: TickInput['action'] };
interface Frame {
	t: number;
	h: string;
	/** Field digests changed since the previous tick, for mismatch diagnosis. */
	d: Record<string, string>;
	e?: SimEvent[];
}
interface End {
	end: true;
	t: number;
	h: string;
	outcome: SimState['outcome'];
}
export interface PilotReplay {
	header: ReplayHeader;
	inputs: InputSpan[];
	frames: Frame[];
	end: End;
}
const digest = /^[0-9a-f]{16}$/;
function isObject(value: unknown): value is Record<string, unknown> {
	return typeof value === 'object' && value !== null && !Array.isArray(value);
}
function isSeed(value: unknown): value is number {
	return typeof value === 'number' && Number.isInteger(value) && value >= 0 && value <= 0xffffffff;
}
export function parsePilotReplay(source: string): PilotReplay {
	const entries: unknown[] = source
		.trim()
		.split(/\r?\n/)
		.map((line) => JSON.parse(line));
	const header = entries.shift();
	if (
		!isObject(header) ||
		header.format !== 'sg-replay' ||
		header.version !== 1 ||
		header.simVersion !== SIM_VERSION ||
		header.stageIndex !== 0 ||
		!isSeed(header.layoutSeed) ||
		!isSeed(header.runSeed) ||
		typeof header.contentHash !== 'string' ||
		!digest.test(header.contentHash) ||
		typeof header.fieldProfile !== 'string' ||
		!['landscape-baseline', 'portrait-trial'].includes(header.fieldProfile) ||
		typeof header.breach !== 'string' ||
		!['life', 'meter'].includes(header.breach) ||
		typeof header.follow !== 'string' ||
		!['uncapped', 'capped'].includes(header.follow)
	)
		throw new Error('Invalid or incompatible replay header');
	const end = entries.pop();
	if (
		!isObject(end) ||
		end.end !== true ||
		typeof end.h !== 'string' ||
		!digest.test(end.h) ||
		!['game-over', 'pilot-complete', null].includes(end.outcome as End['outcome'])
	)
		throw new Error('Invalid replay end');
	const inputs: InputSpan[] = [],
		frames: Frame[] = [];
	let length = 0;
	for (const row of entries) {
		if (!isObject(row)) throw new Error('Invalid replay record');
		if ('n' in row) {
			const m = row.move;
			if (
				frames.length ||
				typeof row.n !== 'number' ||
				!Number.isSafeInteger(row.n) ||
				row.n < 1 ||
				!Array.isArray(m) ||
				m.length !== 3 ||
				!['v', 't'].includes(m[0]) ||
				!Number.isFinite(m[1]) ||
				!Number.isFinite(m[2])
			)
				throw new Error('Invalid replay input');
			length += row.n;
			const action = row.action;
			if (
				action !== undefined &&
				(row.n !== 1 || (action !== 'advance' && !(isObject(action) && isSeed(action.pick))))
			)
				throw new Error('Invalid one-shot action');
			inputs.push({
				n: row.n,
				move: [m[0], m[1], m[2]],
				...(action === undefined ? {} : { action: action as TickInput['action'] }),
			});
		} else {
			if (
				row.t !== frames.length + 1 ||
				typeof row.h !== 'string' ||
				!digest.test(row.h) ||
				!isObject(row.d) ||
				Object.values(row.d).some((v) => typeof v !== 'string' || !digest.test(v)) ||
				(row.e !== undefined &&
					(!Array.isArray(row.e) ||
						row.e.some((v) => !isObject(v) || v.tick !== row.t || typeof v.type !== 'string')))
			)
				throw new Error('Invalid replay checkpoint');
			frames.push(row as unknown as Frame);
		}
	}
	if (!frames.length || length !== frames.length || end.t !== length || end.h !== frames.at(-1)?.h)
		throw new Error('Replay length or final hash mismatch');
	return { header: header as ReplayHeader, inputs, frames, end: end as unknown as End };
}

function fieldHashes(state: SimState): Record<string, string> {
	return Object.fromEntries(Object.entries(state).map(([key, value]) => [key, hashData(value)]));
}

export class ReplayRecorder {
	private inputs: InputSpan[] = [];
	private frames: Frame[] = [];
	private previous: Record<string, string> = {};
	constructor(private header: ReplayHeader) {}
	append(input: TickInput, state: SimState, events: SimEvent[]) {
		if (state.tick !== this.frames.length + 1) throw new Error('Invalid recording tick');
		const { mode, x, y } = input.move;
		const tag = mode === 'target' ? 't' : 'v';
		const last = this.inputs.at(-1);
		if (
			last &&
			last.action === undefined &&
			input.action === undefined &&
			last.move[0] === tag &&
			last.move[1] === x &&
			last.move[2] === y
		)
			last.n++;
		else
			this.inputs.push({
				n: 1,
				move: [tag, x, y],
				...(input.action === undefined ? {} : { action: input.action }),
			});
		const fields = fieldHashes(state);
		const d = Object.fromEntries(
			Object.entries(fields).filter(([key, value]) => this.previous[key] !== value),
		);
		this.previous = fields;
		this.frames.push({
			t: state.tick,
			h: hashState(state),
			d,
			...(events.length ? { e: events.slice() } : {}),
		});
	}
	serialize(state: SimState): string {
		const end: End = { end: true, t: state.tick, h: hashState(state), outcome: state.outcome };
		return `${[this.header, ...this.inputs, ...this.frames, end].map((row) => JSON.stringify(row)).join('\n')}\n`;
	}
}

export class ReplayCursor {
	private frame = 0;
	private span = 0;
	private used = 0;
	private pending = false;
	private fields: Record<string, string> = {};
	constructor(
		private replay: PilotReplay,
		expectedHeader: ReplayHeader,
	) {
		for (const [key, value] of Object.entries(expectedHeader)) {
			if (replay.header[key as keyof ReplayHeader] !== value)
				throw new Error(`Replay header mismatch: ${key}`);
		}
	}
	get finished() {
		return this.frame === this.replay.frames.length;
	}
	nextInput(): TickInput {
		if (this.finished || this.pending) throw new Error('Unexpected replay input request');
		this.pending = true;
		const entry = this.replay.inputs[this.span],
			[mode, x, y] = entry.move;
		if (++this.used === entry.n) {
			this.span++;
			this.used = 0;
		}
		return {
			move: { mode: mode === 'v' ? 'velocity' : 'target', x, y },
			...(entry.action === undefined ? {} : { action: entry.action }),
		};
	}
	verify(state: SimState, events: SimEvent[]) {
		if (!this.pending) throw new Error('Replay input has not been sampled');
		this.pending = false;
		const expected = this.replay.frames[this.frame++];
		const prefix = `Replay diverged at tick ${expected.t}: `;
		if (state.tick !== expected.t) throw new Error(`${prefix}tick was ${state.tick}`);
		const wanted = expected.e ?? [];
		for (let i = 0; i < Math.max(wanted.length, events.length); i++) {
			if (hashData(wanted[i] ?? null) !== hashData(events[i] ?? null))
				throw new Error(
					`${prefix}event ${i} expected ${JSON.stringify(wanted[i] ?? null)} got ${JSON.stringify(events[i] ?? null)}`,
				);
		}
		this.fields = { ...this.fields, ...expected.d };
		const actual = fieldHashes(state);
		for (const key of new Set([...Object.keys(actual), ...Object.keys(this.fields)])) {
			if (actual[key] !== this.fields[key])
				throw new Error(`${prefix}state.${key} expected ${this.fields[key]} got ${actual[key]}`);
		}
		if (hashState(state) !== expected.h)
			throw new Error(`${prefix}state hash expected ${expected.h} got ${hashState(state)}`);
		if (this.finished && state.outcome !== this.replay.end.outcome)
			throw new Error(`${prefix}outcome ${state.outcome}`);
	}
}

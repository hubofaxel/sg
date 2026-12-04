import { firstContactContent, resolveTuning } from '@sg/content';
import {
	createSim,
	hashState,
	initialState,
	type Sim,
	type SimEvent,
	type SimState,
	step,
	type TickInput,
} from '@sg/sim';
import { makeReplayHeader, ReplayCursor, type ReplayHeader, ReplayRecorder } from '@sg/sim/replay';
import * as Phaser from 'phaser';
import type { GameEventBus } from '../events';
import { FixedStepClock } from '../pilot/FixedStepClock';
import { PilotFieldView } from '../pilot/PilotFieldView';
import { loadPilotReplay } from '../pilot/replay';
import { fieldPrompt } from '../systems/fieldPrompt';
import { KeyboardInput } from '../systems/KeyboardInput';
import { RelativeTouchInput } from '../systems/RelativeTouchInput';
import type { GameMountOptions } from '../types';
import { SCENE_KEYS } from './index';

type PilotOptions = NonNullable<GameMountOptions['pilot']>;

/** Flagged First Contact scene. Both human runs and checked-in recordings use the same tick. */
export class SimGameScene extends Phaser.Scene {
	private sim!: Sim;
	private state!: SimState;
	private bus!: GameEventBus;
	private field!: PilotFieldView;
	private clock!: FixedStepClock;
	private keyboard?: KeyboardInput;
	private touch?: RelativeTouchInput;
	private cursor?: ReplayCursor;
	private recorder?: ReplayRecorder;
	private running = false;
	private generation = 0;
	private crossings = 0;
	private side = 0;
	private lastMetrics = '';
	private retryHint?: string;
	private gameEvents: SimEvent[] = [];

	constructor() {
		super({ key: SCENE_KEYS.Game });
	}

	create(): void {
		const pilot: PilotOptions = this.registry.get('pilot');
		this.bus = this.registry.get('eventBus');
		this.sim = createSim({
			content: firstContactContent,
			tuning: resolveTuning(pilot.profile, pilot.breach, pilot.follow),
		});
		this.state = initialState(this.sim, { stageIndex: 0, runSeed: pilot.runSeed });
		this.field = new PilotFieldView(this, this.sim, this.state);
		this.clock = new FixedStepClock();
		this.crossings = 0;
		this.side = 0;
		this.lastMetrics = '';
		this.retryHint = undefined;
		this.cursor = undefined;
		this.recorder = undefined;
		this.running = false;
		this.game.events.on('pause', this.clearInput, this);
		this.game.events.on('resume', this.clearInput, this);
		this.events.once(Phaser.Scenes.Events.SHUTDOWN, this.cleanup, this);

		const header = makeReplayHeader(
			this.sim,
			pilot.profile,
			pilot.breach,
			pilot.follow,
			pilot.runSeed,
		);
		if (pilot.replay) {
			void this.loadReplay(pilot.replay, header, this.generation);
		} else {
			this.recorder = new ReplayRecorder(header);
			if (this.input.keyboard) {
				this.keyboard = new KeyboardInput();
				this.keyboard.create(this);
			}
			if (this.registry.get('touchControlsEnabled') !== false) {
				this.touch = new RelativeTouchInput();
				this.touch.setPlayer(this.state.player);
				this.touch.create(this, this.game.canvas.parentElement ?? this.game.canvas);
			}
			this.running = true;
		}
		this.bus.emit('scene-change', 'game');
		this.emitMetrics();
	}

	private async loadReplay(
		name: NonNullable<PilotOptions['replay']>,
		header: ReplayHeader,
		generation: number,
	): Promise<void> {
		try {
			const recording = await loadPilotReplay(name);
			if (this.generation !== generation) return;
			this.cursor = new ReplayCursor(recording, header);
			this.running = true;
		} catch (error) {
			if (this.generation === generation) this.reportFailure(error);
		}
	}

	update(_time: number, deltaMs: number): void {
		if (!this.running) return;
		try {
			this.clock.frame(
				deltaMs,
				() => this.tick(),
				() => this.field.draw(this.state),
			);
		} catch (error) {
			this.reportFailure(error);
		}
	}

	private sample(): TickInput {
		if (this.cursor) return this.cursor.nextInput();
		const target = this.touch?.getTarget();
		if (target) return { move: { mode: 'target', x: target.x, y: target.y } };
		const velocity = this.keyboard?.update().moveVector;
		return { move: { mode: 'velocity', x: velocity?.x ?? 0, y: velocity?.y ?? 0 } };
	}

	private tick(): void {
		if (!this.running) return;
		const input = this.sample();
		this.gameEvents.length = 0;
		step(this.sim, this.state, input, this.gameEvents);
		this.cursor?.verify(this.state, this.gameEvents);
		this.recorder?.append(input, this.state, this.gameEvents);
		this.clock.holdImpact(this.field.handleTick(this.state, this.gameEvents));
		if (this.gameEvents.some((e) => e.type === 'enemy-killed'))
			this.bus.emit('score', this.state.run.score);
		const side = Math.sign(this.state.player.x - this.sim.tuning.field.width / 2);
		if (side !== 0) {
			if (this.side !== 0 && side !== this.side) this.crossings++;
			this.side = side;
		}
		this.emitMetrics();
		if (this.cursor?.finished) {
			this.running = false;
			this.field.draw(this.state);
			this.bus.emit('replay-result', {
				status: 'passed',
				tick: this.state.tick,
				stateHash: hashState(this.state),
			});
		}
		if (this.state.phase === 'ended') {
			if (this.cursor && !this.cursor.finished) {
				throw new Error(`Replay continues after the run ended at tick ${this.state.tick}`);
			}
			this.running = false;
			if (this.recorder) this.bus.emit('trial-recording', this.recorder.serialize(this.state));
			this.field.finish(this.state);
			this.time.delayedCall(500, () => {
				const again = () => this.scene.restart();
				this.input.keyboard?.once('keydown-SPACE', again);
				this.input.once('pointerdown', again);
				this.retryHint = fieldPrompt(this.cursor ? 'watch again' : 'fly again');
				this.emitMetrics();
			});
		}
	}

	private emitMetrics(): void {
		const metrics = {
			crossings: this.crossings,
			regrips: Math.max(0, (this.touch?.gripCount ?? 0) - 1),
			escapes: this.field.breach.escapes,
			breachMarks: this.field.breach.marks,
			lives: this.state.run.lives,
			wave: this.state.progress.waveIndex + 1,
			flight: {
				levelName: this.sim.content.campaign.stages[0].levels[0].name,
				score: this.state.run.score,
				waves: this.sim.waves.length,
				maxLives: this.sim.content.ship.baseStats.maxLives,
				breachHint: this.field.breach.hint,
				outcome: this.state.outcome,
				retryHint: this.retryHint,
			},
		};
		const key = JSON.stringify(metrics);
		if (key === this.lastMetrics) return;
		this.lastMetrics = key;
		this.bus.emit('trial-metrics', metrics);
	}

	private clearInput(): void {
		this.touch?.clear();
		this.keyboard?.clear();
		this.clock.resetAfterPause();
	}

	private reportFailure(error: unknown): void {
		this.running = false;
		const failure = error instanceof Error ? error : new Error(String(error));
		this.bus.emit('replay-result', {
			status: 'failed',
			tick: this.state.tick,
			stateHash: hashState(this.state),
			message: failure.message,
		});
		this.bus.emit('error', failure);
	}

	private cleanup(): void {
		this.generation++;
		this.running = false;
		this.game.events.off('pause', this.clearInput, this);
		this.game.events.off('resume', this.clearInput, this);
		this.keyboard?.destroy();
		this.touch?.destroy();
		this.keyboard = undefined;
		this.touch = undefined;
		this.field.destroy();
	}
}

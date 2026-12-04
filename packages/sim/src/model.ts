import type { Campaign, Enemy, Ship, Tuning, Weapon } from '@sg/contracts';

export interface SimContent {
	campaign: Campaign;
	enemies: readonly Enemy[];
	ship: Ship;
	weapon: Weapon;
}
export interface PlannedSpawn {
	tick: number;
	enemyId: string;
	spawnKey: number;
	x: number;
}
export interface Sim {
	content: SimContent;
	tuning: Tuning;
	waves: PlannedSpawn[][];
	enemyById: Record<string, Enemy>;
	fireIntervalTicks: Record<string, number>;
	invulnerabilityTicks: number;
	weaponCooldownTicks: number;
	firstShotDelayTicks: number;
}
export interface TickInput {
	move: { mode: 'velocity' | 'target'; x: number; y: number };
	action?: 'advance' | { pick: number };
}
export interface Body {
	x: number;
	y: number;
	fromX: number;
	fromY: number;
	vx: number;
	vy: number;
	w: number;
	h: number;
	offsetX: number;
	offsetY: number;
}
export interface Player extends Body {
	nextFireTick: number;
	invulnerableUntil: number;
}
export interface SimEnemy extends Body {
	id: number;
	enemyId: string;
	spawnKey: number;
	hp: number;
	spawnTick: number;
	nextFireTick: number;
}
export interface Bullet extends Body {
	id: number;
	damage: number;
}
export type Outcome = 'game-over' | 'pilot-complete';
export type HitCause = 'bullet' | 'contact' | 'escape';
export interface SimState {
	v: number;
	tick: number;
	phase: 'playing' | 'ended';
	outcome: Outcome | null;
	seeds: { layout: number; run: number };
	nextId: number;
	run: { stageIndex: number; score: number; lives: number; currency: number };
	progress: { waveIndex: number; waveStartTick: number; spawned: number };
	breach: { marks: number; escapesThisWave: number };
	player: Player;
	enemies: SimEnemy[];
	playerBullets: Bullet[];
	enemyBullets: Bullet[];
}
type EnemyEvent = { id: number; enemyId: string; x: number; y: number };
type ShotEvent = { id: number; x: number; y: number };
type Payload =
	| { type: 'wave-started' }
	| { type: 'wave-cleared' }
	| { type: 'level-cleared' }
	| ({ type: 'enemy-spawned' } & EnemyEvent)
	| ({ type: 'enemy-escaped' } & EnemyEvent)
	| ({ type: 'enemy-killed' } & EnemyEvent)
	| ({ type: 'enemy-hit' } & EnemyEvent)
	| { type: 'player-hit'; cause: HitCause; lives: number }
	| { type: 'breach-marks-changed'; marks: number }
	| ({ type: 'player-fired' } & ShotEvent)
	| ({ type: 'enemy-fired' } & ShotEvent)
	| { type: 'run-ended'; outcome: Outcome };
export type SimEvent = Payload & { tick: number; waveIndex: number };

export function emit(state: SimState, events: SimEvent[], payload: Payload): void {
	events.push({ ...payload, tick: state.tick, waveIndex: state.progress.waveIndex });
}

export function cloneState(state: SimState): SimState {
	return {
		...state,
		seeds: { ...state.seeds },
		run: { ...state.run },
		progress: { ...state.progress },
		breach: { ...state.breach },
		player: { ...state.player },
		enemies: state.enemies.map((e) => ({ ...e })),
		playerBullets: state.playerBullets.map((b) => ({ ...b })),
		enemyBullets: state.enemyBullets.map((b) => ({ ...b })),
	};
}

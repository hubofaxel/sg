import type { FieldProfile, Tuning } from '@sg/contracts';

// ---------------------------------------------------------------------------
// @sg/game — public types (no Phaser imports here)
// ---------------------------------------------------------------------------

export interface PilotOptions {
	profile: FieldProfile;
	breach: Tuning['escape']['penalty'];
	follow: Tuning['player']['follow'];
	runSeed: number;
	replay?: 'idle' | 'intercept' | 'sweep';
}

export interface TrialMetrics {
	crossings: number;
	regrips: number;
	escapes: number;
	breachMarks: number;
	lives: number;
	wave: number;
	/** Live display details from the active pilot. Older metric producers can omit them. */
	flight?: {
		levelName: string;
		score: number;
		waves: number;
		maxLives: number;
		breachHint: string;
		outcome: 'game-over' | 'pilot-complete' | null;
		retryHint?: string;
	};
}

export interface ReplayResult {
	status: 'passed' | 'failed';
	tick: number;
	stateHash: string;
	message?: string;
}

/** Options passed from the Svelte shell into mountGame */
export interface GameMountOptions {
	pilot?: PilotOptions;
	width?: number;
	height?: number;
	pixelArt?: boolean;
	/** Base path prefix for asset URLs (e.g. '/sg' for GitHub Pages subpath) */
	basePath?: string;
	/** Aspect ratio clamp for adaptive world sizing */
	aspectRatio?: {
		minWidth?: number;
		maxWidth?: number;
	};
	/** Settings pulled from the Svelte settings store */
	settings?: {
		masterVolume?: number;
		sfxVolume?: number;
		musicVolume?: number;
		showFps?: boolean;
		/** Whether touch controls are enabled on capable devices */
		touchControlsEnabled?: boolean;
		/** Control scheme: 'wasd' | 'arrows' | 'touch' */
		controlScheme?: string;
		/** Touch input style: 'relative' (finger tracking) or 'joystick' (virtual stick) */
		touchStyle?: string;
		touchGain?: number;
	};
}

/** Events the game can emit to the Svelte shell */
export interface GameEventMap {
	'trial-metrics': [metrics: TrialMetrics];
	'trial-recording': [jsonl: string];
	'replay-result': [result: ReplayResult];
	score: [score: number];
	death: [];
	'stage-clear': [stageIndex: number, score: number, currency: number];
	'scene-change': [scene: string];
	'debug-visibility': [visible: boolean];
	ready: [];
	error: [error: Error];
}

/** Settings that can be updated at runtime without remounting */
export interface RuntimeSettings {
	masterVolume: number;
	sfxVolume: number;
	musicVolume: number;
	showFps: boolean;
	touchGain: number;
}

/** Handle returned by mountGame — the ONLY public API */
export interface GameHandle {
	destroy(): void;
	pause(): void;
	resume(): void;
	updateSettings(partial: Partial<RuntimeSettings>): void;
	emit<K extends keyof GameEventMap>(event: K, ...args: GameEventMap[K]): void;
	on<K extends keyof GameEventMap>(event: K, handler: (...args: GameEventMap[K]) => void): void;
	off<K extends keyof GameEventMap>(event: K, handler: (...args: GameEventMap[K]) => void): void;
}

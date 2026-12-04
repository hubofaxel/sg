import type { SpawnEntry, Tuning } from '@sg/contracts';
import type { PlannedSpawn, Sim, SimContent, SimState } from './model';
import { hash32, rand01 } from './rand';
import { SIM_VERSION, toTicks } from './time';

const LAYOUT_DOMAIN = 1;
const SPAWN_KEY_DOMAIN = 2;

function formationX(
	group: SpawnEntry,
	index: number,
	tuning: Tuning,
	key: number,
	layoutSeed: number,
): number {
	const width = tuning.field.width;
	const margin = tuning.spawn.margin;
	const span = width - 2 * margin;
	switch (group.formation) {
		case 'row':
			return margin + (span * (index + 1)) / (group.count + 1);
		case 'v-formation':
			return width / 2 + (index - Math.floor(group.count / 2)) * tuning.spawn.vSpacing;
		case 'column':
			return width / 2;
		case 'grid': {
			const cols = Math.ceil(Math.sqrt(group.count));
			return margin + (span * ((index % cols) + 1)) / (cols + 1);
		}
		case 'scatter':
			return margin + rand01(layoutSeed, LAYOUT_DOMAIN, key) * span;
	}
}

function freeze<T>(obj: T): T {
	if (obj && typeof obj === 'object' && !Object.isFrozen(obj)) {
		for (const v of Object.values(obj)) freeze(v);
		Object.freeze(obj);
	}
	return obj;
}

export function createSim(config: { content: SimContent; tuning: Tuning }): Sim {
	// Own a snapshot: callers may keep authoring or sweep several tuning profiles.
	const { content, tuning } = JSON.parse(JSON.stringify(config)) as typeof config;
	const level = content.campaign.stages[0]?.levels[0];
	if (!level?.waves.length) throw new Error('Missing pilot level');
	const enemyById = Object.fromEntries(content.enemies.map((e) => [e.id, e]));
	const fireIntervalTicks = Object.fromEntries(
		content.enemies.map((e) => [e.id, toTicks(e.fireInterval ?? 0)]),
	);
	const waves = level.waves.map((wave, waveIndex) => {
		const spawns: PlannedSpawn[] = [];
		for (const [groupIndex, group] of wave.spawns.entries()) {
			const def = enemyById[group.enemyId];
			if (
				!def ||
				!['linear', 'sine-wave'].includes(def.movementPattern) ||
				!['contact-only', 'aimed-shot'].includes(def.attackType)
			)
				throw new Error(`Unsupported First Contact enemy: ${group.enemyId}`);
			if (def.attackType === 'aimed-shot' && !fireIntervalTicks[def.id])
				throw new Error('Aimed shot requires a fire interval');
			const start = toTicks(wave.predelaySeconds) + toTicks(group.delaySeconds);
			const interval = toTicks(group.spawnInterval);
			for (let i = 0; i < group.count; i++) {
				const spawnKey = hash32(0, SPAWN_KEY_DOMAIN, 0, 0, waveIndex, groupIndex, i);
				spawns.push({
					tick: start + i * interval,
					enemyId: def.id,
					spawnKey,
					x: formationX(group, i, tuning, spawnKey, content.campaign.layoutSeed),
				});
			}
		}
		// Stable sort preserves authored group/index order for simultaneous spawns.
		return spawns.sort((a, b) => a.tick - b.tick);
	});
	return freeze({
		content,
		tuning,
		waves,
		enemyById,
		fireIntervalTicks,
		invulnerabilityTicks: toTicks(tuning.player.invulnerabilitySeconds),
		weaponCooldownTicks: toTicks(content.weapon.levels[0].cooldown.duration),
		firstShotDelayTicks: toTicks(tuning.enemyBullets.firstShotDelaySeconds),
	});
}

export function initialState(sim: Sim, run: { runSeed: number; stageIndex: number }): SimState {
	if (run.stageIndex !== 0) throw new RangeError('First Contact is in stage 0');
	if (!Number.isInteger(run.runSeed) || run.runSeed < 0 || run.runSeed > 0xffffffff)
		throw new RangeError('Invalid uint32 run seed');
	const { startX: x, startY: y } = sim.tuning.player;
	const { hitbox, maxLives } = sim.content.ship.baseStats;
	return {
		v: SIM_VERSION,
		tick: 0,
		phase: 'playing',
		outcome: null,
		seeds: { layout: sim.content.campaign.layoutSeed, run: run.runSeed },
		nextId: 1,
		run: { stageIndex: run.stageIndex, score: 0, lives: maxLives, currency: 0 },
		progress: { waveIndex: 0, waveStartTick: 0, spawned: 0 },
		breach: { marks: 0, escapesThisWave: 0 },
		player: {
			x,
			y,
			fromX: x,
			fromY: y,
			vx: 0,
			vy: 0,
			w: hitbox.width,
			h: hitbox.height,
			offsetX: hitbox.offset.x,
			offsetY: hitbox.offset.y,
			nextFireTick: 1,
			invulnerableUntil: 0,
		},
		enemies: [],
		playerBullets: [],
		enemyBullets: [],
	};
}

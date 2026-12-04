import { hitTime } from './collision';
import { dcos, dsin } from './dmath';
import type {
	Body,
	Bullet,
	HitCause,
	Outcome,
	Sim,
	SimEnemy,
	SimEvent,
	SimState,
	TickInput,
} from './model';
import { emit } from './model';
import { DT } from './time';

function clamp(n: number, min: number, max: number): number {
	return Math.max(min, Math.min(max, n));
}
function finite(n: number): number {
	return Number.isFinite(n) ? n : 0;
}

function movePlayer(sim: Sim, state: SimState, input: TickInput) {
	const { player } = state;
	const { field, player: options } = sim.tuning;
	const ix = finite(input.move.x),
		iy = finite(input.move.y);
	player.fromX = player.x;
	player.fromY = player.y;
	let dx: number, dy: number;
	if (input.move.mode === 'target') {
		dx = clamp(ix, options.clampMargin, field.width - options.clampMargin) - player.x;
		dy = clamp(iy, options.clampMargin, field.height - options.clampMargin) - player.y;
		if (options.follow === 'capped') {
			const distance = Math.sqrt(dx * dx + dy * dy);
			const max = options.followMaxSpeed * DT;
			if (distance > max) {
				dx = (dx / distance) * max;
				dy = (dy / distance) * max;
			}
		}
	} else {
		const x = clamp(ix, -1, 1),
			y = clamp(iy, -1, 1);
		const magnitude = Math.max(1, Math.sqrt(x * x + y * y));
		const movement = sim.content.ship.baseStats.speed * DT;
		dx = (x / magnitude) * movement;
		dy = (y / magnitude) * movement;
	}
	player.x = clamp(player.x + dx, options.clampMargin, field.width - options.clampMargin);
	player.y = clamp(player.y + dy, options.clampMargin, field.height - options.clampMargin);
	player.vx = (player.x - player.fromX) / DT;
	player.vy = (player.y - player.fromY) / DT;
}

function spawnDue(sim: Sim, state: SimState, events: SimEvent[]) {
	const { progress } = state,
		plan = sim.waves[progress.waveIndex];
	const elapsed = state.tick - progress.waveStartTick;
	while (progress.spawned < plan.length && plan[progress.spawned].tick <= elapsed) {
		const spawn = plan[progress.spawned++];
		const def = sim.enemyById[spawn.enemyId];
		const x = spawn.x,
			y = sim.tuning.spawn.y;
		const enemy: SimEnemy = {
			id: state.nextId++,
			enemyId: def.id,
			spawnKey: spawn.spawnKey,
			x,
			y,
			fromX: x,
			fromY: y,
			vx: 0,
			vy: 0,
			w: def.hitbox.width,
			h: def.hitbox.height,
			offsetX: def.hitbox.offset.x,
			offsetY: def.hitbox.offset.y,
			hp: def.health,
			spawnTick: state.tick,
			nextFireTick: state.tick + sim.firstShotDelayTicks,
		};
		state.enemies.push(enemy);
		emit(state, events, { type: 'enemy-spawned', id: enemy.id, enemyId: def.id, x, y });
	}
}

function integrate(body: Body) {
	body.fromX = body.x;
	body.fromY = body.y;
	body.x += body.vx * DT;
	body.y += body.vy * DT;
}

function firePlayer(sim: Sim, state: SimState, events: SimEvent[]) {
	const { player } = state;
	if (state.tick < player.nextFireTick) return;
	player.nextFireTick = state.tick + sim.weaponCooldownTicks;
	const weapon = sim.content.weapon.levels[0];
	const y = player.y + sim.tuning.player.muzzleOffsetY;
	for (let i = 0; i < weapon.projectileCount; i++) {
		const angle =
			weapon.projectileCount === 1
				? 0
				: ((i / (weapon.projectileCount - 1) - 0.5) * weapon.spreadAngle * Math.PI) / 180;
		const bullet: Bullet = {
			id: state.nextId++,
			x: player.x,
			y,
			fromX: player.x,
			fromY: y,
			vx: dsin(angle) * weapon.projectileSpeed,
			vy: -dcos(angle) * weapon.projectileSpeed,
			w: weapon.projectileHitbox.width,
			h: weapon.projectileHitbox.height,
			offsetX: weapon.projectileHitbox.offset.x,
			offsetY: weapon.projectileHitbox.offset.y,
			damage: weapon.damage,
		};
		state.playerBullets.push(bullet);
		emit(state, events, { type: 'player-fired', id: bullet.id, x: bullet.x, y });
	}
}

function updateEnemies(sim: Sim, state: SimState, events: SimEvent[]) {
	for (const enemy of state.enemies) {
		const def = sim.enemyById[enemy.enemyId];
		const { movement, enemyBullets } = sim.tuning;
		const ageSeconds = (state.tick - enemy.spawnTick) * DT;
		enemy.vx =
			def.movementPattern === 'sine-wave'
				? dcos(ageSeconds * movement.sine.frequency * Math.PI) * movement.sine.amplitude
				: 0;
		enemy.vy = def.speed * movement.verticalScale;
		if (def.attackType === 'aimed-shot' && enemy.nextFireTick <= state.tick) {
			enemy.nextFireTick = state.tick + sim.fireIntervalTicks[def.id];
			const dx = state.player.x - enemy.x,
				dy = state.player.y - enemy.y;
			const distance = Math.sqrt(dx * dx + dy * dy);
			if (distance > 0) {
				const x = enemy.x,
					y = enemy.y + enemyBullets.muzzleOffsetY;
				const bullet: Bullet = {
					id: state.nextId++,
					x,
					y,
					fromX: x,
					fromY: y,
					vx: (dx / distance) * enemyBullets.aimedSpeed,
					vy: (dy / distance) * enemyBullets.aimedSpeed,
					w: enemyBullets.width,
					h: enemyBullets.height,
					offsetX: 0,
					offsetY: 0,
					damage: def.projectileDamage ?? 1,
				};
				state.enemyBullets.push(bullet);
				emit(state, events, { type: 'enemy-fired', id: bullet.id, x, y });
			}
		}
		integrate(enemy);
	}
}

function hitEnemies(sim: Sim, state: SimState, events: SimEvent[]) {
	state.playerBullets = state.playerBullets.filter((bullet) => {
		let nearest: SimEnemy | null = null;
		let earliest = Infinity;
		// Array order is increasing ID, so an equal-time hit keeps the first ID.
		for (const enemy of state.enemies) {
			if (enemy.hp <= 0) continue;
			const at = hitTime(bullet, enemy);
			if (at !== null && at < earliest) {
				earliest = at;
				nearest = enemy;
			}
		}
		if (!nearest) return true;
		nearest.hp -= bullet.damage;
		const killed = nearest.hp <= 0;
		if (killed) state.run.score += sim.enemyById[nearest.enemyId].scoreValue;
		emit(state, events, {
			type: killed ? 'enemy-killed' : 'enemy-hit',
			id: nearest.id,
			enemyId: nearest.enemyId,
			x: nearest.x,
			y: nearest.y,
		});
		return false;
	});
}

function damage(sim: Sim, state: SimState, events: SimEvent[], cause: HitCause): boolean {
	if (state.run.lives === 0) return false;
	if (
		state.tick < state.player.invulnerableUntil &&
		(cause !== 'escape' || sim.tuning.escape.respectsInvulnerability)
	)
		return false;
	state.run.lives--;
	state.player.invulnerableUntil = state.tick + sim.invulnerabilityTicks;
	emit(state, events, { type: 'player-hit', cause, lives: state.run.lives });
	return true;
}

function setMarks(state: SimState, events: SimEvent[], marks: number) {
	if (state.breach.marks === marks) return;
	state.breach.marks = marks;
	emit(state, events, { type: 'breach-marks-changed', marks });
}

function breach(sim: Sim, state: SimState, events: SimEvent[], enemy: SimEnemy) {
	state.breach.escapesThisWave++;
	const rule = sim.tuning.escape;
	emit(state, events, {
		type: 'enemy-escaped',
		id: enemy.id,
		enemyId: enemy.enemyId,
		x: enemy.x,
		y: enemy.y,
	});
	if (rule.penalty === 'meter') {
		const marks = state.breach.marks + 1;
		if (marks < rule.marksPerLife) {
			setMarks(state, events, marks);
			return;
		}
		setMarks(state, events, 0);
	}
	damage(sim, state, events, 'escape');
}

function collideAndCull(sim: Sim, state: SimState, events: SimEvent[]) {
	hitEnemies(sim, state, events);
	state.enemyBullets = state.enemyBullets.filter(
		(bullet) => hitTime(bullet, state.player) === null || !damage(sim, state, events, 'bullet'),
	);
	for (const enemy of state.enemies) {
		if (
			enemy.hp > 0 &&
			hitTime(enemy, state.player) !== null &&
			damage(sim, state, events, 'contact')
		)
			enemy.hp = 0;
	}
	const { field, bounds, escape: escapeRule } = sim.tuning;
	const inside = (b: Bullet) =>
		b.x >= -bounds.bulletMargin &&
		b.x <= field.width + bounds.bulletMargin &&
		b.y >= -bounds.bulletMargin &&
		b.y <= field.height + bounds.bulletMargin;
	state.playerBullets = state.playerBullets.filter(inside);
	state.enemyBullets = state.enemyBullets.filter(inside);
	state.enemies = state.enemies.filter((enemy) => {
		if (enemy.hp <= 0) return false;
		if (enemy.y <= field.height + escapeRule.lineOffset) return true;
		if (state.run.lives > 0) breach(sim, state, events, enemy);
		return false;
	});
}

function end(state: SimState, events: SimEvent[], outcome: Outcome) {
	state.phase = 'ended';
	state.outcome = outcome;
	emit(state, events, { type: 'run-ended', outcome });
}

function advance(sim: Sim, state: SimState, events: SimEvent[]) {
	if (state.run.lives === 0) {
		end(state, events, 'game-over');
		return;
	}
	const { progress } = state;
	if (state.enemies.length > 0 || progress.spawned < sim.waves[progress.waveIndex].length) return;
	if (state.breach.escapesThisWave === 0 && sim.tuning.escape.penalty === 'meter') {
		setMarks(state, events, Math.max(0, state.breach.marks - sim.tuning.escape.cleanWaveRecovery));
	}
	emit(state, events, { type: 'wave-cleared' });
	if (progress.waveIndex === sim.waves.length - 1) {
		emit(state, events, { type: 'level-cleared' });
		end(state, events, 'pilot-complete');
		return;
	}
	progress.waveIndex++;
	progress.waveStartTick = state.tick;
	progress.spawned = 0;
	state.breach.escapesThisWave = 0;
	emit(state, events, { type: 'wave-started' });
}

export function step(sim: Sim, state: SimState, input: TickInput, events: SimEvent[]): void {
	if (state.phase === 'ended') return;
	state.tick++;
	if (state.tick === 1) emit(state, events, { type: 'wave-started' });
	spawnDue(sim, state, events);
	movePlayer(sim, state, input);
	firePlayer(sim, state, events);
	updateEnemies(sim, state, events);
	for (const bullet of state.playerBullets) integrate(bullet);
	for (const bullet of state.enemyBullets) integrate(bullet);
	collideAndCull(sim, state, events);
	advance(sim, state, events);
}

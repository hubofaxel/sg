// Compiled only by the Playwright encounter test. Each page gets a fresh campaign.
import { bosses, campaign } from '@sg/content';
import * as Phaser from 'phaser';
import { GameEventBus } from '../src/events';
import { GameScene } from '../src/scenes/GameScene';

type EnemyObject = Phaser.GameObjects.Sprite | Phaser.GameObjects.Rectangle;

async function waitFor<T>(read: () => T | undefined, description: string): Promise<T> {
	const deadline = performance.now() + 8000;
	while (performance.now() < deadline) {
		const value = read();
		if (value !== undefined) return value;
		await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
	}
	throw new Error(`Timed out waiting for ${description}`);
}

export async function runBossEncounter(stageIndex: number) {
	const stage = campaign.stages[stageIndex];
	const definition = bosses.find((boss) => boss.id === stage.bossId);
	if (!definition) throw new Error(`Missing boss: ${stage.bossId}`);
	// Shorten only the lead-in. A real wave enemy must die to start the encounter.
	const level = stage.levels[0];
	const wave = level.waves[0];
	campaign.stages = [
		{
			...stage,
			levels: [
				{
					...level,
					waves: [
						{
							...wave,
							predelaySeconds: 0,
							spawns: [
								{
									...wave.spawns[0],
									enemyId: 'enemy-drone',
									formation: 'column',
									count: 1,
									delaySeconds: 0,
								},
							],
						},
					],
				},
			],
		},
	];

	const bus = new GameEventBus();
	const scores: number[] = [];
	let clears = 0;
	bus.on('score', (value) => scores.push(value));
	bus.on('stage-clear', () => clears++);
	const scene = new GameScene();
	const ready = new Promise<void>((resolve) => bus.on('scene-change', () => resolve()));
	const game = new Phaser.Game({
		type: Phaser.CANVAS,
		width: 800,
		height: 600,
		banner: false,
		audio: { noAudio: true },
		physics: { default: 'arcade', arcade: { fixedStep: true } },
		scene: [scene],
		callbacks: { preBoot: (game) => game.registry.set('eventBus', bus) },
	});

	try {
		await ready;
		// Shorten presentation and spawn timers. Arcade overlaps still run on physics ticks.
		scene.time.timeScale = 4;
		scene.tweens.timeScale = 4;
		scene['player'].setPosition(50, 520);
		const managers = new Set();
		scene.events.on('postupdate', () => {
			if (scene['bossManager']) managers.add(scene['bossManager']);
		});
		function findEnemy(id: string) {
			const all = scene['enemies'].getChildren() as EnemyObject[];
			return all.find((e) => e.active && e.getData('enemyId') === id && e.y >= 10);
		}
		function shoot(target: EnemyObject, damage: number) {
			const body = target.body as Phaser.Physics.Arcade.Body;
			const bullet = scene['playerBulletPool'].acquire(body.center.x, body.center.y, 0, 0);
			bullet.setData('damage', damage);
		}
		const lead = await waitFor(() => findEnemy('enemy-drone'), 'last wave drone');
		shoot(lead, lead.getData('health'));
		const boss = await waitFor(() => findEnemy(stage.bossId), 'boss entry');
		const phaseSpeeds = [boss.getData('speed') as number];
		// Hit the exact thresholds using projectiles in the game's normal collision group.
		for (const phase of definition.phases.slice(1)) {
			const threshold = Math.floor(definition.health * phase.healthThreshold);
			shoot(boss, boss.getData('health') - threshold);
			const expected = definition.speed * phase.speedMultiplier;
			await waitFor(
				() => (boss.getData('speed') === expected ? expected : undefined),
				`phase ${phase.phase}`,
			);
			phaseSpeeds.push(boss.getData('speed'));
			if (phase.phase === 1) {
				const id = phase.minionSpawns[0].enemyId;
				const minion = await waitFor(() => findEnemy(id), 'naturally scheduled minion');
				const before = scores.length;
				shoot(minion, minion.getData('health'));
				await waitFor(() => (scores.length > before ? true : undefined), 'minion kill score');
			}
		}

		const beforeKill = scores.length;
		shoot(boss, boss.getData('health'));
		await waitFor(() => (scores.length > beforeKill ? true : undefined), 'boss kill score');
		const bodyEnabledAtDefeat = (boss.body as Phaser.Physics.Arcade.Body).enable;
		boss.setData('lastFired', 0); // Make another shot eligible during the death sequence.
		shoot(boss, 1000);
		await new Promise<void>((resolve) => scene.time.delayedCall(300, resolve));
		const firedWhileDying = boss.getData('lastFired') !== 0;
		await waitFor(() => (clears > 0 ? true : undefined), 'stage clear');
		return {
			phaseSpeeds,
			managers: managers.size,
			scores,
			clears,
			bodyEnabledAtDefeat,
			firedWhileDying,
		};
	} finally {
		game.destroy(true);
	}
}

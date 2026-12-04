import { type Bullet, type Sim, type SimEvent, type SimState, TICK_HZ } from '@sg/sim';
import type * as Phaser from 'phaser';
import { AudioManager } from '../systems/AudioManager';
import { deathBurst, flashOnHit } from '../systems/CombatFeedback';
import { HudManager } from '../systems/HudManager';
import { BreachFeedback, type WarningSpan, warningFrame, warningSpans } from './BreachFeedback';

type Sprite = Phaser.GameObjects.Sprite;
type Rectangle = Phaser.GameObjects.Rectangle;

/** Render-only projection of the authoritative state. No Arcade bodies or gameplay timers. */
export class PilotFieldView {
	private player: Sprite;
	private enemies = new Map<number, Sprite>();
	private shots = new Map<number, Rectangle>();
	private markers = new Map<number, Sprite>();
	private line: Phaser.GameObjects.Graphics;
	private hint: Phaser.GameObjects.Text;
	private notice: Phaser.GameObjects.Text;
	private noticeUntil = 0;
	private spans: WarningSpan[] = [];
	private reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
	readonly breach: BreachFeedback;
	private hud: HudManager;
	private audio: AudioManager;

	constructor(
		private scene: Phaser.Scene,
		private sim: Sim,
		state: SimState,
	) {
		const stage = sim.content.campaign.stages[0];
		const level = stage.levels[0];
		const { width, height } = sim.tuning.field;
		if (level.backgroundKey)
			scene.add
				.image(width / 2, height / 2, level.backgroundKey)
				.setDisplaySize(width, height)
				.setDepth(-1);
		this.player = scene.add.sprite(state.player.x, state.player.y, sim.content.ship.spriteKey, 1);
		this.line = scene.add.graphics().setDepth(2);
		this.hud = new HudManager({ scene, initialLives: state.run.lives });
		this.audio = new AudioManager(scene);
		if (stage.musicKey) this.audio.playMusic(stage.musicKey);
		this.breach = new BreachFeedback(sim.tuning.escape, state.run.lives);
		this.hint = scene.add
			.text(width / 2, height - 8, this.breach.hint, {
				fontFamily: 'monospace',
				fontSize: '17px',
				color: '#ffce87',
				backgroundColor: '#171323',
			})
			.setOrigin(0.5, 1)
			.setDepth(3);
		this.notice = scene.add
			.text(width / 2, height - 35, '', {
				fontFamily: 'monospace',
				fontSize: '19px',
				color: '#ffffff',
				backgroundColor: '#4d1c2a',
			})
			.setOrigin(0.5, 1)
			.setDepth(3)
			.setVisible(false);
		this.hud.updateWave(1, 1, 1, sim.waves.length);
		this.hud.showBanner(level.name.toUpperCase());
		this.draw(state);
	}

	/** Consume every tick even on catch-up frames and while the impact pose is held. */
	handleTick(state: SimState, events: SimEvent[]): number {
		const { width, height } = this.sim.tuning.field;
		this.spans = warningSpans(state.enemies, width, height);
		for (const cue of this.breach.update(this.spans, events)) {
			if (cue.sound) this.audio.playSfx(cue.sound);
			if (cue.message) {
				this.notice.setText(cue.message).setVisible(true);
				this.noticeUntil = state.tick + TICK_HZ;
			}
		}
		if (this.notice.visible && state.tick >= this.noticeUntil) this.notice.setVisible(false);
		let holdMs = 0;
		for (const event of events) {
			switch (event.type) {
				case 'player-fired':
					this.audio.playSfx('sfx-laser', 0.3);
					break;
				case 'player-hit':
					this.hud.updateLives(event.lives);
					break;
				case 'breach-marks-changed':
					this.hint.setText(this.breach.hint);
					break;
				case 'wave-started':
					this.hud.updateWave(1, 1, event.waveIndex + 1, this.sim.waves.length);
					break;
				case 'enemy-hit':
				case 'enemy-killed': {
					const target = this.enemies.get(event.id);
					const feedback = this.sim.enemyById[event.enemyId].combatFeedback;
					if (!this.reducedMotion.matches) holdMs = Math.max(holdMs, feedback?.hitPauseMs ?? 30);
					if (event.type === 'enemy-killed') {
						this.audio.playSfx('sfx-enemy-death', 0.4);
						this.hud.updateScore(state.run.score);
						if (target && !this.reducedMotion.matches) {
							this.enemies.delete(event.id);
							deathBurst(target);
						}
					} else {
						this.audio.playSfx('sfx-hit', 0.25);
						if (target && !this.reducedMotion.matches) flashOnHit(target);
					}
					break;
				}
			}
		}
		return holdMs;
	}

	draw(state: SimState): void {
		const { player } = state;
		const bank = player.vx < -20 ? 0 : player.vx > 20 ? 2 : 1;
		this.player.setPosition(player.x, player.y).setFrame(bank);
		this.player.setAlpha(
			state.run.lives === 0 ? 0.25 : state.tick < player.invulnerableUntil ? 0.6 : 1,
		);
		const activeEnemies = new Set<number>();
		for (const e of state.enemies) {
			activeEnemies.add(e.id);
			let sprite = this.enemies.get(e.id);
			if (!sprite) {
				const def = this.sim.enemyById[e.enemyId];
				sprite = this.scene.add
					.sprite(e.x, e.y, def.spriteKey, 0)
					.setData('combatFeedback', def.combatFeedback);
				this.enemies.set(e.id, sprite);
			}
			if (sprite.texture.has('1'))
				sprite.setFrame(Math.floor((state.tick - e.spawnTick) / (TICK_HZ / 2)) % 2);
			sprite.setPosition(e.x, e.y);
		}
		this.removeMissing(this.enemies, activeEnemies);

		const activeShots = new Set<number>();
		this.drawShots(state.playerBullets, 0x00ff88, activeShots);
		this.drawShots(state.enemyBullets, 0xff4444, activeShots);
		this.removeMissing(this.shots, activeShots);
		this.drawBreachLine(state.tick);
	}

	private drawShots(bullets: readonly Bullet[], color: number, active: Set<number>): void {
		for (const bullet of bullets) {
			active.add(bullet.id);
			let shape = this.shots.get(bullet.id);
			if (!shape) {
				shape = this.scene.add.rectangle(bullet.x, bullet.y, bullet.w, bullet.h, color);
				this.shots.set(bullet.id, shape);
			}
			shape.setPosition(bullet.x, bullet.y);
		}
	}

	private removeMissing<T extends Phaser.GameObjects.GameObject>(
		views: Map<number, T>,
		active: Set<number>,
	): void {
		for (const [id, view] of views) {
			if (active.has(id)) continue;
			view.destroy();
			views.delete(id);
		}
	}

	private drawBreachLine(tick: number): void {
		const { width, height } = this.sim.tuning.field;
		const y = height - 3;
		this.line.clear().lineStyle(2, 0xffbd73, 0.75).lineBetween(0, y, width, y);
		const active = new Set<number>();
		const frame = warningFrame(tick, this.reducedMotion.matches);
		for (const span of this.spans) {
			active.add(span.id);
			this.line
				.lineStyle(5, 0xff605f, frame === 0 ? 1 : 0.7)
				.lineBetween(span.left, y, span.right, y);
			let marker = this.markers.get(span.id);
			if (!marker) {
				marker = this.scene.add
					.sprite(0, y - 10, 'sprite-telegraph', 0)
					.setDisplaySize(18, 18)
					.setDepth(2);
				this.markers.set(span.id, marker);
			}
			marker.setX((span.left + span.right) / 2).setFrame(frame);
		}
		this.removeMissing(this.markers, active);
	}

	finish(state: SimState, again: () => void): void {
		this.draw(state);
		this.audio.stopMusic();
		if (state.outcome === 'game-over') {
			this.audio.playSfx('sfx-player-death', 0.6);
			this.hud.showGameOver(state.run.score, state.run.currency, again);
		} else {
			this.audio.playSfx('sfx-stage-clear', 0.6);
			this.hud.showStageClear(state.run.score, state.run.currency, 0, false, again);
		}
	}

	destroy(): void {
		this.audio.destroy();
		this.hud.destroy();
	}
}

import { type Bullet, type Sim, type SimEvent, type SimState, TICK_HZ } from '@sg/sim';
import type * as Phaser from 'phaser';
import { AudioManager } from '../systems/AudioManager';
import { deathBurst, flashOnHit } from '../systems/CombatFeedback';
import { BreachFeedback, type WarningSpan, warningFrame, warningSpans } from './BreachFeedback';

type Sprite = Phaser.GameObjects.Sprite;
type Graphics = Phaser.GameObjects.Graphics;

/** Render-only projection of the authoritative state. No Arcade bodies or gameplay timers. */
export class PilotFieldView {
	private player: Sprite;
	private enemies = new Map<number, Sprite>();
	private shots = new Map<number, Graphics>();
	private markers = new Map<number, Sprite>();
	private line: Graphics;
	private notice: Phaser.GameObjects.Text;
	private noticeUntil = 0;
	private spans: WarningSpan[] = [];
	private reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
	readonly breach: BreachFeedback;
	private audio: AudioManager;

	constructor(
		private scene: Phaser.Scene,
		private sim: Sim,
		state: SimState,
	) {
		const stage = sim.content.campaign.stages[0];
		const { width, height } = sim.tuning.field;
		this.player = scene.add.sprite(state.player.x, state.player.y, sim.content.ship.spriteKey, 1);
		const frame = scene.add.graphics().lineStyle(2, 0x87b8c9, 0.55);
		const edge = 2;
		const notch = 15;
		for (const x of [edge, width - edge]) {
			const inward = x === edge ? notch : -notch;
			frame.lineBetween(x, edge, x + inward, edge);
			frame.lineBetween(x, edge, x, edge + notch);
			frame.lineBetween(x, height - edge, x, height - edge - notch);
		}
		this.line = scene.add.graphics().setDepth(2);
		this.audio = new AudioManager(scene);
		if (stage.musicKey) this.audio.playMusic(stage.musicKey);
		this.breach = new BreachFeedback(sim.tuning.escape, state.run.lives);
		this.notice = scene.add
			.text(width / 2, height - 18, '', {
				fontFamily: 'monospace',
				fontSize: '19px',
				color: '#fff1df',
				backgroundColor: '#581e19',
				padding: { x: 8, y: 4 },
			})
			.setOrigin(0.5, 1)
			.setDepth(3)
			.setVisible(false);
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
				case 'enemy-hit':
				case 'enemy-killed': {
					const target = this.enemies.get(event.id);
					const feedback = this.sim.enemyById[event.enemyId].combatFeedback;
					if (!this.reducedMotion.matches) holdMs = Math.max(holdMs, feedback?.hitPauseMs ?? 30);
					if (event.type === 'enemy-killed') {
						this.audio.playSfx('sfx-enemy-death', 0.4);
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
		this.drawShots(state.playerBullets, true, activeShots);
		this.drawShots(state.enemyBullets, false, activeShots);
		this.removeMissing(this.shots, activeShots);
		this.drawBreachLine(state.tick);
	}

	private drawShots(bullets: readonly Bullet[], friendly: boolean, active: Set<number>): void {
		for (const bullet of bullets) {
			active.add(bullet.id);
			let shot = this.shots.get(bullet.id);
			if (!shot) {
				shot = this.scene.add.graphics().setDepth(1);
				const w = bullet.w / 2;
				const h = bullet.h / 2;
				if (friendly) {
					// A Viper bolt has a white-hot nose and a narrow, fading exhaust.
					shot.fillStyle(0x168aca, 0.64).fillTriangle(-w, 0, w, 0, 0, h + 8);
					shot.fillStyle(0x00d4ff).fillTriangle(-w, -h + 2, w, -h + 2, 0, h + 3);
					shot.fillStyle(0xedffff).fillRoundedRect(-w * 0.55, -h, w * 1.1, h + 2, 1);
				} else {
					// The aimed enemy round has a broad amber head and a red tail.
					shot.fillStyle(0xf94c29).fillTriangle(-w - 1, 0, w + 1, 0, 0, h + 3);
					shot.fillStyle(0xffa145).fillTriangle(-w - 1, 0, 0, -h, w + 1, 0);
					shot.fillStyle(0xffefa9).fillCircle(0, -1, Math.max(1, w * 0.65));
				}
				shot.setRotation(Math.atan2(bullet.vy, bullet.vx) + Math.PI / 2);
				this.shots.set(bullet.id, shot);
			}
			shot.setPosition(bullet.x, bullet.y);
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
		this.audio.playSfx(state.outcome === 'game-over' ? 'sfx-player-death' : 'sfx-stage-clear', 0.6);
		this.scene.time.delayedCall(500, () => {
			this.scene.input.keyboard?.once('keydown-SPACE', again);
			this.scene.input.once('pointerdown', again);
		});
	}

	destroy(): void {
		this.audio.destroy();
	}
}

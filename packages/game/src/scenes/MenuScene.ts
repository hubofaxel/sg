import { firstContactContent } from '@sg/content';
import * as Phaser from 'phaser';
import type { GameEventBus } from '../events';
import { fieldPrompt } from '../systems/fieldPrompt';
import { computeTextScaleFactor, scaleFontSize } from '../systems/HudScale';
import { SCENE_KEYS } from './index';

/** Data passed when returning from GameScene */
export interface MenuSceneData {
	lastScore?: number;
}

// Starfield scroll speed in world pixels per second
const SCROLL_SPEED = 15;

export class MenuScene extends Phaser.Scene {
	private eventBus!: GameEventBus;
	private previewShip?: Phaser.GameObjects.Sprite;
	private titleText!: Phaser.GameObjects.Text;
	private promptText!: Phaser.GameObjects.Text;
	private scoreText: Phaser.GameObjects.Text | null = null;
	private bg1: Phaser.GameObjects.Image | null = null;
	private bg2: Phaser.GameObjects.Image | null = null;
	private resizeListener: (() => void) | null = null;
	private lastScore: number | undefined;
	private launching = false;
	private announcedReady = false;

	constructor() {
		super({ key: SCENE_KEYS.Menu });
	}

	init(data?: MenuSceneData): void {
		this.eventBus = this.registry.get('eventBus') as GameEventBus;
		this.lastScore = data?.lastScore;
		this.launching = false;
		this.scoreText = null;
		this.previewShip = undefined;
		this.bg1 = null;
		this.bg2 = null;
	}

	create(): void {
		const { width, height } = this.scale;
		const textScale = this.getTextScale();
		const pilot = this.registry.has('pilot');

		// Scrolling starfield — two copies for seamless vertical loop
		const bgKey = 'bg-starfield-sparse';
		if (pilot) {
			this.previewShip = this.add
				.sprite(width / 2, height * 0.34, firstContactContent.ship.spriteKey, 1)
				.setScale(1.7);
		} else if (this.textures.exists(bgKey)) {
			this.bg1 = this.add.image(width / 2, height / 2, bgKey);
			this.bg1.setDisplaySize(width, height);
			this.bg1.setDepth(-1);

			this.bg2 = this.add.image(width / 2, -height / 2, bgKey);
			this.bg2.setDisplaySize(width, height);
			this.bg2.setDepth(-1);
		} else {
			this.cameras.main.setBackgroundColor('#0a0a1a');
		}

		// Title
		this.titleText = this.add
			.text(
				width / 2,
				height * (pilot ? 0.52 : 0.28),
				pilot ? firstContactContent.campaign.stages[0].levels[0].name.toUpperCase() : 'SHIP GAME',
				{
					fontSize: `${scaleFontSize(48, textScale)}px`,
					fontFamily: 'monospace',
					color: '#ffffff',
					fontStyle: pilot ? 'bold' : 'normal',
				},
			)
			.setOrigin(0.5)
			.setAlpha(0);

		// Last run score (shown when returning from game over)
		if (this.lastScore != null) {
			this.scoreText = this.add
				.text(width / 2, height * 0.42, `LAST SCORE: ${this.lastScore}`, {
					fontSize: `${scaleFontSize(16, textScale)}px`,
					fontFamily: 'monospace',
					color: '#888888',
				})
				.setOrigin(0.5)
				.setAlpha(0);
		}

		// Launch prompt
		const promptY = pilot ? 0.66 : this.lastScore != null ? 0.55 : 0.5;
		this.promptText = this.add
			.text(width / 2, height * promptY, fieldPrompt('launch').toUpperCase(), {
				fontSize: `${scaleFontSize(18, textScale)}px`,
				fontFamily: 'monospace',
				color: pilot ? '#96eaff' : '#00ff88',
			})
			.setOrigin(0.5)
			.setAlpha(0);

		// Fade in UI elements
		this.tweens.add({
			targets: this.titleText,
			alpha: 1,
			duration: 600,
			ease: 'Sine.easeOut',
		});

		const fadeTargets = [this.promptText];
		if (this.scoreText) fadeTargets.push(this.scoreText);

		this.tweens.add({
			targets: fadeTargets,
			alpha: 1,
			duration: 600,
			delay: 300,
			ease: 'Sine.easeOut',
			onComplete: () => {
				if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
				// Pulse the prompt after it fades in
				this.tweens.add({
					targets: this.promptText,
					alpha: 0.3,
					duration: 1000,
					yoyo: true,
					repeat: -1,
				});
			},
		});

		// Input — tap/click/space to launch
		const launch = () => this.launchGame();
		this.input.keyboard?.once('keydown-SPACE', launch);
		this.input.once('pointerdown', launch);
		const surface = pilot ? this.game.canvas.parentElement : null;
		const launchFromMargin = (event: PointerEvent) => {
			if (event.target === surface && !this.game.isPaused) launch();
		};
		surface?.addEventListener('pointerdown', launchFromMargin);
		this.events.once(Phaser.Scenes.Events.SHUTDOWN, () =>
			surface?.removeEventListener('pointerdown', launchFromMargin),
		);

		// Resize handling
		this.resizeListener = () => this.layoutForResize();
		this.scale.on('resize', this.resizeListener);
		this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
			if (this.resizeListener) {
				this.scale.off('resize', this.resizeListener);
				this.resizeListener = null;
			}
		});

		this.eventBus.emit('scene-change', 'menu');
		// Startup is complete when the menu can consume the first launch gesture.
		if (!this.announcedReady) {
			this.announcedReady = true;
			this.eventBus.emit('ready');
		}
	}

	update(_time: number, delta: number): void {
		// Scroll starfield downward for a sense of motion
		if (this.bg1 && this.bg2) {
			const dy = (SCROLL_SPEED * delta) / 1000;
			this.bg1.y += dy;
			this.bg2.y += dy;

			const { height } = this.scale;
			// When the top image scrolls past the bottom, wrap it above the other
			if (this.bg1.y > height * 1.5) {
				this.bg1.y = this.bg2.y - height;
			}
			if (this.bg2.y > height * 1.5) {
				this.bg2.y = this.bg1.y - height;
			}
		}
	}

	private launchGame(): void {
		if (this.launching) return;
		this.launching = true;

		// Unlock audio context on first user gesture
		if (this.sound.locked) {
			this.sound.unlock();
		}

		// Launch transition: fade out UI, brief pause, then start game
		this.tweens.add({
			targets: [this.titleText, this.promptText, this.scoreText].filter(Boolean),
			alpha: 0,
			duration: 400,
			ease: 'Sine.easeIn',
		});

		this.cameras.main.fadeOut(600, 0, 0, 0);

		this.cameras.main.once('camerafadeoutcomplete', () => {
			this.scene.start(SCENE_KEYS.Game);
		});
	}

	private getTextScale(): number {
		return computeTextScaleFactor(this.scale.displaySize.width, this.scale.displaySize.height);
	}

	private layoutForResize(): void {
		const { width, height } = this.scale;
		const textScale = this.getTextScale();

		if (this.bg1) {
			this.bg1.setPosition(width / 2, this.bg1.y);
			this.bg1.setDisplaySize(width, height);
		}
		if (this.bg2) {
			this.bg2.setPosition(width / 2, this.bg2.y);
			this.bg2.setDisplaySize(width, height);
		}

		this.previewShip?.setPosition(width / 2, height * 0.34);
		this.titleText.setPosition(width / 2, height * (this.previewShip ? 0.52 : 0.28));
		this.titleText.setFontSize(scaleFontSize(48, textScale));

		const promptY = this.previewShip ? 0.66 : this.lastScore != null ? 0.55 : 0.5;
		this.promptText.setPosition(width / 2, height * promptY);
		this.promptText.setFontSize(scaleFontSize(18, textScale));

		if (this.scoreText) {
			this.scoreText.setPosition(width / 2, height * 0.42);
			this.scoreText.setFontSize(scaleFontSize(16, textScale));
		}
	}
}

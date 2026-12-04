import { TOUCH_GAIN } from '@sg/contracts';
import type * as Phaser from 'phaser';
import type { InputAdapter, InputIntent } from './InputIntent';

/** Track one drag on the play surface. DOM overlay controls receive their own pointer events. */
export class RelativeTouchInput implements InputAdapter {
	private scene: Phaser.Scene | null = null;
	private player: { x: number; y: number } | null = null;
	private grips = 0;
	private activePointerId: number | null = null;
	private lastX = 0;
	private lastY = 0;
	private targetX = 0;
	private targetY = 0;
	private intent: InputIntent = {
		moveVector: { x: 0, y: 0 },
		isPositionDelta: true,
		fireHeld: true,
		secondaryHeld: false,
		pausePressed: false,
	};

	setPlayer(player: { x: number; y: number }): void {
		this.player = player;
	}

	get gripCount(): number {
		return this.grips;
	}

	getTarget(): { x: number; y: number } | null {
		return this.activePointerId === null ? null : { x: this.targetX, y: this.targetY };
	}

	create(scene: Phaser.Scene): void {
		this.scene = scene;
		this.grips = 0;
		const canvas = scene.game.canvas;
		canvas.addEventListener('pointerdown', this.pointerDown);
		canvas.addEventListener('pointermove', this.pointerMove);
		canvas.addEventListener('pointerup', this.pointerEnd);
		canvas.addEventListener('pointercancel', this.pointerEnd);
		canvas.addEventListener('lostpointercapture', this.pointerEnd);
	}

	private pointerDown = (event: PointerEvent): void => {
		if (!this.scene || this.scene.game.isPaused || !this.player || this.activePointerId !== null)
			return;
		const position = this.toWorldCoords(event);
		if (!position) return;

		this.activePointerId = event.pointerId;
		this.grips++;
		this.lastX = position.x;
		this.lastY = position.y;
		this.targetX = this.player.x;
		this.targetY = this.player.y;
		this.scene.game.canvas.setPointerCapture(event.pointerId);
	};

	private pointerMove = (event: PointerEvent): void => {
		if (!this.scene || event.pointerId !== this.activePointerId) return;
		const position = this.toWorldCoords(event);
		if (!position) return;

		// Accumulate each drag segment so changing gain never re-scales previous travel.
		const gain: number = this.scene.registry.get('touchGain') ?? TOUCH_GAIN.default;
		this.targetX += (position.x - this.lastX) * gain;
		this.targetY += (position.y - this.lastY) * gain;
		this.lastX = position.x;
		this.lastY = position.y;
	};

	private pointerEnd = (event: PointerEvent): void => {
		if (this.activePointerId === event.pointerId) this.clear();
	};

	update(): InputIntent {
		if (this.activePointerId !== null && this.player) {
			this.intent.moveVector.x = this.targetX - this.player.x;
			this.intent.moveVector.y = this.targetY - this.player.y;
		}
		return this.intent;
	}

	clear(): void {
		const pointerId = this.activePointerId;
		this.activePointerId = null;
		this.intent.moveVector.x = 0;
		this.intent.moveVector.y = 0;
		const canvas = this.scene?.game.canvas;
		if (pointerId !== null && canvas?.hasPointerCapture(pointerId)) {
			canvas.releasePointerCapture(pointerId);
		}
	}

	destroy(): void {
		this.clear();
		const canvas = this.scene?.game.canvas;
		if (canvas) {
			canvas.removeEventListener('pointerdown', this.pointerDown);
			canvas.removeEventListener('pointermove', this.pointerMove);
			canvas.removeEventListener('pointerup', this.pointerEnd);
			canvas.removeEventListener('pointercancel', this.pointerEnd);
			canvas.removeEventListener('lostpointercapture', this.pointerEnd);
		}
		this.scene = null;
		this.player = null;
	}

	private toWorldCoords(event: PointerEvent): { x: number; y: number } | null {
		if (!this.scene) return null;
		const rect = this.scene.game.canvas.getBoundingClientRect();
		if (!rect.width || !rect.height) return null;
		return {
			x: ((event.clientX - rect.left) / rect.width) * this.scene.scale.width,
			y: ((event.clientY - rect.top) / rect.height) * this.scene.scale.height,
		};
	}
}

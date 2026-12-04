import type { Tuning } from '@sg/contracts';
import type { SimEnemy, SimEvent } from '@sg/sim';

type EnemyBox = Pick<SimEnemy, 'id' | 'x' | 'y' | 'h' | 'w' | 'offsetX' | 'offsetY'>;
export interface WarningSpan {
	id: number;
	left: number;
	right: number;
}

/** Clip approaching enemies' hitboxes to the visible bottom edge of the field. */
export function warningSpans(
	enemies: readonly EnemyBox[],
	width: number,
	height: number,
): WarningSpan[] {
	const spans: WarningSpan[] = [];
	for (const enemy of enemies) {
		if (enemy.y + enemy.offsetY + enemy.h / 2 < height - 90) continue;
		const x = enemy.x + enemy.offsetX;
		const left = Math.max(0, x - enemy.w / 2);
		const right = Math.min(width, x + enemy.w / 2);
		if (right > left) spans.push({ id: enemy.id, left, right });
	}
	return spans;
}

/** The visible warning line remains at full strength when pulsing is disabled. */
export function warningFrame(tick: number, reducedMotion: boolean): number {
	return reducedMotion ? 0 : Math.floor(tick / 12) % 2;
}

export interface BreachCue {
	message?: string;
	sound?: 'sfx-telegraph' | 'sfx-low-health' | 'sfx-hit';
}

export class BreachFeedback {
	private warned = new Set<number>();
	marks = 0;
	escapes = 0;

	constructor(
		private rule: Tuning['escape'],
		public lives: number,
	) {}

	get hint(): string {
		if (this.rule.penalty === 'life') return 'Each escape costs one life';
		return `Breaches ${this.marks}/${this.rule.marksPerLife} · ${this.rule.marksPerLife} costs a life · Clean wave −${this.rule.cleanWaveRecovery}`;
	}

	update(spans: readonly WarningSpan[], events: readonly SimEvent[]): BreachCue[] {
		const cues: BreachCue[] = [];
		for (const span of spans) {
			if (this.warned.has(span.id)) continue;
			this.warned.add(span.id);
			cues.push({ sound: 'sfx-telegraph' });
		}
		const hasEscape = events.some((e) => e.type === 'enemy-escaped');
		for (const event of events) {
			switch (event.type) {
				case 'enemy-killed':
					this.warned.delete(event.id);
					break;
				case 'enemy-escaped':
					this.warned.delete(event.id);
					this.escapes++;
					cues.push({ message: 'ENEMY ESCAPED' });
					break;
				case 'breach-marks-changed':
					if (event.marks < this.marks && !hasEscape)
						cues.push({ message: 'CLEAN WAVE · BREACH RECOVERED' });
					else if (event.marks > 0)
						cues.push({ message: `BREACH ${event.marks}/${this.rule.marksPerLife}` });
					this.marks = event.marks;
					break;
				case 'player-hit':
					this.lives = event.lives;
					if (event.cause === 'escape') cues.push({ message: 'BREACH · LIFE LOST' });
					else
						cues.push({
							message: event.cause === 'bullet' ? 'HIT BY ENEMY FIRE' : 'SHIP COLLISION',
							sound: 'sfx-hit',
						});
					if (this.lives === 1) cues.push({ sound: 'sfx-low-health' });
					break;
			}
		}
		return cues;
	}
}

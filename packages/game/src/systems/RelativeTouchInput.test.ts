import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('phaser', () => ({}));

const { RelativeTouchInput } = await import('./RelativeTouchInput');

type Listener = (e: unknown) => void;

function makeMockScene(sceneWidth = 800, sceneHeight = 600) {
	const canvasListeners: Record<string, Listener[]> = {};

	const canvas = {
		setPointerCapture: vi.fn(),
		hasPointerCapture: vi.fn(() => true),
		releasePointerCapture: vi.fn(),
		addEventListener: vi.fn((event: string, fn: Listener) => {
			if (!canvasListeners[event]) canvasListeners[event] = [];
			canvasListeners[event].push(fn);
		}),
		removeEventListener: vi.fn(),
		getBoundingClientRect: vi.fn(() => ({
			left: 0,
			top: 0,
			width: sceneWidth,
			height: sceneHeight,
		})),
	};

	return {
		input: { on: vi.fn(), off: vi.fn() },
		add: { graphics: vi.fn() },
		scale: { width: sceneWidth, height: sceneHeight },
		game: { canvas, isPaused: false },
		registry: { get: vi.fn(() => 1) },
		emitCanvas(event: string, e: object) {
			for (const fn of canvasListeners[event] ?? []) fn({ target: canvas, ...e });
		},
	};
}

function pointerEvent(pointerId: number, clientX: number, clientY: number) {
	return { pointerId, clientX, clientY };
}

function mockPlayer(x: number, y: number) {
	return { x, y };
}

describe('RelativeTouchInput', () => {
	let adapter: InstanceType<typeof RelativeTouchInput>;
	let mock: ReturnType<typeof makeMockScene>;
	let player: ReturnType<typeof mockPlayer>;

	beforeEach(() => {
		adapter = new RelativeTouchInput();
		mock = makeMockScene(800, 600);
		player = mockPlayer(400, 500);
		// biome-ignore lint/suspicious/noExplicitAny: Phaser scene mock
		adapter.create(mock as any);
		adapter.setPlayer(player);
	});

	it('uses the canvas scale for gutter drags and keeps capture on the pilot surface', () => {
		const pilot = new RelativeTouchInput();
		const surface = makeMockScene(800, 300);
		mock.game.canvas.getBoundingClientRect.mockReturnValue({
			left: 200,
			top: 0,
			width: 400,
			height: 300,
		});
		mock.registry.get.mockReturnValue(1.5);
		// biome-ignore lint/suspicious/noExplicitAny: Phaser scene and DOM surface mocks
		pilot.create(mock as any, surface.game.canvas as any);
		pilot.setPlayer(player);
		surface.emitCanvas('pointerdown', pointerEvent(1, 40, 100));
		expect(surface.game.canvas.setPointerCapture).toHaveBeenCalledWith(1);
		surface.emitCanvas('pointermove', pointerEvent(1, 70, 108));
		expect(pilot.getTarget()).toEqual({ x: 490, y: 524 });
		// A former capture on a canvas child can bubble after capture moves to its parent.
		surface.emitCanvas('lostpointercapture', {
			...pointerEvent(1, 70, 108),
			target: mock.game.canvas,
		});
		expect(pilot.gripCount).toBe(1);
		expect(pilot.getTarget()).toEqual({ x: 490, y: 524 });
		pilot.destroy();
		expect(surface.game.canvas.releasePointerCapture).toHaveBeenCalledWith(1);
		expect(surface.game.canvas.removeEventListener).toHaveBeenCalledTimes(5);
	});

	it('accepts a canvas grip and ignores pointerdown bubbling from HUD controls', () => {
		const pilot = new RelativeTouchInput();
		const surface = makeMockScene();
		// biome-ignore lint/suspicious/noExplicitAny: Phaser scene and DOM surface mocks
		pilot.create(mock as any, surface.game.canvas as any);
		pilot.setPlayer(player);
		surface.emitCanvas('pointerdown', {
			...pointerEvent(1, 700, 20),
			target: { tagName: 'BUTTON' },
		});
		expect(pilot.getTarget()).toBeNull();
		expect(pilot.gripCount).toBe(0);
		surface.emitCanvas('pointerdown', { ...pointerEvent(1, 200, 200), target: mock.game.canvas });
		expect(pilot.getTarget()).toEqual({ x: player.x, y: player.y });
		expect(pilot.gripCount).toBe(1);
	});

	it('isPositionDelta is always true', () => {
		const intent = adapter.update();
		expect(intent.isPositionDelta).toBe(true);
	});

	it('returns zero moveVector with no active pointer', () => {
		const intent = adapter.update();
		expect(intent.moveVector.x).toBe(0);
		expect(intent.moveVector.y).toBe(0);
	});

	it('starts a relative drag on the right half at the current ship position', () => {
		mock.emitCanvas('pointerdown', pointerEvent(1, 500, 300));
		expect(adapter.update().moveVector).toEqual({ x: 0, y: 0 });
		mock.emitCanvas('pointermove', pointerEvent(1, 600, 300));
		expect(adapter.update().moveVector).toEqual({ x: 100, y: 0 });
	});

	it('applies the live gain only to new travel', () => {
		mock.registry.get.mockReturnValue(1.5);
		mock.emitCanvas('pointerdown', pointerEvent(1, 500, 300));
		mock.emitCanvas('pointermove', pointerEvent(1, 600, 260));
		expect(adapter.update().moveVector).toEqual({ x: 150, y: -60 });
		player.x += 150;
		player.y -= 60;
		mock.registry.get.mockReturnValue(2);
		mock.emitCanvas('pointermove', pointerEvent(1, 610, 265));
		expect(adapter.update().moveVector).toEqual({ x: 20, y: 10 });
	});

	it('ignores touches starting while paused and reanchors after resume', () => {
		mock.emitCanvas('pointerdown', pointerEvent(1, 750, 400));
		adapter.clear();
		expect(mock.game.canvas.releasePointerCapture).toHaveBeenCalledWith(1);
		mock.game.isPaused = true;
		mock.emitCanvas('pointerdown', pointerEvent(2, 750, 400));
		mock.game.isPaused = false;
		mock.emitCanvas('pointermove', pointerEvent(2, 20, 0));
		expect(adapter.update().moveVector).toEqual({ x: 0, y: 0 });
		player.x = 100;
		mock.emitCanvas('pointerdown', pointerEvent(3, 300, 100));
		mock.emitCanvas('pointermove', pointerEvent(3, 307, 100));
		expect(adapter.update().moveVector).toEqual({ x: 7, y: 0 });
	});

	it('drops its target when capture moves to another element', () => {
		mock.emitCanvas('pointerdown', pointerEvent(1, 0, 0));
		mock.emitCanvas('pointermove', pointerEvent(1, 90, 10));
		mock.emitCanvas('lostpointercapture', pointerEvent(1, 90, 10));
		expect(adapter.update().moveVector).toEqual({ x: 0, y: 0 });
	});

	it('exposes a target and counts each accepted grip exactly once', () => {
		expect(adapter.getTarget()).toBeNull();
		expect(adapter.gripCount).toBe(0);
		mock.emitCanvas('pointerdown', pointerEvent(1, 100, 200));
		mock.emitCanvas('pointerdown', pointerEvent(2, 200, 300));
		mock.emitCanvas('pointermove', pointerEvent(1, 130, 180));
		expect(adapter.getTarget()).toEqual({ x: 430, y: 480 });
		expect(adapter.gripCount).toBe(1);
		adapter.clear();
		expect(adapter.getTarget()).toBeNull();
		player.x = 600;
		mock.emitCanvas('pointerdown', pointerEvent(2, 70, 20));
		expect(adapter.getTarget()).toEqual({ x: 600, y: 500 });
		expect(adapter.gripCount).toBe(2);
	});

	it('1:1 tracking: finger moves 50px right, ship delta is 50px right', () => {
		// Touch at (200, 300), ship at (400, 500)
		mock.emitCanvas('pointerdown', pointerEvent(1, 200, 300));
		// Drag finger 50px right to (250, 300)
		mock.emitCanvas('pointermove', pointerEvent(1, 250, 300));

		const intent = adapter.update();
		// Target = 400 + (250 - 200) = 450. Delta = 450 - 400 = 50
		expect(intent.moveVector.x).toBe(50);
		expect(intent.moveVector.y).toBe(0);
	});

	it('1:1 tracking: diagonal finger movement', () => {
		mock.emitCanvas('pointerdown', pointerEvent(1, 200, 300));
		mock.emitCanvas('pointermove', pointerEvent(1, 230, 340));

		const intent = adapter.update();
		// deltaX = 30, deltaY = 40
		expect(intent.moveVector.x).toBe(30);
		expect(intent.moveVector.y).toBe(40);
	});

	it('ship follows finger continuously', () => {
		mock.emitCanvas('pointerdown', pointerEvent(1, 200, 300));
		mock.emitCanvas('pointermove', pointerEvent(1, 250, 300));

		// First frame: delta = 50
		let intent = adapter.update();
		expect(intent.moveVector.x).toBe(50);

		// Simulate GameScene applying the delta
		player.x = 450;

		// Second frame: no further finger movement, delta should be 0
		intent = adapter.update();
		expect(intent.moveVector.x).toBe(0);
	});

	it('pointerup stops tracking', () => {
		mock.emitCanvas('pointerdown', pointerEvent(1, 200, 300));
		mock.emitCanvas('pointermove', pointerEvent(1, 260, 300));
		mock.emitCanvas('pointerup', pointerEvent(1, 260, 300));

		const intent = adapter.update();
		expect(intent.moveVector.x).toBe(0);
		expect(intent.moveVector.y).toBe(0);
	});

	it('second finger does not steal tracking', () => {
		mock.emitCanvas('pointerdown', pointerEvent(1, 200, 300));
		mock.emitCanvas('pointermove', pointerEvent(1, 250, 300));
		mock.emitCanvas('pointerdown', pointerEvent(2, 100, 100));
		mock.emitCanvas('pointermove', pointerEvent(2, 50, 50));

		const intent = adapter.update();
		// Still tracking finger 1: delta = 50
		expect(intent.moveVector.x).toBe(50);
	});

	it('pointercancel clears state', () => {
		mock.emitCanvas('pointerdown', pointerEvent(1, 200, 300));
		mock.emitCanvas('pointermove', pointerEvent(1, 260, 300));
		mock.emitCanvas('pointercancel', pointerEvent(1, 260, 300));

		const intent = adapter.update();
		expect(intent.moveVector.x).toBe(0);
	});

	it('clear() zeros everything', () => {
		mock.emitCanvas('pointerdown', pointerEvent(1, 200, 300));
		mock.emitCanvas('pointermove', pointerEvent(1, 260, 300));
		adapter.clear();

		const intent = adapter.update();
		expect(intent.moveVector.x).toBe(0);
		expect(intent.moveVector.y).toBe(0);
	});

	it('fireHeld is always true (auto-fire)', () => {
		expect(adapter.update().fireHeld).toBe(true);
	});

	it('handles CSS-scaled canvas correctly', () => {
		// Canvas is 400 CSS pixels but world is 800
		const scaled = makeMockScene(800, 600);
		(scaled.game.canvas.getBoundingClientRect as ReturnType<typeof vi.fn>).mockReturnValue({
			left: 0,
			top: 0,
			width: 400,
			height: 300,
		});
		const a = new RelativeTouchInput();
		const p = mockPlayer(400, 300);
		// biome-ignore lint/suspicious/noExplicitAny: mock
		a.create(scaled as any);
		a.setPlayer(p);

		// Touch at CSS (100, 150) = world (200, 300)
		scaled.emitCanvas('pointerdown', pointerEvent(1, 100, 150));
		// Move to CSS (125, 150) = world (250, 300) → delta = 50 world px
		scaled.emitCanvas('pointermove', pointerEvent(1, 125, 150));

		const intent = a.update();
		expect(intent.moveVector.x).toBe(50);
		expect(intent.moveVector.y).toBe(0);
	});
});

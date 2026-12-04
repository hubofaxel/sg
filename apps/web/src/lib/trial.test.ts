import { describe, expect, it } from 'vitest';
import { readTrial } from './trial';

describe('initial pilot field', () => {
	it('opens a fresh live trial in the current orientation with matched settings', () => {
		const params = new URLSearchParams('engine=sim&runSeed=0');
		const landscape = readTrial(params, false);
		expect(landscape).toEqual({
			profile: 'landscape-baseline',
			breach: 'life',
			follow: 'uncapped',
			runSeed: 0,
		});
		expect(readTrial(params, true)).toEqual({ ...landscape, profile: 'portrait-trial' });
		expect(readTrial(new URLSearchParams(), true)).toBeUndefined();
	});

	it('keeps a deliberately selected field when the screen is turned', () => {
		expect(
			readTrial(new URLSearchParams('engine=sim&profile=landscape-baseline'), true)?.profile,
		).toBe('landscape-baseline');
		expect(
			readTrial(new URLSearchParams('engine=sim&profile=portrait-trial'), false)?.profile,
		).toBe('portrait-trial');
	});

	it.each(['idle', 'intercept', 'sweep'])(
		'plays the checked-in %s replay in its recorded landscape field on a portrait screen',
		(name) => {
			expect(readTrial(new URLSearchParams(`engine=sim&replay=${name}`), true)).toMatchObject({
				profile: 'landscape-baseline',
				replay: name,
				runSeed: 42,
			});
		},
	);
});

import { describe, expect, it } from 'vitest';
import { CampaignSchema } from '../wave/wave.schema';
import { TuningSchema } from './tuning.schema';

describe('pilot configuration', () => {
	it('reads a legacy campaign with a stable seed and rejects invalid explicit seeds', () => {
		const layoutSeed = CampaignSchema.shape.layoutSeed;
		expect(layoutSeed.parse(undefined)).toBe(1);
		expect(layoutSeed.parse(0xffffffff)).toBe(0xffffffff);
		for (const invalid of [-1, 0x100000000, 0.25])
			expect(layoutSeed.safeParse(invalid).success).toBe(false);
	});
	it('requires a playable field, finite speeds and meaningful breach thresholds', () => {
		expect(
			TuningSchema.shape.field.safeParse({ id: 'portrait-trial', width: 0, height: 800 }).success,
		).toBe(false);
		expect(TuningSchema.shape.enemyBullets.shape.aimedSpeed.safeParse(Infinity).success).toBe(
			false,
		);
		expect(TuningSchema.shape.escape.shape.marksPerLife.safeParse(0).success).toBe(false);
	});
});

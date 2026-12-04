import { z } from 'zod';

export const FieldProfileSchema = z.enum(['landscape-baseline', 'portrait-trial']);
export type FieldProfile = z.infer<typeof FieldProfileSchema>;
const positive = z.number().positive();
const count = z.number().int().positive();

export const TuningSchema = z
	.object({
		field: z.object({ id: FieldProfileSchema, width: positive, height: positive }),
		player: z.object({
			startX: z.number(),
			startY: z.number(),
			clampMargin: positive,
			muzzleOffsetY: z.number(),
			invulnerabilitySeconds: z.number().nonnegative(),
			follow: z.enum(['uncapped', 'capped']),
			followMaxSpeed: positive,
		}),
		escape: z.object({
			lineOffset: z.number().nonnegative(),
			penalty: z.enum(['life', 'meter']),
			respectsInvulnerability: z.boolean(),
			marksPerLife: count,
			cleanWaveRecovery: z.number().int().nonnegative(),
		}),
		bounds: z.object({ bulletMargin: z.number().nonnegative() }),
		spawn: z.object({ y: z.number(), margin: positive, vSpacing: positive }),
		enemyBullets: z.object({
			width: positive,
			height: positive,
			aimedSpeed: positive,
			muzzleOffsetY: z.number(),
			firstShotDelaySeconds: z.number().nonnegative(),
		}),
		movement: z.object({
			verticalScale: positive,
			sine: z.object({ amplitude: positive, frequency: positive }),
		}),
	})
	.superRefine(({ field, player, spawn }, ctx) => {
		for (const [key, extent] of [
			['startX', field.width],
			['startY', field.height],
		] as const) {
			if (player[key] < player.clampMargin || player[key] > extent - player.clampMargin) {
				ctx.addIssue({
					code: 'custom',
					path: ['player', key],
					message: 'Start position must be inside the player bounds.',
				});
			}
		}
		if (spawn.margin * 2 >= field.width || spawn.y >= 0) {
			ctx.addIssue({
				code: 'custom',
				path: ['spawn'],
				message: 'Enemy spawn must be above the field with space for formations.',
			});
		}
	});
export type Tuning = z.infer<typeof TuningSchema>;

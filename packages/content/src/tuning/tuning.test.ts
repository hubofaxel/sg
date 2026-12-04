import { TuningSchema } from '@sg/contracts';
import { describe, expect, it } from 'vitest';
import {
	bosses,
	campaign,
	firstContactContent,
	primaryWeapons,
	resolveTuning,
	tuning,
	v1Enemies,
} from '../index';

describe('First Contact profiles', () => {
	it('uses the Viper and its primary weapon, and the checked-in campaign seed', () => {
		expect(firstContactContent.weapon.type).toBe(
			firstContactContent.ship.baseStats.defaultWeaponType,
		);
		expect(campaign.layoutSeed).toBe(1);
		expect(resolveTuning('landscape-baseline', 'life')).toEqual(tuning);
	});
	it('matches normalized formation bounds and time-to-breach in both fields', () => {
		const trial = resolveTuning('portrait-trial', 'meter', 'capped');
		for (const p of [tuning, trial]) {
			expect(p.spawn.margin / p.field.width).toBe(0.05);
			expect((p.field.height + p.escape.lineOffset - p.spawn.y) / p.movement.verticalScale).toBe(
				640,
			);
			expect(p.player.startX).toBe(p.field.width / 2);
		}
		expect(trial.escape).toMatchObject({ penalty: 'meter', marksPerLife: 3, cleanWaveRecovery: 1 });
		expect(trial.player.follow).toBe('capped');
		expect(tuning.escape.penalty).toBe('life');
		expect(
			TuningSchema.safeParse({ ...trial, player: { ...trial.player, startX: -1 } }).success,
		).toBe(false);
	});
	it('keeps authored gameplay intervals on ticks or in the reviewed cooldown list', () => {
		const exceptions: string[] = [];
		function duration(id: string, seconds: number) {
			if (Math.abs(seconds * 60 - Math.round(seconds * 60)) > 1e-8)
				exceptions.push(`${id}=${seconds}`);
		}
		for (const w of primaryWeapons)
			for (const l of w.levels) {
				duration(`${w.id}/${l.level}`, l.cooldown.duration);
				if (l.beamDuration) duration(`${w.id}/beam/${l.level}`, l.beamDuration);
			}
		for (const e of v1Enemies) if (e.fireInterval) duration(e.id, e.fireInterval);
		for (const boss of bosses)
			for (const p of boss.phases) {
				if (p.fireInterval) duration(boss.id, p.fireInterval);
				for (const m of p.minionSpawns) duration(boss.id, m.interval);
			}
		for (const stage of campaign.stages)
			for (const level of stage.levels)
				for (const wave of level.waves) {
					duration(level.id, wave.predelaySeconds);
					for (const s of wave.spawns) {
						duration(s.enemyId, s.delaySeconds);
						duration(s.enemyId, s.spawnInterval);
					}
				}
		expect(exceptions).toEqual([
			'wpn-basic-laser/2=0.22',
			'wpn-basic-laser/4=0.18',
			'wpn-spread-shot/2=0.38',
			'wpn-spread-shot/4=0.32',
			'wpn-spread-shot/5=0.28',
		]);
	});
});

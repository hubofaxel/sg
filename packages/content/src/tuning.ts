import { type FieldProfile, type Tuning, TuningSchema } from '@sg/contracts';
import portrait from './tuning/portrait.json';
import baseline from './tuning/tuning.json';

export const tuning = TuningSchema.parse(baseline);

export function resolveTuning(
	field: FieldProfile,
	breachRule: Tuning['escape']['penalty'],
	follow: Tuning['player']['follow'] = 'uncapped',
): Tuning {
	const profile = field === 'portrait-trial' ? portrait : tuning;
	return TuningSchema.parse({
		...tuning,
		field: profile.field,
		player: { ...tuning.player, ...profile.player, follow },
		spawn: { ...tuning.spawn, ...profile.spawn },
		movement: {
			verticalScale: profile.movement.verticalScale,
			sine: { ...tuning.movement.sine, ...profile.movement.sine },
		},
		escape: { ...tuning.escape, penalty: breachRule },
	});
}

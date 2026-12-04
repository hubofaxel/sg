import type { PilotOptions } from '@sg/game';

export function readTrial(
	params: URLSearchParams,
	portraitAtMount = false,
): PilotOptions | undefined {
	if (params.get('engine') !== 'sim') return undefined;
	const seed = params.get('runSeed');
	const replayParam = params.get('replay');
	const replay =
		replayParam === 'idle' || replayParam === 'intercept' || replayParam === 'sweep'
			? replayParam
			: undefined;
	const requested = params.get('profile');
	const defaultProfile = portraitAtMount && !replay ? 'portrait-trial' : 'landscape-baseline';
	const profile =
		requested === 'portrait-trial' || requested === 'landscape-baseline'
			? requested
			: defaultProfile;
	return {
		profile,
		breach: params.get('breach') === 'meter' ? 'meter' : 'life',
		follow: params.get('follow') === 'capped' ? 'capped' : 'uncapped',
		runSeed: seed !== null && /^\d+$/.test(seed) && Number(seed) <= 0xffffffff ? Number(seed) : 42,
		...(replay ? { replay } : {}),
	};
}

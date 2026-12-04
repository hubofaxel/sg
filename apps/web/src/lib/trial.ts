import type { PilotOptions } from '@sg/game';

export function readTrial(params: URLSearchParams): PilotOptions | undefined {
	if (params.get('engine') !== 'sim') return undefined;
	const seed = params.get('runSeed');
	const replay = params.get('replay');
	return {
		profile: params.get('profile') === 'portrait-trial' ? 'portrait-trial' : 'landscape-baseline',
		breach: params.get('breach') === 'meter' ? 'meter' : 'life',
		follow: params.get('follow') === 'capped' ? 'capped' : 'uncapped',
		runSeed: seed !== null && /^\d+$/.test(seed) && Number(seed) <= 0xffffffff ? Number(seed) : 42,
		...(replay === 'idle' || replay === 'intercept' || replay === 'sweep' ? { replay } : {}),
	};
}

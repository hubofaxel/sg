import { type PilotReplay, parsePilotReplay } from '@sg/sim/replay';

const recordings = {
	idle: new URL('../../../sim/golden/first-contact.jsonl', import.meta.url),
	intercept: new URL('../../../sim/golden/intercept.jsonl', import.meta.url),
	sweep: new URL('../../../sim/golden/sweep.jsonl', import.meta.url),
};

export async function loadPilotReplay(name: keyof typeof recordings): Promise<PilotReplay> {
	const response = await fetch(recordings[name]);
	if (!response.ok) throw new Error(`Replay asset failed to load (${response.status})`);
	return parsePilotReplay(await response.text());
}

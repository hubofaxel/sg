<script lang="ts">
import type { GameHandle, PilotOptions, ReplayResult, TrialMetrics } from '@sg/game';
import TouchGainControl from './TouchGainControl.svelte';

interface Props {
	pilot: PilotOptions;
	handle: GameHandle | null;
}

let { pilot, handle }: Props = $props();
let metrics = $state<TrialMetrics>();
let replay = $state<ReplayResult>();
let recording = $state<string>();
let panelOpen = $state(false);
const fieldClass =
	'mb-1 block min-h-11 w-full rounded border border-[#47677b] bg-slate-900 px-2 text-base text-white';

$effect(() => {
	const game = handle;
	if (!game) return;
	const observe = (value: TrialMetrics) => {
		metrics = value;
	};
	const finishReplay = (value: ReplayResult) => {
		replay = value;
	};
	let downloadUrl: string | undefined;
	const clearRecording = () => {
		if (downloadUrl) URL.revokeObjectURL(downloadUrl);
		downloadUrl = undefined;
		recording = undefined;
	};
	const reset = (scene: string) => {
		if (scene !== 'game') return;
		clearRecording();
		replay = undefined;
		metrics = undefined;
	};
	const finishRecording = (jsonl: string) => {
		clearRecording();
		downloadUrl = URL.createObjectURL(new Blob([jsonl], { type: 'application/x-ndjson' }));
		recording = downloadUrl;
	};
	game.on('trial-metrics', observe);
	game.on('scene-change', reset);
	game.on('replay-result', finishReplay);
	game.on('trial-recording', finishRecording);
	return () => {
		game.off('trial-metrics', observe);
		game.off('scene-change', reset);
		game.off('replay-result', finishReplay);
		game.off('trial-recording', finishRecording);
		clearRecording();
	};
});

function restart(event: SubmitEvent) {
	event.preventDefault();
	const fields = new FormData(event.currentTarget as HTMLFormElement);
	const url = new URL(window.location.href);
	for (const key of ['profile', 'breach', 'follow', 'runSeed']) {
		url.searchParams.set(key, String(fields.get(key)));
	}
	// A fresh game, listener set and metrics on every run, even with identical parameters.
	window.location.assign(url.href);
}

function containGameKeys(event: KeyboardEvent) {
	// Keep editing, selection and button activation independent of Phaser's keyboard manager.
	event.stopPropagation();
}
</script>

<section
	class="absolute bottom-[max(.625rem,env(safe-area-inset-bottom))] left-[max(.625rem,env(safe-area-inset-left))] z-30 max-w-[calc(100vw-1rem)] font-mono text-sm text-slate-100"
	aria-label="First Contact trial"
>
	{#if panelOpen}
		<div id="trial-panel" class="mb-1 max-h-[calc(100dvh-7.5rem)] w-80 max-w-full overflow-auto overscroll-contain rounded border border-[#47677b] bg-[#091423]/95 p-3">
			<h2 class="font-bold text-white">First Contact trial</h2>
			{#if pilot.replay}<p class="text-slate-300">Replay · {pilot.replay}</p>{/if}
			<dl class="my-3 grid grid-cols-3 gap-2 border-y border-slate-700 py-2 text-xs [&_dd]:text-base [&_dd]:font-bold [&_dd]:tabular-nums [&_dd]:text-white">
				<div><dt>Wave</dt><dd>{metrics?.wave ?? '—'}</dd></div>
				<div><dt>Lives</dt><dd>{metrics?.lives ?? '—'}</dd></div>
				<div><dt>Breach marks</dt><dd>{metrics?.breachMarks ?? '—'}</dd></div>
				<div><dt>Crossings</dt><dd data-trial-crossings={metrics?.crossings}>{metrics?.crossings ?? '—'}</dd></div>
				<div><dt>Re-grips</dt><dd data-trial-regrips={metrics?.regrips}>{metrics?.regrips ?? '—'}</dd></div>
				<div><dt>Escapes</dt><dd data-trial-escapes={metrics?.escapes}>{metrics?.escapes ?? '—'}</dd></div>
			</dl>
			<TouchGainControl />
			<form onsubmit={restart}>
				<fieldset class="grid grid-cols-2 gap-x-2">
					<legend class="py-2 font-bold">Next run</legend>
					<div>
						<label for="trial-profile">Field</label>
						<select class={fieldClass} id="trial-profile" name="profile" onkeydown={containGameKeys} onkeyup={containGameKeys}>
							<option value="landscape-baseline" selected={pilot.profile === 'landscape-baseline'}>Landscape</option>
							<option value="portrait-trial" selected={pilot.profile === 'portrait-trial'}>Portrait</option>
						</select>
					</div>
					<div>
						<label for="trial-follow">Follow</label>
						<select class={fieldClass} id="trial-follow" name="follow" onkeydown={containGameKeys} onkeyup={containGameKeys}>
							<option value="uncapped" selected={pilot.follow === 'uncapped'}>Uncapped</option>
							<option value="capped" selected={pilot.follow === 'capped'}>Capped</option>
						</select>
					</div>
					<div>
						<label for="trial-breach">Breach rule</label>
						<select class={fieldClass} id="trial-breach" name="breach" onkeydown={containGameKeys} onkeyup={containGameKeys}>
							<option value="life" selected={pilot.breach === 'life'}>Lose a life</option>
							<option value="meter" selected={pilot.breach === 'meter'}>Breach meter</option>
						</select>
					</div>
					<div>
						<label for="trial-runSeed">Run seed</label>
						<input class={fieldClass} type="number" id="trial-runSeed" name="runSeed" min="0" max="4294967295" step="1" required value={pilot.runSeed} onkeydown={containGameKeys} onkeyup={containGameKeys} />
					</div>
				</fieldset>
				<button class="mt-2 min-h-11 w-full rounded bg-cyan-200 px-2 font-bold text-slate-950" type="submit" onkeydown={containGameKeys} onkeyup={containGameKeys}>Restart trial</button>
			</form>
			{#if recording}
				<a class="mt-1 flex min-h-11 items-center justify-center text-cyan-200 underline" href={recording} download={`first-contact-${pilot.profile}-${pilot.runSeed}.jsonl`}>Download replay</a>
			{/if}
		</div>
	{/if}
	<button class="min-h-11 rounded-[3px] border border-[#47677b] bg-[#091423]/95 px-3 text-xs tracking-wide text-cyan-100 focus-visible:outline-2 focus-visible:outline-cyan-300" type="button" aria-expanded={panelOpen} aria-controls="trial-panel" onclick={() => (panelOpen = !panelOpen)} onkeydown={containGameKeys} onkeyup={containGameKeys}>
		{panelOpen ? 'Hide trial controls' : 'Trial controls'}
	</button>
	{#if replay}
		<output class="ml-1 rounded bg-[#091423]/95 px-2 py-1 text-xs" data-replay-status={replay.status} data-replay-tick={replay.tick} data-replay-hash={replay.stateHash} data-replay-error={replay.message}>
			Replay {replay.status} at tick {replay.tick}{replay.message ? ` · ${replay.message}` : ''}
		</output>
	{/if}
</section>

<script lang="ts">
import type { GameHandle, PilotOptions, TrialMetrics } from '@sg/game';

interface Props {
	handle: GameHandle | null;
	pilot: PilotOptions;
}

let { handle, pilot }: Props = $props();
let metrics = $state<TrialMetrics>();
let flight = $derived(metrics?.flight);

$effect(() => {
	const game = handle;
	if (!game) return;
	const reset = () => {
		metrics = undefined;
	};
	const observe = (next: TrialMetrics) => {
		metrics = next;
	};
	game.on('scene-change', reset);
	game.on('trial-metrics', observe);
	return () => {
		game.off('scene-change', reset);
		game.off('trial-metrics', observe);
		reset();
	};
});
</script>

{#if metrics && flight}
	<section class="instruments pointer-events-none absolute inset-0 z-10 select-none font-mono tabular-nums text-[#edf4ff]" class:portrait-field={pilot.profile === 'portrait-trial'} aria-label="Flight instruments">
		<h2 class="mission m-0 leading-tight font-bold tracking-tight text-[#ebf4ff]">{flight.levelName}</h2>
		<div class="readout score">
			<span class="label">Score</span>
			<strong class="value text-[#ffda77]" data-flight-score={flight.score}>{String(flight.score).padStart(4, '0')}</strong>
		</div>
		<div class="readout wave">
			<span class="label">Wave</span>
			<strong class="value text-[#c6edff]" data-flight-wave={metrics.wave}>{String(metrics.wave).padStart(2, '0')}<small> / {String(flight.waves).padStart(2, '0')}</small></strong>
		</div>
		<div class="readout hull">
			<span class="label">Lives</span>
			<span class="flex h-[1.75em] items-center gap-[3px]" data-flight-lives={metrics.lives}>
				<span class="sr-only">{metrics.lives} of {flight.maxLives}</span>
				{#each Array(flight.maxLives) as _, i (i)}
					<span aria-hidden="true" class="life-pip" class:live={i < metrics.lives} class:critical={metrics.lives === 1 && i === 0}></span>
				{/each}
			</span>
		</div>
		<div class="breach" data-flight-breach={metrics.breachMarks}>
			<span class="label">Breach rule</span>
			<p class="m-0 text-[.75rem] leading-snug font-medium text-[#ead5a9]">{flight.breachHint}</p>
		</div>
	</section>
	{#if flight.outcome}
		<div class="result pointer-events-none absolute inset-0 z-10 grid place-content-center justify-items-center text-center font-mono" role="status">
			<div class="border-t-2 border-cyan-300 bg-[#080d1bee] px-7 py-4 shadow-xl">
				<h2 class="m-0 text-[clamp(1.45rem,4vw,2.5rem)] font-black tracking-tight text-slate-50">{flight.outcome === 'game-over' ? 'Flight over' : 'First Contact clear'}</h2>
				{#if flight.retryHint}
					<p class="mt-1 text-sm text-[#b1dbe8]">{flight.retryHint}.</p>
				{/if}
			</div>
		</div>
	{/if}
{/if}

<style>
	/* The instrument layout follows the free space around the centered FIT canvas. */
	.instruments {
		--left: max(14px, calc(env(safe-area-inset-left, 0px) + 6px));
		--right: max(14px, calc(env(safe-area-inset-right, 0px) + 6px));
		--top: max(13px, calc(env(safe-area-inset-top, 0px) + 6px));
		--bottom: max(13px, calc(env(safe-area-inset-bottom, 0px) + 6px));
		--field-width: 133.333333dvh;
		--field-height: 75dvw;
		display: grid;
		grid-template-columns: max-content max-content max-content 1fr;
		grid-template-rows: auto 1fr auto;
		gap: 0 clamp(10px, 3vw, 22px);
		padding: var(--top) var(--right) var(--bottom) var(--left);
		text-shadow: 0 1px 2px #020610, 0 0 8px #040711;
	}
	.instruments.portrait-field { --field-width: 75dvh; --field-height: 133.333333dvw; }
	.mission { display: none; }
	.readout { display: grid; align-content: start; justify-items: start; }
	.label { font-size: .69rem; line-height: 1.2; letter-spacing: .08em; color: #acc0d3; }
	.value { font-size: clamp(1rem, 3.2vw, 1.6rem); line-height: 1.35; font-weight: 700; white-space: nowrap; }
	.value small { font-size: .61em; color: #9bafc2; }
	.score { grid-area: 1 / 1; }
	.wave { grid-area: 1 / 2; }
	.hull { grid-area: 1 / 3; }
	.life-pip { width: 7px; height: 14px; transform: skewX(-14deg); background: #233346; border: 1px solid #4c6072; }
	.life-pip.live { background: #74e6f6; border-color: #b8faff; }
	.life-pip.critical { background: #ff916f; border-color: #ffbea8; }
	.breach { grid-area: 3 / 1 / 4 / -1; justify-self: end; align-self: end; max-width: min(51%, 18rem); text-align: right; }
	@media (orientation: portrait) and (max-aspect-ratio: 2/3) {
		.instruments {
			--free-end: max(0px, calc((100dvh - var(--field-height)) / 2));
			grid-template-rows: auto auto 1fr auto;
			padding-top: max(var(--top), calc(var(--free-end) / 2 - 38px));
			padding-bottom: max(var(--bottom), calc(var(--free-end) / 2 - 14px));
		}
		.mission { display: block; grid-area: 1 / 1 / 2 / -1; font-size: 1rem; margin-bottom: 9px; }
		.score { grid-area: 2 / 1; }
		.wave { grid-area: 2 / 2; }
		.hull { grid-area: 2 / 3; }
		.value { font-size: 1.3rem; }
		.breach { grid-area: 4 / 1 / 5 / -1; }
	}
	@media (min-aspect-ratio: 7/4) and (min-width: 620px) {
		.instruments {
			--wing: max(0px, calc((100dvw - var(--field-width)) / 2));
			grid-template-columns: clamp(64px, calc(var(--wing) - var(--left) - 8px), 132px) 1fr clamp(64px, calc(var(--wing) - var(--right) - 8px), 132px);
			grid-template-rows: 1fr auto auto auto 1fr;
			gap: 12px 0;
		}
		.value { font-size: clamp(1.1rem, 2.9vw, 1.8rem); }
		.mission { display: block; grid-area: 2 / 1; font-size: clamp(.8rem, 1.6vw, 1rem); }
		.score { grid-area: 3 / 1; }
		.wave { grid-area: 4 / 1; }
		.hull { grid-area: 3 / 3; }
		.breach { grid-area: 4 / 3; justify-self: stretch; align-self: start; max-width: none; text-align: left; }
		.breach .label { display: block; margin-bottom: 4px; }
		.readout { border-left: 2px solid #456478; padding-left: 8px; }
		.score { border-color: #c6a353; }
		.hull { border-color: #56c5d5; }
		.breach { padding-left: 10px; }
	}
</style>

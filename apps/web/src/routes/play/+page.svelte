<script lang="ts">
import type { GameHandle, PilotOptions } from '@sg/game';
import { onMount } from 'svelte';
import GameCanvas from '#lib/components/GameCanvas.svelte';
import GameOverlay from '#lib/components/GameOverlay.svelte';
import PilotHud from '#lib/components/PilotHud.svelte';
import RotateOverlay from '#lib/components/RotateOverlay.svelte';
import TrialControls from '#lib/components/TrialControls.svelte';
import { readTrial } from '#lib/trial.js';
import { resolve } from '$app/paths';

let gameHandle: GameHandle | null = $state(null);
let pilot = $state<PilotOptions>();
let routeReady = $state(false);

// Static hosting shares one HTML page for both engines. Select before mounting Phaser.
onMount(() => {
	pilot = readTrial(
		new URL(window.location.href).searchParams,
		window.matchMedia('(orientation: portrait)').matches,
	);
	routeReady = true;
});
</script>

<svelte:head>
	<title>Play — Ship Game</title>
</svelte:head>

<main class="play-page" data-profile={pilot?.profile}>
	{#if pilot}
		<div aria-hidden="true" class="pilot-sky pointer-events-none absolute inset-0 overflow-hidden">
			<img alt="" src={resolve('/').replace(/\/$/, '') + '/assets/backgrounds/bg-starfield-dense.png'} class="absolute max-w-none select-none" />
		</div>
	{/if}
	{#if routeReady}
		<GameCanvas {pilot} onhandle={(h) => (gameHandle = h)} />
		<GameOverlay pilot={Boolean(pilot)} handle={gameHandle} />
		{#if pilot}
			<PilotHud {pilot} handle={gameHandle} />
			<TrialControls {pilot} handle={gameHandle} />
		{:else}
			<RotateOverlay />
		{/if}
	{/if}
</main>

<style>
	.play-page {
		position: fixed;
		inset: 0;
		margin: 0;
		padding: 0;
		overflow: hidden;
		background: #000;
	}
	.pilot-sky { background: #050a18; }
	.pilot-sky img {
		inset: 50% auto auto 50%;
		width: 100%; height: 100%;
		transform: translate(-50%, -50%);
		object-fit: cover; object-position: center;
	}
	/* Lower star contrast along the flight path so the smallest shots stay legible. */
	.pilot-sky::after {
		content: '';
		position: absolute; inset: 0;
		background: radial-gradient(ellipse at center, rgb(4 8 22 / 92%) 0%, rgb(4 8 22 / 79%) 39%, rgb(4 8 22 / 22%) 100%);
	}
	@media (orientation: portrait) {
		.pilot-sky img {
			width: 100dvh; height: 100dvw;
			transform: translate(-50%, -50%) rotate(90deg);
		}
	}
</style>

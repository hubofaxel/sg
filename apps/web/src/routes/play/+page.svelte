<script lang="ts">
import type { GameHandle, PilotOptions } from '@sg/game';
import { onMount } from 'svelte';
import GameCanvas from '#lib/components/GameCanvas.svelte';
import GameOverlay from '#lib/components/GameOverlay.svelte';
import RotateOverlay from '#lib/components/RotateOverlay.svelte';
import TrialControls from '#lib/components/TrialControls.svelte';
import { readTrial } from '#lib/trial.js';

let gameHandle: GameHandle | null = $state(null);
let pilot = $state<PilotOptions>();
let routeReady = $state(false);

// Static hosting shares one HTML page for both engines. Select before mounting Phaser.
onMount(() => {
	pilot = readTrial(new URL(window.location.href).searchParams);
	routeReady = true;
});
</script>

<svelte:head>
	<title>Play — Ship Game</title>
</svelte:head>

<main class="play-page">
	{#if routeReady}
		<GameCanvas {pilot} onhandle={(h) => (gameHandle = h)} />
		<GameOverlay handle={gameHandle} />
		{#if pilot}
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
</style>

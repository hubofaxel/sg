<script lang="ts">
import type { GameHandle, PilotOptions } from '@sg/game';
import { onMount } from 'svelte';
import { resolve } from '$app/paths';
import { settings } from '../stores/settings.svelte';

interface Props {
	onhandle?: (handle: GameHandle | null) => void;
	pilot?: PilotOptions;
}

let { onhandle, pilot }: Props = $props();

// Push runtime-updatable settings to the game when they change
$effect(() => {
	if (!handle) return;
	const s = settings.value;
	handle.updateSettings({
		masterVolume: s.masterVolume,
		sfxVolume: s.sfxVolume,
		musicVolume: s.musicVolume,
		showFps: s.showFps,
		touchGain: s.touchGain,
	});
});

let container: HTMLDivElement;
let bootState = $state<'loading' | 'ready' | 'error'>('loading');
let handle: GameHandle | null = $state(null);

// Notify parent when handle changes
$effect(() => {
	onhandle?.(handle);
});

onMount(() => {
	let mounted = true;
	function failed(error: unknown) {
		if (!mounted) return;
		bootState = 'error';
		console.error('[GameCanvas] game error:', error);
	}

	// Dynamic import — Phaser accesses `window` at module scope,
	// so it must never be imported during SSR.
	import('@sg/game')
		.then(({ mountGame }) => {
			if (!mounted) return;
			const s = settings.value;
			handle = mountGame(container, {
				pilot,
				basePath: resolve('/').replace(/\/$/, ''),
				settings: {
					masterVolume: s.masterVolume,
					sfxVolume: s.sfxVolume,
					musicVolume: s.musicVolume,
					showFps: s.showFps,
					touchControlsEnabled: s.touchControlsEnabled,
					controlScheme: s.controlScheme,
					touchStyle: s.touchStyle,
					touchGain: s.touchGain,
				},
			});

			handle.on('ready', () => {
				bootState = 'ready';
				console.log('[GameCanvas] game ready');
			});

			handle.on('error', failed);
		})
		.catch(failed);
	return () => {
		mounted = false;
		handle?.destroy();
		handle = null;
	};
});
</script>

<div bind:this={container} class="game-container" class:pilot={Boolean(pilot)} data-game-state={bootState}></div>
{#if bootState === 'error'}
	<p class="game-error" role="alert">Ship Game couldn’t load. Reload the page to try again.</p>
{/if}

<style>
	.game-error { position: absolute; inset: 40% 1rem auto; color: white; text-align: center; }
	.game-container {
		width: 100%;
		height: 100%;
		background: #000;
		touch-action: none;
	}
	.game-container.pilot { position: relative; background: transparent; }
</style>

<script lang="ts">
import { TOUCH_GAIN } from '@sg/contracts';
import { onMount } from 'svelte';
import { settings } from '../stores/settings.svelte';

let interactive = $state(false);
onMount(() => {
	interactive = true;
});

function updateGain(event: Event) {
	const input = event.currentTarget as HTMLInputElement;
	settings.update({ touchGain: input.valueAsNumber });
}

function handleSliderKey(event: KeyboardEvent) {
	// Phaser captures arrow keys at window level. Keep native range navigation working.
	if (
		[
			'ArrowLeft',
			'ArrowRight',
			'ArrowUp',
			'ArrowDown',
			'Home',
			'End',
			'PageUp',
			'PageDown',
		].includes(event.key)
	) {
		event.stopPropagation();
	}
}
</script>

<label class="gain-control">
	<span>Touch gain</span>
	<input
		type="range"
		disabled={!interactive}
		aria-label="Touch gain"
		aria-valuetext={`${settings.value.touchGain.toFixed(2)} times`}
		min={TOUCH_GAIN.min}
		max={TOUCH_GAIN.max}
		step={TOUCH_GAIN.step}
		value={settings.value.touchGain}
		oninput={updateGain}
		onkeydown={handleSliderKey}
		onkeyup={handleSliderKey}
	/>
	<span aria-hidden="true">{settings.value.touchGain.toFixed(2)}×</span>
</label>

<style>
	.gain-control {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.5rem;
		color: #e0e0e0;
		font: 0.875rem 'Courier New', monospace;
	}

	input {
		flex: 1;
		width: 7rem;
		min-width: 44px;
		height: 44px;
		accent-color: #00ff88;
	}
</style>

import type * as Phaser from 'phaser';

export interface AudioVolumes {
	master: number;
	sfx: number;
	music: number;
}

/**
 * AudioManager — thin wrapper for Phaser sound with volume control.
 * Plays SFX and music by key from the Phaser audio cache.
 * Volume levels: effective = category * master.
 */
export class AudioManager {
	private scene: Phaser.Scene;
	private music: Phaser.Sound.BaseSound | null = null;
	private musicKey: string | null = null;
	private masterVol: number;
	private sfxVol: number;
	private musicVol: number;
	private baseMusicVol = 0.3;

	/** Track being faded out during a crossfade (cleaned up on completion) */
	private fadingOutMusic: Phaser.Sound.BaseSound | null = null;
	private fadeTween: Phaser.Tweens.Tween | null = null;
	private crossfadeTween: Phaser.Tweens.Tween | null = null;

	/** Looping SFX instance (e.g. low-health warning) */
	private loopingSfx: Phaser.Sound.BaseSound | null = null;
	private loopingSfxKey: string | null = null;

	// biome-ignore lint/suspicious/noExplicitAny: Phaser registry event callbacks use varying signatures
	private registryListeners: Array<{ event: string; fn: (...args: any[]) => void }> = [];

	constructor(scene: Phaser.Scene, volumes?: Partial<AudioVolumes>) {
		this.scene = scene;
		this.masterVol = volumes?.master ?? 0.8;
		this.sfxVol = volumes?.sfx ?? 1.0;
		this.musicVol = volumes?.music ?? 0.7;

		// Subscribe to runtime volume changes via registry
		this.onRegistryChange('masterVolume', (_: unknown, value: number) => {
			this.setVolumes({ master: value });
		});
		this.onRegistryChange('sfxVolume', (_: unknown, value: number) => {
			this.setVolumes({ sfx: value });
		});
		this.onRegistryChange('musicVolume', (_: unknown, value: number) => {
			this.setVolumes({ music: value });
		});
	}

	// biome-ignore lint/suspicious/noExplicitAny: Phaser registry event callbacks use varying signatures
	private onRegistryChange(key: string, fn: (...args: any[]) => void): void {
		const event = `changedata-${key}`;
		this.scene.registry.events.on(event, fn);
		this.registryListeners.push({ event, fn });
	}

	/** Play a one-shot SFX if the key is loaded */
	playSfx(key: string, volume = 0.5): void {
		if (this.scene.cache.audio.exists(key)) {
			this.scene.sound.play(key, { volume: volume * this.sfxVol * this.masterVol });
		}
	}

	/** Start looping background music (stops current track if different) */
	playMusic(key: string, volume = 0.3): void {
		if (this.musicKey === key && this.music?.isPlaying) return;

		this.stopMusic();

		if (!this.scene.cache.audio.exists(key)) return;

		this.baseMusicVol = volume;
		const effectiveVol = volume * this.musicVol * this.masterVol;
		this.music = this.scene.sound.add(key, { loop: true, volume: effectiveVol });
		this.music.play();
		this.musicKey = key;
	}

	/** Crossfade from current music to a new track over `duration` ms */
	crossfadeMusic(newKey: string, duration = 1500, volume = 0.3): void {
		if (this.musicKey === newKey && this.music?.isPlaying) return;
		if (!this.scene.cache.audio.exists(newKey)) return;

		// Cancel any in-flight crossfade
		this.cleanupFadingMusic();

		// Move current music to fading-out slot
		if (this.music?.isPlaying) {
			this.fadingOutMusic = this.music;
			this.fadeTween = this.scene.tweens.add({
				targets: this.fadingOutMusic,
				volume: 0,
				duration,
				ease: 'Sine.easeOut',
				onComplete: () => {
					this.cleanupFadingMusic();
				},
			});
		}

		// Start new track at zero volume and fade in
		this.baseMusicVol = volume;
		const targetVol = volume * this.musicVol * this.masterVol;
		this.music = this.scene.sound.add(newKey, { loop: true, volume: 0 });
		this.music.play();
		this.musicKey = newKey;

		this.crossfadeTween = this.scene.tweens.add({
			targets: this.music,
			volume: targetVol,
			duration,
			ease: 'Sine.easeIn',
			onComplete: () => {
				this.crossfadeTween = null;
			},
		});
	}

	/** Fade out current music over `duration` ms, then stop */
	fadeOutMusic(duration = 1000): void {
		if (!this.music?.isPlaying) return;

		// Cancel any in-flight crossfade on the incoming track
		if (this.crossfadeTween) {
			this.crossfadeTween.stop();
			this.crossfadeTween = null;
		}

		this.fadeTween = this.scene.tweens.add({
			targets: this.music,
			volume: 0,
			duration,
			ease: 'Sine.easeOut',
			onComplete: () => {
				this.stopMusic();
				this.fadeTween = null;
			},
		});
	}

	/** Start a looping SFX (e.g. low-health heartbeat). Only one at a time. */
	startLoopingSfx(key: string, volume = 0.4): void {
		if (this.loopingSfxKey === key && this.loopingSfx?.isPlaying) return;
		this.stopLoopingSfx();

		if (!this.scene.cache.audio.exists(key)) return;

		const effectiveVol = volume * this.sfxVol * this.masterVol;
		this.loopingSfx = this.scene.sound.add(key, { loop: true, volume: effectiveVol });
		this.loopingSfx.play();
		this.loopingSfxKey = key;
	}

	/** Stop looping SFX */
	stopLoopingSfx(): void {
		if (this.loopingSfx) {
			this.loopingSfx.stop();
			this.loopingSfx.destroy();
			this.loopingSfx = null;
			this.loopingSfxKey = null;
		}
	}

	/** Update volume levels at runtime (e.g. from settings change) */
	setVolumes(volumes: Partial<AudioVolumes>): void {
		if (volumes.master !== undefined) this.masterVol = volumes.master;
		if (volumes.sfx !== undefined) this.sfxVol = volumes.sfx;
		if (volumes.music !== undefined) this.musicVol = volumes.music;

		// Apply to currently playing music
		if (this.music?.isPlaying) {
			const webAudio = this.music as Phaser.Sound.WebAudioSound;
			if (typeof webAudio.setVolume === 'function') {
				webAudio.setVolume(this.baseMusicVol * this.musicVol * this.masterVol);
			}
		}

		// Apply to looping SFX
		if (this.loopingSfx?.isPlaying) {
			const webAudio = this.loopingSfx as Phaser.Sound.WebAudioSound;
			if (typeof webAudio.setVolume === 'function') {
				webAudio.setVolume(0.4 * this.sfxVol * this.masterVol);
			}
		}
	}

	/** Stop current music */
	stopMusic(): void {
		if (this.music) {
			this.music.stop();
			this.music.destroy();
			this.music = null;
			this.musicKey = null;
		}
	}

	/** Clean up on scene shutdown */
	destroy(): void {
		this.cleanupFadingMusic();
		if (this.crossfadeTween) {
			this.crossfadeTween.stop();
			this.crossfadeTween = null;
		}
		this.stopMusic();
		this.stopLoopingSfx();
		for (const { event, fn } of this.registryListeners) {
			this.scene.registry.events.off(event, fn);
		}
		this.registryListeners.length = 0;
	}

	private cleanupFadingMusic(): void {
		if (this.fadeTween) {
			this.fadeTween.stop();
			this.fadeTween = null;
		}
		if (this.fadingOutMusic) {
			this.fadingOutMusic.stop();
			this.fadingOutMusic.destroy();
			this.fadingOutMusic = null;
		}
	}
}

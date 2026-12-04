// ---------------------------------------------------------------------------
// Asset catalog — single source of truth for every asset key
// Maps content data keys to generation parameters and output paths
// ---------------------------------------------------------------------------

import type { ElevenLabs } from '@elevenlabs/elevenlabs-js';

export type AssetKind = 'sprite-sheet' | 'image' | 'audio';
export type AssetGroup =
	| 'ships'
	| 'enemies'
	| 'bosses'
	| 'backgrounds'
	| 'music'
	| 'sfx'
	| 'effects'
	| 'projectiles'
	| 'branding';
export type SourceMode =
	| 'placeholder'
	| 'manual'
	| 'openai-generate'
	| 'openai-edit'
	| 'elevenlabs-sfx'
	| 'elevenlabs-music';
export const imageModel = 'gpt-image-2.6-sunburst' as const;
export const modelReview = {
	date: '2026-12-03',
	url: 'https://developers.openai.com/api/docs/models/gpt-image-2.6-sunburst',
};
export const soundEffectModel = 'eleven_text_to_sound_v3';
export const musicModel = 'music_v2_5';
export type InputSize = '1024x1024' | '1536x1024' | '1024x1536';
export type ImageQuality = 'low' | 'medium' | 'high' | 'auto';
export type ImageBackground = 'transparent' | 'opaque' | 'auto';
export type OutputFormat = 'png' | 'webp' | 'jpeg';

export interface AssetCatalogEntry {
	key: string;
	kind: AssetKind;
	group: AssetGroup;
	sourceMode: SourceMode;
	promptId?: string;
	outputPath: string;

	/** Phase this asset belongs to. Validator skips entries with phase > current. */
	phase?: number;

	// sprite-specific
	frameWidth?: number;
	frameHeight?: number;
	frameCount?: number;
	frameOrder?: 'horizontal' | 'vertical' | 'grid';
	margin?: number;
	spacing?: number;

	// generation-specific
	complexity?: 'low' | 'medium' | 'high';
	references?: { file: string; role: string; sha256: string }[];
	editBrief?: string;
	inputSize?: InputSize;
	quality?: ImageQuality;
	background?: ImageBackground;
	outputFormat?: OutputFormat;

	// audio-specific
	audioDuration?: number;
	audioFormat?: 'mp3' | 'ogg';
	musicLengthMs?: number;

	// music composition plan (ElevenLabs music.compose)
	compositionPlan?: ElevenLabs.CompositionPlan;

	// lineage
	parentKey?: string;
}

// ---------------------------------------------------------------------------
/** Current development phase. Validator skips catalog entries with phase > this. */
export const CURRENT_PHASE = 8;

// Catalog entries — 31 asset keys total (23 shipped + 5 future phases + 3 branding)
// ---------------------------------------------------------------------------

const bossStyles = [
	'aggressive synthwave',
	'boss battle intensity',
	'instrumental only',
	'146 BPM',
	'E minor',
	'driving analog bass pulse',
	'gated snare hits',
	'sharp arpeggiated synths',
	'dark heroic tone',
	'arcade shooter energy',
];
const bossExcludedStyles = [
	'vocals',
	'singing',
	'lyrics',
	'acoustic instruments',
	'gentle',
	'ambient',
	'lo-fi',
	'jazz',
	'country',
];

export const ASSET_CATALOG: AssetCatalogEntry[] = [
	// --- Ships ---
	{
		key: 'ship-viper',
		kind: 'sprite-sheet',
		group: 'ships',
		sourceMode: 'openai-edit',
		promptId: 'ship-viper',
		outputPath: 'sprites/ships/ship-viper.png',
		frameWidth: 64,
		frameHeight: 64,
		frameCount: 3,
		frameOrder: 'horizontal',
		inputSize: '1536x1024',
		quality: 'medium',
		complexity: 'medium',
		references: [
			{
				file: 'viper-v1.png',
				role: 'Approved shipped Viper sheet. Preserve the ship identity, pose order and relative scale shown in this image.',
				sha256: '8acdbdc4744ac9e64466563cc0f39af543dbb9f4eb880d5ae123e08ba57447d0',
			},
		],
		editBrief:
			'Clean up the silhouette and use larger blue and silver-white highlight clusters for readability. Preserve the pointed dark delta hull, green canopy, single cyan exhaust, electric-blue trim and upper-left lighting. Match the direction of each pose in the reference exactly. A strictly overhead view. Draw one complete ship centered in each equal-width third, all in a single horizontal row. Neutral nose points straight up. Leave clear transparent gutters. Keep the apparent scale of all three ships consistent. No floor, shadows, text or guide lines.',
		background: 'transparent',
		outputFormat: 'png',
	},

	// --- Enemies ---
	{
		key: 'enemy-drone',
		kind: 'sprite-sheet',
		group: 'enemies',
		sourceMode: 'openai-generate',
		promptId: 'enemy-drone',
		outputPath: 'sprites/enemies/enemy-drone.png',
		frameWidth: 48,
		frameHeight: 48,
		frameCount: 2,
		frameOrder: 'horizontal',
		inputSize: '1024x1024',
		quality: 'high',
		background: 'transparent',
		outputFormat: 'png',
	},
	{
		key: 'enemy-weaver',
		kind: 'sprite-sheet',
		group: 'enemies',
		sourceMode: 'openai-generate',
		promptId: 'enemy-weaver',
		outputPath: 'sprites/enemies/enemy-weaver.png',
		frameWidth: 48,
		frameHeight: 48,
		frameCount: 2,
		frameOrder: 'horizontal',
		inputSize: '1024x1024',
		quality: 'high',
		background: 'transparent',
		outputFormat: 'png',
	},
	{
		key: 'enemy-bruiser',
		kind: 'sprite-sheet',
		group: 'enemies',
		sourceMode: 'openai-generate',
		promptId: 'enemy-bruiser',
		outputPath: 'sprites/enemies/enemy-bruiser.png',
		frameWidth: 64,
		frameHeight: 64,
		frameCount: 2,
		frameOrder: 'horizontal',
		inputSize: '1024x1024',
		quality: 'high',
		background: 'transparent',
		outputFormat: 'png',
	},
	{
		key: 'enemy-kamikaze',
		kind: 'sprite-sheet',
		group: 'enemies',
		sourceMode: 'openai-generate',
		promptId: 'enemy-kamikaze',
		outputPath: 'sprites/enemies/enemy-kamikaze.png',
		frameWidth: 48,
		frameHeight: 48,
		frameCount: 2,
		frameOrder: 'horizontal',
		inputSize: '1024x1024',
		quality: 'high',
		background: 'transparent',
		outputFormat: 'png',
	},
	{
		key: 'enemy-zigzagger',
		kind: 'sprite-sheet',
		group: 'enemies',
		sourceMode: 'openai-generate',
		promptId: 'enemy-zigzagger',
		outputPath: 'sprites/enemies/enemy-zigzagger.png',
		frameWidth: 48,
		frameHeight: 48,
		frameCount: 2,
		frameOrder: 'horizontal',
		inputSize: '1024x1024',
		quality: 'high',
		background: 'transparent',
		outputFormat: 'png',
	},

	// --- Bosses ---
	{
		key: 'boss-iron-sentinel',
		kind: 'sprite-sheet',
		group: 'bosses',
		sourceMode: 'openai-generate',
		promptId: 'boss-iron-sentinel',
		outputPath: 'sprites/bosses/boss-iron-sentinel.png',
		frameWidth: 128,
		frameHeight: 128,
		frameCount: 2,
		frameOrder: 'horizontal',
		inputSize: '1024x1024',
		quality: 'high',
		background: 'transparent',
		outputFormat: 'png',
	},

	// --- Backgrounds ---
	{
		key: 'bg-starfield-sparse',
		kind: 'image',
		group: 'backgrounds',
		sourceMode: 'openai-generate',
		promptId: 'bg-starfield-sparse',
		outputPath: 'backgrounds/bg-starfield-sparse.png',
		inputSize: '1536x1024',
		quality: 'high',
		background: 'opaque',
		outputFormat: 'png',
	},
	{
		key: 'bg-starfield-dense',
		kind: 'image',
		group: 'backgrounds',
		sourceMode: 'openai-generate',
		promptId: 'bg-starfield-dense',
		outputPath: 'backgrounds/bg-starfield-dense.png',
		inputSize: '1536x1024',
		quality: 'high',
		background: 'opaque',
		outputFormat: 'png',
	},
	{
		key: 'bg-endless-void',
		kind: 'image',
		group: 'backgrounds',
		sourceMode: 'openai-generate',
		promptId: 'bg-endless-void',
		outputPath: 'backgrounds/bg-endless-void.png',
		inputSize: '1536x1024',
		quality: 'high',
		background: 'opaque',
		outputFormat: 'png',
	},

	// --- Music ---
	{
		key: 'music-outer-rim',
		kind: 'audio',
		group: 'music',
		sourceMode: 'elevenlabs-music',
		promptId: 'music-outer-rim',
		outputPath: 'audio/music/music-outer-rim',
		audioFormat: 'mp3',
		musicLengthMs: 120_000,
	},

	// --- SFX ---
	{
		key: 'sfx-laser',
		kind: 'audio',
		group: 'sfx',
		sourceMode: 'elevenlabs-sfx',
		promptId: 'sfx-laser',
		outputPath: 'audio/sfx/sfx-laser',
		audioDuration: 0.5,
		audioFormat: 'mp3',
	},
	{
		key: 'sfx-explosion-small',
		kind: 'audio',
		group: 'sfx',
		sourceMode: 'elevenlabs-sfx',
		promptId: 'sfx-explosion-small',
		outputPath: 'audio/sfx/sfx-explosion-small',
		audioDuration: 1.0,
		audioFormat: 'mp3',
	},
	{
		key: 'sfx-explosion-large',
		kind: 'audio',
		group: 'sfx',
		sourceMode: 'elevenlabs-sfx',
		promptId: 'sfx-explosion-large',
		outputPath: 'audio/sfx/sfx-explosion-large',
		audioDuration: 1.5,
		audioFormat: 'mp3',
	},
	{
		key: 'sfx-hit',
		kind: 'audio',
		group: 'sfx',
		sourceMode: 'elevenlabs-sfx',
		promptId: 'sfx-hit',
		outputPath: 'audio/sfx/sfx-hit',
		audioDuration: 0.5,
		audioFormat: 'mp3',
	},
	{
		key: 'sfx-pickup',
		kind: 'audio',
		group: 'sfx',
		sourceMode: 'elevenlabs-sfx',
		promptId: 'sfx-pickup',
		outputPath: 'audio/sfx/sfx-pickup',
		audioDuration: 0.5,
		audioFormat: 'mp3',
	},
	{
		key: 'sfx-enemy-death',
		kind: 'audio',
		group: 'sfx',
		sourceMode: 'elevenlabs-sfx',
		promptId: 'sfx-enemy-death',
		outputPath: 'audio/sfx/sfx-enemy-death',
		audioDuration: 0.8,
		audioFormat: 'mp3',
	},
	{
		key: 'sfx-player-death',
		kind: 'audio',
		group: 'sfx',
		sourceMode: 'elevenlabs-sfx',
		promptId: 'sfx-player-death',
		outputPath: 'audio/sfx/sfx-player-death',
		audioDuration: 1.5,
		audioFormat: 'mp3',
	},
	{
		key: 'sfx-boss-alarm',
		kind: 'audio',
		group: 'sfx',
		sourceMode: 'elevenlabs-sfx',
		promptId: 'sfx-boss-alarm',
		outputPath: 'audio/sfx/sfx-boss-alarm',
		audioDuration: 2.0,
		audioFormat: 'mp3',
	},
	{
		key: 'sfx-menu-select',
		kind: 'audio',
		group: 'sfx',
		sourceMode: 'elevenlabs-sfx',
		promptId: 'sfx-menu-select',
		outputPath: 'audio/sfx/sfx-menu-select',
		audioDuration: 0.5,
		audioFormat: 'mp3',
	},
	{
		key: 'sfx-menu-confirm',
		kind: 'audio',
		group: 'sfx',
		sourceMode: 'elevenlabs-sfx',
		promptId: 'sfx-menu-confirm',
		outputPath: 'audio/sfx/sfx-menu-confirm',
		audioDuration: 0.5,
		audioFormat: 'mp3',
	},

	// --- Phase 8: Stage Presentation ---
	{
		key: 'sfx-stage-clear',
		kind: 'audio',
		group: 'sfx',
		sourceMode: 'elevenlabs-sfx',
		promptId: 'sfx-stage-clear',
		outputPath: 'audio/sfx/sfx-stage-clear',
		audioDuration: 2.0,
		audioFormat: 'mp3',
		phase: 8,
	},

	// --- Phase 10: Audio Polish ---
	{
		key: 'music-boss',
		kind: 'audio',
		group: 'music',
		sourceMode: 'elevenlabs-music',
		promptId: 'music-boss',
		outputPath: 'audio/music/music-boss',
		audioFormat: 'mp3',
		musicLengthMs: 75_000,
		phase: 10,
		compositionPlan: {
			chunks: [
				{
					text: '[Tension Intro]',
					positiveStyles: [
						...bossStyles,
						'building tension',
						'sparse ominous synth pad',
						'rising filtered bass',
						'subtle rhythmic pulse emerging',
					],
					negativeStyles: [...bossExcludedStyles, 'full drums', 'bright leads'],
					durationMs: 10_000,
				},
				{
					text: '[Locked Groove]',
					positiveStyles: [
						...bossStyles,
						'full drums enter',
						'driving four-on-the-floor kick',
						'locked bass groove',
						'stabbing synth chords',
						'combat intensity',
					],
					negativeStyles: [...bossExcludedStyles, 'breakdown', 'sparse'],
					durationMs: 20_000,
				},
				{
					text: '[Escalation]',
					positiveStyles: [
						...bossStyles,
						'rising arpeggiated lead',
						'increasing urgency',
						'layered synths',
						'snare rolls building',
						'maximum energy',
					],
					negativeStyles: [...bossExcludedStyles, 'calm', 'dropping energy'],
					durationMs: 20_000,
				},
				{
					text: '[Breakdown]',
					positiveStyles: [
						...bossStyles,
						'brief rhythmic breakdown',
						'bass pulse only',
						'filtered sweep',
						'tension before re-entry',
					],
					negativeStyles: [...bossExcludedStyles, 'full arrangement', 'climax'],
					durationMs: 5_000,
				},
				{
					text: '[Re-entry & Loop]',
					positiveStyles: [
						...bossStyles,
						'full energy return',
						'aggressive lead synth',
						'driving rhythm',
						'ending that transitions smoothly back to locked groove',
					],
					negativeStyles: [...bossExcludedStyles, 'fade out', 'winding down'],
					durationMs: 20_000,
				},
			],
		},
	},
	{
		key: 'sfx-low-health',
		kind: 'audio',
		group: 'sfx',
		sourceMode: 'elevenlabs-sfx',
		promptId: 'sfx-low-health',
		outputPath: 'audio/sfx/sfx-low-health',
		audioDuration: 0.5,
		audioFormat: 'mp3',
		phase: 10,
	},

	// --- Phase 12: Encounter Director ---
	{
		key: 'sfx-telegraph',
		kind: 'audio',
		group: 'sfx',
		sourceMode: 'elevenlabs-sfx',
		promptId: 'sfx-telegraph',
		outputPath: 'audio/sfx/sfx-telegraph',
		audioDuration: 0.5,
		audioFormat: 'mp3',
		phase: 12,
	},
	{
		key: 'sprite-telegraph',
		kind: 'sprite-sheet',
		group: 'effects',
		sourceMode: 'openai-generate',
		promptId: 'sprite-telegraph',
		outputPath: 'sprites/effects/sprite-telegraph.png',
		frameWidth: 32,
		frameHeight: 32,
		frameCount: 2,
		frameOrder: 'horizontal',
		inputSize: '1024x1024',
		quality: 'high',
		background: 'transparent',
		outputFormat: 'png',
		phase: 12,
	},

	// --- Branding ---
	{
		key: 'logo-mark',
		kind: 'image',
		group: 'branding',
		sourceMode: 'openai-generate',
		promptId: 'logo-mark',
		outputPath: 'branding/logo-mark.png',
		inputSize: '1024x1024',
		quality: 'high',
		background: 'transparent',
		outputFormat: 'png',
	},
	{
		key: 'logo-wordmark',
		kind: 'image',
		group: 'branding',
		sourceMode: 'openai-generate',
		promptId: 'logo-wordmark',
		outputPath: 'branding/logo-wordmark.png',
		inputSize: '1536x1024',
		quality: 'high',
		background: 'transparent',
		outputFormat: 'png',
	},
	{
		key: 'og-image',
		kind: 'image',
		group: 'branding',
		sourceMode: 'openai-generate',
		promptId: 'og-image',
		outputPath: 'branding/og-image.png',
		inputSize: '1536x1024',
		quality: 'high',
		background: 'opaque',
		outputFormat: 'png',
	},

	// --- Defaults ---
	{
		key: 'default-bg',
		kind: 'image',
		group: 'backgrounds',
		sourceMode: 'manual',
		outputPath: 'backgrounds/default-bg.png',
	},
	{
		key: 'default-music',
		kind: 'audio',
		group: 'music',
		sourceMode: 'elevenlabs-music',
		promptId: 'default-music',
		outputPath: 'audio/music/default-music',
		audioFormat: 'mp3',
		musicLengthMs: 90_000,
	},
];

export function getCatalogEntry(key: string): AssetCatalogEntry | undefined {
	return ASSET_CATALOG.find((e) => e.key === key);
}

export function getCatalogEntries(filter?: {
	group?: AssetGroup;
	kind?: AssetKind;
	sourceMode?: SourceMode;
}): AssetCatalogEntry[] {
	if (!filter) return ASSET_CATALOG;
	return ASSET_CATALOG.filter((e) => {
		if (filter.group && e.group !== filter.group) return false;
		if (filter.kind && e.kind !== filter.kind) return false;
		if (filter.sourceMode && e.sourceMode !== filter.sourceMode) return false;
		return true;
	});
}

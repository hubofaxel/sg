/** Describe the field gesture using the primary pointer, independently of field orientation. */
export function fieldPrompt(action: string): string {
	const touch =
		window.matchMedia('(pointer: coarse)').matches ||
		(!window.matchMedia('(pointer: fine)').matches && navigator.maxTouchPoints > 0);
	const input = touch ? 'Tap the field' : 'Click or press Space';
	return `${input} to ${action}`;
}

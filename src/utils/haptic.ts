/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * Trigger simple, safe tactile/haptic vibration feedback in a sandboxed browser environment.
 * Auto-detects support and falls back silently.
 */
export function triggerHaptic(durationMs = 30): void {
  if (
    typeof window !== "undefined" &&
    typeof navigator !== "undefined" &&
    typeof navigator.vibrate === "function"
  ) {
    try {
      navigator.vibrate(durationMs);
    } catch (e) {
      // Failed silently which is standard for iframe/sandbox security restrictions
    }
  }
}

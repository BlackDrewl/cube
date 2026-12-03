import type { Move } from "../cube/cube";
import { moveForKey, orbitForKey } from "./keys";

/**
 * Tappable keys for phones. Each button acts exactly like pressing its key, so taps and the keyboard
 * can never disagree; the "Other way" toggle stands in for Shift and stays on until tapped again.
 */
export function enableMenuPad(
  pad: HTMLElement,
  onMove: (move: Move) => void,
  onSwing: (yaw: number, pitch: number) => void,
) {
  const toggle = pad.querySelector<HTMLButtonElement>("[data-reverse]");
  const reversed = () => toggle?.getAttribute("aria-pressed") === "true";

  pad.addEventListener("click", (event) => {
    const button = event.target instanceof Element ? event.target.closest("button") : null;
    if (!button) return;
    if (button === toggle) {
      toggle.setAttribute("aria-pressed", String(!reversed()));
      return;
    }
    const key = button.dataset.key;
    if (!key) return;

    const press = { key, shiftKey: reversed(), ctrlKey: false, metaKey: false, altKey: false, repeat: false };
    const move = moveForKey(press);
    if (move) return onMove(move);
    const swing = orbitForKey(press);
    if (swing) onSwing(...swing);
  });
}

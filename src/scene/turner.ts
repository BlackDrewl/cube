import { applyMove, applyMoves, solved, type Cube, type Face, type Move } from "../cube/cube";
import type { CubeView } from "./cubeView";

const QUARTER_TURN_MS = 120;
const HALF_TURN_MS = 180;

/** A move that's already painted, with its layer held back by `from` radians and easing to 0. */
type Turning = { face: Face; from: number; startedAt: number; duration: number };

export type Turner = {
  /** The real cube. Already includes moves that are still being animated. */
  readonly state: Cube;
  /** Makes the moves now, then shows them one after another. Anything still turning jumps to its end. */
  play(moves: readonly Move[], now?: number): void;
  reset(): void;
  /** Call once per frame. */
  update(now: number): void;
};

const easeOut = (t: number) => 1 - (1 - t) ** 3;

export function createTurner(
  view: Pick<CubeView, "show" | "turnLayer">,
  isInstant: () => boolean = () => false,
): Turner {
  let state = solved();
  let shown = state;
  let waiting: Move[] = [];
  let turning: Turning | null = null;
  view.show(shown);

  function startNext(now: number): Turning | null {
    const move = waiting.shift();
    if (!move) return null;

    // Painting the result first and unwinding it means "finish now" is just angle 0.
    shown = applyMove(shown, move);
    view.show(shown);
    const quarters = move.turns === 3 ? -1 : move.turns;
    const from = (-quarters * Math.PI) / 2;
    view.turnLayer(move.face, from);
    return { face: move.face, from, startedAt: now, duration: move.turns === 2 ? HALF_TURN_MS : QUARTER_TURN_MS };
  }

  function finish() {
    if (turning) view.turnLayer(turning.face, 0);
    turning = null;
    waiting = [];
    shown = state;
    view.show(shown);
  }

  return {
    get state() {
      return state;
    },
    play(moves, now = performance.now()) {
      finish();
      state = applyMoves(state, moves);
      if (isInstant()) return finish();
      waiting = [...moves];
      turning = startNext(now);
    },
    reset() {
      state = solved();
      finish();
    },
    update(now) {
      while (turning) {
        const { face, from, startedAt, duration } = turning;
        // A frame's timestamp can be slightly older than the key press that started the turn.
        const progress = Math.max(0, (now - startedAt) / duration);
        if (progress < 1) {
          view.turnLayer(face, from * (1 - easeOut(progress)));
          return;
        }
        view.turnLayer(face, 0);
        // Starts from when this turn ended, so slow frames don't stretch a sequence.
        turning = startNext(startedAt + duration);
      }
    },
  };
}

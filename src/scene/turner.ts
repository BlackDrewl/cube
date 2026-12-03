import {
  applyMove,
  applyMoves,
  invertMoves,
  sameLayer,
  simplifyMoves,
  solved,
  type Cube,
  type Layer,
  type Move,
  type Turns,
} from "../cube/cube";
import type { CubeView } from "./cubeView";
import { easeOut } from "./ease";

const QUARTER_TURN_MS = 120;
const HALF_TURN_MS = 180;
const SETTLE_MS = 80;
const QUARTER = Math.PI / 2;

/** A move that's already painted, with its layer held back by `from` radians and easing to 0. */
type Turning = { layer: Layer; from: number; startedAt: number; duration: number };

export type Turner = {
  /** The real cube. Already includes moves that are still being animated. */
  readonly state: Cube;
  /** Makes the moves now, then shows them one after another. Anything still turning jumps to its end. */
  play(moves: readonly Move[], now?: number): void;
  reset(): void;
  /** Plays every move since the cube was last solved backwards, so you watch it solve itself. */
  solve(now?: number): void;
  /** Jumps anything turning to its end, and drops a held layer. */
  finish(): void;
  /** Holds one layer at an angle (radians, clockwise as you look at its side) while it's being dragged. */
  hold(layer: Layer, angle: number): void;
  /** Lets go of the held layer: it settles on the nearest quarter turn, and that becomes the move. */
  release(now?: number): void;
  /** Call once per frame. */
  update(now: number): void;
};

export function createTurner(
  view: Pick<CubeView, "show" | "turnLayer">,
  isInstant: () => boolean = () => false,
): Turner {
  let state = solved();
  let shown = state;
  let waiting: Move[] = [];
  let turning: Turning | null = null;
  let held: { layer: Layer; angle: number } | null = null;
  // Every move since the cube was last solved, so solve() can undo them.
  let history: Move[] = [];
  view.show(shown);

  function startNext(now: number): Turning | null {
    const move = waiting.shift();
    if (!move) return null;

    // Painting the result first and unwinding it means "finish now" is just angle 0.
    shown = applyMove(shown, move);
    view.show(shown);
    const quarters = move.turns === 3 ? -1 : move.turns;
    const from = -quarters * QUARTER;
    view.turnLayer(move, from);
    return { layer: move, from, startedAt: now, duration: move.turns === 2 ? HALF_TURN_MS : QUARTER_TURN_MS };
  }

  function animate(moves: readonly Move[], now: number) {
    finish();
    state = applyMoves(state, moves);
    if (isInstant()) return finish();
    waiting = [...moves];
    turning = startNext(now);
  }

  function finish() {
    if (turning) view.turnLayer(turning.layer, 0);
    if (held) view.turnLayer(held.layer, 0);
    turning = null;
    held = null;
    waiting = [];
    shown = state;
    view.show(shown);
  }

  return {
    get state() {
      return state;
    },
    play(moves, now = performance.now()) {
      history.push(...moves);
      animate(moves, now);
    },
    reset() {
      state = solved();
      history = [];
      finish();
    },
    solve(now = performance.now()) {
      // Merged first so a long session doesn't replay turns that cancel out.
      const undo = invertMoves(simplifyMoves(history));
      history = [];
      animate(undo, now);
    },
    finish,
    hold(layer, angle) {
      if (!held || !sameLayer(held.layer, layer)) finish();
      held = { layer, angle };
      view.turnLayer(layer, angle);
    },
    release(now = performance.now()) {
      if (!held) return;
      const { layer, angle } = held;
      held = null;

      const quarters = Math.round(angle / QUARTER);
      const turns = (((quarters % 4) + 4) % 4) as Turns | 0;
      if (turns) {
        history.push({ ...layer, turns });
        state = applyMove(state, { ...layer, turns });
        shown = state;
        view.show(shown);
      }
      if (isInstant()) return view.turnLayer(layer, 0);
      // The painted result is `quarters` on from where the drag started, so the layer is held back by the difference.
      const from = angle - quarters * QUARTER;
      view.turnLayer(layer, from);
      turning = { layer, from, startedAt: now, duration: SETTLE_MS };
    },
    update(now) {
      while (turning) {
        const { layer, from, startedAt, duration } = turning;
        // A frame's timestamp can be slightly older than the key press that started the turn.
        const progress = Math.max(0, (now - startedAt) / duration);
        if (progress < 1) {
          view.turnLayer(layer, from * (1 - easeOut(progress)));
          return;
        }
        view.turnLayer(layer, 0);
        // Starts from when this turn ended, so slow frames don't stretch a sequence.
        turning = startNext(startedAt + duration);
      }
    },
  };
}

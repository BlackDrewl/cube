import { FACES, type Face, type Move, type Turns } from "./cube";

// R2' turns the same as R2, so it's accepted and read as R2.
const TOKEN = new RegExp(`^([${FACES.join("")}])(2'?|')?$`);
const SUFFIX: Record<Turns, string> = { 1: "", 2: "2", 3: "'" };

/** Reads standard notation such as "R U R' U'" or "F2 B'". Throws on anything else. */
export function parseMoves(text: string): Move[] {
  return text
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map((token): Move => {
      const match = TOKEN.exec(token);
      if (!match) throw new Error(`Not a move: "${token}"`);
      const [, face, suffix = ""] = match;
      const turns: Turns = suffix.startsWith("2") ? 2 : suffix === "'" ? 3 : 1;
      return { face: face as Face, turns };
    });
}

export function formatMoves(moves: readonly Move[]): string {
  return moves.map(({ face, turns }) => face + SUFFIX[turns]).join(" ");
}

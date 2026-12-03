import { FACES, type Face, type Move, type Turns } from "./cube";

/** The middle slices, each named after the side it turns like. */
const SLICES = { M: "L", E: "D", S: "F" } as const satisfies Record<string, Face>;
type Slice = keyof typeof SLICES;

const OPPOSITE: Record<Face, Face> = { U: "D", D: "U", R: "L", L: "R", F: "B", B: "F" };

// R2' turns the same as R2, so it's accepted and read as R2.
const TOKEN = new RegExp(`^([${FACES.join("")}${Object.keys(SLICES).join("")}])(2'?|')?$`);
const SUFFIX: Record<Turns, string> = { 1: "", 2: "2", 3: "'" };

const isSlice = (letter: string): letter is Slice => letter in SLICES;

/** Reads standard notation such as "R U R' U'", "F2 B'" or "M2 E S'". Throws on anything else. */
export function parseMoves(text: string): Move[] {
  return text
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map((token): Move => {
      const match = TOKEN.exec(token);
      if (!match) throw new Error(`Not a move: "${token}"`);
      const [, letter, suffix = ""] = match;
      const turns: Turns = suffix.startsWith("2") ? 2 : suffix === "'" ? 3 : 1;
      return isSlice(letter) ? { face: SLICES[letter], middle: true, turns } : { face: letter as Face, turns };
    });
}

function formatMove({ face, middle, turns }: Move): string {
  if (!middle) return face + SUFFIX[turns];
  // R's middle is M turned the other way, since M is named after L.
  const [letter, sliceFace] = Object.entries(SLICES).find(([, f]) => f === face || f === OPPOSITE[face]) ?? [];
  if (!letter) throw new Error(`No slice for ${face}`);
  return letter + SUFFIX[sliceFace === face ? turns : ((4 - turns) as Turns)];
}

export function formatMoves(moves: readonly Move[]): string {
  return moves.map(formatMove).join(" ");
}

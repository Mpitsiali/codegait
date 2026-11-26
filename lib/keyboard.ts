/**
 * US QWERTY layout and touch-typing finger map, for the on-screen keyboard and hands.
 */

export type Hand = "L" | "R";
export type FingerName = "pinky" | "ring" | "middle" | "index" | "thumb";

export interface Finger {
  hand: Hand;
  name: FingerName;
}

export interface KeyDef {
  /** Stable id, e.g. "a", "1", "Shift-L", "Space". */
  id: string;
  /** Character typed without Shift (empty for modifier keys). */
  base: string;
  /** Character typed with Shift. */
  shift: string;
  /** Label on the key cap. */
  label: string;
  /** Width in key units (1 = a letter key). */
  w: number;
  finger: Finger;
}

const f = (hand: Hand, name: FingerName): Finger => ({ hand, name });
const LP = f("L", "pinky");
const LR = f("L", "ring");
const LM = f("L", "middle");
const LI = f("L", "index");
const RI = f("R", "index");
const RM = f("R", "middle");
const RR = f("R", "ring");
const RP = f("R", "pinky");
const TH = f("R", "thumb");

const k = (base: string, shift: string, finger: Finger, w = 1): KeyDef => ({
  id: base,
  base,
  shift,
  label: /[a-z]/.test(base) ? base.toUpperCase() : base,
  w,
  finger,
});
const mod = (id: string, label: string, finger: Finger, w: number): KeyDef => ({
  id,
  base: "",
  shift: "",
  label,
  w,
  finger,
});

export const ROWS: KeyDef[][] = [
  [
    k("`", "~", LP), k("1", "!", LP), k("2", "@", LR), k("3", "#", LM), k("4", "$", LI), k("5", "%", LI),
    k("6", "^", RI), k("7", "&", RI), k("8", "*", RM), k("9", "(", RR), k("0", ")", RP), k("-", "_", RP),
    k("=", "+", RP), mod("Backspace", "⌫", RP, 2),
  ],
  [
    mod("Tab", "Tab", LP, 1.5), k("q", "Q", LP), k("w", "W", LR), k("e", "E", LM), k("r", "R", LI), k("t", "T", LI),
    k("y", "Y", RI), k("u", "U", RI), k("i", "I", RM), k("o", "O", RR), k("p", "P", RP), k("[", "{", RP),
    k("]", "}", RP), k("\\", "|", RP, 1.5),
  ],
  [
    mod("Caps", "Caps", LP, 1.75), k("a", "A", LP), k("s", "S", LR), k("d", "D", LM), k("f", "F", LI), k("g", "G", LI),
    k("h", "H", RI), k("j", "J", RI), k("k", "K", RM), k("l", "L", RR), k(";", ":", RP), k("'", '"', RP),
    { ...mod("Enter", "Enter", RP, 2.25), base: "\n" },
  ],
  [
    mod("Shift-L", "Shift", LP, 2.25), k("z", "Z", LP), k("x", "X", LR), k("c", "C", LM), k("v", "V", LI), k("b", "B", LI),
    k("n", "N", RI), k("m", "M", RI), k(",", "<", RM), k(".", ">", RR), k("/", "?", RP), mod("Shift-R", "Shift", RP, 2.75),
  ],
  [{ ...mod("Space", "", TH, 6.25), base: " " }],
];

const BY_CHAR = new Map<string, { key: KeyDef; shift: boolean }>();
for (const row of ROWS) {
  for (const key of row) {
    if (key.base) BY_CHAR.set(key.base, { key, shift: false });
    if (key.shift) BY_CHAR.set(key.shift, { key, shift: true });
  }
}
BY_CHAR.set("\t", { key: ROWS[1][0], shift: false });

export const KEY_BY_ID = new Map(ROWS.flat().map((key) => [key.id, key]));

export interface KeyPress {
  key: KeyDef;
  /** Shift key to hold, on the opposite hand (touch-typing rule), or null. */
  shiftKey: KeyDef | null;
}

/** Which key (and Shift) types this character. Null if it is not on a US keyboard. */
export function keyFor(ch: string): KeyPress | null {
  const hit = BY_CHAR.get(ch);
  if (!hit) return null;
  const shiftKey = hit.shift ? KEY_BY_ID.get(hit.key.finger.hand === "L" ? "Shift-R" : "Shift-L")! : null;
  return { key: hit.key, shiftKey };
}

export const fingerLabel = (fg: Finger) =>
  fg.name === "thumb" ? "Thumb" : `${fg.hand === "L" ? "Left" : "Right"} ${fg.name}`;

/** Stable index 0..8 for coloring: L pinky..L index, R index..R pinky, thumb. */
export function fingerIndex(fg: Finger): number {
  const order: FingerName[] = ["pinky", "ring", "middle", "index"];
  if (fg.name === "thumb") return 8;
  return fg.hand === "L" ? order.indexOf(fg.name) : 7 - order.indexOf(fg.name);
}

/** Readable name for a typed character: "Enter", "Space", "Tab" or the character itself. */
export const keyName = (k: string) => (k === "\n" ? "Enter" : k === " " ? "Space" : k === "\t" ? "Tab" : k);

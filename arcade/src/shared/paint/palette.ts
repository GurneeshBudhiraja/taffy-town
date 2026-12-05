// The fixed palette every drawing uses. Index 0 is bare paper (never painted).
export type Swatch = { hex: string; dark: string; light: string; name: string };

const sw = (name: string, hex: string, dark: string, light: string): Swatch => ({ name, hex, dark, light });

export const PALETTE: readonly Swatch[] = [
  sw('paper', '#f6ecd9', '#e2d3b8', '#fffaf0'),
  sw('ink', '#2e2a45', '#1b1830', '#57527a'),
  sw('white', '#ffffff', '#c9cfe0', '#ffffff'),
  sw('grey', '#9aa3b8', '#6c7590', '#c3cadb'),
  sw('red', '#ef3e4a', '#b3202e', '#ff8088'),
  sw('orange', '#ff8a1f', '#c95f00', '#ffb76b'),
  sw('yellow', '#ffd23f', '#d9a300', '#ffe88f'),
  sw('lime', '#93d42e', '#63a10d', '#c4ee7c'),
  sw('green', '#27a567', '#157a47', '#6fd6a0'),
  sw('sky', '#5cc8f5', '#2a97c9', '#a8e4ff'),
  sw('blue', '#3b6fe0', '#234aa8', '#84a6f5'),
  sw('purple', '#9460dd', '#6a3bb0', '#bf9cf0'),
  sw('pink', '#ff7fb8', '#d44e8c', '#ffb5d6'),
  sw('brown', '#93603f', '#6b4027', '#c08d68'),
  sw('tan', '#f4c58c', '#cf9856', '#ffe0b8'),
];

export const hexOf = (c: number): string => (PALETTE[c] ?? PALETTE[0]!).hex;

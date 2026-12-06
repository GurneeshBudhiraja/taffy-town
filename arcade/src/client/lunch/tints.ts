// Lunch Bunch guest colours: warm sketch-pen versions of the seven guest tints (same order, so
// player-made guests keep their colour). Every colour is easy to tell apart from the others.
export const WARM_TINTS: { name: string; hex: string }[] = [
  { name: 'Rice', hex: '#fff0d4' },
  { name: 'Rose', hex: '#f7b4b6' },
  { name: 'Terracotta', hex: '#ec8f6e' },
  { name: 'Sage', hex: '#bfd38f' },
  { name: 'Honey', hex: '#ffe08c' },
  { name: 'Mauve', hex: '#d6a6c6' },
  { name: 'Apricot', hex: '#ffcfa6' },
];
export const tintHex = (i: number): string => WARM_TINTS[i]?.hex ?? WARM_TINTS[0]!.hex;

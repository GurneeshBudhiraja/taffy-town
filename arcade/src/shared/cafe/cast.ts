// The house cast (our own characters) and the rules for player-made guests.
import type { Look, Species, Trait } from './types';

/** Skin tints from the guest models' tested palette. Index 0 is plain. */
export const TINTS: { name: string; hex: string }[] = [
  { name: 'Rice white', hex: '#ffffff' },
  { name: 'Sakura pink', hex: '#faa8c2' },
  { name: 'Ramune blue', hex: '#9eccfa' },
  { name: 'Matcha green', hex: '#b3e09e' },
  { name: 'Yuzu yellow', hex: '#f7e39a' },
  { name: 'Lavender', hex: '#cfb8f0' },
  { name: 'Peach', hex: '#fbc8a6' },
];

/** Accessory slots. Hachimaki, Apron and Vest have one mesh per species. */
export const ACCS: { id: string; label: string; perSpecies: boolean }[] = [
  { id: '', label: 'Nothing', perSpecies: false },
  { id: 'ChefHat', label: 'Chef hat', perSpecies: false },
  { id: 'Beret', label: 'Beret', perSpecies: false },
  { id: 'Glasses', label: 'Glasses', perSpecies: false },
  { id: 'Bow', label: 'Bow tie', perSpecies: false },
  { id: 'Hachimaki', label: 'Headband', perSpecies: true },
  { id: 'Apron', label: 'Apron', perSpecies: true },
  { id: 'Vest', label: 'Happi vest', perSpecies: true },
];

export const accNode = (look: Look): string | null => {
  const a = ACCS[look.acc];
  if (!a || !a.id) return null;
  return a.perSpecies ? `${a.id}-${look.species}` : a.id;
};

export type HouseGuest = Look & { name: string; bio: string };

const h = (name: string, species: Species, tint: number, acc: number, bio: string): HouseGuest => ({ name, species, tint, acc, bio });

/** Every house guest has a unique shape + colour, so a small token identifies them. */
export const HOUSE: HouseGuest[] = [
  h('Momo', 'mochi', 1, 4, 'retired ballerina'),
  h('Puff', 'mochi', 0, 1, 'pastry chef on a break'),
  h('Dango', 'mochi', 3, 5, 'festival drummer'),
  h('Pom', 'mochi', 4, 2, 'paints only lemons'),
  h('Lilo', 'mochi', 5, 3, 'reads the ending first'),
  h('Bao', 'mochi', 6, 6, 'can nap anywhere'),
  h('Nori', 'onigiri', 2, 7, 'night-shift conductor'),
  h('Ume', 'onigiri', 1, 4, 'sour before coffee'),
  h('Tako', 'onigiri', 0, 5, 'kite-flying champion'),
  h('Kombu', 'onigiri', 3, 3, 'tea sommelier'),
  h('Shio', 'onigiri', 4, 1, 'salty about everything'),
  h('Riku', 'onigiri', 5, 2, 'amateur poet'),
  h('Bo', 'tofu', 0, 3, 'serious about crosswords'),
  h('Miso', 'tofu', 6, 6, 'soup critic'),
  h('Kinu', 'tofu', 2, 4, 'silk-smooth gossip'),
  h('Agee', 'tofu', 4, 7, 'fried, emotionally'),
  h('Tobu', 'tofu', 3, 2, 'afraid of pigeons'),
  h('Silka', 'tofu', 5, 1, 'professional queuer'),
];

export const SPECIES_WORD: Record<Species, { a: string; plural: string }> = {
  mochi: { a: 'a mochi', plural: 'mochi' },
  onigiri: { a: 'an onigiri', plural: 'onigiri' },
  tofu: { a: 'a tofu', plural: 'tofu' },
};

/** What the creator screen shows for each portable wish. */
export const TRAIT_TEXT: Record<Trait, string> = {
  prime: 'Always wants the best spot (window, shade, back row…)',
  fuss: 'Avoids the annoying spot (door, radio, front row…)',
  alone: 'Needs elbow room: nobody right next to them',
  company: 'Hates sitting alone: needs a neighbour',
  'love-mochi': 'Must sit next to a mochi',
  'love-onigiri': 'Must sit next to an onigiri',
  'love-tofu': 'Must sit next to a tofu',
  'no-mochi': 'Never next to a mochi',
  'no-onigiri': 'Never next to an onigiri',
  'no-tofu': 'Never next to a tofu',
};

export const NAME_MIN = 2;
export const NAME_MAX = 10;

// Small blocklist: enough to keep the obvious out of a 10-letter name. Checked on a
// normalised copy (lowercase, digits and look-alikes folded, repeats collapsed).
const BLOCK_ANYWHERE = [
  'fuck', 'shit', 'cunt', 'bitch', 'nigg', 'fagg', 'dick', 'cock', 'pussy', 'penis', 'vagin', 'whore', 'slut', 'rape', 'rapist', 'nazi', 'hitler',
  'jizz', 'porn', 'tits', 'boob', 'twat', 'wank', 'kike', 'chink', 'retard', 'tranny', 'dildo', 'pedo', 'molest', 'asshole', 'arse', 'cumshot',
];
const BLOCK_WHOLE_WORD = ['ass', 'cum', 'sex', 'sexy', 'fag', 'anal', 'anus', 'tit', 'spic', 'homo', 'isis', 'kkk', 'coon', 'piss', 'poo', 'poop', 'hoe', 'nig'];
// Innocent food words that contain a blocked fragment.
const SAFE_FRAGMENTS = ['grape', 'peacock', 'cockle', 'scrape'];

const fold = (s: string): string =>
  s
    .toLowerCase()
    .replace(/0/g, 'o')
    .replace(/[1!|]/g, 'i')
    .replace(/3/g, 'e')
    .replace(/4|@/g, 'a')
    .replace(/5|\$/g, 's')
    .replace(/7/g, 't')
    .replace(/[^a-z ]/g, '');

/** Returns the cleaned name, or null when it is not acceptable. Letters, one space or hyphen allowed. */
export const cleanGuestName = (raw: string): string | null => {
  const trimmed = raw.trim().replace(/\s+/g, ' ');
  if (trimmed.length < NAME_MIN || trimmed.length > NAME_MAX) return null;
  if (!/^[A-Za-z]+(?:[ -][A-Za-z]+)?$/.test(trimmed)) return null;
  const words = fold(trimmed.replace(/-/g, ' ')).split(' ');
  const joined = words.join('');
  let scrubbed = joined;
  for (const ok of SAFE_FRAGMENTS) scrubbed = scrubbed.split(ok).join('_');
  const collapsed = scrubbed.replace(/([a-z])\1+/g, '$1');
  if (BLOCK_ANYWHERE.some((bad) => scrubbed.includes(bad) || collapsed.includes(bad))) return null;
  if ([...words, joined].some((w) => BLOCK_WHOLE_WORD.includes(w) || BLOCK_WHOLE_WORD.includes(w.replace(/([a-z])\1+/g, '$1')))) return null;
  // Title-case each part so shouting names sit nicely next to the house cast.
  return trimmed
    .split(/([ -])/)
    .map((part) => (/^[A-Za-z]+$/.test(part) ? part[0]!.toUpperCase() + part.slice(1).toLowerCase() : part))
    .join('');
};

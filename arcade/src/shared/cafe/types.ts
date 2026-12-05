// Cafe Chaos: data types shared by the generator, the client and the server.

export type Species = 'mochi' | 'onigiri' | 'tofu';
export const SPECIES: Species[] = ['mochi', 'onigiri', 'tofu'];

export type TemplateId = 'cafe' | 'tram' | 'picnic' | 'cinema';
export const TEMPLATES: TemplateId[] = ['cafe', 'tram', 'picnic', 'cinema'];

/** A property a seat can have. Which ones exist depends on the scene. */
export type Tag = 'window' | 'door' | 'bar' | 'front' | 'back' | 'aisle' | 'shade' | 'pond' | 'radio';

export type SeatKind = 'chair' | 'stool' | 'bench' | 'cushion' | 'tram' | 'cinema' | 'log';

/** face: quarter turns of the seat's front. 0 = towards the player (+z), 1 = +x, 2 = away, 3 = -x. */
export type Seat = {
  id: number;
  x: number;
  y: number;
  z: number;
  face: number;
  kind: SeatKind;
  /** Table / blanket / row this seat belongs to, or -1. */
  group: number;
  tags: Tag[];
};

/** A piece of scenery. The client turns `k` into meshes; logic never reads props. */
export type Prop = { k: string; x: number; z: number; y?: number; r?: number; w?: number; d?: number; h?: number; c?: number; v?: number };

export type Mood = 'morning' | 'noon' | 'dusk' | 'night';

export type Scene = {
  template: TemplateId;
  /** Layout variant inside the template (for variety stats). */
  variant: string;
  title: string;
  w: number;
  d: number;
  seats: Seat[];
  /** adj[s] = seats right next to seat s. */
  adj: number[][];
  /** opp[s] = the seat facing seat s across a table, or -1. */
  opp: number[];
  props: Prop[];
  /** Tags that at least one seat has. */
  tags: Tag[];
  /** What a "group" is called here: table, blanket, row. Empty when the scene has no groups. */
  groupWord: string;
  mood: Mood;
  /** Index into the accent palette (cushions, blankets, seats). */
  accent: number;
  /** Tag a "wants the best spot" guest asks for here, and the tag a "hates fuss" guest avoids. */
  prime: Tag;
  nuisance: Tag;
};

export type Wish =
  | { t: 'tag'; tag: Tag }
  | { t: 'notag'; tag: Tag }
  | { t: 'next'; g: number }
  | { t: 'apart'; g: number }
  | { t: 'group'; g: number }
  | { t: 'nogroup'; g: number }
  | { t: 'across'; g: number }
  | { t: 'alone' }
  | { t: 'company' }
  | { t: 'nextkind'; s: Species }
  | { t: 'apartkind'; s: Species };

/** How a guest looks. tint and acc index the tables in cast.ts. */
export type Look = { species: Species; tint: number; acc: number };

/** Portable wish a player-made guest carries from scene to scene. */
export type Trait = 'prime' | 'fuss' | 'alone' | 'company' | 'love-mochi' | 'love-onigiri' | 'love-tofu' | 'no-mochi' | 'no-onigiri' | 'no-tofu';
export const TRAITS: Trait[] = ['prime', 'fuss', 'alone', 'company', 'love-mochi', 'love-onigiri', 'love-tofu', 'no-mochi', 'no-onigiri', 'no-tofu'];

/** A player-made guest, as stored on the server. */
export type Cameo = { name: string; species: Species; tint: number; acc: number; trait: Trait; by: string };

export type Guest = Look & {
  id: number;
  name: string;
  bio: string;
  /** Reddit username of the player who made this guest, if any. */
  by?: string;
  wishes: Wish[];
};

export type Difficulty = 'easy' | 'medium' | 'hard' | 'rush';

export type Puzzle = {
  day: string;
  scene: Scene;
  guests: Guest[];
  /** One valid seating (guest index -> seat id). Always satisfies every wish. */
  solution: number[];
  difficulty: Difficulty;
  /** Number of complete valid seatings (capped). */
  solutionCount: number;
};

/** [guest, seat] ; seat -1 sends the guest back to the queue; a third value of 1 marks a waiter hint. */
export type Move = [number, number] | [number, number, number];

export type Status = 'ok' | 'wait' | 'bad';

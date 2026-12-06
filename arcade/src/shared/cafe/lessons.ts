// First-time lessons: three tiny cafe scenes, one idea each, taught by playing. They use the same
// cafe furniture players meet every day: a bench under the windows with a low table in front.
//   1. Drag a guest to the seat they want (the window seat).
//   2. Seat a guest next to a friend who is already sitting.
//   3. The twist: someone is in the wrong place, and a new guest needs elbow room.
// Each lesson is a normal Puzzle, so the game plays it with the same rules and reactions.
import type { Guest, Puzzle, Scene, Seat } from './types';

export type Lesson = { puzzle: Puzzle; pre: number[]; title: string; line: string };

const W = 4.0;
const D = 2.6;
const BACK = -D / 2;

/** A bench of n seats along the back wall; `windows` marks which seats sit under a window. */
const benchScene = (n: number, windows: number[], title: string): Scene => {
  const xs = Array.from({ length: n }, (_, i) => (i - (n - 1) / 2) * 0.92);
  const seats: Seat[] = xs.map((x, i) => ({ id: i, x, y: 0, z: BACK + 0.6, face: 0, kind: 'bench', group: 0, tags: windows.includes(i) ? ['window'] : [] }));
  const w = xs[n - 1]! - xs[0]! + 0.92;
  return {
    template: 'cafe',
    variant: 'lesson',
    title,
    w: W,
    d: D,
    seats,
    adj: seats.map((s) => seats.filter((o) => Math.abs(o.id - s.id) === 1).map((o) => o.id)),
    opp: seats.map(() => -1),
    props: [
      { k: 'benchbase', x: 0, z: BACK + 0.52, w },
      { k: 'lowtable', x: 0, z: BACK + 1.38, w: w - 0.25 },
      ...xs.map((x, i) => ({ k: windows.includes(i) ? 'window' : 'scroll', x, z: BACK, v: i })),
    ],
    tags: windows.length ? ['window'] : [],
    groupWord: '',
    mood: 'noon',
    accent: 1,
    prime: 'window',
    nuisance: 'door',
  };
};

const guest = (id: number, name: string, species: Guest['species'], tint: number, wishes: Guest['wishes']): Guest => ({ id, name, bio: '', species, tint, acc: 0, wishes });

const puzzle = (s: Scene, guests: Guest[], solution: number[]): Puzzle => ({ day: 'lesson', scene: s, guests, solution, difficulty: 'easy', solutionCount: 1 });

export const LESSONS: Lesson[] = [
  // 1. The window seat
  {
    puzzle: puzzle(benchScene(3, [2], 'Lesson 1'), [guest(0, 'Momo', 'mochi', 1, [{ t: 'tag', tag: 'window' }])], [2]),
    pre: [-1],
    title: 'Lesson 1 of 3',
    line: 'Momo wants a window seat.',
  },
  // 2. Friends: Momo is already sitting; Puff wants to be next to Momo.
  {
    puzzle: puzzle(benchScene(3, [0, 2], 'Lesson 2'), [guest(0, 'Momo', 'mochi', 1, []), guest(1, 'Puff', 'onigiri', 4, [{ t: 'next', g: 0 }])], [2, 1]),
    pre: [2, -1],
    title: 'Lesson 2 of 3',
    line: 'Puff wants to sit by Momo.',
  },
  // 3. The twist: Puff sits apart (grumpy) and Toto needs nobody right beside them.
  {
    puzzle: puzzle(
      benchScene(4, [0, 3], 'Lesson 3'),
      [guest(0, 'Momo', 'mochi', 1, []), guest(1, 'Puff', 'onigiri', 4, [{ t: 'next', g: 0 }]), guest(2, 'Toto', 'tofu', 3, [{ t: 'alone' }])],
      [0, 1, 3]
    ),
    pre: [0, 3, -1],
    title: 'Lesson 3 of 3',
    line: 'Make everyone happy!',
  },
];

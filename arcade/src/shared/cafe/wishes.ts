// What a wish means, how it reads, and what a guest says about it.
import { SPECIES_WORD } from './cast';
import type { Guest, Puzzle, Scene, Status, Tag, TemplateId, Wish } from './types';

/**
 * Status of one wish for guest `g`, given who sits where.
 * seatOf[guest] = seat id or -1 (still waiting). occ[seat] = guest or -1.
 * 'wait' means "not happy yet, but nothing is wrong": the friend has not arrived, etc.
 */
export const wishStatus = (p: { scene: Scene; guests: Guest[] }, w: Wish, g: number, seatOf: number[], occ: number[]): Status => {
  const s = seatOf[g]!;
  if (s < 0) return 'wait';
  const scene = p.scene;
  const seat = scene.seats[s]!;
  const adj = scene.adj[s]!;
  const allSeated = seatOf.every((x) => x >= 0);
  switch (w.t) {
    case 'tag':
      return seat.tags.includes(w.tag) ? 'ok' : 'bad';
    case 'notag':
      return seat.tags.includes(w.tag) ? 'bad' : 'ok';
    case 'next': {
      const o = seatOf[w.g]!;
      if (o >= 0) return adj.includes(o) ? 'ok' : 'bad';
      return adj.some((a) => occ[a]! < 0) ? 'wait' : 'bad';
    }
    case 'apart': {
      const o = seatOf[w.g]!;
      if (o < 0) return 'ok';
      return adj.includes(o) ? 'bad' : 'ok';
    }
    case 'group': {
      if (seat.group < 0) return 'bad';
      const o = seatOf[w.g]!;
      if (o >= 0) return scene.seats[o]!.group === seat.group ? 'ok' : 'bad';
      return scene.seats.some((x) => x.group === seat.group && occ[x.id]! < 0) ? 'wait' : 'bad';
    }
    case 'nogroup': {
      const o = seatOf[w.g]!;
      if (o < 0 || seat.group < 0) return 'ok';
      return scene.seats[o]!.group === seat.group ? 'bad' : 'ok';
    }
    case 'across': {
      const facing = scene.opp[s]!;
      if (facing < 0) return 'bad';
      const o = seatOf[w.g]!;
      if (o >= 0) return o === facing ? 'ok' : 'bad';
      return occ[facing]! < 0 ? 'wait' : 'bad';
    }
    case 'alone':
      return adj.some((a) => occ[a]! >= 0) ? 'bad' : 'ok';
    case 'company': {
      if (adj.some((a) => occ[a]! >= 0)) return 'ok';
      if (allSeated || !adj.some((a) => occ[a]! < 0)) return 'bad';
      return 'wait';
    }
    case 'nextkind': {
      if (adj.some((a) => occ[a]! >= 0 && p.guests[occ[a]!]!.species === w.s)) return 'ok';
      const stillComing = p.guests.some((o) => o.id !== g && o.species === w.s && seatOf[o.id]! < 0);
      if (!stillComing || !adj.some((a) => occ[a]! < 0)) return 'bad';
      return 'wait';
    }
    case 'apartkind':
      return adj.some((a) => occ[a]! >= 0 && p.guests[occ[a]!]!.species === w.s) ? 'bad' : 'ok';
  }
};

export const occupancy = (seatCount: number, seatOf: number[]): number[] => {
  const occ: number[] = new Array<number>(seatCount).fill(-1);
  seatOf.forEach((s, g) => {
    if (s >= 0) occ[s] = g;
  });
  return occ;
};

/** Per guest: status of each wish, and the overall mood. */
export const evaluate = (p: { scene: Scene; guests: Guest[] }, seatOf: number[]): { wish: Status[][]; guest: Status[] } => {
  const occ = occupancy(p.scene.seats.length, seatOf);
  const wish = p.guests.map((g) => g.wishes.map((w) => wishStatus(p, w, g.id, seatOf, occ)));
  const guest = wish.map((ws, g) => (seatOf[g]! < 0 ? 'wait' : ws.includes('bad') ? 'bad' : ws.includes('wait') ? 'wait' : 'ok'));
  return { wish, guest };
};

export const isSolved = (p: { scene: Scene; guests: Guest[] }, seatOf: number[]): boolean =>
  seatOf.every((s) => s >= 0) && evaluate(p, seatOf).guest.every((s) => s === 'ok');

// ---------------------------------------------------------------------------------------------
// Words

const TAG_WANT: Record<TemplateId, Partial<Record<Tag, string>>> = {
  cafe: { window: 'wants a window seat', door: 'wants to sit by the door', bar: 'wants a stool at the bar' },
  tram: { window: 'wants a window seat', door: 'wants to sit by the doors', front: 'wants to ride up front', back: 'wants the back of the tram' },
  picnic: { shade: 'wants to sit in the shade', pond: 'wants to sit by the pond', radio: 'wants to sit by the radio' },
  cinema: { front: 'wants the front row', back: 'wants the back row', aisle: 'wants an aisle seat' },
};
const TAG_AVOID: Record<TemplateId, Partial<Record<Tag, string>>> = {
  cafe: { window: 'not by a window (too bright)', door: 'not by the door (draughty)', bar: 'not at the bar' },
  tram: { window: 'not by a window', door: 'not by the doors', front: 'not up front', back: 'not at the back' },
  picnic: { shade: 'wants full sunshine, no shade', pond: 'away from the pond (frogs)', radio: 'away from the radio' },
  cinema: { front: 'not the front row (neck ache)', back: 'not the back row', aisle: 'not on the aisle' },
};

export const TAG_NAME: Record<Tag, string> = {
  window: 'window seat',
  door: 'by the door',
  bar: 'at the bar',
  front: 'front',
  back: 'back',
  aisle: 'aisle seat',
  shade: 'in the shade',
  pond: 'by the pond',
  radio: 'by the radio',
};

/** A short sentence fragment that follows the guest's name, e.g. "wants a window seat". */
export const wishText = (p: { scene: Scene; guests: Guest[] }, w: Wish): string => {
  const name = (g: number) => p.guests[g]?.name ?? 'someone';
  const gw = p.scene.groupWord || 'table';
  switch (w.t) {
    case 'tag':
      return TAG_WANT[p.scene.template][w.tag] ?? `wants a ${w.tag} seat`;
    case 'notag':
      return TAG_AVOID[p.scene.template][w.tag] ?? `not a ${w.tag} seat`;
    case 'next':
      return `wants to sit next to ${name(w.g)}`;
    case 'apart':
      return `refuses to sit next to ${name(w.g)}`;
    case 'group':
      return gw === 'row' ? `wants the same row as ${name(w.g)}` : `wants to share a ${gw} with ${name(w.g)}`;
    case 'nogroup':
      return gw === 'row' ? `not in the same row as ${name(w.g)}` : `won’t share a ${gw} with ${name(w.g)}`;
    case 'across':
      return `wants to sit across from ${name(w.g)}`;
    case 'alone':
      return 'needs elbow room: nobody right next to them';
    case 'company':
      return 'hates sitting alone: needs a neighbour';
    case 'nextkind':
      return `wants to sit next to ${SPECIES_WORD[w.s].a}`;
    case 'apartkind':
      return `never next to ${SPECIES_WORD[w.s].a}`;
  }
};

const pickLine = (lines: string[], salt: number): string => lines[salt % lines.length]!;

/** One short thing the guest says when a wish is met (ok) or broken (bad). */
export const wishLine = (p: { scene: Scene; guests: Guest[] }, w: Wish, status: Status, salt: number): string => {
  const name = (g: number) => p.guests[g]?.name ?? 'them';
  const ok = status === 'ok';
  switch (w.t) {
    case 'tag': {
      const good: Partial<Record<Tag, string[]>> = {
        window: ['Ooh, a view!', 'My window!'],
        door: ['Quick exit. Perfect.', 'Nice breeze!'],
        bar: ['Barkeep! The usual.', 'Front-row coffee.'],
        front: ['Front seat!', 'Best view of the driver.'],
        back: ['Back row. Classic.', 'Nobody behind me.'],
        aisle: ['Leg room!', 'Aisle. Lovely.'],
        shade: ['Ahh, shade.', 'Cool and breezy.'],
        pond: ['Hello, ducks!', 'Pond-side. Bliss.'],
        radio: ['My song!', 'Turn it up!'],
      };
      const bad: Partial<Record<Tag, string[]>> = {
        window: ['Where’s my window?', 'I asked for a view.'],
        door: ['I need the door!', 'Too far from the exit.'],
        bar: ['This is not the bar.', 'I wanted a stool.'],
        front: ['I wanted the front!', 'Can’t see a thing.'],
        back: ['Too far forward.', 'I wanted the back!'],
        aisle: ['I’m boxed in!', 'I wanted the aisle.'],
        shade: ['I’m melting!', 'Too sunny!'],
        pond: ['Where are the ducks?', 'I wanted the pond.'],
        radio: ['I can’t hear the music.', 'Where’s the radio?'],
      };
      return pickLine((ok ? good : bad)[w.tag] ?? ['Hm.'], salt);
    }
    case 'notag': {
      const bad: Partial<Record<Tag, string[]>> = {
        window: ['Too bright!', 'The glare!'],
        door: ['Brr, a draught!', 'Not the door!'],
        bar: ['Not the bar.', 'Too noisy here.'],
        front: ['Too close!', 'Not up front!'],
        back: ['Not the back!', 'I can’t see from here.'],
        aisle: ['People keep squeezing past!', 'Not the aisle!'],
        shade: ['Too gloomy. I want sun!', 'Brr. Shade.'],
        pond: ['Frogs! FROGS!', 'Too damp.'],
        radio: ['Too loud!', 'Turn that off!'],
      };
      return ok ? pickLine(['This will do nicely.', 'Much better.', 'Just right.'], salt) : pickLine(bad[w.tag] ?? ['No.'], salt);
    }
    case 'next':
      return ok ? pickLine([`Hi, ${name(w.g)}!`, `${name(w.g)}! Saved you a seat.`], salt) : pickLine([`Where’s ${name(w.g)}?`, `I wanted ${name(w.g)}.`], salt);
    case 'apart':
      return ok ? pickLine(['Peace at last.', `No ${name(w.g)}. Good.`], salt) : pickLine([`Ugh. ${name(w.g)}.`, `Not ${name(w.g)}!`], salt);
    case 'group':
      return ok ? pickLine([`Together with ${name(w.g)}!`, `${name(w.g)}! Over here!`], salt) : pickLine([`${name(w.g)} is over there…`, `I’m with ${name(w.g)}!`], salt);
    case 'nogroup':
      return ok ? pickLine(['Far enough.', 'Good. Space.'], salt) : pickLine([`Not with ${name(w.g)}!`, `${name(w.g)}, here? No.`], salt);
    case 'across':
      return ok ? pickLine([`I can see you, ${name(w.g)}!`, 'Face to face. Good.'], salt) : pickLine([`I can’t see ${name(w.g)}.`, `Where’s ${name(w.g)}?`], salt);
    case 'alone':
      return ok ? pickLine(['Elbow room. Bliss.', 'All mine.'], salt) : pickLine(['Too close!', 'Personal space!'], salt);
    case 'company':
      return ok ? pickLine(['Company!', 'Hello, neighbour!'], salt) : pickLine(['So lonely…', 'Anybody?'], salt);
    case 'nextkind':
      return ok ? pickLine([`${SPECIES_WORD[w.s].a}! My favourite.`, 'My kind of neighbour.'], salt) : pickLine([`No ${SPECIES_WORD[w.s].plural} here?`, `I wanted ${SPECIES_WORD[w.s].a}.`], salt);
    case 'apartkind':
      return ok ? pickLine(['Good neighbours.', 'This will do.'], salt) : pickLine([`Not ${SPECIES_WORD[w.s].a}!`, `${SPECIES_WORD[w.s].plural}. Ugh.`], salt);
  }
};

export const WAIT_LINES = ['Saving a seat…', 'Any minute now…', 'Waiting for my friend.'];

export const describeGuest = (p: Puzzle, g: number): string => {
  const guest = p.guests[g]!;
  return `${guest.name} ${guest.wishes.map((w) => wishText(p, w)).join(', and ')}.`;
};

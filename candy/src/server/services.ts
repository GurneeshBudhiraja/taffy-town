// The only surface game code may use to reach the platform. Reddit provides the real
// implementation (devvit-services.ts); the local test server provides an in-memory one.
import type { GameId, PostData } from '../shared/core';

export type ZMember = { member: string; score: number };

export type KV = {
  get(key: string): Promise<string | undefined>;
  set(key: string, value: string): Promise<void>;
  del(key: string): Promise<void>;
  incrBy(key: string, n: number): Promise<number>;
  hGet(key: string, field: string): Promise<string | undefined>;
  hSet(key: string, fields: Record<string, string>): Promise<void>;
  hGetAll(key: string): Promise<Record<string, string>>;
  hIncrBy(key: string, field: string, n: number): Promise<number>;
  hLen(key: string): Promise<number>;
  hDel(key: string, fields: string[]): Promise<void>;
  zAdd(key: string, ...members: ZMember[]): Promise<void>;
  zScore(key: string, member: string): Promise<number | undefined>;
  /** Rank with the highest score first (0 = top). */
  zRevRank(key: string, member: string): Promise<number | undefined>;
  zCard(key: string): Promise<number>;
  /** Members by rank, highest score first. */
  zTop(key: string, start: number, stop: number): Promise<ZMember[]>;
  /** Count of members with score in [min, max]. */
  zCount(key: string, min: number, max: number): Promise<number>;
  zIncrBy(key: string, member: string, n: number): Promise<number>;
  /** Members by rank, lowest score first. */
  zLow(key: string, start: number, stop: number): Promise<ZMember[]>;
  zRem(key: string, members: string[]): Promise<void>;
};

export type User = { id: string | null; name: string | null };

export type Services = {
  kv: KV;
  /** The logged-in player, or nulls for logged-out visitors. */
  user(): Promise<User>;
  postId(): string | null;
  postData(): PostData | null;
  subreddit(): string;
  now(): Date;
  /** Creates a game post in the current subreddit. Returns its id. */
  createPost(args: { game: GameId; title: string; day: string }): Promise<string>;
  /**
   * Player-chosen comment, posted as the player (never automatic).
   * Pass scoreOnly when the text is just a result with no words of the player's own:
   * Reddit requires those to be replies under one pinned thread, not top-level comments.
   */
  commentAsUser(text: string, opts?: { scoreOnly?: boolean }): Promise<boolean>;
  setFlair?(username: string, text: string): Promise<void>;
  /** The app comments on a post (optionally pinned). Used for the daily recap. */
  commentAsApp?(postId: string, text: string, opts?: { pin?: boolean }): Promise<void>;
  /** Deletes a post the app made (a day's post replaced by one with an up-to-date title). */
  deletePost?(postId: string): Promise<void>;
};

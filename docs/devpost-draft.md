# Taffy Town: Devpost draft

A draft to copy into the Devpost form. Edit freely; nothing has been submitted.

## Name
Taffy Town

## One line (tagline)
A candy farm game: grow candy on your own little farm, fill the vans before they drive off, invent a candy in the Lab, and
if Reddit votes for it, it grows on every farm tomorrow.

## About the project

**What it is.** Every Redditor gets their own candy farm inside the post. You sow lollipops, gumdrops and
eight more candies, water them, and pick them when they are ripe. Delivery vans pull up at the bottom of
the screen with an order on their tag. Fill the order before the driver gives up and the van drives off
with your candy and your coins.

**Why it is a daily game.**
- **The Daily Rush.** Once a day, a three-minute race on your own farm: the day's vans arrive at the
  same seconds for everyone, asking for what your plots grow. You get one to three stars, your rank among today's players, a streak, and the
  town's total of trucks filled. Practice runs are allowed; only the first counts.
- **Prices change every day.** Today's price for each candy moves with what the whole town delivered
  yesterday, so the market is never the same twice.
- **Your farm keeps going while you are away.** Candy grows and vans arrive in real time. When you come
  back, a card tells you what happened: trucks that pulled up, crops waiting, and what your stall sold.

**Why it is Reddit.**
- **The Candy Lab: Reddit invents the candy.** Drop up to three candies into the beaker (the first is the
  base, the second stacks on top, the third is the finish), brew it, pick two colours, a pattern and a
  name, and enter it in the day's taste test. Everyone gets three votes. At 7 pm Eastern the winner
  becomes tomorrow's **Candy of the Day**: it grows on every farm from its recipe (shape, stripes and
  all), every farm gets free seeds, the vans pay double for it, and the inventor earns a royalty on
  every crate anyone delivers. The day's post is titled after it and its inventor. Every winner stays
  in the Lab for good, so the game's candy list is written by the community.
- **Stalls between Redditors.** List your spare candy in your stall; other players buy it from the
  market while you are offline, and you see who bought what. A player who is short of gumdrops for a van
  can buy them from you.
- **One town, one counter.** The Daily Rush result shows how many vans the whole subreddit filled today,
  and the feed card shows the town's weekly goal (vans filled together, Monday to Sunday).
- **Share your result** as a comment with one button (posted as you, only when you press it), so the
  thread under each day's post becomes the scoreboard and the place to swap tips.
- A new post every day, created by the app.

**How it feels.** The farm is a small 3D diorama seen from a fixed diagonal camera: drag to look around,
pinch or scroll to zoom, tap a plot to sow, water or pick, and drag a plot's bubble across the others to
do them all at once. Granny Taffy, the farm's old hand, shows a new player around in seven short steps
that each wait for you to do the thing. Everything on screen was modelled for the game.

## How we built it
- **Devvit Web**: React 19 front end in the post, Hono server, Reddit's Redis for farms, stalls, the
  daily market and Daily Rush results. The server replays every action through the same rules as the
  client, so farms cannot be edited from the browser.
- **three.js** for the farm. Every plot, crop and sign is drawn with one material and a handful of
  instanced draws (about 15 draw calls however big the farm), and sharpness steps down on slow phones.
- **Blender, from code.** All 3D models (ten candies, signs, the vans, Granny Taffy, icons) are built by
  Python scripts in Blender in a low-poly, face-coloured style, then exported as one 56 KB model file and
  a few small rendered pictures. No textures.
- **Sound** is made in the browser with Web Audio (no audio files) and can be muted.
- **Stress-tested**: a bot plays the real rules for simulated weeks to check the economy (no impossible
  trucks, no stuck farms), plus unit tests for the edge cases.

## Challenges
- Making a 3D farm fit Reddit's post window on desktop (724 × 596) and on a phone, and load fast
  (the game script is ~250 KB gzipped; the intro screen covers loading).
- Real-time growth that keeps working while you are away, without letting the client cheat: the server
  replays actions with clamped timestamps.
- Teaching the game without a wall of text.

## What's next
- **The Lab, further:** typed names with moderation, new shapes and toppings to unlock, seasonal
  contests (a Halloween week, a winter week) with their own palettes, and the inventor's name on the
  van tag when their candy is ordered. Votes could also count upvotes on the post's contest thread.
- Visiting other Redditors' farms and watering their thirsty plots (built once, taken out to keep the
  menu small; farms are private and trade happens in the market).
- Seasonal candies and weekly events on the daily post.

## Video (under one minute): shot list
1. (0–5 s) The feed card in the subreddit; press Open my farm; the name comes in and the camera glides
   onto the farm.
2. (5–20 s) Granny Taffy: sow, water, the crop grows, pick it. Show the drag-the-bubble swipe across plots.
3. (20–30 s) A van pulls up; open its checklist; load it; crates, coins, it drives off.
3b. (25–35 s) The Candy Lab: three candies into the beaker, it brews, the candy pops out striped; a vote
   in the taste test; the next day it is growing on the farm, with "by u/…" on its seed packet.
4. (30–45 s) The Daily Rush: a few seconds of play, then the result card with stars, rank, streak and the
   town counter; press Share.
5. (45–55 s) The market: list candy in your stall; a stall sale between two accounts.
6. (55–60 s) Back on the farm, zoom out over the land you have bought. Title.

## Still to do before submitting (the owner's part)
- Create the final app with its permanent name (the test app is `test-hack-26-02`) and install it on a
  public subreddit for judges; create the day's post.
- Record the video and upload it publicly (YouTube/Vimeo).
- Fill in the form, accept the rules, submit before 8 Dec 2026, 6 pm Pacific.

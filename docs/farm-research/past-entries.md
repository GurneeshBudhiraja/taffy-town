# Farm, garden and "come back later" games in Reddit's Devvit hackathons

Research date: 6 Dec 2026. The question: has anyone already built a real-time farm game (crops that grow on a clock, deliveries that leave and come back, a reason to return daily) for a Reddit hackathon, and did it win?

## How this was checked

- I crawled the full public project gallery of every Reddit-run Devvit hackathon on Devpost (2,077 projects) and took the "Winner" badge and prize name from each winning project's own page.
- I opened and read every farm, garden, pet, idle and timer entry found (about 80 project pages).
- The Game of the Day 2026 gallery is not public yet because submissions close on 8 Dec. I found 247 of its entries through Devpost's project search, then checked each page to confirm it was submitted to `redditgameofday2026`. The real total is probably much higher: Games with a Hook got 706. Treat the Game of the Day list as a sample, not a complete list.
- I did not open reddit.com. Prize names come from Devpost project pages, the Phaser news post and the Devvit blog.
- **Unverified:** I found no Reddit "Game Jam" on Devpost. The only one with that name was a third-party "Hackeroos Spooky Reddit Game Jam", which has an empty gallery. Older Reddit game jams, if there were any, ran somewhere other than Devpost.

### Hackathons covered

| Hackathon | Dates | Projects in gallery | Winner source |
|---|---|---|---|
| Reddit Games and Puzzles Hackathon | 20 Nov - 18 Dec 2024 | 192 | Devpost project pages |
| Hack Reddit 2025 (general apps, not games only) | 27 Feb - 28 Mar 2025 | 189 | Devpost project pages |
| Fun and Games with Devvit Web | 28 Aug - 19 Sep 2025 | 262 | Devpost + Devvit blog winners post |
| Reddit and Kiro: Community Games Challenge | 13 - 30 Oct 2025 | 206 | Devpost project pages |
| The Reddit Daily Games Hackathon | 15 Jan - 12 Feb 2026 | 522 | Devpost project pages |
| Reddit's Games with a Hook Hackathon (with Phaser) | 17 Jun - 15 Jul 2026 | 706 | Devpost + Phaser winners post |
| Reddit's Game of the Day Hackathon (current) | 11 Nov - 8 Dec 2026 | not public; 247 found | not judged yet |
| Reddit Mod Tools and Migrated Apps | 29 Apr - 27 May 2026 | skipped (not games) | - |

The current hackathon is judged on four things: Delightful UX, Polish, "Reddit-y" (community-minded, its own identity), and Daily Content ("recurring content, challenges, and intrigue"). Prizes are Best Daily Game ($15,000), Best Ported Daily Game ($6,000), 10 Honorable Mentions ($1,000 each), plus helper and feedback awards.

---

## Table 1: Winners that used farming, growing, keeping something alive, idle progress or real-time waiting

| Entry | Hackathon | Prize | Idea in one line | Core loop | Timers / waiting | What players share | Daily content | Notable |
|---|---|---|---|---|---|---|---|---|
| [Hearthvale](https://devpost.com/software/hearthvale) | Games with a Hook 2026 | Honorable Mention ($1,000) | A cozy village the whole subreddit farms and builds together | Claim a plot, build a field, grove or quarry, tap when ripe, sell at a shared market, give planks and bricks to the Village Hall | Real-time production timers worked out from timestamps (no ticking). Golden "Perfect Harvest" windows pay double if you tap during the sparkle. | One map per subreddit. Market prices move with scarcity. Your sales fill a stockpile that neighbours' workshops use. The Hall needs both pooled goods and more players to level up. | Daily auto-post with a market report and weather, rotating festivals, streaks, a 12-pixel-a-day mural | **The only farm game that has won anything.** The developer cut two finished systems after playtests. The Phaser post quotes them: "every retention hook worked better shown than explained". Listed as "next" but not built: a village orders board for co-op requests. Code: github.com/RomarioKavin1/hearthvale |
| [chook](https://devpost.com/software/hivemind-l0vmfr) | Hack Reddit 2025 | **Best App, First Place** | "How long can reddit keep a chicken alive?" | An egg hatches, then everyone feeds it apples and pets it to keep its health bar up. When it dies, a post is made with its stats and top helpers. | About 13-minute incubation (nudges speed it up). Health drops faster the further the chicken walks. Feed cooldowns. | One chicken for the whole subreddit, pinned. Leaderboard of past chickens. | Meant to reset weekly | Confirms the known "keep a chicken alive" idea exists and won. It was a general app hackathon, not a daily-game one. |
| [Don't Kill The Fish](https://devpost.com/software/don-t-kill-the-fish) | Kiro Community Games 2025 | HM, Kiro Developer Experience (a tooling prize) | Permadeath fish tank the whole community keeps alive | Feed and care for fish, hit goals to decorate the tank | A scheduler updates tank health every minute, around the clock | One tank. If all the fish die, all progress resets. Top contributors get statues. | Not stated | Won for how it used the Kiro AI tool, not for the game |
| [krawlings](https://devpost.com/software/krawlings) | Daily Games 2026 | Best Use of User Contributions | "Feed in your feed!" A virtual bird pet plus a platformer level editor | Feed and care for your bird daily, visit other birds and "wave" (posts a GIF comment), play and make levels | Daily care and streaks | Care for other people's birds; levels made by players | Player-made levels | The prize was for user-made content (the level editor), not the pet part |
| [Goblin Gardens](https://devpost.com/software/goblin-gardens) | Kiro Community Games 2025 | HM, Kiro Developer Experience | A crystal garden you grow and trade ("goblin Animal Crossing") | Scavenge "shinies", put gems in a Grow Zone, wait, sell or trade with other players | Gems grow over time (length not stated) | Trading between players | Not stated | Grow, wait and trade, but won the tooling prize |
| [Skyscrabbel](https://devpost.com/software/skyscrabbel) | Kiro Community Games 2025 | HM, Community Play | Global clicker tower: mine, craft, build | Mine rock, craft bricks, build floors, hire miners for passive income, send pests to other players | Passive generators; an hourly scheduler syncs personal towers with a global tower | One global tower and a shared milestone reward | None | Idle/incremental with a shared goal |
| [TheDiggerMan](https://devpost.com/software/thediggerman) | Kiro Community Games 2025 | HM, Kiro Developer Experience | Incremental mining game | Click to dig, buy 8 tiers of auto-diggers | Idle progress continues while you are away | Global leaderboards and goals, live activity feed | Planned only | Claimed 200+ users |
| [Clikkit](https://devpost.com/software/clikkit) | Hack Reddit 2025 | Best App, Honorable Mention | MMO clicker for a subreddit | Click a shared kitty. "Farmers" give passive income; "Warlords" boost their own clicks. | Passive income, a daily reset with a growing multiplier | One subreddit score | Daily reset | - |
| [Miirps](https://devpost.com/software/miirps) | Games with a Hook 2026 | Honorable Mention | Collect, care for and battle tiny creatures | Feed, wash and play with pets, decorate a home, run async auto-battles where the loser gives up a pet | Pets nap and wander in real time. Async battle challenges can be accepted hours later. | PvP, friends | Daily gift box. A "Battle of the Day" is picked at 12:00 UTC and posted. | A pet game that won by adding PvP stakes and a self-posting highlight reel |
| [Reddictionary](https://devpost.com/software/reddictionary) | Games with a Hook 2026 | **Best Use of Retention Mechanics** | Reddit writes the dictionary | Propose a word, the community comments and upvotes definitions, winners become permanent entries | Voting windows | Shared dictionary | Each new word | The retention prize went to user-made content that lasts forever, not to timers or streaks |

None of the top prizes (Best Daily Game, Best App with a Hook, Best Game, the Best Word, Puzzle and Tabletop prizes) has ever gone to a farm, garden or idle game. Those went to puzzles, word games, drawing and UGC games, and one platformer (Tower Race / Soul Thieves).

## Table 2: Farm and garden entries in past hackathons that did not win

| Entry | Hackathon | Idea | How waiting worked | Shared between players | Daily content |
|---|---|---|---|---|---|
| [Understory](https://devpost.com/software/understory-1xec69) | Hook 2026 | One shared 10x10 garden per subreddit; cross-pollinate to discover 15 hybrids, first finder names it | **Plants grow in real wall-clock time; 3-hour base grow time**; watering a neighbour's plant speeds it up | Shared plots, watering others, shared codex | Not stated |
| [Bloomline](https://devpost.com/software/bloomline) | Hook 2026 | Breed flowers with real genetics in a shared glasshouse | Grow stages; you must cross at peak bloom or miss the window | Gene pool commons, challenge posts | Planned "daily wind" |
| [The Grove](https://devpost.com/software/the-grove-zxcldn) | Hook 2026 | Subreddit garden where real weather changes it overnight | Only a tap counter was built; weather, daily budgets and streaks were "next" | One growth counter | Planned |
| [Streak Garden](https://devpost.com/software/gardenxai) | Hook 2026 | Personal flower in a community garden, watered once a day | Grows by streak: 5 stages over days | Community goal bar, gifting "Sunlight" | Real weather via Open-Meteo, daily rare flower |
| [Habit Grove](https://devpost.com/software/habit-groove) | Hook 2026 | 30-second mini-game, plant your score into the day's shared seed | Must fill the bloom meter before the day ends | One seed per day | Daily seed |
| [Morrowmoss](https://devpost.com/software/morrowmoss) | Hook 2026 | One physics-guided seed per player feeds a shared habitat | Result revealed next day | Shared habitat | New generation daily |
| [Pulse Garden](https://devpost.com/software/pulse-garden) | Hook 2026 | Rhythm run grows today's flower into a shared garden | None | Shared garden | Same pattern daily |
| [VISITORS](https://devpost.com/software/visitors) | Hook 2026 | Set bait in your garden; come back to see which creatures visited | "Away-time is the game engine": a minimum time away is needed before new visitor rolls | Migration map, field guide | Rolls |
| [My Pet Space Rock](https://devpost.com/software/my-pet-space-rock) | Hook 2026 | Garden of merge-able golems feeding a weekly boss; forgotten crops go feral | **Ripening ladder 10s, 60s, 3m, 10m, 45m, 3h, 12h, 48h**; overripe crops turn into enemies | Rescue others' crops for split credit, weekly community boss | Missions, weekly boss |
| [Path of Baa: Flocklands](https://devpost.com/software/path-of-baa-flocklands) | Hook 2026 | Cooperative sheep survival in a shared world | Server ticks for weather and world events | One world, regional shops | Not stated. Got its own [Phaser news post](https://phaser.io/news/2026/06/path-of-baa-flocklands-cooperative-sheep-game-for-reddit-built-with-phaser) but no prize. |
| [Gardener's Gambit](https://devpost.com/software/gardener-s-gambit), [Firefly Garden](https://devpost.com/software/fireflies-4xsv30), [biome](https://devpost.com/software/biome-0lf5q6) | Hook 2026 | Garden-themed daily puzzles | None | Leaderboards | Daily puzzle |
| [Memory Grove](https://devpost.com/software/memory-grove), [The Last Habitat](https://devpost.com/software/the-last-habitat), [Community Hive](https://devpost.com/software/community-hive), [Hive Siege](https://devpost.com/software/hive-siege) | Hook 2026 | Subreddit grove, ecosystem or bee hive | Daily tick | Shared world | Daily threat or vote |
| [Delivery Boss](https://devpost.com/software/delivery-boss) | Hook 2026 | Dispatch couriers in timed shifts, grow the company over days | Timed in-session shifts, not real-time | None | Daily shift |
| [TIME FOR DESSERTO!](https://devpost.com/software/time-for-desserto) | Hook 2026 | Time-management bakery | In-session | Same daily shift for all | Daily shift, flair for top player |
| [Floaterly](https://devpost.com/software/floaterly) | Daily Games 2026 | Floating-island farming base-builder; donate resources to a community Bastion | Workers and automation | Community Bastion unlocks shields against Void Storms | Daily play |
| [My Garden Game](https://devpost.com/software/my-garden-game) | Daily Games 2026 | "Real time garden game. Buy, grow, harvest and sell your crops." | Real-time (very thin write-up) | None stated | None stated |
| [Run Bun Bun Run: Burrow](https://devpost.com/software/run-bun-bun-run-burrow) | Daily Games 2026 | Daily runs collect seeds and water to grow carrots that feed bunnies | 3 lives a day | None | Daily lives |
| [Reddstronauts](https://devpost.com/software/pip-gn1cep) | Daily Games 2026 | Universe-hopping farming and pet breeding (Animal Crossing-inspired) | Not described | Messages between players | - |
| [Filament Frenzy](https://devpost.com/software/filament-frenzy), [Chop-n-Chill](https://devpost.com/software/chop-n-chill), [Karma Kat](https://devpost.com/software/karma-kat), [Earth Clicker](https://devpost.com/software/earth-clicker-n0ofcq), [Karma Rush](https://devpost.com/software/karma-rush-reddit-idle-arena) | Daily Games 2026 | Idle and clicker games (Karma Kat: the cat goes exploring and comes back with a souvenir) | Idle or send-and-return | Community counters | Daily challenges |
| [Farm Rush](https://devpost.com/software/farm-rush) | Kiro 2025 | 60-second multiplayer corn-harvest race | None (an arcade round) | Same field, live tractors | None |
| [Cinnarito](https://devpost.com/software/cinnarito) | Kiro 2025 | Subreddit grows a Spirit Tree by planting seeds and feeding spirits | Resources and energy | One tree per subreddit | Auto daily chronicle posts |
| [Watering your plant](https://devpost.com/software/watering-your-plant) | Kiro 2025 | Water a plant daily or it declines | Miss a day and health drops | Longest-alive leaderboard | - |
| [Citybuilders](https://devpost.com/software/citybuilders) | Kiro 2025 | Subreddit activity (posts, comments, upvotes) makes resources for a city | Nightly resolution | Cross-subreddit trade and alliances (described, mostly not built) | Daily choice post |
| [Starport Cafe](https://devpost.com/software/starport-cafe) | Kiro 2025 | Trade goods between planets toward community goals | Travel | Planet goals | - |
| [HarvestMatch](https://devpost.com/software/harvest-match) | Kiro 2025 | Crop match-3 with a community flower | - | Community garden | - |
| [MysTree](https://devpost.com/software/mystree) | Hack Reddit 2025 | Tree grows from community "rain" taps, with a reveal on a set date | Long reveal | One tree | - |
| [Reddit Rivals](https://devpost.com/software/reddit-rivals) | Fun and Games 2025 | City-building RPG on a shared island, trade with others | - | Visit and trade | - |

Communal pets that did not win: [Commutchi](https://devpost.com/software/commutchi) (votes every 30 minutes, stats hidden), [The Nest](https://devpost.com/software/the-nest-s7xcju) (mutates overnight), [Commune Critter](https://devpost.com/software/commune-critter) (nightly tick, top comment becomes instinct), [Pettit Together](https://devpost.com/software/pettit-together), [Dungeon Pet](https://devpost.com/software/dungeon-pet), [Tamanogotchi](https://devpost.com/software/snookeeper), [Frog Spawned](https://devpost.com/software/frog-spawned), [MarketMoodPets](https://devpost.com/software/marketmoodpets-community-emotion-pet), [Subreddit Spirit](https://devpost.com/software/subreddit-spirit), [Kreature Keeper](https://devpost.com/software/kreature-keeper), [Reddi](https://devpost.com/software/reddi-ncoh7z), [Pet Simulator](https://devpost.com/software/pet-simulator-reddit-edition), [RedPets](https://devpost.com/software/redpets).

Other "come back and see what happened" entries that did not win: [Nightfall](https://devpost.com/software/nightfall-the-kingdom-that-raids-you-back) (all raids resolve at 20:00 UTC), [SIEGE](https://devpost.com/software/siege-wjtd7a) (wake up to overnight raid replays), [Antopia](https://devpost.com/software/antopia-you-are-one-ant-the-crowd-is-the-colony), [Brood: Underwarren](https://devpost.com/software/brood-underwarren), [Echoes](https://devpost.com/software/echoes-0mt59x) (overnight activity report), [Geoda](https://devpost.com/software/geoda-daily-vault) (12-hour vault), [Hooked!](https://devpost.com/software/hooked-o9gm8h) (wait seconds to minutes for a bite), [Scribbits](https://devpost.com/software/scribbits-arena) (creature grows over 3 days).

## Table 3: Current Game of the Day 2026 entries in the same space (your direct competition)

Not judged yet. This is a sample found through search, so more probably exist.

| Entry | Idea | Timers / waiting | Shared | Daily content |
|---|---|---|---|---|
| [Larderwood](https://devpost.com/software/larderwood) | Food-forest idle game on a 5x5 plot | **One shared real-time calendar: a season is a real week**; plants bear only in their season; fresh produce decays | Kitchens buy what's in season; prices fall as you sell and reset daily; leaderboard | Daily price reset, daily modmail report. Very deep (thousands of tests, Reddit Gold shop). |
| [Peak Farms](https://devpost.com/software/peak-farms) | Persistent garden: plant, water, crossbreed, 12 Legendaries | Growth over days; "come back tomorrow to see what's evolved" | **Borrow pollen from other redditors' gardens** | New challenge daily, the garden never resets. **Built "Judge tools" to skip a day or a week ahead** so judges can see the growth. |
| [One Season](https://devpost.com/software/one-season) | One farm day, the same for everyone: plant, save, sell | In-session; three surprise threats while crops grow | Buyers want certain crops; "hot crop" pays 50% more; a valley ledger | New day at 00:02 UTC |
| [Sari's Kebun](https://devpost.com/software/sari-s-kebun) | Plant, water, weed, harvest, sell to earn 500 coins before the Winter Festival | 28-day campaign; seasons; crows steal ripe crops | Streaks | Seeded daily garden, weather and prices (Ported category) |
| [Flip Freight](https://devpost.com/software/flip-freight) | **Nine pallets, three trucks**: a daily packing puzzle plus your own depot | The depot's conveyors can finish an order while you're away | Crew board shows other dispatchers' routes; replay others' solutions | Fresh manifest at midnight UTC. **Closest to the "load trucks" idea, but trucks don't leave and come back.** |
| [The White Mule Outfit](https://devpost.com/software/the-white-mule-outfit) | 1927 truck trading: buy cargo, drive between 15 towns | 35-day campaign | Same market schedule for everyone | New edition daily |
| [Daily Sprout](https://devpost.com/software/daily-sprout) | Same six seeds for everyone; companion-planting puzzle | None | Compare scores | Daily seed hand and weather rule |
| [Harvest Day](https://devpost.com/software/harvest-day) | Farming nonogram | None | Leaderboard | Daily puzzle |
| [Semillero: Today's Bloom](https://devpost.com/software/semillero-today-s-bloom) | Daily flower-breeding puzzle, then grow the prize seed in your garden | Personal garden persists | - | Daily goal flower |
| [Gutter War](https://devpost.com/software/gutterwar-2jo0rl) | 3D colony with a garden, raids across a shared desert | **Raids take hours of real time**; actions refill hourly | Others can back the raid or the defence | Daily events |
| [MINTARCHY](https://devpost.com/software/mintarchy) | Idle mining empire | Miners earn while you're away (up to 8 hours) | Richest-player ranking | Daily 5-minute equal-start race |
| [Trodden](https://devpost.com/software/trodden-the-daily-walk-that-builds-a-town) | Run errands before sunset; footsteps wear into trails overnight | Overnight change | Everyone's paths shape tomorrow's map | Daily errands |
| [Cafe City](https://devpost.com/software/cafe-city), [Too Many Cooks](https://devpost.com/software/too-many-cooks), [Daily Matcha](https://devpost.com/software/daily-matcha), [Mirage Stop](https://devpost.com/software/mirage-stop-daily-rush), [Pho Hang Rong](https://devpost.com/software/ph-hang-rong-daily-street) | Cozy cafe, restaurant and stall management | Mostly in-session | Visit friends' cafes, leaderboards | Daily critic, headline or shift |
| [Willowvale](https://devpost.com/software/willowvale-animal-town), [Little Everworld](https://devpost.com/software/little-everworld), [Campfire Nights](https://devpost.com/software/slipway), [The Lanternwild](https://devpost.com/software/the-lanternwild), [Post Snail](https://devpost.com/software/post-snail), [Tatu](https://devpost.com/software/tatu-a-daily-game-from-paraguay) | Cozy "whole subreddit builds or keeps something together" | Deadline is midnight UTC (Campfire Nights) or community progress | Shared goal | Daily event or errands |
| [Mars Colony](https://devpost.com/software/mars-colony), [Touch Grass GO](https://devpost.com/software/touch-grass-go-plantdex), [Daily Vivarium](https://devpost.com/software/daily-vivarium), [Dewberry](https://devpost.com/software/dewberry), [Kimama](https://devpost.com/software/kimama), [Bramblebound](https://devpost.com/software/bramblebound) | Greenhouse, plant-catching, gecko care, and pet games | Varies (Touch Grass GO hatches spores after 500 m of walking) | Varies | Daily |
| [Gardly](https://devpost.com/software/gardly), [Gobble Dash Daily](https://devpost.com/software/gobble-dash-daily), [Orange Hunt](https://devpost.com/software/orange-hunt), [Taproot](https://devpost.com/software/taproot-8b6ify), [Prune](https://devpost.com/software/prune-a-daily-bonsai-tree-puzzle) | Farm or garden-skinned daily puzzles and runners | None | Leaderboards, shared grove (Prune) | Daily board |

---

## What's taken, what won, and where the gaps are

**Already taken (many times):**
- A shared subreddit garden, tree or grove that grows from taps or votes. There are 10+ of these, and none won.
- A communal pet you keep alive. There are 15+; one won big (chook, a general app hackathon in early 2025), one won a tooling prize, and krawlings won for its level editor.
- Real-time crop timers with crossbreeding or genetics: Understory (3-hour grows), Bloomline, Peak Farms (current), Semillero (current).
- A shared real-time calendar or season clock with market pricing: Larderwood (current), and Hearthvale's scarcity market.
- Idle and incremental games: many; only honorable mentions.
- "Come back to see what happened overnight": raids (Nightfall, SIEGE, Gutter War), creature visits (VISITORS), overnight mutation (The Nest, Commune Critter).
- Trucks: Flip Freight (current) uses trucks and pallets for a daily packing puzzle plus a depot. The White Mule Outfit (current) uses a trading truck.

**What actually won:**
- Only one farm game has ever placed: Hearthvale, an Honorable Mention at Games with a Hook. Its edge was a co-op economy that depends on other players (your sales feed your neighbour's windmill) and a goal everyone can see (the castle). Every top prize across seven hackathons went to puzzles, word games or UGC games.
- Judges rewarded loops a newcomer understands in about 30 seconds and that are "shown, not explained" (Hearthvale), and content players make that lasts (Reddictionary got the retention prize; krawlings won for its level editor).
- Thin or placeholder builds lost even with good pitches. The Grove's write-up still has template text in it. My Garden Game has a one-line description.
- Because judges play the demo post once, a timer game has to show its payoff in that one session. Peak Farms added "Judge tools" to skip a day or a week ahead.

**White space (not found in anything I searched, so not guaranteed empty):**
1. **Trucks that physically leave and come back on a real clock.** No entry found does this. Flip Freight's trucks are an instant puzzle. Hearthvale has no deliveries, and its "orders board" was only planned.
2. **One departure time for the whole subreddit.** For example, a single daily truck that everyone loads together before it leaves. If it misses, it waits for tomorrow, and the delivery report comes back as the next day's post. Campfire Nights (a midnight deadline) and Post Snail (a shared journey) come closest, but neither involves farming or trucks.
3. **Orders that come from other players or the community.** For example, today's order is set by yesterday's top comment, or one player's farm fills another player's request. Hearthvale planned this; none of the 100+ entries I read had shipped it.
4. **The daily-content criterion.** Persistent farms tend to score weakly on "Daily Content". A fresh, identical-for-everyone daily order or route (like One Season's "same day for everyone") layered on a persistent farm with real timers is less crowded than either half alone. Larderwood and Peak Farms are the two current entries that already sit near this spot.

Risk to flag: the current hackathon already has at least 5 serious farm or garden entries (Larderwood, Peak Farms, One Season, Sari's Kebun, Daily Sprout), plus Flip Freight on the truck side. A farm entry has to stand out clearly on the truck/delivery idea and on community orders, not on crops alone.

---

## Sources

Hackathon pages and galleries
- https://redditgameofday2026.devpost.com/ (overview, prizes, judging criteria)
- https://redditgameswithahook.devpost.com/project-gallery
- https://redditdailygames2026.devpost.com/project-gallery
- https://communitygames2025.devpost.com/project-gallery
- https://redditfunandgames.devpost.com/project-gallery
- https://hackreddit.devpost.com/project-gallery
- https://redditgamesandpuzzles.devpost.com/project-gallery
- Devpost hackathon search API: https://devpost.com/api/hackathons?search=reddit
- Devpost project search: https://devpost.com/software/search?query=...

Winner announcements
- https://phaser.io/news/2026/08/games-with-a-hook-hackathon-phaser-winners (14 winners, Hearthvale HM, $1,000 HM amount, 700+ games)
- https://developers.reddit.com/docs/blog/fun-and-game-hackathon-winners
- https://phaser.io/news/2026/05/reddit-hackathon-winner-phaser-game (Soul Thieves / Tower Race, $15,000)
- https://phaser.io/news/2026/06/path-of-baa-flocklands-cooperative-sheep-game-for-reddit-built-with-phaser
- r/Devvit winners post linked from Phaser (not opened, reddit.com blocked): https://www.reddit.com/r/Devvit/comments/1vfog10/games_with_a_hook_hackathon_winners/

Key project pages (all opened)
- https://devpost.com/software/hearthvale and https://github.com/RomarioKavin1/hearthvale
- https://devpost.com/software/hivemind-l0vmfr (chook)
- https://devpost.com/software/don-t-kill-the-fish
- https://devpost.com/software/krawlings
- https://devpost.com/software/goblin-gardens
- https://devpost.com/software/skyscrabbel
- https://devpost.com/software/thediggerman
- https://devpost.com/software/clikkit
- https://devpost.com/software/miirps
- https://devpost.com/software/reddictionary
- https://devpost.com/software/the-grove-zxcldn
- https://devpost.com/software/gardly
- https://devpost.com/software/farm-rush
- https://devpost.com/software/citybuilders
- https://devpost.com/software/understory-1xec69
- https://devpost.com/software/bloomline
- https://devpost.com/software/my-pet-space-rock
- https://devpost.com/software/visitors
- https://devpost.com/software/path-of-baa-flocklands
- https://devpost.com/software/larderwood
- https://devpost.com/software/peak-farms
- https://devpost.com/software/one-season
- https://devpost.com/software/sari-s-kebun
- https://devpost.com/software/flip-freight
- https://devpost.com/software/the-white-mule-outfit
- https://devpost.com/software/gutterwar-2jo0rl
- https://devpost.com/software/mintarchy
- All other entries are linked inline in the tables above.

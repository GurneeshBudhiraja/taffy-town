# Timers and return loops: what shipped games do, and what our farm should do

Research for the Reddit "Game of the Day" farm game. Written 6 Dec 2026.

**How to read this.** Numbers marked **[verified]** come from a page I opened. Numbers marked
**[unverified]** come from search-result snippets, older fan guides I could not open (the Hay Day and
other Fandom wikis block automated readers), or from memory. Use unverified numbers as a rough guide only.
Game numbers change with patches, so even verified ones can be out of date.

**The problem in one paragraph.** The owner wants players to come back because crops take real time,
trucks leave and return on a timer, and there are daily challenges. But each judge opens the post once,
in an empty subreddit, and plays for a few minutes. So the game needs two clocks: a **fast clock** for
the first two minutes (everything finishes while the judge watches) and a **slow clock** for returning
players (things finish while you are away). The judge must *see* the slow clock (a crop labelled "ready
tomorrow", today's community order, yesterday's result) without having to wait for it.

---

## Part 1. Hay Day in depth

Hay Day (Supercell, iOS June 2012, Android Nov 2013) is the reference farm game. It earned over
$1.2 billion gross by the end of 2013 [verified, Wikipedia].

### 1.1 Crop grow times and how they scale with level

Standard grow times, no events or boosters [verified, Farming Game Hub crop guide, data checked
27 Oct 2026; wheat/corn/carrot times also match older guides]:

| Crop | Unlock level | Grow time |
|---|---|---|
| Wheat | 1 | 2 min |
| Corn | 2 | 5 min |
| Soybean | 5 | 20 min |
| Sugarcane | 7 | 30 min |
| Carrot | 9 | 10 min |
| Indigo | 13 | 2 h |
| Pumpkin | 15 | 3 h |
| Cotton | 18 | 2 h 30 min |
| Chili pepper | 25 | 4 h |
| Tomato | 30 | 6 h |
| Strawberry | 34 | 8 h |
| Potato | 35 | 3 h 40 min |
| Sesame | 50 | 1 h |
| Rice | 56 | 45 min |
| Lettuce | 58 | 3 h 30 min |
| Sunflower | 63 | 1 h 30 min |

Animals and machines follow the same ladder: chickens lay every 20 min, cows give milk every hour
[unverified, older guides]; three bread jobs in the bakery take 15 min in total [verified, Farming Game
Hub beginner guide].

What the table shows about scaling:

- **The first 10 levels are all minutes** (2, 5, 10, 20, 30 min). Hours only appear at level 13.
- **The short crop never goes away.** Wheat (2 min) stays useful for the whole game, so there is always
  something to do in a short session. New crops add longer options; they do not replace short ones.
- **Long crops arrive at "overnight" length (6-8 h) around level 30**, when the player is already
  committed.
- **Later crops are not strictly longer** (sesame 1 h at level 50, rice 45 min at 56). After the early
  game, crops are spread across the day so the player can match a crop to their schedule.

This matches the general pattern Deconstructor of Fun describes for SimCity BuildIt: first resources
are on short timers so early sessions run long (often 30+ minutes), and timers get longer with level,
moving the player from a few long sessions to many short ones [verified].

### 1.2 Crops never wither

Hay Day's crops wait for you. The App Store text says crops never die even though it never rains
[verified, App Store]. A 2026 guide says mature crops do not rot and offline time creates no extra
harvests [verified, Farming Game Hub]. Supercell's own blog (June 2026) calls Hay Day a farming game
where nothing bad ever happens: animals don't die and trees can always be revived [verified].

There is one gentle exception. Fruit trees and bushes "die" after a fixed number of harvests (an apple
tree gives 2, 3, 4, 4 then wilts). The owner can put up a sign, and **another player can tap it to revive
the tree** for one more harvest [unverified, GameSkinny 2017 and the Hay Day wiki via search]. Greg (an
NPC) offers to clear dead plants for diamonds after level 25 [verified, Pocket Gamer]. So "death" is
turned into a reason to ask a neighbour for help, not a punishment for being away.

Greg Pollock (Game Developer, 2013) notes that Hay Day succeeded without withering while FarmVille
succeeded with it [verified]. Withering is a choice, not a requirement for retention.

### 1.3 Delivery truck and the order board

- Orders sit on a board near the farmhouse. Completing one pays coins and XP, sometimes vouchers.
  You can ask others to help [verified, Wikipedia].
- The board starts with **one order** and grows to **nine orders by level 32** [unverified, Hay Day wiki
  via search].
- A completed order is replaced **as soon as the truck leaves**. A discarded order is replaced only after
  a **6-30 minute** wait that grows with level [unverified, Hay Day wiki via search]. This makes
  "throw away a bad order" a real but small cost.
- The truck waits at the farm until you fill an order [unverified, SuperCheats via search].
- Guides advise holding high-value orders until a "truck event" that pays double [unverified].

Design point: the order board is always full of things you *could* do. You choose what to fill. That is a
**player-chosen** goal, not a forced appointment.

### 1.4 Boat orders

- Unlocks at **level 17** after you repair the dock [unverified, Supercell support snippet].
- The boat brings several **crates** to fill. You can ask for help on up to **three crates per boat**:
  one public request and two for your neighbourhood only [unverified, Supercell support snippet].
- Older sources say the boat stays about **16 hours**, that the timer starts only when you next log in if
  you were offline when it arrived, and that the next boat comes about **4 hours** after the last one
  leaves. Older versions also warned you **4 hours ahead** which items the next boat wanted
  [unverified, TV Tropes and fan guides; may be outdated].
- Filling all crates before it leaves pays a completion bonus [unverified].

Design points worth copying: (a) a medium-length deadline (most of a day) that is easy to meet;
(b) **warning ahead** so the player can plan; (c) the timer starts when you look, so you are not punished
for being asleep; (d) crates are a built-in way to ask other players for help.

### 1.5 Roadside shop and newspaper (player-to-player market)

- You list goods (up to 10 of one item per slot) in your roadside shop; other players buy them for coins
  [verified, Wikipedia; listing limit unverified].
- The **newspaper** shows other players' shops so you can buy from them. It refreshes about every
  **2 minutes** [unverified, Hay Day wiki via search]. You can place a free advert in the paper about
  every **30 minutes** (older baseline; events have cut it to 6 min) [unverified].
- If an item does not sell "for quite some time", **Greg buys it** [verified, Pocket Gamer; no exact
  time given]. So listings are never dead stock. This is a soft safety net for a thin market, which we
  will also have (empty subreddit).
- The newspaper is also where Hay Day shows ads that give premium currency, with no banners or pop-ups
  [verified, Deconstructor of Fun 2013].

### 1.6 First session: how Hay Day avoids waiting

- **No forced tutorial, missions or quests.** Supercell said much of the success came from *not*
  teaching players how to play; concepts are meant to be obvious (chickens make eggs, eggs sell)
  [verified, Deconstructor of Fun 2013].
- The first crop takes **2 minutes**, the second 5. Early levels come fast.
- Greg is your first friend and shows you how to play [verified, Pocket Gamer].
- During the ~2-month Canadian soft launch, Supercell changed "roughly all" the starting economy
  values and reworked the first-time flow [verified, Deconstructor of Fun 2013]. The first session was
  tuned with data, not guessed.
- From memory, the farm opens with a field already grown and a first order waiting, so the first actions
  are "harvest" and "deliver" rather than "plant and wait" [unverified].

### 1.7 Speed-ups

- Diamonds (premium currency) skip waiting; the cost shown shrinks as time runs down [verified,
  Wikipedia for the use; unverified for the shrinking price, SuperCheats via search].
- **Boost events** shorten crop and production times for everyone for a while [verified, Wikipedia].
- Guides say not to spend diamonds on timers at all; save them for permanent upgrades
  [verified, Farming Game Hub]. In other words, the timers are short enough that skipping is rarely
  worth it. Supercell "sells convenience" and the game can be finished without paying
  [verified, Deconstructor of Fun 2013].

### 1.8 Social and weekly content

- **Neighbourhoods** (up to 30 players) were added in 2014; the former game lead credited them with
  retention. Neighbours request and donate items [verified, Wikipedia and App Store].
- The **Derby** is a weekly neighbourhood competition: players complete tasks to earn points for the
  team. Official support text says it runs from Tuesday 08:00 UTC to the next Monday 08:00 UTC, and you
  must opt in before it starts [unverified, Supercell support snippet]. A GDC 2025 talk, "Designing the
  Derby", was given by Hay Day's design lead [verified, title only].
- Hay Day ran at about 50-55% DAU/MAU in 2013-2014, i.e. half of monthly players played on a given day
  [verified, Deconstructor of Fun 2013; Koistila 2014].

---

## Part 2. Other games

For each game: the return hook, timer lengths, what happens if you stay away, and social hooks.

### 2.1 FarmVille (Zynga, 2009)

- **Return hook:** crops wither if you do not harvest in time.
- **Timers:** crops from 2 h (raspberries) and 4 h (strawberries) up to 1, 2, 3 and 4 days
  (wheat and corn were 3 days; watermelon 4) [verified, Adam Nash's 2009 crop table].
- **Absence:** withered crops are lost. Sources disagree on how long you have. One guide: half the grow
  time after ripening (a 4 h strawberry starts to wither 6 h after planting) [verified, Gamepressure].
  Another: the crop stays fresh for its grow time, then decays over an equal period [verified, Adam
  Nash]. Another: about 2.5x grow time in total [unverified, SuperCheats]. The fix was paid: an
  "Unwither" sprayer for 30 Farm Cash (3 uses) [verified, Gamepressure] and later an "Unwither Ring"
  sold for a limited time that stopped withering forever on one farm [unverified, AOL headlines].
- **Why the range of timers mattered:** FarmVille's lead described crop timing as an
  "appointment-driven" mechanic fitted to people's schedules; different lengths let each player pick a
  crop that matches their day [unverified, Adweek and AOL snippets of a 2010 interview]. Players did
  this: commenters on Adam Nash's blog picked 24 h crops because they only checked once a day
  [verified].
- **Social:** visiting a friend's farm gave you five daily actions there (fertilise, unwither)
  [unverified, AOL 2011 snippet]. Gifting and neighbour requests drove virality.
- **The cost:** withering is "the strongest form of appointment setting" but feels punitive and gives
  players no real choice once planted [verified, Pollock 2013].

### 2.2 FarmVille 2 (Zynga, 2012)

- **Return hook:** crops still wither; water is a regenerating resource you split between crops, trees
  and wells [verified, Kotaku 2012]. Water refills by one unit every few minutes and can be collected on
  neighbours' farms [unverified, search snippet].
- **Absence:** a careful player came back to withered crops. Over time sessions grew past ten minutes and
  the game became "busywork"; he quit [verified, Kotaku, Sept 2012].
- **Social:** neighbours tend each other's farms; pending neighbour requests piled up and added to the
  chore load [verified, Kotaku].
- **Lesson:** obligations from many sources (water, withering, requests) stack up into guilt. Keep the
  number of "things that need you" small.

### 2.3 Stardew Valley (ConcernedApe, 2016): no real-time clock

- **Return hook:** none tied to the real clock. Time only passes while you play. 10 in-game minutes take
  7 real seconds; a full day (6 am to 2 am) is about **14 minutes** of real time if never paused
  [unverified, Stardew wiki via search]. Menus pause time in single player.
- **Absence:** nothing happens while the game is closed. Inside the game, unwatered crops do not grow but
  do not die; crops out of season die on the first day of the next season [unverified, Stardew wiki
  via search].
- **Daily content (in-game days):** a **Help Wanted** board posts a random request most days; you get the
  current day and the next to finish it, and there is **no penalty** for failing [unverified, wiki].
  **Special Orders** refresh every in-game Monday (pick one of two per week). **Festivals** sit on a fixed
  calendar (Egg Festival Spring 13, Flower Dance Spring 24, and so on) [unverified, wiki].
- **Why it matters for us:** Stardew proves "one more day" works without real time. Its daily rhythm is
  a *session* unit, not a *wall-clock* unit. For a Reddit post, a short in-session "day" could be the
  shape of the first minute (see Part 5).

### 2.4 Animal Crossing: New Horizons (Nintendo, 2020)

- **Return hook:** a real-time clock and a calendar. The day resets at **5 am** local time [unverified,
  Shacknews snippet]. Each day brings new things to find: a money rock, about four fossils (missed ones
  carry over), a message bottle with a recipe, new shop stock, and a special visitor most days
  [verified, Nintendo Life].
- **Turnips (the best daily-price loop):** Daisy Mae sells turnips on **Sundays 5 am-12 pm**. Shops buy
  them Monday-Saturday at a price that changes **twice a day (at 12 pm)**, between 9 and 660 Bells.
  Unsold turnips spoil at 5 am the next Sunday [verified, Nookipedia]. Players compare prices with
  friends and visit each other's islands to sell. One number per half-day creates a week of talk.
- **Long timers:** big changes (house upgrades, new shops) take a real day or two, so players play in
  daily sessions. The team added crafting and terraforming so people who play late at night can still
  change things right away [verified, Game Developer 2020 on Aya Kyogoku's interview].
- **Absence:** weeds spread, cockroaches appear in your house, villagers comment on your absence, but
  there are **no long-term consequences** after a month away [verified via search, Sportskeeda;
  TheGamer]. Returning after a year is described as "overwhelming" tidy-up work [GamesRadar headline].
  Nintendo has emailed lapsed players saying their islands miss them [unverified, TheGamer snippet].
- **Small punishment:** the daily login bonus at Resident Services grows from 50 to 300 Nook Miles over
  seven days and **resets if you miss a day** [unverified, search snippet].
- **Social:** visiting other islands, sharing turnip prices, sending letters and gifts. The designers say
  the real clock makes players feel they share time with each other [unverified, interview snippets].

### 2.5 Neko Atsume (Hit-Point, 2014)

- **Return hook:** "who visited while I was away?" Cats come and go mainly while the app is closed
  [unverified, multiple fan sources]. You set out food and toys, close the app, and come back to see
  which cats came, what they played with, and what they left.
- **Gifts:** cats leave silver or gold fish (the currency) and sometimes collectible **mementos**. You
  can photograph cats into an album [verified, Wikipedia]. A daily password gives a small fish reward
  [verified, TechRadar].
- **Timers:** food empties over hours. Players report the free food lasting about 6-8 hours and premium
  foods about 3 hours [unverified, fan guides and Reddit]. Fancier food brings cats faster and attracts
  rarer cats [verified, Siliconera 2024].
- **Absence:** gentle. If you stop, bowls run dry and cats stop coming. Nothing dies, nothing is lost
  [verified, TechRadar: "cats will stop visiting"; no penalty described anywhere].
- **Social:** almost none in-game; sharing screenshots of rare cats did the work. About 10 million
  downloads by December 2015; won a CEDEC game design award [verified, Wikipedia]. The developer aimed
  for a "look and enjoy" game that needs little skill or time [verified, Wikipedia].
- **Lesson:** a *surprise on return* (an unknown visitor, a gift) is a stronger, kinder hook than a
  deadline.

### 2.6 Viridi (Ice Water Games, 2015)

- **Return hook:** real-time succulents. You water, sing to them, pull weeds; a snail lives in the pot.
  A **free seedling every week** [verified, Wikipedia].
- **Timers:** growth over days and weeks. Players report tending every 2-3 days works fine
  [verified, Steam forum].
- **Absence:** plants get "thirsty". Over-watering can kill them (waterlogged) [verified, Wikipedia].
  Players report plants surviving weeks or even three months of neglect and recovering when watered;
  there is a **vacation mode** that pauses growth [verified, Steam forum, player reports].
- **Design intent:** the team dropped "unlock the next plant" goals because people would play only for
  the next unlock; they wanted people to love the plant they have [verified, Wikipedia].
- **Lesson:** slow real time can be the *point* (calm), as long as absence is forgiven.

### 2.7 Pikmin Bloom (Niantic/Nintendo, 2021)

- **Return hook:** your steps, not the clock. Seedlings need 1,000 / 3,000 / 5,000 / 10,000 steps
  depending on type [verified, Pikmin Wiki].
- **Timed events:** a monthly **Community Day** (reach 10,000 steps that day for a badge). Big Flowers
  bloom for **3 hours** after you plant petals around them. Seedlings grow 1.5x faster during the event
  [verified, official Dec 2025 post].
- **Daily recap:** a "Daily Lookback" animation shows where you walked, where you planted flowers and
  your steps; it plays at 9 pm by default, with a weekly recap on Sundays [unverified, Niantic help
  centre snippet]. One reviewer said the recap became the main draw [unverified].
- **Social:** **weekly challenges** where a small group pools steps toward a shared goal (sources give
  30k/50k/100k targets) [unverified, Pikmin Wiki and news snippets]; calling friends to mushroom battles.
- **Absence:** no penalty. You just progress less.
- **Lesson:** the end-of-day recap ("here is what you did today") is a cheap, delightful closing
  moment. A shared group goal makes a weekly loop social without real-time play.

### 2.8 Tamagotchi (Bandai, 1996)

- **Return hook:** a pet that needs you now. It beeps when it needs food, play, cleaning or medicine;
  you turn the lights off at bedtime [verified, Museum of Play].
- **Timers:** in the first two releases a pet could die in **less than half a day** without care. A
  well-kept pet lived about **12 days** [verified, Wikipedia; Museum of Play].
- **Absence:** death. The original could only be paused through the clock menu; later models added
  pause, then a *paid* babysitting feature [verified, Wikipedia]. Schools in several countries banned it
  in 1997 [verified, Museum of Play].
- **Social:** children compared pets and held funerals. Huge sales (about 40 million by spring 1998)
  [verified, Wikipedia].
- **Lesson:** high-stakes real time creates strong attachment and strong guilt. It works for a toy you
  carry. It does not work for a Reddit post you might not see again for three days.

### 2.9 Clash of Clans and Supercell builder timers

- **Return hook:** builders are busy for hours or days; when they finish, you come back to start the
  next upgrade. Long timers mean the **first session of the day is the most rewarding**; later sessions
  pay less (Adam Telfer, writing about Boom Beach, which works the same way) [verified, Mobile Free to
  Play].
- **Timer lengths:** early buildings take seconds to minutes; late ones take days. After Dec 2023 cuts, a
  Town Hall 15 upgrade still takes 13 d 12 h, and a Clan Castle 10 takes 13 days [verified, Supercell
  blog]. Supercell has cut timers repeatedly (up to 50% for TH2-11 in 2018) [verified, Supercell blog].
- **Absence:** other players can raid you while you are away; shields protect you after a raid
  [general knowledge]. Clash Royale, a sister game, uses chests that unlock in 3, 4, 8 or 24 hours with
  only one unlocking at a time; missing a slot costs an opportunity, not a loss [verified, Jasani 2017].
- **Social:** clans donate troops to each other; donations are a reason to open the game for someone
  else [general knowledge].
- **Lesson:** multi-day timers are for committed players and monetisation. They are wrong for a judge
  playing for three minutes.

### 2.10 Contrast: Townscaper and Unpacking

- **Townscaper** (Oskar Stalberg, 2020): no timers, no goals, no score. The designer calls it a toy
  and argues that scores make people play to the score [unverified, search snippets of PC Gamer and
  Yahoo interviews]. You return because it is soothing, not because something is waiting.
- **Unpacking** (Witch Beam, 2021): eight finite levels named for years in one person's life; no timer,
  no failure; the story is told through the objects you unpack [verified, Wikipedia]. You return to
  finish the story, then you are done.
- **Lesson:** both prove that a first session can delight with *zero* waiting. The pleasure of placing
  and arranging is enough on its own. Our timers should sit *on top of* a first minute that is already
  fun to touch.

### 2.11 Cow Clicker (Ian Bogost, 2010): the satire

A Facebook game where you click a cow once every **6 hours**, or pay to skip the wait. Bogost built it
to mock FarmVille-style games; it got over 50,000 players anyway, and he ended it with a paid countdown
"Cowpocalypse" in 2011 [verified, Wikipedia]. It is the clearest picture of a timer with nothing behind
it. If our return loop could be described as "come back and tap the cow", it is not good enough.

---

## Part 3. What design writing says

### 3.1 Timer tiers and session length

- **Deconstructor of Fun on SimCity BuildIt (2015):** three tiers [verified].
  - **Short, under 3 minutes:** lets the player run several rounds in one session.
  - **Medium, 10-30 minutes:** brings the player back several times a day.
  - **Long, over 2 hours:** brings the player back the next day, and pushes upgrades.
  - Early sessions are long and use short timers; timers lengthen with level; eventually less than one
    full loop fits in a session.
- **Adam Telfer, "Flexible Sessions" (Mobile Free to Play, 2014):** energy systems end sessions abruptly
  and feel arbitrary. Better: let players come back whenever they like, but make each extra session worth
  a bit less. A ~2-minute session should already feel rewarding; a ~6-minute one adds value more slowly.
  Make the first session of the day the best one [verified].
- **Adam Telfer, "3 Tips for Better Pacing" (2015)** [verified]:
  1. Prefer **natural cycles** (daily, weekly, monthly) over arbitrary hour timers. It is easier to come
     back "once a day" than "in exactly 8 hours".
  2. **Show time through animation** instead of a countdown. His example is Hay Day's traders, who leave
     after a deal and come back later, so the wait feels like part of the world.
  3. Sometimes **raise the cost instead of adding a wait** (Fallout Shelter removed build timers).
  - And a baseline rule: a timer must make sense in the theme (a lab test takes time; a random action
    timer does not).
- **Pete Koistila on Hay Day (Game Developer, 2014):** production timers ("milk is ready") are what bring
  players back; storage limits and limited-time offers add pressure [verified].

### 3.2 Appointments: forced vs chosen

- **Tejas Jasani (Game Developer, 2017):** two kinds of appointment. **Forced** (come back in time or
  lose something: FarmVille, Tamagotchi) and **chosen** (the player picks when to return, e.g. by
  picking a crop length). Loss-based appointments work through loss aversion and fear of missing out
  [verified].
- **Yu-kai Chou** separates fixed calendar moments (the same time for everyone) from per-player
  countdowns [unverified, search snippet]. Calendar moments are what make a *community* show up together.
- **Greg Pollock, "Beyond Wither" (Game Developer, 2013):** withering is the strongest appointment, but
  punitive, and it trains habit, not skill. Hay Day shows you can drop it. He suggests making return
  timing a system the player can understand and play with (his analogy is muscle recovery after
  training) [verified].

### 3.3 Coming back to something (offline progress)

- Idle game designers treat the return as a celebration: progress made while you were away creates a
  "welcome back" moment, and the longer you were away the bigger the reason to return
  [unverified, snippets of Anthony Pecorella's GDC 2016 talk "Idle Chatter" and idle-game devlogs].
- A counterpoint from players: a giant pile of rewards on return can feel hollow because you did not
  earn it [unverified, forum snippet]. Keep the return reward *interesting* (who came, what they left,
  what changed) rather than *large*.

### 3.4 Criticism: dark patterns

- **Zagal, Bjork and Lewis, "Dark Patterns in the Design of Games" (FDG 2013)** list "playing by
  appointment" and grinding as **temporal** dark patterns, alongside monetary ones (pay to skip) and
  social ones (social pyramid schemes) [verified, as summarised in Deterding et al. 2020].
- **Deterding, Stenros and Montola, "Against Dark Game Design Patterns" (DiGRA 2020)** argue the label is
  incoherent and biased against casual and social games; but they keep the useful questions: is the
  design transparent, and does it leave players with regret? [verified, read the paper].
- **Ian Bogost's Cow Clicker** (above) and the Kotaku FarmVille 2 farewell (above) show what players
  resent: timers with no choice behind them, many small obligations, and paying to remove a wait that
  was put there to be paid for.
- **Supercell's counter-example:** Hay Day sells convenience but never takes things away; nothing bad
  happens [verified].

### 3.5 What makes waiting feel good vs bad (synthesis)

Waiting feels **good** when:
- You chose it (you picked the long crop; you sent the truck).
- You can see it happening in the world (crop grows in stages, truck drives off the edge of the map).
- Something unknown is waiting at the end (who visited, what the truck brought back, today's price).
- It lines up with your day ("ready tomorrow morning", "ready after lunch"), not a random 7 h 13 min.
- There is always something else to do in the meantime (Hay Day's wheat).
- Being late costs nothing, or almost nothing.
- Other people are waiting for the same moment (tomorrow's prices, the weekly fair result).

Waiting feels **bad** when:
- It appears in the first minutes before you have done anything fun.
- It blocks the only thing you can do (energy wall).
- Missing it destroys your work (withering, dead pet).
- The timer is arbitrary or unexplained.
- The fix is to pay.
- Many small timers each want you at different moments (FarmVille 2's busywork).
- Coming back shows you a mess and a guilt message (weeds and cockroaches after a long break).

---

## Part 4. Daily, weekly and limited-time content in farm and cozy games

| Game | Daily | Weekly | Seasonal / limited |
|---|---|---|---|
| Hay Day | Order board always refreshing; newspaper; boat about once a day [unverified timing] | Derby (Tue-Mon, team points) [unverified dates] | Themed events in updates (Halloween, anniversary) [verified, App Store notes] |
| Animal Crossing NH | Fossils, money rock, bottle recipe, shop stock, special visitor; turnip price twice a day; Nook Miles+ tasks; login streak [mostly verified] | Daisy Mae on Sundays; turnips spoil weekly [verified] | Monthly bugs/fish; holiday events [general] |
| Stardew Valley | Help Wanted request (2 days, no penalty) [unverified] | Special Orders every Monday [unverified] | Festivals on a calendar, about 2-4 per season [unverified] |
| Pikmin Bloom | Daily Lookback recap [unverified] | Group step challenge [unverified] | Monthly Community Day; Big Flowers for 3 h [verified] |
| Neko Atsume | Daily password reward [verified] | - | Seasonal goods [general] |
| Disney Dreamlight Valley | Daily duties [unverified] | Star Path routine duties unlock every Wednesday [unverified, official post snippet] | Season pass ("Star Path") [unverified] |

Patterns worth taking:
- **One shared number that changes on a schedule** (turnip price) gives people something to talk about.
- **A daily request with no penalty for failing** (Stardew) keeps daily content kind.
- **A weekly team goal** (Hay Day Derby, Pikmin group steps) turns solo play into community play.
- **A limited-time bloom** (Pikmin Big Flowers, 3 h) creates a reason to come back *today* without
  punishing tomorrow.
- **A daily recap** (Pikmin) closes the day with a nice moment.

---

## Part 5. Takeaways for a farm game in a Reddit post

### 5.1 Constraints recap

- Each judge opens once, alone, for a few minutes. First two minutes must be fun with no waiting.
- No push notifications. (The app's `node_modules` contains `@devvit/notifications`, but its README
  marks it experimental and not for production. Assume we cannot use it.) **The daily post in the feed
  is our notification.** The existing app already has a scheduler task `daily-posts` that runs at
  **00:05 UTC** every day (`arcade/devvit.json`). That is the natural "new day" for the farm.
- Async only. Other players' actions show up later, never live.
- The project brief says never post or comment automatically on behalf of a player. Comments come only
  from a clearly labelled button.

### 5.2 Timer ladder recommendation

| Action | Suggested real time | Why |
|---|---|---|
| Tap to plant / harvest / load | instant, with a 0.3-0.6 s animation | Responsiveness is polish; the judge must feel every tap. |
| First crop ever (pre-planted "welcome" field) | already ripe when you open | Hay Day-style: first action is harvest, not wait. |
| Starter crop (e.g. radish) | **15-30 s** | Lets a judge do plant, wait, harvest two or three times in the first minute. Hay Day's 2 min wheat is too slow for our judge. |
| Second crop (e.g. carrot) | **60-90 s** | Grows while the player fills the first order; teaches "do something else while you wait". |
| First truck trip (session one only) | **30-45 s round trip**, shown driving away and back | Teaches the truck loop inside the first session; returns with coins and a surprise (letter, seed packet, visitor). |
| Medium crop | **10-20 min** | Deconstructor of Fun's medium tier. For players who keep the post open or come back after a break. |
| Normal truck trip (after first session) | **1-2 h** | "Back after lunch". Truck brings back the community's daily result or a gift. |
| Long crop | **3-4 h** | Morning to afternoon. Matches Hay Day pumpkin/chili range. |
| Overnight crop / overnight truck | **ready at the next daily reset (00:05 UTC)**, not a fixed 8 h | Telfer: "once a day" is easier than "in exactly 8 hours". Lines up with the new daily post, so the return reason and the notification arrive together. Label it with the player's local time ("ready about 4:05 pm"). |
| Daily community order | **24 h, resets at 00:05 UTC** with the daily post | One shared order everyone ships to; progress bar fills with the whole subreddit's deliveries. |
| Daily market price ("crop of the day") | **changes once (or twice) a day** | Animal Crossing turnip idea; gives the comments something to discuss. |
| Limited-time bloom / special seed | **available for 3 h to 3 days** | Pikmin Big Flower idea; a reason to come back today, no loss if you miss it. |
| Weekly fair / festival | **7 days**, result revealed in the next week's first post | Hay Day Derby / Pikmin group steps; community goal, results become a post. |
| Discard an order | **wait 2-5 min** for a replacement | Hay Day uses 6-30 min; we need a small cost but not a wall. |
| Ripe crop left unharvested | **waits forever, no wither** | Hay Day. A Reddit player may not see the post again for days. |

Rules for the ladder:
- **Always keep a short crop available**, even at high levels (Hay Day's wheat rule).
- **Let the player choose the length** of what they start (crop types, truck routes). Chosen
  appointments, not forced ones.
- **Everything has a visible stage**, not only a number: seed, sprout, leafy, ripe; truck leaves the
  screen and returns from the other side. Show the number in small type for those who want it.
- **First session shows the long rungs without needing them**: an overnight crop labelled "ready
  tomorrow", the daily community order bar, and yesterday's fair result. The judge sees that the farm
  continues, without waiting.

### 5.3 Absence: gentle, with a small reward for returning

- **No withering, no death, no decay.** A ripe crop waits. A truck that came back waits at the gate with
  its cargo.
- **Make the return a surprise, not a bill.** When you open the post after time away, show a short
  "while you were away" card: which crops ripened, who visited (house characters at first, real
  neighbours later), what the truck brought, how the community order did. Neko Atsume and Pikmin's daily
  recap are the models.
- **Optional "rested" bonus:** a crop left ripe for a while can gain a small cosmetic or bonus (birds
  sitting on it that drop a feather, a "sun-ripened" star). Cap it at one day so absence is never the
  best strategy. (Rested-style bonuses are a common MMO pattern; this suggestion is mine, not sourced.)
- **No streak that resets.** If we show a streak, use "days played" or "best week", not a counter that
  drops to zero. Animal Crossing's login bonus resets; we should not copy that part.

### 5.4 Social and Reddit-native hooks (async, no notifications)

- **Help a neighbour's crop.** Other players who open the same daily post can water one of your crops
  once a day to shave time (e.g. 25%), leaving a small tag ("watered by u/name"). Hay Day's tree revival
  and FarmVille's neighbour actions are the models. You see who helped when you come back.
- **Shared truck / community order.** Everyone loads the same daily truck; it leaves at the daily reset;
  the next day's post shows what the subreddit shipped. Hay Day's boat crates with help requests are
  the model.
- **Roadside stall with a safety net.** If we let players list produce for others, add a Greg-style buyer
  so nothing sits unsold in an empty subreddit.
- **Seed it with house content.** Per the project brief, the empty-subreddit judge needs a living farm:
  house neighbours, a pre-filled community order, a sample fair result. Our own clearly-labelled
  content, never fake players.
- **Comments as the conversation.** A clearly labelled "share my harvest" button that posts a short,
  varied line (what you grew, what you shipped, the crop of the day's price) so the thread compares
  choices, not identical scores.
- **The feed card is the notification.** For returning players the card can show "3 crops ready, truck
  is back" (the app already serves personalised cards for another game). For new players it shows
  today's order and crop of the day.

### 5.5 Server-side timers: how to build them

- **Store absolute times, compute lazily.** Save `plantedAt` and `readyAt` (or `departAt` /
  `returnAt`) in Redis per player. When the player opens the post, the server compares `readyAt` with
  its own `now`. No job per crop is needed.
- **Never trust the device clock.** Animal Crossing players time-travel by changing the console clock;
  Neko Atsume players do the same to stretch food. Send `serverNow` with every response; the client
  shows countdowns from the server offset.
- **Use the scheduler only for shared moments:** the daily rollover (new post, new community order,
  new crop of the day, close yesterday's truck) and the weekly fair result. The existing `daily-posts`
  cron at 00:05 UTC is the right hook.
- **Key daily content by UTC date** (e.g. `farm:day:2026-12-07:order`) so every player sees the same
  daily content; let keys expire after a few weeks.
- **Plan for multi-day absence.** On open, process everything that finished since the last visit in
  one step and build the "while you were away" card from it.
- **Fast-clock first session.** The first-session short timers (15-30 s crops, 30-45 s truck) are just
  short durations on the same server clock. No special judge mode is needed.

### 5.6 A one-minute first session (example script)

1. Open: farm already has a ripe row and a truck waiting with one small order. (0-5 s)
2. Harvest the ripe row with a swipe. (5-10 s)
3. Load the truck; it drives off and will be back in about 40 s. (10-20 s)
4. Plant radishes (20 s crop) in the empty row; watch them sprout. (20-45 s)
5. Harvest; truck returns with coins, a letter from a house neighbour, and a new seed. (45-65 s)
6. Plant the new seed: "ready tomorrow, about 4:05 pm your time". Add your radishes to today's
   community order and see the bar move. (65-90 s)
7. End card: what you grew, today's crop-of-the-day price, the community order bar, a
   "share my harvest" button. (90-120 s)

The judge has finished three loops, seen the truck come and go, contributed to a community goal, and
seen why they would come back tomorrow, all without waiting.

---

## Sources

Hay Day
- Farming Game Hub, Hay Day crop guide (grow times, no rotting): https://www.farmgamehub.com/en/guides/hay-day/crops
- Farming Game Hub, Hay Day beginner guide (bread time, queues, diamonds advice): https://www.farmgamehub.com/en/guides/hay-day/beginner
- Supercell, "Nothing Bad Ever Happens in the Oldest Game at Supercell" (June 2026): https://supercell.com/en/news/nothing-bad-happens-in-hay-day/
- Hay Day on the App Store (crops never die, neighbourhoods, derby): https://apps.apple.com/app/id506627515
- Wikipedia, Hay Day: https://en.wikipedia.org/wiki/Hay_Day
- Deconstructor of Fun, "Behind the Success of Hay Day" (2013): https://www.deconstructoroffun.com/blog//2013/01/behind-success-of-hay-day.html
- Pete Koistila, "Game Monetization Design Analysis of Hay Day" (Game Developer, 2014): https://gamedeveloper.com/business/game-monetization-design-analysis-of-hay-day
- Pocket Gamer, "Hay Day: Who is Greg and what does he do": https://www.pocketgamer.com/hay-day/hay-day-who-is-greg-and-what-does-he-do
- Pocket Gamer, levelling guide (wheat 2 min): https://www.pocketgamer.com/hay-day/hay-day-how-to-gain-experience-and-level-up-quickly/
- Supercell support, Boat Orders (content seen only in search snippet): https://support.supercell.com/hay-day/en/articles/boat-orders-3.html
- Supercell support, About the Derby (search snippet only): https://support.supercell.com/hay-day/en/articles/about-the-derby.html
- Hay Day Fandom wiki pages (blocked to automated reading; used via search snippets only): https://hayday.fandom.com/wiki/Crops_List , https://hayday.fandom.com/wiki/Boat , https://hayday.fandom.com/wiki/Daily_Dirt
- GameSkinny, how to revive trees (search snippet): https://www.gameskinny.com/tips/hay-day-guide-how-to-revive-trees/
- TV Tropes, Hay Day (boat timings, search snippet): https://tvtropes.org/pmwiki/pmwiki.php/VideoGame/HayDay
- Supercell GDC 2025 page ("Designing the Derby" talk title): https://supercell.com/en/news/gdc-2025

FarmVille and FarmVille 2
- Adam Nash, "FarmVille Economics: Risk-Adjusted Crop Profitability" (2009): https://adamnash.blog/2009/09/21/farmville-economics-risk-adjusted-crop-profitability/
- Gamepressure, FarmVille withered crops: https://www.gamepressure.com/farmville/guide/z228dd
- AOL/Joystiq, Mark Skaggs on time-based gameplay (2010; page no longer loads): https://www.aol.com/2010/06/01/farmville-vp-of-product-development-mark-skaggs-on-time-based-ga/
- Adweek, "What Publishers Can Learn from FarmVille Players": https://www.adweek.com/performance-marketing/what-publishers-can-learn-from-farmville-players/
- Kotaku, "Goodbye FarmVille 2" (Sept 2012): https://kotaku.com/goodbye-farmville-2-its-been-fun-but-ive-had-enough-5945953

Stardew Valley
- Stardew wiki, Day Cycle / Time: https://stardewvalleywiki.com/Day_Cycle , https://stardewvalleywiki.com/Time
- Stardew wiki, Crop: https://stardewvalleywiki.com/Crop
- Stardew wiki, Help Wanted and Special Orders: https://stardewvalleywiki.com/Help_Wanted , https://stardewvalleywiki.com/Special_Orders
- Stardew wiki, Festivals: https://stardewvalleywiki.com/Festivals

Animal Crossing
- Nookipedia, Turnips (New Horizons): https://nookipedia.com/wiki/Item:Turnips_(New_Horizons)
- Nintendo Life, ACNH daily tasks: https://www.nintendolife.com/guides/animal-crossing-new-horizons-daily-tasks-10-reasons-to-check-in-on-your-island-every-day
- Game Developer, Kyogoku on instant change in a real-time game (2020): https://gamedeveloper.com/design/why-nintendo-s-new-i-animal-crossing-i-features-allow-instant-change-in-the-real-time-game
- Sportskeeda, not playing ACNH for a month: https://sportskeeda.com/esports/what-happens-play-animal-crossing-new-horizons-month
- TheGamer, Nintendo hiatus email: https://www.thegamer.com/nintendo-animal-crossing-new-horizons-hiatus-guilt-trip-email/
- GamesRadar, returning after a year: https://www.gamesradar.com/returning-to-animal-crossing-new-horizons-after-a-year-away-is-overwhelming
- Shacknews, ACNH daily reset time: https://shacknews.com/article/117115/daily-reset-time-animal-crossing-new-horizons

Neko Atsume, Viridi, Pikmin Bloom, Tamagotchi
- Wikipedia, Neko Atsume: https://en.wikipedia.org/wiki/Neko_Atsume
- TechRadar, Neko Atsume tips: https://www.techradar.com/how-to/gaming/neko-atsume-tips-and-tricks-1318716
- Siliconera, Neko Atsume 2 foods (2024): https://www.siliconera.com/how-does-each-kind-of-neko-atsume-2-food-work/
- Wikipedia, Viridi: https://en.wikipedia.org/wiki/Viridi
- Steam discussion, Viridi plant care: https://steamcommunity.com/app/375950/discussions/0/1699416432433154988
- Pikmin Wiki, Seedling: https://www.pikminwiki.com/Seedling
- Pikmin Bloom, December 2025 Community Day: https://pikminbloom.com/news/dec25-communityday
- Pikmin Wiki, Weekly challenge: https://www.pikminwiki.com/Weekly_challenge
- Niantic help, Daily Lookback: https://niantic.helpshift.com/hc/en/23-pikmin-bloom/faq/2859-daily-lookback
- Wikipedia, Tamagotchi: https://en.wikipedia.org/wiki/Tamagotchi
- The Strong Museum of Play, Tamagotchi: https://www.museumofplay.org/games/tamagotchi/

Clash of Clans / Supercell
- Supercell, building upgrade and hero regeneration times reworked (2018): https://supercell.com/en/games/clashofclans/blog/news/building-upgrade-hero-regeneration-times-reworked
- Supercell, cost and time reductions (Dec 2023): https://supercell.com/en/games/clashofclans/blog/news/cost-and-time-reductions-december-2023/

Townscaper, Unpacking, Cow Clicker
- PC Gamer, Townscaper's "radically casual" design: https://pcgamer.com/townscapers-developer-on-how-its-radically-casual-design-is-inspiring-a-new-wave-of-low-stress-builders-to-adapt-the-blueprint
- Wikipedia, Unpacking: https://en.wikipedia.org/wiki/Unpacking_(video_game)
- Wikipedia, Cow Clicker: https://en.wikipedia.org/wiki/Cow_Clicker

Design writing
- Deconstructor of Fun, SimCity BuildIt analysis (timer tiers, 2015): https://www.deconstructoroffun.com/blog//2015/02/simcity-buildit-nice-town-but-would-you.html
- Adam Telfer, "Mobile Session Design: Flexible Sessions" (2014): https://mobilefreetoplay.com/mobile-session-design-flexible-sessions-2/
- Adam Telfer, "3 Tips for Better Pacing" (2015): https://mobilefreetoplay.com/3-tips-for-better-pacing-in-mobile-games/
- Greg Pollock, "Beyond Wither: Supercompensation in Games" (Game Developer, 2013): https://gamedeveloper.com/design/beyond-wither-supercompensation-in-games
- Tejas Jasani, "How big games use appointment mechanics" (Game Developer, 2017): https://gamedeveloper.com/design/how-big-games-use-appointment-mechanics-to-get-gamers-keep-coming-back
- Yu-kai Chou, appointment dynamics (search snippet): https://yukaichou.com/advanced-gamification/exploring-appointment-dynamics-a-key-tool-in-gamification/
- Zagal, Bjork, Lewis, "Dark Patterns in the Design of Games" (FDG 2013): http://www.fdg2013.org/program/papers/paper06_zagal_etal.pdf
- Deterding, Stenros, Montola, "Against 'Dark Game Design Patterns'" (DiGRA 2020): https://eprints.whiterose.ac.uk/156460/1/DiGRA_2020_paper_189.pdf
- Anthony Pecorella, "Idle Chatter" (GDC 2016 slides; search snippet only): https://www.slideshare.net/slideshow/idle-chatter-gdc-2016-59734260/59734260

Project files
- `arcade/devvit.json` (scheduler task `daily-posts`, cron `5 0 * * *`)
- `arcade/node_modules/@devvit/notifications/README.md` (marked experimental)
- `docs/BRIEF.md` (judging criteria, lone-judge rule, no automatic posting)

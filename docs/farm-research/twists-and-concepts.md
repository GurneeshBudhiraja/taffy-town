# Farm game research: twists that give a farm game its own identity, and 12 original concepts

Written 2026-12-06 for the Reddit "Game of the Day" hackathon (deadline 8 Dec 2026, 6 pm Pacific).

The team wants a farm game with these parts:
- crops that take real time to grow
- trucks that leave and come back on timers
- a daily challenge
- something the whole Reddit community does together

It must not read as a clone. Reddit said it does not want common ideas or clones, and that a riff on a known genre must be "extremely unique" (see `docs/BRIEF.md`).

**How to read this file.** Part 1 lists the past Reddit farm entries we must not repeat. Part 2 covers games and toys: what each one is, the twist that makes it different, and how that twist could fit our parts. Part 3 does the same for real farming practices. Part 4 lists the patterns that repeat across Parts 2 and 3. Part 5 has 12 original concepts. Part 6 gives a shortlist and the risks.

**Labels.** "(unverified)" means I could not confirm a claim from a source in this pass. "(general knowledge)" means a well-known fact that I did not re-check here.

---

## 1. What has already been done on Reddit (avoid these shapes)

| Past entry | What it was | What we must not repeat |
|---|---|---|
| **The Grove** (Devpost) | One shared, persistent garden inside a single Reddit post. Every tap adds to one shared growth counter, and the garden moves through growth stages as the community acts together. | One shared thing that grows because people tap it. |
| **Gardly** (Devpost) | A daily garden game built with Devvit Web, with plays, leaderboards and streaks in Redis and a scheduled daily post. I could not read the project page (HTTP 403), so the details of its puzzle are **unverified**. | A daily garden-layout puzzle with a streak. |
| **Farm Rush** (Devpost) | Several players join the same farm and race to harvest as much corn as they can in 60 seconds. | A short harvest race. |

**What this means for us.** A tap-to-grow shared plant, a daily plot puzzle on its own, and a timed harvest race are all used up. Our twist has to come from somewhere else:
- **What** we grow: grafts, seed lineages, colour or pictures, fungi, bees.
- **Where** it grows: on a moving truck, in a shipping case, in the sea.
- **How** players affect each other: seeds passed from player to player, neighbours in a shared allotment, a falling-price auction, notes left for the next grower.

---

## 2. Games and toys: what each is, its twist, and how it could fit our parts

"How it fits" always means: real-time growth, trucks on timers, a daily challenge, and the whole Reddit community.

### Real-time and "come back later" games

- **Viridi**
  - What it is: a free succulent-pot sim (2015). The plants keep growing in real time while the game is closed.
  - Twist: a very small scope (one pot) and slow time. You are meant to check in briefly, not play for long.
  - How it fits: proof that "a little to look at, often" works. A plant that changed since your last visit is reason enough to come back. Pair it with a truck schedule so each visit has a purpose.

- **Neko Atsume**
  - What it is: you put out food and toys. Cats visit only while the app is closed, and they leave fish (the currency) as gifts.
  - Twist: the important thing happens **while you are away**. Opening the app is a reveal.
  - How it fits: a truck that comes back with a surprise is the same pleasure. Use "what came back on the truck" as the reveal moment. Neko Atsume 2 also lets you visit other players' yards.

- **Cozy Grove** (Spry Fox)
  - What it is: a game synced to the real-world clock. Each real day releases about 30–60 minutes of new quests (store page), or 20–40 minutes a day (Spry Fox's own figure). When you are told to come back tomorrow, that means the real tomorrow.
  - Twist: a hard daily gate, designed as a daily ritual.
  - How it fits: shows the right shape for a daily dose. Ours must be much shorter (1–5 minutes, per Reddit).

- **Rusty's Retirement**
  - What it is: an idle farm that sits in a strip along the bottom of your desktop while you do other work. It has a "Focus Mode" that slows crop production. About 200,000 sales were reported.
  - Twist: the farm lives **beside your other activity**.
  - How it fits: a Reddit feed card is the same kind of "beside your other activity" surface. The inline card could show live progress (the truck is 3 h out, the beans are 70% grown) without trapping scroll.

- **Farm Together**
  - What it is: farm time moves on even when you are offline. You visit friends' farms, but a player-written note says both people must be online for this (that detail is **unverified** officially).
  - Twist: shared farms plus offline growth.
  - How it fits: a warning. Anything that needs two people online at once is wrong for Reddit. Keep every interaction asynchronous.

- **Plant Daddy** (browser)
  - What it is: a relaxed houseplant game. Plants grow in real time: you water them, buy furniture, close the tab and come back. It was inspired by Neko Atsume.
  - Twist: idle play plus decorating a room.
  - How it fits: proof that a small browser game with real-time growth works. Whether it has propagation from cuttings is **unverified**.

- **Plants vs. Zombies – Zen Garden**
  - What it is: a side mode where plants need water and fertiliser on real-time timers. Ignoring them costs nothing. Stinky the snail collects coins for you.
  - Twist: a calm real-time care mode inside an action game, with nothing to punish you.
  - How it fits: "no punishment for leaving" is the right tone for a daily Reddit game.

- **Kinder World** (Lumi Interactive)
  - What it is: a houseplant game where you care for plants by doing two-minute wellbeing activities. Plants do not die if forgotten. Players share kind messages and plant cuttings, and the choices of all players feed a shared **Community Tree**.
  - Twist: care is the input, and there is a shared community plant.
  - How it fits: the "send a cutting to another player" mechanic is a strong asynchronous gift. The shared Community Tree is close to The Grove, so avoid that half.

### Puzzle and placement hybrids

- **Botany Manor**
  - What it is: a puzzle game set in a Victorian manor. Each magical plant blooms only under the right conditions (light, temperature and so on), and you learn those conditions from notes, newspaper clippings and adverts found around the house.
  - Twist: farming as **deduction**. Growing is the test of your answer.
  - How it fits: a daily "mystery seed" with clues. The real-time growth *is* the reveal of whether you were right, and previous growers can leave clues for the next.

- **Strange Horticulture**
  - What it is: you run an occult plant shop and identify plants from customers' descriptions using an incomplete plant book. A correct identification unlocks more pages.
  - Twist: plant identification as a detective game.
  - How it fits: an identification step at the truck ("this buyer wants the plant that smells of aniseed and has serrated leaves") gives each delivery a small puzzle.

- **Islanders** (Grizzly Games)
  - What it is: each building scores points from what is near it. For example, a lumber mill gains points near trees and loses them near other lumber mills. Once placed, a building cannot be moved, and points unlock more buildings.
  - Twist: scoring by adjacency, with permanent placement.
  - How it fits: companion planting is the same as adjacency scoring. Making placement permanent makes each real-time planting decision matter.

- **Dorfromantik**
  - What it is: hexagonal tiles whose edges must match. Quests ("connect 25 houses") pay you more tiles, and a tile that matches on all six sides gives a bonus tile.
  - Twist: quests are your income, so planning and the stack of tiles you have left are linked.
  - How it fits: quests given at the truck stop could pay in seeds.

- **Townscaper** (Oskar Stålberg)
  - What it is: a "toy, not a game", with no goal. You click, and an algorithm decides the shape and detail of the buildings. Whether it uses wave function collapse exactly is not confirmed by the sources I found.
  - Twist: the player makes a tiny input and the system answers with a rich result.
  - How it fits: a useful idea for the first minute. One tap to plant should produce a lovely, detailed reaction.

- **A Little to the Left**
  - What it is: a tidying puzzle game with a **Daily Tidy**: a new puzzle each day that is a variation on a favourite puzzle type, with badges at cumulative milestones (for example 365 cleans, not in a row).
  - Twist: badges reward the total number of days played, not streaks, so missing a day does not hurt.
  - How it fits: use cumulative milestones rather than a streak that breaks. This is kinder for a game with real-time growth.

- **Unpacking**
  - What it is: you unpack about 1,000 household items. The story of a person's life comes only from their belongings; there is no dialogue.
  - Twist: storytelling through the environment.
  - How it fits: a crate that comes back on the truck could tell a tiny story about who received it, with no wall of text.

- **Stacklands** (Sokpop)
  - What it is: a village builder where you stack cards on each other (a villager on a berry bush makes berries). At the end of each "Moon", villagers must eat.
  - Twist: everything is a card, and timers drive the pace.
  - How it fits: a compact interface for "put a worker on a field, wait for the timer".

- **Cultist Simulator**
  - What it is: you drop cards into "verb" slots (Work, Dream, Study) and wait for a timer to finish. Some cards decay on their own timers. You learn the rules by experimenting.
  - Twist: **the timers are the gameplay**. What you commit, and when, is the decision.
  - How it fits: a truck is a verb slot. You load it, it leaves, and the result comes back later. Making the load locked while the truck is away makes the decision matter.

- **Potion Craft**
  - What it is: each ingredient moves your brew a fixed direction and distance on a map, and you steer toward an effect.
  - Twist: crafting made spatial.
  - How it fits: crossing plants could move a seed across a "trait map" (sweeter, bigger, frost-hardy) instead of using a recipe table.

### Life-sim farms with a strong theme

- **Ooblets**
  - What it is: a farming life sim where you win creature seeds in card-based **dance-offs**, not fights. You grow the creatures (ooblets) from those seeds on your farm.
  - Twist: farming crossed with creature collecting, and silliness instead of combat.
  - How it fits: shows that "the crop is a character" gives a farm game a strong identity.

- **Moonstone Island**
  - What it is: farming, creature collecting and card battles. You use certain crops to tame spirits, and each spirit brings its own deck.
  - Twist: crops feed a deckbuilder.
  - How it fits: crops can have a use other than selling (here, taming).

- **Wylde Flowers**
  - What it is: a farming sim about a witch on an island, with more than 18 hours of voice acting and magic over weather and seasons.
  - Twist: a heavy story with a voiced cast.
  - How it fits: out of scope for us, apart from a light week-long story.

- **Littlewood**
  - What it is: a town builder that starts after the hero has already defeated the Dark Wizard.
  - Twist: "after the adventure" as the premise.
  - How it fits: a framing idea. For example, "after the harvest festival" or "after the farm was sold".

- **Garden Paws**
  - What it is: you take over your grandparents' farm and stock a shop with more than 1,000 items.
  - How it fits: no strong twist to borrow. Whether the shop sells while you are away is **unverified**.

- **Garden Story**
  - What it is: an action RPG where you play Concord, a grape, defending the Grove from "the Rot". Reviews were mixed: good visuals, slow combat.
  - Twist: the crop is the hero.
  - How it fits: a framing idea only.

- **Spiritfarer**
  - What it is: a game about ferrying spirits. Your garden is a building **on the boat** and keeps growing while the ship sails between places.
  - Twist: a farm on a moving vehicle.
  - How it fits: directly relevant to "trucks". The vehicle itself can be the field.

- **Slime Rancher**
  - What it is: slimes eat produce and make "plorts", which you sell. Plort prices change from day to day, and selling a lot of one kind pushes its price down.
  - Twist: a market where your own sales lower the price.
  - How it fits: when all of Reddit sells into one market, everyone's sales lower everyone's price. That gives an asynchronous shared economy where you never meet the other players.

- **Atomicrops**
  - What it is: a twin-stick bullet-hell roguelite. You farm by day, defend by night, and crops are your money during a run.
  - Twist: farming mixed with action.
  - How it fits: out of tone for us.

- **Grow: Song of the Evertree**
  - What it is: you make "World Seeds" through alchemy and grow whole worlds from them. Some seeds contain surprises.
  - Twist: the seed is a recipe for a whole world.
  - How it fits: the daily seed could be a small world.

- **Equilinox**
  - What it is: a nature sim where a species evolves into a new one after enough time, if conditions are met (its size, colour, what is near it).
  - Twist: growing as evolution, gated by conditions plus time.
  - How it fits: shows "conditions plus waiting = transformation", which is good for real-time growth.

- **APICO**
  - What it is: a beekeeping game where you cross-breed bees to find more than 45 species (Steam's figure).
  - Twist: breeding as discovery.
  - How it fits: crossing as a shared discovery hunt for the whole community.

- **Bonsai (2016) and Tree.Bonsai**
  - What it is: real-time tree growth that you shape by pruning. Bonsai (2016) grows trees with an L-system (a rule-based way of drawing branching plants) that follows the growth patterns of real species.
  - Twist: subtraction (cutting) is the creative act.
  - How it fits: pruning or grafting a shared tree.

- **Grow Home** (Ubisoft)
  - What it is: you climb and steer a giant "Star Plant" toward floating energy rocks until it reaches your ship.
  - Twist: you steer the growth itself.
  - How it fits: steering where a vine or root grows next.

- **Harvest Moon / Story of Seasons, Rune Factory, SimFarm** (general knowledge, partly checked)
  - SimFarm (Maxis, 1993) gives each crop its own maturity cycle, water and temperature needs, and pest resistance, with droughts, tornadoes and pests as disasters.
  - Twist: the founding farm-sim genre.
  - How it fits: nothing new to borrow. Use them only as a list of things we must not look like.

- **Mushroom foraging games** (Shrommzzz, Morels: The Hunt 2, Forager's Finds, The Mushroom Journal)
  - What they are: mostly calm walking, collecting and photographing. Shrommzzz has you plant spores on islands to unlock combinations. Few of them make identification the core of the game.
  - How it fits: fungi and mycelium networks are mostly unused as a *farming* theme. An opening.

- **Games about farming on a train or vehicle** (Solar Rail, Agriculture Express, Vibe Train, Transit Gardener, Subhelianthus, Oxygen Train)
  - Small itch.io and Steam games. Solar Rail is an idle game about a solar-punk train with greenhouses on top that sells crops at towns along its route. Agriculture Express (a Ludum Dare entry) grows crops in train carriages.
  - How it fits: the theme exists, but only as small jam or idle games. A Reddit version would need its own hook, such as a shared route and a shared market.

### Delivery, orders and asynchronous social play

- **Mini Motorways**
  - What it is: you draw roads between houses and destinations as the city grows. Traffic always takes the quickest route, and you can redraw roads at any time.
  - Twist: routing under growing pressure.
  - How it fits: a light idea for planning truck routes. Do not copy it.

- **Death Stranding**
  - What it is: asynchronous multiplayer. Structures, signs and dropped cargo from other players appear in your world, and they receive "Likes" when you use them. You never share a session.
  - Twist: helping strangers you never meet.
  - How it fits: **the best model for us.** For example, a bridge, a seed or a note left by one player helps the next player, who thanks them.

- **Overcooked**
  - What it is: orders arrive in a queue and each one has a visible timer. The developers replaced lives with a timer.
  - Twist: chaos and teamwork.
  - How it fits: shows how to make timers easy to read. A visible order ticket for each truck works well.

- **Terra Nil**
  - What it is: a "reverse city builder". You turn a wasteland into a healthy ecosystem, then recycle all your machines and leave no trace.
  - Twist: the goal is to remove yourself.
  - How it fits: an ending ritual. At week's end the farm could be "returned".

- **Bee Simulator** (general knowledge, not re-checked)
  - What it is: you play a single bee exploring a park.
  - How it fits: mostly a theme reference. Real bee behaviour (Part 3) is more useful.

---

## 3. Real farming practices that could become mechanics

Each row says what the practice really is and the game mechanic it could become.

| Real thing | What it is (checked) | Mechanic it could become |
|---|---|---|
| **Three Sisters (companion planting)** | Corn holds up climbing pole beans. The beans fix nitrogen, which feeds the corn and squash. Squash leaves shade the soil and hold in water. Planting order matters (corn first). | Adjacency and order rules: a plant only gets its bonus if its partner was planted *earlier* in real time. |
| **Seed saving: open-pollinated vs F1 hybrid** | Seed from an F1 hybrid does not grow true: the next generation shows a wide mix of traits. Squash planted near other varieties of the same species cross-pollinates and gives off-types. Heirlooms must be open-pollinated and grow true. | A cross gives a surprise. Saved seed can drift, and keeping a pure line means keeping it apart from others. Lineage becomes a resource. |
| **Seed libraries** | People borrow seeds, grow them, and return seed saved from their harvest. Returns are encouraged but rarely required, and the collection depends on them. | Players borrow a seed another player saved, and return their own. The library's catalogue is player-made content. |
| **Giant pumpkin weigh-offs** | Nearly every record pumpkin descends from Dill's Atlantic Giant. Growers track family trees back to the 1980s, and champion seed sells at auction. In 2025 a 2,346 lb pumpkin won at Half Moon Bay. | A weekly weigh-off, with a family tree of whose seed came from whose. |
| **Tree of 40 Fruit** (Sam Van Aken) | One tree carrying grafts of many stone-fruit varieties. The grafts must survive a winter, and the fruit ripens one variety after another from July to October. It takes years. | One shared tree where each player adds a graft. The tree's ripening calendar is the puzzle. |
| **Rice paddy art** (Inakadate, since 1993) | Pictures planted with coloured rice varieties (no dye). The picture only appears as the rice grows. It is designed in CAD and mapped onto the field. | You plant colours "blind", while all the seedlings are still green. The picture appears as real time passes. |
| **Wardian case** (1840s) | A sealed glass case that let live plants survive long sea voyages. Before it, a London nurseryman estimated he lost 19 of every 20 plants. Robert Fortune used the cases to move more than 20,000 tea plants from China to India. Kew Gardens used them until 1962. | Plants grow **during transit**. How you pack the case decides what arrives alive. |
| **Dutch flower auction clock** (Aalsmeer) | A descending-price auction: the price falls until a buyer stops the clock, with a sale every few seconds. The physical clocks have mostly been replaced by an electronic version. | A daily falling-price sale: sell early for a sure price, or wait for more blooms while the price falls. Everyone shares the same clock. |
| **CSA boxes** (community-supported agriculture) | Members prepay for the season and share the farm's risk. The weekly box is a surprise because it follows what nature produced. | A mystery box from a stranger's farm, and you cook or build something from it. |
| **Honeybee waggle dance** | Foragers report direction (as an angle relative to the sun) and distance (by how long the waggle lasts) to flowers. Caveats: newer research says the dance encodes the distance the bee *thinks* it flew, and many followers go back to places they already knew. | Players encode a location as a dance for others to decode. The pollination timer decides your yield. |
| **Allotments** (UK) | Average waits of about 3 years (Greenpeace 2023 data), and up to 15 years in Islington. Plots sit side by side and neighbours share the site. | A plot in a shared allotment, where your neighbours' plants affect yours. |
| **Regenerative ocean farming** (GreenWave) | A "3D" farm: kelp on vertical lines, with mussels and other shellfish below. No feed or fertiliser is needed, because the shellfish filter the water. | Grow by depth instead of on a flat grid. The boat leaves at real tide times. |
| **Space farming** (NASA Veggie) | Red romaine lettuce grown on the ISS under LEDs for 33 days and eaten by the crew in August 2015. | A resupply capsule on a timer. Mostly a reskin; weak twist. |
| **Crop rotation, frost dates, weeds, seasons** (general knowledge) | Planting the same family in the same place again depletes the soil. A first frost ends tender crops. Weeds compete. | Good daily "conditions" (tonight's frost, a heatwave), but not a whole identity on their own. |
| **Mycelium networks** (general knowledge, the "wood wide web") | Fungal threads connect plants underground. Mushrooms appear above ground where the network is strong. | Your network grows toward other players' networks, and mushrooms appear where two networks meet. |

---

## 4. Patterns that give a farm game its own identity

These are the patterns that repeat across Parts 2 and 3.

1. **The important thing happens while you are away** (Neko Atsume, Viridi, Cultist Simulator).
   - Coming back is a reveal.
   - The truck's return is our reveal.

2. **Growing is a test of a guess** (Botany Manor, Equilinox, paddy art).
   - You commit first, and time tells you whether you were right.
   - This turns waiting into suspense instead of a chore.

3. **Commitment locks something** (Islanders' permanent placement, Cultist's locked cards).
   - Once planted or loaded, you cannot change it.
   - This is what makes real time matter.

4. **Other players are present only through what they leave behind** (Death Stranding, seed libraries, Kinder World cuttings).
   - Players leave seeds, notes and grafts, never live sessions.
   - This is how Reddit's asynchronous play wins prizes (see `docs/BRIEF.md`).

5. **A shared market or a shared clock** (Slime Rancher prices, the Dutch auction).
   - Everyone affects one number.
   - The community is visible without anyone needing to coordinate.

6. **Lineage**
   - Seed family trees, as with giant pumpkins.
   - Grafts on one tree, as with the Tree of 40 Fruit.
   - Player-made varieties become tomorrow's content.

7. **Reward the total, not the streak** (A Little to the Left's Daily Tidy).
   - Real-time growth already asks you to come back.
   - Do not punish missed days as well.

8. **The first minute must finish a whole small loop** (our own rule from the brief).
   - Real-time growth fights a lone judge, who may never return after six hours.
   - Every concept below therefore includes a fast first crop (about 30–90 seconds) and a truck that is already on its way back, carrying house content.

---

## 5. Twelve original concepts

Each concept below is our own design. None recreates an existing game.

Every concept assumes the same structure:
- **Clocks.** Real-time growth stored on the server. Truck departures run on the Devvit scheduler at fixed times each day (for example 9:00, 15:00 and 21:00 UTC).
- **First crop.** A short first crop so a judge sees something grow in under a minute.
- **House content.** Content we write ourselves, labelled as ours, never fake players.
- **Optional comment.** A score comment the player chooses to post.

### 1. Heirloom: the Reddit Seed Library

- **Pitch:** Every seed you plant was saved and named by another Redditor. You grow it, cross it, and return a new variety to the library for a stranger to borrow.
- **Core loop:**
  1. Borrow a packet from the library shelf. It shows its name, its grower and its family tree.
  2. Plant it next to one other variety. The two cross-pollinate while they grow in real time.
  3. Harvest, taste-test the seed's traits, then name the new variety and return it on the library van.
- **Timers:**
  - Crops take about 4–8 hours.
  - The library van leaves three times a day and takes returned packets to the shelf.
  - A returned packet is not visible to others until the van arrives.
- **Daily challenge:** a "seed request" pinned at the library. For example, "a frost-hardy, purple, climbing bean". You get one cross attempt per day to breed toward it, and the result is scored on how close it comes.
- **Community hook:**
  - Varieties carry a family tree of usernames, like pumpkin family trees.
  - "Most borrowed seed of the week" is shown on the shelf.
  - Comments become "I crossed u/x's Midnight Runner with Grandma's Wax Bean and got this."
- **First minute for a lone judge:**
  1. The shelf already has 8 house heirlooms with tiny stories.
  2. The judge picks one, plants it next to a house plant, and sees a 45-second "sprout" cross reveal a new trait.
  3. The judge names the variety. The van is shown leaving at a stated time, carrying their packet.
- **Closeness check:** breeding exists in APICO and Slime Rancher's largos. Passing a seed from player to player through a library, with lineage, is the new part.

### 2. Graft: one tree, every Redditor a branch

- **Pitch:** The subreddit grows one fruit tree, and each player grafts on a single branch of a chosen variety. The whole tree's ripening calendar is the puzzle.
- **Core loop:**
  1. Pick a variety from today's scion box (early, mid or late ripening, and a colour).
  2. Choose a spot on the tree. Grafts near similar wood "take" better, and grafts that shade others hurt them.
  3. Wait for your graft to take (hours), then watch it fruit in the order of the tree's calendar.
- **Timers:**
  - Grafts take about 6 hours to take.
  - Fruit ripens at set times.
  - The cider truck comes at dusk and takes only ripe fruit.
- **Daily challenge:**
  - The cider maker's order: "today's truck wants five colours ripe at once".
  - Players graft to fill gaps in the calendar.
  - Each day's order is different.
- **Community hook:**
  - The tree is literally made of usernames.
  - Each week the tree is "pressed" and a new seedling starts. Old trees stay in a gallery orchard.
- **First minute for a lone judge:**
  1. A house tree with 12 labelled grafts already stands there.
  2. The judge grafts one branch and watches a quick first bud open.
  3. A "next truck in 2 h 13 m" ticket shows exactly which fruits it will take.
- **Closeness check:** inspired by a real art project (the Tree of 40 Fruit). I found no game built on this.
- **Risk:** one shared object could look like The Grove. The difference is that each graft is an individual, placed decision, not a tap.

### 3. Paddy Picture: plant a picture you cannot see yet

- **Pitch:** Each day the community plants a hidden picture in a rice field using coloured rice. Every seedling looks green, so the picture only appears as the rice grows through the day.
- **Core loop:**
  1. Get today's clue sheet: a numbered grid area with colour hints given as logic, like a nonogram.
  2. Plant your patch "blind". All seedlings look the same.
  3. Come back as the stages pass and watch the colours appear. You score by how much of your patch matches once the picture is finished.
- **Timers:**
  - Four growth stages through the day, each showing more colour.
  - The tour bus arrives at sunset and "views" the field. That is the reveal and the score.
- **Daily challenge:** a new picture and clue set each day. The picture is house-authored or chosen by community vote from player-designed blueprints.
- **Community hook:**
  - The field is the sum of everyone's patches.
  - Wrong patches show up as funny glitches in the picture.
  - The comments argue about what the picture is before the bus arrives.
- **First minute for a lone judge:**
  1. The judge solves a tiny 5×5 patch from clues in about 30 seconds.
  2. A sped-up "first stage" tints their patch right away.
  3. Yesterday's finished house field is shown as the example.
- **Closeness check:** a shared canvas is a known idea (r/place). The difference is planting blind and solving by logic, with time doing the reveal. Moderate risk: judges may read it as "r/place with rice".

### 4. Wardian: plants that grow on the road

- **Pitch:** You run a plant nursery that ships live plants in sealed glass cases on trucks. The plants keep growing during the trip, so how you pack the case decides what arrives alive.
- **Core loop:**
  1. Take today's order (a buyer, a route, and the route's conditions: hot, dark, bumpy).
  2. Pack the case. It is a small spatial puzzle: tall plants need headroom by the time they arrive, shade-lovers need to sit behind others, and some plants do not like each other.
  3. Send the truck. Hours later it arrives, and you see a "condition report" of what thrived, what wilted and what took over.
- **Timers:**
  - Each truck route has a real duration (2, 6 or 12 hours).
  - Plants grow along the way.
  - Only one truck can be out per slot.
- **Daily challenge:** the same order and route for everyone each day. You are scored on plants arriving alive and in their best condition.
- **Community hook:**
  - Every delivery stocks one shared destination greenhouse (a "Kew" for the subreddit) that fills up over the week.
  - Players' best packing layouts are shared as pictures.
  - Comments compare packing solutions.
- **First minute for a lone judge:**
  1. A house truck is already arriving with a condition report, which teaches the rules by showing them.
  2. The judge packs a 3-plant case in about 30 seconds.
  3. The truck drives off, and a live route line shows its progress.
- **Closeness check:** a packing puzzle (in the Unpacking or Tetris family) plus growth in transit. Based on real 1840s history. I found no game like it.

### 5. Clockflower: the falling-price flower auction

- **Pitch:** Grow flowers in real time and sell them at a daily auction clock whose price only falls. Every Redditor who sells before you lowers the price for everyone.
- **Core loop:**
  1. Plant your bed in the morning. Flowers open over the day, so waiting means more blooms.
  2. Before the auction, set your "stop the clock at" price. Selling higher means fewer of your blooms are open.
  3. At auction time the clock runs, and the server settles everyone in order. You see where you landed.
- **Timers:**
  - Blooms open on a real-time curve.
  - The auction truck leaves for market at a fixed time daily.
  - Your stop price is locked when the truck leaves.
- **Daily challenge:**
  - Each day has a featured flower and a starting price.
  - A demand twist each day ("a wedding wants white").
  - It is a game of guessing how greedy everyone else will be.
- **Community hook:**
  - The whole subreddit shapes one falling clock.
  - Every player's sale is visible on the clock face as a tick mark.
  - Comments become a game of reading the crowd ("I held to 40 and it paid").
- **First minute for a lone judge:**
  1. Yesterday's house auction replays as a 10-second animated clock, with house buyers clearly labelled as the house.
  2. The judge plants a bed with a fast-opening first bloom and sets a stop price.
  3. A countdown to today's clock is shown.
- **Closeness check:** a push-your-luck mechanic tied to a real market. Slime Rancher's prices are the nearest relative. A daily falling clock shared by a whole community is new.
- **Risk:** this is a trading-flavoured game. Keep it as flowers, not anything that feels like gambling, with no real-money themes.

### 6. Waggle: tell the hive where the flowers are

- **Pitch:** You keep bees for the farm. Each day you find the bloom, then "dance" its location for the next Redditor's hive to decode, because the crops only fruit if they are pollinated.
- **Core loop:**
  1. Watch the dance left by the previous player (or by the house). Decode the angle and duration into a spot on today's map.
  2. Send foragers there. The flight takes real time. If they find the bloom, your field gets pollinated.
  3. Dance your own find for the next player: drag an angle and hold for a duration. How readable your dance is gets scored by how well others decode it.
- **Timers:**
  - Forager flights take real time (about 1–3 hours).
  - Pollinated crops fruit over hours.
  - The honey truck leaves at dusk.
- **Daily challenge:** a new hidden bloom map each day, with wind or sun angle changing. The first decode of the day comes from a house dance.
- **Community hook:**
  - A chain of strangers passes one message by dance.
  - Your "dance clarity" rating comes from how many others found the bloom by following you.
  - Comments are about misreadings.
- **First minute for a lone judge:**
  1. A house scout dances (about 5 seconds).
  2. The judge drags a pointer to decode it, and a fast first forager flies out and returns.
  3. The judge then records their own dance.
- **Closeness check:** I found no game whose core is decoding a waggle dance. Arizona State University's "Ask a Biologist" site has an educational bee-dance game, so the idea exists as a teaching tool. It is new as a daily game passed between players.

### 7. Allotment: your neighbours are strangers

- **Pitch:** Every Redditor gets one small plot in a shared allotment. What your neighbours planted, whom you never meet, changes how your crops grow, as with companion plants.
- **Core loop:**
  1. You are given today's plot, between plots planted by others (or by the house allotment committee).
  2. Plant one row, reading your neighbours' rows: beans next to corn help, fennel hurts everyone.
  3. Return later to see the result. Your score includes the help you *gave* to the plots next to you.
- **Timers:**
  - Crops grow over the day.
  - The allotment's shared produce cart collects at set times.
  - Plots are assigned when you arrive, so you only ever see the neighbours who came before you.
- **Daily challenge:** a new allotment layout each day, plus a rule of the day (for example "slugs tonight: lettuce at the edges suffers").
- **Community hook:**
  - "Good neighbour" credit goes to the players who helped your plot.
  - The full allotment map is a picture of the day.
  - Comments are about who planted fennel.
- **First minute for a lone judge:**
  1. The judge's plot sits between two house plots with visible plants.
  2. The judge plants one row, and a fast first sprout shows the effects from each neighbour as arrows.
- **Closeness check:** adjacency scoring comes from Islanders. The new parts are that the neighbours are other players planting at other times, and that you are scored partly on what you gave.
- **Risk:** this is close to a "daily garden puzzle" (Gardly). It needs the neighbour part to feel central.

### 8. Rolling Acre: the farm is the truck

- **Pitch:** Your whole farm is on the back of a truck driving a real-time route across the country. Plant for where the truck *will be* when the crop is ripe, not for where it is now.
- **Core loop:**
  1. Look at today's route. Towns are at fixed real times, and each town wants different produce at different prices.
  2. Plant beds on the truck bed. Each crop ripens after a set number of hours, so you aim it at a town.
  3. Arrive in town (while you are away) and sell what is ripe. Unripe crops ride on and over-ripe crops spoil.
- **Timers:**
  - The route has 3–4 town stops per day at fixed real times.
  - The crops' growth must line up with those stops.
- **Daily challenge:** a new route and new town demands each day, the same for everyone. Scored by income.
- **Community hook:**
  - All players drive the same convoy route.
  - Town markets fill up: each town's price falls as more Redditors sell the same crop there, as in Slime Rancher.
  - A convoy map shows every truck as a dot.
- **First minute for a lone judge:**
  1. The truck is already moving, 40 seconds from a house-stocked "practice town".
  2. The judge plants a fast radish.
  3. The truck pulls in as it ripens and the sale happens.
- **Closeness check:** small jam and idle games exist (Solar Rail, Agriculture Express, Vibe Train). Timing growth to a route, plus a shared convoy market, is not in them as far as I found.

### 9. Mycelium: grow toward each other underground

- **Pitch:** The subreddit is a forest floor. Your fungus network grows in real time toward other players' networks, and mushrooms only appear where two networks meet.
- **Core loop:**
  1. Choose a spot on today's forest floor and pick a direction or nutrient to feed.
  2. Your threads (hyphae) grow over hours toward logs, roots, or other players' networks.
  3. Where you meet a network, a mushroom appears that you both share. The forager's cart collects them at dawn.
- **Timers:**
  - Hyphae grow continuously.
  - Rain events (scheduled) speed growth.
  - The cart leaves at dawn.
- **Daily challenge:** a new floor layout each day with today's rare mushroom, which only forms where three networks meet.
- **Community hook:**
  - Connections between players are literal and visible.
  - The forest map is a picture of who connected with whom.
  - The house provides "old growth" networks so a lone player still has someone to meet.
- **First minute for a lone judge:**
  1. The judge drops spores near a house network.
  2. A fast first thread crosses the gap in about 40 seconds and a mushroom pops up.
  3. A note says the cart will collect at dawn.
- **Closeness check:** fungi are mostly unused as a farming theme. Connecting asynchronously with strangers is the hook.
- **Risk:** the art and readability of the network need care.

### 10. Mystery Seed: grow it right on the first try

- **Pitch:** Each morning the seed truck drops off one unidentified seed. Read the notes left by earlier growers, set the light, water and soil, and wait to see whether it blooms.
- **Core loop:**
  1. Open today's seed packet. You get its look and smell, plus notes from yesterday's growers ("hates morning sun").
  2. Set the conditions (3–4 dials), then commit. The settings are locked.
  3. Come back as it grows through the day. At the evening truck you see the bloom, or the "almost", along with how many others got it right.
- **Timers:**
  - Growth stages through the day each reveal whether a condition was right.
  - The evening truck takes blooms to the flower show.
- **Daily challenge:**
  - One seed for everyone each day.
  - A perfect bloom needs all conditions right.
  - Partial blooms show which ones were wrong.
- **Community hook:**
  - After growing, you leave one short note for tomorrow's growers of the same family, as with Death Stranding signs.
  - Notes can be rated as helpful.
  - The comments are a conversation about how people reasoned.
- **First minute for a lone judge:**
  1. A house seed with three house notes.
  2. The judge sets the dials in about 20 seconds.
  3. A short first stage instantly shows one "right" and one "wrong" indicator.
- **Closeness check:** the clue-to-conditions idea comes from Botany Manor. The new parts are that growing in real time is the reveal and that players write tomorrow's clues.
- **Risk:** it is closest to a "daily garden puzzle". It must stay focused on the one mystery plant, not a layout.

### 11. Weigh-Off: a week-long giant vegetable with a family tree

- **Pitch:** Every week each Redditor grows one giant pumpkin, starting from a seed of last week's champions. You make one care decision a day, and on Saturday the truck takes it to the scale.
- **Core loop:**
  1. Monday: pick a parent seed from last week's top growers. Its traits and family tree are shown.
  2. Each day: one decision about that day's event (heatwave, a split, pests). Your pumpkin grows in real time all week.
  3. Saturday: the weigh-off truck. Your weight is ranked, and the top pumpkins become next week's seed stock.
- **Timers:**
  - Continuous growth over 6 days.
  - One decision window per day.
  - The truck leaves Saturday at a fixed time.
- **Daily challenge:** that day's event card, the same for everyone. You can see how the community chose (as a percentage) only after you choose.
- **Community hook:**
  - Each pumpkin has a lineage tracing back to a stranger's champion.
  - "Most descendants" honours.
  - Comments during the week about the decision of the day.
- **First minute for a lone judge:**
  1. A sped-up preview of last week's house weigh-off (about 10 seconds).
  2. The judge picks a house parent seed, makes today's decision, and sees an immediate small growth spurt.
- **Closeness check:** I found no game built on real weigh-off culture and seed family trees.
- **Risk:** a weekly arc is slow for judges, so the first minute has to carry it.

### 12. Box Swap: today you farm for a stranger

- **Pitch:** Each day you pack a farm box from your harvest for a random Redditor, and you open a box someone else packed for you. Then you cook one dish from it.
- **Core loop:**
  1. Harvest your small plot (crops grown since last visit) and pack 5 items for "your subscriber", guided by their stated wish.
  2. Open the box the morning van brought you from another player (or the house farm).
  3. Cook: combine the ingredients on a simple flavour map (a Potion Craft-like step) to hit today's dish. Rate the box you got.
- **Timers:**
  - Crops grow over hours.
  - The swap van runs twice daily, so boxes you pack arrive at the next run.
- **Daily challenge:** the same dish target for everyone each day ("make something sour and crunchy"), using whatever your box contained.
- **Community hook:**
  - Every box is a gift between strangers, and "box ratings" build a farmer reputation.
  - The comments become "look what I made from u/x's box".
- **First minute for a lone judge:**
  1. A house box (from the "Old Mill Farm") is already waiting.
  2. The judge cooks today's dish in about 40 seconds.
  3. The judge packs their first box from a fast first harvest, and the van leaves at a stated time.
- **Closeness check:** based on real CSA boxes. The swap between strangers is the hook.
- **Risk:** pairing players needs enough of them; house boxes fill the gaps.

---

## 6. Shortlist and risks

**Strongest on "own identity plus Reddit-y plus works for a lone judge":**

1. **Heirloom (Seed Library)**
   - Player-made content supplies tomorrow's seeds.
   - Lineage across players.
   - Easy to explain in one line.
2. **Wardian**
   - The twist uses the trucks most naturally: growth happens in transit.
   - A strong daily puzzle with real history behind it.
3. **Mystery Seed**
   - The clearest daily puzzle.
   - Players write tomorrow's clues.
   - Real-time growth is the reveal.
4. **Waggle**
   - The most surprising idea.
   - Real science.
   - A message passed between strangers.
5. **Rolling Acre**
   - Directly the "farm on a truck" idea, plus a shared market.

**Risks across all concepts:**

- **Real-time growth vs a lone judge.** A judge may play once and never return. The fast first crop and the house truck that is already arriving are not optional.
- **Devvit limits.**
  - Truck departures need the Devvit scheduler.
  - Growth is computed from timestamps on the server, not by a live process.
  - No websockets.
  - `localStorage` is wiped on update, so keep state in Redis (see `docs/BRIEF.md`).
- **Do not drift into the used shapes.** That means no shared tap-to-grow (The Grove), no layout-only daily garden puzzle (Gardly), and no timed harvest race (Farm Rush).
- **No on-the-nose Reddit theming.** No karma crops, no Snoo scarecrow.

---

## Sources

Past Reddit entries
- The Grove: https://devpost.com/software/the-grove-zxcldn
- Gardly (page returned 403; the summary came from search snippets): https://devpost.com/software/gardly
- Farm Rush: https://devpost.com/software/farm-rush
- Reddit and Phaser hackathon winners: https://phaser.io/news/2026/08/games-with-a-hook-hackathon-phaser-winners

Games
- Viridi: https://store.steampowered.com/app/375950/Viridi/ ; https://steamdb.info/app/375950
- Terra Nil: https://www.gamesradar.com/terra-nil-asks-you-to-be-a-city-builder-and-then-remove-yourself-entirely ; https://en.wikipedia.org/wiki/Terra_Nil
- Botany Manor: https://store.steampowered.com/app/1425350/Botany_Manor/ ; https://thinkygames.com/games/botany-manor/ ; https://gamesradar.com/botany-manor-is-a-beautiful-puzzle-game-about-making-flowers-bloom-in-the-most-unexpected-ways-possible
- Cultist Simulator: https://en.wikipedia.org/wiki/Cultist_Simulator ; https://gamedeveloper.com/design/why-the-i-cultist-simulator-i-devs-built-their-lovecraftian-game-on-a-house-of-cards
- Kinder World: https://apps.apple.com/us/app/-/id1541796687 ; https://techcrunch.com/2022/06/23/cozy-houseplants-and-self-care-how-one-startup-is-reimagining-mobile-gameplay-as-a-healing-activity
- Moonstone Island: https://store.steampowered.com/app/1658150/Moonstone_Island/ ; https://gamegrin.com/reviews/moonstone-island-review
- Ooblets: https://store.steampowered.com/app/593150/Ooblets/ ; https://nintendo.com/us/whatsnew/farm-collect-creatures-and-dance-battle-in-ooblets-available-now
- Cozy Grove: https://store.steampowered.com/app/1458100/Cozy_Grove/ ; https://tvtropes.org/pmwiki/pmwiki.php/VideoGame/CozyGrove
- Islanders: https://pcgamer.com/islanders-is-the-most-relaxing-strategy-game-ever ; https://wikipedia.com/wiki/Islanders_(game)
- Dorfromantik: https://www.gamedeveloper.com/disciplines/sparking-joy-through-tile-placement-in-idyllic-village-builder-i-dorfromantik-i- ; https://progameguides.com/dorfromantik/how-to-get-more-tiles-in-dorfromantik/
- Mini Motorways: https://store.steampowered.com/app/1127500/Mini_Motorways
- Death Stranding: https://pcgamer.com/quiet-co-operation-with-other-players-makes-death-stranding-special ; https://gamespot.com/gallery/death-stranding-multiplayer-guide-explaining-how-t/2900-3159/
- Plant Daddy: https://overfull.itch.io/plantdaddy
- Grow: Song of the Evertree: https://store.steampowered.com/app/1380420 ; https://gamesradar.com/grow-song-of-the-evertree-mixes-world-building-alchemy-and-gardening-in-an-immersive-life-sim
- Wylde Flowers: https://www.nintendo.com/au/games/nintendo-switch/wylde-flowers/
- Slime Rancher: https://gamespot.com/articles/slime-rancher-2-tips-for-new-players-avoiding-the-tarr-plort-pricing-and-more/1100-6508028/ ; https://www.thegamer.com/players-guide-to-slime-rancher/
- Grow a Garden (Roblox) weather: https://beebom.com/grow-a-garden-weather-events ; https://progameguides.com/roblox/all-weather-types-in-grow-a-garden-roblox/
- Strange Horticulture: https://pcgamer.com/strange-horticulture-review ; https://en.wikipedia.org/wiki/Strange_Horticulture
- Rusty's Retirement: https://store.steampowered.com/app/2666510/Rustys_Retirement ; https://en.wikipedia.org/wiki/Rusty%27s_Retirement ; https://www.gamesradar.com/uk/games/management/amid-rave-reviews-and-200000-sales-idle-stardew-valley-style-farming-sim-dev-can-hardly-believe-their-success-im-only-now-realizing-how-life-changing-this-is/
- APICO: https://store.steampowered.com/app/1390190
- Spiritfarer garden: https://spiritfarer.fandom.com/wiki/Garden ; https://pcgamer.com/spiritfarer-is-a-serene-boat-adventure-about-compassion-in-the-face-of-death
- Atomicrops: https://store.steampowered.com/app/757320/Atomicrops ; https://www.gamegrin.com/reviews/atomicrops-review
- Farm Together: https://www.microsoft.com/en-mv/p/farm-together/9mxsdjxfzq25 ; https://rawg.io/games/farm-together
- PvZ Zen Garden: https://plantsvszombies.wiki.gg/wiki/Zen_Garden_(PvZ) ; https://plantsvszombies.wiki.gg/wiki/Stinky_the_Snail
- Potion Craft: https://www.pcgamer.com/potion-craft-has-finally-given-me-a-crafting-system-i-dont-hate ; https://www.wikipedia.org/wiki/Potion_Craft
- Neko Atsume: https://en.wikipedia.org/wiki/Neko_Atsume ; https://medium.com/ideo-stories/neko-atsume-a-short-story-on-games-cats-addiction-206b74ca032a
- Equilinox: https://store.steampowered.com/app/853550/Equilinox
- Mushroom games: https://store.steampowered.com/app/2370180/Shrommzzz ; https://pcgamer.com/games/sim/morels-the-hunt-2-an-intensely-chill-game-about-gathering-mushrooms-and-taking-pictures-of-animals-is-my-unexpected-new-obsession
- Townscaper: https://www.gamedeveloper.com/game-platforms/how-townscaper-works-a-story-four-games-in-the-making ; https://pcgamer.com/townscapers-developer-on-how-its-radically-casual-design-is-inspiring-a-new-wave-of-low-stress-builders-to-adapt-the-blueprint
- Train farming games: https://ethanmayer.itch.io/solar-rail ; https://deathbysnail.itch.io/agricultureexpress ; https://add101.itch.io/transit-gardener
- Bonsai: https://store.steampowered.com/app/444160/Bonsai ; https://store.steampowered.com/app/875240
- Littlewood: https://kotaku.com/littlewood-is-a-game-about-rebuilding-your-town-after-y-1834517443
- Stacklands: https://www.gamedeveloper.com/road-to-igf-2023/how-stacklands-uses-simplicity-to-create-a-compelling-card-based-village-builder ; https://www.pcgamer.com/pile-up-cards-to-build-villages-in-stacklands
- A Little to the Left (Daily Tidy): https://www.gonintendo.com/contents/12096-a-little-to-the-left-devs-hope-the-game-s-daily-tidy-feature-becomes-part-of-players ; https://store.steampowered.com/app/1629520
- Grow Home: https://en.wikipedia.com/wiki/Grow_Home ; https://pcgamer.com/grow-home-review
- Garden Paws: https://store.steampowered.com/app/840010/Garden_Paws/
- Unpacking: https://www.gamedeveloper.com/gdc2022/gdc-2022-unpacking-a-narrative-through-1-000-household-items
- Garden Story: https://www.godisageek.com/reviews/garden-story-review
- SimFarm: https://en.wikipedia.org/wiki/SimFarm
- Overcooked: https://superjumpmagazine.com/overcooked-how-design-creates-teamwork ; https://mcvuk.com/the-develop-post-mortem-overcooked/

Real-world farming
- Rice paddy art: https://en.wikipedia.org/wiki/Rice_paddy_art ; https://atlasobscura.com/articles/rice-art-japan-inakadate ; https://www.wipo.int/en/web/wipo-magazine/articles/rice-and-ip-a-recipe-for-revitalization-37672
- Tree of 40 Fruit: https://en.wikipedia.org/wiki/Tree_of_40_Fruit ; https://www.npr.org/blogs/thesalt/2014/08/03/337164041/the-gift-of-graft-new-york-artists-tree-to-grow-40-kinds-of-fruit
- Three Sisters: https://www.nps.gov/tont/learn/nature/the-three-sisters.htm ; https://almanac.com/content/three-sisters-corn-bean-and-squash
- Wardian case: https://www.kew.org/read-and-watch/the-wardian-case-a-history-of-plant-transportation ; https://arboretum.harvard.edu/stories/the-wardian-case-how-a-simple-box-moved-the-plant-kingdom ; https://en.wikipedia.org/wiki/Wardian_case
- Giant pumpkins: https://www.popsci.com/growing-giant-pumpkins/ ; https://extension.oregonstate.edu/news/pump-your-pumpkins-giant-size ; https://EN.wikipedia.com/wiki/Giant_pumpkin
- Seed libraries: https://en.wikipedia.org/wiki/Seed_library ; https://guides.library.ubc.ca/seedlendinglibrary/borrow ; https://www.library.pima.gov/faq/seed-library/
- Waggle dance: https://en.wikipedia.org/wiki/Waggle_dance ; https://content.ces.ncsu.edu/honey-bee-dance-language ; https://askabiologist.asu.edu/bee-dance-game/introduction.html
- CSA: https://attra.ncat.org/wp-content/uploads/2022/06/community-supported-agriculture.pdf ; https://extension.psu.edu/community-supported-agriculture-part-i-getting-started
- Dutch flower auction: https://www.nationalgeographic.com/culture/article/aalsmeer-flower-auction ; https://www.canr.msu.edu/news/the-dutch-flower-auction ; https://amsterdamtulipmuseum.com/pages/dutch-clock-auctions
- NASA Veggie: https://www.nasa.gov/wp-content/uploads/2019/04/veggie_fact_sheet_508.pdf ; https://www.scientificamerican.com/article/astronauts-take-first-bites-of-lettuce-grown-in-space/
- Seed saving and hybrids: https://extension.umd.edu/resource/vegetables-not-true-type ; https://pubs.nmsu.edu/_h/H262/index.html ; https://extension.illinois.edu/blogs/good-growing/2025-10-10-open-pollinated-vs-hybrid-important-distinction-when-saving-seeds
- Allotments: https://www.gardensillustrated.com/features/allotment-waiting-lists ; https://itv.com/news/westcountry/2023-10-28/bristol-named-most-difficult-city-to-get-an-allotment-in-the-uk
- GreenWave ocean farming: https://greenwave.org/our-model ; https://ellenmacarthurfoundation.org/circular-examples/regenerative-ocean-farming-to-enhance-coastal-biodiversity-greenwave

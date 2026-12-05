// Odd Clue Out: the house word list. SERVER-ONLY: never import this from client code,
// or a bluffer could read today's word out of the bundle.
//
// Every secret word has a category (all a bluffer is told), eight house clues written
// the way an insider would ("proves you know it, does not give it away") and four
// written the way a bluffer would after overhearing a couple of clues and guessing a
// near-miss (a sibling of the real word). House clues fill the line-up until real
// players' clues arrive, and are always labelled "the house" in the reveal.
//
// Hand-written and hand-checked. `npx tsx src/shared/clue/verify.ts` enforces the rules:
// every clue is one legal word, no insider clue is a variant of its secret word, and no
// clue appears on both sides.

import { CATEGORIES } from './rules';

export type Secret = {
  word: string;
  category: string;
  insiders: readonly string[];
  bluffs: readonly string[];
  /** Other spellings accepted when a bluffer guesses the word. */
  aliases: readonly string[];
};

const s = (word: string, category: string, insiders: string, bluffs: string, aliases = ''): Secret => ({
  word,
  category,
  insiders: insiders.split(' '),
  bluffs: bluffs.split(' '),
  aliases: aliases ? aliases.split(' ') : [],
});

const [FOOD, ANIMAL, PLACE, HOME, NATURE, SPORT, MOVE, JOB, WEAR, GADGET, MUSIC, EVENT] = CATEGORIES;

export const WORDS: readonly Secret[] = [
  // Food & drink
  s('PIZZA', FOOD, 'slice delivery naples crust oven margherita box topping', 'bun chopsticks gravy noodles'),
  s('SUSHI', FOOD, 'rice roll chopsticks wasabi raw conveyor seaweed tokyo', 'broth batter grill skewer'),
  s('PANCAKE', FOOD, 'flip syrup stack batter griddle maple brunch flat', 'icing candles toaster yolk', 'crepe flapjack'),
  s('POPCORN', FOOD, 'kernel cinema butter microwave bucket movie fluffy caramel', 'salsa wrapper straw vinegar'),
  s('TACO', FOOD, 'shell tuesday salsa mexico crunchy fold guacamole truck', 'ketchup crust skewer pickle'),
  s('CHOCOLATE', FOOD, 'cocoa bar melt swiss truffle fountain valentine bitter', 'scoop chewy sour cone'),
  s('COFFEE', FOOD, 'bean espresso morning barista mug roast caffeine filter', 'steep fizzy straw juicer'),
  s('BANANA', FOOD, 'peel yellow monkey bunch split slip potassium curved', 'core squeeze orchard pips'),

  // Animals
  s('PENGUIN', ANIMAL, 'tuxedo waddle antarctic flightless ice emperor huddle colony', 'tusk whiskers antlers fur'),
  s('GIRAFFE', ANIMAL, 'neck tall spots savanna leaves tongue lanky africa', 'stripes trunk mane roar'),
  s('OCTOPUS', ANIMAL, 'tentacles ink eight suckers camouflage squishy arms clever', 'shell claws fin sting'),
  s('KANGAROO', ANIMAL, 'pouch hop joey australia boxing outback tail bounce', 'eucalyptus carrots pond burrow'),
  s('OWL', ANIMAL, 'hoot night wise feathers swivel talons barn nocturnal', 'cave squeak worm seeds'),
  s('SHARK', ANIMAL, 'fin jaws teeth predator cartilage tank hammerhead circling', 'blowhole playful krill pinch'),
  s('CAMEL', ANIMAL, 'hump desert spit caravan sahara dromedary eyelashes sand', 'gallop andes stable horseshoe'),
  s('BEE', ANIMAL, 'honey hive buzz sting queen pollen stripes waggle', 'web cocoon swat itchy', 'bumblebee honeybee'),

  // Places
  s('LIBRARY', PLACE, 'quiet shelves borrow card overdue whisper shush dewey', 'receipt exhibit recess ticket'),
  s('AIRPORT', PLACE, 'gate runway security luggage terminal departures passport delay', 'platform pier tracks conductor'),
  s('BEACH', PLACE, 'sand waves towel sunburn tide seagull castle shells', 'chlorine lanes slide meadow', 'seaside'),
  s('CASINO', PLACE, 'chips roulette jackpot vegas dealer slots dice house', 'tokens dancefloor strike encore'),
  s('MUSEUM', PLACE, 'exhibit curator artifact history statue fossils mummy tour', 'borrow cage applause rides'),
  s('GYM', PLACE, 'weights treadmill sweat membership locker reps squat january', 'robe scoreboard cucumber referee', 'gymnasium'),
  s('CINEMA', PLACE, 'screen popcorn trailers tickets dark premiere projector blockbuster', 'stage orchestra costumes backstage', 'movies movietheater movietheatre themovies'),
  s('LIGHTHOUSE', PLACE, 'beam coast keeper rocks spiral ships fog beacon', 'moat bell clock princess'),
  s('SUPERMARKET', PLACE, 'trolley aisle checkout barcode queue basket coupons freezer', 'menu haggle waiter mannequin', 'grocerystore grocery groceries'),

  // Around the house
  s('UMBRELLA', HOME, 'rain handle spokes poppins drizzle canopy windy forgotten', 'hood boots sleeves brim', 'brolly'),
  s('MIRROR', HOME, 'reflection vanity backwards glass seven bathroom foggy twin', 'curtains view canvas ticking'),
  s('PILLOW', HOME, 'fluffy feathers fight bed drool case nap fort', 'springs knitted armrest alarm'),
  s('TOASTER', HOME, 'bread crumbs slots burnt breakfast lever golden bagel', 'whistle boil blend rinse'),
  s('CANDLE', HOME, 'wick wax flame birthday scented flicker blackout drip', 'bulb switch logs chimney'),
  s('LADDER', HOME, 'rungs climb lean unlucky roof snakes gutter wobbly', 'banister carpet button landing', 'stepladder'),
  s('FRIDGE', HOME, 'magnets cold leftovers hum midnight milk light crisper', 'preheat suds flame spin', 'refrigerator fridgefreezer'),
  s('SCISSORS', HOME, 'snip blades paper haircut sharp pair running ribbon', 'staples sticky glue measure'),

  // Nature
  s('VOLCANO', NATURE, 'lava erupt ash crater pompeii dormant magma hawaii', 'avalanche glacier echo yodel'),
  s('RAINBOW', NATURE, 'spectrum arc gold prism leprechaun violet double refraction', 'thunder twinkle dusk fluffy'),
  s('DESERT', NATURE, 'dunes cactus mirage oasis sahara scorching camel barren', 'vines tide frostbite canopy'),
  s('WATERFALL', NATURE, 'niagara cascade mist plunge cliff roar barrel chasing', 'paddle banks ripples stalactite'),
  s('MOON', NATURE, 'tides apollo cheese howl crescent lunar phases armstrong', 'rings twinkle tail sunrise', 'themoon'),
  s('ICEBERG', NATURE, 'titanic tip floating lettuce arctic hidden drift melting', 'skiing sled igloo hail'),
  s('TORNADO', NATURE, 'twister funnel kansas siren alley debris chasers vortex', 'aftershock sandbags richter lightning', 'twister'),
  s('CACTUS', NATURE, 'prickly spines desert succulent needles arizona windowsill saguaro', 'acorn fronds coconut bouquet', 'cacti'),

  // Sports & games
  s('CHESS', SPORT, 'checkmate knight pawn gambit grandmaster castle bishop stalemate', 'dice shuffle tiles hotel'),
  s('BOWLING', SPORT, 'pins strike alley gutter lane shoes spare turkey', 'cue bullseye chalk puck', 'tenpinbowling tenpin'),
  s('SURFING', SPORT, 'waves board wipeout hawaii wax stoked leash swell', 'snorkel oars goggles slopes', 'surf'),
  s('GOLF', SPORT, 'caddie birdie bunker tee putt fore green eighteen', 'wicket mallet serve dugout'),
  s('BOXING', SPORT, 'gloves ring knockout jab rounds bell corner heavyweight', 'kick sensei mat mask'),
  s('TENNIS', SPORT, 'racket love wimbledon serve deuce net ace strawberries', 'shuttlecock dribble goalie innings'),
  s('DARTS', SPORT, 'bullseye pub treble flights arrows throw checkout double', 'quiver pocket cue trigger'),

  // Getting around
  s('SUBMARINE', MOVE, 'periscope torpedo dive sonar yellow depth hatch nuclear', 'sails mast lifeboat deckchair', 'sub'),
  s('HELICOPTER', MOVE, 'rotor hover chopper blades rescue pad vertical whirlybird', 'runway wings basket countdown', 'chopper'),
  s('BICYCLE', MOVE, 'pedals chain spokes helmet saddle tandem bell handlebars', 'exhaust throttle fuel visor', 'bike cycle pushbike'),
  s('TAXI', MOVE, 'meter fare cab yellow hail driver airport backseat', 'timetable ticket siren carriage', 'cab taxicab'),
  s('ROCKET', MOVE, 'launch countdown nasa booster orbit liftoff fuel capsule', 'propeller runway saucer turbulence', 'rocketship spacerocket'),
  s('TRAIN', MOVE, 'tracks platform carriage whistle conductor steam commute tunnel', 'tyres anchor toll cockpit'),
  s('SKATEBOARD', MOVE, 'ollie deck halfpipe kickflip wheels grind ramp trucks', 'bindings handlebars pedals laces', 'skateboarding'),
  s('CANOE', MOVE, 'paddle river capsize rapids lake birch stroke tippy', 'motor captain cabin horn'),

  // Jobs
  s('DENTIST', JOB, 'drill floss cavity chair filling rinse braces numb', 'stethoscope clippers bandage lenses'),
  s('PIRATE', JOB, 'parrot treasure eyepatch plank skull rum hook mutiny', 'lasso armour horns throne'),
  s('ASTRONAUT', JOB, 'orbit spacewalk nasa floating gravity suit launch houston', 'telescope cockpit parachute snorkel', 'cosmonaut spaceman'),
  s('CHEF', JOB, 'kitchen apron knife michelin recipe hat taste sizzle', 'tips tray cocktails harvest', 'cook'),
  s('LIFEGUARD', JOB, 'whistle pool rescue tower baywatch float sunscreen flags', 'hose badge handcuffs offside'),
  s('MAGICIAN', JOB, 'rabbit wand trick hat abracadabra cards vanish assistant', 'juggling trapeze punchline puppet', 'illusionist'),
  s('FARMER', JOB, 'tractor crops barn harvest dawn scarecrow plough market', 'nets pickaxe lawnmower chainsaw'),

  // Things you wear
  s('SUNGLASSES', WEAR, 'shades summer aviator glare tinted celebrity squint incognito', 'reading brim strap lotion', 'shades sunnies'),
  s('HELMET', WEAR, 'visor chinstrap crash motorbike knight construction skull padding', 'bobble feather wig beret', 'crashhelmet'),
  s('SCARF', WEAR, 'neck knitted winter wrap wool silk tassels football', 'fingers buckle pompom zipper'),
  s('CROWN', WEAR, 'king jewels royal coronation gold heavy throne tooth', 'veil halo clasp podium'),
  s('PYJAMAS', WEAR, 'bedtime flannel sleepover cosy matching christmas lounging drawstring', 'cufflinks laces waterproof ironed', 'pajamas pajama pyjama pjs jammies'),
  s('GLOVES', WEAR, 'fingers pair winter surgeon goalkeeper leather thumbs fingerprints', 'toes heel ankle collar'),

  // Gadgets
  s('CAMERA', GADGET, 'lens flash shutter cheese tripod focus selfie film', 'remote ringtone keyboard channel'),
  s('ROBOT', GADGET, 'beep metal android vacuum factory uprising circuits dance', 'propellers joystick inbox playlist'),
  s('HEADPHONES', GADGET, 'music ears wireless tangled cancelling bass podcast volume', 'screen steps typing vinyl', 'earphones headset earbuds'),
  s('DRONE', GADGET, 'propellers aerial remote buzzing footage hover delivery crash', 'string wheels tripod boarding'),
  s('CALCULATOR', GADGET, 'numbers buttons solar equals exam sums decimal accountant', 'alarm typing wifi centimetres'),

  // Music
  s('DRUMS', MUSIC, 'sticks beat cymbals snare kit rhythm ringo neighbours', 'strings keys chords reed', 'drumkit drumset'),
  s('PIANO', MUSIC, 'keys grand ivory pedals chopsticks tuner recital upright', 'bellows pipes strum bow'),
  s('GUITAR', MUSIC, 'strings strum frets pick chords acoustic amp campfire', 'bow chin mouthpiece ivory'),
  s('TRUMPET', MUSIC, 'brass valves fanfare jazz mouthpiece lips mariachi spit', 'reed slide tartan bow'),
  s('KARAOKE', MUSIC, 'microphone lyrics duet offkey bar courage ballad screen', 'encore vinyl baton moshpit'),

  // Occasions
  s('WEDDING', EVENT, 'rings vows bouquet aisle veil confetti honeymoon speeches', 'diploma costume countdown pinata'),
  s('HALLOWEEN', EVENT, 'pumpkin costume october spooky ghosts lantern doorbell cobwebs', 'turkey bunny mistletoe shamrock'),
  s('BIRTHDAY', EVENT, 'candles cake wish balloons presents surprise card older', 'vows carols midnight diploma', 'birthdayparty'),
  s('PICNIC', EVENT, 'blanket basket ants park sandwiches hamper grass wasps', 'tent charcoal waiter reservation'),
  s('CAMPING', EVENT, 'tent marshmallows stars mosquitoes woods torch pegs wilderness', 'minibar hamper chalet reception', 'camp'),
];

// Five more forges (Batch V2): Vehicle, /*@EB{*/Warforged Parts (setting only), /*}@EB*/Golem Heart, Potion Still and Banner.
// Same shape as newforges.js: [name, passive, 'essence,essence'] materials; per step [name, 'Ability (Skill)', DC, 'essence,essence'];
// events [name, text, focus change]. Checks use normal skills only.
const V_MAT = [
  ['Seasoned Oak Keel', 'The hull ignores the first 10 damage each day', 'stone,order'], ['Ironwood Ribs', '+1 AC for the vehicle', 'iron,stone'], ['Bronze Plating', 'Resist fire for the hull', 'iron,flame'],
  ['Cloudsilk Sails', '+10 ft speed in the open', 'storm,aether'], ['Sky-Whale Bone', 'Floats in air when unpowered', 'aether,beast'], ['Stormglass Lanterns', 'Lights the deck; sees through fog', 'storm,radiant'],
  ['Tar-Black Pine', 'Waterproof; ignores rough water', 'tide,stone'], ['Kraken Leather', 'Grapples ships it rams', 'tide,beast'], ['Cold Iron Rivets', 'Fey cannot board uninvited', 'iron,frost'],
  ['Elven Willow', 'Silent hull: advantage on Stealth for the crew', 'silence,life'], ['Dwarven Steel', 'Cannot be holed by ordinary weapons', 'iron,order'], ['Phoenix Ash Lacquer', 'Repairs 1d10 hull at dawn', 'flame,life'],
  ['Wyvern Sinew Rope', 'Rigging cannot be cut', 'beast,chain'], ['Saltglass Portholes', 'The crew can breathe under water for 1 minute', 'tide,aether'], ['Moon-Silver Trim', 'Runs by moonlight without lanterns', 'radiant,dream'],
  ['Ghostwood Planks', 'Passes through fog and ghosts unharmed', 'spirit,shadow'], ['Sand-Skimmer Runners', 'Full speed over sand and ice', 'sand,frost'], ['Clockwork Gears', 'One free crew action per round', 'time,order'],
  ['Thunder Copper Coil', 'Lightning recharges its engine', 'storm,iron'], ['Volcanic Basalt Ballast', 'Cannot capsize', 'stone,flame'], ['Giant Spider Silk', 'Nets anything that tries to board', 'venom,chain'],
  ['Crown-Royal Teak', 'Ports grant it a berth for free', 'crown,luck'], ['Bog Iron Hull', 'Grows tougher in wet weather', 'rot,iron'], ['Dreamweave Canvas', 'Sails toward what the captain wants most', 'dream,luck'],
  ['Brass Hull Bells', 'Rings a warning before any ambush', 'song,truth'], ['Shadowfell Timber', 'Darkness hides it completely', 'shadow,doom'], ['Elemental Bindings', 'Its engine never tires', 'chaos,storm'],
  ['Saint\'s Figurehead', 'Undead cannot board it', 'radiant,spirit'], ['Leviathan Scale Armor', 'Resist all damage from rams', 'tide,stone'], ['Starmetal Spars', '+1 to every vehicle check', 'aether,luck']];
const V_TECH = {
  Frame: [['Lap-Strake Hull', 'Str (Athletics)', 13, 'stone,order'], ['Carvel Planking', 'Int (Investigation)', 14, 'order,tide'], ['Iron Bracing', 'Str (Athletics)', 15, 'iron,stone'], ['Light Skiff Frame', 'Dex (Acrobatics)', 12, 'storm,luck'],
    ['Twin Hull', 'Int (Investigation)', 16, 'order,chain'], ['Ram Prow', 'Str (Athletics)', 15, 'iron,beast'], ['Living Wood Grown Frame', 'Wis (Nature)', 16, 'life,beast'], ['Sky-Keel', 'Int (Arcana)', 17, 'aether,storm'],
    ['Bone Cage Frame', 'Wis (Medicine)', 14, 'rot,doom'], ['Royal Barge Frame', 'Cha (Persuasion)', 13, 'crown,radiant'], ['Ghost Hull', 'Wis (Religion)', 16, 'spirit,shadow'], ['Sand-Sled Frame', 'Wis (Survival)', 13, 'sand,stone']],
  Propulsion: [['Oars and Drum', 'Cha (Performance)', 12, 'song,order'], ['Square Sails', 'Wis (Survival)', 13, 'storm,tide'], ['Lateen Rig', 'Dex (Acrobatics)', 14, 'storm,luck'], ['Bound Air Ring', 'Int (Arcana)', 17, 'storm,chaos'],
    ['Bound Fire Ring', 'Int (Arcana)', 17, 'flame,chaos'], ['Clockwork Paddles', 'Int (Investigation)', 15, 'time,iron'], ['Beast Harness', 'Wis (Animal Handling)', 14, 'beast,chain'], ['Tide Runes', 'Int (Arcana)', 15, 'tide,aether'],
    ['Shadow Sails', 'Dex (Stealth)', 16, 'shadow,silence'], ['Prayer Wheel', 'Wis (Religion)', 15, 'radiant,spirit'], ['Dream Current', 'Wis (Insight)', 16, 'dream,mind'], ['Thunder Engine', 'Str (Athletics)', 16, 'storm,iron']],
  Armament: [['Ballista Mount', 'Str (Athletics)', 14, 'iron,order'], ['Fire Siphon', 'Int (Investigation)', 16, 'flame,venom'], ['Lightning Lance', 'Int (Arcana)', 17, 'storm,radiant'], ['Boarding Hooks', 'Dex (Acrobatics)', 13, 'chain,iron'],
    ['Catapult Arm', 'Str (Athletics)', 15, 'stone,chaos'], ['Frost Cannon', 'Int (Arcana)', 16, 'frost,storm'], ['Hidden Gun Ports', 'Dex (Stealth)', 15, 'shadow,luck'], ['Bell of Dread', 'Cha (Intimidation)', 15, 'doom,song'],
    ['Warding Shields', 'Wis (Religion)', 14, 'radiant,order'], ['Net Launcher', 'Dex (Sleight of Hand)', 13, 'chain,venom'], ['Spirit Harpoon', 'Wis (Religion)', 16, 'spirit,void'], ['Sand Blaster', 'Wis (Survival)', 14, 'sand,storm']],
  Rigging: [['Crow\'s Nest', 'Wis (Perception)', 12, 'truth,storm'], ['Captain\'s Wheel', 'Cha (Persuasion)', 13, 'crown,order'], ['Speaking Tubes', 'Cha (Performance)', 13, 'song,mind'], ['Cargo Hold', 'Int (Investigation)', 12, 'stone,luck'],
    ['Healer\'s Berth', 'Wis (Medicine)', 14, 'life,balm'], ['Smuggler\'s Hold', 'Dex (Sleight of Hand)', 15, 'shadow,silence'], ['Chart Room', 'Int (History)', 14, 'truth,time'], ['Shrine Cabin', 'Wis (Religion)', 14, 'spirit,radiant'],
    ['Lifeboats', 'Wis (Survival)', 13, 'tide,life'], ['Armored Bridge', 'Str (Athletics)', 15, 'iron,stone'], ['Figurehead Spirit', 'Cha (Persuasion)', 17, 'spirit,dream'], ['Galley Kitchen', 'Wis (Survival)', 12, 'balm,flame']]};
const V_EV = [['Cracked Beam', 'A beam splits: -1 to the next check.', -1], ['Sea Shanty', 'The crew sings while they work: +1 focus.', 1], ['Rot in the Hold', 'Rot spreads: -1 focus.', -1], ['Fair Wind', 'Advantage on the next check.', 1],
  ['Stolen Tools', 'Someone took the good chisels. The DM notes a rumor.', 0], ['Harbor Master', 'Inspection delays you: no other change.', 0], ['Lucky Coin', 'A coin under the mast: +2 focus.', 2], ['Storm Damage', 'A storm hits the yard: -1 focus.', -1],
  ['Master Shipwright', 'An old builder stops to help: +1 focus.', 1], ['Wrong Measure', 'A plank is cut short: -1 to the next check.', -1], ['Launch Crowd', 'A crowd gathers: +1 renown.', 0], ['Christening Wine', 'The hull drinks it in: +1 focus.', 1]];

/*@EB{*/const W_MAT = [
  ['Darkwood Frame', 'Weighs half as much', 'life,order'], ['Mithral Plates', 'Stealth without disadvantage', 'aether,silence'], ['Adamantine Plates', 'Critical hits against you become normal hits', 'stone,iron'],
  ['Cannith Alloy', '+1 to Constitution saves', 'iron,order'], ['Root-Grown Fibers', 'Heals 1 HP each short rest', 'life,beast'], ['Siberys Shard', '+1 spell attack', 'aether,radiant'],
  ['Khyber Shard', 'Can bind a minor spirit', 'void,shadow'], ['Eberron Dragonshard', 'Resist one damage type, chosen at dawn', 'luck,chaos'], ['Riedran Crysteel', 'Immune to charm while worn', 'mind,truth'],
  ['Thunder Copper', 'Resist lightning', 'storm,iron'], ['Cold Iron Jointing', '+1 against fey and fiends', 'iron,frost'], ['Byeshk Ore', 'Hits count as magical against aberrations', 'void,truth'],
  ['Flametouched Iron', 'Resist fire', 'flame,radiant'], ['Densewood Core', '+1 AC', 'stone,life'], ['Soarwood Fittings', 'Fall slowly, like feather fall', 'aether,storm'],
  ['Bronzewood Joints', 'Advantage on Athletics to climb', 'beast,iron'], ['Glass Steel', 'Sees in dim light as if bright', 'truth,radiant'], ['Last War Salvage', 'Remembers an old battle: +1 to Intimidation', 'doom,iron'],
  ['Mournland Fragment', 'Immune to the mist\'s madness', 'doom,void'], ['House Seal Plate', 'Gates of the house open to you', 'crown,order'], ['Living Stone Core', 'Cannot be knocked prone', 'stone,order'],
  ['Song-Brass Throat', 'Your voice carries a mile', 'song,storm'], ['Silent Gears', 'Makes no sound when you move', 'silence,time'], ['Shadow Lacquer', 'Advantage on Stealth in darkness', 'shadow,silence'],
  ['Soul-Sigil Plate', 'Advantage on death saves', 'spirit,life'], ['Clockwork Heart Valve', 'You need no sleep, only rest', 'time,order'], ['Tide-Proof Seals', 'Swim speed equal to your walking speed', 'tide,order'],
  ['Venom Ducts', 'Your unarmed strikes can poison (DC 12)', 'venom,beast'], ['Truthglass Eye', 'Advantage on Insight to spot lies', 'truth,mind'], ['Dream-Spun Wire', 'You dream for the first time', 'dream,spirit']];
const W_TECH = {
  Casting: [['Sand Mold', 'Wis (Survival)', 13, 'sand,stone'], ['Lost-Wax Casting', 'Dex (Sleight of Hand)', 15, 'order,flame'], ['Grown in a Vat', 'Wis (Nature)', 16, 'life,beast'], ['Forge-Pressed', 'Str (Athletics)', 14, 'iron,stone'],
    ['Shard-Fused', 'Int (Arcana)', 17, 'aether,chaos'], ['Battle-Hardened', 'Str (Athletics)', 15, 'doom,iron'], ['Silent Casting', 'Dex (Stealth)', 15, 'silence,shadow'], ['Sun-Cast', 'Wis (Religion)', 15, 'radiant,flame'],
    ['Frost-Quenched', 'Con (Athletics)', 14, 'frost,iron'], ['Tide-Cooled', 'Wis (Nature)', 14, 'tide,balm'], ['Dream Mold', 'Wis (Insight)', 16, 'dream,mind'], ['Rune-Cast', 'Int (Arcana)', 16, 'order,truth']],
  Fitting: [['Socket Joint', 'Wis (Medicine)', 13, 'order,life'], ['Root Weave', 'Wis (Nature)', 15, 'life,beast'], ['Armored Shell', 'Str (Athletics)', 14, 'iron,stone'], ['Hidden Blade Housing', 'Dex (Sleight of Hand)', 16, 'shadow,venom'],
    ['Climbing Claws', 'Dex (Acrobatics)', 14, 'beast,storm'], ['Counterweight', 'Int (Investigation)', 13, 'order,time'], ['Shock Absorbers', 'Con (Athletics)', 14, 'stone,balm'], ['Quick-Release Latch', 'Dex (Sleight of Hand)', 15, 'luck,chaos'],
    ['Heat Vents', 'Int (Investigation)', 14, 'flame,storm'], ['Sound Dampers', 'Dex (Stealth)', 15, 'silence,shadow'], ['Living Graft', 'Wis (Medicine)', 17, 'flesh,life'], ['Crown Fitting', 'Cha (Persuasion)', 14, 'crown,order']],
  Binding: [['Ritual Binding', 'Int (Arcana)', 15, 'aether,order'], ['Prayer Binding', 'Wis (Religion)', 15, 'radiant,spirit'], ['Blood Binding', 'Con (Athletics)', 16, 'flesh,doom'], ['Song Binding', 'Cha (Performance)', 14, 'song,spirit'],
    ['Oath Binding', 'Cha (Persuasion)', 14, 'truth,order'], ['Storm Binding', 'Int (Arcana)', 16, 'storm,chaos'], ['Shadow Binding', 'Cha (Deception)', 16, 'shadow,void'], ['Dream Binding', 'Wis (Insight)', 16, 'dream,mind'],
    ['Time Binding', 'Int (History)', 17, 'time,order'], ['Beast Binding', 'Wis (Animal Handling)', 14, 'beast,life'], ['Iron Binding', 'Str (Athletics)', 13, 'iron,chain'], ['Tide Binding', 'Wis (Nature)', 14, 'tide,balm']],
  Inscribing: [['Name Glyph', 'Int (History)', 12, 'truth,crown'], ['War Sigils', 'Cha (Intimidation)', 15, 'doom,iron'], ['Maker\'s Mark', 'Int (History)', 14, 'order,crown'], ['Ward Runes', 'Wis (Religion)', 15, 'radiant,order'],
    ['Silent Runes', 'Dex (Stealth)', 15, 'silence,shadow'], ['Healing Script', 'Wis (Medicine)', 14, 'life,balm'], ['Storm Etching', 'Int (Arcana)', 16, 'storm,radiant'], ['Memory Script', 'Int (History)', 16, 'time,mind'],
    ['Luck Knots', 'Dex (Sleight of Hand)', 13, 'luck,chaos'], ['Spirit Words', 'Wis (Religion)', 16, 'spirit,void'], ['Beast Marks', 'Wis (Animal Handling)', 13, 'beast,life'], ['Dream Lines', 'Wis (Insight)', 15, 'dream,song']]};
const W_EV = [['Rejection', 'The body rejects the part: -1 to the next check.', -1], ['Perfect Fit', 'It clicks into place: +1 focus.', 1], ['Old Memory', 'The part stirs a memory of the war: -1 focus.', -1], ['Steady Bearer', 'Advantage on the next check.', 1],
  ['House Agent', 'A house agent asks questions. The DM notes a rumor.', 0], ['Spare Parts', 'You salvage a part worth 10 gp.', 0], ['Spark of Self', 'The bearer feels more themselves: +2 focus.', 2], ['Seized Joint', 'A joint locks up: -1 focus.', -1],
  ['Kind Artificer', 'A wandering artificer helps: +1 focus.', 1], ['Misread Schema', 'The schema is wrong: -1 to the next check.', -1], ['Forge-Kin Visit', 'Another warforged comes to watch: +1 renown.', 0], ['Quiet Hum', 'The part hums in tune: +1 focus.', 1]];
/*}@EB*/
const G_MAT = [
  ['Clay Heart', 'The construct heals 1d6 when it rests in mud', 'stone,life'], ['Iron Chamber', '+1 AC for the construct', 'iron,stone'], ['Brass Heart', 'It never rusts or tires', 'iron,time'],
  ['Crystal Core', 'It can store one message to speak later', 'truth,aether'], ['Ember Heart', 'Its fists burn: +1d4 fire', 'flame,iron'], ['Frost Heart', 'Its touch slows: -10 ft speed on a hit', 'frost,stone'],
  ['Storm Heart', 'Lightning heals it instead of hurting it', 'storm,chaos'], ['Wooden Heart', 'It can grow small plants', 'life,beast'], ['Bone Heart', 'It knows the way to the nearest grave', 'rot,doom'],
  ['Silver Heart', 'Undead fear it', 'radiant,spirit'], ['Lead Heart', 'It cannot be pushed or knocked prone', 'stone,order'], ['Glass Heart', 'It shows its feelings in colours', 'mind,song'],
  ['Gold Heart', 'It is loyal beyond death', 'crown,truth'], ['Tide Heart', 'It swims and breathes water', 'tide,balm'], ['Shadow Heart', 'It hides in any shadow', 'shadow,silence'],
  ['Star Heart', 'It glows and sees in the dark', 'aether,radiant'], ['Beast Heart', 'It can track by scent', 'beast,life'], ['Clockwork Heart', 'It acts first in every fight', 'time,order'],
  ['Dream Heart', 'It talks in its sleep, and sometimes knows things', 'dream,mind'], ['Song Heart', 'It hums a tune that calms animals', 'song,balm'], ['Sand Heart', 'It can burrow through sand', 'sand,stone'],
  ['Venom Heart', 'Its strikes can poison (DC 12)', 'venom,beast'], ['Void Heart', 'It is invisible to divination', 'void,silence'], ['Chain Heart', 'It can grapple two creatures at once', 'chain,iron'],
  ['Luck Heart', 'Once a day it rerolls a d20', 'luck,chaos'], ['Doom Heart', 'Its first hit each fight frightens', 'doom,shadow'], ['Living Heart', 'It is almost alive: it can be healed by healing magic', 'flesh,life'],
  ['Saint\'s Heart', 'It can cast light and spare the dying at will', 'radiant,life'], ['Spirit Heart', 'A spirit lives in it and speaks for it', 'spirit,mind'], ['Elder Heart', 'It remembers an old age of the world', 'time,truth']];
const G_TECH = {
  Chamber: [['Clay Shaping', 'Dex (Sleight of Hand)', 12, 'stone,life'], ['Iron Riveting', 'Str (Athletics)', 14, 'iron,order'], ['Crystal Growing', 'Int (Arcana)', 16, 'truth,aether'], ['Bone Carving', 'Wis (Medicine)', 14, 'rot,doom'],
    ['Wood Shaping', 'Wis (Nature)', 13, 'life,beast'], ['Glass Blowing', 'Con (Athletics)', 15, 'flame,mind'], ['Gold Beating', 'Dex (Sleight of Hand)', 14, 'crown,radiant'], ['Shadow Folding', 'Dex (Stealth)', 16, 'shadow,void'],
    ['Tide Casting', 'Wis (Nature)', 14, 'tide,balm'], ['Clockwork Fitting', 'Int (Investigation)', 15, 'time,order'], ['Sand Pressing', 'Wis (Survival)', 13, 'sand,stone'], ['Star Forging', 'Int (Arcana)', 17, 'aether,radiant']],
  Binding: [['Name of Command', 'Cha (Intimidation)', 15, 'order,chain'], ['Gentle Name', 'Cha (Persuasion)', 13, 'balm,life'], ['Blood Oath', 'Con (Athletics)', 16, 'flesh,doom'], ['Holy Word', 'Wis (Religion)', 15, 'radiant,spirit'],
    ['Song of Making', 'Cha (Performance)', 14, 'song,spirit'], ['Elemental Bond', 'Int (Arcana)', 17, 'storm,flame'], ['Dream Pact', 'Wis (Insight)', 16, 'dream,mind'], ['Beast Bond', 'Wis (Animal Handling)', 14, 'beast,life'],
    ['Iron Chains', 'Str (Athletics)', 13, 'chain,iron'], ['Shadow Pact', 'Cha (Deception)', 16, 'shadow,void'], ['Truth Bond', 'Wis (Insight)', 15, 'truth,order'], ['Luck Knot', 'Dex (Sleight of Hand)', 13, 'luck,chaos']],
  Will: [['Loyal Will', 'Cha (Persuasion)', 13, 'crown,truth'], ['Fierce Will', 'Cha (Intimidation)', 15, 'flame,beast'], ['Curious Will', 'Int (Investigation)', 14, 'mind,luck'], ['Patient Will', 'Wis (Insight)', 14, 'time,stone'],
    ['Gentle Will', 'Wis (Medicine)', 13, 'balm,life'], ['Watchful Will', 'Wis (Perception)', 14, 'truth,silence'], ['Brave Will', 'Cha (Performance)', 15, 'radiant,song'], ['Sly Will', 'Cha (Deception)', 15, 'shadow,chaos'],
    ['Grim Will', 'Cha (Intimidation)', 16, 'doom,rot'], ['Dreaming Will', 'Wis (Insight)', 16, 'dream,spirit'], ['Wild Will', 'Wis (Animal Handling)', 15, 'beast,storm'], ['Steady Will', 'Int (History)', 13, 'order,stone']],
  Kindling: [['Coal Spark', 'Con (Athletics)', 12, 'flame,iron'], ['Lightning Spark', 'Int (Arcana)', 16, 'storm,chaos'], ['Starlight Spark', 'Int (Arcana)', 17, 'aether,radiant'], ['Heartbeat Spark', 'Wis (Medicine)', 15, 'life,flesh'],
    ['Song Spark', 'Cha (Performance)', 14, 'song,spirit'], ['Prayer Spark', 'Wis (Religion)', 15, 'radiant,spirit'], ['Shadow Spark', 'Dex (Stealth)', 15, 'shadow,void'], ['Frost Spark', 'Con (Athletics)', 14, 'frost,storm'],
    ['Dream Spark', 'Wis (Insight)', 16, 'dream,mind'], ['Tide Spark', 'Wis (Nature)', 14, 'tide,life'], ['Clock Spark', 'Int (Investigation)', 14, 'time,order'], ['Luck Spark', 'Dex (Sleight of Hand)', 13, 'luck,chaos']]};
const G_EV = [['Hairline Crack', 'The chamber cracks: -1 to the next check.', -1], ['First Beat', 'You hear a beat: +1 focus.', 1], ['Restless', 'The heart shivers and fights you: -1 focus.', -1], ['Calm', 'Advantage on the next check.', 1],
  ['Strange Visitor', 'A hooded figure asks what you are making. The DM notes a rumor.', 0], ['Spilled Oil', 'Clean up: no other change.', 0], ['It Speaks', 'The heart says a word: +2 focus.', 2], ['Cold Spot', 'The heart goes cold: -1 focus.', -1],
  ['Old Golem', 'An old golem in the corner seems to help: +1 focus.', 1], ['Wrong Word', 'You speak the wrong word: -1 to the next check.', -1], ['Village Watches', 'Children come to see the heart: +1 renown.', 0], ['Warm Glow', 'It glows warm: +1 focus.', 1]];

const P_MAT = [
  ['Spring Water', 'Every dose also cures one disease', 'life,balm'], ['Holy Water', 'Doses harm undead who touch them', 'radiant,spirit'], ['Dragon Blood', 'Doses taste of fire: resist fire for 1 hour', 'flame,beast'],
  ['Troll Blood', 'Each dose heals 1d4 extra', 'flesh,life'], ['Nightshade Root', 'The drinker can see in darkness for 1 hour', 'shadow,venom'], ['Mandrake Root', 'The drinker can\'t be frightened for 1 hour', 'doom,life'],
  ['Moonflower Petals', 'The drinker dreams true', 'dream,radiant'], ['Wyvern Venom', 'Can be thrown as a poison instead (DC 13)', 'venom,beast'], ['Sea Salt', 'The drinker breathes water for 1 minute', 'tide,stone'],
  ['Frost Lichen', 'The drinker resists cold for 1 hour', 'frost,life'], ['Storm Honey', 'The drinker\'s speed is +10 ft for 1 minute', 'storm,luck'], ['Grave Moss', 'The drinker can speak with the dead once', 'rot,spirit'],
  ['Phoenix Feather', 'One dose can revive a creature dead for 1 minute', 'flame,life'], ['Faerie Dust', 'The drinker floats for 1 minute', 'aether,luck'], ['Mind Blossom', 'The drinker reads surface thoughts once', 'mind,truth'],
  ['Iron Filings', 'The drinker\'s skin hardens: +1 AC for 1 minute', 'iron,stone'], ['Desert Cactus Milk', 'The drinker needs no water for a day', 'sand,life'], ['Bard\'s Wine', 'The drinker has advantage on Performance', 'song,luck'],
  ['Hourglass Sand', 'The drinker acts first in the next fight', 'time,sand'], ['Chain Weed', 'The drinker can\'t be moved for 1 minute', 'chain,stone'], ['Void Pearl', 'The drinker becomes hard to see', 'void,silence'],
  ['Crown Saffron', 'The drinker has advantage on Persuasion', 'crown,song'], ['Chaos Mushroom', 'Each dose has a random extra effect', 'chaos,luck'], ['Silence Lily', 'The drinker makes no sound for 1 hour', 'silence,shadow'],
  ['Truth Bark', 'The drinker can\'t be lied to for 1 minute', 'truth,mind'], ['Bloodroot', 'The drinker gains 1d6 temporary hit points', 'flesh,flame'], ['Owlbear Musk', 'The drinker has advantage on Animal Handling', 'beast,mind'],
  ['Glacier Melt', 'Doses never spoil', 'frost,time'], ['Ghost Orchid', 'The drinker sees invisible creatures for 1 minute', 'spirit,truth'], ['Star Nectar', 'Each dose restores a 1st-level spell slot', 'aether,radiant']];
const P_TECH = {
  Steeping: [['Cold Steep', 'Wis (Nature)', 12, 'frost,balm'], ['Hot Steep', 'Con (Athletics)', 13, 'flame,life'], ['Moonlit Steep', 'Wis (Religion)', 15, 'radiant,dream'], ['Blood Steep', 'Wis (Medicine)', 16, 'flesh,doom'],
    ['Salt Brine', 'Wis (Survival)', 13, 'tide,stone'], ['Grave Steep', 'Wis (Religion)', 16, 'rot,spirit'], ['Honey Steep', 'Wis (Nature)', 13, 'balm,luck'], ['Storm Steep', 'Int (Arcana)', 16, 'storm,chaos'],
    ['Shadow Steep', 'Dex (Stealth)', 15, 'shadow,silence'], ['Song Steep', 'Cha (Performance)', 14, 'song,spirit'], ['Sand Steep', 'Wis (Survival)', 13, 'sand,time'], ['Iron Steep', 'Str (Athletics)', 14, 'iron,stone']],
  Distilling: [['Copper Coil', 'Int (Investigation)', 14, 'iron,storm'], ['Glass Alembic', 'Dex (Sleight of Hand)', 15, 'truth,aether'], ['Triple Distill', 'Int (Investigation)', 16, 'order,time'], ['Slow Drip', 'Wis (Insight)', 13, 'balm,time'],
    ['Flash Boil', 'Con (Athletics)', 15, 'flame,chaos'], ['Frost Condenser', 'Int (Arcana)', 15, 'frost,order'], ['Spirit Still', 'Wis (Religion)', 16, 'spirit,radiant'], ['Dream Vapour', 'Wis (Insight)', 16, 'dream,mind'],
    ['Venom Filter', 'Wis (Medicine)', 15, 'venom,truth'], ['Tide Still', 'Wis (Nature)', 14, 'tide,life'], ['Void Funnel', 'Int (Arcana)', 17, 'void,silence'], ['Crown Still', 'Cha (Persuasion)', 14, 'crown,luck']],
  Infusing: [['Herbal Infusion', 'Wis (Nature)', 12, 'life,balm'], ['Arcane Infusion', 'Int (Arcana)', 16, 'aether,mind'], ['Holy Infusion', 'Wis (Religion)', 15, 'radiant,life'], ['Beast Infusion', 'Wis (Animal Handling)', 14, 'beast,flesh'],
    ['Fire Infusion', 'Int (Arcana)', 15, 'flame,storm'], ['Frost Infusion', 'Int (Arcana)', 15, 'frost,tide'], ['Shadow Infusion', 'Cha (Deception)', 16, 'shadow,doom'], ['Luck Infusion', 'Dex (Sleight of Hand)', 13, 'luck,chaos'],
    ['Mind Infusion', 'Int (Investigation)', 16, 'mind,truth'], ['Song Infusion', 'Cha (Performance)', 14, 'song,dream'], ['Iron Infusion', 'Str (Athletics)', 13, 'iron,chain'], ['Time Infusion', 'Int (History)', 17, 'time,aether']],
  Bottling: [['Wax Seal', 'Dex (Sleight of Hand)', 12, 'order,stone'], ['Crystal Vial', 'Dex (Sleight of Hand)', 14, 'truth,radiant'], ['Lead Flask', 'Str (Athletics)', 13, 'iron,silence'], ['Living Gourd', 'Wis (Nature)', 14, 'life,beast'],
    ['Bone Vial', 'Wis (Medicine)', 15, 'rot,doom'], ['Smoked Glass', 'Dex (Stealth)', 14, 'shadow,flame'], ['Blessed Ampoule', 'Wis (Religion)', 15, 'radiant,spirit'], ['Frosted Flask', 'Con (Athletics)', 14, 'frost,time'],
    ['Seashell Vial', 'Wis (Nature)', 13, 'tide,song'], ['Gold Stopper', 'Cha (Persuasion)', 14, 'crown,luck'], ['Dream Bottle', 'Wis (Insight)', 16, 'dream,void'], ['Chained Flask', 'Str (Athletics)', 13, 'chain,order']]};
const P_EV = [['Boil Over', 'It foams over: -1 to the next check.', -1], ['Sweet Smell', 'It smells just right: +1 focus.', 1], ['Wrong Herb', 'A leaf of the wrong herb: -1 focus.', -1], ['Clear Colour', 'Advantage on the next check.', 1],
  ['Nosy Healer', 'A rival healer sniffs at your door. The DM notes a rumor.', 0], ['Cracked Flask', 'Replace a flask: no other change.', 0], ['Perfect Colour', 'It turns the exact colour: +2 focus.', 2], ['Curdled', 'It curdles: -1 focus.', -1],
  ['Old Herbalist', 'An old herbalist gives advice: +1 focus.', 1], ['Fumes', 'The fumes make you dizzy: -1 to the next check.', -1], ['Sick Child', 'You give a dose to a sick child: +1 renown.', 0], ['Glowing Drop', 'One drop glows: +1 focus.', 1]];

const B_MAT = [
  ['Linen Cloth', 'The banner never tears', 'order,life'], ['Silk Cloth', 'It catches the light: allies see it from far away', 'radiant,crown'], ['Wool Cloth', 'Allies near it don\'t feel cold', 'frost,balm'],
  ['Dragon Silk', 'Allies near it resist fire', 'flame,beast'], ['Cloud Silk', 'It flies even with no wind', 'storm,aether'], ['Spider Silk', 'It can be used as a rope', 'chain,venom'],
  ['Gold Thread', 'Merchants respect whoever carries it', 'crown,luck'], ['Silver Thread', 'Undead don\'t like to come near', 'radiant,spirit'], ['Iron Pole', 'The pole is a quarterstaff that can\'t break', 'iron,stone'],
  ['Ash Pole', 'Allies near it feel braver', 'life,radiant'], ['Bone Pole', 'Enemies near it feel uneasy', 'doom,rot'], ['Shadow Cloth', 'The banner can turn invisible', 'shadow,silence'],
  ['Sea Canvas', 'It never gets wet', 'tide,stone'], ['Desert Linen', 'It shades allies from heat', 'sand,balm'], ['Dream Cloth', 'Allies who sleep under it dream of home', 'dream,life'],
  ['Song Silk', 'It sings softly in the wind', 'song,storm'], ['Battle Rag', 'A torn flag from an old war: allies gain 1 temporary HP each round in battle', 'doom,iron'], ['Royal Velvet', 'Guards bow to it', 'crown,order'],
  ['Saint\'s Shroud', 'Allies near it have advantage on death saves', 'spirit,radiant'], ['Wolf Pelt Trim', 'Allies near it can track by scent', 'beast,life'], ['Storm Pennon', 'Allies near it resist lightning', 'storm,iron'],
  ['Clockwork Finial', 'It shows the time and the date', 'time,order'], ['Mirror Thread', 'It reflects magic gazes', 'truth,aether'], ['Chaos Dye', 'Its colours change with the mood of the bearer', 'chaos,mind'],
  ['Lucky Tassel', 'Once a day an ally near it rerolls a 1', 'luck,song'], ['Void Black Cloth', 'Divination can\'t see the bearer', 'void,silence'], ['Healer\'s Cross', 'Allies near it heal 1 extra HP from healing', 'life,balm'],
  ['Ghost Gauze', 'The spirits of fallen allies march with it', 'spirit,doom'], ['Thorn Trim', 'Anyone who grabs it takes 1d4 piercing', 'venom,beast'], ['Starcloth', 'It glows like a night sky', 'aether,radiant']];
const B_TECH = {
  Weaving: [['Plain Weave', 'Dex (Sleight of Hand)', 12, 'order,life'], ['Twill Weave', 'Dex (Sleight of Hand)', 13, 'iron,order'], ['Brocade', 'Int (History)', 15, 'crown,radiant'], ['Tapestry', 'Int (History)', 16, 'time,truth'],
    ['Storm Weave', 'Int (Arcana)', 16, 'storm,chaos'], ['Shadow Weave', 'Dex (Stealth)', 15, 'shadow,silence'], ['Song Weave', 'Cha (Performance)', 14, 'song,spirit'], ['Battle Weave', 'Str (Athletics)', 14, 'iron,doom'],
    ['Tide Weave', 'Wis (Nature)', 13, 'tide,balm'], ['Beast Weave', 'Wis (Animal Handling)', 14, 'beast,life'], ['Dream Weave', 'Wis (Insight)', 16, 'dream,mind'], ['Star Weave', 'Int (Arcana)', 17, 'aether,radiant']],
  Dyeing: [['Woad Blue', 'Wis (Nature)', 12, 'tide,frost'], ['Madder Red', 'Wis (Nature)', 13, 'flame,flesh'], ['Royal Purple', 'Cha (Persuasion)', 15, 'crown,luck'], ['Gold Leaf', 'Dex (Sleight of Hand)', 15, 'radiant,crown'],
    ['Ink Black', 'Dex (Stealth)', 14, 'shadow,doom'], ['Forest Green', 'Wis (Nature)', 13, 'life,beast'], ['Storm Grey', 'Int (Arcana)', 15, 'storm,stone'], ['Blood Dye', 'Con (Athletics)', 16, 'flesh,doom'],
    ['Sun Yellow', 'Wis (Religion)', 14, 'radiant,flame'], ['Moon White', 'Wis (Religion)', 15, 'radiant,dream'], ['Sand Ochre', 'Wis (Survival)', 13, 'sand,stone'], ['Chaos Swirl', 'Int (Arcana)', 16, 'chaos,luck']],
  Embroidering: [['House Crest', 'Int (History)', 13, 'crown,order'], ['Holy Symbol', 'Wis (Religion)', 14, 'radiant,spirit'], ['Battle Honours', 'Int (History)', 15, 'iron,truth'], ['Beast Emblem', 'Wis (Animal Handling)', 14, 'beast,flame'],
    ['Storm Bolt', 'Int (Arcana)', 15, 'storm,iron'], ['Skull and Bones', 'Cha (Intimidation)', 15, 'doom,rot'], ['Healing Hand', 'Wis (Medicine)', 14, 'life,balm'], ['Hidden Sigil', 'Dex (Stealth)', 16, 'shadow,void'],
    ['Musical Notes', 'Cha (Performance)', 13, 'song,luck'], ['Clock Face', 'Int (Investigation)', 15, 'time,order'], ['Dream Eye', 'Wis (Insight)', 16, 'dream,mind'], ['Wave Crest', 'Wis (Nature)', 13, 'tide,life']],
  Consecrating: [['Temple Blessing', 'Wis (Religion)', 15, 'radiant,spirit'], ['Battle Oath', 'Cha (Persuasion)', 14, 'truth,iron'], ['War Cry', 'Cha (Intimidation)', 15, 'doom,storm'], ['Crowned at Court', 'Cha (Persuasion)', 15, 'crown,order'],
    ['Night Vigil', 'Wis (Insight)', 14, 'silence,spirit'], ['Blood on the Field', 'Con (Athletics)', 16, 'flesh,doom'], ['March Song', 'Cha (Performance)', 13, 'song,life'], ['Storm Raising', 'Int (Arcana)', 17, 'storm,chaos'],
    ['Ancestor Calling', 'Int (History)', 16, 'spirit,time'], ['Beast Calling', 'Wis (Animal Handling)', 14, 'beast,storm'], ['Dream Vigil', 'Wis (Insight)', 16, 'dream,radiant'], ['Sea Blessing', 'Wis (Nature)', 14, 'tide,balm']]};
const B_EV = [['Loose Thread', 'A thread runs: -1 to the next check.', -1], ['Good Light', 'The colours glow: +1 focus.', 1], ['Moths', 'Moths got in: -1 focus.', -1], ['Steady Needle', 'Advantage on the next check.', 1],
  ['Herald\'s Question', 'A herald asks whose banner it is. The DM notes a rumor.', 0], ['Tangled Loom', 'Untangle the loom: no other change.', 0], ['Wind Lifts It', 'A gust lifts the cloth: +2 focus.', 2], ['Faded Dye', 'The dye fades: -1 focus.', -1],
  ['Old Standard-Bearer', 'An old soldier shares a story: +1 focus.', 1], ['Wrong Colour', 'You dyed the wrong colour: -1 to the next check.', -1], ['Soldiers Salute', 'Soldiers salute the banner: +1 renown.', 0], ['Proud Stitch', 'A perfect stitch: +1 focus.', 1]];

module.exports = {
  vehicle: { title: 'Vehicle', points: 'Momentum', nouns: ['Airship', 'War Wagon', 'Siege Engine', 'Longboat'], icon: '⛵', mat: V_MAT, tech: V_TECH, ev: V_EV },
  /*@EB{*/warforged: { title: 'Warforged Parts', points: 'Integration', nouns: ['Arm', 'Plating', 'Core', 'Integrated Blade'], icon: '🤖', mat: W_MAT, tech: W_TECH, ev: W_EV, bound: true, eb: true },/*}@EB*/
  golem: { title: 'Golem Heart', points: 'Pulse', nouns: ['Heart', 'Core', 'Engine', 'Spark'], icon: '🫀', mat: G_MAT, tech: G_TECH, ev: G_EV },
  still: { title: 'Potion Still', points: 'Potency', nouns: ['Elixir', 'Tonic', 'Draught', 'Philter'], icon: '⚗', mat: P_MAT, tech: P_TECH, ev: P_EV },
  banner: { title: 'Banner', points: 'Valor', nouns: ['Banner', 'Standard', 'Pennant', 'Gonfalon'], icon: '🚩', mat: B_MAT, tech: B_TECH, ev: B_EV },
};

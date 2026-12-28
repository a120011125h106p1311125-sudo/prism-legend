// v890 模組化第一段：怪物資料表（MONSTERS／BOSS_PROFILES／EVENT_BOSSES）自 home.js 拆出。
// 純資料、無函數依賴；index.html 在 home.js 之前載入，全域 const 供 home.js 使用。
const MONSTERS = [
  { id: 'slime', name: '史萊姆', icon: '🟢', race: '獸型', weakness: ['fire', 'pierce'], hp: 24, atk: 4, power: 6, dodge: 3, crit: 3, critDmg: 150, hit: 100, minWave: 1, nightOnly: true, spriteUrl: '../assets/sprites/slime-sprite-sheet.webp' },
  { id: 'wolf', name: '灰狼', icon: '🐺', race: '獸型', weakness: ['fire', 'poison'], hp: 32, atk: 7, power: 8, dodge: 8, crit: 8, critDmg: 150, hit: 100, minWave: 1, nightOnly: true, spriteUrl: '../assets/sprites/wolf-sprite-sheet.webp' },
  { id: 'goblin', name: '哥布林', icon: '👺', race: '人形', weakness: ['pierce', 'physical'], hp: 38, atk: 8, power: 10, dodge: 6, crit: 6, critDmg: 150, hit: 100, minWave: 2, nightOnly: true, spriteUrl: '../assets/sprites/goblin-sprite-sheet.webp' },
  { id: 'skeleton', name: '骷髏兵', icon: '💀', race: '不死', weakness: ['holy'], hp: 34, atk: 10, power: 11, dodge: 5, crit: 7, critDmg: 150, hit: 100, minWave: 3, nightOnly: true, spriteUrl: '../assets/sprites/skeleton-sprite-sheet.webp' },
  { id: 'orc', name: '半獸人', icon: '👹', race: '獸型', weakness: ['pierce', 'physical'], hp: 55, atk: 12, power: 15, dodge: 4, crit: 8, critDmg: 150, hit: 100, minWave: 4, nightOnly: true, spriteUrl: '../assets/sprites/orc-sprite-sheet.webp' },
  { id: 'dawn-hare', name: '晨霧野兔', icon: '🐇', race: '獸型', weakness: ['fire', 'physical'], hp: 26, atk: 5, power: 7, dodge: 9, crit: 5, critDmg: 150, hit: 100, minWave: 1, worldOnly: true, spriteUrl: '../assets/sprites/dawn-hare-sprite-sheet.webp' },
  { id: 'morning-squirrel', name: '晨霧松鼠', icon: '🐿️', race: '獸型', weakness: ['fire', 'pierce'], hp: 27, atk: 5, power: 8, dodge: 6, crit: 5, critDmg: 150, hit: 100, minWave: 1, worldOnly: true, spriteUrl: '../assets/sprites/morning-squirrel-sprite-sheet.webp' },
  { id: 'frost-yeti', spriteUrl: '../assets/sprites/frost-yeti-sprite-sheet.webp', name: '霜原雪怪', icon: '🧌', race: '巨人', weakness: ['fire', 'holy'], hp: 42, atk: 9, power: 12, dodge: 3, crit: 6, critDmg: 155, hit: 100, minWave: 1, worldOnly: true },
  { id: 'frost-bear', name: '霜冠冰熊', icon: '🐻‍❄️', race: '獸型', weakness: ['fire', 'lightning'], hp: 44, atk: 10, power: 13, dodge: 5, crit: 7, critDmg: 155, hit: 100, minWave: 1, worldOnly: true, spriteUrl: '../assets/sprites/frost-bear-sprite-sheet.webp' },
  { id: 'bog-wisp', spriteUrl: '../assets/sprites/bog-wisp-sprite-sheet.webp', name: '沼靈鬼火', icon: '👻', race: '不死', weakness: ['holy', 'fire'], hp: 38, atk: 10, power: 12, dodge: 6, crit: 7, critDmg: 155, hit: 100, minWave: 1, worldOnly: true },
  { id: 'candle-wisp', name: '燭鈴幽靈', icon: '🕯️', race: '不死', weakness: ['fire', 'holy'], hp: 36, atk: 10, power: 12, dodge: 7, crit: 7, critDmg: 155, hit: 100, minWave: 1, worldOnly: true, spriteUrl: '../assets/sprites/candle-wisp-sprite-sheet.webp' },
  { id: 'thorn-dryad', name: '荊棘樹精', icon: '🌿', race: '人形', weakness: ['fire', 'pierce'], hp: 45, atk: 10, power: 13, dodge: 6, crit: 6, critDmg: 155, hit: 100, minWave: 1, worldOnly: true, spriteUrl: '../assets/sprites/thorn-dryad-sprite-sheet.webp' },
  { id: 'ruin-golem', name: '遺跡石衛', icon: '🗿', race: '巨人', weakness: ['holy', 'pierce'], hp: 58, atk: 11, power: 15, dodge: 3, crit: 5, critDmg: 155, hit: 100, minWave: 1, worldOnly: true, spriteUrl: '../assets/sprites/ruin-golem-sprite-sheet.webp' },
  { id: 'reef-maw', name: '礁淵鰐獸', icon: '🐊', race: '龍族', weakness: ['lightning', 'holy'], hp: 52, atk: 12, power: 16, dodge: 5, crit: 7, critDmg: 155, hit: 100, minWave: 1, worldOnly: true, spriteUrl: '../assets/sprites/reef-maw-sprite-sheet.webp' },
  { id: 'cloud-harpy', name: '雲風鷹身女妖', icon: '🪽', race: '人形', weakness: ['lightning', 'holy'], hp: 50, atk: 13, power: 16, dodge: 8, crit: 8, critDmg: 155, hit: 100, minWave: 1, worldOnly: true, spriteUrl: '../assets/sprites/cloud-harpy-sprite-sheet.webp' },
  { id: 'canyon-salamander', name: '熔窟蠑螈', icon: '🦎', race: '獸型', weakness: ['water', 'holy'], hp: 64, atk: 14, power: 18, dodge: 4, crit: 8, critDmg: 155, hit: 100, minWave: 1, worldOnly: true, spriteUrl: '../assets/sprites/canyon-salamander-sprite-sheet.webp' },
  { id: 'meadow-bee', name: '草原針蜂', icon: '🐝', race: '蟲族', weakness: ['wind', 'physical'], hp: 24, atk: 5, power: 7, dodge: 8, crit: 6, critDmg: 150, hit: 100, minWave: 1, worldOnly: true, spriteUrl: '../assets/sprites/meadow-bee-sprite-sheet.webp' },
  { id: 'brook-crab', name: '溪岸硬殼蟹', icon: '🦀', race: '蟲族', weakness: ['pierce', 'water'], hp: 28, atk: 5, power: 8, dodge: 4, crit: 4, critDmg: 150, hit: 100, minWave: 1, worldOnly: true, spriteUrl: '../assets/sprites/brook-crab-sprite-sheet.webp' },
  { id: 'ice-bat', name: '冰洞蝠', icon: '🦇', race: '不死', weakness: ['fire', 'holy'], hp: 34, atk: 8, power: 10, dodge: 10, crit: 7, critDmg: 155, hit: 100, minWave: 1, worldOnly: true, spriteUrl: '../assets/sprites/ice-bat-sprite-sheet.webp' },
  { id: 'snow-fox', name: '霜尾雪狐', icon: '🦊', race: '獸型', weakness: ['fire', 'lightning'], hp: 36, atk: 8, power: 11, dodge: 9, crit: 7, critDmg: 155, hit: 100, minWave: 1, worldOnly: true, spriteUrl: '../assets/sprites/snow-fox-sprite-sheet.webp' },
  { id: 'ice-tail-wolf', name: '冰尾狼', icon: '🐺', race: '獸型', weakness: ['fire', 'lightning'], hp: 38, atk: 9, power: 12, dodge: 9, crit: 7, critDmg: 155, hit: 100, minWave: 1, worldOnly: true, spriteUrl: '../assets/sprites/ice-tail-wolf-sprite-sheet.webp' },
  { id: 'bog-moss', name: '沼地苔妖', icon: '🍄', race: '不死', weakness: ['holy', 'fire'], hp: 36, atk: 9, power: 11, dodge: 5, crit: 5, critDmg: 155, hit: 100, minWave: 1, worldOnly: true, spriteUrl: '../assets/sprites/bog-moss-sprite-sheet.webp' },
  { id: 'mud-lizard', spriteUrl: '../assets/sprites/mud-lizard-sprite-sheet.webp', name: '軟泥蜥蜴', icon: '🦎', race: '獸型', weakness: ['fire', 'pierce'], hp: 40, atk: 10, power: 13, dodge: 6, crit: 7, critDmg: 155, hit: 100, minWave: 1, worldOnly: true },
  { id: 'frog-druid', name: '沼霧蛙巫', icon: '🐸', race: '獸型', weakness: ['fire', 'pierce'], hp: 39, atk: 10, power: 13, dodge: 6, crit: 7, critDmg: 155, hit: 100, minWave: 1, worldOnly: true, spriteUrl: '../assets/sprites/frog-druid-sprite-sheet.webp' },
  { id: 'spore-fairy', name: '孢子精靈', icon: '🧚', race: '人形', weakness: ['fire', 'holy'], hp: 40, atk: 10, power: 12, dodge: 7, crit: 7, critDmg: 155, hit: 100, minWave: 1, worldOnly: true, spriteUrl: '../assets/sprites/spore-fairy-sprite-sheet.webp' },
  { id: 'bramble-wolf', name: '荊棘灰狼', icon: '🐺', race: '獸型', weakness: ['fire', 'pierce'], hp: 44, atk: 11, power: 14, dodge: 7, crit: 8, critDmg: 155, hit: 100, minWave: 1, worldOnly: true, spriteUrl: '../assets/sprites/bramble-wolf-sprite-sheet.webp' },
  { id: 'cursed-guard', spriteUrl: '../assets/sprites/gateguard-sprite-sheet.webp', name: '詛咒石衛兵', icon: '🗿', race: '不死', weakness: ['holy', 'pierce'], hp: 50, atk: 11, power: 14, dodge: 4, crit: 6, critDmg: 155, hit: 100, minWave: 1, worldOnly: true },
  { id: 'ember-bat-queen', name: '赤焰蝠后', icon: '🦇', race: '惡魔', weakness: ['water', 'holy'], hp: 48, atk: 12, power: 15, dodge: 8, crit: 8, critDmg: 155, hit: 100, minWave: 1, worldOnly: true, spriteUrl: '../assets/sprites/ember-bat-queen-sprite-sheet.webp' },
  { id: 'ruin-spirit', name: '遺跡守靈', icon: '👻', race: '不死', weakness: ['holy', 'fire'], hp: 46, atk: 12, power: 14, dodge: 7, crit: 8, critDmg: 155, hit: 100, minWave: 1, worldOnly: true, spriteUrl: '../assets/sprites/ruin-spirit-sprite-sheet.webp' },
  { id: 'reef-crab', name: '珊瑚甲蟹', icon: '🦀', race: '蟲族', weakness: ['pierce', 'lightning'], hp: 50, atk: 11, power: 15, dodge: 4, crit: 6, critDmg: 155, hit: 100, minWave: 1, worldOnly: true, spriteUrl: '../assets/sprites/reef-crab-sprite-sheet.webp' },
  { id: 'tide-koi', name: '潮鱗錦鯉獸', icon: '🐟', race: '龍族', weakness: ['lightning', 'holy'], hp: 48, atk: 12, power: 15, dodge: 7, crit: 7, critDmg: 155, hit: 100, minWave: 1, worldOnly: true, spriteUrl: '../assets/sprites/tide-koi-sprite-sheet.webp' },
  { id: 'wind-sprite', name: '雲嵐風靈', icon: '🌀', race: '人形', weakness: ['holy', 'lightning'], hp: 46, atk: 12, power: 15, dodge: 9, crit: 8, critDmg: 155, hit: 100, minWave: 1, worldOnly: true, spriteUrl: '../assets/sprites/wind-sprite-sprite-sheet.webp' },
  { id: 'thunder-bat', name: '雷翼蝠', icon: '🦇', race: '不死', weakness: ['fire', 'holy'], hp: 48, atk: 12, power: 15, dodge: 8, crit: 8, critDmg: 155, hit: 100, minWave: 1, worldOnly: true, spriteUrl: '../assets/sprites/thunder-bat-sprite-sheet.webp' },
  { id: 'ember-imp', name: '餘燼小惡魔', icon: '👺', race: '人形', weakness: ['water', 'holy'], hp: 56, atk: 13, power: 17, dodge: 6, crit: 8, critDmg: 155, hit: 100, minWave: 1, worldOnly: true, spriteUrl: '../assets/sprites/ember-imp-sprite-sheet.webp' },
  { id: 'magma-basilisk', name: '熔岩蜥王', icon: '🦖', race: '龍族', weakness: ['water', 'holy'], hp: 62, atk: 14, power: 18, dodge: 5, crit: 8, critDmg: 155, hit: 100, minWave: 1, worldOnly: true, spriteUrl: '../assets/sprites/magma-basilisk-sprite-sheet.webp' },
  { id: 'eclipse-owl', name: '日蝕梟', icon: '🦉', race: '飛禽', weakness: ['water', 'holy'], hp: 54, atk: 13, power: 17, dodge: 9, crit: 9, critDmg: 155, hit: 100, minWave: 1, worldOnly: true, spriteUrl: '../assets/sprites/eclipse-owl-sprite-sheet.webp' },
  { id: 'thunder-feather-eagle', name: '雷羽鷹', icon: '🦅', race: '飛禽', weakness: ['ice', 'pierce'], hp: 69, atk: 17, power: 21, dodge: 4, crit: 5, critDmg: 155, hit: 100, minWave: 1, worldOnly: true, spriteUrl: '../assets/sprites/thunder-feather-eagle-sprite-sheet.webp' },
  { id: 'arc-lizard', name: '電弧蜥', icon: '🦎', race: '獸型', weakness: ['ice', 'water'], hp: 71, atk: 18, power: 22, dodge: 5, crit: 6, critDmg: 155, hit: 100, minWave: 1, worldOnly: true, spriteUrl: '../assets/sprites/arc-lizard-sprite-sheet.webp' },
  { id: 'cloud-sheep', name: '雲端羊', icon: '🐑', race: '獸型', weakness: ['fire', 'physical'], hp: 73, atk: 17, power: 23, dodge: 6, crit: 7, critDmg: 155, hit: 100, minWave: 1, worldOnly: true, spriteUrl: '../assets/sprites/cloud-sheep-sprite-sheet.webp' },
  { id: 'storm-spirit', name: '風暴精', icon: '🌩️', race: '惡魔', weakness: ['holy', 'ice'], hp: 75, atk: 18, power: 21, dodge: 7, crit: 8, critDmg: 155, hit: 100, minWave: 1, worldOnly: true, spriteUrl: '../assets/sprites/storm-spirit-sprite-sheet.webp' },
  { id: 'page-sprite', name: '書頁精', icon: '📖', race: '惡魔', weakness: ['fire', 'holy'], hp: 78, atk: 18, power: 22, dodge: 8, crit: 8, critDmg: 155, hit: 100, minWave: 1, worldOnly: true, spriteUrl: '../assets/sprites/page-sprite-sprite-sheet.webp' },
  { id: 'clock-guardian', name: '時鐘守衛', icon: '🕰️', race: '巨人', weakness: ['lightning', 'pierce'], hp: 92, atk: 17, power: 23, dodge: 4, crit: 7, critDmg: 155, hit: 100, minWave: 1, worldOnly: true, spriteUrl: '../assets/sprites/clock-guardian-sprite-sheet.webp' },
  { id: 'ink-slime', name: '墨水史萊姆', icon: '🖋️', race: '惡魔', weakness: ['fire', 'holy'], hp: 84, atk: 18, power: 22, dodge: 6, crit: 9, critDmg: 160, hit: 100, minWave: 1, worldOnly: true, spriteUrl: '../assets/sprites/ink-slime-sprite-sheet.webp' },
  { id: 'starchart-owl', name: '星圖鳥', icon: '🦉', race: '飛禽', weakness: ['lightning', 'pierce'], hp: 76, atk: 19, power: 23, dodge: 9, crit: 10, critDmg: 160, hit: 102, minWave: 1, worldOnly: true, spriteUrl: '../assets/sprites/starchart-owl-sprite-sheet.webp' },
  { id: 'coral-crab', name: '珊瑚蟹', icon: '🦀', race: '蟲族', weakness: ['pierce', 'lightning'], hp: 62, atk: 15, power: 19, dodge: 4, crit: 5, critDmg: 155, hit: 100, minWave: 1, worldOnly: true, spriteUrl: '../assets/sprites/coral-crab-sprite-sheet.webp' },
  { id: 'lantern-fish', name: '燈籠魚', icon: '🐡', race: '獸型', weakness: ['lightning', 'pierce'], hp: 64, atk: 16, power: 20, dodge: 5, crit: 6, critDmg: 155, hit: 100, minWave: 1, worldOnly: true, spriteUrl: '../assets/sprites/lantern-fish-sprite-sheet.webp' },
  { id: 'shell-knight', name: '貝殼騎士', icon: '🐚', race: '人形', weakness: ['lightning', 'physical'], hp: 66, atk: 15, power: 21, dodge: 6, crit: 7, critDmg: 155, hit: 100, minWave: 1, worldOnly: true, spriteUrl: '../assets/sprites/shell-knight-sprite-sheet.webp' },
  { id: 'anemone-spirit', name: '海葵精', icon: '🪸', race: '軟體', weakness: ['fire', 'lightning'], hp: 68, atk: 16, power: 19, dodge: 7, crit: 8, critDmg: 155, hit: 100, minWave: 1, worldOnly: true, spriteUrl: '../assets/sprites/anemone-spirit-sprite-sheet.webp' },
  { id: 'gear-rat', name: '齒輪鼠', icon: '🐀', race: '獸型', weakness: ['lightning', 'physical'], hp: 55, atk: 13, power: 17, dodge: 4, crit: 5, critDmg: 155, hit: 100, minWave: 1, worldOnly: true, spriteUrl: '../assets/sprites/gear-rat-sprite-sheet.webp' },
  { id: 'steam-puppet', name: '蒸汽傀儡', icon: '🤖', race: '巨人', weakness: ['water', 'lightning'], hp: 57, atk: 14, power: 18, dodge: 5, crit: 6, critDmg: 155, hit: 100, minWave: 1, worldOnly: true, spriteUrl: '../assets/sprites/steam-puppet-sprite-sheet.webp' },
  { id: 'clockwork-bird', name: '發條鳥', icon: '🐦', race: '飛禽', weakness: ['lightning', 'wind'], hp: 59, atk: 13, power: 19, dodge: 6, crit: 7, critDmg: 155, hit: 100, minWave: 1, worldOnly: true, spriteUrl: '../assets/sprites/clockwork-bird-sprite-sheet.webp' },
  { id: 'furnace-fire-spirit', name: '熔爐火精', icon: '🔥', race: '惡魔', weakness: ['water', 'ice'], hp: 61, atk: 14, power: 17, dodge: 7, crit: 8, critDmg: 155, hit: 100, minWave: 1, worldOnly: true, spriteUrl: '../assets/sprites/furnace-fire-spirit-sprite-sheet.webp' },
  { id: 'tombstone-skeleton', name: '墓碑骷髏', icon: '💀', race: '不死', weakness: ['holy', 'physical'], hp: 48, atk: 12, power: 15, dodge: 4, crit: 5, critDmg: 155, hit: 100, minWave: 1, worldOnly: true, spriteUrl: '../assets/sprites/tombstone-skeleton-sprite-sheet.webp' },
  { id: 'candle-ghost', name: '燭火幽靈', icon: '🕯️', race: '不死', weakness: ['holy', 'wind'], hp: 50, atk: 13, power: 16, dodge: 5, crit: 6, critDmg: 155, hit: 100, minWave: 1, worldOnly: true, spriteUrl: '../assets/sprites/candle-ghost-sprite-sheet.webp' },
  { id: 'grave-rat', name: '掘墓鼠', icon: '🐀', race: '獸型', weakness: ['fire', 'poison'], hp: 52, atk: 12, power: 17, dodge: 6, crit: 7, critDmg: 155, hit: 100, minWave: 1, worldOnly: true, spriteUrl: '../assets/sprites/grave-rat-sprite-sheet.webp' },
  { id: 'gargoyle', name: '石像鬼', icon: '🗿', race: '惡魔', weakness: ['holy', 'lightning'], hp: 54, atk: 13, power: 15, dodge: 7, crit: 8, critDmg: 155, hit: 100, minWave: 1, worldOnly: true, spriteUrl: '../assets/sprites/gargoyle-sprite-sheet.webp' },
  { id: 'bamboo-stick-insect', name: '竹節蟲', icon: '🦗', race: '蟲族', weakness: ['fire', 'wind'], hp: 41, atk: 10, power: 13, dodge: 4, crit: 5, critDmg: 155, hit: 100, minWave: 1, worldOnly: true, spriteUrl: '../assets/sprites/bamboo-stick-insect-sprite-sheet.webp' },
  { id: 'teal-bamboo-snake', name: '青竹蛇', icon: '🐍', race: '蛇族', weakness: ['ice', 'pierce'], hp: 43, atk: 11, power: 14, dodge: 5, crit: 6, critDmg: 155, hit: 100, minWave: 1, worldOnly: true, spriteUrl: '../assets/sprites/teal-bamboo-snake-sprite-sheet.webp' },
  { id: 'straw-hat-tanuki', name: '笠帽狸貓', icon: '🦝', race: '獸型', weakness: ['fire', 'physical'], hp: 45, atk: 10, power: 15, dodge: 6, crit: 7, critDmg: 155, hit: 100, minWave: 1, worldOnly: true, spriteUrl: '../assets/sprites/straw-hat-tanuki-sprite-sheet.webp' },
  { id: 'bamboo-tube-puppet', name: '竹筒傀儡', icon: '🎋', race: '不死', weakness: ['fire', 'holy'], hp: 47, atk: 11, power: 13, dodge: 7, crit: 8, critDmg: 155, hit: 100, minWave: 1, worldOnly: true, spriteUrl: '../assets/sprites/bamboo-tube-puppet-sprite-sheet.webp' },
  { id: 'sakura-petal-sprite', name: '櫻瓣精', icon: '🌸', race: '蟲族', weakness: ['fire', 'wind'], hp: 34, atk: 8, power: 11, dodge: 4, crit: 5, critDmg: 155, hit: 100, minWave: 1, worldOnly: true, spriteUrl: '../assets/sprites/sakura-petal-sprite-sprite-sheet.webp' },
  { id: 'valley-koi', name: '溪谷鯉妖', icon: '🐟', race: '獸型', weakness: ['lightning', 'pierce'], hp: 36, atk: 9, power: 12, dodge: 5, crit: 6, critDmg: 155, hit: 100, minWave: 1, worldOnly: true, spriteUrl: '../assets/sprites/valley-koi-sprite-sheet.webp' },
  { id: 'flower-umbrella-tanuki', name: '花傘狸', icon: '🦝', race: '獸型', weakness: ['fire', 'physical'], hp: 38, atk: 8, power: 13, dodge: 6, crit: 7, critDmg: 155, hit: 100, minWave: 1, worldOnly: true, spriteUrl: '../assets/sprites/flower-umbrella-tanuki-sprite-sheet.webp' },
  { id: 'honeybee-attendant', name: '採蜜蜂后侍從', icon: '🐝', race: '蟲族', weakness: ['wind', 'fire'], hp: 40, atk: 9, power: 11, dodge: 7, crit: 8, critDmg: 155, hit: 100, minWave: 1, worldOnly: true, spriteUrl: '../assets/sprites/honeybee-attendant-sprite-sheet.webp' },
  { id: 'shadow-wisp', name: '蝕影鬼火', icon: '🕯️', race: '不死', weakness: ['holy', 'fire'], hp: 52, atk: 14, power: 17, dodge: 7, crit: 8, critDmg: 155, hit: 100, minWave: 1, worldOnly: true, spriteUrl: '../assets/sprites/shadow-wisp-sprite-sheet.webp' },
  { id: 'abyss-eel', name: '深淵電鰻', icon: '🐍', race: '龍族', weakness: ['lightning', 'holy'], hp: 56, atk: 14, power: 18, dodge: 8, crit: 8, critDmg: 155, hit: 100, minWave: 1, worldOnly: true, spriteUrl: '../assets/sprites/abyss-eel-sprite-sheet.webp' },
  { id: 'pearl-jelly', name: '珠光水母', icon: '🪼', race: '軟體', weakness: ['lightning', 'pierce'], hp: 58, atk: 13, power: 17, dodge: 5, crit: 7, critDmg: 155, hit: 100, minWave: 1, worldOnly: true, spriteUrl: '../assets/sprites/pearl-jelly-sprite-sheet.webp' },
  { id: 'grain-sparrow', name: '金穗雀', icon: '🐦', race: '飛禽', weakness: ['wind', 'physical'], hp: 28, atk: 6, power: 8, dodge: 10, crit: 6, critDmg: 150, hit: 100, minWave: 1, worldOnly: true, spriteUrl: '../assets/sprites/grain-sparrow-sprite-sheet.webp', spriteNativeLeft: true },
  { id: 'meadow-mole', name: '田畦掘土獸', icon: '🦫', race: '獸型', weakness: ['fire', 'pierce'], hp: 32, atk: 6, power: 9, dodge: 4, crit: 5, critDmg: 150, hit: 100, minWave: 1, worldOnly: true, spriteUrl: '../assets/sprites/meadow-mole-sprite-sheet.webp' },
  { id: 'straw-warden', name: '麥稈稻草人', icon: '🎃', race: '不死', weakness: ['fire', 'holy'], hp: 34, atk: 8, power: 11, dodge: 3, crit: 5, critDmg: 155, hit: 100, minWave: 1, worldOnly: true, spriteUrl: '../assets/sprites/straw-warden-sprite-sheet.webp' },
  { id: 'meteor-golem', name: '隕石岩衛', icon: '🗿', race: '巨人', weakness: ['holy', 'pierce'], hp: 58, atk: 15, power: 19, dodge: 3, crit: 6, critDmg: 155, hit: 100, minWave: 1, worldOnly: true, spriteUrl: '../assets/sprites/meteor-golem-sprite-sheet.webp' },
  { id: 'star-jackal', name: '星塵豺狼', icon: '🐺', race: '獸型', weakness: ['fire', 'holy'], hp: 54, atk: 15, power: 18, dodge: 9, crit: 9, critDmg: 160, hit: 100, minWave: 1, worldOnly: true, spriteUrl: '../assets/sprites/star-jackal-sprite-sheet.webp' },
  { id: 'void-moth', name: '蝕影夜蛾', icon: '🦋', race: '蟲族', weakness: ['wind', 'holy'], hp: 55, atk: 14, power: 18, dodge: 8, crit: 8, critDmg: 155, hit: 100, minWave: 1, worldOnly: true, spriteUrl: '../assets/sprites/void-moth-sprite-sheet.webp' },
  { id: 'sand-scorpion', name: '赤沙蠍', icon: '🦂', race: '蟲族', weakness: ['wind', 'pierce'], hp: 50, atk: 13, power: 16, dodge: 6, crit: 8, critDmg: 155, hit: 100, minWave: 1, worldOnly: true, spriteUrl: '../assets/sprites/sand-scorpion-sprite-sheet.webp' },
  { id: 'dune-hyena', name: '沙丘鬣狗', icon: '🐺', race: '獸型', weakness: ['fire', 'holy'], hp: 48, atk: 13, power: 16, dodge: 9, crit: 8, critDmg: 155, hit: 100, minWave: 1, worldOnly: true, spriteUrl: '../assets/sprites/dune-hyena-sprite-sheet.webp' },
  { id: 'sun-cobra', name: '烈日眼鏡蛇', icon: '🐍', race: '蛇族', weakness: ['ice', 'holy'], hp: 52, atk: 14, power: 17, dodge: 7, crit: 7, critDmg: 155, hit: 100, minWave: 1, worldOnly: true, spriteUrl: '../assets/sprites/sun-cobra-sprite-sheet.webp' },
  { id: 'cave-crawler', spriteUrl: '../assets/sprites/cave-crawler-sprite-sheet.webp', name: '洞窟蛛獸', icon: '🕷️', race: '蟲族', weakness: ['fire', 'pierce'], hp: 46, atk: 12, power: 15, dodge: 7, crit: 7, critDmg: 155, hit: 100, minWave: 1, worldOnly: true },
  { id: 'amber-miner-beetle', name: '琥珀礦甲蟲', icon: '🪲', race: '蟲族', weakness: ['pierce', 'ice'], hp: 48, atk: 12, power: 16, dodge: 5, crit: 7, critDmg: 155, hit: 100, minWave: 1, worldOnly: true, spriteUrl: '../assets/sprites/amber-miner-beetle-sprite-sheet.webp' },
  { id: 'crystal-bat', name: '水晶蝠', icon: '🦇', race: '不死', weakness: ['fire', 'holy'], hp: 44, atk: 12, power: 15, dodge: 10, crit: 8, critDmg: 155, hit: 100, minWave: 1, worldOnly: true, spriteUrl: '../assets/sprites/crystal-bat-sprite-sheet.webp' },
  { id: 'gem-lizard', name: '晶鱗蜥蜴', icon: '🦎', race: '龍族', weakness: ['ice', 'holy'], hp: 50, atk: 13, power: 16, dodge: 6, crit: 7, critDmg: 155, hit: 100, minWave: 1, worldOnly: true, spriteUrl: '../assets/sprites/gem-lizard-sprite-sheet.webp' },
  { id: 'flower-wraith', name: '花葬怨靈', icon: '👻', race: '不死', weakness: ['holy', 'fire'], hp: 45, atk: 11, power: 14, dodge: 7, crit: 7, critDmg: 155, hit: 100, minWave: 1, worldOnly: true, spriteUrl: '../assets/sprites/flower-wraith-sprite-sheet.webp' },
  { id: 'moon-bone-sentinel', name: '噬月骸骨衛', icon: '💀', race: '不死', weakness: ['holy', 'pierce'], hp: 52, atk: 13, power: 16, dodge: 6, crit: 8, critDmg: 155, hit: 100, minWave: 1, worldOnly: true, spriteUrl: '../assets/sprites/moon-bone-sentinel-sprite-sheet.webp' },
  { id: 'core-chain-sentinel', name: '赤鋼鎚鏊兵', icon: '⚙️', race: '巨人', weakness: ['ice', 'holy'], hp: 62, atk: 14, power: 18, dodge: 4, crit: 8, critDmg: 155, hit: 100, minWave: 1, worldOnly: true, spriteUrl: '../assets/sprites/core-chain-sentinel-sprite-sheet.webp' },
  { id: 'wheat-beetle', spriteUrl: '../assets/sprites/morning-dew-beetle-sprite-sheet.webp', name: '金麥甲蟲', icon: '🪲', race: '蟲族', weakness: ['wind', 'pierce'], hp: 30, atk: 7, power: 10, dodge: 5, crit: 6, critDmg: 150, hit: 100, minWave: 1, worldOnly: true },
  { id: 'scarab-knight', name: '金鎧甲騎', icon: '🪲', race: '蟲族', weakness: ['pierce', 'wind'], hp: 38, atk: 8, power: 11, dodge: 4, crit: 6, critDmg: 155, hit: 100, minWave: 1, worldOnly: true, spriteUrl: '../assets/sprites/scarab-knight-sprite-sheet.webp' },
  { id: 'crystal-slime', name: '水晶史萊姆', icon: '🫧', race: '獸型', weakness: ['lightning', 'ice'], hp: 48, atk: 12, power: 15, dodge: 5, crit: 6, critDmg: 155, hit: 100, minWave: 1, worldOnly: true, spriteUrl: '../assets/sprites/crystal-slime-sprite-sheet.webp' },
  { id: 'sun-vulture', name: '烈日禿鷲', icon: '🦅', race: '飛禽', weakness: ['wind', 'holy'], hp: 50, atk: 14, power: 17, dodge: 8, crit: 8, critDmg: 155, hit: 100, minWave: 1, worldOnly: true, spriteUrl: '../assets/sprites/sun-vulture-sprite-sheet.webp' },
  { id: 'star-wisp', name: '星塵鬼火', icon: '✨', race: '不死', weakness: ['holy', 'lightning'], hp: 56, atk: 15, power: 18, dodge: 7, crit: 8, critDmg: 155, hit: 100, minWave: 1, worldOnly: true, spriteUrl: '../assets/sprites/star-wisp-sprite-sheet.webp' },
  { id: 'corona-ravager', name: '日冕掠羽', icon: '🦅', race: '飛禽', weakness: ['water', 'holy'], hp: 57, atk: 15, power: 19, dodge: 9, crit: 9, critDmg: 160, hit: 100, minWave: 1, worldOnly: true, spriteUrl: '../assets/sprites/corona-ravager-sprite-sheet.webp' },
  { id: 'abyss-rorqual', name: '深淵長鬚鯨', icon: '🐋', race: '鯨族', weakness: ['lightning', 'holy'], hp: 60, atk: 14, power: 18, dodge: 6, crit: 7, critDmg: 155, hit: 100, minWave: 1, worldOnly: true, spriteUrl: '../assets/sprites/abyss-rorqual-sprite-sheet.webp' },
  { id: 'eclipse-revenant', name: '日蝕枯骸', icon: '💀', race: '不死', weakness: ['water', 'holy'], hp: 58, atk: 14, power: 18, dodge: 5, crit: 8, critDmg: 155, hit: 100, minWave: 1, worldOnly: true, spriteUrl: '../assets/sprites/eclipse-revenant-sprite-sheet.webp' },
  { id: 'abyss-seal', name: '深淵海豹', icon: '🦭', race: '獸型', weakness: ['lightning', 'holy'], hp: 59, atk: 15, power: 18, dodge: 8, crit: 8, critDmg: 155, hit: 100, minWave: 1, worldOnly: true, spriteUrl: '../assets/sprites/abyss-seal-sprite-sheet.webp' },
  { id: 'boss', name: '攻城巨人', icon: '👿', race: '巨人', weakness: ['holy', 'fire'], hp: 170, atk: 20, power: 28, dodge: 8, crit: 12, critDmg: 160, hit: 100, minWave: 5, spriteUrl: '../assets/sprites/boss-sprite-sheet.webp' },
  { id: 'siege-rhino', name: '鐵背攻城巨犀', icon: '🦏', race: '巨人', weakness: ['holy', 'pierce'], hp: 190, atk: 18, power: 30, dodge: 4, crit: 8, critDmg: 160, hit: 100, minWave: 5, siegeBoss: true, spriteUrl: '../assets/sprites/siege-rhino-sprite-sheet.webp' },
  { id: 'siege-octopus', name: '霧港吞城巨章', icon: '🐙', race: '惡魔', weakness: ['lightning', 'holy'], hp: 175, atk: 21, power: 30, dodge: 10, crit: 10, critDmg: 165, hit: 100, minWave: 5, siegeBoss: true, spriteUrl: '../assets/sprites/siege-octopus-sprite-sheet.webp' },
  { id: 'rift-ferryman', name: '裂星擺渡靈', icon: '🏮', race: '不死', weakness: ["holy", "fire"], hp: 52, atk: 12, power: 17, dodge: 5, crit: 7, critDmg: 160, hit: 102, minWave: 1, worldOnly: true, spriteUrl: '../assets/sprites/rift-ferryman-sprite-sheet.webp' },
  { id: 'starshard-crab', name: '星屑寄居蟹', icon: '🦀', race: '蟲族', weakness: ["pierce", "lightning"], hp: 55, atk: 12, power: 18, dodge: 6, crit: 8, critDmg: 160, hit: 102, minWave: 1, worldOnly: true, spriteUrl: '../assets/sprites/starshard-crab-sprite-sheet.webp' },
  { id: 'void-jelly', name: '虛空水母', icon: '🪼', race: '軟體', weakness: ["lightning", "fire"], hp: 58, atk: 13, power: 19, dodge: 7, crit: 9, critDmg: 160, hit: 102, minWave: 1, worldOnly: true, spriteUrl: '../assets/sprites/void-jelly-sprite-sheet.webp' },
  { id: 'comet-fox', name: '彗尾小狐', icon: '🦊', race: '獸型', weakness: ["water", "ice"], hp: 61, atk: 13, power: 20, dodge: 8, crit: 10, critDmg: 160, hit: 102, minWave: 1, worldOnly: true, spriteUrl: '../assets/sprites/comet-fox-sprite-sheet.webp' },
  { id: 'rift-moth', name: '裂隙星蛾', icon: '🦋', race: '蟲族', weakness: ["fire", "wind"], hp: 64, atk: 14, power: 21, dodge: 9, crit: 7, critDmg: 160, hit: 102, minWave: 1, worldOnly: true, spriteUrl: '../assets/sprites/rift-moth-sprite-sheet.webp' },
  { id: 'anchor-golem', name: '星錨魔像', icon: '⚓', race: '巨人', weakness: ["lightning", "pierce"], hp: 67, atk: 14, power: 22, dodge: 5, crit: 8, critDmg: 160, hit: 102, minWave: 1, worldOnly: true, spriteUrl: '../assets/sprites/anchor-golem-sprite-sheet.webp' },
  { id: 'shard-scorpion', name: '星屑毒蠍', icon: '🦂', race: '蟲族', weakness: ["ice", "water"], hp: 59, atk: 14, power: 19, dodge: 5, crit: 7, critDmg: 160, hit: 102, minWave: 1, worldOnly: true, spriteUrl: '../assets/sprites/shard-scorpion-sprite-sheet.webp' },
  { id: 'dust-jackal', name: '塵星胡狼', icon: '🐺', race: '獸型', weakness: ["fire", "holy"], hp: 62, atk: 14, power: 20, dodge: 6, crit: 8, critDmg: 160, hit: 102, minWave: 1, worldOnly: true, spriteUrl: '../assets/sprites/dust-jackal-sprite-sheet.webp' },
  { id: 'crystal-vulture', name: '晶羽禿鷲', icon: '🦅', race: '飛禽', weakness: ["ice", "pierce"], hp: 65, atk: 14, power: 21, dodge: 7, crit: 9, critDmg: 160, hit: 102, minWave: 1, worldOnly: true, spriteUrl: '../assets/sprites/crystal-vulture-sprite-sheet.webp' },
  { id: 'meteor-turtle', name: '隕星龜', icon: '🐢', race: '獸型', weakness: ["water", "lightning"], hp: 68, atk: 15, power: 22, dodge: 8, crit: 10, critDmg: 160, hit: 102, minWave: 1, worldOnly: true, spriteUrl: '../assets/sprites/meteor-turtle-sprite-sheet.webp' },
  { id: 'glass-snake', name: '琉璃沙蛇', icon: '🐍', race: '蛇族', weakness: ["ice", "wind"], hp: 71, atk: 15, power: 23, dodge: 9, crit: 7, critDmg: 160, hit: 102, minWave: 1, worldOnly: true, spriteUrl: '../assets/sprites/glass-snake-sprite-sheet.webp' },
  { id: 'ruin-sentinel', name: '星骸哨兵', icon: '🗿', race: '巨人', weakness: ["holy", "pierce"], hp: 74, atk: 16, power: 24, dodge: 5, crit: 8, critDmg: 160, hit: 102, minWave: 1, worldOnly: true, spriteUrl: '../assets/sprites/ruin-sentinel-sprite-sheet.webp' },
  { id: 'star-koi', name: '星河錦鯉', icon: '🐟', race: '龍族', weakness: ["lightning", "pierce"], hp: 66, atk: 15, power: 21, dodge: 5, crit: 7, critDmg: 160, hit: 102, minWave: 1, worldOnly: true, spriteUrl: '../assets/sprites/star-koi-sprite-sheet.webp' },
  { id: 'tide-spirit', name: '逆流潮靈', icon: '🌊', race: '軟體', weakness: ["fire", "lightning"], hp: 69, atk: 16, power: 22, dodge: 6, crit: 8, critDmg: 160, hit: 102, minWave: 1, worldOnly: true, spriteUrl: '../assets/sprites/tide-spirit-sprite-sheet.webp' },
  { id: 'moon-hippo', name: '月灣河馬', icon: '🦛', race: '獸型', weakness: ["poison", "pierce"], hp: 72, atk: 16, power: 23, dodge: 7, crit: 9, critDmg: 160, hit: 102, minWave: 1, worldOnly: true, spriteUrl: '../assets/sprites/moon-hippo-sprite-sheet.webp' },
  { id: 'nebula-eel', name: '星雲鰻', icon: '🐍', race: '龍族', weakness: ["ice", "pierce"], hp: 75, atk: 16, power: 24, dodge: 8, crit: 10, critDmg: 160, hit: 102, minWave: 1, worldOnly: true, spriteUrl: '../assets/sprites/nebula-eel-sprite-sheet.webp' },
  { id: 'lotus-fairy', name: '星蓮精', icon: '🪷', race: '人形', weakness: ["fire", "dark"], hp: 78, atk: 17, power: 25, dodge: 9, crit: 7, critDmg: 160, hit: 102, minWave: 1, worldOnly: true, spriteUrl: '../assets/sprites/lotus-fairy-sprite-sheet.webp' },
  { id: 'river-dragon-pup', name: '星河幼龍', icon: '🐉', race: '龍族', weakness: ["ice", "holy"], hp: 81, atk: 17, power: 26, dodge: 5, crit: 8, critDmg: 160, hit: 102, minWave: 1, worldOnly: true, spriteUrl: '../assets/sprites/river-dragon-pup-sprite-sheet.webp' },
  { id: 'beyond-butterfly', name: '彼岸蝶', icon: '🦋', race: '蟲族', weakness: ["fire", "wind"], hp: 73, atk: 17, power: 23, dodge: 5, crit: 7, critDmg: 160, hit: 102, minWave: 1, worldOnly: true, spriteUrl: '../assets/sprites/beyond-butterfly-sprite-sheet.webp' },
  { id: 'soul-lantern', name: '引魂燈靈', icon: '🏮', race: '不死', weakness: ["holy", "water"], hp: 76, atk: 17, power: 24, dodge: 6, crit: 8, critDmg: 160, hit: 102, minWave: 1, worldOnly: true, spriteUrl: '../assets/sprites/soul-lantern-sprite-sheet.webp' },
  { id: 'flower-maiden', name: '彼岸花娘', icon: '🌸', race: '人形', weakness: ["fire", "ice"], hp: 79, atk: 18, power: 25, dodge: 7, crit: 9, critDmg: 160, hit: 102, minWave: 1, worldOnly: true, spriteUrl: '../assets/sprites/flower-maiden-sprite-sheet.webp' },
  { id: 'grave-fox', name: '守墓狐', icon: '🦊', race: '獸型', weakness: ["holy", "lightning"], hp: 82, atk: 18, power: 26, dodge: 8, crit: 10, critDmg: 160, hit: 102, minWave: 1, worldOnly: true, spriteUrl: '../assets/sprites/grave-fox-sprite-sheet.webp' },
  { id: 'petal-golem', name: '花瓣魔像', icon: '🌺', race: '巨人', weakness: ["fire", "pierce"], hp: 85, atk: 18, power: 27, dodge: 9, crit: 7, critDmg: 160, hit: 102, minWave: 1, worldOnly: true, spriteUrl: '../assets/sprites/petal-golem-sprite-sheet.webp' },
  { id: 'dream-bee', name: '夢境蜂', icon: '🐝', race: '蟲族', weakness: ["wind", "fire"], hp: 88, atk: 19, power: 28, dodge: 5, crit: 8, critDmg: 160, hit: 102, minWave: 1, worldOnly: true, spriteUrl: '../assets/sprites/dream-bee-sprite-sheet.webp' },
  { id: 'void-angler', name: '虛空鮟鱇', icon: '🐡', race: '獸型', weakness: ["lightning", "holy"], hp: 80, atk: 18, power: 25, dodge: 5, crit: 7, critDmg: 160, hit: 102, minWave: 1, worldOnly: true, spriteUrl: '../assets/sprites/void-angler-sprite-sheet.webp' },
  { id: 'star-leech', name: '噬星水蛭', icon: '🪱', race: '軟體', weakness: ["fire", "poison"], hp: 83, atk: 19, power: 26, dodge: 6, crit: 8, critDmg: 160, hit: 102, minWave: 1, worldOnly: true, spriteUrl: '../assets/sprites/star-leech-sprite-sheet.webp' },
  { id: 'abyss-crab', name: '深淵巨蟹', icon: '🦀', race: '蟲族', weakness: ["pierce", "lightning"], hp: 86, atk: 19, power: 27, dodge: 7, crit: 9, critDmg: 160, hit: 102, minWave: 1, worldOnly: true, spriteUrl: '../assets/sprites/abyss-crab-sprite-sheet.webp' },
  { id: 'dark-jelly', name: '暗星水母', icon: '🪼', race: '軟體', weakness: ["holy", "fire"], hp: 89, atk: 20, power: 28, dodge: 8, crit: 10, critDmg: 160, hit: 102, minWave: 1, worldOnly: true, spriteUrl: '../assets/sprites/dark-jelly-sprite-sheet.webp' },
  { id: 'maw-worm', name: '巨口星蟲', icon: '🐛', race: '蟲族', weakness: ["ice", "pierce"], hp: 92, atk: 20, power: 29, dodge: 9, crit: 7, critDmg: 160, hit: 102, minWave: 1, worldOnly: true, spriteUrl: '../assets/sprites/maw-worm-sprite-sheet.webp' },
  { id: 'eclipse-shark', name: '蝕星鯊', icon: '🦈', race: '獸型', weakness: ["lightning", "holy"], hp: 95, atk: 20, power: 30, dodge: 5, crit: 8, critDmg: 160, hit: 102, minWave: 1, worldOnly: true, spriteUrl: '../assets/sprites/eclipse-shark-sprite-sheet.webp' },
  { id: 'clock-wraith', name: '終焉時靈', icon: '🕰️', race: '不死', weakness: ["holy", "lightning"], hp: 87, atk: 20, power: 27, dodge: 5, crit: 7, critDmg: 160, hit: 102, minWave: 1, worldOnly: true, spriteUrl: '../assets/sprites/clock-wraith-sprite-sheet.webp' },
  { id: 'mirror-knight', name: '鏡像騎士', icon: '🪞', race: '人形', weakness: ["dark", "pierce"], hp: 90, atk: 20, power: 28, dodge: 6, crit: 8, critDmg: 160, hit: 102, minWave: 1, worldOnly: true, spriteUrl: '../assets/sprites/mirror-knight-sprite-sheet.webp' },
  { id: 'void-priest', name: '虛空祭司', icon: '🔮', race: '人形', weakness: ["holy", "physical"], hp: 93, atk: 21, power: 29, dodge: 7, crit: 9, critDmg: 160, hit: 102, minWave: 1, worldOnly: true, spriteUrl: '../assets/sprites/void-priest-sprite-sheet.webp' },
  { id: 'star-reaper', name: '星鐮死神', icon: '💀', race: '不死', weakness: ["holy", "fire"], hp: 96, atk: 21, power: 30, dodge: 8, crit: 10, critDmg: 160, hit: 102, minWave: 1, worldOnly: true, spriteUrl: '../assets/sprites/star-reaper-sprite-sheet.webp' },
  { id: 'chain-golem', name: '鎖鏈魔像', icon: '⛓️', race: '巨人', weakness: ["lightning", "water"], hp: 99, atk: 22, power: 31, dodge: 9, crit: 7, critDmg: 160, hit: 102, minWave: 1, worldOnly: true, spriteUrl: '../assets/sprites/chain-golem-sprite-sheet.webp' },
  { id: 'fate-owl', name: '命運梟', icon: '🦉', race: '飛禽', weakness: ["dark", "pierce"], hp: 102, atk: 22, power: 32, dodge: 5, crit: 8, critDmg: 160, hit: 102, minWave: 1, worldOnly: true, spriteUrl: '../assets/sprites/fate-owl-sprite-sheet.webp' },
  { id: 'throne-guard', name: '王座近衛', icon: '🛡️', race: '人形', weakness: ["dark", "pierce"], hp: 94, atk: 22, power: 29, dodge: 5, crit: 7, critDmg: 160, hit: 102, minWave: 1, worldOnly: true, spriteUrl: '../assets/sprites/throne-guard-sprite-sheet.webp' },
  { id: 'star-herald', name: '裂星傳令', icon: '📯', race: '人形', weakness: ["physical", "wind"], hp: 97, atk: 22, power: 30, dodge: 6, crit: 8, critDmg: 160, hit: 102, minWave: 1, worldOnly: true, spriteUrl: '../assets/sprites/star-herald-sprite-sheet.webp' },
  { id: 'crown-moth', name: '王冠星蛾', icon: '🦋', race: '蟲族', weakness: ["fire", "ice"], hp: 100, atk: 22, power: 31, dodge: 7, crit: 9, critDmg: 160, hit: 102, minWave: 1, worldOnly: true, spriteUrl: '../assets/sprites/crown-moth-sprite-sheet.webp' },
  { id: 'void-lancer', name: '虛空槍騎', icon: '🐎', race: '人形', weakness: ["holy", "lightning"], hp: 103, atk: 23, power: 32, dodge: 8, crit: 10, critDmg: 160, hit: 102, minWave: 1, worldOnly: true, spriteUrl: '../assets/sprites/void-lancer-sprite-sheet.webp' },
  { id: 'throne-golem', name: '王座魔像', icon: '🗿', race: '巨人', weakness: ["lightning", "pierce"], hp: 106, atk: 23, power: 33, dodge: 9, crit: 7, critDmg: 160, hit: 102, minWave: 1, worldOnly: true, spriteUrl: '../assets/sprites/throne-golem-sprite-sheet.webp' },
  { id: 'eclipse-herald', name: '蝕日傳令', icon: '🌑', race: '惡魔', weakness: ["holy", "water"], hp: 109, atk: 24, power: 34, dodge: 5, crit: 8, critDmg: 160, hit: 102, minWave: 1, worldOnly: true, spriteUrl: '../assets/sprites/eclipse-herald-sprite-sheet.webp' },
  { id: 'end-butterfly', name: '終焉蝶', icon: '🦋', race: '蟲族', weakness: ["fire", "holy"], hp: 101, atk: 23, power: 31, dodge: 5, crit: 7, critDmg: 160, hit: 102, minWave: 1, worldOnly: true, spriteUrl: '../assets/sprites/end-butterfly-sprite-sheet.webp' },
  { id: 'final-lantern', name: '終焉燈靈', icon: '🏮', race: '不死', weakness: ["holy", "water"], hp: 104, atk: 24, power: 32, dodge: 6, crit: 8, critDmg: 160, hit: 102, minWave: 1, worldOnly: true, spriteUrl: '../assets/sprites/final-lantern-sprite-sheet.webp' },
  { id: 'beyond-reaper', name: '彼岸死神', icon: '💀', race: '不死', weakness: ["holy", "fire"], hp: 107, atk: 24, power: 33, dodge: 7, crit: 9, critDmg: 160, hit: 102, minWave: 1, worldOnly: true, spriteUrl: '../assets/sprites/beyond-reaper-sprite-sheet.webp' },
  { id: 'star-embryo', name: '星核胚胎', icon: '🌟', race: '軟體', weakness: ["dark", "ice"], hp: 110, atk: 24, power: 34, dodge: 8, crit: 10, critDmg: 160, hit: 102, minWave: 1, worldOnly: true, spriteUrl: '../assets/sprites/star-embryo-sprite-sheet.webp' },
  { id: 'void-queen-guard', name: '虛空女王近衛', icon: '👑', race: '惡魔', weakness: ["holy", "pierce"], hp: 113, atk: 25, power: 35, dodge: 9, crit: 7, critDmg: 160, hit: 102, minWave: 1, worldOnly: true, spriteUrl: '../assets/sprites/void-queen-guard-sprite-sheet.webp' },
  { id: 'last-dragon', name: '末代星龍', icon: '🐉', race: '龍族', weakness: ["ice", "dark"], hp: 116, atk: 25, power: 36, dodge: 5, crit: 8, critDmg: 160, hit: 102, minWave: 1, worldOnly: true, spriteUrl: '../assets/sprites/last-dragon-sprite-sheet.webp' }
];

const BOSS_PROFILES = {
  'wheat-warden': {
    tier: 'boss', name: '金穗麥稈守衛', icon: '🌾', race: '巨人', weakness: ['fire', 'pierce'],
    trait: '麥稈護盾會隨日照再生；火焰可焚燬稻草外層，穿刺可擊斷支撐骨幹。',
    spriteSheet: '../assets/sprites/wheat-warden-sprite-sheet.webp',
    home: { hp: 180, atk: 16, power: 30, dodge: 5, crit: 7, critDmg: 155 },
    world: { hp: 310, atk: 14, power: 43, dodge: 5, crit: 8, critDmg: 155 }
  },
  'plains-rook': {
    tier: 'elite', name: '麥稈守巢烏鴉', icon: '🐦', race: '飛禽', weakness: ['fire', 'wind'],
    trait: '撲翼會揚起麥稈與塵霧；火焰焚燬巢稈，氣流可壓制其飛行軌跡。',
    spriteSheet: '../assets/sprites/plains-rook-sprite-sheet.webp',
    home: { hp: 175, atk: 16, power: 28, dodge: 9, crit: 8, critDmg: 155 },
    world: { hp: 270, atk: 13, power: 39, dodge: 9, crit: 8, critDmg: 155 }
  },
  'frost-wolf': {
    name: '霜牙月狼王', icon: '🐺', race: '獸型', weakness: ['fire', 'lightning'],
    trait: '冰晶毛皮與月狼敏度；火焰與雷電可破冰甲。',
    spriteSheet: '../assets/sprites/frost-wolf-sprite-sheet.webp',
    nativeLeft: true,
    home: { hp: 160, atk: 23, power: 29, dodge: 12, crit: 12, critDmg: 165 },
    world: { hp: 290, atk: 15, power: 44, dodge: 10, crit: 10, critDmg: 165 }
  },
  'rime-ogre': {
    tier: 'elite', name: '霜角巨魔', icon: '🧌', race: '巨人', weakness: ['fire', 'lightning'],
    trait: '厚雪毛皮會減緩破冰傷害；火焰與雷電可先融化外層冰甲，再攻擊胸前霜核。',
    spriteSheet: '../assets/sprites/rime-ogre-sprite-sheet.webp',
    home: { hp: 170, atk: 16, power: 28, dodge: 6, crit: 8, critDmg: 155 },
    world: { hp: 255, atk: 13, power: 38, dodge: 6, crit: 8, critDmg: 155 }
  },
  'moss-titan': {
    name: '腐森巨靈「苔魁」', icon: '🌳', race: '巨人', weakness: ['fire', 'pierce'],
    trait: '苔蘚與藤蔓再生；火焰灼燒孢子可壓制回復。',
    spriteSheet: '../assets/sprites/moss-titan-sprite-sheet.webp',
    reference: '../assets/enemies/bosses/moss-titan-reference.webp',
    home: { hp: 215, atk: 16, power: 32, dodge: 4, crit: 6, critDmg: 155 },
    world: { hp: 380, atk: 13, power: 47, dodge: 4, crit: 6, critDmg: 155 }
  },
  'thunder-deer': {
    name: '雷角巨鹿', icon: '🦌', race: '獸型', weakness: ['fire', 'holy'],
    trait: '鹿角引動風雷；近身克制與神聖光可壓制雷領域。',
    spriteSheet: '../assets/sprites/thunder-deer-sprite-sheet.webp',
    home: { hp: 175, atk: 22, power: 32, dodge: 9, crit: 10, critDmg: 160 },
    world: { hp: 340, atk: 17, power: 50, dodge: 9, crit: 10, critDmg: 160 }
  },
  'crystal-worm': {
    tier: 'elite', name: '晶脈沙蟲后', icon: '🪱', race: '蟲族', weakness: ['wind', 'holy'],
    trait: '潛沙突襲與流沙陷阱；風流與神聖可揭露蟲后位置。',
    spriteSheet: '../assets/sprites/crystal-worm-sprite-sheet.webp',
    home: { hp: 195, atk: 18, power: 31, dodge: 7, crit: 8, critDmg: 155 },
    world: { hp: 260, atk: 14, power: 40, dodge: 6, crit: 8, critDmg: 155 }
  },
  'abyss-dragon': {
    name: '深淵古龍「夜淵」', icon: '🐉', race: '龍族', weakness: ['holy', 'pierce'],
    trait: '深海結晶守衛咽喉；破壞結晶後可削弱吐息。',
    spriteSheet: '../assets/sprites/abyss-dragon-sprite-sheet.webp',
    reference: '../assets/enemies/bosses/abyss-dragon-reference.webp',
    home: { hp: 225, atk: 21, power: 34, dodge: 7, crit: 12, critDmg: 170 },
    world: { hp: 420, atk: 18, power: 54, dodge: 7, crit: 12, critDmg: 170 }
  },
  'magma-tyrant': {
    tier: 'boss', name: '熔核暴君「赤髓」', icon: '🌋', race: '巨人', weakness: ['ice', 'holy'],
    trait: '岩甲冷卻後會露出熔核；冰霜與神聖可打斷爆發。',
    spriteSheet: '../assets/sprites/magma-tyrant-sprite-sheet.webp',
    reference: '../assets/enemies/bosses/magma-tyrant-reference.webp',
    home: { hp: 210, atk: 22, power: 35, dodge: 4, crit: 8, critDmg: 160 },
    world: { hp: 470, atk: 20, power: 58, dodge: 4, crit: 8, critDmg: 160 }
  },
  'meteor-titan': {
    tier: 'boss', name: '隕星魔像「礄核」', icon: '☄️', race: '巨人', weakness: ['holy', 'ice'],
    trait: '隕石外殼會吸收衝擊並修復裂縫；神聖灼燒內層星核，冰凍縫隙可減緩再生。',
    spriteSheet: '../assets/sprites/meteor-titan-sprite-sheet.webp',
    home: { hp: 220, atk: 21, power: 36, dodge: 4, crit: 9, critDmg: 165 },
    world: { hp: 490, atk: 20, power: 61, dodge: 5, crit: 10, critDmg: 165 }
  },
  'meteor-scorpion': {
    tier: 'elite', name: '隕鐵甲蠍', icon: '🦂', race: '蟲族', weakness: ['holy', 'ice'],
    trait: '隕鐵尾鉤會蓄熱突擊；神聖灼燒甲縫，冰凍尾節可減慢其鑽地與尾刺攻擊。',
    spriteSheet: '../assets/sprites/meteor-scorpion-sprite-sheet.webp',
    nativeLeft: true,
    home: { hp: 200, atk: 18, power: 33, dodge: 6, crit: 8, critDmg: 155 },
    world: { hp: 445, atk: 19, power: 56, dodge: 6, crit: 9, critDmg: 160 }
  },
  'dune-emperor': {
    tier: 'boss', name: '沙海蠍王「黃嵐」', icon: '🦂', race: '蟲族', weakness: ['wind', 'holy'],
    trait: '平時埋在沙下只露出尾鉤；氣流可揭露鑽行位置，神聖光暈能壓制毒霧護甲。',
    spriteSheet: '../assets/sprites/dune-emperor-sprite-sheet.webp',
    nativeLeft: true,
    home: { hp: 205, atk: 19, power: 34, dodge: 7, crit: 9, critDmg: 160 },
    world: { hp: 440, atk: 18, power: 54, dodge: 7, crit: 9, critDmg: 160 }
  },
  'dune-stalker': {
    tier: 'elite', name: '沙行影豹', icon: '🐆', race: '獸型', weakness: ['wind', 'holy'],
    trait: '貼地沙霧中只有尾痕會暴露位置；氣流吹散沙霧，神聖光可固化其影身。',
    spriteSheet: '../assets/sprites/dune-stalker-sprite-sheet.webp',
    nativeLeft: true,
    home: { hp: 190, atk: 18, power: 32, dodge: 10, crit: 9, critDmg: 160 },
    world: { hp: 395, atk: 17, power: 50, dodge: 10, crit: 9, critDmg: 160 }
  },
  'poison-toad': {
    tier: 'boss', name: '瘴沼毒王', icon: '🐸', race: '獸型', weakness: ['fire', 'pierce'],
    trait: '發光喉囊是毒素核心；跳躍露出柔軟腹部時可集中攻擊。',
    spriteSheet: '../assets/sprites/poison-toad-sprite-sheet.webp',
    home: { hp: 190, atk: 18, power: 30, dodge: 6, crit: 8, critDmg: 155 },
    world: { hp: 340, atk: 15, power: 47, dodge: 6, crit: 8, critDmg: 155 }
  },
  'bog-stalker': {
    tier: 'elite', name: '沼影暗靈', icon: '👻', race: '不死', weakness: ['fire', 'holy'],
    trait: '沼影依附毒霧漂移；火焰與神聖光可灼燒靈火外殼，使其無法立刻重整毒霧。',
    spriteSheet: '../assets/sprites/bog-stalker-sprite-sheet.webp',
    home: { hp: 185, atk: 16, power: 29, dodge: 8, crit: 8, critDmg: 155 },
    world: { hp: 285, atk: 14, power: 42, dodge: 8, crit: 8, critDmg: 155 }
  },
  'ruins-wyvern': {
    tier: 'boss', name: '遺跡翼魔', icon: '🦇', race: '惡魔', weakness: ['pierce', 'holy'],
    trait: '俯衝後會短暫露出胸前風之核心；翅膀關節是行動弱點。',
    spriteSheet: '../assets/sprites/ruins-wyvern-sprite-sheet.webp',
    home: { hp: 200, atk: 21, power: 33, dodge: 10, crit: 11, critDmg: 165 },
    world: { hp: 370, atk: 17, power: 51, dodge: 10, crit: 11, critDmg: 165 }
  },
  'crystal-golem': {
    tier: 'boss', name: '水晶守衛「晶衡」', icon: '💎', race: '巨人', weakness: ['lightning', 'holy'],
    trait: '水晶外殼會折射部分攻擊；雷電可導入裂隙，神聖光暈能壓制水晶核心的再生。',
    spriteSheet: '../assets/sprites/crystal-golem-sprite-sheet.webp',
    home: { hp: 195, atk: 18, power: 32, dodge: 5, crit: 8, critDmg: 155 },
    world: { hp: 405, atk: 17, power: 52, dodge: 5, crit: 8, critDmg: 155 }
  },
  'gem-hound': {
    tier: 'elite', name: '晶脊獵獸', icon: '🐺', race: '獸型', weakness: ['lightning', 'ice'],
    trait: '背脊水晶會折射光線；雷電可沿晶脊導入核心，冰霜能凍結其關節與撲擊路線。',
    spriteSheet: '../assets/sprites/gem-hound-sprite-sheet.webp',
    nativeLeft: true,
    home: { hp: 185, atk: 17, power: 30, dodge: 7, crit: 8, critDmg: 155 },
    world: { hp: 360, atk: 16, power: 49, dodge: 7, crit: 8, critDmg: 155 }
  },
  'sand-beetle': {
    tier: 'elite', name: '赤砂甲獸', icon: '🪲', race: '蟲族', weakness: ['pierce', 'wind'],
    trait: '腹甲琥珀連結處與頭部眼脊較軟；側面雙鉗需先閃避。',
    spriteSheet: '../assets/sprites/sand-beetle-sprite-sheet.webp',
    reference: '../assets/enemies/bosses/sand-beetle-reference.webp',
    home: { hp: 180, atk: 17, power: 30, dodge: 5, crit: 7, critDmg: 155 },
    world: { hp: 300, atk: 17, power: 46, dodge: 5, crit: 8, critDmg: 155 }
  },
  'sky-eagle': {
    tier: 'elite', name: '雲巔雷翼鷹王', icon: '🦅', race: '飛禽', weakness: ['pierce', 'ice'],
    trait: '俯衝後翼關節與胸前雷紋結晶會短暫暴露；冰霜減速羽翼，穿刺可打斷雷羽。',
    spriteSheet: '../assets/sprites/sky-eagle-sprite-sheet.webp',
    nativeLeft: true,
    home: { hp: 185, atk: 19, power: 32, dodge: 11, crit: 10, critDmg: 160 },
    world: { hp: 285, atk: 15, power: 43, dodge: 11, crit: 10, critDmg: 160 }
  },
  'valley-snake': {
    tier: 'elite', name: '幽谷藤蛇王', icon: '🐍', race: '蛇族', weakness: ['fire', 'holy'],
    trait: '發光咽鱗與尾部藤結較脆弱；火焰可焚燒藤蔓，神聖可壓制毒霧。',
    spriteSheet: '../assets/sprites/valley-snake-sprite-sheet.webp',
    home: { hp: 190, atk: 17, power: 31, dodge: 8, crit: 8, critDmg: 155 },
    world: { hp: 275, atk: 15, power: 42, dodge: 8, crit: 8, critDmg: 155 }
  },
  'black-snail': {
    tier: 'elite', name: '黑潮晶殼巨螺', icon: '🐚', race: '軟體', weakness: ['lightning', 'pierce'],
    trait: '伸出的軟體外套膜與殼鉸鏈結晶是弱點；雷電麻痹觸角，穿刺可破晶甲。',
    spriteSheet: '../assets/sprites/black-snail-sprite-sheet.webp',
    home: { hp: 205, atk: 15, power: 30, dodge: 4, crit: 7, critDmg: 155 },
    world: { hp: 315, atk: 13, power: 44, dodge: 4, crit: 7, critDmg: 155 }
  },
  'morning-dew-beetle': {
    tier: 'elite', name: '朝露鞘翅蟲', icon: '🐞', race: '蟲族', weakness: ['wind', 'pierce'],
    trait: '晨露甲殼與細薄翅鞘會減緩正面衝擊；側面翅根與甲縫是弱點，氣流可壓制其撲翼。',
    spriteSheet: '../assets/sprites/morning-dew-beetle-sprite-sheet.webp',
    home: { hp: 120, atk: 10, power: 18, dodge: 8, crit: 6, critDmg: 150 },
    world: { hp: 155, atk: 9, power: 23, dodge: 8, crit: 6, critDmg: 150 }
  },
  'eclipse-rite-warden': {
    tier: 'elite', name: '蝕日祭儀守衛', icon: '⚜️', race: '不死', weakness: ['water', 'holy'],
    trait: '日蝕輪光與祭祀黑焰會護住鎧甲；水流熄滅黑焰，神聖光可壓制不死儀式核心。',
    spriteSheet: '../assets/sprites/eclipse-rite-warden-sprite-sheet.webp',
    home: { hp: 205, atk: 19, power: 34, dodge: 8, crit: 10, critDmg: 165 },
    world: { hp: 430, atk: 18, power: 58, dodge: 8, crit: 10, critDmg: 165 }
  },
  'abyss-leviathan': {
    tier: 'elite', name: '星淵玄蛟', icon: '🐉', race: '龍族', weakness: ['holy', 'pierce'],
    trait: '星紋鱗甲與深海流光會偏導攻擊；神聖灼燒龍鱗縫隙，穿刺可破其旋渦護甲。',
    spriteSheet: '../assets/sprites/abyss-leviathan-sprite-sheet.webp',
    home: { hp: 215, atk: 20, power: 36, dodge: 9, crit: 11, critDmg: 170 },
    world: { hp: 490, atk: 19, power: 63, dodge: 9, crit: 11, critDmg: 170 }
  },
  'sakura-shrine-maiden': {
    tier: 'elite', name: '櫻守巫女', icon: '⛩️', race: '人形', weakness: ['dark', 'pierce'],
    trait: '櫻花結界會偏轉遠程攻擊；暗影與穿刺可破其御幣防線。',
    spriteSheet: '../assets/sprites/sakura-shrine-maiden-sprite-sheet.webp',
    home: { hp: 124, atk: 15, power: 24, dodge: 6, crit: 8, critDmg: 160 },
    world: { hp: 200, atk: 12, power: 36, dodge: 6, crit: 9, critDmg: 160 }
  },
  'thousand-sakura-treant': {
    tier: 'boss', name: '千櫻樹靈', icon: '🌸', race: '巨人', weakness: ['fire', 'pierce'],
    trait: '千櫻樹靈的根系會再生；火焰焚燬花冠，穿刺可擊斷主根。',
    spriteSheet: '../assets/sprites/thousand-sakura-treant-sprite-sheet.webp',
    home: { hp: 148, atk: 16, power: 30, dodge: 6, crit: 8, critDmg: 160 },
    world: { hp: 240, atk: 13, power: 42, dodge: 6, crit: 9, critDmg: 160 }
  },
  'panda-swordsman': {
    tier: 'elite', name: '劍客熊貓', icon: '🐼', race: '獸型', weakness: ['pierce', 'dark'],
    trait: '竹劍連擊迅捷；穿刺與暗影可打斷其劍勢。',
    spriteSheet: '../assets/sprites/panda-swordsman-sprite-sheet.webp',
    home: { hp: 148, atk: 16, power: 28, dodge: 6, crit: 8, critDmg: 160 },
    world: { hp: 240, atk: 13, power: 40, dodge: 6, crit: 9, critDmg: 160 }
  },
  'crane-sword-saint': {
    tier: 'boss', name: '竹林白鶴劍聖', icon: '🕊️', race: '飛禽', weakness: ['lightning', 'pierce'],
    trait: '白鶴劍聖身法如風；雷電麻痹羽翼，穿刺可破其劍圍。',
    spriteSheet: '../assets/sprites/crane-sword-saint-sprite-sheet.webp',
    home: { hp: 176, atk: 17, power: 34, dodge: 6, crit: 8, critDmg: 160 },
    world: { hp: 285, atk: 14, power: 46, dodge: 6, crit: 9, critDmg: 160 }
  },
  'undead-knight': {
    tier: 'elite', name: '亡靈騎士', icon: '♞', race: '不死', weakness: ['holy', 'fire'],
    trait: '鏽甲之下是不滅怨念；神聖與火焰可淨化其核心。',
    spriteSheet: '../assets/sprites/undead-knight-sprite-sheet.webp',
    home: { hp: 173, atk: 17, power: 32, dodge: 6, crit: 8, critDmg: 160 },
    world: { hp: 280, atk: 14, power: 44, dodge: 6, crit: 9, critDmg: 160 }
  },
  'cemetery-lord': {
    tier: 'boss', name: '墓園君主', icon: '👑', race: '不死', weakness: ['holy', 'lightning'],
    trait: '墓園君主號令亡靈；神聖光輝與雷電可擊碎骨冠。',
    spriteSheet: '../assets/sprites/cemetery-lord-sprite-sheet.webp',
    home: { hp: 204, atk: 18, power: 38, dodge: 6, crit: 8, critDmg: 160 },
    world: { hp: 330, atk: 15, power: 50, dodge: 6, crit: 9, critDmg: 160 }
  },
  'iron-guard': {
    tier: 'elite', name: '鐵甲守衛', icon: '🛡️', race: '人形', weakness: ['lightning', 'pierce'],
    trait: '鐵甲守衛的齒輪盾堅不可摧；雷電短路機關，穿刺找甲縫。',
    spriteSheet: '../assets/sprites/iron-guard-sprite-sheet.webp',
    home: { hp: 198, atk: 18, power: 36, dodge: 6, crit: 8, critDmg: 160 },
    world: { hp: 320, atk: 15, power: 48, dodge: 6, crit: 9, critDmg: 160 }
  },
  'gear-colossus': {
    tier: 'boss', name: '齒輪巨像', icon: '⚙️', race: '巨人', weakness: ['lightning', 'water'],
    trait: '齒輪巨像的熔爐核心是弱點；雷電與水流可使其停機。',
    spriteSheet: '../assets/sprites/gear-colossus-sprite-sheet.webp',
    home: { hp: 232, atk: 19, power: 42, dodge: 6, crit: 8, critDmg: 160 },
    world: { hp: 375, atk: 16, power: 54, dodge: 6, crit: 9, critDmg: 160 }
  },
  'deepsea-priest': {
    tier: 'elite', name: '深海祭司', icon: '🔱', race: '人形', weakness: ['holy', 'lightning'],
    trait: '深海祭司以珍珠杖引潮；神聖與雷電可斷其祭儀。',
    spriteSheet: '../assets/sprites/deepsea-priest-sprite-sheet.webp',
    home: { hp: 223, atk: 19, power: 40, dodge: 6, crit: 8, critDmg: 160 },
    world: { hp: 360, atk: 16, power: 52, dodge: 6, crit: 9, critDmg: 160 }
  },
  'tidal-sea-dragon': {
    tier: 'boss', name: '潮汐海龍', icon: '🐉', race: '龍族', weakness: ['lightning', 'holy'],
    trait: '潮汐海龍操控海流；雷電導電海水，神聖壓制龍威。',
    spriteSheet: '../assets/sprites/tidal-sea-dragon-sprite-sheet.webp',
    home: { hp: 260, atk: 20, power: 46, dodge: 6, crit: 8, critDmg: 160 },
    world: { hp: 420, atk: 17, power: 58, dodge: 6, crit: 9, critDmg: 160 }
  },
  'thunder-giant': {
    tier: 'elite', name: '雷霆巨人', icon: '⚡', race: '巨人', weakness: ['ice', 'pierce'],
    trait: '雷霆巨人的電裂紋會蓄電；冰霜凍結關節，穿刺破岩膚。',
    spriteSheet: '../assets/sprites/thunder-giant-sprite-sheet.webp',
    home: { hp: 248, atk: 20, power: 44, dodge: 6, crit: 8, critDmg: 160 },
    world: { hp: 400, atk: 17, power: 56, dodge: 6, crit: 9, critDmg: 160 }
  },
  'thundercloud-dragon': {
    tier: 'boss', name: '雷雲龍', icon: '🐲', race: '龍族', weakness: ['ice', 'holy'],
    trait: '雷雲龍藏身雷雲；冰霜凝結雲層，神聖可擊落其龍角。',
    spriteSheet: '../assets/sprites/thundercloud-dragon-sprite-sheet.webp',
    home: { hp: 288, atk: 21, power: 50, dodge: 6, crit: 8, critDmg: 160 },
    world: { hp: 465, atk: 18, power: 62, dodge: 6, crit: 9, critDmg: 160 }
  },
  'forbidden-librarian': {
    tier: 'elite', name: '禁書管理員', icon: '📚', race: '人形', weakness: ['fire', 'holy'],
    trait: '禁書管理員以鎖鏈 grimoire 施法；火焰焚頁，神聖淨化。',
    spriteSheet: '../assets/sprites/forbidden-librarian-sprite-sheet.webp',
    home: { hp: 268, atk: 21, power: 47, dodge: 6, crit: 9, critDmg: 160 },
    world: { hp: 430, atk: 18, power: 59, dodge: 6, crit: 10, critDmg: 160 }
  },
  'spacetime-tome': {
    tier: 'boss', name: '時空典籍', icon: '🌌', race: '惡魔', weakness: ['holy', 'fire'],
    trait: '時空典籍扭曲時間流；神聖定錨，火焰焚毀書頁。',
    spriteSheet: '../assets/sprites/spacetime-tome-sprite-sheet.webp',
    home: { hp: 310, atk: 22, power: 53, dodge: 6, crit: 9, critDmg: 165 },
    world: { hp: 500, atk: 19, power: 66, dodge: 6, crit: 10, critDmg: 165 }
  },
  'morning-wolf': {
    tier: 'boss', name: '晨霧狼王', icon: '🐺', race: '獸型', weakness: ['holy', 'fire'],
    trait: '新手區域的狼群首領，用物理與神聖屬性即可穩定應對。',
    home: { hp: 120, atk: 8, power: 22, dodge: 8, crit: 10, critDmg: 150 },
    world: { hp: 180, atk: 10, power: 34, dodge: 8, crit: 10, critDmg: 150 }
  },
  'sun-phoenix': {
    tier: 'apocalypse', name: '日蝕神凰・曜燼', icon: '🔥', race: '飛禽', weakness: ['water', 'holy'],
    trait: '涅槃重生時胸口太陽之心會短暫現形；水流熄滅日炎，神聖可壓制蝕影。',
    spriteSheet: '../assets/sprites/sun-phoenix-sprite-sheet.webp',
    home: { hp: 250, atk: 24, power: 38, dodge: 10, crit: 14, critDmg: 180 },
    world: { hp: 560, atk: 22, power: 68, dodge: 10, crit: 14, critDmg: 180 }
  },
  'sky-whale': {
    tier: 'apocalypse', name: '天淵玄鯤・無垠', icon: '🐋', race: '鯨族', weakness: ['lightning', 'holy'],
    trait: '浮出海面時頭下星核會短暫暴露；雷電可麻痹天線流光，神聖可擊碎星核。',
    spriteSheet: '../assets/sprites/sky-whale-sprite-sheet.webp',
    nativeLeft: true,
    home: { hp: 265, atk: 22, power: 37, dodge: 8, crit: 12, critDmg: 175 },
    world: { hp: 540, atk: 21, power: 66, dodge: 8, crit: 12, critDmg: 175 }
  },
  'anchor-golem-warden': {
    tier: 'elite', name: '星錨魔像・守渡', icon: '◆', race: '巨人', weakness: ['holy', 'pierce'],
    trait: '第二章菁英小王（Lv.105），比一般怪更硬，掉落裝備。',
    spriteSheet: '../assets/sprites/anchor-golem-sprite-sheet.webp',
    home: { hp: 168, atk: 15, power: 36, dodge: 6, crit: 9, critDmg: 160 },
    world: { hp: 240, atk: 15, power: 42, dodge: 6, crit: 10, critDmg: 160 }
  },
  'rift-ferry-lord': {
    tier: 'boss', name: '裂星渡主・星骸船長', icon: '👑', race: '不死', weakness: ['holy', 'fire'],
    trait: '第二章區域首領（Lv.110），同級隊伍需配裝與星紋覺醒才穩。',
    spriteSheet: '../assets/sprites/rift-ferry-lord-sprite-sheet.webp',
    reference: '../assets/enemies/bosses/rift-ferry-lord.webp',
    home: { hp: 264, atk: 20, power: 46, dodge: 7, crit: 11, critDmg: 170 },
    world: { hp: 480, atk: 16, power: 60, dodge: 7, crit: 12, critDmg: 170 }
  },
  'shard-scorpion-king': {
    tier: 'elite', name: '星屑蠍王', icon: '◆', race: '蟲族', weakness: ['holy', 'pierce'],
    trait: '第二章菁英小王（Lv.110），比一般怪更硬，掉落裝備。',
    spriteSheet: '../assets/sprites/shard-scorpion-sprite-sheet.webp',
    home: { hp: 199, atk: 16, power: 41, dodge: 6, crit: 9, critDmg: 160 },
    world: { hp: 285, atk: 16, power: 47, dodge: 6, crit: 10, critDmg: 160 }
  },
  'starshard-tyrant': {
    tier: 'boss', name: '星屑暴君・碎星者', icon: '👑', race: '巨人', weakness: ['holy', 'fire'],
    trait: '第二章區域首領（Lv.115），同級隊伍需配裝與星紋覺醒才穩。',
    spriteSheet: '../assets/sprites/starshard-tyrant-sprite-sheet.webp',
    reference: '../assets/enemies/bosses/starshard-tyrant.webp',
    home: { hp: 302, atk: 21, power: 52, dodge: 7, crit: 11, critDmg: 170 },
    world: { hp: 550, atk: 17, power: 66, dodge: 7, crit: 12, critDmg: 170 }
  },
  'nebula-eel-elder': {
    tier: 'elite', name: '星雲鰻長老', icon: '◆', race: '龍族', weakness: ['holy', 'pierce'],
    trait: '第二章菁英小王（Lv.115），比一般怪更硬，掉落裝備。',
    spriteSheet: '../assets/sprites/nebula-eel-sprite-sheet.webp',
    home: { hp: 230, atk: 17, power: 46, dodge: 6, crit: 9, critDmg: 160 },
    world: { hp: 330, atk: 17, power: 52, dodge: 6, crit: 10, critDmg: 160 }
  },
  'counterflow-dragon': {
    tier: 'boss', name: '逆流星龍・溯源', icon: '👑', race: '龍族', weakness: ['holy', 'fire'],
    trait: '第二章區域首領（Lv.120），同級隊伍需配裝與星紋覺醒才穩。',
    spriteSheet: '../assets/sprites/counterflow-dragon-sprite-sheet.webp',
    reference: '../assets/enemies/bosses/counterflow-dragon.webp',
    home: { hp: 341, atk: 22, power: 58, dodge: 7, crit: 11, critDmg: 170 },
    world: { hp: 620, atk: 18, power: 72, dodge: 7, crit: 12, critDmg: 170 }
  },
  'flower-maiden-elder': {
    tier: 'elite', name: '彼岸花娘・大姊', icon: '◆', race: '人形', weakness: ['holy', 'pierce'],
    trait: '第二章菁英小王（Lv.120），比一般怪更硬，掉落裝備。',
    spriteSheet: '../assets/sprites/flower-maiden-sprite-sheet.webp',
    home: { hp: 262, atk: 18, power: 51, dodge: 6, crit: 9, critDmg: 160 },
    world: { hp: 375, atk: 18, power: 57, dodge: 6, crit: 10, critDmg: 160 }
  },
  'beyond-flower-queen': {
    tier: 'boss', name: '彼岸花后・忘川', icon: '👑', race: '人形', weakness: ['holy', 'fire'],
    trait: '第二章區域首領（Lv.125），同級隊伍需配裝與星紋覺醒才穩。',
    spriteSheet: '../assets/sprites/beyond-flower-queen-sprite-sheet.webp',
    reference: '../assets/enemies/bosses/beyond-flower-queen.webp',
    home: { hp: 379, atk: 23, power: 64, dodge: 7, crit: 11, critDmg: 170 },
    world: { hp: 690, atk: 19, power: 78, dodge: 7, crit: 12, critDmg: 170 }
  },
  'eclipse-shark-alpha': {
    tier: 'elite', name: '蝕星鯊王', icon: '◆', race: '獸型', weakness: ['holy', 'pierce'],
    trait: '第二章菁英小王（Lv.125），比一般怪更硬，掉落裝備。',
    spriteSheet: '../assets/sprites/eclipse-shark-sprite-sheet.webp',
    home: { hp: 294, atk: 19, power: 56, dodge: 6, crit: 9, critDmg: 160 },
    world: { hp: 420, atk: 19, power: 62, dodge: 6, crit: 10, critDmg: 160 }
  },
  'star-devourer': {
    tier: 'boss', name: '噬星者・無光', icon: '👑', race: '惡魔', weakness: ['holy', 'fire'],
    trait: '第二章區域首領（Lv.130），同級隊伍需配裝與星紋覺醒才穩。',
    spriteSheet: '../assets/sprites/star-devourer-sprite-sheet.webp',
    reference: '../assets/enemies/bosses/star-devourer.webp',
    home: { hp: 418, atk: 24, power: 70, dodge: 7, crit: 11, critDmg: 170 },
    world: { hp: 760, atk: 20, power: 84, dodge: 7, crit: 12, critDmg: 170 }
  },
  'mirror-knight-captain': {
    tier: 'elite', name: '鏡像騎士團長', icon: '◆', race: '人形', weakness: ['holy', 'pierce'],
    trait: '第二章菁英小王（Lv.135），比一般怪更硬，掉落裝備。',
    spriteSheet: '../assets/sprites/mirror-knight-sprite-sheet.webp',
    home: { hp: 325, atk: 20, power: 61, dodge: 6, crit: 9, critDmg: 160 },
    world: { hp: 465, atk: 20, power: 67, dodge: 6, crit: 10, critDmg: 160 }
  },
  'end-corridor-warden': {
    tier: 'boss', name: '終焉迴廊守門者', icon: '👑', race: '不死', weakness: ['holy', 'fire'],
    trait: '第二章區域首領（Lv.140），同級隊伍需配裝與星紋覺醒才穩。',
    spriteSheet: '../assets/sprites/end-corridor-warden-sprite-sheet.webp',
    reference: '../assets/enemies/bosses/end-corridor-warden.webp',
    home: { hp: 456, atk: 25, power: 76, dodge: 7, crit: 11, critDmg: 170 },
    world: { hp: 830, atk: 21, power: 90, dodge: 7, crit: 12, critDmg: 170 }
  },
  'throne-guard-captain': {
    tier: 'elite', name: '王座近衛長', icon: '◆', race: '人形', weakness: ['holy', 'pierce'],
    trait: '第二章菁英小王（Lv.135），比一般怪更硬，掉落裝備。',
    spriteSheet: '../assets/sprites/throne-guard-sprite-sheet.webp',
    home: { hp: 357, atk: 21, power: 66, dodge: 6, crit: 9, critDmg: 160 },
    world: { hp: 510, atk: 21, power: 72, dodge: 6, crit: 10, critDmg: 160 }
  },
  'rift-star-king': {
    tier: 'boss', name: '裂星之王・王座', icon: '👑', race: '人形', weakness: ['holy', 'fire'],
    trait: '第二章終焉首領（Lv.140），同級隊伍需配裝與星紋覺醒才穩。',
    spriteSheet: '../assets/sprites/rift-star-king-sprite-sheet.webp',
    reference: '../assets/enemies/bosses/rift-star-king.webp',
    home: { hp: 385, atk: 17, power: 82, dodge: 7, crit: 11, critDmg: 170 },
    world: { hp: 700, atk: 13, power: 96, dodge: 7, crit: 12, critDmg: 170 }
  },
  'beyond-reaper-elder': {
    tier: 'elite', name: '彼岸死神・長老', icon: '◆', race: '不死', weakness: ['holy', 'pierce'],
    trait: '第二章菁英小王（Lv.140），比一般怪更硬，掉落裝備。',
    spriteSheet: '../assets/sprites/beyond-reaper-sprite-sheet.webp',
    home: { hp: 388, atk: 22, power: 71, dodge: 6, crit: 9, critDmg: 160 },
    world: { hp: 555, atk: 22, power: 77, dodge: 6, crit: 10, critDmg: 160 }
  },
  'beyond-end-empress': {
    tier: 'boss', name: '彼岸終焉女帝', icon: '👑', race: '惡魔', weakness: ['holy', 'fire'],
    trait: '第二章終焉首領（Lv.145），同級隊伍需配裝與星紋覺醒才穩。',
    spriteSheet: '../assets/sprites/beyond-end-empress-sprite-sheet.webp',
    reference: '../assets/enemies/bosses/beyond-end-empress.webp',
    home: { hp: 429, atk: 18, power: 88, dodge: 7, crit: 11, critDmg: 170 },
    world: { hp: 780, atk: 14, power: 102, dodge: 7, crit: 12, critDmg: 170 }
  }
};


const EVENT_BOSSES = [
  {
    id: 'glutton-tyrant', name: '暴食暴君', title: '吞噬天地・暴食君王', icon: '😈', race: '惡魔',
    weakness: ['holy', 'lightning'], status: 'active', unlock: '戰鬥資料已就緒，可直接試戰',
    reference: '../assets/enemies/event/glutton-tyrant.webp',
    spriteSheet: '../assets/sprites/glutton-tyrant-sprite-sheet.webp',
    nativeLeft: false,
    dodge: 10, crit: 12, critDmg: 165,
    skills: ['饕餮吞噬', '暴食深淵', '噬魂之息', '萬口噬界'],
    desc: '紫紅惡魔鎧甲與深淵啃噬之門構成的活動首領；戰鬥與 Sprite Sheet 已接好大世界首領戰流程，後續活動開放時可直接調用。',
    plannedHp: 420, plannedAtk: 24, plannedPower: 64
  }
];

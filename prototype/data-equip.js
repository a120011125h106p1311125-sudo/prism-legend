// v894 模組化第四段：裝備與任務資料表（EQUIPMENT_POOL／EQUIP_SETS／EQUIP_QUALITY／WORLD_QUESTS／EQUIP_SLOTS）自 home.js 拆出。
// EQUIP_CRAFT 在載入時就呼叫 slotName，原本靠同檔函數提升；拆檔後需先定義。
function slotName(slot) {
  return { weapon: '武器', shield: '盾牌', armor: '鎧甲', headgear: '頭飾', garment: '披風', boots: '靴子', trinket: '飾品', accessory: '第二飾品' }[slot] || slot;
}
const EQUIPMENT_POOL = [
  { id: 'iron-sword', name: '鐵劍', slot: 'weapon', quality: 'rare', set: 'ironguard', baseStats: { atk: 8, def: 0, hp: 0, production: {} }, slots: 1 },
  { id: 'round-shield', name: '圓盾', slot: 'shield', quality: 'common', set: 'ironguard', baseStats: { atk: 0, def: 6, hp: 20, production: {} }, slots: 1 },
  { id: 'leather-armor', name: '皮革護甲', slot: 'armor', quality: 'rare', set: 'ironguard', baseStats: { atk: 0, def: 4, hp: 35, production: {} }, slots: 1 },
  { id: 'lucky-charm', name: '幸運護符', slot: 'trinket', quality: 'common', set: 'arcane', baseStats: { atk: 0, def: 0, hp: 0, production: { food: 1, wood: 1 } }, slots: 0 },
  { id: 'hunter-bow', name: '精製獵弓', slot: 'weapon', quality: 'holo', set: 'arcane', baseStats: { atk: 12, def: 0, hp: 10, crit: 8, dodge: 4, critDmg: 10, production: {} }, slots: 2 },
  { id: 'wizard-robe', name: '符文長袍', slot: 'armor', quality: 'holo', set: 'arcane', baseStats: { atk: 0, def: 3, hp: 25, production: { dust: 1 } }, slots: 1 },
  { id: 'traveler-hat', name: '旅人布帽', slot: 'headgear', quality: 'common', set: null, baseStats: { atk: 0, def: 1, hp: 10, production: { wood: 1 } }, slots: 1 },
  { id: 'scout-cloak', name: '巡林披風', slot: 'garment', quality: 'common', set: null, baseStats: { atk: 0, def: 2, hp: 12, dodge: 6, production: {} }, slots: 0 },
  { id: 'ranger-boots', name: '皮製短靴', slot: 'boots', quality: 'common', set: null, baseStats: { atk: 0, def: 1, hp: 14, production: { leather: 1 } }, slots: 0 },
  { id: 'silver-ring', name: '銀月戒指', slot: 'accessory', quality: 'rare', set: null, baseStats: { atk: 2, def: 2, hp: 18, crit: 4, hit: 3, production: {} }, slots: 1 },
  // ── v709 套裝部件：只能鍛造，不進隨機掉落池（掉落池維持原本 10 件散裝）。
  // 目的是讓「湊套裝」變成要花材料的長期目標，而不是靠撿。
  // 鐵衛 5 件（坦）
  { id: 'iron-helm', name: '鐵衛頭盔', slot: 'headgear', quality: 'rare', set: 'ironguard', craftOnly: true, baseStats: { atk: 0, def: 3, hp: 18, production: {} }, slots: 1 },
  { id: 'iron-greaves', name: '鐵衛戰靴', slot: 'boots', quality: 'rare', set: 'ironguard', craftOnly: true, baseStats: { atk: 0, def: 2, hp: 22, production: {} }, slots: 0 },
  // 狩魔秘術 5 件（輸出）
  { id: 'arcane-hood', name: '秘術兜帽', slot: 'headgear', quality: 'rare', set: 'arcane', craftOnly: true, baseStats: { atk: 4, def: 0, hp: 12, crit: 3, production: {} }, slots: 1 },
  { id: 'arcane-ring', name: '秘術指環', slot: 'accessory', quality: 'holo', set: 'arcane', craftOnly: true, baseStats: { atk: 6, def: 0, hp: 0, crit: 4, production: {} }, slots: 0 },
  // 森語 4 件（治療續航）
  { id: 'verdant-crown', name: '森語花冠', slot: 'headgear', quality: 'rare', set: 'verdant', craftOnly: true, baseStats: { atk: 0, def: 0, hp: 16, heal: 2, production: {} }, slots: 1 },
  { id: 'verdant-robe', name: '森語長袍', slot: 'armor', quality: 'rare', set: 'verdant', craftOnly: true, baseStats: { atk: 0, def: 3, hp: 30, heal: 1, production: {} }, slots: 1 },
  { id: 'verdant-boots', name: '森語軟靴', slot: 'boots', quality: 'rare', set: 'verdant', craftOnly: true, baseStats: { atk: 0, def: 1, hp: 20, dodge: 3, production: {} }, slots: 0 },
  { id: 'verdant-leafring', name: '森語葉戒', slot: 'accessory', quality: 'rare', set: 'verdant', craftOnly: true, baseStats: { atk: 0, def: 0, hp: 24, heal: 3, production: {} }, slots: 0 },
  // 疾風 4 件（閃避暴擊）
  { id: 'gale-dagger', name: '疾風短刃', slot: 'weapon', quality: 'rare', set: 'gale', craftOnly: true, baseStats: { atk: 14, def: 0, hp: 0, crit: 6, dodge: 4, production: {} }, slots: 1 },
  { id: 'gale-cloak', name: '疾風斗篷', slot: 'garment', quality: 'rare', set: 'gale', craftOnly: true, baseStats: { atk: 2, def: 3, hp: 20, dodge: 8, production: {} }, slots: 0 },
  { id: 'gale-boots', name: '疾風輕靴', slot: 'boots', quality: 'rare', set: 'gale', craftOnly: true, baseStats: { atk: 2, def: 2, hp: 18, dodge: 7, production: {} }, slots: 0 },
  { id: 'gale-feather', name: '疾風羽飾', slot: 'trinket', quality: 'rare', set: 'gale', craftOnly: true, baseStats: { atk: 6, def: 0, hp: 0, crit: 6, dodge: 5, production: {} }, slots: 0 },
  // 豐饒 4 件（家園生產）
  { id: 'harvest-hat', name: '豐饒草帽', slot: 'headgear', quality: 'common', set: 'harvest', craftOnly: true, baseStats: { atk: 0, def: 1, hp: 8, production: { food: 2 } }, slots: 0 },
  { id: 'harvest-shawl', name: '豐饒披巾', slot: 'garment', quality: 'common', set: 'harvest', craftOnly: true, baseStats: { atk: 0, def: 1, hp: 8, production: { wood: 2, leather: 1 } }, slots: 0 },
  { id: 'harvest-clogs', name: '豐饒木屐', slot: 'boots', quality: 'common', set: 'harvest', craftOnly: true, baseStats: { atk: 0, def: 1, hp: 6, production: { stone: 1 } }, slots: 0 },
  { id: 'harvest-horn', name: '豐饒角笛', slot: 'trinket', quality: 'rare', set: 'harvest', craftOnly: true, baseStats: { atk: 0, def: 0, hp: 10, production: { iron: 2, dust: 1 } }, slots: 0 },
  // ── v1185 第二章裂星套裝：新區掉落＋鍛造，數值跟 Lv.95-145 怪帶
  { id: 'riftstar-blade', name: '裂星刃', slot: 'weapon', quality: 'ultra', set: 'riftstar', chapter2: true, baseStats: { atk: 38, def: 0, hp: 40, crit: 6, critDmg: 15, production: {} }, slots: 2 },
  { id: 'riftstar-aegis', name: '裂星盾', slot: 'shield', quality: 'ultra', set: 'riftstar', chapter2: true, baseStats: { atk: 0, def: 18, hp: 200, production: {} }, slots: 1 },
  { id: 'riftstar-armor', name: '裂星鎧', slot: 'armor', quality: 'ultra', set: 'riftstar', chapter2: true, baseStats: { atk: 4, def: 14, hp: 160, production: {} }, slots: 1 },
  { id: 'riftstar-crown', name: '裂星冠', slot: 'headgear', quality: 'ultra', set: 'riftstar', chapter2: true, baseStats: { atk: 10, def: 8, hp: 90, crit: 6, production: {} }, slots: 1 },
  { id: 'riftstar-ring', name: '裂星戒', slot: 'accessory', quality: 'ultra', set: 'riftstar', chapter2: true, baseStats: { atk: 16, def: 4, hp: 60, crit: 8, critDmg: 20, production: {} }, slots: 0 }
];

// 隨機掉落／獎勵只從這個池抽：套裝部件（craftOnly）要自己鍛造。
const LOOT_POOL = EQUIPMENT_POOL.filter(e => !e.craftOnly && !e.chapter2);
const CHAPTER2_LOOT_POOL = EQUIPMENT_POOL.filter(e => e.chapter2);
function randomLootTemplate(zone) { const pool = zone?.chapter === 2 ? CHAPTER2_LOOT_POOL : LOOT_POOL; return pool[Math.floor(Math.random() * pool.length)]; }

const EQUIP_SETS = {
  ironguard: {
    name: '鐵衛套裝',
    pieces: ['iron-sword', 'round-shield', 'leather-armor', 'iron-helm', 'iron-greaves'],
    bonus: {
      2: { def: 6, hp: 30, dodge: 3, desc: '2 件：防禦 +6、血量 +30、閃避 +3%' },
      3: { def: 10, hp: 50, atk: 4, crit: 4, desc: '3 件：防禦 +10、血量 +50、攻擊 +4、暴擊 +4%' },
      4: { def: 14, hp: 70, dodge: 4, desc: '4 件：防禦 +14、血量 +70、閃避 +4%' },
      5: { def: 20, hp: 120, dodge: 3, desc: '5 件：防禦 +20、血量 +120、閃避 +3%（整組吃滿的坦）' }
    }
  },
  arcane: {
    name: '狩魔秘術套裝',
    pieces: ['lucky-charm', 'hunter-bow', 'wizard-robe', 'arcane-hood', 'arcane-ring'],
    bonus: {
      2: { atk: 5, hp: 15, crit: 4, desc: '2 件：攻擊 +5、血量 +15、暴擊 +4%' },
      3: { atk: 8, hp: 25, dodge: 3, production: { dust: 1 }, desc: '3 件：攻擊 +8、血量 +25、閃避 +3%、魔力粉塵產出 +1' },
      4: { atk: 12, crit: 5, desc: '4 件：攻擊 +12、暴擊 +5%' },
      5: { atk: 16, crit: 8, critDmg: 15, desc: '5 件：攻擊 +16、暴擊 +8%、暴擊傷害 +15%' }
    }
  },
  verdant: {
    name: '森語套裝',
    pieces: ['verdant-crown', 'verdant-robe', 'verdant-boots', 'verdant-leafring'],
    bonus: {
      2: { hp: 30, heal: 4, desc: '2 件：血量 +30、治療 +4' },
      3: { hp: 50, heal: 8, def: 4, desc: '3 件：血量 +50、治療 +8、防禦 +4' },
      4: { hp: 80, heal: 14, def: 8, desc: '4 件：血量 +80、治療 +14、防禦 +8（長戰續航）' }
    }
  },
  gale: {
    name: '疾風套裝',
    pieces: ['gale-dagger', 'gale-cloak', 'gale-boots', 'gale-feather'],
    bonus: {
      2: { atk: 4, hit: 2, desc: '2 件：攻擊 +4、命中 +2%' },
      3: { atk: 6, crit: 5, dodge: 3, desc: '3 件：攻擊 +6、暴擊 +5%、閃避 +3%' },
      4: { atk: 12, crit: 6, critDmg: 18, desc: '4 件：攻擊 +12、暴擊 +6%、暴擊傷害 +18%（閃避/暴擊都有上限，所以 4 件走暴傷）' }
    }
  },
  harvest: {
    name: '豐饒套裝',
    pieces: ['harvest-hat', 'harvest-shawl', 'harvest-clogs', 'harvest-horn'],
    bonus: {
      2: { production: { food: 2, wood: 2 }, desc: '2 件：食物 +2、木材 +2／分' },
      3: { production: { stone: 2, iron: 2 }, desc: '3 件：石料 +2、鐵礦 +2／分' },
      4: { production: { food: 4, wood: 4, stone: 2, iron: 2, dust: 1 }, desc: '4 件：食物 +4、木材 +4、石料 +2、鐵礦 +2、粉塵 +1／分（給生產 NPC 穿）' }
    }
  },
  riftstar: {
    name: '裂星套裝',
    pieces: ['riftstar-blade', 'riftstar-aegis', 'riftstar-armor', 'riftstar-crown', 'riftstar-ring'],
    bonus: {
      2: { atk: 18, hp: 120, desc: '2 件：攻擊 +18、血量 +120' },
      3: { atk: 28, def: 12, crit: 5, desc: '3 件：攻擊 +28、防禦 +12、暴擊 +5%' },
      4: { atk: 40, hp: 220, critDmg: 20, desc: '4 件：攻擊 +40、血量 +220、暴擊傷害 +20%' },
      5: { atk: 60, def: 18, hp: 350, crit: 8, desc: '5 件：攻擊 +60、防禦 +18、血量 +350、暴擊 +8%（第二章畢業套）' }
    }
  }
};

const EQUIP_CRAFT = EQUIPMENT_POOL.map(e => {
  const cost = e.chapter2 ? { essence: 3, ore: 2, shard: 6, coin: 300 } : e.quality === 'common'
    ? { wood: 5, scrap: 3, coin: 10 }
    : e.quality === 'rare'
      ? { iron: 6, scrap: 4, coin: 15 }
      : { iron: 4, scrap: 5, dust: 4, essence: 1, coin: 25 };
  const setName = e.set && EQUIP_SETS[e.set] ? EQUIP_SETS[e.set].name : '一般裝備';
  return {
    id: `craft-${e.id}`,
    equip: e.id,
    name: `鍛造：${e.name}`,
    icon: '🔨',
    cost,
    desc: e.set && EQUIP_SETS[e.set]
      ? `定向製作${setName}的${slotName(e.slot)}（${setName}共 ${EQUIP_SETS[e.set].pieces.length} 件，共鳴 ${Object.keys(EQUIP_SETS[e.set].bonus).join('/')} 件逐階啟動）。`
      : `製作一般裝備：${slotName(e.slot)}。`
  };
});

const EQUIP_QUALITY = {
  common: { name: '普通', mult: 1, next: 'rare' },
  rare: { name: '稀有', mult: 1.15, next: 'holo' },
  holo: { name: '菁英', mult: 1.3, next: 'ultra' },
  ultra: { name: '傳說', mult: 1.5, next: 'secret' },
  secret: { name: '史詩', mult: 1.7, next: null }
};

const DECOMPOSE_REWARDS = {
  common: { scrap: 2, shard: 1 },
  rare: { scrap: 3, shard: 2, ore: 1 },
  holo: { scrap: 4, shard: 3, ore: 2, essence: 1 },
  ultra: { scrap: 5, shard: 4, ore: 2, essence: 1 },
  secret: { scrap: 6, shard: 5, ore: 3, essence: 2 }
};
const MAX_SOCKET_CARD_LEVEL = 10;
const CARD_REMOVE_COST = Object.freeze({ shard: 2, scrap: 2, coin: 20 });
const CARD_REMOVE_SUCCESS_CHANCE = 0.9;

const SOCKET_POOL = [
  { id: 'card-beast', name: '獸牙獵殺卡', slot: 'weapon', effects: { atk: 6, crit: 6, critDmg: 10, race: '獸型', raceDmg: 8 }, desc: '武器：攻擊 +6，暴擊 +6%，暴擊傷害 +10%，對獸型傷害 +8%' },
  { id: 'card-iron', name: '鋼鐵守護卡', slot: 'shield', effects: { def: 5, hp: 20 }, desc: '盾牌：防禦 +5，血量 +20' },
  { id: 'card-harvest', name: '豐收守護卡', slot: 'armor', effects: { production: { food: 2 } }, desc: '鎧甲：食物產出 +2' },
  { id: 'card-night', name: '夜間哨戒卡', slot: 'trinket', effects: { def: 4, hp: 15 }, desc: '飾品：防禦 +4，血量 +15' },
  { id: 'card-gather', name: '礦脈專家卡', slot: 'armor', effects: { production: { stone: 1, iron: 1 } }, desc: '鎧甲：石頭 +1、鐵礦 +1' },
  { id: 'card-wisdom', name: '晨曦賢者卡', slot: 'headgear', effects: { production: { dust: 1 } }, desc: '頭飾：魔力粉塵產出 +1' },
  { id: 'card-wind', name: '疾風巡守卡', slot: 'garment', effects: { def: 3, hp: 12, dodge: 6 }, desc: '披風：防禦 +3，血量 +12，閃避 +6%' },
  { id: 'card-trail', name: '足跡尋獵卡', slot: 'boots', effects: { production: { leather: 1 } }, desc: '靴子：皮革產出 +1' },
  { id: 'card-gem', name: '月光寶石卡', slot: 'accessory', effects: { atk: 3, def: 2, crit: 3, hit: 3 }, desc: '第二飾品：攻擊 +3，防禦 +2，暴擊 +3%，命中 +3%' }
];

const RECIPES = [
  { id: 'ore', name: '強化礦石', icon: '礦', cost: { iron: 5, scrap: 3 }, desc: '提煉 1 個強化礦石，用於裝備強化。' },
  { id: 'socket-pack', name: '隨機鑲嵌卡', icon: '🃏', cost: { shard: 5 }, desc: '用卡片碎片合成一張隨機鑲嵌卡。' },
  { id: 'repair-kit', name: '修理工具箱', icon: '🔧', cost: { wood: 5, stone: 3, scrap: 2 }, desc: '城牆立刻修復至滿耐久。' },
  { id: 'potion', name: '治療藥水', icon: '🧪', cost: { food: 5, dust: 2 }, desc: '治療所有受傷角色。' },
  { id: 'plank', name: '精製木材', icon: '🪵', result: { plank: 1 }, cost: { wood: 6, stone: 1 }, desc: '把大量木材加工成中期後建築升級需要的精製木材。' },
  { id: 'stoneblock', name: '砌石', icon: '🧱', result: { stoneblock: 1 }, cost: { stone: 6, iron: 1 }, desc: '把大量石頭與鐵材加工成中期後防禦設施需要的砌石。' }
];

const MILESTONES = [
  { id: 'first-produce', name: '第一筆生產', icon: '🌾', desc: '家園一開始是空地；先用初始材料放置一座生產建築，並指派主角或同伴工作，觀察資源如何增加。', hint: '操作：點任意「＋空地」→ 選擇農田或其他生產建築；再點該建築卡片，在「指派工作者」下拉選主角或同伴。指派過一次就永久算達成；入夜前可放心把工人調去駐守防守，守城結束後再回去工作。', reward: { food: 10, wood: 10, stone: 5 }, target: 1, progress: s => (s.stats.producedOnce > 0 || Object.values(s.buildings).some(b => b.worker && b.plot)) ? 1 : 0, check: s => s.stats.producedOnce > 0 || Object.values(s.buildings).some(b => b.worker && b.plot) },
  { id: 'first-defense', name: '第一次守城', icon: '🛡️', requires: 'first-produce', desc: '熟悉生產後，成功守住 1 個夜晚；伐木者會前來投靠，並給主角一枚轉職結晶。戰鬥職業先保留給後續主角選擇與轉職。', hint: '操作：初始鐵劍與皮革護甲會綁在新手保底同伴身上；先到「👥 同伴」確認誰帶著它們，把那個角色設為「駐守防守」；受傷的角色要先按「治療」或「休息」。守城結束後再重新指派回生產，卡片鑲嵌會在下一條引導說明。', reward: { food: 20, wood: 20, stone: 10, essence: 1 }, grant: ['lumberjack'], grantAdvance: 'traveler', target: 1, progress: s => s.stats.wins || 0, check: s => s.stats.wins >= 1 },
  { id: 'socket-1', name: '符文鑲嵌', icon: '🔮', requires: 'first-defense', desc: '完成 1 次卡片鑲嵌，理解卡片如何強化裝備與同伴；完成後礦工前來加入。', hint: '操作：打開「🎒背包」，找一件還有空孔的裝備並點「鑲嵌」；在相容卡片中選一張點「鑲入」。起始武器與鎧甲已各有一張相容卡片可示範。', reward: { shard: 4, coin: 30 }, grant: ['miner'], target: 1, progress: s => s.stats.socketed || 0, check: s => s.stats.socketed >= 1 },
  { id: 'refine-1', name: '裝備鍛造', icon: '⚒️', requires: 'socket-1', desc: '完成 1 次裝備強化，理解裝備強化、副屬性與打孔風險；完成後進階藥劑師前來加入。', hint: '操作：若強化礦石不足，先在家園「製作與鍛造」提煉強化礦石；再打開背包中的裝備詳情，點「強化」消耗強化礦石、鐵礦與金幣完成一次精煉。', reward: { ore: 1, scrap: 4 }, grant: ['advherbalist'], target: 1, progress: s => s.stats.refined || 0, check: s => s.stats.refined >= 1 },
  { id: 'boss-5', name: '巨人剋星', icon: '👑', requires: 'refine-1', desc: '擊退 5 波怪物或守城首領，煉金工匠會加入家園協助製作。', hint: '操作：累計守住 5 次夜晚即可；每次守城前可先派高戰力角色駐守、用生產資源升級城牆或箭塔，並把背包中的裝備與卡片配置給防守角色。', reward: { essence: 3, ore: 2, shard: 3 }, grant: ['smith'], target: 5, progress: s => s.stats.wins || 0, check: s => s.stats.wins >= 5 },
  { id: 'status-master', name: '狀態操控', icon: '☠️', requires: 'socket-1', desc: '累計觸發 3 次中毒、灼燒、弱化、緩速或暈眩等戰鬥狀態。', hint: '操作：選擇毒素、火焰、暗影等攻擊屬性的同伴參戰，命中敵人後會依機率附著對應狀態。', reward: { shard: 2, essence: 1 }, target: 3, progress: s => s.stats.statusApplied || 0, check: s => (s.stats.statusApplied || 0) >= 3 },
  { id: 'recycle-1', name: '資源回收', icon: '♻️', requires: 'refine-1', desc: '分解 1 件多餘裝備，把素材回收成裝備碎片、卡片碎片或強化礦石。', hint: '操作：打開背包或裝備詳情，選擇未綁定角色的多餘裝備，點「分解換材料」。', reward: { scrap: 3, ore: 2 }, target: 1, progress: s => s.stats.decomposes || 0, check: s => (s.stats.decomposes || 0) >= 1 },
  { id: 'collect-roster-10', name: '同伴集結', icon: '👥', desc: '圖鑑：名冊同伴達到 10 人。', hint: '召喚與里程碑招募都能增加同伴。', reward: { coin: 200, dust: 10 }, target: 10, progress: s => (s.roster || []).length, check: s => (s.roster || []).length >= 10 },
  { id: 'collect-stars-5', name: '星光閃耀', icon: '⭐', desc: '圖鑑：全隊升星總數達到 5 星。', hint: '召喚到重複職業會自動升星。', reward: { essence: 3, shard: 6 }, target: 5, progress: s => (s.roster || []).reduce((n, h) => n + (Number(h.stars) || 0), 0), check: s => (s.roster || []).reduce((n, h) => n + (Number(h.stars) || 0), 0) >= 5 },
  { id: 'collect-zones-8', name: '開拓者', icon: '🗺️', desc: '圖鑑：累計野外勝利 8 場。', hint: '在大世界各區戰鬥勝利累計。', reward: { coin: 300, essence: 2 }, target: 8, progress: s => s.stats.worldWins || 0, check: s => (s.stats.worldWins || 0) >= 8 },
  { id: 'collect-set-full', name: '套裝收藏家', icon: '🎽', desc: '圖鑑：集齊任一套裝全部件數（擁有即可）。', hint: '工坊鍛造與掉落都能湊套裝。', reward: { essence: 4, shard: 8, coin: 400 }, target: 1, progress: s => { const ids = new Set((s.equipment || []).map(e => e.templateId || e.id)); return Object.values(EQUIP_SETS).some(set => set.pieces.every(p => ids.has(p))) ? 1 : 0; }, check: s => { const ids = new Set((s.equipment || []).map(e => e.templateId || e.id)); return Object.values(EQUIP_SETS).some(set => set.pieces.every(p => ids.has(p))); } },
  { id: 'reputation-ally', name: '同盟聲望', icon: '🤝', requires: 'boss-5', desc: '讓任一探索區域的聲望達到同盟 Lv.2 以上。', hint: '操作：選擇同一區域連續探索、討伐菁英或首領；勝利會提升該區貢獻度，並解鎖素材加成與配方折扣。', reward: { shard: 3, ore: 1 }, target: 2, progress: s => Object.values(s.zoneReputation || {}).reduce((max, record) => Math.max(max, Number(record?.level) || 0), 0), check: s => Object.values(s.zoneReputation || {}).some(record => Number(record?.level) >= 2) }
];

const GUIDE_MILESTONE_IDS = ['first-produce', 'first-defense', 'socket-1'];
const GUIDE_STEPS = {
  'first-produce': '引導 1/3：點一塊空地放置農田或其他生產建築，打開建築後把主角指派為工作者，等待資源開始增產。',
  'first-defense': '引導 2/3：把初始鐵劍與皮革護甲留給守城角色（新手保底同伴一開場就帶著它們）；請把「身上有裝備、狀態不是受傷」的角色設為駐守防守，若主角剛被指派去生產，先解除他的生產再改派防守，之後提早入夜。',
  'socket-1': '引導 3/3：把初始鐵劍或多餘裝備打開背包，選一張相容卡片鑲嵌進空孔；完成這一步後，其餘任務可自由探索。'
};

function activeGuideMilestoneId() {
  if (!state.introDone) return null;
  return GUIDE_MILESTONE_IDS.find(id => !state.milestones.claimed[id]) || null;
}

// 「現在真的可以按領取」的任務：未領取、前置已領取、條件通過。列表與計數都用這一份，
// 避免 summary 寫「4 可領取」但卡片按鈕全是「等待前一任務」。
function claimableMilestoneList() {
  return MILESTONES.filter(m => {
    if (state.milestones.claimed[m.id] || !m.check(state)) return false;
    const prev = m.requires ? MILESTONES.find(x => x.id === m.requires) : null;
    return !prev || Boolean(state.milestones.claimed[prev.id]);
  });
}

function milestoneProgressText(milestone) {
  if (typeof milestone?.progress !== 'function' || !milestone.target) return '';
  const target = Math.max(0, Math.round(Number(milestone.target) || 0));
  const current = Math.min(target, Math.max(0, Math.round(Number(milestone.progress(state)) || 0)));
  return `進度 ${current}/${target}`;
}

const WORLD_QUESTS = [
  { id: 'world-first', name: '初次遠征', icon: '🗺️', metric: 'wins', target: 1, desc: '擊退 1 隻野外怪物，熟悉大世界半即時戰鬥。', reward: { food: 15, wood: 10, coin: 20 }, check: s => s.stats.worldWins >= 1 },
  { id: 'world-hunt-5', name: '野外狩獵', icon: '🏹', metric: 'kills', target: 5, desc: '累計擊退 5 隻野外怪物，攜回實用戰鬥物資。', reward: { stone: 12, iron: 6, leather: 6 }, check: s => (s.stats.worldKills || 0) >= 5 },
  { id: 'world-explore-2', name: '踏足新區域', icon: '🧭', metric: 'zones', target: 2, desc: '攻略 2 個不同探索區域，累積冒險材料。', reward: { dust: 6, ore: 2, shard: 4 }, check: s => Object.keys(s.stats.clearedZones || {}).length >= 2 },
  { id: 'world-boss-1', name: '首領討伐', icon: '👿', metric: 'boss', target: 1, desc: '擊退 1 名區域首領，取得高階強化材料。', reward: { essence: 2, ore: 2, scrap: 4 }, check: s => s.stats.bossKills >= 1 },
  { id: 'world-ending', name: '星界重綻', icon: '🌟', metric: 'ending', target: 1, desc: '討伐兩名滅世級首領，完成主線結局；此任務只記錄結局進度，不發放額外資源。', reward: {}, check: s => Boolean(s.endingDone) },
  // v1189 第二章主線擴成每區一項共8項（舊id ch2-wastes/ch2-abyss 對應第3/5區，已領不重複領）
  { id: 'ch2-ferry', name: '第二章・渡口', icon: '⛵', metric: 'ch2', target: 1, zoneId: 'rift-ferry', desc: '攻略裂星渡口，踏入裂星彼岸。', reward: { essence: 4, shard: 8, coin: 300, wood: 40, stone: 40 }, check: s => Boolean(s.stats.clearedZones?.['rift-ferry']) },
  { id: 'ch2-starshard', name: '第二章・星屑荒原', icon: '🌌', metric: 'ch2', target: 2, zoneId: 'starshard-wastes', desc: '攻略星屑荒原，擊退星屑暴君。', reward: { essence: 5, shard: 10, ore: 3, coin: 450 }, check: s => Boolean(s.stats.clearedZones?.['starshard-wastes']) },
  { id: 'ch2-wastes', name: '第二章・逆流星河', icon: '🌌', metric: 'ch2', target: 3, zoneId: 'counterflow-river', desc: '攻略逆流星河，溯源星龍守著河源。', reward: { essence: 6, shard: 12, ore: 4, coin: 600 }, check: s => Boolean(s.stats.clearedZones?.['counterflow-river']) },
  { id: 'ch2-flower', name: '第二章・彼岸花庭', icon: '🌸', metric: 'ch2', target: 4, zoneId: 'beyond-flower', desc: '攻略彼岸花庭，喚醒花后夢境。', reward: { essence: 7, shard: 14, ore: 5, coin: 800, food: 60 }, check: s => Boolean(s.stats.clearedZones?.['beyond-flower']) },
  { id: 'ch2-abyss', name: '第二章・噬星深淵', icon: '🌸', metric: 'ch2', target: 5, zoneId: 'star-devour-abyss', desc: '攻略噬星深淵，面對噬星者。', reward: { essence: 8, shard: 16, ore: 6, coin: 1000 }, check: s => Boolean(s.stats.clearedZones?.['star-devour-abyss']) },
  { id: 'ch2-corridor', name: '第二章・終焉迴廊', icon: '🕰️', metric: 'ch2', target: 6, zoneId: 'end-corridor', desc: '攻略終焉迴廊，穿過停滯的時間。', reward: { essence: 10, shard: 20, ore: 7, coin: 1400, iron: 40 }, check: s => Boolean(s.stats.clearedZones?.['end-corridor']) },
  { id: 'ch2-throne', name: '第二章・王座', icon: '👑', metric: 'ch2', target: 7, zoneId: 'rift-throne', desc: '攻略裂星王座，討伐裂星之王。', reward: { essence: 12, shard: 24, ore: 8, coin: 1800 }, check: s => Boolean(s.stats.clearedZones?.['rift-throne']) },
  { id: 'ch2-empress', name: '第二章・彼岸終焉', icon: '🌟', metric: 'ch2', target: 8, zoneId: 'beyond-end', desc: '攻略彼岸終焉，討伐終焉女帝。', reward: { essence: 20, shard: 40, ore: 12, coin: 3000 }, check: s => Boolean(s.stats.clearedZones?.['beyond-end']) },
  { id: 'ch2-finale', name: '彼岸終章', icon: '🌟', metric: 'ch2finale', target: 1, zoneId: 'beyond-end', desc: '女帝討伐後，彼岸裂縫緩緩收攏，家園燈火照亮新航路。', reward: { essence: 10, shard: 20, coin: 2000, wood: 80, stone: 80 }, check: s => Boolean(s.stats.clearedZones?.['beyond-end']) },
  { id: 'ch3-echo', name: '裂星殘響', icon: '🔭', metric: 'ch3echo', target: 1, zoneId: 'beyond-end', desc: '終章後殘響指向未知星域：先收集線索，第三章尚未開放新區。', reward: { essence: 6, shard: 12, ore: 6, coin: 1200 }, check: s => Boolean(s.worldQuests?.['ch2-finale']) }
];

// 怪物資料表已拆至 data-monsters.js（v890 模組化第一段），index.html 先載入。
// 區域資料表已拆至 data-zones.js（v892 模組化第二段）。
const ADV_STAGE_LEVELS = [1, 8, 16, 26, 36];
const FINAL_BOSS_REQUIRED_STAGE = 4;
const FINAL_BOSS_REQUIRED_LEVEL = ADV_STAGE_LEVELS[FINAL_BOSS_REQUIRED_STAGE] || 36;
const BOSS_ADVANCEMENT_CRYSTAL_CHANCE = 0.55;
const BOSS_GENERAL_CRYSTAL_FALLBACK_CHANCE = 0.35;

function bossAdvancementCrystalExpected(heroSquadSize) {
  const size = Math.max(1, Math.floor(Number(heroSquadSize) || 1));
  return BOSS_ADVANCEMENT_CRYSTAL_CHANCE / size;
}
const NIGHT_MIN_ROUNDS = 6;
const SIEGE_WARN_STAMINA = 20;
const SIEGE_PREPARE_SECONDS = 20;

WORLD_ZONES.forEach((zone, index) => {
  const levelNums = (zone.level.match(/\d+/g) || ['1', '10']).map(Number);
  zone.minLevel = levelNums[0];
  zone.maxLevel = levelNums[1] || levelNums[0] + 10;
  zone.bossLevel = zone.bossLevelOverride || zone.maxLevel + 2; // v1185 第二章首領等級明定（菁英+5/首領+10、終焉140/145）
  zone.unlockDay = index + 1;
  const preset = ZONE_ENCOUNTERS[zone.id] || { races: ['獸型'], loot: { coin: 5 }, boss: { profile: null, name: '區域首領', icon: '👿', race: '巨人', weakness: ['holy', 'fire'], trait: '' }, elite: null };
  zone.enemyRaces = preset.races;
  zone.loot = preset.loot;
  const bossProfile = preset.boss.profile ? BOSS_PROFILES[preset.boss.profile] : null;
  zone.boss = bossProfile
    ? { profile: preset.boss.profile, tier: bossProfile.tier || 'boss', name: bossProfile.name, icon: bossProfile.icon, race: bossProfile.race, weakness: [...bossProfile.weakness], trait: bossProfile.trait, reference: bossProfile.reference }
    : { profile: null, tier: 'boss', name: preset.boss.name, icon: preset.boss.icon, race: preset.boss.race, weakness: [...preset.boss.weakness], trait: preset.boss.trait || '', reference: undefined };
  const eliteProfile = preset.elite ? BOSS_PROFILES[preset.elite] : null;
  zone.elite = eliteProfile
    ? { profile: preset.elite, name: eliteProfile.name, icon: eliteProfile.icon, race: eliteProfile.race, weakness: [...eliteProfile.weakness], trait: eliteProfile.trait }
    : null;
  const poolMonsterRaces = (ZONE_NORMAL_POOL[zone.id] || [])
    .map(monsterId => MONSTERS.find(monster => monster.id === monsterId)?.race)
    .filter(Boolean);
  const encounterRaces = [zone.boss.race, zone.elite?.race, ...poolMonsterRaces].filter(Boolean);
  zone.enemyRaces = encounterRaces.length ? [...new Set(encounterRaces)] : preset.races;
});

const FINAL_ZONE_IDS = ['eclipse-sanctum', 'abyss-horizon'];
WORLD_ZONES.forEach(zone => {
  if (!FINAL_ZONE_IDS.includes(zone.id) && !zone.bossLevelOverride) zone.bossLevel = Math.min(zone.bossLevel, zone.minLevel + 3);
});

// 必須早於 loadState()／normalizeState() 執行，否則讀檔會踩 TDZ 而整份存檔被重置。
const EQUIP_SLOTS = [
  { id: 'weapon', name: '武器', icon: '⚔️' },
  { id: 'shield', name: '盾牌', icon: '🛡️' },
  { id: 'armor', name: '鎧甲', icon: '🧥' },
  { id: 'headgear', name: '頭飾', icon: '🎩' },
  { id: 'garment', name: '披風', icon: '🧣' },
  { id: 'boots', name: '靴子', icon: '👢' },
  { id: 'trinket', name: '飾品', icon: '💍' },
  { id: 'accessory', name: '第二飾品', icon: '🔗' }
];

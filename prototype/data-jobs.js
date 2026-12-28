// v893 模組化第三段：職業資料表（JOBS／JOB_META）自 home.js 拆出。純資料，index.html 先載入。
const JOBS = [
  { id: 'farmer', name: '農夫', type: 'npc', tierRarity: 'common', icon: '🌾', attackType: 'physical', production: { food: 3 }, combat: { hp: 30, atk: 3, def: 2 }, skill: null, reference: '../assets/characters/workers/basic-workers.webp' },
  { id: 'lumberjack', name: '伐木者', type: 'npc', tierRarity: 'common', unlockStage: 0, icon: '🪓', attackType: 'physical', production: { wood: 3 }, combat: { hp: 35, atk: 4, def: 2 }, skill: null, reference: '../assets/characters/workers/basic-workers.webp' },
  { id: 'miner', name: '礦工', type: 'npc', tierRarity: 'common', icon: '⛏️', attackType: 'physical', production: { stone: 2, iron: 2 }, combat: { hp: 40, atk: 3, def: 3 }, skill: null, reference: '../assets/characters/workers/basic-workers.webp' },
  { id: 'smith', name: '煉金工匠', type: 'npc', pool: 'reward-only', tierRarity: 'common', unlockStage: 0, icon: '⚗️', attackType: 'poison', production: { dust: 2, scrap: 1 }, combat: { hp: 45, atk: 6, def: 3, heal: 8 }, skill: { id: 'healing-potion', name: '治癒藥水', desc: '投擲治癒藥水，治療最虛弱的友方單位。' }, reference: '../assets/characters/smith-reference.webp', variants: [
    { branch: '煉金工匠', role: '戰鬥・支援・回復', weapon: '藥水・煉金槍', trait: '元素轉化', talent: '配方製作', skills: ['治癒藥水', '護盾藥劑', '元素轉化'] },
    { branch: '煉金配方', role: '訓練・進化・特殊', weapon: '藥劑・縛藥瓶', trait: '元素屬性', talent: '配方精通', skills: ['火焰藥劑', '冰凍藥劑', '毒藥藥劑'] },
    { branch: '元素轉化', role: '轉化・合成・鍛造', weapon: '轉化工具箱', trait: '材料轉化', talent: '元素融合', skills: ['素材轉化', '強化合成', '元素爆發'] },
    { branch: '藥劑強化', role: '增益・爆破・輔助', weapon: '強化藥劑', trait: '屬性增幅', talent: '藥劑專精', skills: ['力量藥水', '敏捷藥水', '爆擊藥劑'] },
    { branch: '團隊支援', role: '治療・增益・護盾', weapon: '強化藥劑', trait: '團隊恢復', talent: '支援精通', skills: ['群體治療', '活力恢復', '防護護盾'] },
    { branch: '煉金製造', role: '裝備・道具・寶物', weapon: '工具箱', trait: '物品製作', talent: '工藝大師', skills: ['製作藥水', '裝備鍛造', '道具創造'] }
  ] },
  { id: 'herbalist', name: '藥劑師', type: 'npc', tierRarity: 'common', unlockStage: 0, icon: '🌿', attackType: 'poison', production: { dust: 1, food: 1 }, combat: { hp: 35, atk: 3, def: 2 }, skill: null, reference: '../assets/characters/herbalist/pharmacist-stage1.webp', desc: '第一階基礎藥劑師：採集藥草、整理藥材、研磨調製並裝入藥瓶。' },
  { id: 'advherbalist', name: '進階藥劑師', type: 'npc', tierRarity: 'rare', unlockStage: 1, icon: '⚗️', attackType: 'poison', production: { dust: 2, food: 1, leather: 1 }, combat: { hp: 45, atk: 4, def: 3, heal: 7 }, skill: { id: 'herbalist-tonic', name: '藥草調劑', desc: '投擲藥草調劑，治療最虛弱的同伴。' }, reference: '../assets/characters/herbalist/pharmacist-stage2.webp', desc: '第二階進階藥劑師：使用銅製蒸餾器、秤量藥材、過濾提煉與製作製劑。' },
  { id: 'seniorherbalist', name: '資深藥劑師', type: 'npc', tierRarity: 'rare', unlockStage: 1, icon: '🧪', attackType: 'poison', production: { dust: 4, scrap: 2, food: 1 }, combat: { hp: 66, atk: 6, def: 5, heal: 9 }, skill: { id: 'neutralize-elixir', name: '中和藥劑', desc: '調配中和藥劑，治療最虛弱同伴並減輕異常狀態傷害。' }, reference: '../assets/characters/herbalist/pharmacist-stage3.webp', desc: '第三階資深藥劑師：掌握煉金法陣、稀有藥材萃取與高階藥瓶封裝。' },
  { id: 'masterherbalist', name: '煉金宗師', type: 'npc', tierRarity: 'holo', unlockStage: 2, icon: '🏺', attackType: 'poison', production: { dust: 6, scrap: 3, food: 3 }, combat: { hp: 103, atk: 10, def: 7, heal: 13 }, skill: { id: 'grand-elixir', name: '大師萬靈藥', desc: '以終極配方煉成大師萬靈藥，治療同伴並強化後續支援能力。' }, reference: '../assets/characters/herbalist/pharmacist-stage4.webp', desc: '第四階菁英煉金宗師：大師器具、稀有藥材與大師煉金工房集大成。' },
  { id: 'blacksmith', name: '鍛造師', type: 'npc', tierRarity: 'common', unlockStage: 0, icon: '🔨', attackType: 'physical', production: { scrap: 1, iron: 1 }, combat: { hp: 38, atk: 4, def: 3 }, skill: null, reference: '../assets/characters/blacksmith/blacksmith-stage1.webp', desc: '第一階基礎鍛造師：加熱鐵材、敲打成形、冷卻淬火並整理成品。' },
  { id: 'advblacksmith', name: '進階鍛造師', type: 'npc', tierRarity: 'rare', unlockStage: 1, icon: '⚒️', attackType: 'physical', production: { scrap: 2, iron: 1, ore: 1 }, combat: { hp: 48, atk: 5, def: 4 }, skill: null, reference: '../assets/characters/blacksmith/blacksmith-stage2.webp', desc: '第二階進階鍛造師：改良爐灶、風箱裝置、精製鐵砧與淬火檢查。' },
  { id: 'seniorblacksmith', name: '資深鍛造師', type: 'npc', tierRarity: 'rare', unlockStage: 1, icon: '🏭', attackType: 'physical', production: { scrap: 4, iron: 3, ore: 1 }, combat: { hp: 70, atk: 7, def: 6 }, skill: { id: 'tempered-edge', name: '淬煉鋒刃', desc: '為同伴的武器淬火，提升下一次近戰打擊的穩定傷害。' }, reference: '../assets/characters/blacksmith/blacksmith-stage3.webp', desc: '第三階資深鍛造師：雙風爐、多功能砧台、選材鍛打與品質檢查。' },
  { id: 'legendblacksmith', name: '大師神匠', type: 'npc', tierRarity: 'holo', unlockStage: 2, icon: '⚜️', attackType: 'physical', production: { scrap: 6, ore: 3, dust: 2 }, combat: { hp: 106, atk: 12, def: 9 }, skill: { id: 'master-smelt', name: '神匠熔鑄', desc: '熔鑄星銀與龍炎素材，強化家園裝備並短暫提升同伴守護。' }, reference: '../assets/characters/blacksmith/blacksmith-stage4.webp', desc: '第四階菁英大師神匠：大師裝束、神匠坩堝、稀有素材與終極鍛造工房。' },
  { id: 'seniorfarmer', name: '熟練農夫', type: 'npc', tierRarity: 'rare', unlockStage: 1, icon: '🧑‍🌾', attackType: 'physical', production: { food: 5 }, combat: { hp: 42, atk: 4, def: 3 }, skill: null, reference: '../assets/characters/workers/senior-workers.webp' },
  { id: 'seniorminer', name: '資深礦工', type: 'npc', tierRarity: 'rare', unlockStage: 1, icon: '🧑‍⛏️', attackType: 'physical', production: { stone: 5, iron: 3 }, combat: { hp: 62, atk: 5, def: 5 }, skill: null, reference: '../assets/characters/workers/senior-workers.webp' },
  { id: 'seniorlumber', name: '專業伐木者', type: 'npc', tierRarity: 'rare', unlockStage: 1, icon: '🧑‍🌲', attackType: 'physical', production: { wood: 7 }, combat: { hp: 69, atk: 7, def: 4 }, skill: null, reference: '../assets/characters/workers/senior-workers.webp' },
  { id: 'elitefarmer', name: '精英農夫', type: 'npc', tierRarity: 'rare', unlockStage: 1, icon: '🧑‍🌾', attackType: 'physical', production: { food: 8 }, combat: { hp: 66, atk: 6, def: 5 }, skill: null, reference: '../assets/characters/workers/elite-workers.webp', desc: '第三階家園支援：精製鋤頭、精密剪刀與高級農作物，食物產出比熟練農夫更穩定。' },
  { id: 'eliteminer', name: '精英礦工', type: 'npc', tierRarity: 'rare', unlockStage: 1, icon: '🧑‍⛏️', attackType: 'physical', production: { stone: 7, iron: 3 }, combat: { hp: 84, atk: 7, def: 7 }, skill: null, reference: '../assets/characters/workers/elite-workers.webp', desc: '第三階家園支援：精製十字鎬、地質錘與探樣包，礦石產出與坑道防守更熟練。' },
  { id: 'elitelumber', name: '精英伐木者', type: 'npc', tierRarity: 'rare', unlockStage: 1, icon: '🧑‍🌲', attackType: 'physical', production: { wood: 12 }, combat: { hp: 99, atk: 11, def: 7 }, skill: null, reference: '../assets/characters/workers/elite-workers.webp', desc: '第三階家園支援：精製雙刃斧、劈柴鎚與伐木繩索，木材供給與前排支援兼顧。' },
  { id: 'masterfarmer', name: '農耕宗師', type: 'npc', tierRarity: 'holo', unlockStage: 2, icon: '🌾', attackType: 'physical', production: { food: 15, dust: 2 }, combat: { hp: 103, atk: 9, def: 7 }, skill: null, reference: '../assets/characters/workers/legend-workers.webp', desc: '第四階菁英家園支援：大師鐮刀、精工鋤頭與豐饒作物，以生產為主、戰鬥僅作輕微支援。' },
  { id: 'masterminer', name: '礦脈宗師', type: 'npc', tierRarity: 'holo', unlockStage: 2, icon: '⛏️', attackType: 'physical', production: { stone: 10, iron: 4, ore: 2 }, combat: { hp: 109, atk: 9, def: 9 }, skill: null, reference: '../assets/characters/workers/legend-workers.webp', desc: '第四階菁英家園支援：大師鎬錘、精工岩錘與珍稀礦石，資源穩定度高但不做為主力戰鬥角色。' },
  { id: 'masterlumber', name: '森林宗師', type: 'npc', tierRarity: 'holo', unlockStage: 2, icon: '🪓', attackType: 'physical', production: { wood: 15, leather: 2 }, combat: { hp: 106, atk: 10, def: 7 }, skill: null, reference: '../assets/characters/workers/legend-workers.webp', desc: '第四階菁英家園支援：大師伐木斧、精工劈柴鏈與高級鋸具，木材與皮革供給穩定。' },
  { id: 'amin', name: '木槍村衛・阿民', type: 'npc', tierRarity: 'common', unlockStage: 0, icon: '🗡️', attackType: 'pierce', production: { leather: 1 }, combat: { hp: 38, atk: 4, def: 4 }, skill: { id: 'village-spear', name: '木槍刺擊', desc: '守住村莊入口，以木槍刺擊逼近的小怪。' }, reference: '../assets/characters/npc-friends/amin.webp', line: '村衛守門系', desc: '平凡但負責的村莊守衛，擅長穩定前排防守。' },
  { id: 'taku', name: '石彈牧童・小拓', type: 'npc', tierRarity: 'common', unlockStage: 0, icon: '🐑', attackType: 'pierce', production: { food: 1, leather: 1 }, combat: { hp: 32, atk: 5, def: 2 }, skill: { id: 'stone-sling', name: '石彈投擲', desc: '以彈弓射出石子，先擊退靠近羊群的小害獸。' }, reference: '../assets/characters/npc-friends/taku.webp', line: '放牧遠投系', desc: '膽小但努力的鄉下少年，用石彈保護羊群與村莊日常。' },
  { id: 'aton', name: '鈍刀拾荒者・阿銅', type: 'npc', tierRarity: 'common', unlockStage: 0, icon: '🧺', attackType: 'physical', production: { scrap: 1 }, combat: { hp: 34, atk: 5, def: 2 }, skill: { id: 'dull-knife-slash', name: '鈍刀揮砍', desc: '用破舊短刀近身防衛，側身閃避後再尋找回收物。' }, reference: '../assets/characters/npc-friends/aton.webp', line: '拾荒機動系', desc: '在城鎮與荒野之間收集廢棄物，機動閃避與雜物回收為主。' },
  { id: 'maru', name: '鍋蓋守衛・小圓', type: 'npc', tierRarity: 'common', unlockStage: 0, icon: '🍳', attackType: 'physical', production: { food: 1 }, combat: { hp: 36, atk: 3, def: 4 }, skill: { id: 'pot-lid-block', name: '鍋蓋格擋', desc: '舉起鍋蓋擋住襲擊，並用木匙輕擊提醒同伴退後。' }, reference: '../assets/characters/npc-friends/maru.webp', line: '麵店防守系', desc: '麵包店少女，握著鍋蓋保護同伴、補給食物與平凡日常。' },
  { id: 'aegi', name: '舊弓獵戶・阿枝', type: 'npc', tierRarity: 'common', unlockStage: 0, icon: '🏹', attackType: 'pierce', production: { wood: 1, leather: 1 }, combat: { hp: 34, atk: 6, def: 2 }, skill: { id: 'old-bow-shot', name: '舊弓射擊', desc: '用舊木弓射出有限箭矢，專注擊退林間小動物與威脅。' }, reference: '../assets/characters/npc-friends/aegi.webp', line: '山林狩獵系', desc: '熟悉山林的平凡獵戶，以舊弓、陷阱與巡視守護村莊外圍。' },
  { id: 'mick', name: '草叉農夫・麥克', type: 'npc', tierRarity: 'common', unlockStage: 0, icon: '🌾', attackType: 'physical', production: { food: 3 }, combat: { hp: 33, atk: 3, def: 2 }, skill: { id: 'pitchfork-thrust', name: '草叉突刺', desc: '持草叉守護田地，驅趕前來啃食作物的害蟲與小怪。' }, reference: '../assets/characters/npc-friends/mick.webp', line: '田間防守系', desc: '守護田地的普通農夫，耕作、搬運與田間防守都很穩定。' },
  { id: 'gateguard', name: '城門見習守衛', type: 'npc', tierRarity: 'common', unlockStage: 0, icon: '🗡️', attackType: 'pierce', production: { leather: 1 }, combat: { hp: 38, atk: 4, def: 4 }, skill: { id: 'apprentice-guard-thrust', name: '長矛刺擊', desc: '以見習長矛刺擊逼近的目標，木盾只用於基礎防禦姿態。' }, reference: '../assets/characters/recruit-apprentices/gate-guard.webp', line: '城門守備系', desc: '普通卡池初階守衛：負責城門巡邏、木盾防守與基礎警戒，尚未學會職業被動。' },
  { id: 'foresthunter', name: '森林採集獵人', type: 'npc', tierRarity: 'common', unlockStage: 0, icon: '🏹', attackType: 'pierce', production: { wood: 1, leather: 1 }, combat: { hp: 34, atk: 6, def: 2 }, skill: { id: 'apprentice-bow-shot', name: '短弓射擊', desc: '用木製短弓射出基礎箭矢，也能設置簡易陷阱保護採集路線。' }, reference: '../assets/characters/recruit-apprentices/forest-hunter.webp', line: '山林採集系', desc: '普通卡池初階獵人：熟悉森林巡視、素材採集與遠程警戒，戰鬥能力仍屬基礎。' },
  { id: 'magicapprentice', name: '初階魔法學徒', type: 'npc', tierRarity: 'common', unlockStage: 0, icon: '📖', attackType: 'fire', production: { dust: 1, food: 1 }, combat: { hp: 32, atk: 5, def: 2 }, skill: { id: 'apprentice-spark', name: '火花彈', desc: '揮動木杖釋出基礎火花彈，只會最簡易的元素感應與護盾姿態。' }, reference: '../assets/characters/recruit-apprentices/magic-apprentice.webp', line: '初階法術系', desc: '普通卡池初階法師：在村莊服務中學習基礎元素、簡易支援與照明，尚未獲得專屬被動。' },
  { id: 'kaelo', name: '風切槍士・凱洛', type: 'npc', tierRarity: 'rare', unlockStage: 1, icon: '🔱', attackType: 'pierce', production: { leather: 1 }, combat: { hp: 48, atk: 8, def: 4 }, skill: { id: 'gale-thrust', name: '疾風突刺', desc: '化風為勢，以長槍貫穿前排敵人，並用迴旋槍勢掃開周圍敵陣。' }, reference: '../assets/characters/npc-friends/kaelo.webp', line: '疾風槍騎系', desc: '可靠的前線旅伴，擅長突進、穿刺與機動壓制。' },
  { id: 'mikan', name: '赤晶拳姬・蜜柑', type: 'npc', tierRarity: 'rare', unlockStage: 1, icon: '🥊', attackType: 'fire', production: { iron: 1 }, combat: { hp: 52, atk: 9, def: 3 }, skill: { id: 'crystal-combo', name: '赤晶連拳', desc: '以赤晶拳套連打近戰目標，拳心晶核爆裂時造成短暫爆發。' }, reference: '../assets/characters/npc-friends/mikan.webp', line: '赤晶格鬥系', desc: '開朗好勝的熱血拳手，近戰連擊與晶核爆發並存。' },
  { id: 'ruka', name: '星燈守衛・魯卡', type: 'npc', tierRarity: 'rare', unlockStage: 1, icon: '🛡️', attackType: 'holy', production: { stone: 1, iron: 1 }, combat: { hp: 62, atk: 6, def: 7 }, skill: { id: 'star-lamp-bulwark', name: '星燈護幕', desc: '展開星光護盾減輕同伴傷害，並以引星重錘震擊前排敵人。' }, reference: '../assets/characters/npc-friends/ruka.webp', line: '星燈守護系', desc: '穩重的前線守衛，用燈火與盾牌照亮隊伍的夜間旅途。' },
  { id: 'lumi', name: '晨露藥師・露米', type: 'npc', tierRarity: 'rare', unlockStage: 1, icon: '💧', attackType: 'holy', production: { food: 1, dust: 1 }, combat: { hp: 44, atk: 5, def: 3, heal: 7 }, skill: { id: 'morning-dew-heal', name: '晨露治癒', desc: '投擲草藥與晨露治療最虛弱的同伴，藤蔓護盾可短暫保護隊伍。' }, reference: '../assets/characters/npc-friends/lumi.webp', line: '晨露藥草系', desc: '溫柔的藥草支援者，擅長治療、淨化與隊伍續航。' },
  { id: 'karl', name: '裂風投斧手・卡爾', type: 'npc', tierRarity: 'rare', unlockStage: 1, icon: '🪓', attackType: 'pierce', production: { wood: 1, leather: 1 }, combat: { hp: 55, atk: 9, def: 4 }, skill: { id: 'whirl-axe', name: '迴旋飛斧', desc: '投出迴旋飛斧攻擊遠距目標，裂風連投可削弱敵方防禦。' }, reference: '../assets/characters/npc-friends/karl.webp', line: '裂風遠投系', desc: '山之子般的機動戰士，近遠皆可，兼具破甲與閃避。' },
  { id: 'shiori', name: '紙鳶符使・晴織', type: 'npc', tierRarity: 'rare', unlockStage: 1, icon: '🎏', attackType: 'dark', production: { wood: 1, dust: 1 }, combat: { hp: 46, atk: 8, def: 3 }, skill: { id: 'shadow-kite-talisman', name: '縛影符', desc: '以紙鳶與符索束縛敵人，朱印封陣可干擾敵方走位並支援同伴。' }, reference: '../assets/characters/npc-friends/shiori.webp', line: '紙符控場系', desc: '符術與紙鳶並用的支援輸出，擅長封鎖、連段與輔助攻勢。' },
  { id: 'dongdong', name: '雷鳴鼓手・咚咚', type: 'npc', tierRarity: 'rare', unlockStage: 1, icon: '🥁', attackType: 'lightning', production: { food: 1, dust: 1 }, combat: { hp: 50, atk: 7, def: 4 }, skill: { id: 'thunder-drum-wave', name: '雷鼓震波', desc: '擂動雷鼓產生震波壓制敵人，回音護陣可為同伴提供節奏支援。' }, reference: '../assets/characters/npc-friends/dongdong.webp', line: '雷鼓支援系', desc: '以鼓聲鼓舞隊伍的支援戰士，雷電範圍打擊與干擾並存。' },
  { id: 'lunadrakepriest', name: '星輝龍騎祭司', type: 'npc', tierRarity: 'rare', unlockStage: 1, icon: '🐉', attackType: 'holy', production: { food: 1, dust: 1 }, combat: { hp: 46, atk: 5, def: 3, heal: 8 }, skill: { id: 'luna-drake-heal', name: '星輝治癒', desc: '以月輪杖喚醒龍騎祝福，治療虛弱同伴並展開靈魂護盾支援前排。' }, reference: '../assets/characters/npc-friends/luna-drake-priest.webp', line: '龍騎聖職系', desc: '騎乘星藍神龍的魔法支援者，擅長治癒祝福、元素護盾與空中施法。' },
  { id: 'batranger', name: '暗影蝠翼遊俠', type: 'npc', tierRarity: 'rare', unlockStage: 1, icon: '🦇', attackType: 'pierce', production: { wood: 1, leather: 1 }, combat: { hp: 52, atk: 9, def: 3 }, skill: { id: 'shadow-bat-slash', name: '月影連斬', desc: '藉蝠翼隱匿突襲，雙刃與弩箭接續壓制前排目標，追蹤潰散獵物。' }, reference: '../assets/characters/npc-friends/shadow-bat-ranger.webp', line: '蝠翼暗殺系', desc: '夜行敏捷的遠程遊俠，擅長匿跡突襲、空中射擊與高速探索。' },
  { id: 'tideclockalchemist', name: '潮汐星鐘鍊金師', type: 'npc', tierRarity: 'rare', unlockStage: 1, icon: '⏳', attackType: 'water', production: { dust: 1, food: 1 }, combat: { hp: 48, atk: 7, def: 3 }, skill: { id: 'tide-clock-bottle', name: '潮汐爆瓶', desc: '投出潮汐藥瓶造成水流衝擊，星鐘減速可干擾敵方節奏並保護隊友。' }, reference: '../assets/characters/npc-friends/tide-clock-alchemist.webp', line: '星鐘藥劑系', desc: '騎乘蝠鱝的鍊金師，擅長藥劑控場、水流操作、飛行採集與時間減速。' },
  { id: 'hearn', name: '曜鋼壁衛・赫恩', type: 'npc', tierRarity: 'holo', unlockStage: 2, icon: '🛡️', attackType: 'holy', production: { stone: 1, iron: 1 }, combat: { hp: 90, atk: 10, def: 9 }, skill: { id: 'steel-wall', name: '曜鋼壁壘', desc: '展開鋼鐵壁壘減輕同伴傷害，盾擊震波壓制前排近身敵人。' }, reference: '../assets/characters/npc-friends/hearn.webp', line: '曜鋼守衛系', desc: '屹立於眾人之前的堅盾守衛，擅長反擊、防守與隊友保護。' },
  { id: 'xiya', name: '霜羽弩狙・希雅', type: 'npc', tierRarity: 'holo', unlockStage: 2, icon: '❄️', attackType: 'pierce', production: { wood: 1, leather: 1 }, combat: { hp: 82, atk: 14, def: 5 }, skill: { id: 'frost-feather-bolt', name: '霜羽連弩', desc: '連發霜羽弩箭標記弱點，穿甲狙擊可擊退遠距目標。' }, reference: '../assets/characters/npc-friends/xiya.webp', line: '霜羽狙擊系', desc: '雪嶺巡視的遠程精準輸出，機動換位與弱點標記並存。' },
  { id: 'vera', name: '赤月刃舞・薇菈', type: 'npc', tierRarity: 'holo', unlockStage: 2, icon: '🗡️', attackType: 'pierce', production: { leather: 1 }, combat: { hp: 84, atk: 14, def: 6 }, skill: { id: 'red-moon-quad-slash', name: '赤月四連斬', desc: '在赤月映照下打出四段刃擊，殘影突進後接落葉穿心。' }, reference: '../assets/characters/npc-friends/vera.webp', line: '赤月劍舞系', desc: '高速近戰與連段輸出型菁英，閃避反擊和刃舞壓制為主。' },
  { id: 'roen', name: '星環術士・洛恩', type: 'npc', tierRarity: 'holo', unlockStage: 2, icon: '🔭', attackType: 'dark', production: { dust: 1, ore: 1 }, combat: { hp: 78, atk: 12, def: 5 }, skill: { id: 'star-orbit-bolt', name: '星環飛彈', desc: '以星軌導引飛彈攻擊敵人，重力束縛與星幕屏障支援同伴。' }, reference: '../assets/characters/npc-friends/roen.webp', line: '星環控場系', desc: '觀測星象的遠程術士，擅長控場、屏障與隊友協同施法。' },
  { id: 'maren', name: '白藤戰療師・瑪蓮', type: 'npc', tierRarity: 'holo', unlockStage: 2, icon: '💚', attackType: 'holy', production: { food: 1, dust: 1 }, combat: { hp: 80, atk: 8, def: 6, heal: 8 }, skill: { id: 'white-vine-heal', name: '白藤癒光', desc: '投擲藥草與白藤光芒治療隊友，綠葉護幕保護戰地同伴。' }, reference: '../assets/characters/npc-friends/maren.webp', line: '白藤治療系', desc: '戰地醫療與團隊支援菁英，擅長治療、淨化與穩定續航。' },
  { id: 'frostthundersaint', name: '霜雷天穹劍聖', type: 'npc', tierRarity: 'holo', unlockStage: 2, icon: '⚔️', attackType: 'lightning', production: { leather: 1, iron: 1 }, combat: { hp: 88, atk: 14, def: 6 }, skill: { id: 'frost-thunder-slash', name: '霜雷拔斬', desc: '寒霜與雷電纏繞天雷劍，霸體突進斬穿前排，坐騎覺醒後再接雷獄奔襲。' }, reference: '../assets/characters/npc-friends/frost-thunder-sword-saint.webp', line: '霜雷騎劍系', desc: '近戰爆發型菁英騎士，擅長霜雷連擊、雷霆斬殺與坐騎衝鋒。' },
  { id: 'crimsonembercannon', name: '赤月炎獄星砲師', type: 'npc', tierRarity: 'holo', unlockStage: 2, icon: '🔥', attackType: 'fire', production: { iron: 1, wood: 1 }, combat: { hp: 82, atk: 15, def: 5 }, skill: { id: 'crimson-moon-barrage', name: '赤月連砲', desc: '以星核巨砲連續轟擊前排目標，炎獄彗星與熔核散射可壓制群體敵人。' }, reference: '../assets/characters/npc-friends/crimson-ember-cannon-mage.webp', line: '炎獄砲擊系', desc: '騎乘炎龍的遠程砲擊菁英，擅長範圍壓制、空中砲戰與熔岩護甲。' },
  { id: 'chaosannihilation', name: '混沌天穹滅界神將', type: 'npc', tierRarity: 'ultra', unlockStage: 3, icon: '🐲', attackType: 'physical', production: { leather: 1, ore: 1 }, combat: { hp: 108, atk: 17, def: 8 }, skill: { id: 'chaos-sky-annihilate', name: '滅界星骸戟', desc: '星骸重戟劃開次元裂隙，重力鎮壓前排目標，星龍降世後再接天穹崩裂衝擊。' }, reference: '../assets/characters/npc-friends/chaos-annihilation-general.webp', line: '星龍滅界系', desc: '騎乘星龍的近戰傳說騎士，擅長重力操控、次元斬裂、空中突襲與騎乘衝鋒。' },
  { id: 'eclipseempress', name: '永夜月蝕終焉女帝', type: 'npc', tierRarity: 'ultra', unlockStage: 3, icon: '🌙', attackType: 'dark', production: { dust: 3 }, combat: { hp: 100, atk: 15, def: 6 }, skill: { id: 'eternal-moon-eclipse', name: '月蝕終焉鐮', desc: '鐮刃劃出月蝕封印，時間減速與星界囚籠壓制敵群，九尾天焰護衛同伴。' }, reference: '../assets/characters/npc-friends/eclipse-end-empress.webp', line: '月蝕星界系', desc: '騎乘黑星鳥的魔法傳說女王，擅長時間凍結、星界召喚、月蝕降臨與暗屬性控場。' },
  { id: 'saif', name: '夜隕星弩・賽芙', type: 'npc', tierRarity: 'rare', unlockStage: 1, icon: '🌟', attackType: 'pierce', production: { wood: 1, leather: 1 }, combat: { hp: 58, atk: 10, def: 4 }, skill: { id: 'starfall-bolt', name: '星隕貫穿', desc: '鎖定目標射出星隕重弩，彗尾連射可壓制遠距離敵人。' }, reference: '../assets/characters/npc-friends/saif.webp', line: '夜隕狙擊系', desc: '以流星與星圖為主題的遠距稀有同伴，專注精準射擊與機動換位。' },
  { id: 'eleora', name: '黎明誓盾・艾蕾雅', type: 'npc', tierRarity: 'rare', unlockStage: 1, icon: '🛡️', attackType: 'holy', production: { stone: 1, iron: 1 }, combat: { hp: 64, atk: 6, def: 7 }, skill: { id: 'dawn-oath-shield', name: '誓約反照', desc: '展開晨星壁壘掩護隊友，蓄勢反擊可彈開強敵攻勢並守住黎明防線。' }, reference: '../assets/characters/npc-friends/eleora.webp', line: '黎明誓盾系', desc: '以誓盾、反擊與隊友掩護為主的稀有守衛，擅長前排防守與陣線穩定。' },
  { id: 'mimiprincess', name: '蜜蜜公主', type: 'special', pool: 'special', poolWeight: 1, rarity: 'secret', unlockStage: 3, icon: '🐻', attackType: 'dark', production: {}, combat: { hp: 115, atk: 18, def: 8 }, skill: { id: 'bat-missile', name: '蝙蝠魔彈', desc: '召喚蝙蝠射出暗屬性魔彈，並以詛咒護罩減輕同伴傷害。' }, reference: '../assets/characters/special/mimi-princess.webp', desc: '低機率現身的小熊公主；外觀華麗，戰鬥數值以支援與干擾為主，避免大世界過強。' },
  // v862：hp35/atk5/def3 → 70/16/9。實玩截圖裡主角 Lv.1 戰力 24、旁邊十連抽到的同伴 142／85，
  // 新手第一眼就覺得「主角是廢物」。見習旅人沒有技能、沒有職業加成，基礎體質就該撐得住場面，
  // 否則新手會把資源全押在抽到的同伴身上、主角永遠躺在候補。上調後 Lv.1 約 60～65，
  // 仍低於菁英同伴（合理：主角要靠轉職成長，四轉後反超），但不再是 6 倍差距。
  { id: 'traveler', name: '見習旅人', type: 'protagonist', icon: '🧭', attackType: 'physical', production: {}, combat: { hp: 70, atk: 16, def: 9 }, skill: null, desc: '玩家開場初始狀態：尚未取得職業盔甲與同伴，先完成指引任務熟悉操作。' },
  { id: 'knight', name: '聖盾戰士', type: 'hero', icon: '🛡️', attackType: 'physical', reference: '../assets/characters/knight/knight-stage4.webp', production: {}, combat: { hp: 190, atk: 18, def: 15 }, skill: { id: 'shield-wall', name: '聖盾守護', desc: '展開金色護盾結界，2 回合受到傷害降低 35%' } },
  { id: 'archer', name: '森林神射手', type: 'hero', icon: '🏹', attackType: 'pierce', reference: '../assets/characters/archer/archer-stage4.webp', production: {}, combat: { hp: 105, atk: 25, def: 6 }, skill: { id: 'focus-shot', name: '穿透箭', desc: '射出貫穿箭矢，優先攻擊血量最低的怪物' } },
  { id: 'mage', name: '秘法術士', type: 'hero', icon: '🔮', attackType: 'fire', reference: '../assets/characters/mage/mage-stage4.webp', production: {}, combat: { hp: 95, atk: 29, def: 4 }, skill: { id: 'flame-wave', name: '元素波動', desc: '召喚冰霜、火焰或雷電元素，對所有怪物造成少量範圍傷害', vfxConfig: { elementColor: 'fire', castType: 'magic_circle', deliveryType: 'ground_zone', hitEffect: 'shockwave', hits: 3, hitInterval: 0.08 } } },
  { id: 'priest', name: '神聖祭司', type: 'hero', icon: '✚', attackType: 'holy', reference: '../assets/characters/priest/priest-stage4.webp', production: {}, combat: { hp: 115, atk: 11, def: 8, heal: 10 }, skill: { id: 'heal-aura', name: '祝福光環', desc: '展開治療與增益光環，治療最虛弱的駐守單位' } },
  { id: 'rogue', name: '暗影遊俠', type: 'hero', icon: '🗡️', attackType: 'poison', reference: '../assets/characters/rogue/rogue-stage4.webp', production: {}, combat: { hp: 100, atk: 23, def: 7 }, skill: { id: 'critical-edge', name: '十字斬', desc: '35% 機率造成 1.8 倍暗影雙刀傷害' } },
  { id: 'summoner', name: '四靈神使', type: 'hero', icon: '🪄', attackType: 'water', reference: '../assets/characters/summoner/summoner-stage4.webp', production: {}, combat: { hp: 115, atk: 18, def: 8 }, skill: { id: 'spirit-contract', name: '四靈神使契約', desc: '召喚水、火、大地與風之精靈夥伴，以結界與元素共鳴支援隊伍。' } },
  { id: 'shadowblade', name: '影刃刺客', type: 'hero', icon: '🗡️', attackType: 'poison', reference: '../assets/characters/shadowblade/shadowblade-stage4.webp', production: {}, combat: { hp: 105, atk: 25, def: 7 }, skill: { id: 'shadow-assassinate', name: '影遁瞬殺', desc: '藉煙幕、毒刃與瞬步接近目標，雙刃造成高爆發傷害。' } },
  { id: 'berserker', name: '聖誓狂戰士', type: 'hero', icon: '⚔️', attackType: 'fire', reference: '../assets/characters/berserker/berserker-stage4.webp', production: {}, combat: { hp: 210, atk: 23, def: 10 }, skill: { id: 'berserker-roar', name: '怒火狂暴', desc: '以聖誓與烈焰進入無畏狂暴，提升旋風斬、跳斬與前線壓制力。' } },
  { id: 'beastrider', name: '皇家馴獸騎兵', type: 'hero', icon: '🐎', attackType: 'pierce', reference: '../assets/characters/beastrider/beastrider-stage4.webp', production: {}, combat: { hp: 150, atk: 22, def: 9 }, skill: { id: 'beast-charge', name: '皇家陣型衝鋒', desc: '與獅鷲夥伴一同衝鋒，以騎槍、空中突擊與守護屏障壓制敵陣。' } },
  { id: 'angelknight', name: '聖光天使騎士', type: 'npc', pool: 'ultra-recruit', tierRarity: 'ultra', rarity: 'ultra', unlockStage: 3, icon: '👼', attackType: 'holy', production: {}, combat: { hp: 170, atk: 15, def: 12 }, skill: { id: 'holy-judgement', name: '聖光審判', desc: '展開羽翼聖盾，以聖光審判減傷並制裁前排敵人。' }, line: '聖光守護系', reference: '../assets/characters/legend/holy-angel-knight.webp', desc: '守護光明與淨化的天使騎士，金色羽翼與聖杖結界是她最醒目的特徵；三轉後納入常駐傳說池。' },
  { id: 'radiantgiver', name: '光輝賜予者', type: 'npc', pool: 'ultra-recruit', tierRarity: 'ultra', rarity: 'ultra', unlockStage: 3, icon: '🌟', attackType: 'holy', production: {}, combat: { hp: 115, atk: 10, def: 7, heal: 12 }, skill: { id: 'sacred-heal', name: '聖域治療', desc: '治療最虛弱同伴，並給予守護聖盾與群體光環增益。' }, line: '光輝支援系', reference: '../assets/characters/legend/radiant-giver.webp', desc: '以光芒守護希望的支援者，擅長持續治療、團體增益與團隊守護；三轉後納入常駐傳說池。' },
  { id: 'earthwalker', name: '憾地行者', type: 'hero', rarity: 'ultra', preview: 'legend', pool: 'ultra-future', unlockStage: 4, icon: '🗿', attackType: 'physical', production: {}, combat: { hp: 225, atk: 18, def: 16 }, skill: { id: 'earth-quake', name: '碎岩重擊', desc: '巨鎚撼地，召喚岩柱與岩壁守護前線，束縛並壓制敵人。' }, line: '大地守護系', reference: '../assets/characters/legend/earth-walker.webp', story: '以大地為盾的前排戰場控制者，高耐久、範圍打擊與岩壁守護是他的核心定位；規劃於後續四轉常駐池開放。' },
  { id: 'waltzgunner', name: '華爾滋槍舞者', type: 'npc', tierRarity: 'rare', unlockStage: 1, icon: '🎭', attackType: 'pierce', production: { leather: 1 }, combat: { hp: 62, atk: 10, def: 5 }, skill: { id: 'waltz-open', name: '華麗開場', desc: '舞步接續雙槍連射，在迴旋與側跳間打出華爾滋式連續彈幕。' }, line: '舞踏射擊系', reference: '../assets/characters/legend/waltz-gunner.webp', story: '靈活的雙槍舞者，舞步、換彈與槍術銜接；目前做為稀有常駐同伴加入卡池。' },
  { id: 'doomgiver', name: '厄影賜予者', type: 'hero', rarity: 'ultra', preview: 'legend', pool: 'ultra-limited', unlockStage: 5, icon: '🌙', attackType: 'dark', production: {}, combat: { hp: 108, atk: 22, def: 5 }, skill: { id: 'weakening-sigil', name: '赤印弱化', desc: '布下詛咒陣印，降低防禦並施加緩速、束縛與凋零壓制。' }, line: '詛咒秘法系', reference: '../assets/characters/legend/doom-giver.webp', story: '細縛敵意、招致終焉的詛咒施法者，擅長持續減益、機動詛咒與團體壓制；規劃為未來活動或限定傳說。' },
  { id: 'silveredge', name: '銀刃', type: 'hero', rarity: 'ultra', preview: 'legend', pool: 'ultra-future', unlockStage: 4, icon: '🔭', attackType: 'pierce', production: {}, combat: { hp: 108, atk: 24, def: 6 }, skill: { id: 'precision-shot', name: '精準單擊', desc: '精密瞄準後開火，配合迅速連射、跳彈與多重彈幕提供火力支援。' }, line: '機巧槍手系', reference: '../assets/characters/legend/silver-edge.webp', story: '攜精密步槍與機械配件的遠攻支援者，高機動、連續壓制與單體精準輸出；規劃於後續四轉常駐池開放。' },
  { id: 'malek', name: '麥爾克', type: 'hero', rarity: 'ultra', preview: 'legend', pool: 'ultra-future', unlockStage: 4, icon: '🍺', attackType: 'holy', production: {}, combat: { hp: 132, atk: 12, def: 8, heal: 12 }, skill: { id: 'cheer-up', name: '夥伴乾杯', desc: '舉杯激勵全隊，提升攻擊並恢復同伴，泡沫與酒桶可造成範圍減速。' }, line: '酒場支援系', reference: '../assets/characters/legend/malek-brewer.webp', story: '好酒相伴的團隊支援者，治療、增益、範圍傷害與豪氣魅力並存；規劃於後續四轉常駐池開放。' },
  { id: 'midnightnecromancer', name: '午夜秘儀師', type: 'hero', rarity: 'ultra', preview: 'legend', pool: 'ultra-limited', unlockStage: 5, icon: '💀', attackType: 'dark', production: {}, combat: { hp: 102, atk: 23, def: 5 }, skill: { id: 'undead-legion', name: '死者軍團', desc: '召喚骸骨軍團齊射，骨刺風暴與亡者護軍構成中線壓制。' }, line: '死靈召喚系', reference: '../assets/characters/legend/midnight-necromancer.webp', story: '與死亡共舞的秘儀師，透過骨骼軍團、範圍控場與靈魂之火持續壓制敵陣；規劃為未來活動或限定傳說。' },
  { id: 'satsuki', name: '時界幻術師・朔月', type: 'hero', rarity: 'ultra', preview: 'legend', pool: 'ultra-limited', unlockStage: 5, icon: '🌙', attackType: 'dark', production: {}, combat: { hp: 128, atk: 13, def: 7 }, skill: { id: 'time-freeze', name: '時隙停滯', desc: '展開時界術式減緩敵方攻擊，鏡影複寫與終砂領域可支援戰術佈陣。' }, line: '時界幻術系', reference: '../assets/characters/npc-friends/satsuki.webp', story: '操控時間與鏡影的傳說支援者，擅長控場、減速與戰術保護；規劃為未來活動或限定傳說，現階段無法抽取。' },
  { id: 'eternalbalance', name: '星界時將・永劫之衡', type: 'hero', rarity: 'mythic', preview: 'mythic', unlockDay: 999, icon: '⏳', attackType: 'dark', production: {}, combat: { hp: 150, atk: 18, def: 8 }, skill: { id: 'stellar-time-stop', name: '星界時停', desc: '停止時間並召喚晶體流星災厄，以無限鏡翼與月蝕領域壓制敵陣。' }, line: '時空控場系', reference: '../assets/characters/legend/eternal-balance.webp', story: '在終焉彼岸仍以自己意志轉命於無限可能性的時界守護者；目前為神話未開放預覽，開放前無法抽取。' },
  { id: 'voidruler', name: '裂界齒刃・玄霄', type: 'hero', rarity: 'mythic', preview: 'mythic', unlockDay: 999, icon: '🗡️', attackType: 'pierce', production: {}, combat: { hp: 165, atk: 25, def: 8 }, skill: { id: 'black-hole-clock', name: '黑洞時鐘', desc: '以次元虛刑與時裂殘影斬裂世界，虛空新星領域可壓制群體敵人。' }, line: '裂界劍刃系', reference: '../assets/characters/legend/void-blade.webp', story: '斷裂世界由之刃重連的裂界劍士；目前為神話未開放預覽，開放前無法抽取。' },
  { id: 'abyssqueen', name: '深淵女皇', type: 'event', rarity: 'eventEpic', preview: 'event', unlockDay: 999, icon: '🌊', attackType: 'water', production: {}, combat: { hp: 125, atk: 22, def: 7 }, skill: { id: 'abyss-tide', name: '潮汐淹沒', desc: '召喚海渦、幽鰭群舞與深海壓境，以領域水流和觸手束縛改變戰場。' }, line: '深海活動系', reference: '../assets/characters/event/abyss-queen.webp', story: '萬海之下皆歸於寂的深淵女皇；目前為活動限定預覽，活動開放前無法抽取。' }
];

const JOB_META = {
  traveler: {
    tier: 'protagonist', line: '星界旅人系', first: '見習旅人',
    chain: ['見習旅人', '轉職分支'],
    story: '玩家開場的基礎狀態；第一次轉職時從九條戰鬥成長線中選擇，主角階段會影響高階家園 NPC 卡池開放。',
    stages: [
      { name: '見習旅人', level: 'Lv.1', equip: '木杖、布袋、樸素布衣', skills: ['基本探索'], note: '開場獨自探索；Lv.8 與轉職結晶可用於選擇第一條主角分支。' }
    ]
  },
  knight: {
    tier: 'final', line: '守衛近戰系', first: '見習旅人',
    chain: ['見習旅人', '護衛學徒', '步兵衛士', '聖殿騎士', '聖盾戰士'],
    story: '從沒有盔甲的初心旅人，成長為展開聖盾結界的前線守護者。',
    stages: [
      { name: '見習旅人', level: 'Lv.1–10', equip: '木製短劍、布袋、樸素布衣', skills: ['基本防禦姿態'], note: '初始狀態，服裝簡單，尚未擁有盔甲與盾牌。' },
      { name: '護衛學徒', level: 'Stage 1', equip: '練習短劍、木製圓盾、布質肩巾、皮革輕甲、皮革手套、皮革長靴、腰包、學徒徽章', skills: ['盾擊', '防禦姿態', '守護同伴'], note: '近戰防禦起步，以守護同伴與穩定防禦保護隊友。', image: '../assets/characters/knight/knight-stage1.webp' },
      { name: '步兵衛士', level: 'Stage 2', equip: '單手劍、大型盾、騎士鎧甲、護手護脛、藍色披風與腰帶', skills: ['堅守防禦', '盾擊反制', '保護同伴', '短暫反擊'], note: '正規步兵形態，堅實防禦、保護同伴並守住戰線。', image: '../assets/characters/knight/knight-stage2.webp' },
      { name: '聖殿騎士', level: 'Stage 3', equip: '單手劍、大盾、藍金板甲、羽翼頭盔、十字徽章與守護旗幟', skills: ['聖盾守護', '替身護衛', '盾擊反制', '光輝結界', '堅毅推進', '聖域陣勢'], note: '信念守護者，以聖盾與光輝結界保護同伴並守住城門。', image: '../assets/characters/knight/knight-stage3.webp' },
      { name: '聖盾戰士', level: 'Stage 4', equip: '聖劍、聖盾、藍金聖鎧、頭盔、深藍披風與聖域旗幟', skills: ['神聖壁壘', '同伴守護', '盾牌反擊', '聖光城塞', '攔截衝鋒', '不破聖域'], note: '最終聖盾形態；以身為盾，在不破聖域中守護同伴。', image: '../assets/characters/knight/knight-stage4.webp' }
    ]
  },
  archer: {
    tier: 'final', line: '森林遊俠系', first: '見習旅人',
    chain: ['見習旅人', '獵戶學徒', '巡林斥候', '荒野獵手', '森林神射手'],
    story: '在森林巡邏、狩獵與追蹤中練出遠程精準、箭雨與精靈共鳴能力。',
    stages: [
      { name: '見習旅人', level: 'Lv.1–10', equip: '普通木弓、布製便服', skills: ['基礎射擊'], note: '初學弓箭與森林移動。' },
      { name: '獵戶學徒', level: 'Stage 1', equip: '木製短弓、箭筒、皮革輕甲、皮手套、腰包與追蹤短刀', skills: ['穩定瞄準', '單體射擊', '追蹤足跡'], note: '熱愛自然的年輕獵人，以準確箭矢守護同伴。', image: '../assets/characters/archer/archer-stage1.webp' },
      { name: '巡林斥候', level: 'Stage 2', equip: '巡林長弓、箭筒、野外指南針、皮革肩甲、腰包、水壺、調查筆記與偵查披風', skills: ['標記追蹤', '連射雙矢', '設置絆索', '靈活閃避'], note: '偵查與機動並重，於林野間追蹤敵蹤、設陷阱與閃避突襲。', image: '../assets/characters/archer/archer-stage2.webp' },
      { name: '荒野獵手', level: 'Stage 3', equip: '荒野長弓、箭矢、箭筒、皮革斗篷、腰帶、腰包、匕首與望遠鏡', skills: ['穿透箭', '多重箭雨', '定身箭', '叢林隱匿', '陷阱捕捉', '獸徑連矢'], note: '熟悉荒野與追蹤狩獵，以精準射擊與陷阱掌控戰場。', image: '../assets/characters/archer/archer-stage3.webp' },
      { name: '森林神射手', level: 'Stage 4', equip: '星神長弓、精靈箭矢、頭飾、森林鎧甲、綠葉披風與背飾箭袋', skills: ['翠葉之矢', '連射三矢', '穿林破空', '無聲葉步', '指引標記', '萬木穿雲'], note: '最終森林守護者；高機動、精準射擊，並以自然之力支援同伴。', image: '../assets/characters/archer/archer-stage4.webp' }
    ]
  },
  mage: {
    tier: 'final', line: '元素秘法系', first: '見習學徒',
    chain: ['見習學徒', '元素學徒', '魔導士', '咒法師', '秘法術士'],
    story: '從基礎元素感應開始，最終掌握冰霜、火焰、雷電與空間秘奧。',
    stages: [
      { name: '見習學徒', level: 'Lv.1–10', equip: '橡木短杖', skills: ['魔法彈'], note: '基礎魔法與起步旅程。' },
      { name: '元素學徒', level: 'Stage 1', equip: '元素手杖、藍色魔法袍、魔法書、腰包與元素夥伴', skills: ['小火花', '水波漣漪', '法杖普通攻擊'], note: '操縱基礎元素與靈活支援，守護身邊的元素夥伴。', image: '../assets/characters/mage/mage-stage1.webp' },
      { name: '魔導士', level: 'Stage 2', equip: '水晶魔導杖、魔導書、藍綠魔法斗篷、法袍與隨身書包', skills: ['火焰術', '冰霜術', '風刃術', '地裂術'], note: '多屬性魔法與範圍控制，支援與輸出並重。', image: '../assets/characters/mage/mage-stage2.webp' },
      { name: '咒法師', level: 'Stage 3', equip: '符文法杖、咒語符旗、藍白咒法袍、咒術法典與護身結界', skills: ['元素束縛', '鎖炎禁縛', '冰封咒縛', '烈風結界', '大地護縛', '疊層詠咒'], note: '編織元素與咒縛，以符文與結界操控戰場。', image: '../assets/characters/mage/mage-stage3.webp' },
      { name: '秘法術士', level: 'Stage 4', equip: '星秘法杖、秘法法典、藍金秘法袍、水晶結界與星界紋章', skills: ['奧術匯聚', '元素漩渦', '符文禁錮', '水晶結界', '星界爆發', '萬象秘儀'], note: '掌握元素與奧術之力，以智慧守護夥伴並改寫戰局。', image: '../assets/characters/mage/mage-stage4.webp' }
    ]
  },
  priest: {
    tier: 'final', line: '聖職治療系', first: '祈願學徒',
    chain: ['祈願學徒', '聖殿見習生', '祝福司祭', '聖光牧師', '神聖祭司'],
    story: '由祈福與照料傷者起步，逐步掌握群體治療、結界、淨化與奇蹟支援。',
    stages: [
      { name: '祈願學徒', level: 'Lv.1–10', equip: '禱告杖、初始布袋', skills: ['基礎治療', '祝福'], note: '學習最簡單的治療與祈福。' },
      { name: '聖殿見習生', level: 'Stage 1', equip: '初心法杖、祈禱手冊、白藍見習長袍、腰包與十字吊飾', skills: ['治癒微光', '祈禱祝福', '支援道具'], note: '溫柔學習治療與守護，在旅途中照料同伴。', image: '../assets/characters/priest/priest-stage1.webp' },
      { name: '祝福司祭', level: 'Stage 2', equip: '藍寶石聖杖、祈禱書、白藍司祭長袍、白花飾與祝福結界', skills: ['治癒祈禱', '勇氣祝福', '聖光守護', '淨化之手'], note: '以神聖之力治癒夥伴，給予祝福並守護同伴。', image: '../assets/characters/priest/priest-stage2.webp' },
      { name: '聖光牧師', level: 'Stage 3', equip: '聖光法杖、祈禱法典、白金光牧師袍、聖結界徽記與水晶墜飾', skills: ['全體治癒', '神聖護盾', '淨化詛咒', '聖域結界', '復活盟友', '聖光波動'], note: '守護同伴、治癒傷痛，以神聖之光護伴前行。', image: '../assets/characters/priest/priest-stage3.webp' },
      { name: '神聖祭司', level: 'Stage 4', equip: '黃金聖杖、神聖法典、藍金祭師袍、頭紗、白羽飾與聖域紋章', skills: ['神聖治癒', '聖光結界', '淨化之光', '聖域庇護', '復活禱言', '天穹聖恩'], note: '以聖光守護眾人、慈悲療癒傷痛，最終治療與奇蹟支援形態。', image: '../assets/characters/priest/priest-stage4.webp' }
    ]
  },
  rogue: {
    tier: 'final', line: '影行迅擊系', first: '見習旅人／無名學徒',
    chain: ['見習旅人／無名學徒', '盜賊學徒', '影行者', '夜襲刺客', '暗影遊俠'],
    story: '在夜色、陷阱與殘影之間磨練身法，最終成為瞬間輸出的暗影迅擊者。',
    stages: [
      { name: '見習旅人／無名學徒', level: 'Lv.1–10', equip: '木劍、布袋', skills: ['笨拙突刺'], note: '初始初心者，動作與身法都還生疏。' },
      { name: '盜賊學徒', level: 'Stage 1', equip: '短刀、刀鞘、皮革腰包、圍巾、皮帶、繩索、藥水與錢幣', skills: ['迅捷步伐', '小刀佯攻'], note: '以輕巧腳步與小刀誘敵，在城巷與暗影中學習觀察和迴避。', image: '../assets/characters/rogue/rogue-stage1.webp' },
      { name: '影行者', level: 'Stage 2', equip: '暗影雙刃、兜帽披風、皮帶腰包、藥水與護手護脛', skills: ['影影側步', '雙刃連擊', '煙霧掩護', '悄然翻越'], note: '潛行、翻越障礙與煙霧脫離，於月夜暗影之間接近目標。', image: '../assets/characters/rogue/rogue-stage2.webp' },
      { name: '夜襲刺客', level: 'Stage 3', equip: '毒刃雙匕首、黑紫刺客披風、面罩、毒藥瓶、腰帶戰靴與水晶墜飾', skills: ['伏影突襲', '暗影衝刺', '雙刃交錯', '煙幕遁影', '毒刃流轉', '月影連射'], note: '從暗影中躍出伏擊，以煙幕、毒刃與連續攻擊瞬間壓制目標。', image: '../assets/characters/rogue/rogue-stage3.webp' },
      { name: '暗影遊俠', level: 'Stage 4', equip: '暗影長弓、箭矢箭袋、匕首、兜帽長斗篷、輕型護甲與皮製腰帶', skills: ['暗影箭', '貫穿射擊', '幽影連矢', '偽裝潛行', '雙武器切換', '無月箭雨'], note: '最終迅擊形態；弓刃雙修，在潛行與箭雨之間守護同伴、引導勝利。', image: '../assets/characters/rogue/rogue-stage4.webp' }
    ]
  },
  smith: {
    tier: 'advanced', line: '煉金製作系', first: '學徒工匠',
    chain: ['學徒工匠', '藥瓶學徒', '炸彈工匠', '煉金術士', '星界煉金工匠'],
    story: '從採集工具與基礎藥水開始，逐步走向元素轉化、強效藥劑、星界調和與道具創造。',
    stages: [
      { name: '學徒工匠', level: 'Stage 1', equip: '採集工具、工具箱', skills: ['素材採集', '基礎調劑'], note: '學習採集草藥、礦物與基礎工藝。' },
      { name: '藥瓶學徒', level: 'Stage 2', equip: '皮革圍裙、藥瓶袋', skills: ['治癒藥水'], note: '認識草藥保存與基礎藥瓶調製。' },
      { name: '炸彈工匠', level: 'Stage 3', equip: '藥劑腰包、煉金工具', skills: ['藥劑投擲', '元素試作'], note: '製作治療藥水、炸藥與試作元素道具。' },
      { name: '煉金術士', level: 'Stage 4', equip: '煉金手套、法杖、藥瓶', skills: ['元素轉化', '強效藥劑'], note: '材料轉化與戰場支援道具。' },
      { name: '星界煉金工匠', level: 'Stage 5', equip: '星界核心、煉金聖器', skills: ['星界調和', '元素爆發', '道具創造'], note: '最終煉金製造與團隊支援形態。' }
    ]
  },
  summoner: {
    tier: 'final', line: '四靈契約系', first: '見習旅人',
    chain: ['見習旅人', '元素靈契師', '萬靈召契師', '元素召喚師', '四靈神使'],
    story: '從見習旅人締結第一個元素契約，成長為召喚水、火、大地與風精靈的四靈神使。',
    stages: [
      { name: '見習旅人', level: 'Lv.1–10', equip: '木杖、布袋、樸素布衣', skills: ['元素感應'], note: '尚未締結精靈契約；轉職後成為元素靈契師。' },
      { name: '元素靈契師', icon: '💧', level: 'Stage 1', equip: '木杖、見習魔法書、小腰包', skills: ['小精靈召喚', '水滴彈'], note: '水之小精靈陪伴的初階靈契支援。', image: '../assets/characters/summoner/summoner-stage1.webp' },
      { name: '萬靈召契師', icon: '✨', level: 'Stage 2', equip: '星泉木杖、召喚魔法書、隨身腰包', skills: ['水靈召喚', '焰狐擊', '苔岩守護', '共鳴法陣'], note: '可同時召喚水、火、大地夥伴，進行陣法支援。', image: '../assets/characters/summoner/summoner-stage2.webp' },
      { name: '元素召喚師', icon: '🍃', level: 'Stage 3', equip: '星輝木杖・潮語、召喚師法典、冒險腰包', skills: ['水靈契約', '焰狐擊', '苔岩守護', '風羽穿梭', '元素共鳴'], note: '四靈契約成形，支援、治療與干擾兼備。', image: '../assets/characters/summoner/summoner-stage3.webp' },
      { name: '四靈神使', icon: '🌟', level: 'Stage 4', equip: '星輝聖杖・四靈之約、永恆契約法典、召喚師禮包', skills: ['潮汐神使', '焰靈契約', '森城守護', '天風使者', '四靈共鳴', '終極合契'], note: '傳說神使形態；四靈契約支援隊伍，可治療、結界與元素共鳴。', image: '../assets/characters/summoner/summoner-stage4.webp' }
    ]
  },
  shadowblade: {
    tier: 'final', line: '影刃暗殺系', first: '見習旅人',
    chain: ['見習旅人', '暗巷學徒', '夜行遊俠', '紫刃獵手', '影刃刺客'],
    story: '從見習旅人磨練身法與觀察力，成長為潛行、煙霧、毒刃與飛刃並用的影刃刺客。',
    stages: [
      { name: '見習旅人', level: 'Lv.1–10', equip: '木劍、布袋、樸素布衣', skills: ['身法基礎'], note: '尚未接觸煙霧與毒刃；轉職後成為暗巷學徒。' },
      { name: '暗巷學徒', icon: '🗡️', level: 'Stage 1', equip: '短刀、腰間小袋、兜帽披風、頸巾與腰帶', skills: ['影步', '迅影斬'], note: '敏捷近戰起步，以短刀與影步在暗巷接近目標。', image: '../assets/characters/shadowblade/shadowblade-stage1.webp' },
      { name: '夜行遊俠', icon: '🌙', level: 'Stage 2', equip: '雙刃、短刀、煙霧瓶、腰包、腿帶與披風', skills: ['影步閃避', '雙刃連擊', '煙霧掩護', '投擲煙霧瓶'], note: '潛行、機動與連擊兼備，可利用煙霧掩護突襲。', image: '../assets/characters/shadowblade/shadowblade-stage2.webp' },
      { name: '紫刃獵手', icon: '🔪', level: 'Stage 3', equip: '紫刃雙刀、飛刃、毒煙瓶、隱身斗篷、兜帽與腰包', skills: ['影遁突襲', '雙刃連斬', '瞬投飛刃', '毒煙隱身', '精準伏擊'], note: '潛行爆發、毒煙隱身與伏擊定位成形。', image: '../assets/characters/shadowblade/shadowblade-stage3.webp' },
      { name: '影刃刺客', icon: '🌑', level: 'Stage 4', equip: '雙刃、飛刀、毒刃、隱身斗篷、暗部裝飾配件', skills: ['影遁瞬殺', '雙刃連舞', '毒刃突刺', '暗影飛刀', '十字斬擊', '煙幕隱身'], note: '傳說暗殺形態；以煙幕、瞬步與雙刃完成高爆發突擊。', image: '../assets/characters/shadowblade/shadowblade-stage4.webp' }
    ]
  },
  berserker: {
    tier: 'final', line: '怒火近戰系', first: '見習旅人',
    chain: ['見習旅人', '赤刃傭兵', '烈火劍士', '焰誓鬥將', '聖誓狂戰士'],
    story: '從見習旅人學習基礎格鬥與護體姿態，成長為以巨劍、焰誓與狂暴壓制前線的聖誓狂戰士。',
    stages: [
      { name: '見習旅人', level: 'Lv.1–10', equip: '木劍、布袋、樸素布衣', skills: ['基礎格鬥'], note: '尚未配備重甲與巨劍；轉職後成為赤刃傭兵。' },
      { name: '赤刃傭兵', icon: '🗡️', level: 'Stage 1', equip: '直劍、小盾、皮革甲、紅色披風、頭盔與腰包', skills: ['斬擊', '突刺', '防禦姿態', '回身斬'], note: '以劍為生，攻守兼備的近戰起步形態。', image: '../assets/characters/berserker/berserker-stage1.webp' },
      { name: '烈火劍士', icon: '🔥', level: 'Stage 2', equip: '雙手巨劍、焰紋鎧甲、護手護靴、牛角頭盔', skills: ['旋炎斬', '烈火橫斬', '劍氣守勢', '瞬影突進', '踏斬', '餘燼斬'], note: '烈焰之刃壓制敵人，攻守與機動兼備。', image: '../assets/characters/berserker/berserker-stage2.webp' },
      { name: '焰誓鬥將', icon: '⚔️', level: 'Stage 3', equip: '誓焰大劍、誓約紋章、紅黑鎧甲、護手護脛與披風', skills: ['焰掃橫斬', '烈焰十字斬', '裂地重斬', '焰之護息', '躍炎突斬', '誓守之陣'], note: '鬥將級誓約近戰，兼具火焰突破與防禦陣勢。', image: '../assets/characters/berserker/berserker-stage3.webp' },
      { name: '聖誓狂戰士', icon: '⚜️', level: 'Stage 4', equip: '雙手聖誓巨劍、聖誓鎧甲、紅色披風、誓約紋章與護甲配件', skills: ['旋風斬', '怒火狂暴', '崩裂重擊', '嗜血咆哮', '跳斬', '聖誓裁決'], note: '傳說聖誓狂戰形態；以無畏狂暴與巨劍壓制前線。', image: '../assets/characters/berserker/berserker-stage4.webp' }
    ]
  },
  beastrider: {
    tier: 'final', line: '騎乘夥伴系', first: '見習旅人',
    chain: ['見習旅人', '見習獸騎手', '風翼馴獸師', '獅鷲騎士', '皇家馴獸騎兵'],
    story: '從見習旅人學習騎乘預備與夥伴默契，成長為與獅鷲並肩衝鋒的皇家馴獸騎兵。',
    stages: [
      { name: '見習旅人', level: 'Lv.1–10', equip: '短矛、布袋、樸素布衣', skills: ['騎乘預備'], note: '尚未與坐騎締結默契；轉職後成為見習獸騎手。' },
      { name: '見習獸騎手', icon: '🐾', level: 'Stage 1', equip: '短矛、旅人圍巾、皮製護甲、皮手套、長靴、幼獅鷲與鞍具', skills: ['吹哨呼喚', '騎乘馳行'], note: '與幼年獅鷲結下羈絆，在旅途中累積夥伴默契。', image: '../assets/characters/beastrider/beastrider-stage1.webp' },
      { name: '風翼馴獸師', icon: '🦅', level: 'Stage 2', equip: '騎槍、長槍、毛皮披肩、手套靴子、鞍具與繩繩', skills: ['風翼躍升', '羽風突進', '騎槍突擊', '羽翼守護'], note: '乘風而行，與翼獸共戰的機動突擊形態。', image: '../assets/characters/beastrider/beastrider-stage2.webp' },
      { name: '獅鷲騎士', icon: '🛡️', level: 'Stage 3', equip: '長槍騎槍、披風紋章、鞍具、騎士鎧甲與成年獅鷲', skills: ['騎槍突刺', '翼風之刃', '空中斬擊', '守護壁障', '獅鷲衝鋒', '獅鷲協同攻擊'], note: '騎乘與空中攻擊兼備的騎士形態。', image: '../assets/characters/beastrider/beastrider-stage3.webp' },
      { name: '皇家馴獸騎兵', icon: '👑', level: 'Stage 4', equip: '騎士槍、長劍、皇家板甲、皇家披風、獅鷲坐騎與紋章旗', skills: ['皇家陣型衝鋒', '獅鷲之爪', '羽翼屏障', '空中槍墜', '人馬一心', '王翼聖裁'], note: '傳說皇家騎乘形態；與獅鷲夥伴衝鋒、空中突擊與守護屏障並重。', image: '../assets/characters/beastrider/beastrider-stage4.webp' }
    ]
  }
};

const AVATAR_COLORS = {
  traveler: { body: '#8fa8c7', accent: '#ffd454', hair: '#4a3a2d' },
  farmer: { body: '#5f9e57', accent: '#e6c957', hair: '#7a4f2d' },
  lumberjack: { body: '#7a4f31', accent: '#b88755', hair: '#5d3a23' },
  miner: { body: '#5c6f7a', accent: '#b0bec5', hair: '#3b4a52' },
  smith: { body: '#c86b42', accent: '#5ce6ff', hair: '#ff6b6b', scarf: '#343b46' },
  herbalist: { body: '#4f8f5b', accent: '#9bd6a5', hair: '#6b4a2f' },
  advherbalist: { body: '#3f7f6b', accent: '#d7b26a', hair: '#5a3f25' },
  seniorherbalist: { body: '#5f7a9e', accent: '#b7e6d0', hair: '#3d4f6b' },
  masterherbalist: { body: '#3f8f5b', accent: '#ffd454', hair: '#2f5d46' },
  blacksmith: { body: '#6d4c3a', accent: '#c86b42', hair: '#4a3228' },
  advblacksmith: { body: '#7a523a', accent: '#e6a35c', hair: '#3d2b22' },
  seniorblacksmith: { body: '#6b3f35', accent: '#ffb26b', hair: '#2f2520' },
  legendblacksmith: { body: '#34304a', accent: '#ffd454', hair: '#241f1c', scarf: '#c8a24a' },
  knight: { body: '#cfd8dc', accent: '#ffd454', hair: '#7a4f2d', scarf: '#ff6b6b' },
  archer: { body: '#3f8f68', accent: '#a5d6a7', hair: '#6fd38b' },
  mage: { body: '#7c5cc4', accent: '#6db7ff', hair: '#6db7ff' },
  priest: { body: '#f4c7c7', accent: '#e6c957', hair: '#f2b8a0' },
  rogue: { body: '#343b46', accent: '#ff6b6b', hair: '#e9f3ec', scarf: '#ff6b6b' },
  summoner: { body: '#6d5aa8', accent: '#7de3ff', hair: '#8fd0ff' },
  shadowblade: { body: '#4a3656', accent: '#b784ff', hair: '#e8e8f0', scarf: '#7b5aa6' },
  berserker: { body: '#8e4a3a', accent: '#ffcf5c', hair: '#ff7a5c', scarf: '#5a2f28' },
  beastrider: { body: '#c8d6e8', accent: '#ffd454', hair: '#dfeeff' }
};

const AVATAR_HATS = {
  farmer: '<ellipse cx="32" cy="19" rx="15" ry="3" fill="#e6c957"/><path d="M26 19 Q26 10 32 10 Q38 10 38 19Z" fill="#f2d777"/>',
  lumberjack: '<rect x="24" y="13" width="16" height="7" rx="3" fill="#7a4f31"/><rect x="22" y="18" width="20" height="3" rx="1.5" fill="#5d3a23"/>',
  miner: '<path d="M22 24 Q22 13 32 13 Q42 13 42 24Z" fill="#b0bec5"/><circle cx="32" cy="18" r="3" fill="#ffd454"/>',
  smith: '<circle cx="26" cy="16" r="3.5" fill="#5ce6ff" stroke="#222" stroke-width="1.4"/><circle cx="38" cy="16" r="3.5" fill="#5ce6ff" stroke="#222" stroke-width="1.4"/><path d="M29.5 16 h5" stroke="#222" stroke-width="1.4"/><path d="M24 13 Q32 8 40 13" stroke="#ff6b6b" stroke-width="2" fill="none" stroke-linecap="round"/>',
  herbalist: '<path d="M21 26 Q24 13 32 13 Q40 13 43 26 L38 26 Q36 19 32 19 Q28 19 26 26Z" fill="#4f8f5b"/><circle cx="38" cy="20" r="2" fill="#9bd6a5"/>',
  advherbalist: '<rect x="25" y="14" width="14" height="10" rx="3" fill="#3f7f6b"/><path d="M30 14 h4 v-4 h-4z" fill="#d7b26a"/><circle cx="32" cy="19" r="2" fill="#fff"/>',
  seniorherbalist: '<path d="M24 16 Q32 9 40 16 L38 22 H26Z" fill="#5f7a9e"/><circle cx="32" cy="16" r="2.5" fill="#b7e6d0"/>',
  masterherbalist: '<path d="M23 18 Q32 8 41 18 L38 23 H26Z" fill="#3f8f5b"/><circle cx="32" cy="15" r="2.8" fill="#ffd454"/><path d="M32 18 l0 5" stroke="#ffd454" stroke-width="1.4"/>',
  blacksmith: '<path d="M22 24 Q22 13 32 13 Q42 13 42 24 L37 24 Q36 18 32 18 Q28 18 27 24Z" fill="#d9c7a6"/><circle cx="32" cy="18" r="2" fill="#6d4c3a"/>',
  advblacksmith: '<path d="M22 24 Q22 13 32 13 Q42 13 42 24 L37 24 Q36 18 32 18 Q28 18 27 24Z" fill="#c8b184"/><rect x="27" y="17" width="10" height="3" rx="1.5" fill="#7a523a"/>',
  seniorblacksmith: '<path d="M23 17 Q32 10 41 17 L38 22 H26Z" fill="#6b3f35"/><circle cx="32" cy="16" r="2.4" fill="#ffb26b"/>',
  legendblacksmith: '<path d="M23 18 Q32 8 41 18 L38 23 H26Z" fill="#34304a"/><circle cx="32" cy="15" r="2.8" fill="#ffd454"/><path d="M28 22 h8 v3 h-8z" fill="#c8a24a"/>',
  knight: '<path d="M21 42 Q18 51 21 58 L27 54Z" fill="#b53939"/><path d="M43 42 Q46 51 43 58 L37 54Z" fill="#b53939"/><rect x="25" y="45" width="14" height="3" rx="1.5" fill="#ffd454" opacity=".85"/>',
  archer: '<path d="M20 27 Q20 12 32 12 Q44 12 44 27 L39 27 Q39 18 32 18 Q25 18 25 27Z" fill="#3f8f68"/>',
  mage: '<path d="M22 32 L32 25 L42 32 L39 38 L25 38Z" fill="#5f439a"/><circle cx="32" cy="17" r="3.2" fill="#6db7ff" stroke="#ffffff" stroke-width="1"/><path d="M32 20 L32 14" stroke="#ffffff" stroke-width="1.2"/>',
  priest: '<path d="M22 25 Q32 15 42 25 L42 31 Q32 24 22 31Z" fill="#f4f1e8"/><path d="M30 17 h4 v3 h3 v4 h-3 v3 h-4 v-3 h-3 v-4 h3z" fill="#e6c957"/>',
  rogue: '<path d="M20 27 Q20 12 32 12 Q44 12 44 27 L38 27 Q38 18 32 18 Q26 18 26 27Z" fill="#343b46"/>',
  summoner: '<path d="M20 28 L32 10 L44 28 Z" fill="#5f439a"/><circle cx="32" cy="18" r="2.6" fill="#7de3ff"/><path d="M22 28 h20" stroke="#7de3ff" stroke-width="2"/>',
  shadowblade: '<path d="M19 30 Q20 11 32 11 Q44 11 45 30 L39 28 Q37 18 32 18 Q27 18 25 28Z" fill="#4a3656"/><path d="M26 25 h12 v4 h-12Z" fill="#2b2133"/>',
  berserker: '<path d="M23 18 Q20 10 16 8 Q22 9 25 15Z" fill="#b8b8b8"/><path d="M41 18 Q44 10 48 8 Q42 9 39 15Z" fill="#b8b8b8"/><rect x="23" y="15" width="18" height="8" rx="3" fill="#8e4a3a"/><circle cx="32" cy="19" r="2" fill="#ffcf5c"/>',
  beastrider: '<path d="M23 18 Q28 11 32 11 Q36 11 41 18 L37 20 Q35 15 32 15 Q29 15 27 20Z" fill="#c8d6e8"/><path d="M22 18 Q16 14 14 8 Q21 11 25 16Z" fill="#ffd454"/><path d="M42 18 Q48 14 50 8 Q43 11 39 16Z" fill="#ffd454"/>'
};

function avatarHtml(jobId, rarity = 'common') { const sheet = heroSpriteSheet({job: jobId, advanceStage: 1}) || '../assets/sprites/traveler-sprite-sheet.webp'; return `<span class="avatar avatar-${rarity} avatar-sprite" style="background-image:url('${sheet}')" aria-label="${jobId}"></span>`; // v917 RO精靈立繪
  const job = JOBS.find(j => j.id === jobId) || JOBS[0];
  const color = AVATAR_COLORS[job.id] || { body: '#607d8b', accent: '#b0bec5' };
  const hat = AVATAR_HATS[job.id] || '';
  const hair = color.hair ? `<path d="M20.5 27 Q20.5 12 32 12 Q43.5 12 43.5 27 L38.5 23.5 Q36.5 17 32 17 Q27.5 17 25.5 23.5Z" fill="${color.hair}"/>` : '';
  const scarf = color.scarf ? `<path d="M22 37 Q32 41 42 37 L40 43 Q32 46 24 43Z" fill="${color.scarf}"/>` : '';
  return `<span class="avatar avatar-${rarity}" aria-label="${job.name}">
    <svg viewBox="0 0 64 64" role="img" aria-hidden="true">
      <circle cx="32" cy="32" r="29" fill="rgba(255,255,255,0.08)" stroke="var(--rarity, #9db5a7)" stroke-width="2"/>
      <circle cx="32" cy="37" r="19" fill="${color.accent}" opacity="0.14"/>
      <path d="M17 59 Q20 43 32 43 Q44 43 47 59 Z" fill="${color.body}"/>
      <path d="M22 46 Q32 41 42 46 L40 51 Q32 47 24 51Z" fill="rgba(255,255,255,0.16)"/>
      <circle cx="32" cy="27" r="13" fill="#f2c9a5"/>
      ${hair}
      <ellipse cx="27" cy="27" rx="2.1" ry="2.5" fill="#ffffff"/>
      <ellipse cx="37" cy="27" rx="2.1" ry="2.5" fill="#ffffff"/>
      <circle cx="27" cy="27.5" r="1.25" fill="#1f2933"/>
      <circle cx="37" cy="27.5" r="1.25" fill="#1f2933"/>
      <circle cx="23.5" cy="31.5" r="1.6" fill="#ffb3a7" opacity="0.55"/>
      <circle cx="40.5" cy="31.5" r="1.6" fill="#ffb3a7" opacity="0.55"/>
      <path d="M27 33 Q32 36 37 33" stroke="#8d5a44" stroke-width="1.6" fill="none" stroke-linecap="round"/>
      ${hat}
      ${scarf}
      <circle cx="45" cy="50" r="7.2" fill="rgba(20, 28, 36, 0.72)" stroke="${color.accent}" stroke-width="1.4"/>
      <text x="45" y="53" text-anchor="middle" font-size="10" fill="${color.accent}">${job.name.slice(0,1)}</text>
    </svg>
  </span>`;
}

function monsterAvatarHtml(unit) {
  const race = unit.race || '獸型';
  const palette = {
    '獸型': { body: '#6f9e57', belly: '#4f7f46', accent: '#2f5f35', dark: '#1f3f26' },
    '人形': { body: '#7c8a99', belly: '#566575', accent: '#3f4c58', dark: '#26313b' },
    '不死': { body: '#c8b8e6', belly: '#9c86c7', accent: '#5f4b7a', dark: '#38284f' },
    '巨人': { body: '#c98552', belly: '#9b6138', accent: '#7a4a2f', dark: '#4c2c1c' },
    '惡魔': { body: '#8e3552', belly: '#64243a', accent: '#c94f8f', dark: '#3b1730' },
    '飛禽': { body: '#527899', belly: '#3d5f78', accent: '#7de3ff', dark: '#243f52' },
    '蛇族': { body: '#5f9a55', belly: '#477a43', accent: '#d8b45a', dark: '#2f5130' },
    '軟體': { body: '#5b6aa8', belly: '#455286', accent: '#67e0e8', dark: '#2a3157' },
    '鯨族': { body: '#334f86', belly: '#283d68', accent: '#78d8ff', dark: '#172642' },
    '龍族': { body: '#2f6f8f', belly: '#24546b', accent: '#7de3ff', dark: '#173648' },
    '蟲族': { body: '#9b8f6a', belly: '#756b4c', accent: '#d7b26a', dark: '#4c432e' }
  }[race] || { body: '#8d8276', belly: '#665f55', accent: '#463f38', dark: '#2b2622' };
  const ears = race === '獸型'
    ? '<path d="M19 24 L24 13 L29 23Z" fill="' + palette.accent + '"/><path d="M45 24 L40 13 L35 23Z" fill="' + palette.accent + '"/>'
    : race === '巨人'
      ? '<path d="M20 23 L14 11 L25 18Z" fill="' + palette.dark + '"/><path d="M44 23 L50 11 L39 18Z" fill="' + palette.dark + '"/>'
      : '';
  const hood = race === '人形'
    ? '<path d="M18 31 Q32 10 46 31 L42 28 Q32 18 22 28Z" fill="' + palette.dark + '"/>'
    : '';
  const eyes = race === '不死'
    ? '<circle cx="26" cy="35" r="3.4" fill="#241735"/><circle cx="38" cy="35" r="3.4" fill="#241735"/>'
    : '<ellipse cx="26" cy="35" rx="2.5" ry="3" fill="#ffffff"/><ellipse cx="38" cy="35" rx="2.5" ry="3" fill="#ffffff"/><circle cx="26.5" cy="35.5" r="1.25" fill="#1f2933"/><circle cx="37.5" cy="35.5" r="1.25" fill="#1f2933"/>';
  const mouth = race === '不死'
    ? '<path d="M27 43 Q32 47 37 43" stroke="#241735" stroke-width="1.8" fill="none" stroke-linecap="round"/>'
    : '<path d="M28 43 Q32 45.5 36 43" stroke="' + palette.dark + '" stroke-width="1.8" fill="none" stroke-linecap="round"/>';
  const crown = unit.boss
    ? '<path d="M23 16 L27 7 L32 13 L37 7 L41 16 Z" fill="#ffd454" stroke="#9a7421" stroke-width="1.4"/><circle cx="32" cy="12" r="2" fill="#ff8566"/>'
    : '';
  return `<span class="monster-badge" aria-label="${unit.name || '怪物'}">
    <svg viewBox="0 0 64 64" role="img" aria-hidden="true">
      <circle cx="32" cy="32" r="28" fill="rgba(255,255,255,0.08)" stroke="${palette.accent}" stroke-width="2"/>
      ${ears}${hood}
      <ellipse cx="32" cy="39" rx="17" ry="15" fill="${palette.body}"/>
      <ellipse cx="32" cy="43" rx="10" ry="8" fill="${palette.belly}" opacity="0.85"/>
      ${eyes}${mouth}${crown}
    </svg>
  </span>`;
}

function escapeSpriteUrl(value) {
  return String(value || '').replace(/[&"<>'']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
}

function enemySpriteAsset(unit) {
  const profile = unit.id && BOSS_PROFILES[unit.id] ? BOSS_PROFILES[unit.id] : null;
  const spriteUrl = unit.spriteUrl || profile?.spriteSheet || '';
  return { spriteUrl, nativeLeft: Boolean(unit.spriteNativeLeft || profile?.nativeLeft) };
}

function heroSpriteSheet(unit) {
  if (!unit) return '';
  const job = (typeof unit.job === 'string' ? unit.job : unit.job?.id) || unit.jobBase?.id || '';
  const stage = Number(unit.advanceStage || 0);
  if (job === 'traveler') return '../assets/sprites/traveler-sprite-sheet.webp';
  if (job === 'kaelo') return '../assets/sprites/kaelo-sprite-sheet.webp';
  if (job === 'mikan') return '../assets/sprites/mikan-sprite-sheet.webp';
  if (job === 'ruka') return '../assets/sprites/ruka-sprite-sheet.webp';
  if (job === 'lumi') return '../assets/sprites/lumi-sprite-sheet.webp';
  if (job === 'karl') return '../assets/sprites/karl-sprite-sheet.webp';
  if (job === 'shiori') return '../assets/sprites/shiori-sprite-sheet.webp';
  if (job === 'dongdong') return '../assets/sprites/dongdong-sprite-sheet.webp';
  if (job === 'taku') return '../assets/sprites/taku-sprite-sheet.webp';
  if (job === 'amin') return '../assets/sprites/amin-sprite-sheet.webp';
  if (job === 'aton') return '../assets/sprites/aton-sprite-sheet.webp';
  if (job === 'aegi') return '../assets/sprites/aegi-sprite-sheet.webp';
  if (job === 'maru') return '../assets/sprites/maru-sprite-sheet.webp';
  if (job === 'xiya') return '../assets/sprites/xiya-sprite-sheet.webp';
  if (job === 'mick') return '../assets/sprites/mick-sprite-sheet.webp';
  if (job === 'hearn') return '../assets/sprites/hearn-sprite-sheet.webp';
  if (job === 'vera') return '../assets/sprites/vera-sprite-sheet.webp';
  if (job === 'roen') return '../assets/sprites/roen-sprite-sheet.webp';
  if (job === 'maren') return '../assets/sprites/maren-sprite-sheet.webp';
  if (job === 'eleora') return '../assets/sprites/eleora-sprite-sheet.webp';
  if (job === 'saif') return '../assets/sprites/saif-sprite-sheet.webp';
  if (job === 'radiantgiver') return '../assets/sprites/radiantgiver-sprite-sheet.webp';
  if (job === 'chaosannihilation') return '../assets/sprites/chaosannihilation-sprite-sheet.webp';
  if (job === 'angelknight') return '../assets/sprites/angelknight-sprite-sheet.webp';
  if (job === 'shadowblade') {
    if (stage === 1) return '../assets/sprites/shadowblade-stage1-sprite-sheet.webp';
    if (stage === 2) return '../assets/sprites/shadowblade-stage2-sprite-sheet.webp';
    if (stage === 3) return '../assets/sprites/shadowblade-stage3-sprite-sheet.webp';
    if (stage === 4) return '../assets/sprites/shadowblade-stage4-sprite-sheet.webp';
  }
  if (job === 'berserker') {
    if (stage === 1) return '../assets/sprites/berserker-stage1-sprite-sheet.webp';
    if (stage === 2) return '../assets/sprites/berserker-stage2-sprite-sheet.webp';
    if (stage === 3) return '../assets/sprites/berserker-stage3-sprite-sheet.webp';
    if (stage === 4) return '../assets/sprites/berserker-stage4-sprite-sheet.webp';
  }
  if (job === 'knight') {
    if (stage === 1) return '../assets/sprites/knight-stage1-sprite-sheet.webp';
    if (stage === 2) return '../assets/sprites/knight-stage2-sprite-sheet.webp';
    if (stage === 3) return '../assets/sprites/knight-stage3-sprite-sheet.webp';
    if (stage === 4) return '../assets/sprites/knight-stage4-sprite-sheet.webp';
  }
  if (job === 'beastrider') {
    if (stage === 1) return '../assets/sprites/beastrider-stage1-sprite-sheet.webp';
    if (stage === 2) return '../assets/sprites/beastrider-stage2-sprite-sheet.webp';
    if (stage === 3) return '../assets/sprites/beastrider-stage3-sprite-sheet.webp';
    if (stage === 4) return '../assets/sprites/beastrider-stage4-sprite-sheet.webp';
    return '../assets/sprites/beastrider-sprite-sheet.webp';
  }
  if (job === 'rogue') {
    if (stage === 1) return '../assets/sprites/rogue-stage1-sprite-sheet.webp';
    if (stage === 2) return '../assets/sprites/rogue-stage2-sprite-sheet.webp';
    if (stage === 3) return '../assets/sprites/rogue-stage3-sprite-sheet.webp';
    if (stage === 4) return '../assets/sprites/rogue-stage4-sprite-sheet.webp';
  }
  if (job === 'priest') {
    if (stage === 1) return '../assets/sprites/priest-stage1-sprite-sheet.webp';
    if (stage === 2) return '../assets/sprites/priest-stage2-sprite-sheet.webp';
    if (stage === 3) return '../assets/sprites/priest-stage3-sprite-sheet.webp';
    if (stage === 4) return '../assets/sprites/priest-stage4-sprite-sheet.webp';
  }
  if (job === 'mage') {
    if (stage === 1) return '../assets/sprites/mage-stage1-sprite-sheet.webp';
    if (stage === 2) return '../assets/sprites/mage-stage2-sprite-sheet.webp';
    if (stage === 3) return '../assets/sprites/mage-stage3-sprite-sheet.webp';
    if (stage === 4) return '../assets/sprites/mage-stage4-sprite-sheet.webp';
  }
  if (job === 'archer') {
    if (stage === 1) return '../assets/sprites/archer-stage1-sprite-sheet.webp';
    if (stage === 2) return '../assets/sprites/archer-stage2-sprite-sheet.webp';
    if (stage === 3) return '../assets/sprites/archer-stage3-sprite-sheet.webp';
    if (stage === 4) return '../assets/sprites/archer-stage4-sprite-sheet.webp';
  }
  if (job === 'summoner') {
    if (stage === 1) return '../assets/sprites/summoner-stage1-sprite-sheet.webp';
    if (stage === 2) return '../assets/sprites/summoner-stage2-sprite-sheet.webp';
    if (stage === 3) return '../assets/sprites/summoner-stage3-sprite-sheet.webp';
    if (stage === 4) return '../assets/sprites/summoner-stage4-sprite-sheet.webp';
  }
  const genericSheets = ['farmer','lumberjack','miner','smith','herbalist','advherbalist','seniorherbalist','masterherbalist','blacksmith','advblacksmith','seniorblacksmith','legendblacksmith','seniorfarmer','seniorminer','seniorlumber','elitefarmer','eliteminer','elitelumber','masterfarmer','masterminer','masterlumber','gateguard','foresthunter','magicapprentice','lunadrakepriest','batranger','tideclockalchemist','frostthundersaint','crimsonembercannon','eclipseempress','mimiprincess','knight','rogue','earthwalker','waltzgunner','doomgiver','silveredge','malek','midnightnecromancer','satsuki','eternalbalance','voidruler','abyssqueen'];
  if (genericSheets.includes(job)) return `../assets/sprites/${job}-sprite-sheet.webp`;
  return '';
}

function enemySpriteHtml(unit) {
  const asset = enemySpriteAsset(unit);
  if (!asset.spriteUrl) {
    return `<span class="enemy-fallback-badge enemy-icon-only" aria-hidden="true">${unit.icon || '👾'}</span>`;
  }
  const artFacing = asset.nativeLeft ? 'left' : 'right';
  return `<span class="ro-enemy-sheet" aria-label="${escapeSpriteUrl(unit.name || '怪物')}" data-art-facing="${artFacing}" style="background-image:url(&quot;${escapeSpriteUrl(asset.spriteUrl)}&quot;)"></span>`;
}

const BUILDINGS = {
  farm: { name: '農田', iconFile: 'farm', resource: 'food', base: 2 },
  lumbercamp: { name: '伐木場', iconFile: 'lumber', resource: 'wood', base: 2 },
  quarry: { name: '石礦場', iconFile: 'quarry', resource: 'stone', base: 2 },
  mine: { name: '鐵礦坑', iconFile: 'quarry', resource: 'iron', base: 2 },
  workshop: { name: '工藝坊', iconFile: 'workshop', resource: 'scrap', base: 1 }
};

const PLOT_IDS = Array.from({ length: 16 }, (_, i) => `plot-${i + 1}`);
// v1189 家園分類不重複：生產產資源／倉儲拉上限／防禦守城／輔助名額治療遠征
const HOME_BUILDING_DEFS = [
  { id: 'farm', kind: 'production', cat: '生產', name: BUILDINGS.farm.name, iconFile: BUILDINGS.farm.iconFile },
  { id: 'lumbercamp', kind: 'production', cat: '生產', name: BUILDINGS.lumbercamp.name, iconFile: BUILDINGS.lumbercamp.iconFile },
  { id: 'quarry', kind: 'production', cat: '生產', name: BUILDINGS.quarry.name, iconFile: BUILDINGS.quarry.iconFile },
  { id: 'mine', kind: 'production', cat: '生產', name: BUILDINGS.mine.name, iconFile: BUILDINGS.mine.iconFile },
  { id: 'workshop', kind: 'production', cat: '生產', name: BUILDINGS.workshop.name, iconFile: BUILDINGS.workshop.iconFile },
  { id: 'wall', kind: 'defense', cat: '防禦', name: '城牆', iconFile: 'wall' },
  { id: 'tower', kind: 'defense', cat: '防禦', name: '箭塔', iconFile: 'tower' },
  { id: 'barracks', kind: 'defense', cat: '輔助', name: '兵營', iconFile: 'barracks' },
  { id: 'warehouse', kind: 'facility', cat: '倉儲', name: '倉庫', iconFile: 'workshop' },
  { id: 'trap', kind: 'facility', cat: '防禦', name: '守備陷阱', iconFile: 'trap' }
];

const PLOT_BUILD_COSTS = {
  farm: { wood: 5, stone: 3 },
  lumbercamp: { wood: 6, stone: 3 },
  quarry: { wood: 4, stone: 5 },
  mine: { wood: 4, stone: 4, iron: 2 },
  workshop: { wood: 6, stone: 4, iron: 3 },
  wall: { stone: 15, iron: 5 },
  tower: { wood: 12, stone: 6, iron: 3 },
  barracks: { iron: 8, coin: 15 },
  warehouse: { wood: 8, stone: 5 },
  trap: { wood: 6, iron: 4 }
};

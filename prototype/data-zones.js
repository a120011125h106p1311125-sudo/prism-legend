// v892 模組化第二段：區域與遭遇資料表（WORLD_ZONES／ZONE_ENCOUNTERS／ZONE_NORMAL_POOL）自 home.js 拆出。
// 純資料；index.html 在 home.js 之前載入。zone 衍生欄位（minLevel/boss/elite 等）仍由 home.js 的 forEach 補齊。
const WORLD_ZONES = [
  {
    id: 'morning-town', name: '晨星城周邊', level: 'Lv.1–10', biome: '新手冒險區', map: '../assets/maps/zone-morning-town.webp',
    desc: '玩家墜落後第一個安全據點，環繞晨霧草原、農田、湖岸、初級迷宮與城鎮設施。',
    nodes: ['晨星城', '古井丘陵', '晨霧草原', '微光湖岸', '橡木林道', '星芽溪谷', '新芽農田', '旅店', '教堂', '鍛造鋪', '道具店', '工匠工坊', '城門', '迷宮入口', '採集點', '釣魚點']
  },
  {
    id: 'golden-plains', name: '金穗平原', level: 'Lv.5–15', biome: '農耕過渡探索區', map: '../assets/maps/battle/battle-golden-plains.webp',
    desc: '晨星城外圍的麥田與緩坡草原，是新手區通往雪原、沼澤與森林前的過渡地帶，出產食物、皮革與基礎木料。',
    nodes: ['晨星城外門', '金穗田道', '風車穀倉', '麥稈迷徑', '乾草營地', '石磨小徑', '野花緩坡', '溪岸農路', '村鎮市集', '任務告示板', '休息點', '採集點', '釣魚點', '傳送石', '隱藏寶箱', '麥稈祭壇']
  },
  {
    id: 'sakura-valley', name: '櫻花溪谷', level: 'Lv.8–18', biome: '花海溪谷探索區', map: '../assets/maps/battle/battle-sakura-valley.webp',
    desc: '櫻花瓣鋪地的溪谷，石燈籠與木橋沿溪而建，千櫻樹靈守護著花海深處。',
    nodes: ['櫻花大道', '溪谷木橋', '石燈籠小徑', '花傘茶屋', '採蜜花田', '千櫻古樹', '傳送石', '採集點', '隱藏寶箱', '休息點', '首領區入口', '花瓣小徑', '溪畔涼亭', '巫女神社', '蜂巢花圃', '櫻守祭壇']
  },
  {
    id: 'frost-peak', name: '霜冠雪原', level: 'Lv.10–20', biome: '冰雪探索區', map: '../assets/maps/zone-frost-peak.webp',
    desc: '冰雪覆蓋的山嶽與冰湖，適合取得防寒材料、冰晶與早期精英怪物經驗。',
    nodes: ['寒星冰窟', '霜冠峰原', '極光祭壇', '霜牙山道', '松影林地', '冰鏡湖', '白鹿雪村', '獵人小屋', '雪橋營地', '任務告示板', '採集點', '迷宮入口', '首領區入口', '傳送石', '冰橋', '吊橋', '休息營地', '釣魚點']
  },
  {
    id: 'mist-marsh', name: '迷霧沼澤', level: 'Lv.15–25', biome: '幽沼濕地探索區', map: '../assets/maps/zone-mist-marsh.webp',
    desc: '霧氣與鬼火瀰漫的濕地，木棧道連接巫女小屋、沉沒神殿與隱藏寶箱。',
    nodes: ['巫女小屋', '首領區入口', '木棧道', '沉沒神殿', '鬼火淺灘', '發光石碑', '迷宮入口', '休息點', '傳送石', '城鎮建築', '商店', '工匠坊', '任務告示板', '採集點', '隱藏寶箱', '橋樑', '道路山徑']
  },
  {
    id: 'bamboo-path', name: '竹林幽徑', level: 'Lv.18–28', biome: '東方竹林探索區', map: '../assets/maps/battle/battle-bamboo-path.webp',
    desc: '竹葉鋪地的幽靜林徑，竹筒水道與涼亭散落其間，白鶴劍聖在竹海深處修行。',
    nodes: ['竹林入口', '石階小徑', '竹筒水道', '林間涼亭', '熊貓道場', '白鶴棲竹', '傳送石', '採集點', '隱藏寶箱', '休息點', '首領區入口', '竹海觀景台', '狸貓茶屋', '傀儡工坊', '蛇蛻石', '劍聖碑林']
  },
  {
    id: 'emerald-woods', name: '翠羽林海', level: 'Lv.20–30', biome: '古老森林探索區', map: '../assets/maps/zone-emerald-woods.webp',
    desc: '精靈與古樹共存的森林，包含樹村、蘑菇谷、秘境花園與森林迷宮。',
    nodes: ['迷枝樹洞', '森心聖壇', '羽靈花園', '古樹回廊', '翡翠樹村', '鹿影溪畔', '螢光蘑菇谷', '旅店', '商店', '工匠坊', '任務告示板', '休息點', '採集點', '隱藏寶箱', '苔石林門', '傳送石', '迷宮入口', '首領區入口', '橋樑', '道路山徑']
  },
  {
    id: 'undead-cemetery', name: '亡靈墓園', level: 'Lv.23–33', biome: '墓園探索區', map: '../assets/maps/battle/battle-undead-cemetery.webp',
    desc: '黃昏下的亡靈墓園，墓碑與枯樹之間燭火幽靈徘徊，墓園君主沉睡於教堂之下。',
    nodes: ['鐵柵門', '墓碑大道', '枯樹林', '掘墓小徑', '廢棄教堂', '君主陵墓', '傳送石', '採集點', '隱藏寶箱', '休息點', '首領區入口', '燭火小徑', '石像鬼巢', '掘墓人小屋', '亡靈騎士墓', '月下祭壇']
  },
  {
    id: 'ancient-ruins', name: '古王遺跡', level: 'Lv.25–35', biome: '古文明探索區', map: '../assets/maps/zone-ancient-ruins.webp',
    desc: '沿海斷崖上的古代王國遺跡，殘留陵墓、祭壇、列柱廣場與探險營地。',
    nodes: ['王者陵墓', '祭壇遺址', '列柱廣場', '斷柱長廊', '探險營地', '隱藏寶箱', '迷宮入口', '深宮入口', '首領區入口', '傳送石', '城鎮建築', '商店', '工匠坊', '任務告示板', '採集點', '休息點', '橋樑', '道路']
  },
  {
    id: 'crystal-cavern', name: '水晶洞窟', level: 'Lv.28–38', biome: '地下水晶探索區', map: '../assets/maps/battle/battle-crystal-cavern.webp',
    desc: '古王遺跡下方的鐘乳石洞與晶脈迷宮，藍紫水晶記錄著古代防禦機關，適合中級隊伍取得粉塵、石頭、皮革與結晶。',
    nodes: ['洞窟入口', '鐘乳石迴廊', '水晶脈道', '地下湖', '晶核祭壇', '蛛網暗室', '採礦小徑', '古代機關牆', '傳送石', '休息點', '採集點', '隱藏寶箱', '螢光菌石室', '深淵裂隙', '藍晶石筍林', '回音晶碑', '礦工臨時營地']
  },
  {
    id: 'floating-isles', name: '浮光群島', level: 'Lv.30–40', biome: '海洋探索區', map: '../assets/maps/zone-floating-isles.webp',
    desc: '由渡船航線連接的島嶼群，包含沙灘、珊瑚園、燈塔、造船坊與深淵神殿。',
    nodes: ['海風群礁', '沉星燈塔', '觀景台', '潮汐港', '珍珠沙灘', '珊瑚花園', '造船坊', '任務告示板', '休息點', '休息營地', '海水採集點', '深淵神殿', '海蝕洞窟', '藍月環礁', '遠村', '迷宮入口', '首領區', '傳送石', '渡船航線', '漁點', '商店', '寶箱點']
  },
  {
    id: 'cloud-highland', name: '雲端高原', level: 'Lv.30–40', biome: '浮空聖域探索區', map: '../assets/maps/zone-cloud-highland.webp',
    desc: '漂浮在雲海之上的高原聖域，有雲頂聖堂、觀景台、方尖碑與高空迷宮。',
    nodes: ['雲頂聖堂', '浮石小徑', '雲瀑觀景台', '風語方尖碑', '商店', '休息點', '傳送石', '首領區入口', '迷宮入口', '採集點', '隱藏寶箱', '橋樑', '道路山徑', '雲絮草坡', '雷翼棲台', '浮空棧道']
  },
  {
    id: 'gearworks-ruins', name: '齒輪工坊遺跡', level: 'Lv.33–43', biome: '機械遺跡探索區', map: '../assets/maps/battle/battle-gearworks-ruins.webp',
    desc: '廢棄的齒輪工坊，蒸汽管與熔爐仍在低鳴，齒輪巨像在工坊深處緩緩轉動。',
    nodes: ['工坊大門', '齒輪迴廊', '蒸汽管區', '熔爐間', '吊車平台', '巨像核心室', '傳送石', '採集點', '隱藏寶箱', '休息點', '首領區入口', '發條鳥巢', '齒輪倉庫', '蒸汽浴場', '守衛崗哨', '廢料場']
  },
  {
    id: 'sand-expanse', name: '風蝕沙海', level: 'Lv.35–45', biome: '沙漠遺跡探索區', map: '../assets/maps/battle/battle-sand-expanse.webp',
    desc: '雲端高原之外的風蝕沙丘與廢棄哨塔地帶，琥珀洞窟、石棺遺跡與商隊古道交錯，適合中級隊伍取得石頭、皮革、粉塵與結晶。',
    nodes: ['風蝕峽谷', '沙丘古道', '落日石碑', '沙暴營地', '廢棄哨塔', '琥珀洞窟', '駱駝商隊', '石棺遺跡', '傳送石', '採集點', '隱藏寶箱', '休息點', '枯井', '蠍首岩洞', '落日風車丘', '琥珀沙穴', '遊俠前哨']
  },
  {
    id: 'undersea-temple', name: '海底神殿', level: 'Lv.38–48', biome: '海底神殿探索區', map: '../assets/maps/battle/battle-undersea-temple.webp',
    desc: '沉入海底的古代神殿，珊瑚柱與貝殼拱門之間，潮汐海龍盤踞著珍珠祭壇。',
    nodes: ['神殿入口', '珊瑚迴廊', '貝殼拱門', '沉船甲板', '珍珠祭壇', '海龍深淵', '傳送石', '採集點', '隱藏寶箱', '休息點', '首領區入口', '海葵花園', '燈籠魚群礁', '貝殼市集', '祭司神殿', '沉船寶庫']
  },
  {
    id: 'red-canyon', name: '赤岩熔谷', level: 'Lv.40–50', biome: '火山礦區探索區', map: '../assets/maps/zone-red-canyon.webp',
    desc: '火山熔岩與礦車軌道交錯的高級區域，出產金屬、寶石、耐火材料與礦區首領戰。',
    nodes: ['焰心火山口', '黑曜石脊', '鍛火熔爐', '古老工匠遺址', '熔岩瀑布', '觀景點', '鋼鏈礦鎮', '赤晶礦坑', '礦工木屋', '旅店', '商店', '鐵匠鋪', '任務告示板', '迷宮入口', '採礦點', '硫煙盆地', '地熱泉', '安全步道', '灰燼關口', '傳送石', '道路山徑', '礦車軌道', '吊橋', '採集點', '寶箱', '耐熱補給站', '首領區入口']
  },
  {
    id: 'thunder-canyon', name: '雷雲峽谷', level: 'Lv.43–53', biome: '雷雲峽谷探索區', map: '../assets/maps/battle/battle-thunder-canyon.webp',
    desc: '雷雲終年不散的峽谷，避雷石柱之間電弧跳躍，雷雲龍在雲層中俯瞰大地。',
    nodes: ['峽谷入口', '避雷石柱陣', '電弧岩地', '雲端牧場', '風暴祭壇', '雷雲之巔', '傳送石', '採集點', '隱藏寶箱', '休息點', '首領區入口', '雷羽鷹巢', '電弧洞窟', '風暴觀測台', '巨人石陣', '雲端驛站']
  },
  {
    id: 'rift-library', name: '時空裂隙圖書館', level: 'Lv.48–58', biome: '時空裂隙探索區', map: '../assets/maps/battle/battle-rift-library.webp',
    desc: '被時空裂隙撕開的古老圖書館，漂浮的書頁與凝固的時間在此交錯，時空典籍沉睡於最深處。',
    nodes: ['圖書館入口', '漂浮書架迴廊', '時鐘塔樓', '墨水池', '星圖觀測台', '禁書區', '裂隙大廳', '傳送石', '採集點', '隱藏寶箱', '休息點', '首領區入口', '書頁精巢', '齒輪閱覽室', '時間凝固間', '典籍聖殿']
  },
  {
    id: 'meteor-wastes', name: '星殞荒原', level: 'Lv.45–55', biome: '星塵過渡探索區', map: '../assets/maps/battle/battle-meteor-wastes.webp',
    desc: '赤岩熔谷與滅世領域之間的隕石荒原，碎裂星鐵、風蝕石柱與暗影裂隙交錯，適合高級隊伍在最終首領前補強裝備與結晶。',
    nodes: ['隕石裂隙', '星塵古道', '殞星祭壇', '灰燼哨站', '碎石迷宮', '星鐵礦脈', '荒野營地', '風蝕石柱', '傳送石', '採集點', '隱藏寶箱', '休息點', '殞落衛星殘骸', '暗影峽道', '隕鐵戰場', '古觀星台']
  },
  {
    id: 'eclipse-sanctum', name: '日蝕神域', level: 'Lv.50–60', biome: '滅世級首領領域', map: '../assets/maps/battle/battle-eclipse-sanctum.webp', requiresCleared: 8,
    desc: '太陽被吞噬的殘餘神域；日蝕神凰在灰燼與日輪之間重生，是大世界最強威脅之一。',
    nodes: ['日蝕祭壇', '殘敗神殿', '曜燼羽翼殘影', '太陽之心遺跡', '焚燼山脊', '星隕羽毛之地', '日輪斷階', '灰燼羽翼道場']
  },
  {
    id: 'abyss-horizon', name: '星淵海天', level: 'Lv.55–65', biome: '滅世級首領領域', map: '../assets/maps/battle/battle-abyss-horizon.webp', requiresCleared: 8,
    desc: '深海與星穹交疊的破界海域；天淵玄鯤游過之處，海天會被壓成一整片無垠深淵。',
    nodes: ['星核海岸', '天流鯤鰭遺跡', '無垠流帶深淵', '星墜之海', '海天裂界', '破界之時', '潮汐星門', '寂淵珊瑚環']
  },
  {
    id: 'rift-ferry', name: '裂星渡口', level: 'Lv.95–100', biome: '第二章・裂星彼岸入口', map: '../assets/maps/battle/battle-rift-ferry.webp',
    chapter: 2, prevZone: null, requiresBossKills: 0, artReady: true, eliteLevel: 105, bossLevelOverride: 110,
    desc: '星界重綻後裂隙未全關，浮空渡口通往裂星彼岸，星骸船長守著第一道渡口。',
    nodes: ["裂星渡口入口", "裂星渡口傳送石", "裂星渡口休息點", "裂星渡口採集點", "裂星渡口隱藏寶箱", "裂星渡口首領區入口", "裂星渡口星紋石碑", "裂星渡口裂隙觀測點", "裂星渡口補給營地", "裂星渡口古戰場", "裂星渡口星屑礦脈", "裂星渡口守望塔", "裂星渡口秘境小徑", "裂星渡口祭壇", "裂星渡口渡口碼頭", "裂星渡口終點星門"]
  },
  {
    id: 'starshard-wastes', name: '星屑荒原', level: 'Lv.100–105', biome: '第二章・碎星荒漠', map: '../assets/maps/battle/battle-starshard-wastes.webp',
    chapter: 2, prevZone: "rift-ferry", requiresBossKills: 12, artReady: false, eliteLevel: 110, bossLevelOverride: 115,
    desc: '碎星墜落堆成的荒原，星屑暴君在晶砂風暴中巡行。',
    nodes: ["星屑荒原入口", "星屑荒原傳送石", "星屑荒原休息點", "星屑荒原採集點", "星屑荒原隱藏寶箱", "星屑荒原首領區入口", "星屑荒原星紋石碑", "星屑荒原裂隙觀測點", "星屑荒原補給營地", "星屑荒原古戰場", "星屑荒原星屑礦脈", "星屑荒原守望塔", "星屑荒原秘境小徑", "星屑荒原祭壇", "星屑荒原渡口碼頭", "星屑荒原終點星門"]
  },
  {
    id: 'counterflow-river', name: '逆流星河', level: 'Lv.105–110', biome: '第二章・逆流星河', map: '../assets/maps/battle/battle-counterflow-river.webp',
    chapter: 2, prevZone: "starshard-wastes", requiresBossKills: 14, artReady: false, eliteLevel: 115, bossLevelOverride: 120,
    desc: '星河逆流而上，溯源星龍守著河源的星核。',
    nodes: ["逆流星河入口", "逆流星河傳送石", "逆流星河休息點", "逆流星河採集點", "逆流星河隱藏寶箱", "逆流星河首領區入口", "逆流星河星紋石碑", "逆流星河裂隙觀測點", "逆流星河補給營地", "逆流星河古戰場", "逆流星河星屑礦脈", "逆流星河守望塔", "逆流星河秘境小徑", "逆流星河祭壇", "逆流星河渡口碼頭", "逆流星河終點星門"]
  },
  {
    id: 'beyond-flower', name: '彼岸花庭', level: 'Lv.110–115', biome: '第二章・彼岸花庭', map: '../assets/maps/battle/battle-beyond-flower.webp',
    chapter: 2, prevZone: "counterflow-river", requiresBossKills: 16, artReady: false, eliteLevel: 120, bossLevelOverride: 125,
    desc: '彼岸花開滿忘川兩岸，花后以夢境留住渡河的靈魂。',
    nodes: ["彼岸花庭入口", "彼岸花庭傳送石", "彼岸花庭休息點", "彼岸花庭採集點", "彼岸花庭隱藏寶箱", "彼岸花庭首領區入口", "彼岸花庭星紋石碑", "彼岸花庭裂隙觀測點", "彼岸花庭補給營地", "彼岸花庭古戰場", "彼岸花庭星屑礦脈", "彼岸花庭守望塔", "彼岸花庭秘境小徑", "彼岸花庭祭壇", "彼岸花庭渡口碼頭", "彼岸花庭終點星門"]
  },
  {
    id: 'star-devour-abyss', name: '噬星深淵', level: 'Lv.115–120', biome: '第二章・噬星深淵', map: '../assets/maps/battle/battle-star-devour-abyss.webp',
    chapter: 2, prevZone: "beyond-flower", requiresBossKills: 18, artReady: false, eliteLevel: 125, bossLevelOverride: 130,
    desc: '無光深淵吞噬墜星，噬星者在黑暗中等待下一顆星。',
    nodes: ["噬星深淵入口", "噬星深淵傳送石", "噬星深淵休息點", "噬星深淵採集點", "噬星深淵隱藏寶箱", "噬星深淵首領區入口", "噬星深淵星紋石碑", "噬星深淵裂隙觀測點", "噬星深淵補給營地", "噬星深淵古戰場", "噬星深淵星屑礦脈", "噬星深淵守望塔", "噬星深淵秘境小徑", "噬星深淵祭壇", "噬星深淵渡口碼頭", "噬星深淵終點星門"]
  },
  {
    id: 'end-corridor', name: '終焉迴廊', level: 'Lv.120–130', biome: '第二章・終焉迴廊', map: '../assets/maps/battle/battle-end-corridor.webp',
    chapter: 2, prevZone: "star-devour-abyss", requiresBossKills: 20, artReady: false, eliteLevel: 135, bossLevelOverride: 140,
    desc: '時間在此停滯，鏡像與命運守著通往王座的長廊。',
    nodes: ["終焉迴廊入口", "終焉迴廊傳送石", "終焉迴廊休息點", "終焉迴廊採集點", "終焉迴廊隱藏寶箱", "終焉迴廊首領區入口", "終焉迴廊星紋石碑", "終焉迴廊裂隙觀測點", "終焉迴廊補給營地", "終焉迴廊古戰場", "終焉迴廊星屑礦脈", "終焉迴廊守望塔", "終焉迴廊秘境小徑", "終焉迴廊祭壇", "終焉迴廊渡口碼頭", "終焉迴廊終點星門"]
  },
  {
    id: 'rift-throne', name: '裂星王座', level: 'Lv.130–140', biome: '第二章・裂星王座', map: '../assets/maps/battle/battle-rift-throne.webp',
    chapter: 2, prevZone: "end-corridor", requiresBossKills: 22, artReady: false, eliteLevel: 135, bossLevelOverride: 140, chapterFinal: true,
    desc: '裂星之王坐在破碎星核鑄成的王座上，等待挑戰者。',
    nodes: ["裂星王座入口", "裂星王座傳送石", "裂星王座休息點", "裂星王座採集點", "裂星王座隱藏寶箱", "裂星王座首領區入口", "裂星王座星紋石碑", "裂星王座裂隙觀測點", "裂星王座補給營地", "裂星王座古戰場", "裂星王座星屑礦脈", "裂星王座守望塔", "裂星王座秘境小徑", "裂星王座祭壇", "裂星王座渡口碼頭", "裂星王座終點星門"]
  },
  {
    id: 'beyond-end', name: '彼岸終焉', level: 'Lv.135–145', biome: '第二章・彼岸終焉', map: '../assets/maps/battle/battle-beyond-end.webp',
    chapter: 2, prevZone: "rift-throne", requiresBossKills: 24, artReady: false, eliteLevel: 140, bossLevelOverride: 145, chapterFinal: true,
    desc: '彼岸的盡頭，終焉女帝守著星界最後的裂縫。',
    nodes: ["彼岸終焉入口", "彼岸終焉傳送石", "彼岸終焉休息點", "彼岸終焉採集點", "彼岸終焉隱藏寶箱", "彼岸終焉首領區入口", "彼岸終焉星紋石碑", "彼岸終焉裂隙觀測點", "彼岸終焉補給營地", "彼岸終焉古戰場", "彼岸終焉星屑礦脈", "彼岸終焉守望塔", "彼岸終焉秘境小徑", "彼岸終焉祭壇", "彼岸終焉渡口碼頭", "彼岸終焉終點星門"]
  }
];

const ZONE_ENCOUNTERS = {
  'morning-town': { races: ['獸型', '蟲族'], loot: { food: 4, wood: 3, coin: 5 }, boss: { profile: 'morning-wolf' }, elite: 'morning-dew-beetle' },
  'golden-plains': { races: ['巨人', '飛禽', '獸型', '不死', '蟲族'], loot: { food: 5, wood: 3, leather: 2, coin: 5 }, boss: { profile: 'wheat-warden' }, elite: 'plains-rook' },
  'sakura-valley': { races: ['蟲族', '獸型', '人形', '巨人'], loot: { food: 4, dust: 2, leather: 2, coin: 5 }, boss: { profile: 'thousand-sakura-treant' }, elite: 'sakura-shrine-maiden' },
  'frost-peak': { races: ['獸型', '巨人', '不死'], loot: { stone: 3, leather: 2, dust: 2, coin: 4 }, boss: { profile: 'frost-wolf' }, elite: 'rime-ogre' },
  'mist-marsh': { races: ['獸型', '不死', '人形'], loot: { dust: 2, leather: 2, food: 2, coin: 4 }, boss: { profile: 'poison-toad' }, elite: 'bog-stalker' },
  'bamboo-path': { races: ['蟲族', '蛇族', '獸型', '不死', '飛禽'], loot: { wood: 5, leather: 3, dust: 2, coin: 5 }, boss: { profile: 'crane-sword-saint' }, elite: 'panda-swordsman' },
  'emerald-woods': { races: ['巨人', '蛇族', '人形', '獸型', '不死'], loot: { wood: 6, leather: 3, dust: 2, coin: 4 }, boss: { profile: 'moss-titan' }, elite: 'valley-snake' },
  'undead-cemetery': { races: ['不死', '獸型', '惡魔'], loot: { dust: 3, essence: 1, stone: 3, coin: 5 }, boss: { profile: 'cemetery-lord' }, elite: 'undead-knight' },
  'ancient-ruins': { races: ['惡魔', '蟲族', '巨人', '不死'], loot: { stone: 5, dust: 3, coin: 5, essence: 1 }, boss: { profile: 'ruins-wyvern' }, elite: 'crystal-worm' },
  'crystal-cavern': { races: ['巨人', '獸型', '蟲族', '不死', '龍族'], loot: { dust: 3, essence: 1, stone: 3, leather: 2, coin: 5 }, boss: { profile: 'crystal-golem' }, elite: 'gem-hound' },
  'floating-isles': { races: ['龍族', '軟體', '蟲族', '不死'], loot: { food: 5, leather: 3, coin: 6, dust: 1 }, boss: { profile: 'abyss-dragon' }, elite: 'black-snail' },
  'cloud-highland': { races: ['獸型', '飛禽', '人形', '不死'], loot: { dust: 4, essence: 1, coin: 5, stone: 3 }, boss: { profile: 'thunder-deer' }, elite: 'sky-eagle' },
  'gearworks-ruins': { races: ['獸型', '巨人', '飛禽', '惡魔', '人形'], loot: { iron: 4, ore: 1, scrap: 3, coin: 6 }, boss: { profile: 'gear-colossus' }, elite: 'iron-guard' },
  'sand-expanse': { races: ['蟲族', '獸型', '蛇族', '飛禽'], loot: { stone: 4, leather: 2, dust: 2, coin: 6, essence: 1 }, boss: { profile: 'dune-emperor' }, elite: 'dune-stalker' },
  'undersea-temple': { races: ['蟲族', '獸型', '人形', '軟體', '龍族'], loot: { essence: 1, dust: 3, food: 4, coin: 6 }, boss: { profile: 'tidal-sea-dragon' }, elite: 'deepsea-priest' },
  'red-canyon': { races: ['巨人', '蟲族', '獸型', '人形', '龍族'], loot: { iron: 5, ore: 1, stone: 3, coin: 6 }, boss: { profile: 'magma-tyrant' }, elite: 'sand-beetle' },
  'thunder-canyon': { races: ['飛禽', '獸型', '惡魔', '巨人', '龍族'], loot: { dust: 4, essence: 1, ore: 1, coin: 7 }, boss: { profile: 'thundercloud-dragon' }, elite: 'thunder-giant' },
  'rift-library': { races: ['惡魔', '巨人', '飛禽', '人形'], loot: { dust: 5, essence: 2, shard: 2, coin: 9 }, boss: { profile: 'spacetime-tome' }, elite: 'forbidden-librarian' },
  'meteor-wastes': { races: ['巨人', '蟲族', '獸型', '不死'], loot: { dust: 4, ore: 2, stone: 4, coin: 7, essence: 1 }, boss: { profile: 'meteor-titan' }, elite: 'meteor-scorpion' },
  'eclipse-sanctum': { races: ['飛禽', '不死'], loot: { dust: 5, essence: 2, ore: 2, coin: 10 }, boss: { profile: 'sun-phoenix' }, elite: 'eclipse-rite-warden' },
  'abyss-horizon': { races: ['鯨族', '獸型', '龍族', '軟體'], loot: { dust: 5, essence: 2, ore: 2, coin: 10 }, boss: { profile: 'sky-whale' }, elite: 'abyss-leviathan' },
  'rift-ferry': { races: ["不死", "巨人", "蟲族", "軟體", "獸型"], loot: { dust: 6, essence: 2, ore: 2, coin: 14 }, boss: { profile: 'rift-ferry-lord' }, elite: 'anchor-golem-warden' },
  'starshard-wastes': { races: ["巨人", "蟲族", "獸型", "飛禽", "蛇族"], loot: { stone: 6, dust: 5, ore: 2, coin: 15 }, boss: { profile: 'starshard-tyrant' }, elite: 'shard-scorpion-king' },
  'counterflow-river': { races: ["龍族", "軟體", "獸型", "人形"], loot: { food: 6, dust: 5, essence: 2, coin: 16 }, boss: { profile: 'counterflow-dragon' }, elite: 'nebula-eel-elder' },
  'beyond-flower': { races: ["人形", "蟲族", "不死", "獸型", "巨人"], loot: { dust: 7, essence: 2, shard: 2, coin: 17 }, boss: { profile: 'beyond-flower-queen' }, elite: 'flower-maiden-elder' },
  'star-devour-abyss': { races: ["惡魔", "獸型", "軟體", "蟲族"], loot: { dust: 7, essence: 3, ore: 3, coin: 18 }, boss: { profile: 'star-devourer' }, elite: 'eclipse-shark-alpha' },
  'end-corridor': { races: ["不死", "人形", "巨人", "飛禽"], loot: { dust: 8, essence: 3, shard: 3, coin: 20 }, boss: { profile: 'end-corridor-warden' }, elite: 'mirror-knight-captain' },
  'rift-throne': { races: ["人形", "蟲族", "巨人", "惡魔"], loot: { dust: 9, essence: 4, ore: 3, coin: 24 }, boss: { profile: 'rift-star-king' }, elite: 'throne-guard-captain' },
  'beyond-end': { races: ["惡魔", "不死", "蟲族", "軟體", "龍族"], loot: { dust: 10, essence: 4, shard: 4, coin: 28 }, boss: { profile: 'beyond-end-empress' }, elite: 'beyond-reaper-elder' }
};

const ZONE_NORMAL_POOL = {
  'morning-town': ['dawn-hare', 'meadow-bee', 'brook-crab', 'morning-squirrel'],
  'golden-plains': ['grain-sparrow', 'meadow-mole', 'straw-warden', 'scarab-knight'],
  'sakura-valley': ['sakura-petal-sprite', 'valley-koi', 'flower-umbrella-tanuki', 'honeybee-attendant'],
  'frost-peak': ['frost-bear', 'ice-tail-wolf', 'ice-bat', 'snow-fox'],
  'mist-marsh': ['candle-wisp', 'goblin', 'bog-moss', 'frog-druid'],
  'bamboo-path': ['bamboo-stick-insect', 'teal-bamboo-snake', 'straw-hat-tanuki', 'bamboo-tube-puppet'],
  'emerald-woods': ['thorn-dryad', 'flower-wraith', 'spore-fairy', 'bramble-wolf'],
  'undead-cemetery': ['tombstone-skeleton', 'candle-ghost', 'grave-rat', 'gargoyle'],
  'ancient-ruins': ['ruin-golem', 'skeleton', 'ember-bat-queen', 'ruin-spirit'],
  'crystal-cavern': ['amber-miner-beetle', 'crystal-bat', 'gem-lizard', 'crystal-slime'],
  'floating-isles': ['reef-maw', 'moon-bone-sentinel', 'reef-crab', 'tide-koi'],
  'cloud-highland': ['cloud-harpy', 'skeleton', 'wind-sprite', 'thunder-bat'],
  'gearworks-ruins': ['gear-rat', 'steam-puppet', 'clockwork-bird', 'furnace-fire-spirit'],
  'sand-expanse': ['sand-scorpion', 'dune-hyena', 'sun-cobra', 'sun-vulture'],
  'undersea-temple': ['coral-crab', 'lantern-fish', 'shell-knight', 'anemone-spirit'],
  'red-canyon': ['canyon-salamander', 'core-chain-sentinel', 'ember-imp', 'magma-basilisk'],
  'thunder-canyon': ['thunder-feather-eagle', 'arc-lizard', 'cloud-sheep', 'storm-spirit'],
  'rift-library': ['page-sprite', 'clock-guardian', 'ink-slime', 'starchart-owl'],
  'meteor-wastes': ['meteor-golem', 'star-jackal', 'void-moth', 'star-wisp'],
  'eclipse-sanctum': ['corona-ravager', 'eclipse-revenant', 'eclipse-owl', 'shadow-wisp'],
  'abyss-horizon': ['abyss-rorqual', 'abyss-seal', 'abyss-eel', 'pearl-jelly'],
  'rift-ferry': ["rift-ferryman", "starshard-crab", "void-jelly", "comet-fox", "rift-moth", "anchor-golem"],
  'starshard-wastes': ["shard-scorpion", "dust-jackal", "crystal-vulture", "meteor-turtle", "glass-snake", "ruin-sentinel"],
  'counterflow-river': ["star-koi", "tide-spirit", "moon-hippo", "nebula-eel", "lotus-fairy", "river-dragon-pup"],
  'beyond-flower': ["beyond-butterfly", "soul-lantern", "flower-maiden", "grave-fox", "petal-golem", "dream-bee"],
  'star-devour-abyss': ["void-angler", "star-leech", "abyss-crab", "dark-jelly", "maw-worm", "eclipse-shark"],
  'end-corridor': ["clock-wraith", "mirror-knight", "void-priest", "star-reaper", "chain-golem", "fate-owl"],
  'rift-throne': ["throne-guard", "star-herald", "crown-moth", "void-lancer", "throne-golem", "eclipse-herald"],
  'beyond-end': ["end-butterfly", "final-lantern", "beyond-reaper", "star-embryo", "void-queen-guard", "last-dragon"]
};

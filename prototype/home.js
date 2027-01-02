const ACTIVE_SLOT_KEY = 'prism-active-slot';
function activeSaveSlot() { try { const n = Number(localStorage.getItem(ACTIVE_SLOT_KEY)); return [1,2,3].includes(n) ? n : 1; } catch (e) { return 1; } }
function slotSuffix(slot) { return slot > 1 ? `-slot${slot}` : ''; }
const SAVE_SLOT = activeSaveSlot();
const SAVE_KEY = 'prism-home-save-v1' + slotSuffix(SAVE_SLOT);
// 兩個分頁／視窗同時開著遊戲時，後寫的那頁會整份蓋掉另一頁：玩家只覺得「剛剛玩的都不見了」。
// 偵測到存檔戳記不是自己寫的就先把對方的存檔轉存到這裡，首頁給一顆回溯按鈕。
const SAVE_OTHER_TAB_KEY = 'prism-home-other-tab-v1' + slotSuffix(SAVE_SLOT);
let lastWrittenStamp = (() => { try { return JSON.parse(localStorage.getItem(SAVE_KEY) || 'null')?.saveStamp || null; } catch (e) { return null; } })();
let otherTabNoticeShown = false;
// 實測（v763）：兩個分頁同時開著時，舊分頁在背景／關閉時會把「它記憶中的舊進度」寫回主存檔，
// 新分頁剛抽到的人、剛召回的名冊全部被蓋掉，重新整理後看起來像進度倒退。
// 原本只把被蓋掉的存檔備份起來（還要玩家自己去點「改用這份」），這裡改成：發現別的分頁
// 已經寫入更新的存檔時，這個分頁直接停止自動儲存，避免覆蓋，並在首頁提示重新整理。
let staleTabBlocked = false;
let pendingStaleSync = false; // v1174 真衝突時立刻同步最新存檔，不讓玩家在被擋狀態白打
let lastInteractAt = Date.now(); // v1174 最近操作的分頁擁有存檔權，首次進入/切區不再假 stale
let localOpsWhileStale = 0; // v1171 stale 期間本分頁操作次數，解除時以本分頁為準不回滾
let lastLocalOpAt = 0;
// v1170 分頁心跳：另一分頁關閉後心跳過期，本分頁自動載入較新存檔解除警告，不再永久卡住。
const TAB_ID = Math.random().toString(36).slice(2,10);
const TAB_HEARTBEAT_KEY = 'prism-home-tab-heartbeat-v1' + slotSuffix(SAVE_SLOT);
function writeTabHeartbeat(){ try{ localStorage.setItem(TAB_HEARTBEAT_KEY+'-'+TAB_ID, JSON.stringify({tab:TAB_ID, at:Date.now(), interact:lastInteractAt})); }catch(e){} }
function otherTabInfo(){ try{ const now=Date.now(); let alive=false, interact=0; for(let i=localStorage.length-1;i>=0;i--){ const k=localStorage.key(i); if(!k||!k.startsWith(TAB_HEARTBEAT_KEY+'-')||k===TAB_HEARTBEAT_KEY+'-'+TAB_ID) continue; if(k.slice(TAB_HEARTBEAT_KEY.length+1).includes('-')) continue; const h=JSON.parse(localStorage.getItem(k)||'null'); const age=now-Number(h?.at||0); if(age>120000){ try{localStorage.removeItem(k);}catch(e){} continue; } if(h && age<8000){ alive=true; interact=Math.max(interact, Number(h.interact)||0); } } return {alive, interact}; }catch(e){ return {alive:false, interact:0}; } }
function progressScore(st){ try{ const hero=(st?.roster||[]).find(h=>h.isPlayer); return (Number(st?.day)||0)*10000000 + (Number(st?.stats?.worldWins)||0)*10000 + (Number(st?.stats?.wins)||0)*1000 + (Number(hero?.level)||0)*100 + (Number(hero?.advanceStage)||0)*10 + Math.min(999,(Number(st?.resources?.coin)||0)/100); }catch(e){ return 0; } }
// v1172 心跳改每分頁一把 key：舊版單 key 每秒被自己覆蓋，otherTabAlive 永遠判死/誤判，stale 解除與假警告都源於此。
function otherTabAlive(){ try{ const now=Date.now(); for(let i=localStorage.length-1;i>=0;i--){ const k=localStorage.key(i); if(!k||!k.startsWith(TAB_HEARTBEAT_KEY+'-')||k===TAB_HEARTBEAT_KEY+'-'+TAB_ID) continue; if(k.slice(TAB_HEARTBEAT_KEY.length+1).includes('-')) continue; const h=JSON.parse(localStorage.getItem(k)||'null'); const age=now-Number(h?.at||0); if(age>120000){ try{localStorage.removeItem(k);}catch(e){} continue; } if(h && age<8000) return true; } return false; }catch(e){ return false; } }
let saveFailNoticeShown=false;
function adoptCurrentSaveForRestore(){ try{ lastWrittenStamp = parseSaveRaw(localStorage.getItem(SAVE_KEY))?.saveStamp || null; }catch(e){} staleTabBlocked=false; otherTabNoticeShown=false; }
function persistRestoredSave(label){ adoptCurrentSaveForRestore(); allowSaveDayRegression=true; const wrote=saveState(); allowSaveDayRegression=false; const back=parseSaveRaw(localStorage.getItem(SAVE_KEY)); const hero=(state.roster||[]).find(h=>h.isPlayer); const backHero=(back?.roster||[]).find(h=>h.isPlayer); const ok=Boolean(wrote&&back&&Number(back.day)===Number(state.day)&&Number(back.resources?.coin)===Number(state.resources?.coin)&&Number(backHero?.advanceStage||0)===Number(hero?.advanceStage||0)&&Number(backHero?.level||0)===Number(hero?.level||0)); addLog(ok?`${label}已寫入 Slot ${SAVE_SLOT}（第 ${state.day} 天），重新整理也會保留。`:`注意：${label}寫入失敗，請再試一次或匯出檔案備份。`); if(typeof visibleNotice==='function') visibleNotice(ok?`${label}成功`:`${label}失敗`, ok?`已還原並落盤：第 ${state.day} 天、金幣 ${state.resources?.coin||0}、主角 Lv.${hero?.level||'?'}。重新整理也會保留。`:'存檔未能寫入本機，請匯出檔案備份後再試。'); return ok; }
let allowSaveDayRegression = false; // v1164：玩家主動還原/匯入/重開才允許天數倒退落盤
let pendingRegressionAckMax = 0; // fresh=1 二次確認後，本次開局允許低於此最高天數
function parseSaveRaw(raw) { try { const v = JSON.parse(raw); return v && typeof v === 'object' && !Array.isArray(v) ? v : null; } catch (e) { return null; } }
let saveCandidatesCache = null; let saveCandidatesCacheAt = 0;
function saveCandidates() {
  // v1173：每次存檔都解析主檔/備份/快照並 decode 每日備份（大字串），戰鬥高頻存檔時拖垮主執行緒。
  // 候選清單 5 秒內快取；寫入主檔後由 saveState 更新快取天數。
  if (saveCandidatesCache && Date.now() - saveCandidatesCacheAt < 5000) return saveCandidatesCache;
  const out = [];
  const pushRaw = (source, raw) => { const parsed = raw ? parseSaveRaw(raw) : null; if (parsed && Number(parsed.day) > 0) out.push({ source, raw, parsed, day: Number(parsed.day) }); };
  try {
    pushRaw('主存檔', localStorage.getItem(SAVE_KEY));
    pushRaw('備份存檔', localStorage.getItem(SAVE_BACKUP_KEY));
    pushRaw('最高天數快照', localStorage.getItem(SAVE_SNAPSHOT_KEY));
    const list = JSON.parse(localStorage.getItem(DAILY_ARCHIVE_KEY) || '[]');
    if (Array.isArray(list)) list.forEach(e => { if (e && e.code) { try { const parsed = decodeSave(e.code); if (Number(parsed.day) > 0) out.push({ source: '每日備份', raw: JSON.stringify(parsed), parsed, day: Number(parsed.day) }); } catch (err) {} } });
  } catch (e) {}
  saveCandidatesCache = out; saveCandidatesCacheAt = Date.now();
  return out;
}
function knownMaxSaveDay() { return saveCandidates().reduce((m, c) => Math.max(m, c.day), 0); }
function confirmDayRegression(actionText, lowDay, highDay) {
  if (!(highDay > lowDay)) return true;
  if (typeof confirm !== 'function') return false;
  return confirm(`${actionText}：將使用第 ${lowDay} 天存檔，低於已知最高第 ${highDay} 天。所有備份會保留，確定嗎？`)
    && confirm(`再次確認：真的要用第 ${lowDay} 天覆蓋目前進度嗎？（最高第 ${highDay} 天備份仍可還原）`);
}
const SAVE_BACKUP_KEY = 'prism-home-backup-v1' + slotSuffix(SAVE_SLOT);
// 讀檔失敗時先把原始字串留在這裡，避免預設存檔覆寫掉玩家進度後無法救援。
const SAVE_RESCUE_KEY = 'prism-home-rescue-v1' + slotSuffix(SAVE_SLOT); // prism-home-rescue-v1
// 每日快照：正式存檔每次都被覆寫，等於沒有「上一版」可回頭；
// 這裡保留「天數最高」的那一份，玩家遇到存檔被清空（瀏覽器清理、測試覆蓋）時可以回溯。
const SAVE_SNAPSHOT_KEY = 'prism-home-day-snapshot-v1' + slotSuffix(SAVE_SLOT);
const APP_VERSION = 'prototype-1368';
// v1257 跨版自癒：index 已是新版（script ?v= 較新）但 home.js 還是舊版時，
// 代表部署/CDN 檔案不一致；自動帶版號重載一次拿齊新檔，sessionStorage 擋迴圈。
try {
  const scriptV = Number(new URL(document.currentScript?.src || '', location.href).searchParams.get('v'));
  const appV = Number(APP_VERSION.replace('prototype-', ''));
  if (scriptV > appV && !sessionStorage.getItem('prism-version-heal-' + scriptV)) {
    sessionStorage.setItem('prism-version-heal-' + scriptV, '1');
    location.replace(location.pathname + '?v=' + scriptV + '&t=' + Date.now());
  }
} catch(e){}
// 體力上限：原本 100。實測一天只夠兩次十連（40×2）加一次野外（15），
// 玩家按完兩次十連就整整一天不能做事。160 讓「十連 ×2 + 野外 ×2」或「十連 ×3」變可行。
const STAMINA_MAX = 160;
const MAX_LEVEL = 150; // v1185 第二章等級上限（楊城市拍板擴大）
function expNextThreshold(heroOrLevel) {
  const level = Math.max(1, Number(typeof heroOrLevel === 'object' ? heroOrLevel?.level : heroOrLevel) || 1);
  const base = level <= 2 ? level * 10 : level * 20;
  // v1178 難度：Lv.36 以前不動保前期；之後逐級加權，目標第一章破關約 Lv.60-70。
  // v1185 第二章：Lv.100 後再加陡（每級 +3%），配合新區 EXP，目標第二章破關約 Lv.130-140、上限 150。
  if (level <= 36) return base;
  return Math.round(base * (1 + (level - 36) * 0.05 + Math.max(0, level - 100) * 0.03));
}
function isEarlyRegularZone(zone) {
  return Boolean(zone) && !FINAL_ZONE_IDS.includes(zone.id) && (Number(zone.minLevel) || 1) <= 10;
}
const MAX_OUTPOST_LEVEL = 3;
const GAME_TITLE = '星界傳說';
let autoHuntEnabled = true; // v1183 本來就自動打怪：拿掉自動練功開關，舊存檔 off 忽略、預設自動接戰/續打
let autoChainArmed = false; // v1168 玩家按探索後才自動續打
const LEGACY_COMBAT_METHOD = true; // v1088 楊城市拍板先恢復舊戰鬥，能玩再說

const RARITIES = {
  common: { name: '普通', mult: 1.0, weight: 55, minStage: 0 },
  rare: { name: '稀有', mult: 1.25, weight: 25, minStage: 1 },
  holo: { name: '菁英', mult: 1.5, weight: 10, minStage: 2 },
  ultra: { name: '傳說', mult: 1.8, weight: 6, minStage: 3 },
  secret: { name: '史詩', mult: 2.2, weight: 2, minStage: 3 },
  eventEpic: { name: '活動神話', mult: 1.9, weight: 0, pool: 'event' },
  mythic: { name: '神話', mult: 2.5, weight: 0, pool: 'locked' }
};
const STARTER_COMBAT_JOB_IDS = ['ruka', 'lumi', 'eleora', 'kaelo', 'karl', 'saif', 'mikan', 'shiori', 'dongdong', 'waltzgunner', 'batranger', 'tideclockalchemist', 'lunadrakepriest'];

const COMBAT_TRAITS = {
  // v862：主角起始體質上調（原 dodge2/crit1 讓 Lv.1 主角戰力只有 24，抽到的同伴 142）。
  traveler: { dodge: 4, crit: 3, critDmg: 150, hit: 100 },
  farmer: { dodge: 3, crit: 2, critDmg: 150, hit: 100 },
  lumberjack: { dodge: 3, crit: 3, critDmg: 150, hit: 100 },
  miner: { dodge: 2, crit: 2, critDmg: 150, hit: 100 },
  smith: { dodge: 5, crit: 5, critDmg: 150, hit: 100 },
  herbalist: { dodge: 5, crit: 3, critDmg: 150, hit: 100 },
  advherbalist: { dodge: 6, crit: 4, critDmg: 150, hit: 100 },
  seniorherbalist: { dodge: 7, crit: 5, critDmg: 155, hit: 100 },
  masterherbalist: { dodge: 8, crit: 6, critDmg: 155, hit: 100 },
  blacksmith: { dodge: 3, crit: 3, critDmg: 150, hit: 100 },
  advblacksmith: { dodge: 4, crit: 4, critDmg: 150, hit: 100 },
  seniorblacksmith: { dodge: 5, crit: 5, critDmg: 155, hit: 100 },
  legendblacksmith: { dodge: 6, crit: 6, critDmg: 155, hit: 100 },
  knight: { dodge: 5, crit: 5, critDmg: 150, hit: 100 },
  archer: { dodge: 10, crit: 12, critDmg: 150, hit: 100 },
  mage: { dodge: 4, crit: 8, critDmg: 150, hit: 100 },
  priest: { dodge: 6, crit: 4, critDmg: 150, hit: 100 },
  rogue: { dodge: 12, crit: 18, critDmg: 160, hit: 100 },
  summoner: { dodge: 4, crit: 8, critDmg: 150, hit: 100 },
  shadowblade: { dodge: 12, crit: 18, critDmg: 160, hit: 100 },
  berserker: { dodge: 5, crit: 10, critDmg: 160, hit: 100 },
  beastrider: { dodge: 8, crit: 10, critDmg: 150, hit: 100 },
  angelknight: { dodge: 5, crit: 5, critDmg: 150, hit: 100 },
  radiantgiver: { dodge: 6, crit: 4, critDmg: 150, hit: 100 },
  earthwalker: { dodge: 3, crit: 6, critDmg: 150, hit: 100 },
  waltzgunner: { dodge: 12, crit: 15, critDmg: 160, hit: 100 },
  doomgiver: { dodge: 6, crit: 9, critDmg: 150, hit: 100 },
  silveredge: { dodge: 11, crit: 14, critDmg: 155, hit: 100 },
  malek: { dodge: 6, crit: 5, critDmg: 150, hit: 100 },
  midnightnecromancer: { dodge: 5, crit: 8, critDmg: 150, hit: 100 },
  abyssqueen: { dodge: 7, crit: 9, critDmg: 155, hit: 100 },
  mimiprincess: { dodge: 10, crit: 12, critDmg: 155, hit: 100 },
  seniorfarmer: { dodge: 3, crit: 3, critDmg: 150, hit: 100 },
  seniorminer: { dodge: 3, crit: 3, critDmg: 150, hit: 100 },
  seniorlumber: { dodge: 4, crit: 4, critDmg: 150, hit: 100 },
  elitefarmer: { dodge: 4, crit: 4, critDmg: 150, hit: 100 },
  eliteminer: { dodge: 4, crit: 4, critDmg: 150, hit: 100 },
  elitelumber: { dodge: 5, crit: 5, critDmg: 150, hit: 100 },
  masterfarmer: { dodge: 5, crit: 5, critDmg: 155, hit: 100 },
  masterminer: { dodge: 5, crit: 5, critDmg: 155, hit: 100 },
  masterlumber: { dodge: 6, crit: 6, critDmg: 155, hit: 100 },
  chaosannihilation: { dodge: 5, crit: 8, critDmg: 160, hit: 100 },
  eclipseempress: { dodge: 7, crit: 7, critDmg: 155, hit: 100 },
  gateguard: { dodge: 3, crit: 3, critDmg: 150, hit: 100 },
  foresthunter: { dodge: 8, crit: 6, critDmg: 150, hit: 100 },
  magicapprentice: { dodge: 4, crit: 6, critDmg: 150, hit: 100 }
};

const SKILL_COOLDOWNS = { knight: 4, archer: 2, mage: 3, priest: 4, rogue: 2, smith: 3, summoner: 3, shadowblade: 2, berserker: 4, beastrider: 3, angelknight: 4, radiantgiver: 4, earthwalker: 4, waltzgunner: 2, doomgiver: 3, silveredge: 2, malek: 4, midnightnecromancer: 3, abyssqueen: 3, mimiprincess: 3, herbalist: 4, advherbalist: 4, seniorherbalist: 3, masterherbalist: 3, blacksmith: 4, advblacksmith: 4, seniorblacksmith: 3, legendblacksmith: 3, seniorfarmer: 4, seniorminer: 4, seniorlumber: 4, elitefarmer: 4, eliteminer: 4, elitelumber: 4, masterfarmer: 4, masterminer: 4, masterlumber: 4, amin: 4, taku: 4, aton: 4, maru: 4, aegi: 4, mick: 4, kaelo: 3, mikan: 3, ruka: 3, lumi: 3, karl: 3, shiori: 3, dongdong: 3, lunadrakepriest: 3, batranger: 3, tideclockalchemist: 3, hearn: 4, xiya: 2, vera: 2, roen: 3, maren: 4, frostthundersaint: 3, crimsonembercannon: 3, chaosannihilation: 3, eclipseempress: 3, saif: 2, eleora: 4, satsuki: 3, gateguard: 4, foresthunter: 4, magicapprentice: 3 };
const JOB_PASSIVES = {
  traveler: { shieldTurns: 0, weaknessMult: 1, healMult: 1, desc: '開場指引者：尚未學習職業技能，以基礎體質完成初次遠征。' },
  knight: { shieldTurns: 2, weaknessMult: 1.25, healMult: 1, desc: '開場展開聖盾，2 回合受到傷害降低 35%。' },
  archer: { shieldTurns: 0, weaknessMult: 1.25, healMult: 1, desc: '自動鎖定血量最低的怪物，精通遠程暴擊。' },
  mage: { shieldTurns: 0, weaknessMult: 1.35, healMult: 1, desc: '元素弱點克制提升至 135%。' },
  priest: { shieldTurns: 0, weaknessMult: 1.25, healMult: 1.2, desc: '治療量提升 20%。' },
  rogue: { shieldTurns: 0, weaknessMult: 1.25, healMult: 1, desc: '高閃避與暴擊，適合瞬間爆發。' },
  smith: { shieldTurns: 0, weaknessMult: 1.25, healMult: 1.15, desc: '治療藥水效果提升 15%。' },
  summoner: { shieldTurns: 0, weaknessMult: 1.2, healMult: 1.15, desc: '四靈契約提升支援與治療，元素弱點克制提升至 120%。' },
  shadowblade: { shieldTurns: 0, weaknessMult: 1.25, healMult: 1, desc: '隱身、瞬步與毒刃提升閃避、暴擊與瞬間爆發。' },
  berserker: { shieldTurns: 0, weaknessMult: 1.25, healMult: 1, desc: '無畏怒火強化前線壓制，適合近戰爆發與衝鋒。' },
  beastrider: { shieldTurns: 0, weaknessMult: 1.25, healMult: 1, desc: '騎乘衝鋒提升機動與前線支援，擅長衝鋒陷陣。' },
  angelknight: { shieldTurns: 2, weaknessMult: 1.2, healMult: 1.1, desc: '展開聖光護翼，為前線與同伴減傷，並提升少量治療效果。' },
  radiantgiver: { shieldTurns: 0, weaknessMult: 1.2, healMult: 1.25, desc: '以光芒治療與強化同伴，持續恢復並提供團隊守護光環。' },
  earthwalker: { shieldTurns: 0, weaknessMult: 1.15, healMult: 1, desc: '高耐久與範圍震擊，擅長岩壁守護、束縛敵人與穩定前線。' },
  waltzgunner: { shieldTurns: 0, weaknessMult: 1.25, healMult: 1, desc: '舞步接續槍術，連射與迴旋走位提升閃避、暴擊與連續壓制。' },
  doomgiver: { shieldTurns: 0, weaknessMult: 1.3, healMult: 1, desc: '詛咒弱化、緩速與束縛降低敵方防禦，擅長團體壓制與削弱。' },
  silveredge: { shieldTurns: 0, weaknessMult: 1.25, healMult: 1, desc: '精密射擊與連續壓制，適合單體輸出、火力支援與掩護同伴。' },
  malek: { shieldTurns: 0, weaknessMult: 1.2, healMult: 1.2, desc: '乾杯激勵全隊，治療恢復、攻擊增益與酒桶範圍壓制並存。' },
  midnightnecromancer: { shieldTurns: 0, weaknessMult: 1.25, healMult: 1, desc: '召喚骸骨軍團進行中線壓制，骨骼風暴與亡者護軍持續控場。' },
  abyssqueen: { shieldTurns: 0, weaknessMult: 1.25, healMult: 1, desc: '深海領域與觸手束縛，召喚海渦、領域壓制與持續水屬性傷害。' },
  mimiprincess: { shieldTurns: 1, weaknessMult: 1.2, healMult: 1.1, desc: '蝙蝠與紅心惡作劇干擾敵人，詛咒護罩可為同伴短暫減傷。' },
  seniorfarmer: { shieldTurns: 0, weaknessMult: 1.1, healMult: 1, desc: '熟練耕種提升食物穩定供給，戰鬥定位為基礎後排支援。' },
  seniorminer: { shieldTurns: 0, weaknessMult: 1.1, healMult: 1, desc: '資深礦工熟悉坑道與礦石判斷，防禦與資源產出更穩定。' },
  seniorlumber: { shieldTurns: 0, weaknessMult: 1.1, healMult: 1, desc: '專業伐木者可穩定供應木材，並在前排提供少量支援減傷。' },
  elitefarmer: { shieldTurns: 0, weaknessMult: 1.12, healMult: 1, desc: '第三階精英農夫，作物收成與戰場支援都比熟練農夫更穩定。' },
  eliteminer: { shieldTurns: 0, weaknessMult: 1.12, healMult: 1, desc: '第三階精英礦工，礦石判斷與防禦裝備維持更為熟練。' },
  elitelumber: { shieldTurns: 0, weaknessMult: 1.12, healMult: 1, desc: '第三階精英伐木者，木材供給與前排支援兼顧。' },
  masterfarmer: { shieldTurns: 1, weaknessMult: 1.15, healMult: 1.05, desc: '農耕宗師，以豐饒守護家園，並為同伴提供輕微支援減傷。' },
  masterminer: { shieldTurns: 1, weaknessMult: 1.15, healMult: 1.05, desc: '礦脈宗師，熟悉珍稀礦脈與坑道防禦，能強化家園資源穩定度。' },
  masterlumber: { shieldTurns: 1, weaknessMult: 1.15, healMult: 1.05, desc: '森林宗師，以木材與森林守護結界支援家營運與防守。' },
  herbalist: { shieldTurns: 0, weaknessMult: 1.1, healMult: 1, desc: '基礎藥草採集與藥瓶整理，穩定供應少量魔力粉塵與食物。' },
  advherbalist: { shieldTurns: 0, weaknessMult: 1.12, healMult: 1.05, desc: '進階藥劑師掌握蒸餾與過濾，藥劑產出與輕微支援更穩定。' },
  seniorherbalist: { shieldTurns: 1, weaknessMult: 1.15, healMult: 1.1, desc: '資深藥劑師辨識稀有藥材，可用藥陣為同伴提供短暫減傷與治療加成。' },
  masterherbalist: { shieldTurns: 1, weaknessMult: 1.18, healMult: 1.15, desc: '煉金宗師調和終極配方，以高階藥劑支援家園生產與守城。' },
  blacksmith: { shieldTurns: 0, weaknessMult: 1.1, healMult: 1, desc: '基礎鍛造師熟悉加熱、鍛打、淬火與成品整理，穩定供應鐵材與裝備碎片。' },
  advblacksmith: { shieldTurns: 0, weaknessMult: 1.12, healMult: 1.05, desc: '進階鍛造師操作改良爐灶與風箱，金屬加工和輕微守城支援更穩定。' },
  seniorblacksmith: { shieldTurns: 1, weaknessMult: 1.15, healMult: 1.1, desc: '資深鍛造師掌握雙風爐、多功能砧台與品質檢查，可用爐火守護同伴。' },
  legendblacksmith: { shieldTurns: 1, weaknessMult: 1.18, healMult: 1.15, desc: '大師神匠熔鑄星銀與龍炎素材，以高階金屬和工藝支援家園生產與防守。' },
  kaelo: { shieldTurns: 0, weaknessMult: 1.15, healMult: 1, desc: '疾風突刺與迴旋破陣提升穿刺弱點克制，擅長機動前線。' },
  mikan: { shieldTurns: 0, weaknessMult: 1.15, healMult: 1, desc: '赤晶連拳與晶核爆裂強化近戰爆發，火屬性壓制更穩定。' },
  ruka: { shieldTurns: 1, weaknessMult: 1.12, healMult: 1.08, desc: '星燈護幕為同伴提供短暫減傷，並以引星震擊守護前線。' },
  lumi: { shieldTurns: 0, weaknessMult: 1.1, healMult: 1.12, desc: '晨露治癒與藤蔓護盾提升支援恢復，適合跟隨遠征小隊。' },
  karl: { shieldTurns: 0, weaknessMult: 1.15, healMult: 1, desc: '迴旋飛斧與裂風連投提升遠距穿刺壓制，兼具破甲與機動。' },
  shiori: { shieldTurns: 0, weaknessMult: 1.15, healMult: 1.05, desc: '縛影符與朱印封陣強化暗屬性控場，支援同伴走位。' },
  dongdong: { shieldTurns: 0, weaknessMult: 1.15, healMult: 1.05, desc: '雷鼓震波與回音護陣提升雷電支援，並以節奏干擾敵方。' },
  hearn: { shieldTurns: 1, weaknessMult: 1.12, healMult: 1.05, desc: '曜鋼壁壘與守誓反擊強化前排減傷，盾擊震波可壓制近身敵人。' },
  xiya: { shieldTurns: 0, weaknessMult: 1.15, healMult: 1, desc: '霜羽連弩與穿甲狙擊提升遠距穿刺弱點克制，閃避换位靈活。' },
  vera: { shieldTurns: 0, weaknessMult: 1.15, healMult: 1, desc: '赤月四連斬與殘影突進強化高速連段，落葉穿心可集中爆發。' },
  roen: { shieldTurns: 0, weaknessMult: 1.12, healMult: 1.05, desc: '星環飛彈與重力束縛提供控場壓制，星幕屏障可保護同伴。' },
  maren: { shieldTurns: 0, weaknessMult: 1.1, healMult: 1.15, desc: '白藤癒光與綠葉護幕強化戰地治療、淨化與團隊續航。' },
  waltzgunner: { shieldTurns: 0, weaknessMult: 1.12, healMult: 1, desc: '以雙槍連射與舞步走位提供機動輸出，數值對齊稀有同伴。' },
  saif: { shieldTurns: 0, weaknessMult: 1.15, healMult: 1, desc: '星隕貫穿與彗尾連射提升遠距穿刺弱點克制，星圖鎖定強化精準輸出。' },
  eleora: { shieldTurns: 1, weaknessMult: 1.12, healMult: 1.05, desc: '晨星壁壘與誓約反照強化前排減傷，盾擊反擊可保護隊友並壓制近身敵人。' },
  chaosannihilation: { shieldTurns: 1, weaknessMult: 1.25, healMult: 1, desc: '星龍護翼與重力鎮壓提升前排減傷，次元裂隙強化物理弱點克制與爆發斬擊。' },
  eclipseempress: { shieldTurns: 1, weaknessMult: 1.2, healMult: 1.08, desc: '星界囚籠與月蝕護幕提供短暫減傷，時間凍結強化暗屬性控場與隊友續航。' },
  gateguard: { shieldTurns: 0, weaknessMult: 1, healMult: 1, desc: '城門見習守衛：尚未獲得專屬被動加成，以長矛與木盾維持基礎防守。' },
  foresthunter: { shieldTurns: 0, weaknessMult: 1, healMult: 1, desc: '森林採集獵人：尚未獲得專屬被動加成，以短弓、陷阱與採集支援隊伍。' },
  magicapprentice: { shieldTurns: 0, weaknessMult: 1, healMult: 1, desc: '初階魔法學徒：尚未獲得專屬被動加成，只能使用基礎元素彈與簡易防護。' }
};

function jobPassive(jobId) { return JOB_PASSIVES[jobId] || { shieldTurns: 0, weaknessMult: 1.25, healMult: 1, desc: '' }; }

function refineTraitBonus(slot, refine = 0) {
  const level = Math.max(0, refine || 0);
  return {
    crit: slot === 'weapon' ? Math.min(3, Math.floor(level / 3)) : 0,
    dodge: (slot === 'boots' || slot === 'garment') ? Math.min(3, Math.floor(level / 3)) : 0,
    hit: (slot === 'accessory' || slot === 'trinket') ? Math.min(3, Math.floor(level / 2)) : 0
  };
}

// 職業資料表已拆至 data-jobs.js（v893 模組化第三段）。
// 裝備資料表已拆至 data-equip.js（v894 模組化第四段）。
// 真正的存檔載入延後到檔案尾端的 bootState()：
// normalizeState() 會用到 POSITIONS／EQUIP_SLOTS 等模組常數，
// 若在這裡就呼叫 loadState()，常數還在 TDZ，讀檔會丟錯並被預設存檔覆寫（進度全失）。
let state = null;
let activeModal = null;
let pendingSelectCreate = false;
let cloudBackupTimer = null;

function bootState() {
  if (typeof location !== 'undefined' && new URLSearchParams(location.search).get('fresh') === '1') {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      const prev = raw ? JSON.parse(raw) : null;
      const hasProgress = prev && (Number(prev.day) > 1 || Number(prev.stats?.wins) > 0);
      // v1164 存檔安全：fresh=1 不得默默刪有進度的存檔。先備份到救援/快照，再二次確認。
      const knownMax = knownMaxSaveDay();
      if (!hasProgress || confirmDayRegression('清除並重開', 1, Math.max(knownMax, Number(prev?.day) || 0))) {
        if (raw) { localStorage.setItem(SAVE_RESCUE_KEY, raw); const snap = localStorage.getItem(SAVE_SNAPSHOT_KEY); if (!snap || (Number(parseSaveRaw(snap)?.day)||0) < Number(prev?.day||0)) localStorage.setItem(SAVE_SNAPSHOT_KEY, raw); }
        pendingRegressionAckMax = Math.max(knownMax, Number(prev?.day) || 0);
        localStorage.removeItem(SAVE_KEY);
        localStorage.removeItem(SAVE_BACKUP_KEY);
      }
    } catch (e) { console.warn('清除新開場存檔失敗。', e); }
  }

  state = loadState();
  try { const pz = localStorage.getItem('prism-selected-zone' + slotSuffix(SAVE_SLOT)); if (pz && state.world && state.world.mode === 'idle') { const z = WORLD_ZONES.find(x => x.id === pz); if (z && zoneUnlocked(z)) { state.world.zoneId = z.id; state.world.zone = z.name; state.world.zoneLevel = z.level; state.world.zoneDesc = z.desc; } } } catch (e) {} // v1173 選區獨立還原
  if (pendingRegressionAckMax > 0) state.regressionAckMax = Math.max(Number(state.regressionAckMax) || 0, pendingRegressionAckMax);
  // 瀏覽器把整個 localStorage 清掉時（換 profile、清網站資料、無痕分頁），玩家會直接看到一份全新存檔，
  // 卻完全沒有說明，只覺得「進度不見了」。真的全新開局時補一條提示，指向每日自動下載的備份檔。
  if (state.day <= 1 && !(state.stats && state.stats.wins) && !state.starterCapBonus) {
    state.log = Array.isArray(state.log) ? state.log : [];
    const warn = '全新存檔：若進度回到第 1 天，用系統選單匯入 prism-save-dayN.json 還原。';
    if (!state.log.includes(warn)) state.log.unshift(warn);
  }
  repairMilestoneGrants();
  settleOfflineProgress();
  if (typeof window !== 'undefined' && window.cloudSave?.init) {
    window.cloudSave.init().catch(() => {});
  }

  if (typeof location !== 'undefined') {
    const previewParams = new URLSearchParams(location.search);
    if (previewParams.get('mode') === 'world') {
      state.worldMode = 'world';
      state.page = 'world';
      if (previewParams.get('worldTab')) state.selectedWorldTab = previewParams.get('worldTab');
      if (previewParams.get('assign') === 'world') state.roster.forEach(h => {
        Object.values(state.buildings).forEach(b => { if (b.worker === h.uid) b.worker = null; });
        h.assignment = 'world';
      });
      if (previewParams.get('worldStart') === '1') {
        state.phase = 'day';
        state.timeLeft = 30;
        state.pendingWorldStart = true;
      }
    }
  }

  /* 來自精緻登入／選角原型的角色對接：?hero=<jobId>&fresh=1 會把主角直接設定為選定職業 */
  const entryParams = new URLSearchParams(typeof location !== 'undefined' ? location.search : '');
  const entryBranchIds = ['knight', 'archer', 'mage', 'priest', 'rogue', 'summoner', 'shadowblade', 'berserker', 'beastrider'];
  const entryJob = JOBS.find(job => job.id === entryParams.get('hero') && entryBranchIds.includes(job.id));
  if (entryJob) {
    const entryHero = seedProtagonist(state);
    if (entryHero) {
      entryHero.job = entryJob.id;
      entryHero.branch = entryJob.id;
      entryHero.advanceStage = 4;
      entryHero.level = Math.max(entryHero.level, 10);
      entryHero.name = state.playerName || entryJob.name;
      entryHero.icon = entryJob.icon;
      entryHero.type = entryJob.type;
      entryHero.attackType = entryJob.attackType;
      entryHero.position = defaultPosition(entryJob.id);
      entryHero.assignment = 'idle';
      entryHero.injured = false;
      refreshJobBase(entryHero);
      state.selectedHero = entryHero.uid;
      state.introDone = true;
      saveState();
    }
  }
}

function defaultState() {
  return {
    uid: 1,
    day: 1,
    phase: 'day',
    timeLeft: 45,
    stamina: STAMINA_MAX,
    siegeStandby: false,
    prepareLeft: 0,
    postNight: false,
    settings: { staminaReminder: true, soundMuted: false, language: 'zh-TW' },
    staminaReminderSnoozed: false,
    admin: false,
    partyPromptSkipped: false, // v1358 探索前編成提示跳過記憶
    warehouseExpansions: 0, // v1221 倉庫付費擴充次數（楊城市拍板「好，倉庫擴充花金幣買」）
    resources: { food: 30, wood: 45, stone: 30, iron: 12, leather: 2, dust: 0, essence: 0, coin: 100, ore: 0, shard: 2, scrap: 4, plank: 0, stoneblock: 0, godmetal: 0 }, // v1218 神色金屬，舊檔 normalize 預設0
    roster: [],
    equipment: [],
    socketCards: [],
    buildings: {
      farm: { level: 1, worker: null, plot: null },
      lumbercamp: { level: 1, worker: null, plot: null },
      quarry: { level: 1, worker: null, plot: null },
      mine: { level: 1, worker: null, plot: null },
      workshop: { level: 1, worker: null, plot: null }
    },
    defense: {
      wall: { level: 1, hp: 120, maxHp: 120, plot: null },
      tower: { level: 1, power: 15, plot: null },
      barracks: { level: 1, plot: null }
    },
    facilities: {
      warehouse: { level: 1, plot: null },
      trap: { level: 1, plot: null }
    },
    enemy: null,
    worldMode: 'home',
    world: { active: false, mode: 'idle', targetEid: null, defenders: [], enemies: [], cooldown: 0, zoneId: WORLD_ZONES[0].id, zone: WORLD_ZONES[0].name, zoneLevel: WORLD_ZONES[0].level, zoneDesc: WORLD_ZONES[0].desc, report: '尚未派出遠征小隊。', power: 0, enemyPower: 0, lastDamage: 0, lastDefenderDamage: 0, lastLoot: null },
    zoneReputation: {},
    outposts: {},
    advancement: { traveler: 0, knight: 0, archer: 0, mage: 0, priest: 0, rogue: 0, smith: 0 },
    market: { day: 0, listings: [] },
    potions: { hp: 3, sp: 2 },
    stats: { wins: 0, socketed: 0, refined: 0, worldWins: 0, worldKills: 0, worldDefeats: 0, clearedZones: {}, finalBosses: {}, bossKills: 0, statusApplied: 0, decomposes: 0, producedOnce: 0 },
    endingDone: false,
    milestones: { claimed: {} },
    worldQuests: {},
    homeReward: null,
    home: { damaged: {}, borrowed: {}, prodPenaltyDay: 0, layoutClaimDay: 0 }, // v1189 家園受損/借人/生產懲罰/佈置獎勵
    log: ['你隨星界之光墜入新世界；神明給予你拯救世界、建造家園、聚集同伴的囑託。白天生產與建設，夜晚防守怪物攻城。'],
    selectedHero: null,
    playerName: '',
    introDone: false,
    selectedTab: 'roster',
    selectedWorldTab: 'squad',
    page: 'home',
    ui: { homeCraftOpen: false, homeQuestOpen: false }
  };
}

function loadState() {
  // v1164 天數倒退保護：主檔被換成低天數、損壞或消失時，自動還原已知最高進度，
  // 不讓第 1 天新檔默默接管；只有玩家二次確認重開/匯入（regressionAckMax 標記）才放行低天數。
  const candidates = saveCandidates();
  const mainRaw = (() => { try { return localStorage.getItem(SAVE_KEY); } catch (e) { return null; } })();
  const main = candidates.find(c => c.source === '主存檔') || null;
  if (mainRaw && !main) { try { localStorage.setItem(SAVE_RESCUE_KEY, mainRaw); } catch (e) {} console.warn('主存檔讀取失敗，已保留救援副本，嘗試還原最高進度。'); }
  const highest = candidates.slice().sort((a, b) => b.day - a.day)[0] || null;
  const ackMax = Math.max(pendingRegressionAckMax, Number(main?.parsed?.regressionAckMax) || 0);
  if (highest && (!main || highest.day > main.day) && ackMax < highest.day) {
    if (mainRaw && main) { try { localStorage.setItem(SAVE_RESCUE_KEY, mainRaw); } catch (e) {} }
    const restored = normalizeState(JSON.parse(JSON.stringify(highest.parsed)));
    restored.log = Array.isArray(restored.log) ? restored.log : [];
    restored.log.unshift(main
      ? `注意：偵測到天數倒退（主存檔第 ${main.day} 天、已知最高第 ${highest.day} 天來自${highest.source}），已自動還原最高進度並保留所有備份。`
      : `注意：主存檔無法讀取，已自動用第 ${highest.day} 天${highest.source}還原最高進度。`);
    return restored;
  }
  if (main) return normalizeState(main.parsed);
  const s = defaultState();
  seedState(s);
  return s;
}

function heroByIdLocal(owner, uid) { return (owner.roster || []).find(h => h.uid === Number(uid)); }

function normalizeState(s) {
  if (!s || typeof s !== 'object' || Array.isArray(s)) s = {};
  const allowedTopLevelStateKeys = new Set([
    'uid', 'day', 'phase', 'timeLeft', 'pendingWorldStart', 'stamina', 'siegeStandby', 'prepareLeft',
    'postNight', 'settings', 'staminaReminderSnoozed', 'admin', 'resources', 'roster', 'equipment',
    'socketCards', 'buildings', 'defense', 'facilities', 'enemy', 'worldMode', 'world', 'zoneReputation',
    'advancement', 'market', 'potions', 'stats', 'endingDone', 'milestones', 'worldQuests', 'homeReward', 'home', 'productionReward', 'offlineReport', 'outposts', // v1179 productionReward 進白名單，生產收益重整仍看得到
    'log', 'selectedHero', 'playerName', 'introDone', 'selectedTab', 'selectedWorldTab', 'page', 'ui', 'battle', 'lastSeen',
    // reserveRoster 之前不在白名單裡 → 存檔正規化時整批候補同伴被刪掉（抽到的治療角色一重載就消失）。
    'reserveRoster',
    // 每日召喚補給的領取記錄（不是白名單就會每次重載都變回「今天還沒領」）。
    'dailyGift', 'dailyQuests', 'weeklyChallenge',
    // 新手十連的選擇進度（不是白名單就會重載後重抽一次）。
    'starterDraft', 'starterCapBonus',
    // 金幣換體力的每日次數（不在白名單 → 重載後每天都能無限換）。
    'staminaPurchase',
    // 角色圖鑑收集記錄（jobId -> 累計次數）。原本完全不在白名單裡，抽到什麼都會被存檔正規化刪掉。
    'codex',
    // 玩家二次確認重開/匯入低天數後允許的最高天數標記，沒它重載會被自動還原最高進度。
    'regressionAckMax', 'saveStamp', 'warehouseExpansions', 'partyPromptSkipped' // v1221 倉庫擴充次數白名單
  ]);
  Object.keys(s).forEach(key => { if (!allowedTopLevelStateKeys.has(key)) delete s[key]; });
  const nonNegativeInt = value => {
    const numeric = Number(value);
    return Number.isFinite(numeric) ? Math.max(0, Math.round(numeric)) : 0;
  };
  const cleanSubStats = (savedSub, slot) => {
    const numericKeys = ['atk', 'def', 'hp', 'crit', 'dodge', 'critDmg', 'hit'];
    const productionKeys = new Set(['food', 'wood', 'stone', 'iron', 'leather', 'dust', 'essence']);
    const cleaned = {};
    if (savedSub && typeof savedSub === 'object' && !Array.isArray(savedSub)) {
      numericKeys.forEach(key => {
        const raw = Number(savedSub[key]);
        if (Number.isFinite(raw)) cleaned[key] = Math.max(0, Math.min(999, Math.round(raw)));
      });
      if (savedSub.production && typeof savedSub.production === 'object' && !Array.isArray(savedSub.production)) {
        const production = {};
        Object.entries(savedSub.production).forEach(([key, value]) => {
          if (productionKeys.has(key) && Number.isFinite(Number(value))) production[key] = Math.max(0, Math.min(999, Math.round(Number(value))));
        });
        if (Object.keys(production).length) cleaned.production = production;
      }
    }
    return Object.keys(cleaned).length ? cleaned : rollSubStats(slot);
  };
  const resourceKeys = Object.keys(RESOURCE_LABELS);
  const validAdvanceKeys = new Set(['traveler', 'knight', 'archer', 'mage', 'priest', 'rogue', 'smith']);
  const allowedEquipmentKeys = new Set(['uid', 'templateId', 'name', 'slot', 'quality', 'set', 'baseStats', 'subStats', 'slots', 'refine', 'locked', 'boundHero', 'affixStyle']);
  const allowedSocketCardKeys = new Set(['uid', 'id', 'name', 'slot', 'effects', 'desc', 'level', 'locked', 'boundEquip']);
  s.codex = s.codex && typeof s.codex === 'object' && !Array.isArray(s.codex) ? s.codex : {};
  Object.keys(s.codex).forEach(k => { const n = Number(s.codex[k]); if (Number.isFinite(n) && n > 0) s.codex[k] = Math.min(9999, Math.round(n)); else delete s.codex[k]; });
  (Array.isArray(s.roster)?s.roster:[]).forEach(h=>{ const jid=h?.jobId||h?.job; if(jid && !s.codex[jid]) s.codex[jid]=1; });
  s.regressionAckMax = Math.max(0, Math.round(Number(s.regressionAckMax) || 0));
  s.resources = s.resources && typeof s.resources === 'object' ? s.resources : {};
  resourceKeys.forEach(key => { s.resources[key] = nonNegativeInt(s.resources[key]); });
  Object.keys(s.resources).forEach(key => { if (!resourceKeys.includes(key)) delete s.resources[key]; });
  s.enemy = (s.enemy && Array.isArray(s.enemy.units) && s.enemy.units.some(u=>u && Number(u.hp)>0)) ? s.enemy : null;
  if (s.phase==='night' && s.enemy) s.postNight = false;
  const validArchiveObject = item => item && typeof item === 'object' && !Array.isArray(item);
  s.equipment = Array.isArray(s.equipment) ? s.equipment.filter(validArchiveObject) : [];
  s.socketCards = Array.isArray(s.socketCards) ? s.socketCards.filter(validArchiveObject) : [];
  s.roster = Array.isArray(s.roster) ? s.roster : [];
  s.advancement = Object.assign({ traveler: 0, knight: 0, archer: 0, mage: 0, priest: 0, rogue: 0, smith: 0 }, s.advancement || {});
  s.equipment.forEach(e => {
    e.uid = Number(e.uid);
    e.refine = Math.max(0, Math.min(10, Math.round(Number(e.refine) || 0)));
    e.locked = Boolean(e.locked);
    const t = EQUIPMENT_POOL.find(item => item.id === e.templateId);
    if (t) {
      e.slot = t.slot;
      e.name = t.name;
      e.baseStats = JSON.parse(JSON.stringify(t.baseStats));
      if (!EQUIP_QUALITY[e.quality]) e.quality = t.quality || 'common';
      if (!e.set || !EQUIP_SETS[e.set]) e.set = t.set || null;
    }
    const savedSlots = Array.isArray(e.slots) ? e.slots : [];
    const slotCount = t ? t.slots : 0;
    e.slots = Array.from({ length: slotCount }, (_, index) => savedSlots[index] ?? null);
    e.subStats = cleanSubStats(e.subStats, e.slot || (t ? t.slot : 'weapon'));
    e.affixStyle = ['assault', 'crit', 'guard', 'swift', 'mend', 'harvest'].includes(e.affixStyle) ? e.affixStyle : null; // v1189 詞條流派舊裝相容
    Object.keys(e).forEach(key => { if (!allowedEquipmentKeys.has(key)) delete e[key]; });
  });
  s.buildings = s.buildings && typeof s.buildings === 'object' ? s.buildings : {};
  s.defense = s.defense && typeof s.defense === 'object' ? s.defense : {};
  s.facilities = s.facilities && typeof s.facilities === 'object' ? s.facilities : {};
  const usedHomePlots = new Set();
  HOME_BUILDING_DEFS.forEach(def => {
    const legacy = s.buildings[def.id] || s.defense[def.id] || s.facilities[def.id] || {};
    const level = Math.max(1, Math.round(Number(legacy.level) || 1));
    const plot = PLOT_IDS.includes(legacy.plot) && !usedHomePlots.has(legacy.plot) ? legacy.plot : null;
    if (plot) usedHomePlots.add(plot);
    if (def.kind === 'production') {
      s.buildings[def.id] = {
        level,
        plot,
        worker: legacy.worker == null ? null : (Number.isFinite(Number(legacy.worker)) ? Number(legacy.worker) : null)
      };
    } else if (def.kind === 'defense') {
      const record = { level, plot };
      if (def.id === 'wall') {
        const rawMaxHp = Number(legacy.maxHp);
        const rawHp = Number(legacy.hp);
        const maxHp = Math.max(1, Math.round(Number.isFinite(rawMaxHp) ? rawMaxHp : 120));
        record.maxHp = maxHp;
        record.hp = Number.isFinite(rawHp) && rawHp >= 0 ? Math.min(maxHp, Math.round(rawHp)) : maxHp;
      }
      if (def.id === 'tower') record.power = Math.max(0, Math.round(Number(legacy.power) || 15));
      s.defense[def.id] = record;
    } else {
      s.facilities[def.id] = { level, plot };
    }
  });
  Object.keys(s.buildings).forEach(key => { if (!BUILDINGS[key]) delete s.buildings[key]; });
  Object.keys(s.defense).forEach(key => { if (!['wall', 'tower', 'barracks'].includes(key)) delete s.defense[key]; });
  Object.keys(s.facilities).forEach(key => { if (!['warehouse', 'trap'].includes(key)) delete s.facilities[key]; });
  // v1189 家園狀態 sanitize：受損只認已知建築、借人只認數字 uid、天數非負整數
  s.home = s.home && typeof s.home === 'object' && !Array.isArray(s.home) ? s.home : {};
  const cleanDayMap = (raw, validKey) => { const out = {}; if (raw && typeof raw === 'object' && !Array.isArray(raw)) Object.entries(raw).forEach(([k, v]) => { const d = Math.round(Number(v)); if (validKey(k) && Number.isFinite(d) && d > 0) out[k] = d; }); return out; };
  s.home = {
    damaged: cleanDayMap(s.home.damaged, k => HOME_BUILDING_DEFS.some(d => d.id === k)),
    borrowed: cleanDayMap(s.home.borrowed, k => /^\d+$/.test(k)),
    prodPenaltyDay: nonNegativeInt(s.home.prodPenaltyDay),
    layoutClaimDay: nonNegativeInt(s.home.layoutClaimDay)
  };
  // v1221 倉庫擴充花金幣買：基礎上限120，第20天起每次+60、價格20000起每次+15000；
  // v1220 舊檔第20天起已免費300且無此欄位，視同已擴3次不縮上限、不回滾，之後再擴照第4次價格。
  s.partyPromptSkipped = s.partyPromptSkipped === true;
  s.warehouseExpansions = s.warehouseExpansions === undefined
    ? ((Number(s.day) || 1) >= 20 ? 3 : 0)
    : Math.min(99, nonNegativeInt(s.warehouseExpansions));
  const savedResourceCap = 120 + s.warehouseExpansions * 60 + (s.facilities.warehouse.plot ? s.facilities.warehouse.level * 80 : 0);
  resourceKeys.forEach(key => {
    if (key === 'coin') return;
    s.resources[key] = Math.min(savedResourceCap, Math.max(0, Math.floor(Number(s.resources[key]) || 0)));
  });
  s.worldMode = ['home', 'world', 'gacha'].includes(s.worldMode) ? s.worldMode : 'home';
  s.page = ['home', 'world', 'gacha'].includes(s.page) ? s.page : 'home';
  s.selectedTab = ['roster', 'gear', 'socket'].includes(s.selectedTab) ? s.selectedTab : 'roster';
  s.selectedWorldTab = ['squad', 'quest', 'skills', 'bag', 'market', 'map'].includes(s.selectedWorldTab) ? s.selectedWorldTab : 'squad';
  s.day = Math.max(1, nonNegativeInt(s.day));
  s.phase = s.phase === 'night' ? 'night' : 'day';
  // 存檔救援：舊版重複結算會留下「phase=night、沒有敵人、postNight=false」的死結，
  // 玩家重開後看到「已經入夜」卻沒有「迎接早晨」可按，只能清存檔。
  // 這裡把它視為「今晚已結算」，直接補上 postNight 讓早晨按鈕出現。
  if (s.phase === 'night' && !s.postNight && !s.enemy) {
    s.postNight = true;
    s.postNightAutoFixed = true;
  }
  s.timeLeft = Math.max(0, Math.min(45, nonNegativeInt(s.timeLeft)));
  s.pendingWorldStart = false;
  s.playerName = typeof s.playerName === 'string' ? s.playerName.slice(0, 12) : '';
  s.introDone = Array.isArray(s.roster) && s.roster.length > 0 ? true : Boolean(s.introDone);
  s.endingDone = Boolean(s.endingDone);
  s.ui = s.ui && typeof s.ui === 'object' && !Array.isArray(s.ui) ? s.ui : {};
  const allowedUiKeys = new Set(['homeCraftOpen', 'homeQuestOpen', 'bagEquipFilter', 'bagCardFilter', 'dailyAutoDownload', 'craftStyle']);
  Object.keys(s.ui).forEach(key => { if (!allowedUiKeys.has(key)) delete s.ui[key]; });
  s.ui.homeCraftOpen = false;
  s.ui.homeQuestOpen = Boolean(s.ui.homeQuestOpen);
  s.ui.bagEquipFilter = ['all', 'equipped', 'locked', 'loose'].includes(s.ui.bagEquipFilter) ? s.ui.bagEquipFilter : 'all';
  s.ui.bagCardFilter = ['all', 'bound', 'loose'].includes(s.ui.bagCardFilter) ? s.ui.bagCardFilter : 'all';
  // 預設開啟：新存檔與舊存檔都要有值，才不會因為 undefined 被當成「已關」。
  s.ui.dailyAutoDownload = s.ui.dailyAutoDownload !== false;
  s.ui.craftStyle = ['assault', 'crit', 'guard', 'swift', 'mend', 'harvest'].includes(s.ui.craftStyle) ? s.ui.craftStyle : 'assault';
  s.world = Object.assign({ active: false, mode: 'idle', targetEid: null, defenders: [], enemies: [], cooldown: 0, zoneId: WORLD_ZONES[0].id, zone: WORLD_ZONES[0].name, zoneLevel: WORLD_ZONES[0].level, zoneDesc: WORLD_ZONES[0].desc, report: '尚未派出遠征小隊。', power: 0, enemyPower: 0, lastDamage: 0, lastDefenderDamage: 0, lastLoot: null }, s.world || {});
  s.world.mode = s.world.mode || (s.world.active ? 'combat' : 'idle');
  s.world.targetEid = s.world.targetEid || null;
  s.world.isBoss = Boolean(s.world.isBoss);
  const savedEventBoss = EVENT_BOSSES.find(boss => boss.id === s.world.eventBossId);
  s.world.eventBossId = savedEventBoss ? savedEventBoss.id : null;
  s.world.eventBossName = savedEventBoss ? savedEventBoss.name : null;
  s.world.homeSupport = Math.max(0, Math.min(0.35, Number.isFinite(Number(s.world.homeSupport)) ? Number(s.world.homeSupport) : 0));
  if (!s.world.lastLoot || typeof s.world.lastLoot !== 'object' || Array.isArray(s.world.lastLoot)) s.world.lastLoot = null;
  s.world.power = nonNegativeInt(s.world.power);
  s.world.enemyPower = nonNegativeInt(s.world.enemyPower);
  s.world.report = typeof s.world.report === 'string' && s.world.report.trim() ? s.world.report : '尚未派出遠征小隊。';
  const sanitizeCombatReport = savedReport => {
    const report = emptyCombatReport();
    Object.keys(report).forEach(key => { report[key] = nonNegativeInt(savedReport?.[key]); });
    return report;
  };
  // 實玩：野外打到 6/13 按 F5，戰鬥整個消失、mode 直接回 idle，戰報卻還停在「已擊退 6/13」，
  // 玩家不知道是輸了、撤退了還是修好了，體力也白花。載入時先判斷是不是中斷，再重置成明確說明。
  const interruptedWorld = s.world.mode !== 'idle'
    && Array.isArray(s.world.enemies) && s.world.enemies.some(enemy => (enemy?.hp || 0) > 0);
  const interruptedKilled = interruptedWorld
    ? s.world.enemies.filter(enemy => (enemy?.hp || 0) <= 0).length : 0;
  const interruptedTotal = interruptedWorld ? s.world.enemies.length : 0;
  const interruptedBoss = Boolean(s.world.isBoss);
  s.world.active = false;
  s.world.mode = 'idle';
  // v1172：待命遠征編制重整保留；戰鬥中斷也保留編制可立刻重新出發（舊版一律召回→遠征0組不成隊）。
  s.world.targetEid = null;
  s.world.isBoss = false;
  s.world.approaching = false;
  s.world.defenders = [];
  s.world.enemies = [];
  s.world.cooldown = 0;
  s.world.lastDamage = 0;
  s.world.lastDefenderDamage = 0;
  s.world.combatReport = sanitizeCombatReport(s.world.combatReport);
  if (interruptedWorld) {
    s.world.report = `上一場${interruptedBoss ? '首領戰' : '野外遭遇戰'}（${s.world.zone || '野外'}）在重新整理時中斷：已擊退 ${interruptedKilled}/${interruptedTotal}，體力不退、戰利品保留，遠征編制保留，可直接按「探索野外」重新出發或入夜。`;
  }
  s.battle = s.battle && typeof s.battle === 'object' ? s.battle : {};
  s.battle.defenders = [];
  s.battle.combatReport = sanitizeCombatReport(s.battle.combatReport);
  s.battle.roRound = 0;
  s.battle.round = 0;
  s.battle.noDefenderRound = 0;
  s.battle.wallHolding = false;
  const allowedBattleKeys = new Set(['defenders', 'combatReport', 'roRound', 'round', 'noDefenderRound', 'wallHolding']);
  Object.keys(s.battle).forEach(key => { if (!allowedBattleKeys.has(key)) delete s.battle[key]; });
  const rawReputation = s.zoneReputation && typeof s.zoneReputation === 'object' ? s.zoneReputation : {};
  s.zoneReputation = {};
  Object.entries(rawReputation).forEach(([zoneId, record]) => {
    if (!zoneId || !record || typeof record !== 'object') return;
    const favor = Math.max(0, Number(record.favor) || 0);
    if (favor > 0) s.zoneReputation[zoneId] = { favor, level: reputationLevel(favor) };
  });
  const sanitizeExpMap = m => { const o={}; if(m&&typeof m==='object') Object.entries(m).forEach(([k,v])=>{ const n=nonNegativeInt(v); if(n>0) o[k]=n; }); return o; };
  s.world.killExpByUid = sanitizeExpMap(s.world.killExpByUid);
  s.world.pickupExpByUid = sanitizeExpMap(s.world.pickupExpByUid);
  s.world.contribByUid = sanitizeExpMap(s.world.contribByUid); // v1177 個人貢獻（傷害）
  s.world.pickupCoin = nonNegativeInt(s.world.pickupCoin);
  s.world.pickupExp = nonNegativeInt(s.world.pickupExp);
  s.world.staminaPaid = Math.max(0, Math.min(25, nonNegativeInt(s.world.staminaPaid)));
  s.world.lastSquadUids = Array.isArray(s.world.lastSquadUids) ? s.world.lastSquadUids.map(Number).filter(Number.isFinite).slice(0,8) : [];
  if (s.world.lastLoot && typeof s.world.lastLoot === 'object') { const lz = WORLD_ZONES.find(z=>z.id===s.world.lastLoot.zoneId); if (lz) s.world.lastLoot.zoneLevel = lz.level; }
  s.world.lootPending = false;
  s.world.lootDrops = [];
  s.world.lootAt = 0;
  const savedZone = WORLD_ZONES.find(z => z.id === s.world.zoneId || z.name === s.world.zone) || WORLD_ZONES[0];
  s.world.zoneId = savedZone.id;
  s.world.zone = savedZone.name;
  s.world.zoneLevel = savedZone.level;
  s.world.zoneDesc = savedZone.desc;
  const allowedWorldKeys = new Set([
    'active', 'mode', 'targetEid', 'defenders', 'enemies', 'cooldown', 'zoneId', 'zone', 'zoneLevel', 'zoneDesc',
    'report', 'power', 'enemyPower', 'lastDamage', 'lastDefenderDamage', 'lastLoot', 'eventBossId', 'eventBossName',
    'homeSupport', 'combatReport', 'isBoss', 'approaching', 'lootPending', 'lootDrops', 'lootAt', 'killExpByUid', 'pickupExpByUid', 'contribByUid', 'staminaPaid', 'pickupCoin', 'pickupExp', 'lastSquadUids'
  ]);
  Object.keys(s.world).forEach(key => { if (!allowedWorldKeys.has(key)) delete s.world[key]; });
  s.stats = s.stats && typeof s.stats === 'object' ? s.stats : {};
  // defeatStreak（連敗次數）先前不在白名單，存檔一正規化就被刪，
  // 連敗救濟等於永遠不會觸發（讀回來永遠是 0）。
  const validStatKeys = new Set(['wins', 'socketed', 'refined', 'worldWins', 'worldKills', 'worldDefeats', 'bossKills', 'punched', 'statusApplied', 'decomposes', 'producedOnce', 'defeatStreak', 'zoneHintDismissedDay', 'clearedZones', 'finalBosses']);
  Object.keys(s.stats).forEach(key => {
    if (!validStatKeys.has(key)) delete s.stats[key];
    else if (key !== 'clearedZones' && key !== 'finalBosses') s.stats[key] = nonNegativeInt(s.stats[key]);
  });
  s.stats.clearedZones = s.stats.clearedZones && typeof s.stats.clearedZones === 'object' ? s.stats.clearedZones : {};
  s.stats.finalBosses = s.stats.finalBosses && typeof s.stats.finalBosses === 'object' ? s.stats.finalBosses : {};
  const validZoneIds = new Set(WORLD_ZONES.map(zone => zone.id));
  Object.entries(s.stats.clearedZones).forEach(([zoneId, cleared]) => {
    if (!validZoneIds.has(zoneId) || !cleared) delete s.stats.clearedZones[zoneId];
    else s.stats.clearedZones[zoneId] = true;
  });
  Object.entries(s.stats.finalBosses).forEach(([zoneId, defeated]) => {
    if (!FINAL_ZONE_IDS.includes(zoneId) || !defeated) delete s.stats.finalBosses[zoneId];
    else s.stats.finalBosses[zoneId] = true;
  });
  const validOutpostZoneIds = new Set(WORLD_ZONES.filter(zone => !FINAL_ZONE_IDS.includes(zone.id)).map(zone => zone.id));
  s.outposts = s.outposts && typeof s.outposts === 'object' && !Array.isArray(s.outposts) ? s.outposts : {};
  Object.entries(s.outposts).forEach(([zoneId, record]) => {
    if (!validOutpostZoneIds.has(zoneId) || !s.stats.clearedZones[zoneId]) { delete s.outposts[zoneId]; return; }
    const worker = record && Number(record.worker);
    const rawLevel = record && Number(record.level);
    const level = Math.max(1, Math.min(MAX_OUTPOST_LEVEL, Number.isFinite(rawLevel) && rawLevel >= 1 ? Math.floor(rawLevel) : 1));
    s.outposts[zoneId] = { worker: Number.isFinite(worker) ? worker : null, level };
  });
  s.advancement = Object.assign({ traveler: 0, knight: 0, archer: 0, mage: 0, priest: 0, rogue: 0, smith: 0 }, s.advancement || {});
  Object.keys(s.advancement).forEach(key => {
    if (!validAdvanceKeys.has(key)) delete s.advancement[key];
    else s.advancement[key] = Math.max(0, Math.min(4, nonNegativeInt(s.advancement[key])));
  });
  s.market = Object.assign({ day: 0, listings: [] }, s.market || {});
  s.market.day = nonNegativeInt(s.market.day);
  const sanitizeMarketCost = cost => {
    if (!cost || typeof cost !== 'object') return null;
    const cleaned = {};
    Object.entries(cost).forEach(([key, value]) => {
      const amount = nonNegativeInt(value);
      if (resourceKeys.includes(key) && amount > 0) cleaned[key] = amount;
    });
    return Object.keys(cleaned).length ? cleaned : null;
  };
  const usedListingIds = new Set();
  const allowedListingKeys = new Set(['id', 'kind', 'potion', 'resource', 'from', 'to', 'quality', 'job', 'amount', 'cost', 'sold']);
  const validMarketListings = Array.isArray(s.market.listings) ? s.market.listings : [];
  s.market.listings = validMarketListings.filter(listing => {
    if (!listing || typeof listing !== 'object' || Array.isArray(listing)) return false;
    const listingId = Number(listing.id);
    if (!Number.isFinite(listingId) || listingId <= 0 || usedListingIds.has(listingId)) return false;
    const supportedKinds = ['potion', 'resource', 'equipment', 'card', 'exchange', 'adv'];
    if (!supportedKinds.includes(listing.kind)) return false;
    if (listing.kind === 'potion' && !POTION_DEFS[listing.potion]) return false;
    if (listing.kind === 'resource' && !resourceKeys.includes(listing.resource)) return false;
    if (listing.kind === 'exchange' && (!resourceKeys.includes(listing.from) || !resourceKeys.includes(listing.to))) return false;
    if (listing.kind === 'equipment' && !EQUIP_QUALITY[listing.quality]) return false;
    if (listing.kind === 'adv' && !validAdvanceKeys.has(listing.job)) return false;
    const amountCap = ['equipment', 'card', 'adv'].includes(listing.kind) ? 1 : 99;
    listing.amount = Math.max(1, Math.min(amountCap, nonNegativeInt(listing.amount)));
    const cost = sanitizeMarketCost(listing.cost);
    if (!cost) return false;
    listing.cost = cost;
    listing.sold = Boolean(listing.sold);
    Object.keys(listing).forEach(key => { if (!allowedListingKeys.has(key)) delete listing[key]; });
    usedListingIds.add(listingId);
    return true;
  });
  if (s.market.day !== s.day) s.market.listings = [];
  s.potions = Object.assign({ hp: 3, sp: 2 }, s.potions || {});
  s.potions.hp = Math.max(0, Math.min(99, Math.round(Number(s.potions.hp) || 0)));
  s.potions.sp = Math.max(0, Math.min(99, Math.round(Number(s.potions.sp) || 0)));
  s.milestones = s.milestones || { claimed: {} };
  s.milestones.claimed = s.milestones.claimed || {};
  const validMilestoneIds = new Set(MILESTONES.map(milestone => milestone.id));
  Object.keys(s.milestones.claimed).forEach(id => {
    if (!validMilestoneIds.has(id)) delete s.milestones.claimed[id];
    else s.milestones.claimed[id] = Boolean(s.milestones.claimed[id]);
  });
  s.worldQuests = s.worldQuests || {};
  const validQuestIds = new Set(WORLD_QUESTS.map(quest => quest.id));
  Object.keys(s.worldQuests).forEach(id => {
    if (!validQuestIds.has(id)) delete s.worldQuests[id];
    else s.worldQuests[id] = Boolean(s.worldQuests[id]);
  });
  const sanitizeRewardSummary = (saved, kind) => {
    if (!saved || typeof saved !== 'object' || Array.isArray(saved)) return null;
    const rewardResources = {};
    resourceKeys.forEach(key => {
      const raw = Number(saved.resources?.[key]);
      if (Number.isFinite(raw)) rewardResources[key] = Math.max(0, Math.min(999, Math.round(raw)));
    });
    const cleanStrings = field => Array.isArray(saved[field])
      ? saved[field].filter(item => typeof item === 'string').map(item => item.slice(0, 40)).slice(0, 20)
      : [];
    const cleanMembers = Array.isArray(saved.members)
      ? saved.members.map(member => {
        if (!member || typeof member !== 'object' || Array.isArray(member)) return null;
        return {
          name: typeof member.name === 'string' && member.name.trim() ? member.name.trim().slice(0, 12) : '同伴',
          level: nonNegativeInt(member.level),
          beforeLevel: nonNegativeInt(member.beforeLevel),
          exp: nonNegativeInt(member.exp),
          expGain: nonNegativeInt(member.expGain),
          settleExp: nonNegativeInt(member.settleExp), killExp: nonNegativeInt(member.killExp), pickupExp: nonNegativeInt(member.pickupExp), isPlayer: Boolean(member.isPlayer),
          threshold: expNextThreshold(nonNegativeInt(member.level) || 1), // v1179 舊結算存的舊門檻（2040）不再顯示，一律同一門檻函式重算
          leveledUp: Boolean(member.leveledUp),
          dead: Boolean(member.dead)
        };
      }).filter(Boolean).slice(0, 12)
      : [];
    const reward = {
      source: typeof saved.source === 'string' ? saved.source.slice(0, 20) : (kind === 'loot' ? 'world' : 'home'),
      win: Boolean(saved.win),
      day: nonNegativeInt(saved.day), at: nonNegativeInt(saved.at),
      title: String(typeof saved.title === 'string' && saved.title.trim() ? saved.title.trim() : (kind === 'loot' ? '戰利品紀錄' : '家園獎勵')).slice(0, 40),
      resources: rewardResources,
      equipment: cleanStrings('equipment'),
      cards: cleanStrings('cards'),
      crystals: cleanStrings('crystals'),
      bonuses: cleanStrings('bonuses'),
      expGain: nonNegativeInt(saved.expGain),
      pickupCoin: nonNegativeInt(saved.pickupCoin),
      pickupExp: nonNegativeInt(saved.pickupExp),
      totalCoin: Math.max(nonNegativeInt(saved.totalCoin), nonNegativeInt(saved.resources?.coin) + nonNegativeInt(saved.pickupCoin)),
      members: cleanMembers,
      injured: nonNegativeInt(saved.injured),
      bossNote: typeof saved.bossNote === 'string' ? saved.bossNote.slice(0, 60) : '',
      clearNote: typeof saved.clearNote === 'string' ? saved.clearNote.slice(0, 80) : '',
      report: sanitizeCombatReport(saved.report),
      detail: typeof saved.detail === 'string' ? saved.detail.slice(0, 80) : ''
    };
    if (kind === 'loot') {
      const reference = WORLD_ZONES.find(zone => zone.id === saved.zoneId) || EVENT_BOSSES.find(boss => boss.id === saved.zoneId);
      const reputation = saved.reputation && typeof saved.reputation === 'object' && !Array.isArray(saved.reputation) ? saved.reputation : null;
      const reputationFavor = reputation ? nonNegativeInt(reputation.favor) : 0;
      reward.zoneId = reference ? reference.id : null;
      reward.zoneName = String(typeof saved.zoneName === 'string' && saved.zoneName.trim() ? saved.zoneName.trim() : (reference?.name || '未知區域')).slice(0, 24);
      reward.zoneLevel = typeof saved.zoneLevel === 'number' && Number.isFinite(saved.zoneLevel)
        ? Math.max(1, Math.round(saved.zoneLevel))
        : String(saved.zoneLevel || 'Lv.1').slice(0, 12);
      reward.target = String(saved.target || '').slice(0, 24);
      reward.staminaCost = Math.max(0, Math.min(100, nonNegativeInt(saved.staminaCost)));
      reward.homeSupport = Math.max(0, Math.min(0.35, Number.isFinite(Number(saved.homeSupport)) ? Number(saved.homeSupport) : 0));
      reward.enemyCount = nonNegativeInt(saved.enemyCount);
      reward.squadCount = nonNegativeInt(saved.squadCount);
      reward.firstClear = Boolean(saved.firstClear);
      reward.bossKill = Boolean(saved.bossKill);
      reward.reputation = reputation ? {
        favor: reputationFavor,
        level: reputationLevel(reputationFavor),
        name: String(reputation.name || '').slice(0, 16),
        lootMult: Math.max(0.5, Math.min(3, Number.isFinite(Number(reputation.lootMult)) ? Number(reputation.lootMult) : 1)),
        craftDiscount: Math.max(0, Math.min(0.5, Number.isFinite(Number(reputation.craftDiscount)) ? Number(reputation.craftDiscount) : 0))
      } : null;
    }
    return reward;
  };
  s.homeReward = sanitizeRewardSummary(s.homeReward, 'home');
  s.productionReward = sanitizeRewardSummary(s.productionReward, 'home'); // v1179
  s.world.lastLoot = sanitizeRewardSummary(s.world.lastLoot, 'loot');
  s.offlineReport = (s.offlineReport && typeof s.offlineReport==='object' && Number(s.offlineReport.minutes)>=1) ? { minutes:Math.min(120,nonNegativeInt(s.offlineReport.minutes)), coin:nonNegativeInt(s.offlineReport.coin), expEach:nonNegativeInt(s.offlineReport.expEach), heroes:nonNegativeInt(s.offlineReport.heroes) } : null; // v1177 離線短句持久化，重整仍看得到來源
  s.log = Array.isArray(s.log) ? s.log.filter(entry => typeof entry === 'string').slice(0, 30) : [];
  s.socketCards.forEach(c => {
    c.uid = Number(c.uid);
    c.level = Math.max(1, Math.min(MAX_SOCKET_CARD_LEVEL, Math.round(Number(c.level) || 1)));
    c.locked = Boolean(c.locked);
    const cardTemplate = SOCKET_POOL.find(item => item.id === c.id);
    if (cardTemplate) {
      c.slot = cardTemplate.slot;
      c.name = cardTemplate.name;
      c.effects = JSON.parse(JSON.stringify(cardTemplate.effects));
      c.desc = cardTemplate.desc;
    }
    Object.keys(c).forEach(key => { if (!allowedSocketCardKeys.has(key)) delete c[key]; });
  });
  s.equipment.forEach(eq => {
    eq.uid = Number(eq.uid);
    eq.slots = (eq.slots || []).map(uid => {
      if (uid === null || uid === undefined) return null;
      const card = s.socketCards.find(card => Number(card.uid) === Number(uid));
      return card && card.slot === eq.slot ? Number(card.uid) : null;
    });
  });
  // v1176 uid 去重：存檔計數器倒退/雙分頁覆寫會讓兩名同伴共用 uid，
  // killExpByUid/heroById 以 uid 為鍵就會 EXP 串號（祭司與蜜柑同步）。重複者換新 uid，計數器推到最大值+1。
  { const seenUid = new Set(); let maxUid = Number(s.uid) || 1;
    [...(s.roster||[]), ...(s.reserveRoster||[]), ...(s.equipment||[]), ...(s.socketCards||[])].forEach(item => { const u = Number(item.uid); if (Number.isFinite(u)) maxUid = Math.max(maxUid, u + 1); });
    [...(s.roster||[]), ...(s.reserveRoster||[]), ...(s.equipment||[]), ...(s.socketCards||[])].forEach(item => {
      let u = Number(item.uid);
      if (!Number.isFinite(u) || u <= 0 || seenUid.has(u)) { u = maxUid++; item.uid = u; }
      seenUid.add(u);
    });
    s.uid = Math.max(Number(s.uid) || 1, maxUid);
  }
  s.socketCards.forEach(card => {
    const eq = card.boundEquip == null ? null : s.equipment.find(item => Number(item.uid) === Number(card.boundEquip));
    const bindingValid = Boolean(eq) && eq.slots.includes(card.uid) && eq.slot === card.slot;
    card.boundEquip = bindingValid ? eq.uid : null;
  });
  s.socketCards = s.socketCards.filter(card => {
    const template = SOCKET_POOL.find(item => item.id === card.id);
    return Boolean(template) && template.slot === card.slot && EQUIP_SLOTS.some(slot => slot.id === card.slot);
  });
  s.equipment = s.equipment.filter(eq => EQUIPMENT_POOL.some(template => template.id === eq.templateId));
  const remainingCardsByUid = new Map(s.socketCards.map(card => [Number(card.uid), card]));
  const remainingEquipmentByUid = new Map(s.equipment.map(eq => [Number(eq.uid), eq]));
  s.equipment.forEach(eq => {
    const savedSlots = Array.isArray(eq.slots) ? eq.slots : [];
    eq.slots = EQUIPMENT_POOL.find(template => template.id === eq.templateId)
      ? Array.from({ length: EQUIPMENT_POOL.find(template => template.id === eq.templateId).slots }, (_, index) => {
        const card = remainingCardsByUid.get(Number(savedSlots[index]));
        return card && card.slot === eq.slot ? Number(card.uid) : null;
      })
      : [];
  });
  s.socketCards.forEach(card => {
    const eq = remainingEquipmentByUid.get(Number(card.boundEquip));
    const bindingValid = Boolean(eq) && eq.slot === card.slot && eq.slots.includes(Number(card.uid));
    card.boundEquip = bindingValid ? Number(eq.uid) : null;
  });
  const globalUidUsed = new Set();
  let globalUidCursor = Math.max(1, Math.round(Number(s.uid) || 1));
  const remapInventoryUid = item => {
    const rawUid = Number(item.uid);
    if (!Number.isFinite(rawUid) || rawUid <= 0 || globalUidUsed.has(rawUid)) {
      item.uid = globalUidCursor++;
    } else {
      item.uid = rawUid;
      globalUidUsed.add(rawUid);
      globalUidCursor = Math.max(globalUidCursor, rawUid + 1);
    }
  };
  s.equipment.forEach(remapInventoryUid);
  s.socketCards.forEach(remapInventoryUid);
  const rawStamina = Number(s.stamina);
  s.stamina = Math.max(0, Math.min(STAMINA_MAX, Math.round(Number.isFinite(rawStamina) ? rawStamina : STAMINA_MAX)));
  s.siegeStandby = Boolean(s.siegeStandby);
  s.postNight = Boolean(s.postNight);
  s.settings = s.settings && typeof s.settings === 'object' ? s.settings : {};
  const allowedSettings = new Set(['staminaReminder', 'soundMuted', 'language']);
  Object.keys(s.settings).forEach(key => { if (!allowedSettings.has(key)) delete s.settings[key]; });
  s.settings.staminaReminder = s.settings.staminaReminder === undefined ? true : s.settings.staminaReminder === true;
  s.settings.soundMuted = s.settings.soundMuted === true;
  s.settings.language = 'zh-TW';
  s.staminaReminderSnoozed = Boolean(s.staminaReminderSnoozed);
  const rawGift = s.dailyGift && typeof s.dailyGift === 'object' && !Array.isArray(s.dailyGift) ? s.dailyGift : {};
  s.dailyGift = {
    lastDate: /^\d{4}-\d{2}-\d{2}$/.test(String(rawGift.lastDate || '')) ? String(rawGift.lastDate) : '',
    streak: Math.max(0, Math.min(9999, Math.round(Number(rawGift.streak) || 0)))
  };
  const rawDq = s.dailyQuests && typeof s.dailyQuests === 'object' && !Array.isArray(s.dailyQuests) ? s.dailyQuests : {};
  s.dailyQuests = {
    date: /^(\d{4}-\d{2}-\d{2}|day-\d+)$/.test(String(rawDq.date || '')) ? String(rawDq.date) : '',
    base: (rawDq.base && typeof rawDq.base === 'object') ? Object.fromEntries(Object.entries(rawDq.base).filter(([k]) => ['worldWins','wins','bossKills'].includes(k)).map(([k,v]) => [k, Math.max(0, Math.round(Number(v)||0))])) : {},
    claimed: (rawDq.claimed && typeof rawDq.claimed === 'object') ? Object.fromEntries(Object.entries(rawDq.claimed).filter(([k,v]) => ['dq-world','dq-night','dq-boss'].includes(k) && v === true)) : {}
  };
  const rawWc = s.weeklyChallenge && typeof s.weeklyChallenge === 'object' && !Array.isArray(s.weeklyChallenge) ? s.weeklyChallenge : {};
  s.weeklyChallenge = {
    week: /^(\d{4}-W\d{2}|gw-\d+)$/.test(String(rawWc.week || '')) ? String(rawWc.week) : '',
    baseWins: Math.max(0, Math.round(Number(rawWc.baseWins) || 0)),
    claimed: rawWc.claimed === true,
    badges: Math.max(0, Math.min(999, Math.round(Number(rawWc.badges) || 0)))
  };
  s.admin = Boolean(s.admin);
  s.prepareLeft = Math.max(0, Math.min(SIEGE_PREPARE_SECONDS, nonNegativeInt(s.prepareLeft)));
  const fallbackJob = JOBS.find(job => job.id === 'farmer') || JOBS[0];
  const allowedHeroKeys = new Set([
    'uid', 'job', 'rarity', 'name', 'icon', 'type', 'level', 'exp', 'advanceStage', 'injured', 'position',
    'attackType', 'draft', 'branch', 'isPlayer', 'rarityMult', 'assignment', 'jobBase', 'worldSkillCooldown', 'starter',
    // 手動移到候補的角色要記住，否則名額一空就被自動召回，「騰名額」等於白做。
    'manualReserve', 'stars', 'starRune', 'affection', 'giftDay', 'prevAssignment' // v1185 星紋、v1206 好感度、v1217 好感度禮物每日記錄進白名單
  ]);
  const usedRosterUids = globalUidUsed;
  // 候補名單先併回 roster 一起跑正規化，避免候補角色長期不受檢查（名額外但已入隊）
  if (!Array.isArray(s.reserveRoster)) s.reserveRoster = [];
  s.roster = [...(Array.isArray(s.roster) ? s.roster : []), ...s.reserveRoster];
  s.reserveRoster = [];
  s.roster.forEach(h => {
    if (!h || typeof h !== 'object') return;
    const job = JOBS.find(candidate => candidate.id === h.job) || fallbackJob;
    h.job = job.id;
    if (!RARITIES[h.rarity]) h.rarity = job.rarity && RARITIES[job.rarity] ? job.rarity : 'common';
    h.name = typeof h.name === 'string' && h.name.trim() ? h.name.slice(0, 12) : job.name;
    h.icon = job.icon;
    h.type = job.type;
    h.level = Math.min(MAX_LEVEL, Math.max(1, Math.round(Number(h.level) || 1))); // v1185 上限 150，舊檔不重置
    h.starRune = Math.max(0, Math.min(5, Math.round(Number(h.starRune) || 0))); // v1185 星紋覺醒 0-5
    h.exp = nonNegativeInt(h.exp);
    let expThreshold = expNextThreshold(h);
    while (h.exp >= expThreshold && h.level < MAX_LEVEL) {
      h.exp -= expThreshold;
      h.level += 1;
      expThreshold = expNextThreshold(h);
    }
    h.advanceStage = Math.max(0, Math.min(4, Math.round(Number(h.advanceStage) || 0)));
    h.stars = Math.max(0, Math.min(HERO_STAR_MAX, Math.round(Number(h.stars) || 0)));
    h.affection = Math.max(0, Math.min(999, Math.round(Number(h.affection) || 0))); // v1206 好感度舊檔預設0不回滾
    h.giftDay = nonNegativeInt(h.giftDay); // v1217 禮物每日記錄，舊檔缺欄位預設0
    h.injured = Boolean(h.injured);
    h.position = POSITIONS[h.position] ? h.position : defaultPosition(h.job);
    h.attackType = job.attackType;
    h.draft = Boolean(job.draft);
    h.branch = JOBS.some(candidate => candidate.id === h.branch) ? h.branch : null;
    h.isPlayer = Boolean(h.isPlayer);
    h.starter = Boolean(h.starter);
    h.rarityMult = RARITIES[h.rarity].mult;
    const rawUid = Number(h.uid);
    if (!Number.isFinite(rawUid) || usedRosterUids.has(rawUid)) {
      h.uid = globalUidCursor++;
    } else {
      h.uid = rawUid;
      usedRosterUids.add(rawUid);
      globalUidCursor = Math.max(globalUidCursor, rawUid + 1);
    }
    refreshJobBase(h);
    Object.keys(h).forEach(key => { if (!allowedHeroKeys.has(key)) delete h[key]; });
    h.worldSkillCooldown = nonNegativeInt(h.worldSkillCooldown);
  });
  s.roster = s.roster.filter(h => h && typeof h === 'object' && h.job && JOBS.some(job => job.id === h.job));
  // 實玩：新手十連把名額提到 8，但重載時這裡只算兵營等級（Lv1 = 4），整批新同伴被擠進候補，
  // 玩家看到「4/8 卻有一堆候補」。名額加成必須一起算進來。
  // 這裡原本自己算一套上限（2 + 兵營等級×2，跟執行期的 3 + 兵營等級×2 不一樣，也沒有收藏位），
  // 結果每次重載都把超過 10 人的名冊硬切回 10、其餘丟回候補——玩家剛召回的人一夜回到解放前。
  // 改成跟執行期同一個規則：上場 fieldCap + 收藏位（10 + 主角轉職階×2）。
  const savedBarracksLevel = Math.round(Number(s.defense?.barracks?.level) || 1);
  const savedFieldCap = Math.max(3,
    3 + savedBarracksLevel * 2,
    Number(s.starterCapBonus) || 0,
    s.starterDraft && s.starterDraft.capBonus ? 8 : 0);
  const savedStageForSlots = Math.max(0, Math.min(4, Math.round(Number(s.advancement?.traveler) || 0)));
  const savedRosterCap = savedFieldCap + 10 + savedStageForSlots * 2;
  const savedPlayerHero = s.roster.find(h => h.isPlayer) || null;
  const savedOtherHeroes = s.roster.filter(h => !h.isPlayer);
  // 以前這裡會把超出名額的同伴直接砍掉，導致里程碑送的同伴（如進階藥劑師）重載後人間蒸發。
  // 名額只限制「抽卡」，不該吃掉已經入隊的角色；超額只留健康檢查警告。
  s.roster = [...(savedPlayerHero ? [savedPlayerHero] : []), ...savedOtherHeroes];
  // 名額只限制「同時在隊的戰鬥型同伴」；超額進候補名單，不人間蒸發，名額一空出就自動召回。
  // 家園人手（農夫、伐木者、礦工、鍛造師、藥劑師）不佔名額，重載時不能被擠進候補，
  // 否則「名冊 29 格但家園人手 13 人」的存檔每次重載都會被砍掉一半人手。
  {
    const isSupport = (h) => !h.isPlayer && isWorkerJob(h.job);
    const supportHeroes = s.roster.filter(isSupport);
    const combatHeroes = s.roster.filter(h => !isSupport(h));
    if (combatHeroes.length > savedRosterCap) {
      const overflow = combatHeroes.slice(savedRosterCap);
      const keptCombat = combatHeroes.slice(0, savedRosterCap);
      s.roster = [...keptCombat, ...supportHeroes];
      s.reserveRoster = overflow.map(h => ({ ...h, assignment: 'idle', injured: Boolean(h.injured) }));
      console.warn(`同伴名額 ${savedRosterCap} 已滿，${overflow.map(h => h.name).join('、')} 轉入候補名單`);
    }
  }
  let playerMarked = false;
  s.roster.forEach(h => {
    if (h.isPlayer && playerMarked) h.isPlayer = false;
    else if (h.isPlayer) playerMarked = true;
  });
  if (!heroByIdLocal(s, s.selectedHero)) s.selectedHero = s.roster[0]?.uid || null;
  const starterWorldCompanion = s.roster.some(h => h.starter && !h.isPlayer);
  const worldCap = Math.max(3, (s.roster.find(h => h.isPlayer)?.advanceStage || 0) + (starterWorldCompanion ? 1 : 0));
  let worldJoined = 0;
  s.roster.forEach(h => {
    if (h.assignment === 'world' && !h.isPlayer) {
      if (worldJoined >= worldCap) h.assignment = 'idle';
      else worldJoined += 1;
    }
  });
  // 指派一致性修復：對齊同伴編制與生產建築工人，清除無效、重複或受傷仍編制的引用。
  const buildingIds = Object.keys(s.buildings || {});
  const validAssignments = new Set(['idle', 'defense', 'world', 'outpost', ...buildingIds]);
  s.roster.forEach(h => {
    if (!validAssignments.has(h.assignment)) h.assignment = 'idle';
    if (!validAssignments.has(h.prevAssignment) || h.prevAssignment === 'idle') h.prevAssignment = null;
    if (h.injured && (h.assignment === 'defense' || h.assignment === 'world' || h.assignment === 'outpost' || buildingIds.includes(h.assignment))) { h.prevAssignment = h.assignment; h.assignment = 'idle'; }
  });
  const heroByUid = new Map(s.roster.map(h => [Number(h.uid), h]));
  Object.entries(s.buildings || {}).forEach(([, building]) => {
    if (building.worker == null) return;
    const hero = heroByUid.get(Number(building.worker));
    if (!hero || hero.injured || hero.assignment === 'defense' || hero.assignment === 'world') building.worker = null;
  });
  s.roster.forEach(h => {
    if (!buildingIds.includes(h.assignment)) return;
    const building = s.buildings[h.assignment];
    if (!building) { h.assignment = 'idle'; return; }
    if (building.worker == null) building.worker = h.uid;
    else if (Number(building.worker) !== Number(h.uid)) h.assignment = 'idle';
  });
  Object.entries(s.buildings || {}).forEach(([buildingId, building]) => {
    if (building.worker == null) return;
    const hero = heroByUid.get(Number(building.worker));
    if (!hero || hero.assignment !== buildingId) building.worker = null;
  });
  const outpostWorkerUids = new Set();
  Object.entries(s.outposts || {}).forEach(([, record]) => {
    if (record.worker == null) return;
    const hero = heroByUid.get(Number(record.worker));
    if (!hero || hero.injured || hero.assignment !== 'outpost' || outpostWorkerUids.has(Number(record.worker))) record.worker = null;
    else outpostWorkerUids.add(Number(record.worker));
  });
  s.roster.forEach(h => {
    if (h.assignment === 'outpost' && !outpostWorkerUids.has(Number(h.uid))) h.assignment = 'idle';
  });
  const rosterUidSet = new Set(s.roster.map(h => Number(h.uid)));
  s.equipment.forEach(eq => {
    eq.boundHero = eq.boundHero == null ? null : (rosterUidSet.has(Number(eq.boundHero)) ? Number(eq.boundHero) : null);
  });
  const boundEquipmentKeys = new Set();
  s.equipment.forEach(eq => {
    if (eq.boundHero == null) return;
    const boundKey = `${Number(eq.boundHero)}:${eq.slot}`;
    if (boundEquipmentKeys.has(boundKey)) eq.boundHero = null;
    else boundEquipmentKeys.add(boundKey);
  });
  const finalCardByUid = new Map(s.socketCards.map(card => [Number(card.uid), card]));
  const finalEquipmentByUid = new Map(s.equipment.map(eq => [Number(eq.uid), eq]));
  s.equipment.forEach(eq => {
    eq.slots = (Array.isArray(eq.slots) ? eq.slots : []).map(slotUid => {
      const card = finalCardByUid.get(Number(slotUid));
      return card && card.slot === eq.slot ? Number(card.uid) : null;
    });
  });
  s.socketCards.forEach(card => {
    const eq = finalEquipmentByUid.get(Number(card.boundEquip));
    const bindingValid = Boolean(eq) && eq.slot === card.slot && eq.slots.includes(Number(card.uid));
    card.boundEquip = bindingValid ? Number(eq.uid) : null;
  });
  const maxSavedUid = Math.max(
    1,
    ...s.roster.map(h => Number(h.uid) || 0),
    ...s.equipment.map(eq => Number(eq.uid) || 0),
    ...s.socketCards.map(card => Number(card.uid) || 0),
    Math.round(Number(s.uid) || 1)
  );
  s.uid = maxSavedUid + 1;
  s.lastSeen = Number.isFinite(Number(s.lastSeen)) ? Math.round(Number(s.lastSeen)) : Date.now();
  if (!s.roster.some(hero => hero.isPlayer)) seedProtagonist(s);
  if (s.equipment.length === 0) {
    s.equipment.push(makeEquipment('iron-sword', s.uid++, s));
    s.equipment.push(makeEquipment('leather-armor', s.uid++, s));
  }
  if (s.socketCards.length === 0) {
    s.socketCards.push({ ...SOCKET_POOL[0], uid: s.uid++, level: 1, boundEquip: null });
    s.socketCards.push({ ...SOCKET_POOL[2], uid: s.uid++, level: 1, boundEquip: null });
  }
  ensureStarterLoadout(s, s.roster.find(hero => hero.starter));
  return s;
}

function seedProtagonist(owner = state) {
  if (!owner.roster.some(hero => hero.isPlayer)) {
    const hero = makeCharacter('traveler', 'common', owner);
    hero.isPlayer = true;
    hero.name = owner.playerName || '星界旅人';
    hero.assignment = 'idle';
    owner.roster.push(hero);
    owner.selectedHero = hero.uid;
    return hero;
  }
  return owner.roster.find(hero => hero.isPlayer) || null;
}

function seedState(s) {
  seedProtagonist(s);
  grantStarterCompanion(s);
  s.equipment.push(makeEquipment('iron-sword', s.uid++, s));
  s.equipment.push(makeEquipment('leather-armor', s.uid++, s));
  s.socketCards.push({ ...SOCKET_POOL[0], uid: s.uid++, level: 1, boundEquip: null });
  s.socketCards.push({ ...SOCKET_POOL[2], uid: s.uid++, level: 1, boundEquip: null });
}

function settleOfflineProgress() {
  const now = Date.now();
  const lastSeen = typeof state.lastSeen === 'number' ? state.lastSeen : now;
  state.lastSeen = now;
  const minutes = Math.max(0, Math.min(120, (now - lastSeen) / 60000));
  if (minutes < 1) return; // v1177 保留上次離線報告短句，不被快速重整清掉

  const squad = state.roster.filter(hero => !hero.injured).slice(0, 3);
  if (!squad.length) return;
  const preview = offlinePreview(minutes);
  const { expEach, coin, baseMaterial, resources, chances } = preview;

  squad.forEach(hero => gainExp(hero, expEach));
  Object.entries(resources).forEach(([key, amount]) => {
    state.resources[key] = (state.resources[key] || 0) + amount;
  });

  const equipmentDrop = minutes >= 15 && Math.random() < chances.equipment;
  const cardDrop = minutes >= 15 && Math.random() < chances.card;
  const materialDrop = Math.random() < chances.material;
  let bonusMaterial = null;
  if (materialDrop) {
    bonusMaterial = Math.random() < 0.5 ? 'leather' : 'dust';
    state.resources[bonusMaterial] = (state.resources[bonusMaterial] || 0) + 1;
  }
  if (equipmentDrop) {
    const commonPool = EQUIPMENT_POOL.filter(e => e.quality === 'common');
    const template = commonPool[Math.floor(Math.random() * commonPool.length)];
    const eq = makeEquipment(template.id);
    eq.quality = 'common';
    state.equipment.push(eq);
  }
  if (cardDrop) {
    const template = SOCKET_POOL[Math.floor(Math.random() * SOCKET_POOL.length)];
    state.socketCards.push({ ...template, uid: state.uid++, level: 1, boundEquip: null });
  }
  clampResources();

  const lootText = [
    equipmentDrop ? '普通裝備 1' : null,
    cardDrop ? '鑲嵌卡 1' : null,
    bonusMaterial ? resourceText(bonusMaterial, 1) : null
  ].filter(Boolean).join('、');
  state.offlineReport = { minutes: Math.floor(minutes), heroes: squad.length, expEach, coin, baseMaterial, productionTicks: preview.productionTicks, productionResources: preview.productionResources, equipment: equipmentDrop, card: cardDrop, bonusMaterial };
  addLog(`離線狩獵 ${state.offlineReport.minutes} 分鐘：EXP +${expEach}、金幣 +${coin}（開局金幣增加是離線收益，不是存檔異常）。`);
}

function saveState() {
  state.lastSeen = Date.now();
  const prevRaw = (() => { try { return localStorage.getItem(SAVE_KEY); } catch (e) { return null; } })();
  const prev = prevRaw ? parseSaveRaw(prevRaw) : null;
  const prevStamp = prev?.saveStamp || null;
  if (prevStamp && lastWrittenStamp && prevStamp !== lastWrittenStamp) {
    try { localStorage.setItem(SAVE_OTHER_TAB_KEY, prevRaw); } catch (e) {}
    // v1172：只有另一分頁真的還活著才停手。單分頁/對方已關閉時以本分頁為準繼續落盤，
    // 舊版無條件停手＋解除時載入舊檔，是轉職/出發整段回滾與假 stale 警告的根因。
    const other = otherTabInfo();
    // v1174 根治假 stale 白打：最近操作的分頁、或進度較高的一方擁有存檔權，直接 adopt 落盤不跳警告。
    // 首次進入（interact=載入時間）與雙分頁關閉後切區都走這條，不再被擋。
    if (!other.alive || lastInteractAt >= other.interact - 1000 || progressScore(state) >= progressScore(prev)) {
      lastWrittenStamp = prevStamp; staleTabBlocked = false; otherTabNoticeShown = false; pendingStaleSync = false;
    } else {
      // 真衝突：另一分頁最近在玩且磁碟進度較高。立刻明講並同步最新存檔（interval 執行），
      // 絕不默默擋存檔讓玩家打完才回滾。
      if (!staleTabBlocked) { addLog('注意：另一個分頁正在遊玩且進度較新，本分頁將同步最新存檔，避免進度白打。'); if (typeof visibleNotice === 'function') visibleNotice('已同步最新存檔','偵測到另一個分頁正在遊玩且進度較新，本分頁已載入最新進度。請只在一個分頁遊玩，避免進度互相覆蓋。'); }
      staleTabBlocked = true; pendingStaleSync = true; localOpsWhileStale++; lastLocalOpAt = Date.now();
      return false;
    }
  }
  // v1164 天數倒退保護：主檔損壞/被刪/被換低天數都一樣比對 backup、快照、每日備份的最高天數；
  // 已知最高高於要寫入天數就停止覆寫、保留所有備份。玩家二次確認的低天數帶 regressionAckMax 標記放行。
  const candidates = saveCandidates();
  const highest = candidates.slice().sort((a, b) => b.day - a.day)[0] || null;
  const knownMaxDay = highest?.day || 0;
  const ackMax = Math.max(Number(state.regressionAckMax) || 0, pendingRegressionAckMax);
  if (!allowSaveDayRegression && ackMax < knownMaxDay && knownMaxDay > Number(state.day || 0)) {
    try { if (highest?.raw) localStorage.setItem(SAVE_RESCUE_KEY, highest.raw); } catch (e) {}
    if (!otherTabNoticeShown) { otherTabNoticeShown = true; addLog(`注意：偵測到天數倒退（本機第 ${state.day} 天、已知最高第 ${knownMaxDay} 天），已停止覆寫並保留所有備份，請到系統選單還原最高進度。`); if (typeof visibleNotice === 'function') visibleNotice('存檔已暫停保護','偵測到天數倒退，已停止覆寫並保留所有備份。請到系統選單還原最高進度後再繼續遊玩，避免進度白打。'); }
    staleTabBlocked = true; localOpsWhileStale++;
    return false;
  }
  if (allowSaveDayRegression && knownMaxDay > Number(state.day || 0)) state.regressionAckMax = Math.max(Number(state.regressionAckMax) || 0, knownMaxDay);
  state.saveStamp = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const finalRaw = JSON.stringify(state);
  // v1172 落盤防呆：setItem 可能因 localStorage 配額丟例外，舊版未接住會中斷 render（頁面卡住讀不到）
  // 且戳記已先更新，下一次存檔自判 stale 永久停手、重整回滾。改成功後才更新戳記，失敗先清備份重試。
  const writeMain = () => { localStorage.setItem(SAVE_KEY, finalRaw); };
  try { writeMain(); } catch (e1) {
    try { const list=JSON.parse(localStorage.getItem(DAILY_ARCHIVE_KEY)||'[]'); if(Array.isArray(list)&&list.length>2) localStorage.setItem(DAILY_ARCHIVE_KEY, JSON.stringify(list.slice(-2))); localStorage.removeItem(SAVE_OTHER_TAB_KEY); localStorage.removeItem(SAVE_RESCUE_KEY); } catch (e) {}
    try { writeMain(); } catch (e2) {
      if (!saveFailNoticeShown) { saveFailNoticeShown=true; addLog('注意：存檔寫入失敗（瀏覽器儲存空間可能已滿），進度尚未落盤，請立刻匯出存檔檔案備份。'); if(typeof visibleNotice==='function') visibleNotice('存檔寫入失敗','瀏覽器儲存空間可能已滿，進度尚未落盤。請到系統選單匯出存檔檔案備份。'); }
      return false;
    }
  }
  const backRaw = (() => { try { return localStorage.getItem(SAVE_KEY); } catch (e) { return null; } })();
  if (!backRaw || parseSaveRaw(backRaw)?.saveStamp !== state.saveStamp) {
    if (!saveFailNoticeShown) { saveFailNoticeShown=true; addLog('注意：存檔落盤讀回驗證失敗，進度可能未保留，請匯出存檔檔案備份。'); }
    return false;
  }
  lastWrittenStamp = state.saveStamp; saveFailNoticeShown = false; staleTabBlocked = false;
  try { localStorage.setItem(SAVE_BACKUP_KEY, finalRaw); } catch (e) { /* 備份失敗不影響主存檔 */ }
  // 快照只留最高天數那一份：本機天數不低於快照才更新，低天數重開不洗掉快照。
  try {
    const snapDay = Number(parseSaveRaw(localStorage.getItem(SAVE_SNAPSHOT_KEY))?.day) || 0;
    if (Number(state.day) >= snapDay) localStorage.setItem(SAVE_SNAPSHOT_KEY, finalRaw);
  } catch (e) { /* 快照失敗不影響主存檔 */ }
  scheduleCloudBackup();
  return true;
}

// 讀日快照的天數；沒有快照或壞掉就回 0。
function daySnapshotInfo() {
  try {
    const raw = localStorage.getItem(SAVE_SNAPSHOT_KEY);
    if (!raw) return null;
    const snap = JSON.parse(raw);
    return { day: Number(snap?.day) || 0, roster: (snap?.roster || []).length, raw };
  } catch (e) { return null; }
}

let lastAutoCloudAt = 0; let lastAutoCloudDay = 0;
function scheduleCloudBackup() {
  // v1164：有存檔碼就自動雲端備份（跨天或每 5 分鐘），上傳前先比雲端天數，絕不用低進度蓋高進度。
  try {
    const code = localStorage.getItem(('prism-cloud-code' + slotSuffix(SAVE_SLOT))) || '';
    if (!code || code.length < 4) return;
    const now = Date.now();
    if (state.day === lastAutoCloudDay && now - lastAutoCloudAt < 300000) return;
    lastAutoCloudAt = now; lastAutoCloudDay = state.day;
    autoCloudBackup(code).catch(() => {});
  } catch (e) {}
  return; // 以下舊 Firebase 路徑停用
  if (typeof window === 'undefined' || !window.cloudSave?.isAvailable?.()) return;
  if (cloudBackupTimer) window.clearTimeout(cloudBackupTimer);
  cloudBackupTimer = window.setTimeout(() => {
    const payload = {
      appVersion: APP_VERSION,
      updatedAt: state.lastSeen || Date.now(),
      saveCode: encodeSave()
    };
    window.cloudSave.backup(payload)
      .catch(() => addLog('雲端存檔備份失敗；本機存檔仍已保留。'));
  }, 1500);
}

async function autoCloudBackup(code) {
  try {
    const hashed = await cloudHashCode(code);
    const res = await fetch(`${CLOUD_SAVE_API}?game=prism&code=${encodeURIComponent(hashed)}`);
    if (res.ok) {
      const body = await res.json(); const data = body.data || body.save || body.payload?.data;
      if (data) { const cloudDay = Number(decodeSave(data)?.day) || 0;
        if (cloudDay > state.day) { addLog(`雲端有第 ${cloudDay} 天存檔，比本機第 ${state.day} 天新，已停止自動上傳，請到系統選單從雲端還原。`); render(); return; } }
    }
    const up = await fetch(CLOUD_SAVE_API, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ game: 'prism', code: hashed, data: encodeSave(), updatedAt: Date.now(), baseUpdatedAt: Number(localStorage.getItem(('prism-cloud-base' + slotSuffix(SAVE_SLOT))) || 0), force: false }) });
    if (up.status === 409) { addLog('雲端有較新存檔，自動備份已停止，請到系統選單確認要載入雲端還是覆蓋。'); render(); return; }
    if (!up.ok) throw new Error('http ' + up.status);
    localStorage.setItem(('prism-cloud-base' + slotSuffix(SAVE_SLOT)), String(Date.now()));
  } catch (e) { addLog('自動雲端備份失敗，本機存檔仍保留，可稍後再試。'); render(); }
}
function resetState() {
  // v1164：重開前先把舊存檔備份到救援/快照/每日備份，backup 不被新檔默默蓋掉最高進度。
  try { const raw = localStorage.getItem(SAVE_KEY); if (raw) { localStorage.setItem(SAVE_RESCUE_KEY, raw); const snap = localStorage.getItem(SAVE_SNAPSHOT_KEY); if (!snap || (Number(JSON.parse(snap)?.day)||0) < (Number(JSON.parse(raw)?.day)||0)) localStorage.setItem(SAVE_SNAPSHOT_KEY, raw); } archiveDailySave('reset'); } catch (e) {}
  const knownMax = knownMaxSaveDay();
  localStorage.removeItem(SAVE_KEY);
  state = defaultState();
  seedState(state);
  state.regressionAckMax = knownMax;
  allowSaveDayRegression = true; saveState(); allowSaveDayRegression = false;
  render();
}

function encodeSave() {
  const bytes = new TextEncoder().encode(JSON.stringify(state));
  let binary = '';
  bytes.forEach(byte => { binary += String.fromCharCode(byte); });
  return btoa(binary);
}

function decodeSave(text) {
  if (typeof text !== 'string' || !text.trim()) throw new Error('存檔碼空白');
  const binary = atob(text);
  const bytes = Uint8Array.from(binary, char => char.charCodeAt(0));
  const parsed = JSON.parse(new TextDecoder().decode(bytes));
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) throw new Error('存檔格式不正確');
  return parsed;
}

// 存檔只存在這台瀏覽器的 localStorage：環境重置、清快取或換瀏覽器就全沒了（實測有一次
// 瀏覽器 profile 被重建，第 65 晚的存檔直接消失，三份 key 一起變成第 1 天）。
// 這裡只記「上次匯出是第幾天」，用獨立 key，不寫進存檔格式以免 normalize 當成未知欄位清掉。
const EXPORT_META_KEY = 'prism-home-export-meta-v1' + slotSuffix(SAVE_SLOT);
function readExportMeta() {
  try {
    const raw = JSON.parse(localStorage.getItem(EXPORT_META_KEY) || 'null');
    return raw && Number.isFinite(Number(raw.day)) ? { day: Number(raw.day), at: Number(raw.at) || 0 } : null;
  } catch { return null; }
}
function markExported() {
  try { localStorage.setItem(EXPORT_META_KEY, JSON.stringify({ day: state.day, at: Date.now() })); } catch {}
}

// 使用者要求「每一天都強制存一份」：每天跨日時把整份存檔碼寫進一個獨立 key，
// 保留最近 7 天。這樣即使 save/backup 被舊版 normalize 覆蓋、或玩家自己誤按匯入，
// 都還能回到前幾天。仍然擋不住「整個 profile 被重建」——那只有匯出成檔案才救得回來。
const DAILY_ARCHIVE_KEY = 'prism-home-daily-archive-v1' + slotSuffix(SAVE_SLOT);
const DAILY_ARCHIVE_LIMIT = 7;
function readDailyArchive() {
  try {
    const raw = JSON.parse(localStorage.getItem(DAILY_ARCHIVE_KEY) || '[]');
    return Array.isArray(raw) ? raw.filter(e => e && Number.isFinite(Number(e.day)) && typeof e.code === 'string') : [];
  } catch { return []; }
}
function archiveDailySave(reason = 'daily') {
  let code = '';
  try {
    code = encodeSave();
    const list = readDailyArchive().filter(entry => Number(entry.day) !== Number(state.day));
    list.push({ day: Number(state.day), at: Date.now(), reason, code });
    list.sort((a, b) => Number(a.day) - Number(b.day));
    localStorage.setItem(DAILY_ARCHIVE_KEY, JSON.stringify(list.slice(-DAILY_ARCHIVE_LIMIT)));
  } catch {}
  // 實機踩到兩次「整份進度消失」：瀏覽器 profile 被重建時，存檔、備份、每日備份全在同一個
  // localStorage 裡，會一起消失。備份必須離開瀏覽器才有意義，所以跨日時再存一份「可下載檔案」
  // 到使用者的下載資料夾（預設開，可在系統選單關掉）。
  if (code && state.ui?.dailyAutoDownload !== false) downloadDailySave(code);
}

function downloadDailySave(code) {
  try {
    const stamp = `${state.day}`;
    const blob = new Blob([JSON.stringify({ day: Number(state.day), at: Date.now(), version: APP_VERSION, code }, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `prism-save-day${stamp}.json`;
    a.style.display = 'none';
    document.body.appendChild(a);
    a.click();
    a.remove();
    // 立刻 revoke 會讓部分瀏覽器取消下載，延遲一點再釋放。
    window.setTimeout(() => URL.revokeObjectURL(url), 4000);
  } catch {}
}
function restoreDailySave(day) {
  const entry = readDailyArchive().find(item => Number(item.day) === Number(day));
  if (!entry) { addLog(`找不到第 ${day} 天的每日備份。`); render(); return; }
  if (!confirmDayRegression('還原每日備份', Number(entry.day), Math.max(knownMaxSaveDay(), Number(state.day) || 0))) { addLog('已取消還原每日備份。'); render(); return; }
  try {
    state = normalizeState(decodeSave(entry.code));
    persistRestoredSave('每日備份');
    closeModal();
    addLog(`已還原第 ${entry.day} 天的每日備份；之後的進度會被覆蓋。`);
    afterChange();
  } catch {
    addLog('每日備份讀取失敗（存檔碼毀損）。');
    render();
  }
}
function openDailyArchive() {
  const list = readDailyArchive().slice().reverse();
  const rows = list.length
    ? list.map(entry => {
      const when = entry.at ? new Date(entry.at).toLocaleString('zh-TW', { hour12: false }) : '';
      return `<div class="building-card"><div class="building-head"><strong>第 ${entry.day} 天</strong><span class="building-meta">${when}</span></div>`
        + `<div class="building-actions"><button data-action="restore-daily" data-day="${entry.day}">還原這一天</button></div></div>`;
    }).join('')
    : '<p class="muted">尚無備份</p>';
  openModal(`<h2>每日存檔備份</h2><p class="system-sub">備份 ${list.length} 份｜最近 ${DAILY_ARCHIVE_LIMIT} 天｜第 ${state.day} 天</p><details class="system-desc"><summary>說明</summary><p class="muted">還原會覆蓋之後進度</p></details>${rows}<div class="unit-actions"><button data-action="export-save">匯出目前存檔</button><button data-close>關閉</button></div>`);
}

const CLOUD_SAVE_API = 'https://game-cloud-saves.yiyu-games.workers.dev/api/save';
async function cloudHashCode(code) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('prism:' + code));
  return [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('');
}
async function cloudUpload(force) {
  const code = document.getElementById('cloudCode')?.value?.trim() || localStorage.getItem(('prism-cloud-code' + slotSuffix(SAVE_SLOT))) || '';
  if (!code || code.length < 4) { addLog('雲端存檔碼至少 4 個字。'); toastNotice('注意：雲端上傳失敗：存檔碼至少 4 個字'); render(); return; }
  try {
    localStorage.setItem(('prism-cloud-code' + slotSuffix(SAVE_SLOT)), code);
    const hashed = await cloudHashCode(code);
    // v1164：上傳前先比雲端天數，禁止低天數默默蓋高天數；強制覆蓋也要二次確認。
    try {
      const check = await fetch(`${CLOUD_SAVE_API}?game=prism&code=${encodeURIComponent(hashed)}`);
      if (check.ok) {
        const body = await check.json(); const data = body.data || body.save || body.payload?.data;
        const cloudDay = data ? Number(decodeSave(data)?.day) || 0 : 0;
        if (cloudDay > Number(state.day || 0)) {
          if (!force) { openModal(`<h2>雲端有較高天數存檔</h2><p class="muted">雲端第 ${cloudDay} 天、本機第 ${state.day} 天。低天數不會默默覆蓋雲端。要載入雲端存檔，還是用本機覆蓋雲端？</p><div class="unit-actions"><button data-action="cloud-download">載入雲端</button><button data-action="cloud-force-upload">本機覆蓋雲端</button><button data-close>取消</button></div>`); return; }
          if (!confirmDayRegression('用本機覆蓋雲端', Number(state.day) || 0, cloudDay)) { addLog('已取消覆蓋雲端存檔。'); render(); return; }
        }
      }
    } catch (e) { /* 查不到雲端天數時靠伺服器 baseUpdatedAt/409 擋舊覆寫 */ }
    const res = await fetch(CLOUD_SAVE_API, { method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ game: 'prism', code: hashed, data: encodeSave(), updatedAt: Date.now(), baseUpdatedAt: Number(localStorage.getItem(('prism-cloud-base' + slotSuffix(SAVE_SLOT))) || 0), force: Boolean(force) }) });
    if (res.status === 409) {
      openModal(`<h2>雲端有較新存檔</h2><p class="muted">雲端存檔比這台裝置新。要載入雲端存檔，還是用本機覆蓋雲端？</p><div class="unit-actions"><button data-action="cloud-download">載入雲端</button><button data-action="cloud-force-upload">本機覆蓋雲端</button><button data-close>取消</button></div>`);
      return;
    }
    if (!res.ok) throw new Error('http ' + res.status);
    localStorage.setItem(('prism-cloud-base' + slotSuffix(SAVE_SLOT)), String(Date.now()));
    addLog('已上傳雲端存檔。'); toastNotice(`雲端上傳成功：第 ${state.day} 天（金幣 ${state.resources?.coin||0}）`);
  } catch (e) { addLog('雲端連不上，本機存檔仍保留，可稍後再試。'); toastNotice('注意：雲端上傳失敗：雲端連不上，本機存檔仍保留'); }
  render();
}
async function cloudDownload() {
  const code = document.getElementById('cloudCode')?.value?.trim() || localStorage.getItem(('prism-cloud-code' + slotSuffix(SAVE_SLOT))) || '';
  if (!code) { addLog('請先輸入雲端存檔碼。'); render(); return; }
  try {
    localStorage.setItem(('prism-cloud-code' + slotSuffix(SAVE_SLOT)), code);
    const hashed = await cloudHashCode(code);
    const res = await fetch(`${CLOUD_SAVE_API}?game=prism&code=${encodeURIComponent(hashed)}`);
    if (res.status === 404) { addLog('雲端查無此存檔碼。'); visibleNotice('雲端還原失敗','雲端查無此存檔碼，本機進度未受影響。'); render(); return; }
    if (!res.ok) throw new Error('http ' + res.status);
    const body = await res.json();
    const data = body.data || body.save || body.payload?.data;
    if (!data) throw new Error('no data');
    const cloudParsed = decodeSave(data);
    if (!confirmDayRegression('載入雲端存檔', Number(cloudParsed.day) || 0, Math.max(knownMaxSaveDay(), Number(state.day) || 0))) { addLog('已取消載入雲端存檔，本機進度未受影響。'); render(); return; }
    state = normalizeState(cloudParsed);
    localStorage.setItem(('prism-cloud-base' + slotSuffix(SAVE_SLOT)), String(body.updatedAt || Date.now()));
    persistRestoredSave('雲端存檔');
  } catch (e) { addLog('雲端載入失敗，本機存檔未受影響。'); visibleNotice('雲端還原失敗','未能從雲端載入存檔，本機進度未受影響。請確認存檔碼與網路後再試。'); }
  render();
}
function exportSave() {
  const encoded = encodeSave();
  markExported();
  openModal(`<h2>匯出存檔</h2><p class="muted">複製存檔碼，換裝置匯入續玩。</p><textarea id="saveExport" readonly style="width:100%;height:120px;box-sizing:border-box">${encoded}</textarea><p class="muted">存檔碼至少 4 字。</p><input id="cloudCode" placeholder="自設存檔碼" value="${(localStorage.getItem(('prism-cloud-code' + slotSuffix(SAVE_SLOT))) || '').replace(/"/g, '&quot;')}" style="width:100%;box-sizing:border-box" /><div class="unit-actions"><button data-action="cloud-upload">上傳雲端</button><button data-action="cloud-download">載入雲端</button></div><div class="unit-actions"><button data-action="download-save-file">下載檔案</button><button data-action="copy-save">複製存檔碼</button><button data-close>關閉</button></div>`);
}

function downloadSaveFile() {
  // v1169：存檔碼數萬字貼不上，給檔案匯出（與每日備份同格式，匯入選檔可直接讀）。
  const code = encodeSave();
  markExported();
  try {
    const blob = new Blob([JSON.stringify({ day: Number(state.day), at: Date.now(), version: APP_VERSION, code }, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `prism-save-day${state.day}.json`;
    a.style.display = 'none';
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 4000);
    addLog(`存檔檔案已下載（第 ${state.day} 天），匯入時選這個檔案即可。`);
  } catch { addLog('下載存檔檔案失敗，請改複製存檔碼。'); }
  render();
}
function openImportSave() {
  // 每日自動下載存下來的是 .json 檔（{day, at, version, code}），玩家在瀏覽器資料被清掉後
  // 只會拿到那個檔案，不該還要求他開檔複製裡面那一長串存檔碼。
  openModal(`<h2>匯入存檔</h2><p class="muted">匯入存檔</p><label class="muted">從檔案匯入（.json 或 .txt）<input type="file" id="saveFileInput" accept=".json,.txt,application/json,text/plain" /></label><textarea id="saveImport" style="width:100%;height:120px;box-sizing:border-box" placeholder="或貼上存檔碼"></textarea><div class="unit-actions"><button data-action="confirm-import">匯入存檔</button><button data-close>關閉</button></div>`);
  const input = document.getElementById('saveFileInput');
  if (input) {
    input.addEventListener('change', async () => {
      const file = input.files && input.files[0];
      if (!file) return;
      try {
        const raw = await file.text();
        const code = extractSaveCode(raw);
        const ta = document.getElementById('saveImport');
        if (ta) ta.value = code;
        addLog(`已讀取 ${file.name}，按「匯入存檔」套用。`.replace('按「匯入存檔」套用', '按「匯入存檔」套用'));
      } catch {
        addLog('讀取檔案失敗，請改貼存檔碼。');
      }
      render();
    });
  }
}

// 純存檔碼、或每日備份的 JSON 都要能吃。
function extractSaveCode(raw) {
  const text = String(raw || '').trim();
  if (!text) return '';
  if (text.startsWith('{')) {
    try {
      const parsed = JSON.parse(text);
      if (parsed && typeof parsed.code === 'string' && parsed.code.trim()) return parsed.code.trim();
    } catch {}
  }
  return text;
}

function openIntroName(fromSelect = false) {
  pendingSelectCreate = Boolean(fromSelect);
  openModal(`<h2>歡迎來到星界傳說</h2><p class="muted">先為你的旅人取名；一名稀有戰鬥同伴會做為新手保底加入隊伍，可指派守城或隨隊大世界遠征。</p><label class="intro-name-row">旅人名字<input id="playerNameInput" maxlength="12" autocomplete="off" placeholder="星界旅人" /></label><div class="unit-actions"><button data-action="confirm-name">踏上旅程</button></div>`);
  window.setTimeout(() => document.getElementById('playerNameInput')?.focus?.(), 0);
}

function openHelpModal() {
  openModal(`<h2>遊戲說明</h2><div class="detail-grid">
    <section class="ro-panel"><h3>家園日夜</h3><p class="muted">白天安排生產與同伴指派；入夜前配置守城戰力，結算後再迎接早晨。</p></section>
    <section class="ro-panel"><h3>大世界探索</h3><p class="muted">選擇區域後點選怪物交戰；普攻自動攻擊，主技能由玩家手動施放，並有冷卻。一般區域攻略後可指派同伴佔領採集點，駐點者隨生產週期取得少量區域素材；採集點可消耗木材、石頭、皮革與後期精製木材升級，提高駐點產量。地圖節點可點擊檢視據點類型與原型範圍說明。</p></section>
    <section class="ro-panel"><h3>中級建材</h3><p class="muted">工藝坊可把大量木材與石頭加工成精製木材、砌石；中期後城牆、箭塔、陷阱與倉庫升級會使用這些建材，升級面板與守城預覽會顯示材料缺口。</p></section>
    <section class="ro-panel"><h3>同伴與轉職</h3><p class="muted">開場主角是見習旅人，並有一名新手保底稀有戰鬥同伴；正常流程不能直接選最終職業。等主角達到指定等級、取得主角轉職結晶（第一次守城）後，可在同伴詳情或卡片上的「晉升」開啟九條分支選擇。同伴詳情會顯示轉職進度與材料提示；選擇分支後目前原型不可隨意轉換。召喚台取得家園支援同伴，主角轉職階段越高，大世界可隨行同伴數量越多；保底同伴開場例外佔一個隨隊名額。</p></section>
    <section class="ro-panel"><h3>裝備與卡片</h3><p class="muted">在背包檢視未穿裝備與卡片，從同伴詳情或裝備槽查看強化、打孔與鑲嵌。已鑲卡片可在卡片詳情拔卡：90% 安全退回，10% 卡片損毀、孔位清空；鎖定卡片不可拔。</p></section>
    <section class="ro-panel"><h3>主線結局</h3><p class="muted">討伐日蝕神凰・曜燼與天淵玄鯤・無垠兩名滅世級首領後觸發結局；結局後仍可自由探索、培養同伴與再次挑戰首領。</p></section>
    <section class="ro-panel"><h3>活動首領</h3><p class="muted">暴食暴君目前提供原型試戰，沿用既有體力、守衛編制與首領獎勵規則；正式活動獎勵與開放時間待定。</p></section>
  </div><p class="muted" style="margin-top:10px">存檔在本機；雲端為選用同步。</p><div class="unit-actions"><button data-close>關閉</button></div>`);
}

function toggleFullscreen() {
  const doc = document;
  const root = doc.documentElement;
  const unsupported = () => addLog('目前瀏覽器不支援全螢幕切換。');
  try {
    if (!doc.fullscreenElement && !doc.webkitFullscreenElement) {
      const request = root.requestFullscreen || root.webkitRequestFullscreen;
      if (!request) return unsupported();
      const result = request.call(root);
      if (result && typeof result.catch === 'function') result.catch(unsupported);
    } else {
      const exit = doc.exitFullscreen || doc.webkitExitFullscreen;
      if (!exit) return unsupported();
      const result = exit.call(doc);
      if (result && typeof result.catch === 'function') result.catch(unsupported);
    }
  } catch {
    unsupported();
  }
}

function openLanguageModal() {
  openModal(`<h2>語言設定</h2><div class="ro-panel"><h3>目前語言</h3><p><strong>繁體中文</strong></p><p class="muted">原型版本只提供繁體中文；其他語言尚未開放，因此這裡不提供切換選項。</p></div><div class="unit-actions"><button data-close>確定</button></div>`);
}

function confirmIntroName() {
  const input = document.getElementById('playerNameInput');
  const name = (input?.value || '').replace(/<[^>]*>/g, '').replace(/\s+/g, ' ').trim().slice(0, 12) || '星界旅人';
  const fromSelect = pendingSelectCreate;
  pendingSelectCreate = false;
  state.playerName = name;
  state.introDone = true;
  state.page = 'home';
  state.ui.homeQuestOpen = true;
  seedProtagonist(state);
  const hero = state.roster.find(h => h.isPlayer);
  if (hero) { hero.name = name; state.selectedHero = hero.uid; }
  const starter = state.roster.find(h => h.starter);
  if (starter) addLog(`新手保底同伴 ${starter.icon} ${starter.name} 已加入隊伍，可指派守城或大世界遠征。`);
  addLog(`${name} 墜入星界：先依引導任務依序完成第一筆生產、第一次守城與符文鑲嵌；前三項完成後即可自由探索。`);
  closeModal();
  saveState();
  render();
  if (fromSelect) {
    renderSelectStatus();
  } else {
    closeTitleMenu();
    afterChange();
  }
}

// ── 新手十連（開局一次性）─────────────────────────────────
// 玩家第一晚只有主角 + 1 名保底同伴，名額空著、抽卡又貴到抽不動，
// 前 20 晚只能兩個人硬守。開局改成：免費十連自己挑 5 個，再開一個額外補給箱（30% 菁英）。
const STARTER_PICK_COUNT = 5;
const STARTER_BONUS_HOLO_RATE = 0.1;

function starterRarityOf(jobId) {
  const job = JOBS.find(j => j.id === jobId);
  return job ? (job.tierRarity || job.rarity || 'common') : 'common';
}

function starterDraftEnsure() {
  if (!state.starterDraft || typeof state.starterDraft !== 'object') {
    state.starterDraft = { done: false, pool: [], picked: [], bonusDone: false, capBonus: false };
  }
  const d = state.starterDraft;
  if (!Array.isArray(d.pool)) d.pool = [];
  if (!Array.isArray(d.picked)) d.picked = [];
  if (d.pool.length !== 10) {
    // 新手池不能用 availableRecruitJobs()：那個會按轉職階段過濾，
    // 未轉職時稀有職全部被鎖住，十連只會出 10 張普通 → 玩家選誰都一樣。
    const all = homePoolPreviewJobs();
    const shuffle = arr => arr.slice().sort(() => Math.random() - 0.5);
    const rarePool = all.filter(j => starterRarityOf(j.id) === 'rare');
    const commonPool = all.filter(j => starterRarityOf(j.id) === 'common');
    // 保證池子裡至少 5 位真的能打（2 稀有戰鬥 + 3 普通戰鬥），
    // 不然玩家挑完 5 個全是伐木者／礦工，開局照樣打不動。
    const rareCombat = all.filter(j => starterCombatPool('rare').some(x => x.id === j.id));
    const commonCombat = all.filter(j => starterCombatPool('common').some(x => x.id === j.id));
    const chosen = [];
    const take = list => list.forEach(j => { if (chosen.length < 10 && !chosen.includes(j)) chosen.push(j); });
    take(shuffle(rareCombat).slice(0, 2));
    take(shuffle(commonCombat).slice(0, 3));
    // v869：實跑發現新手十連＋保底抽到的職業「一個坦職都沒有」，
    // 守城時只能把最耐打的弩手頂到前排。這裡保證池子裡至少有一張能站前排的坦職。
    // 只用普通／稀有的坦職做保底：第一次實測直接把「混沌天穹滅界神將（傳說）」塞進新手池，
    // 開局就送 ultra 會把整條戰力曲線壓扁。
    const lowTierTanks = all.filter(j => TAUNT_DEFENDER_JOBS.has(j.id) && ['common', 'rare'].includes(starterRarityOf(j.id)));
    const tankPool = lowTierTanks.length ? lowTierTanks : all.filter(j => TAUNT_DEFENDER_JOBS.has(j.id));
    take(shuffle(tankPool).slice(0, 1));
    take(shuffle(rarePool));
    take(shuffle(commonPool));
    all.forEach(j => { if (chosen.length < 10 && !chosen.includes(j)) chosen.push(j); });
    // v873：開局前系統已經先送一位同伴（starter:true），但十連池沒有排除他。
    // 實測就出現「先送艾蕾雅 → 玩家又抽到艾蕾雅」的兩個同名同職角色。
    // 這裡把池子裡已經在隊上的職業換成沒有的（沒有替代就保留，交給重複轉換處理）。
    const ownedJobs = new Set([...state.roster, ...(state.reserveRoster || [])].map(h => h.job));
    const spare = shuffle(all.filter(j => !ownedJobs.has(j.id)));
    d.pool = chosen.slice(0, 10).map(j => {
      if (!ownedJobs.has(j.id)) return j.id;
      const alt = spare.shift();
      return alt ? alt.id : j.id;
    });
    d.picked = d.picked.filter(id => d.pool.includes(id));
  }
  return d;
}

// v873：新手階段如果抽到「已經在隊上」的同職角色，不再塞第二個同名英雄，
// 改成轉成星辰塵（抽卡貨幣），並在 log 說明。付費抽卡的重複仍然照原設計（可組第二隊）。
const STARTER_DUPE_DUST = { common: 20, rare: 40, holo: 120, ultra: 200, secret: 300 };
// v888 升星強化（楊城市拍板選項 C）：付費召喚抽到已擁有同職，不再入隊膨脹名冊，
// 轉為該角色升星。每星戰鬥／生產數值 +8%，上限 5 星（滿星 +40%）。
// 已滿星的重複退回舊制：卡片碎片＋高稀有結晶。既有存檔重複角色不刪除、不強制轉換。
const HERO_STAR_MAX = 5;
const HERO_STAR_BONUS = 0.08;
function heroStars(hero) { return Math.max(0, Math.min(HERO_STAR_MAX, Math.round(Number(hero?.stars) || 0))); }
function heroStarMult(hero) { return 1 + heroStars(hero) * HERO_STAR_BONUS; }
function heroStarText(hero) { const n = heroStars(hero); return n ? '★'.repeat(n) + '☆'.repeat(HERO_STAR_MAX - n) : ''; }
// v1206 同伴好感度（楊城市拍板新增）：綁出戰勝場/守夜守住累積，階梯小加成不搶星級（每星+8%）。
// 門檻 10/30/60/100/150 點升 1-5 階，每階全屬性（血/攻/防/治療）+1%，滿階 +5%。
const AFFECTION_TIER_POINTS = [0, 10, 30, 60, 100, 150];
const AFFECTION_ICON = '../assets/icons/styles/bond-heart.webp'; // RO Q版美術圖，不要程序圖/emoji
function heroAffection(hero) { return Math.max(0, Math.min(999, Math.round(Number(hero?.affection) || 0))); }
function heroAffectionTier(hero) { const pts = heroAffection(hero); let tier = 0; AFFECTION_TIER_POINTS.forEach((need, i) => { if (pts >= need) tier = i; }); return tier; }
function heroAffectionMult(hero) { return hero?.isPlayer ? 1 : 1 + heroAffectionTier(hero) * 0.01; }
function affectionInfoText(hero) {
  if (hero?.isPlayer) return '主角（同伴好感度不適用）';
  const pts = heroAffection(hero); const tier = heroAffectionTier(hero);
  const next = tier >= 5 ? '已滿階' : `下一階 ${pts}/${AFFECTION_TIER_POINTS[tier + 1]} 點`;
  return `${tier}/5 階（全屬性+${tier}%）｜${pts} 點｜${next}｜出戰勝場/守夜守住累積`;
}
function gainAffection(heroes, amount, sourceLabel) {
  const ups = [];
  (heroes || []).filter(h => h && !h.isPlayer).forEach(h => {
    const before = heroAffectionTier(h);
    h.affection = Math.min(999, heroAffection(h) + amount);
    const after = heroAffectionTier(h);
    if (after > before) ups.push(`${h.name} 好感度升至 ${after}/5 階（全屬性+${after}%）`);
  });
  if (ups.length) addLog(`好感度（${sourceLabel}）：${ups.join('；')}。`);
  return ups;
}
// v1217 後期金幣消耗（楊城市拍板「加金幣消耗」）：第20天起開放，綁變強/省材料，不做逼刷牆。
// 好感度禮物：每位同伴每日1次 +5點，價格隨階級/天數上升（第30天2階6250金）。
function affectionGiftCost(hero) { return 2500 + heroAffectionTier(hero) * 1500 + state.day * 25; }
function affectionGiftState(hero) {
  const cost = { coin: affectionGiftCost(hero) };
  const locked = state.day < 20;
  const used = Number(hero?.giftDay) === state.day;
  const maxed = heroAffection(hero) >= 150;
  const resource = resourceCostState(cost);
  return { cost, locked, used, maxed, resource, disabled: locked || used || maxed || !resource.enough,
    hint: locked ? '第20天開放' : used ? '今日已送' : maxed ? '已滿階' : resource.hint };
}
function giveAffectionGift(heroId) {
  const hero = heroById(heroId);
  if (!hero || hero.isPlayer) return;
  const gift = affectionGiftState(hero);
  if (gift.disabled) { addLog(`好感度禮物：${gift.hint}。`); render(); return; }
  if (!payCost(gift.cost)) return;
  hero.giftDay = state.day;
  gainAffection([hero], 5, '好感度禮物');
  addLog(`送出好感度禮物給 ${hero.name}（-${gift.cost.coin} 金幣，好感度+5，現 ${heroAffection(hero)} 點）。`);
  afterChange();
  refreshRelatedModal();
}
function starterAddHero(jobId, rarityId) {
  const dupe = [...state.roster, ...(state.reserveRoster || [])].some(h => h.job === jobId);
  if (dupe) {
    const dust = STARTER_DUPE_DUST[rarityId] || 20;
    state.resources.dust = (state.resources.dust || 0) + dust;
    const job = JOBS.find(j => j.id === jobId);
    return { duplicate: true, dust, icon: job?.icon || '✦', name: job?.name || jobId, rarity: rarityId };
  }
  const hero = makeCharacter(jobId, rarityId, state);
  if (rosterHasRoomFor(hero)) {
    state.roster.push(hero);
  } else {
    state.reserveRoster = state.reserveRoster || [];
    hero.assignment = 'idle';
    state.reserveRoster.push(hero);
  }
  return hero;
}

function openStarterDraft() {
  const d = starterDraftEnsure();
  if (d.done) return;
  const picked = new Set(d.picked);
  const cards = d.pool.map(jobId => {
    const job = JOBS.find(j => j.id === jobId);
    if (!job) return '';
    const rarity = starterRarityOf(jobId);
    const rar = RARITIES[rarity] || RARITIES.common;
    const on = picked.has(jobId);
    return `<button type="button" class="starter-card rar-${rarity} ${on ? 'picked' : ''}" data-action="starter-pick" data-id="${job.id}">
      <span class="starter-card-icon">${job.name.slice(0,1)}</span>
      <strong>${job.name}</strong>
      <span class="starter-card-rar">${rar.name}</span>
      <span class="starter-card-note">${job.skill ? `技能：${job.skill.name}` : (job.type === 'hero' ? '戰鬥型' : '支援型')}</span>
    </button>`;
  }).join('');
  openModal(`<h2>新手十連（免費）</h2>
    <p class="muted">開局一次性福利：從這 10 位裡挑 <strong>${STARTER_PICK_COUNT}</strong> 位留下，其餘放走。
    選完會再加開一個補給箱（有機會直接出<strong>菁英</strong>）。</p>
    <div class="starter-grid">${cards}</div>
    <div class="unit-actions">
      <span class="muted">已選 ${d.picked.length}／${STARTER_PICK_COUNT}</span>
      <button data-close>稍後再挑</button><button data-action="starter-confirm" ${d.picked.length === STARTER_PICK_COUNT ? '' : 'disabled'}>確認這 ${STARTER_PICK_COUNT} 位</button>
    </div>`, { hideClosePreview: true });
}

function starterPick(jobId) {
  const d = starterDraftEnsure();
  if (d.done || !d.pool.includes(jobId)) return;
  const idx = d.picked.indexOf(jobId);
  if (idx >= 0) d.picked.splice(idx, 1);
  else if (d.picked.length < STARTER_PICK_COUNT) d.picked.push(jobId);
  else addLog(`最多留 ${STARTER_PICK_COUNT} 位：先取消一位再選。`);
  saveState();
  openStarterDraft();
}

// 補給箱只給「能上場打」的角色：農夫、礦工這種純生產職就算菁英也没意义，
// 玩家會覺得「菁英」是騙人的。判定：英雄職，或攻擊 ≥6 且生產加總 ≤2。
function starterCombatPool(rarityId) {
  const isCombat = j => {
    const prod = Object.values(j.production || {}).reduce((a, b) => a + b, 0);
    return j.type === 'hero' || ((j.combat?.atk || 0) >= 6 && prod <= 2);
  };
  return JOBS.filter(j => starterRarityOf(j.id) === rarityId && isCombat(j)
    && j.pool !== 'reward-only' && j.pool !== 'ultra-future' && j.pool !== 'ultra-limited');
}

function starterBonusJob(rarityId) {
  const owned = new Set([...state.roster, ...(state.reserveRoster || [])].map(h => h.job));
  const preferred = starterCombatPool(rarityId);
  const list = preferred.length ? preferred : starterCombatPool('rare');
  return list.find(j => !owned.has(j.id)) || list[0] || null;
}

function starterConfirm() {
  const d = starterDraftEnsure();
  if (d.done || d.picked.length !== STARTER_PICK_COUNT) return;
  d.capBonus = true;
  state.starterCapBonus = 8;
  let dupeDust = 0;
  const rows = d.picked.map(jobId => {
    const rarity = starterRarityOf(jobId);
    const hero = starterAddHero(jobId, rarity);
    if (hero.duplicate) { dupeDust += hero.dust; return `${hero.name}（重複 → 星辰塵 ×${hero.dust}）`; }
    return `${hero.name}（${(RARITIES[rarity] || RARITIES.common).name}）`;
  });
  const bonusRarity = Math.random() < STARTER_BONUS_HOLO_RATE ? 'holo' : 'rare';
  // v869：保底箱如果玩家手上完全沒有坦職，優先給該稀有度的坦職（沒有才退回隨機戰鬥職）。
  const ownedJobs = new Set([...state.roster, ...(state.reserveRoster || [])].map(h => h.job));
  const hasTank = state.roster.some(h => TAUNT_DEFENDER_JOBS.has(h.job));
  // v872：v869 這個分支忘了排除「已經在隊上的人」，實測就出現名冊裡有兩個一模一樣的
  // 風切槍士・凱洛（十連抽一張、補給箱又給一張），玩家會以為抽卡重複扣人。
  const tankCandidates = JOBS.filter(j => TAUNT_DEFENDER_JOBS.has(j.id) && starterRarityOf(j.id) === bonusRarity
    && !ownedJobs.has(j.id) && j.pool !== 'ultra-future' && j.pool !== 'ultra-limited');
  const bonusJob = (!hasTank && tankCandidates.length)
    ? tankCandidates[Math.floor(Math.random() * tankCandidates.length)]
    : starterBonusJob(bonusRarity);
  const bonusHero = bonusJob ? starterAddHero(bonusJob.id, starterRarityOf(bonusJob.id)) : null;
  if (bonusHero?.duplicate) dupeDust += bonusHero.dust;
  d.bonusDone = true;
  d.done = true;
  addLog(`新手十連：留下 ${rows.join('、')}${bonusHero ? `；補給箱開出 ${bonusHero.icon} ${bonusHero.name}（${(RARITIES[bonusHero.rarity] || RARITIES.common).name}）` : ''}。`);
  saveState();
  openModal(`<h2>開局隊伍成形</h2>
    <p class="muted">這 5 位加入了你的隊伍：</p>
    <ul class="starter-result">${rows.map(t => `<li>${t}</li>`).join('')}</ul>
    ${bonusHero ? `<p class="starter-bonus rar-${bonusHero.rarity}">額外補給箱：<strong>${bonusHero.name}</strong>${bonusHero.duplicate ? ` 已擁有，轉為<strong>星辰塵 ×${bonusHero.dust}</strong>` : `（${(RARITIES[bonusHero.rarity] || RARITIES.common).name}）`}</p>` : ''}
    ${dupeDust ? `<p class="muted">重複角色已轉成星辰塵 ×${dupeDust}（可在召喚卡池累積）。</p>` : ''}
    ${state.roster.some(h => TAUNT_DEFENDER_JOBS.has(h.job)) ? '<p class="muted">隊上有坦職：入夜時他會站在「前排城門」吸怪，後排才不會被直接打。</p>' : '<p class="muted">隊上還沒有坦職：入夜前記得到「同伴」用前排站位，或先抽一張坦。</p>'}
    <p class="muted">名冊上限已提高到 ${rosterCap()}（兵營升級可再往上）。守城前記得到「同伴」把最強的幾位設成「駐守防守」。</p>
    <div class="unit-actions"><button data-action="starter-finish">開始遊戲</button></div>`, { hideClosePreview: true });
}

function autoFillDefenders() {
  // 實玩第 49 天：這顆按鈕會把「正在大世界遠征」的人一起抓回城牆，
  // 玩家按一下補守軍，野外小隊就整隊消失、巡邏中斷。遠征中的人不列入守軍名額。
  const away = state.roster.filter(h => h.assignment === 'world' && !h.injured);
  const healthy = state.roster
    .filter(h => !h.injured && h.assignment !== 'world')
    .sort((a, b) => combatPower(b) - combatPower(a));
  if (!healthy.length) { addLog('沒有健康的同伴可以上城：先休養。'); return afterChange(); }
  const cap = Math.min(fieldCap(), healthy.length);
  state.roster.forEach(h => { if (h.assignment === 'defense') h.assignment = 'idle'; });
  const picked = healthy.slice(0, cap);
  picked.forEach(h => { h.assignment = 'defense'; });
  const stance = assignDefenseStances(picked);
  const stanceTip = stance.note ? ` ${stance.note}` : '';
  const awayTip = away.length ? ` 遠征中的 ${away.length} 人（${away.map(h => h.name).join('、')}）沒有被調回，野外小隊照常。` : '';
  // 實測 D146：7 人受傷時按這顆按鈕，只派出 1 人（戰力 204）卻寫「已按戰力補滿守軍」，
  // 玩家以為編好了就入夜，結果被 9 隻怪打爆。這裡把人數落差講清楚。
  const injuredCount = state.roster.filter(h => h.injured).length;
  const full = cap >= fieldCap();
  const shortTip = !full && injuredCount
    ? ` 注意：還有 ${injuredCount} 名同伴受傷（休養免費）：守軍只有 ${cap}/${fieldCap()} 人，先在同伴名冊按「全部休養」再按一次這顆，才會補齊。`
    : '';
  const head = full ? '🛡️ 已按戰力補滿守軍' : '🛡️ 已按戰力編成守軍';
  addLog(`${head}：${cap} 人上城（守軍戰力 ${defensePower()}）。被換下來的人回到待命。${awayTip}${shortTip}${stanceTip}`);
  afterChange();
}

// v867：自動編隊以前只寫 `h.position = h.position || defaultPosition(h.job)`，
// 結果實跑第 1 天排出「8 人全在後排」——沒有人站前排吸怪，怪物直接越過前排打後排，
// 城牆滿血時看不出來，中期怪一硬就整隊掉人。
// 這裡依「能不能吸怪／是不是治療」重排站位，並且在完全沒有前排職業時，
// 把防禦最高的人硬拉到前排（同時在 log 講清楚），而不是默默讓後排裸奔。
function assignDefenseStances(list) {
  if (!list || !list.length) return { note: '' };
  const front = []; const tower = []; const back = [];
  const bucket = { front, tower, back };
  list.forEach(h => {
    const profile = heroSkillProfile(h);
    let stance;
    if (profile === 'heal') stance = 'back';
    else if (TAUNT_DEFENDER_JOBS.has(h.job)) stance = 'front';
    else {
      const auto = defaultPosition(h.job);
      stance = auto === 'front' ? 'front' : auto === 'tower' ? 'tower' : 'back';
    }
    h.position = stance;
    bucket[stance].push(h);
  });
  let note = '';
  if (!front.length) {
    // 沒有任何坦職（新手十連常常整隊都是槍手／弩手／鍛造師）：把防禦最高的人頂到前排，
    // 而不是讓 8 個人都站在後排裸奔。
    const candidates = [...list].filter(h => heroSkillProfile(h) !== 'heal');
    const best = (candidates.length ? candidates : [...list]).sort((a, b) => (heroStats(b).def || 0) - (heroStats(a).def || 0))[0];
    if (best) {
      best.position = 'front';
      const fromBack = back.indexOf(best);
      const fromTower = tower.indexOf(best);
      if (fromBack >= 0) back.splice(fromBack, 1);
      else if (fromTower >= 0) tower.splice(fromTower, 1);
      front.push(best);
      note = `注意：隊上沒有坦職：把防禦最高的 ${best.name}（防 ${heroStats(best).def}）拉到前排擋第一波。`;
    } else {
      note = '注意：沒有可站前排的人：今晚後排會被直接打。';
    }
  }
  const summary = `前排 ${front.length}・塔 ${tower.length}・後排 ${back.length}。`;
  return { note: note ? `${note} ${summary}` : summary, front: front.length, tower: tower.length, back: back.length };
}

// v867：把「全員後排」這種明顯錯的守軍站位修回職業應有的站位。
// 只有在「守軍已經有人，但沒有任何一個人站在前排」時才動手，玩家手動調過的不會被打亂。
function fixStancesAfterNight() {
  // v871：實跑出現過一次「入夜前明明有 1 人在前排，打完那一晚回來 8 人全變後排」。
  // 沒能穩定重現（同一流程重跑 3 次都正常），所以在結算點加一道防禦性修正：
  // 只要守軍 2 人以上卻一個 front 都沒有，就照職業重排並寫進 log。
  const list = state.roster.filter(h => h.assignment === 'defense' && !h.injured);
  if (list.length < 2 || list.some(h => h.position === 'front')) return;
  const res = assignDefenseStances(list);
  addLog(`戰後站位修正：${res.note}`);
}

function normalizeDefenseStances() {
  const list = state.roster.filter(h => h.assignment === 'defense' && !h.injured);
  if (list.length < 2) return null;
  if (list.some(h => h.position === 'front')) return null;
  const before = list.map(h => h.position || '?').join('/');
  const res = assignDefenseStances(list);
  addLog(`守軍站位修正：原本 ${list.length} 人全是後排（${before}），已改成 ${res.note}`);
  return res;
}

function autoEquipMain() {
  const main = protagonistHero();
  if (!main) return;
  const costSum = cost => Object.values(cost || {}).reduce((a, b) => a + b, 0);
  let done = 0;
  EQUIP_SLOTS.forEach(slot => {
    if (state.equipment.some(e => e.boundHero === main.uid && e.slot === slot.id)) return;
    let spare = state.equipment.find(e => !e.boundHero && e.slot === slot.id);
    if (!spare) {
      const recipe = EQUIP_CRAFT
        .filter(r => { const t = EQUIPMENT_POOL.find(x => x.id === r.equip); return t && t.slot === slot.id; })
        .sort((a, b) => costSum(a.cost) - costSum(b.cost))[0];
      if (!recipe) return;
      const before = state.equipment.length;
      craft(recipe.id);
      if (state.equipment.length === before) return;
      spare = state.equipment[state.equipment.length - 1];
    }
    equipItem(spare.uid, main.uid);
    done += 1;
  });
  addLog(done
    ? `⚒️ 一鍵整裝：${main.name} 穿上 ${done} 件裝備（HP／ATK 立刻反映在守軍戰力）。`
    : '⚒️ 沒有可用的空閒裝備，材料也不夠鍛造：先去採集木材／石頭／廢料。');
  afterChange();
}

function confirmImportSave() {
  const ta = document.getElementById('saveImport');
  const text = extractSaveCode(ta?.value || '');
  if (!text) { addLog('存檔碼空白，無法匯入。'); render(); return; }
  try {
    const saved = decodeSave(text);
    if (!confirmDayRegression('匯入存檔', Number(saved.day) || 0, Math.max(knownMaxSaveDay(), Number(state.day) || 0))) { addLog('已取消匯入，本機進度未受影響。'); render(); return; }
    state = normalizeState(saved);
    persistRestoredSave('匯入存檔');
    closeModal();
    afterChange();
  } catch (e) {
    addLog('存檔碼無效，請確認是否完整複製。');
    render();
  }
}

function cloudStatusLabel(cloudStatus) {
  if (!cloudStatus) return '無法讀取雲端存檔狀態。';
  if (!cloudStatus.configured) return '目前使用本機存檔與存檔碼匯入匯出。';
  switch (cloudStatus.status) {
    case 'pending': return '正在連線 Firebase 匿名帳號…';
    case 'signed-in': return '匿名登入完成，可上傳或還原雲端存檔。';
    case 'synced': return '雲端存檔已同步。';
    case 'disabled': return '雲端存檔尚未啟用；本機存檔與存檔碼仍可使用。';
    case 'error': return '雲端存檔暫時連不上，本機存檔仍保留，可稍後再試。'; // v898：畫面不顯示技術錯誤細節
    default: return `雲端狀態：${cloudStatus.status}`;
  }
}

function updateCloudStatus() {
  const el = document.getElementById('cloud-status');
  if (el && typeof window !== 'undefined' && window.cloudSave?.status) {
    el.textContent = cloudStatusLabel(window.cloudSave.status());
  }
}

function setCloudStatus(text) {
  const el = document.getElementById('cloud-status');
  if (el) el.textContent = text;
}

async function uploadCloudSave() { return cloudUpload(false); }

async function restoreCloudSave() { return cloudDownload(); }

async function copyExportSave() {
  const ta = document.getElementById('saveExport');
  if (!ta) return;
  ta.select();
  try {
    await navigator.clipboard.writeText(ta.value);
  } catch (e) {
    document.execCommand('copy');
  }
  addLog('存檔碼已複製。');
}

function oneClickUpdate() {
  saveState();
  addLog('遊戲進度已備份，正在背景載入最新版本...');
  afterChange();
  if (typeof location !== 'undefined') {
    setTimeout(() => {
      location.href = `${location.pathname}?v=${APP_VERSION}-${Date.now()}`;
    }, 350);
  }
}

function rollRarity(owner = state) {
  const stage = protagonistStage();
  const entries = Object.entries(RARITIES).filter(([, r]) => !r.pool && (!Number.isInteger(r.minStage) || stage >= r.minStage));
  const total = entries.reduce((sum, [, r]) => sum + r.weight, 0);
  let roll = Math.random() * total;
  for (const [id, r] of entries) {
    roll -= r.weight;
    if (roll <= 0) return id;
  }
  return 'common';
}

function refreshJobBase(hero) {
  const job = JOBS.find(j => j.id === hero.job);
  if (!job) return;
  const meta = JOB_META[job.id] || { tier: 'support', line: '生活生產系', first: '初心居民', story: '在新世界裡學習資源採集與家園維持。' };
  hero.jobBase = Object.assign(JSON.parse(JSON.stringify(job)), meta);
}

function makeCharacter(jobId, rarityId, owner = state) {
  const job = JOBS.find(j => j.id === jobId);
  const fixedRarity = job.rarity && RARITIES[job.rarity] ? job.rarity : null;
  const finalRarityId = rarityId || fixedRarity || rollRarity(owner);
  const rarity = RARITIES[finalRarityId];
  const jobBase = JSON.parse(JSON.stringify(job));
  const meta = JOB_META[job.id] || { tier: 'support', line: '生活生產系', first: '初心居民', story: '在新世界裡學習資源採集與家園維持。' };
  Object.assign(jobBase, meta);
  return {
    uid: owner.uid++,
    job: job.id,
    name: job.name,
    icon: job.icon,
    type: job.type,
    rarity: finalRarityId,
    level: 1,
    exp: 0,
    advanceStage: 0,
    stars: 0,
    affection: 0, // v1206 好感度
    giftDay: 0, // v1217 好感度禮物每日記錄
    injured: false,
    assignment: 'idle',
    jobBase,
    rarityMult: rarity.mult
  };
}

function rollSubStats(slot) {
  const sub = {};
  if (slot === 'weapon') {
    sub.atk = 2 + Math.floor(Math.random() * 4);
    if (Math.random() < 0.5) sub.hp = 8 + Math.floor(Math.random() * 12);
    if (Math.random() < 0.45) sub.crit = 3 + Math.floor(Math.random() * 4);
    if (Math.random() < 0.35) sub.critDmg = 5 + Math.floor(Math.random() * 6);
  } else if (slot === 'shield') {
    sub.def = 2 + Math.floor(Math.random() * 3);
    sub.hp = 10 + Math.floor(Math.random() * 12);
  } else if (slot === 'armor') {
    sub.def = 1 + Math.floor(Math.random() * 3);
    sub.hp = 12 + Math.floor(Math.random() * 15);
  } else {
    const keys = ['food', 'wood', 'stone', 'iron', 'dust'];
    sub.production = { [keys[Math.floor(Math.random() * keys.length)]]: 1 };
    if ((slot === 'boots' || slot === 'garment') && Math.random() < 0.5) sub.dodge = 3 + Math.floor(Math.random() * 4);
    if ((slot === 'accessory' || slot === 'trinket') && Math.random() < 0.4) sub.crit = 2 + Math.floor(Math.random() * 4);
    if ((slot === 'accessory' || slot === 'trinket') && Math.random() < 0.45) sub.hit = 2 + Math.floor(Math.random() * 4);
  }
  return sub;
}

function makeEquipment(templateId, uid, owner = state) {
  const t = EQUIPMENT_POOL.find(e => e.id === templateId) || EQUIPMENT_POOL[0];
  return {
    uid: uid || owner.uid++,
    templateId: t.id,
    name: t.name,
    slot: t.slot,
    quality: t.quality,
    set: t.set || null,
    baseStats: JSON.parse(JSON.stringify(t.baseStats)),
    subStats: rollSubStats(t.slot),
    slots: new Array(t.slots).fill(null),
    refine: 0,
    locked: false,
    boundHero: null,
    affixStyle: null
  };
}

function heroById(uid) { return state.roster.find(h => h.uid === Number(uid)); }
function equipById(uid) { return state.equipment.find(e => e.uid === Number(uid)); }
function cardById(uid) { return state.socketCards.find(c => c.uid === Number(uid)); }
// 名冊名額原本是「所有人一起算」，但卡池裡有大半是家園支援職業（農夫、伐木者、礦工、
// 鍛造師、藥劑師）。實測 D146：名額 11、候補 30 人，其中 16 人是這類生產 NPC——
// 抽到卻永遠進不了隊，也不能去生產。這裡把它們拆成「家園人手」，不跟戰鬥同伴搶名額。
// 平衡上安全：accountStrength() 只取戰力最高的 rosterCap() 人，這些低戰力人力不會養強夜戰。
function isHomeSupportJob(jobId) { return Boolean(jobId) && isWorkerJob(jobId); }
// 卡池裡 type:'npc' 的角色多半「可上場也能生產」（例：赤晶拳姬 hp52 atk9、森林採集獵人 hp34 atk6），
// 舊文案把他們一律標成「家園支援 NPC」，玩家抽到會以為只能擺家園。
function jobTypeLabel(job) {
  if (!job) return '同伴';
  if (job.type === 'special') return '特殊召喚角色';
  if (job.type === 'final') return '最終職業';
  if (job.type === 'hero') return '戰鬥英雄';
  // 農夫、伐木者、礦工、鍛造師、藥劑師這種 pure 生產職仍算家園支援；
  // 只有「非生產職、但有戰鬥數值」的 npc 才算兩用。
  if (isWorkerJob(job.id)) return '家園支援 NPC';
  const combat = job.combat || {};
  const canFight = (Number(combat.hp) || 0) > 0 && (Number(combat.atk) || 0) > 0;
  return canFight ? '兩用同伴（可上場・可生產）' : '家園支援 NPC';
}
function combatRosterCount() { return state.roster.filter(hero => !isHomeSupportJob(hero.job)).length; }
function homeSupportCount() { return state.roster.filter(hero => isHomeSupportJob(hero.job)).length; }
function rosterHasRoomFor(hero) {
  if (isHomeSupportJob(hero?.job)) return true;
  return combatRosterCount() < rosterCap();
}
function rosterCapText() { return `戰鬥名冊 ${combatRosterCount()}/${rosterCap()}（上場 ${Math.min(defenders().length, fieldCap())}/${fieldCap()}・家園人手 ${homeSupportCount()}・同伴共 ${state.roster.length} 人）`; }
// 名冊上限原本同時代表「能收藏幾個人」與「一晚能上場幾個人」。
// 實測 D148：戰鬥候補 22 人、上場 11 人，兩件事綁在一起 → 抽到的戰鬥同伴全部卡在候補。
// 拆開：fieldCap() 是上場人數（兵營決定，影響夜戰難度），rosterCap() 是名冊收藏上限。
function fieldCap() {
  const base = 3 + state.defense.barracks.level * 2;
  // 新手十連一次送 6 個同伴：名額若還是 2，選進來的人全部只能蹲候補名單，
  // 玩家會看到「抽到了卻不能用」。新手十連完成後名額至少 6（兵營升級仍可再往上）。
  // 名額加成不能只掛在 starterDraft 上：那個物件被存檔清洗或多開分頁覆蓋時，
  // 玩家會突然看到「名冊上限從 8 掉回 4」，已選的同伴被擠到候補。
  const starterBonus = state.starterDraft && state.starterDraft.capBonus ? 8 : 0;
  return Math.max(base, starterBonus, Number(state.starterCapBonus) || 0);
}
// 收藏位：固定 10 格，主角每轉一階再 +2（最多 +8）。收藏位不影響夜戰——
// 敵人數量只看 fieldCap()，總強度只取戰力最高的 fieldCap() 人。
function archiveSlotBonus() {
  const stage = Math.max(0, Math.min(4, Number(state.advancement?.traveler) || 0));
  return 10 + stage * 2;
}
function rosterCap() { return fieldCap() + archiveSlotBonus(); }
// 名額空出（升兵營、有人離隊）時，把候補名單的同伴自動補進隊伍
function recallReserve(explicit = false) {
  if (!Array.isArray(state.reserveRoster)) state.reserveRoster = [];
  const recalled = [];
  while (state.reserveRoster.length) {
    // 預設只補「因名額滿而入候補」的人；手動移到候補的要玩家自己按召回（explicit=true）。
    const candidates = explicit
      ? [0]
      : state.reserveRoster.reduce((acc, hero, index) => (hero.manualReserve ? acc : [...acc, index]), []);
    // 家園人手（生產類）不受戰鬥名額限制，所以就算戰鬥名額滿了，也要繼續把他們接回來。
    const index = candidates.find(idx => rosterHasRoomFor(state.reserveRoster[idx])) ?? -1;
    if (index < 0) break;
    const [hero] = state.reserveRoster.splice(index, 1);
    hero.assignment = 'idle';
    hero.manualReserve = false;
    state.roster.push(hero);
    recalled.push(hero);
  }
  if (recalled.length) addLog(`候補名單：${recalled.map(h => h.name).join('、')} 回到隊伍（名冊 ${rosterCapText()}）。`);
  return recalled;
}
// 原本完全沒有「讓同伴離隊」的路徑：名額 6/6 卡住時，連抽到的治療角色都換不進來，
// 候補召回按鈕卻寫「等其他同伴離隊」——一個不存在的功能。這裡補上移到候補。
// 候補名單會一路堆（實測 D145 是 24 人卡在名額 11）：抽到的人放不進隊伍，
// 而隊上是誰最弱、候補裡誰最強要玩家自己一張一張點開比。這裡做一個「一鍵換人」。
function swapBestReserve() {
  const reserve = Array.isArray(state.reserveRoster) ? state.reserveRoster : [];
  if (!reserve.length) { addLog('候補名單是空的，沒有可以換進來的人。'); return afterChange(); }
  // 家園人手不佔戰鬥名額，換掉他們沒有好處（還會讓生產少一個人），所以只在戰鬥型裡挑。
  const allPool = state.roster.filter(hero => !hero.isPlayer && !isHomeSupportJob(hero.job));
  if (!allPool.length) { addLog('隊上沒有可替換的戰鬥型同伴（家園人手不佔名額）。'); return afterChange(); }
  // 生產中的工人不要當第一個被換掉的：換走他，那一座建築就沒人上班，
  // 玩家只會看到「生產線停擺」，卻不知道是自己按了換人造成的。
  const idlePool = allPool.filter(hero => hero.assignment !== 'worker');
  const pool = idlePool.length ? idlePool : allPool;
  // 候補裡可能有傷兵：換一個受傷的人進來只會讓下一晚更難守。
  const healthy = reserve.filter(hero => !hero.injured);
  if (!healthy.length) { addLog('候補名單裡的人都在養傷，先讓它們休養完再換。'); return afterChange(); }
  const worst = pool.reduce((a, b) => (combatPower(b) < combatPower(a) ? b : a));
  const best = healthy.reduce((a, b) => (combatPower(b) > combatPower(a) ? b : a));
  const worstPower = combatPower(worst);
  const bestPower = combatPower(best);
  if (bestPower <= worstPower) {
    addLog(`候補最強 ${best.name}（戰力 ${bestPower}）沒有比隊上最弱 ${worst.name}（戰力 ${worstPower}）強，不用換。`);
    return afterChange();
  }
  state.roster = state.roster.filter(hero => hero.uid !== worst.uid);
  worst.assignment = 'idle';
  worst.injured = worst.injured || false;
  worst.manualReserve = true;
  reserve.push(worst);
  state.reserveRoster = reserve.filter(hero => hero.uid !== best.uid);
  best.assignment = 'idle';
  best.manualReserve = false;
  state.roster.push(best);
  addLog(`換人：${best.name}（戰力 ${bestPower}）補進隊伍；${worst.name}（戰力 ${worstPower}）移到候補。新同伴預設待命，要守城請設「駐守防守」。`);
  afterChange();
}

function moveHeroToReserve(heroId) {
  const hero = state.roster.find(h => h.uid === Number(heroId));
  if (!hero) return;
  if (hero.isPlayer) { addLog('主角不能移到候補。'); render(); return; }
  if (state.roster.length <= 1) { addLog('隊伍至少要有 1 人。'); render(); return; }
  detachHeroFromOutposts(hero.uid);
  Object.entries(state.buildings || {}).forEach(([id, b]) => { if (b.worker === hero.uid) b.worker = null; });
  hero.assignment = 'idle';
  state.roster = state.roster.filter(h => h.uid !== hero.uid);
  state.reserveRoster = Array.isArray(state.reserveRoster) ? state.reserveRoster : [];
  hero.manualReserve = true;
  state.reserveRoster.push(hero);
  addLog(`${hero.name} 移到候補名單（名冊 ${rosterCapText()}）；抽到的新同伴可用名冊「召回候補」補進隊伍，手動移出的角色不會被自動召回。`);
  closeModal();
  afterChange();
}

// 舊版曾把超額同伴 slice 掉（v503 前的存檔 bug），已領取的里程碑獎勵同伴會永久消失：
// 例如「裝備鍛造」送的進階藥劑師一旦被砍，隊伍就再也不會有治療角。開場補發一次。
function repairMilestoneGrants() {
  if (!state || !state.milestones) return 0;
  const owned = new Set([...(state.roster || []), ...(Array.isArray(state.reserveRoster) ? state.reserveRoster : [])].map(h => h.job));
  const missing = [];
  MILESTONES.forEach(milestone => {
    if (!state.milestones.claimed?.[milestone.id]) return;
    (milestone.grant || []).forEach(jobId => { if (!owned.has(jobId) && !missing.includes(jobId)) missing.push(jobId); });
  });
  const repaired = [];
  missing.forEach(jobId => {
    const hero = grantCompanion(jobId);
    if (!hero) return;
    if (!rosterHasRoomFor(hero)) {
      state.roster = state.roster.filter(h => h.uid !== hero.uid);
      state.reserveRoster = Array.isArray(state.reserveRoster) ? state.reserveRoster : [];
      hero.assignment = 'idle';
      hero.manualReserve = true;
      state.reserveRoster.push(hero);
    }
    repaired.push(hero.name);
  });
  if (repaired.length) addLog(`補發里程碑同伴：${repaired.join('、')}（先前存檔未保留，現已補回；名額滿時會先待在候補名單）。`);
  return repaired.length;
}

// 候補名單原本只能「召回第一位」，玩家想指定的藥劑師常常排在後面 → 改成可指定對象召回。
function recallReserveHero(heroId) {
  if (!Array.isArray(state.reserveRoster)) return false;
  const index = state.reserveRoster.findIndex(h => h.uid === Number(heroId));
  if (index < 0) return false;
  if (!rosterHasRoomFor(state.reserveRoster[index])) {
    addLog(`名冊已滿（${rosterCapText()}）：先在同伴詳情按「移至候補」騰出位子。`);
    render();
    return false;
  }
  const [hero] = state.reserveRoster.splice(index, 1);
  hero.assignment = 'idle';
  hero.manualReserve = false;
  state.roster.push(hero);
  addLog(`候補名單：${hero.name} 回到隊伍（名冊 ${rosterCapText()}）。`);
  refreshRelatedModal();
  afterChange();
  return true;
}

function grantCompanion(jobId) {
  const job = JOBS.find(j => j.id === jobId);
  if (!job || state.roster.some(h => h.job === jobId)) return null;
  const companion = makeCharacter(jobId, job.tierRarity || job.rarity || 'common', state);
  const buildingMap = { farmer: 'farm', lumberjack: 'lumbercamp', miner: 'quarry', smith: 'workshop', herbalist: 'workshop', advherbalist: 'workshop', seniorherbalist: 'workshop', masterherbalist: 'workshop', blacksmith: 'workshop', advblacksmith: 'workshop', seniorblacksmith: 'workshop', legendblacksmith: 'workshop' };
  const building = buildingMap[jobId];
  if (building && !state.buildings[building].worker) {
    companion.assignment = building;
    state.buildings[building].worker = companion.uid;
  } else if (job.type === 'hero' || job.type === 'final') {
    companion.assignment = 'defense';
    companion.position = defaultPosition(jobId);
  } else {
    companion.assignment = 'idle';
  }
  // 劇情／里程碑同伴照樣入隊（名額只限制抽卡與同時在隊上限；重載後超額會移到候補名單保留）
  state.roster.push(companion);
  return companion;
}

function clampTraitPct(value, min, max) {
  return Math.max(min, Math.min(max, Math.round(value || 0)));
}

function attackHits(attacker, defender) {
  const chance = Math.max(5, Math.min(95, (attacker.hit || 100) - (defender.dodge || 0)));
  return Math.random() * 100 < chance;
}

function criticalStrike(attacker) {
  return Math.random() * 100 < (attacker.crit || 0);
}

function critMultiplier(attacker) {
  return (attacker.critDmg || 150) / 100;
}

function raceDamageMult(attacker, target) {
  if (!attacker?.raceBonus || !target?.race) return 1;
  return 1 + Math.min(0.25, attacker.raceBonus[target.race] || 0);
}

function combatRoleMult(hero) {
  const job = hero.jobBase || {};
  const productionKeys = Object.keys(job.production || {}).length;
  if (job.type === 'protagonist') return 1;
  if (job.type === 'hero') return 1.02;
  if (job.rarity === 'ultra' || job.tierRarity === 'ultra' || job.rarity === 'secret' || job.rarity === 'mythic') return 1.08;
  if (!job.skill && productionKeys >= 1) return 0.82;
  if (job.skill && productionKeys >= 2) return 0.95;
  return 1;
}

function heroSkill(hero) {
  return hero?.jobBase?.skill || hero?.skill || null;
}

function heroSkillProfile(hero) {
  // v1204 召喚軍團可達性：四靈神使技能文案含「結界」會被護盾判定先吃掉、
  // 秘法術士「召喚元素對所有怪物」會被召喚判定先吃掉，兩者都與定位相反。
  // 明確覆寫主角分支定位，讓召喚分支＋範圍同伴即可啟動召喚軍團，
  // 不必只靠秘密池蜜蜜公主（卡池召喚 profile 原僅 1 職）。
  if (hero?.job === 'summoner') return 'summon';
  if (hero?.job === 'mage') return 'aoe';
  const skill = heroSkill(hero);
  const attackType = hero?.jobBase?.attackType || hero?.attackType || '';
  const text = `${skill?.name || ''} ${skill?.desc || ''} ${attackType}`;
  if (/治癒|治療|癒|祝福光環|恢復|萬靈/.test(text)) return 'heal';
  if (/盾|守護|壁壘|結界|屏障|護幕|護盾|守備|護壁/.test(text)) return 'shield';
  if (/召喚|契約|精靈|軍團/.test(text)) return 'summon';
  if (/波動|所有|全體|群體|風暴|暴雪|潮汐|海域|星骸|星環|雷霆|雷獄|旋風|連砲|砲擊|領域|地震|大地|流星|彗星|星界/.test(text)) return 'aoe';
  return 'attack';
}

function healerConsistencyCheck() {
  const entries = JOBS.map(job => {
    const hero = { jobBase: job, job: job.id, skill: job.skill, attackType: job.attackType || '' };
    const profile = heroSkillProfile(hero);
    const heal = Number(job.combat?.heal || 0);
    return {
      id: job.id,
      name: job.name,
      type: job.type,
      rarity: job.rarity || job.tierRarity || '',
      profile,
      heal,
      healSkill: profile === 'heal',
      healStat: heal > 0
    };
  });
  const healSkillWithoutHealStat = entries.filter(entry => entry.healSkill && !entry.healStat);
  const healStatWithoutSkill = entries.filter(entry => entry.healStat && !entry.healSkill);
  return {
    total: entries.length,
    healSkillCount: entries.filter(entry => entry.healSkill).length,
    healStatCount: entries.filter(entry => entry.healStat).length,
    healSkillWithoutHealStat,
    healStatWithoutSkill,
    inconsistencies: healSkillWithoutHealStat,
    statOnlySupports: healStatWithoutSkill,
    entries
  };
}

function heroStats(hero) {
  const base = hero.jobBase.combat;
  const trait = COMBAT_TRAITS[hero.job] || COMBAT_TRAITS.farmer;
  const levelMult = 1 + (hero.level - 1) * 0.08;
  const stageMult = (1 + (hero.advanceStage || 0) * 0.12) * heroStarMult(hero) * (1 + (Number(hero.starRune) || 0) * 0.04) * heroAffectionMult(hero); // v1185 星紋+4%/階、v1206 好感度+1%/階（技能吃 atk/heal 同步成長）
  const draft = Boolean(hero.jobBase?.draft || hero.draft);
  const isFinalGuardian = !draft && (hero.type === 'final' || hero.jobBase.type === 'final');
  const guardianAssigned = isFinalGuardian && hero.assignment === 'defense';
  const roleRarityMult = (isFinalGuardian && !guardianAssigned ? 1 : hero.rarityMult) * combatRoleMult(hero);
  const guardianMult = guardianAssigned ? { hp: 1.15, atk: 1, def: 1.25, heal: 1 } : { hp: 1, atk: 1, def: 1, heal: 1 };
  const stats = {
    hp: Math.round(base.hp * roleRarityMult * levelMult * stageMult * guardianMult.hp),
    atk: Math.round(base.atk * roleRarityMult * levelMult * stageMult * guardianMult.atk),
    def: Math.round(base.def * roleRarityMult * levelMult * stageMult * guardianMult.def),
    heal: Math.round((base.heal || 0) * roleRarityMult * levelMult * stageMult * guardianMult.heal),
    crit: trait.crit,
    dodge: trait.dodge,
    critDmg: trait.critDmg,
    hit: trait.hit,
    guardianBonus: guardianAssigned,
    raceBonus: {},
    production: {}
  };
  state.equipment.filter(e => e.boundHero === hero.uid).forEach(e => {
    const refine = e.refine || 0;
    const sub = e.subStats || {};
    const qMult = EQUIP_QUALITY[e.quality]?.mult || 1;
    stats.atk += Math.round((e.baseStats.atk || 0) * qMult) + (sub.atk || 0) + (e.slot === 'weapon' ? refine * 2 : 0);
    stats.def += Math.round((e.baseStats.def || 0) * qMult) + (sub.def || 0) + ((e.slot === 'shield' || e.slot === 'armor') ? refine : 0);
    stats.hp += Math.round((e.baseStats.hp || 0) * qMult) + (sub.hp || 0) + (e.slot === 'armor' ? refine * 10 : 0) + (e.slot === 'shield' ? refine * 5 : 0);
    const refineTrait = refineTraitBonus(e.slot, refine);
    stats.heal += (e.baseStats.heal || 0) + (sub.heal || 0);
    stats.crit += (e.baseStats.crit || 0) + (sub.crit || 0) + refineTrait.crit;
    stats.dodge += (e.baseStats.dodge || 0) + (sub.dodge || 0) + refineTrait.dodge;
    stats.critDmg += (e.baseStats.critDmg || 0) + (sub.critDmg || 0);
    stats.hit += (e.baseStats.hit || 0) + (sub.hit || 0) + refineTrait.hit;
    Object.entries(e.baseStats.production || {}).forEach(([k, v]) => stats.production[k] = (stats.production[k] || 0) + Math.round(v * qMult));
    Object.entries(sub.production || {}).forEach(([k, v]) => stats.production[k] = (stats.production[k] || 0) + v);
    if (e.slot === 'trinket') {
      ['food', 'wood', 'stone', 'iron', 'dust'].forEach(k => stats.production[k] = (stats.production[k] || 0) + Math.floor(refine / 2));
    }
    e.slots.filter(Boolean).forEach(cardUid => {
      const card = cardById(cardUid);
      if (!card) return;
      const cardMult = 1 + (card.level - 1) * 0.25;
      stats.atk += Math.round((card.effects.atk || 0) * cardMult);
      stats.def += Math.round((card.effects.def || 0) * cardMult);
      stats.hp += Math.round((card.effects.hp || 0) * cardMult);
      stats.crit += Math.round((card.effects.crit || 0) * cardMult);
      stats.dodge += Math.round((card.effects.dodge || 0) * cardMult);
      stats.hit += Math.round((card.effects.hit || 0) * cardMult);
      stats.critDmg += Math.round((card.effects.critDmg || 0) * cardMult);
      if (card.effects.race) {
        stats.raceBonus[card.effects.race] = (stats.raceBonus[card.effects.race] || 0) + ((card.effects.raceDmg || 8) / 100) * cardMult;
      }
      Object.entries(card.effects.production || {}).forEach(([k, v]) => stats.production[k] = (stats.production[k] || 0) + Math.round(v * cardMult));
    });
  });
  activeSetBonuses(hero).forEach(bonus => {
    stats.atk += bonus.atk || 0;
    stats.def += bonus.def || 0;
    stats.hp += bonus.hp || 0;
    stats.heal += bonus.heal || 0;
    stats.critDmg += bonus.critDmg || 0;
    stats.crit += bonus.crit || 0;
    stats.dodge += bonus.dodge || 0;
    stats.hit += bonus.hit || 0;
    Object.entries(bonus.production || {}).forEach(([k, v]) => stats.production[k] = (stats.production[k] || 0) + v);
  });
  // v1189 詞條流派搭配：同流派2件以上啟動流派加成
  const affix = heroAffixStyleInfo(hero);
  if (affix.bonus) {
    stats.atk = Math.round(stats.atk * (1 + (affix.bonus.atkPct || 0)));
    stats.hp = Math.round(stats.hp * (1 + (affix.bonus.hpPct || 0)));
    stats.def = Math.round(stats.def * (1 + (affix.bonus.defPct || 0)));
    stats.heal = Math.round(stats.heal * (1 + (affix.bonus.healPct || 0)));
    stats.crit += affix.bonus.crit || 0;
    stats.dodge += affix.bonus.dodge || 0;
    stats.hit += affix.bonus.hit || 0;
  }
  stats.crit = clampTraitPct(stats.crit, 0, 40);
  stats.dodge = clampTraitPct(stats.dodge, 0, 25);
  stats.critDmg = Math.max(120, Math.min(250, Math.round(stats.critDmg)));
  stats.hit = clampTraitPct(stats.hit, 90, 100);
  Object.keys(stats.raceBonus).forEach(race => {
    stats.raceBonus[race] = Math.min(0.25, stats.raceBonus[race]);
  });
  return stats;
}

// ===== v1189 職業技能搭配＋裝備詞條流派 =====
const AFFIX_STYLES = {
  assault: { icon: '../assets/icons/styles/style-assault.webp', name: '攻擊流', hint: '攻擊、暴傷', bonus: { atkPct: 0.06 }, bonusText: '攻擊+6%' },
  crit: { icon: '../assets/icons/styles/style-crit.webp', name: '暴擊流', hint: '暴擊、暴傷', bonus: { crit: 6 }, bonusText: '暴擊+6%' },
  guard: { icon: '../assets/icons/styles/style-guard.webp', name: '生存流', hint: '防禦、血量、閃避', bonus: { hpPct: 0.08, defPct: 0.05 }, bonusText: '血量+8%、防禦+5%' },
  swift: { icon: '../assets/icons/styles/style-swift.webp', name: '速度流', hint: '閃避、命中、暴擊', bonus: { dodge: 5, hit: 3 }, bonusText: '閃避+5%、命中+3%' },
  mend: { icon: '../assets/icons/styles/style-mend.webp', name: '治療流', hint: '治療、血量、命中', bonus: { healPct: 0.15 }, bonusText: '治療+15%' },
  harvest: { icon: '../assets/icons/styles/style-harvest.webp', name: '生產流', hint: '資源產出', bonus: {}, bonusText: '生產詞條強化' }
};
function heroAffixStyleInfo(hero) {
  const counts = {};
  state.equipment.filter(e => e.boundHero === hero.uid && e.affixStyle && AFFIX_STYLES[e.affixStyle])
    .forEach(e => { counts[e.affixStyle] = (counts[e.affixStyle] || 0) + 1; });
  const top = Object.entries(counts).sort((a, b) => b[1] - a[1])[0] || null;
  if (!top) return { style: null, count: 0, bonus: null, text: '流派：未定（重鑄選流派，2件同流派啟動加成）' };
  const [style, count] = top;
  const active = count >= 2;
  return { style, count, bonus: active ? AFFIX_STYLES[style].bonus : null,
    text: `流派：${AFFIX_STYLES[style].name} ${count}件${active ? `（加成啟動：${AFFIX_STYLES[style].bonusText}）` : '（再1件啟動加成）'}` };
}
// v1190 技能搭配清單單一來源：5 組全列（已啟動/未啟動都看得到條件），
// 判定與顯示共用同一份，避免只見已啟動或提示只列部分。
const SKILL_COMBOS = [
  { id: 'trinity', name: '經典鐵三角', cond: '坦（嘲諷）1＋治療技1＋輸出（攻擊/範圍技）1', desc: '全隊血量+8%、防禦+8%', hpPct: 0.08, defPct: 0.08, test: c => c.taunt >= 1 && c.heal >= 1 && (c.attack + c.aoe) >= 1 },
  { id: 'dual-mage', name: '雙法爆發', cond: '範圍技2名', desc: '全隊攻擊+10%、暴擊+5%', atkPct: 0.10, crit: 5, test: c => c.aoe >= 2 },
  { id: 'aegis', name: '守護結界', cond: '護盾技1＋治療技1', desc: '全隊防禦+10%、治療+15%', defPct: 0.10, healPct: 0.15, test: c => c.shield >= 1 && c.heal >= 1 },
  { id: 'legion', name: '召喚軍團', cond: '召喚技1＋範圍技1', desc: '全隊攻擊+6%、血量+6%', atkPct: 0.06, hpPct: 0.06, test: c => c.summon >= 1 && c.aoe >= 1 },
  { id: 'gale-combo', name: '疾風連擊', cond: '攻擊技3名', desc: '全隊攻擊+5%、暴擊+8%', atkPct: 0.05, crit: 8, test: c => c.attack >= 3 }
];
function squadComboCounts(heroes) {
  const list = (heroes || []).filter(Boolean);
  const profiles = list.map(h => heroSkillProfile(h));
  return {
    taunt: list.filter(h => defenderTaunting({ ...h, assignment: 'defense' })).length,
    heal: profiles.filter(p => p === 'heal').length,
    shield: profiles.filter(p => p === 'shield').length,
    aoe: profiles.filter(p => p === 'aoe').length,
    attack: profiles.filter(p => p === 'attack').length,
    summon: profiles.filter(p => p === 'summon').length
  };
}
function squadComboInfo(heroes) {
  const counts = squadComboCounts(heroes);
  const combos = SKILL_COMBOS.filter(c => c.test(counts));
  const total = { atkPct: 0, hpPct: 0, defPct: 0, healPct: 0, crit: 0 };
  combos.forEach(c => Object.keys(total).forEach(k => { total[k] += c[k] || 0; }));
  return { combos, total, counts, text: combos.length ? `技能搭配：${combos.map(c => `${c.name}（${c.desc}）`).join('；')}` : '技能搭配：未啟動（5 組條件見技能搭配清單）' };
}
function comboCatalogHtml(heroes) {
  const info = squadComboInfo(heroes);
  const activeIds = new Set(info.combos.map(c => c.id));
  const rows = SKILL_COMBOS.map(c => {
    const on = activeIds.has(c.id);
    return `<div class="set-row${on ? ' is-live' : ''}" data-combo-id="${c.id}"><span class="set-name">${c.name}<em>${on ? '已啟動' : '未啟動'}｜條件：${c.cond}</em></span><span class="set-tier${on ? ' is-active' : ''}">${c.desc}</span></div>`;
  }).join('');
  return `<div class="set-board combo-board"><div class="set-head">技能搭配清單（5 組）<span class="set-sub">遠征隊目前啟動 ${info.combos.length}/5 組｜可疊加</span></div>${rows}</div>`;
}
function applySquadCombo(snaps, heroes) {
  const info = squadComboInfo(heroes);
  if (!info.combos.length) return info;
  snaps.forEach(snap => {
    snap.atk = Math.round(snap.atk * (1 + info.total.atkPct));
    snap.maxHp = Math.round(snap.maxHp * (1 + info.total.hpPct));
    snap.hp = snap.maxHp;
    snap.def = Math.round((snap.def || 0) * (1 + info.total.defPct));
    snap.heal = Math.round((snap.heal || 0) * (1 + info.total.healPct));
    snap.crit = Math.min(40, (snap.crit || 0) + info.total.crit);
  });
  return info;
}

function activeSetBonuses(hero) {
  const equipped = state.equipment.filter(e => e.boundHero === hero.uid && e.set && EQUIP_SETS[e.set]);
  const counts = {}; Object.keys(EQUIP_SETS).forEach(setId => { const c = wornSetCount(hero.uid, setId); if (c) counts[setId] = c; });
  const active = [];
  Object.entries(counts).forEach(([setId, count]) => {
    const set = EQUIP_SETS[setId];
    // v710：原本寫死 [2, 3]，4/5 件套的加成永遠不會生效（湊滿 4 件卻只算 3 件）。
    Object.keys(set.bonus).map(Number).sort((a, b) => a - b).forEach(tier => {
      if (count >= tier) active.push({ setId, tier, ...set.bonus[tier] });
    });
  });
  return active;
}

// v715：4／5 件套不只是一堆屬性，給一個被動技能（在 RO 戰鬥 iframe 內執行）。
// 只加「效果」，不動命中／閃避／暴擊／傷害公式本體。
// v1190 need 為套裝技能啟動件數單一來源：判定/面板/圖鑑/裝備卡共用，
// 修裂星面板寫死 4 件、實際判定 5 件的標示不一致。
const SET_SKILLS = {
  'verdant-aegis': { setId: 'verdant', need: 4, name: '森語・溢療成盾', desc: '治療溢出轉成護盾（上限 25% 最大生命）' },
  'iron-bastion': { setId: 'ironguard', need: 5, name: '鐵衛・不動壁壘', desc: '每 6 秒獲得 3 秒 6% 減傷' },
  'arcane-echo': { setId: 'arcane', need: 5, name: '秘術・魔爆迴響', desc: '暴擊時追加 30% 攻擊力真傷' },
  'gale-tempo': { setId: 'gale', need: 4, name: '疾風・追風節奏', desc: '擊殺後 4 秒攻速 +20%' },
  'harvest-regen': { setId: 'harvest', need: 4, name: '豐饒・大地回春', desc: '戰鬥中每 10 秒回復 3% 最大生命' },
  'riftstar-critheal': { setId: 'riftstar', need: 5, name: '裂星・暴擊星療', desc: '暴擊時回復 2% 最大生命' }
};

function setSkillOf(hero) {
  if (!hero) return [];
  const tiers = {};
  activeSetBonuses(hero).forEach(bonus => {
    tiers[bonus.setId] = Math.max(tiers[bonus.setId] || 0, bonus.tier);
  });
  return Object.entries(SET_SKILLS)
    .filter(([, skill]) => (tiers[skill.setId] || 0) >= skill.need)
    .map(([id]) => id);
}

function setSkillText(hero) {
  return setSkillOf(hero).map(id => SET_SKILLS[id] ? `${SET_SKILLS[id].name}：${SET_SKILLS[id].desc}` : '').filter(Boolean).join('；');
}
function setEffectTextForSet(setId) {
  const skill = Object.values(SET_SKILLS).find(s => s.setId === setId);
  return skill ? `套裝特效「${skill.name}」（${EQUIP_SETS[setId].name} ${skill.need} 件啟動）：${skill.desc}` : '';
}

function equippedSetSummary(hero) {
  const equipped = state.equipment.filter(e => e.boundHero === hero.uid && e.set && EQUIP_SETS[e.set]);
  const counts = {}; Object.keys(EQUIP_SETS).forEach(setId => { const c = wornSetCount(hero.uid, setId); if (c) counts[setId] = c; });
  return Object.entries(counts).map(([setId, count]) => {
    const set = EQUIP_SETS[setId];
    const tiers = Object.keys(set.bonus).map(Number).sort((a, b) => a - b);
    const nextTier = tiers.find(tier => count < tier);
    return `${set.name} ${count}/${set.pieces.length} 件${nextTier ? `（差 ${nextTier - count} 件啟動 ${nextTier} 件共鳴）` : '（共鳴全開）'}`;
  }).join('；') || '無套裝';
}

// v887：套裝專屬面板。以前只有一行摘要，玩家看不出「穿幾件、哪階已啟動、
// 下一階差幾件、缺哪個部件」。這裡逐套列出件數、每階效果與啟動狀態、
// 已穿／未穿／未擁有的部件，套裝技能門檻也標出來。
function heroSetPanelHtml(hero) {
  const equipped = state.equipment.filter(e => Number(e.boundHero) === Number(hero.uid) && e.set && EQUIP_SETS[e.set]);
  const counts = {}; Object.keys(EQUIP_SETS).forEach(setId => { const c = wornSetCount(hero.uid, setId); if (c) counts[setId] = c; });
  const relevant = Object.entries(EQUIP_SETS).filter(([setId]) => counts[setId]
    || state.equipment.some(e => e.set === setId));
  if (!relevant.length) {
    return `<section class="ro-set-panel"><h3>套裝共鳴</h3><p class="muted">尚無套裝</p></section>`;
  }
  const rows = relevant.map(([setId, set]) => {
    const count = counts[setId] || 0;
    const tiers = Object.keys(set.bonus).map(Number).sort((a, b) => a - b);
    const tierRows = tiers.map(tier => {
      const active = count >= tier;
      return `<li class="${active ? 'is-active' : ''}">${active ? '已啟動' : '未啟動'} ${tier} 件｜${set.bonus[tier].desc.replace(/^\d+ 件：/,'').split('、').map(x=>`<span class="set-bonus-part">${x}</span>`).join('')}${active ? '' : `（還差 ${tier - count} 件）`}</li>`;
    }).join('');
    const pieceRows = set.pieces.map(templateId => {
      const template = EQUIPMENT_POOL.find(e => e.id === templateId);
      const worn = equipped.some(e => e.templateId === templateId);
      const owned = state.equipment.some(e => e.templateId === templateId);
      const stateText = worn ? '已穿' : owned ? '在庫未穿' : '未擁有（工坊鍛造）';
      return `<span class="set-piece${worn ? ' is-worn' : owned ? ' is-owned' : ''}">${template ? template.name : templateId}・${stateText}</span>`;
    }).join('');
    const skillId = Object.keys(SET_SKILLS).find(id => SET_SKILLS[id].setId === setId);
    const skillNeed = skillId ? SET_SKILLS[skillId].need : 0;
    const skillLine = skillId
      ? `<p class="set-skill-line">${count >= skillNeed ? '已啟動' : '未啟動'} 套裝技能 ${skillNeed} 件｜${SET_SKILLS[skillId].name}｜${SET_SKILLS[skillId].desc}</p>`
      : '';
    return `<div class="hero-set-row"><div class="hero-set-head"><b>${set.name}</b></div><ul class="hero-set-tiers">${tierRows}</ul>${skillLine}<div class="set-pieces">${pieceRows}</div></div>`;
  }).join('');
  const setSummary=relevant.map(([setId,set])=>`${set.name} 已穿 ${counts[setId]||0}/${set.pieces.length} 件`).join('｜'); return `<section class="ro-set-panel"><h3>套裝共鳴</h3><p class="set-sub">${setSummary}</p><details class="set-desc"><summary>說明</summary>${rows}</details></section>`;
}

// v1191：套裝件數預覽只算目標角色實際已穿的不同部件（上限=套裝總件數）。
// 原本 equipmentRecommendation 把全庫存同套裝件數（含重複/未穿/他人穿）
// 當已穿件數，庫存 27 件裂星裝顯示成「27/5 件」。
function wornSetCount(heroUid, setId) {
  const set = EQUIP_SETS[setId];
  if (!set || heroUid == null) return 0;
  const worn = new Set(state.equipment
    .filter(e => Number(e.boundHero) === Number(heroUid) && e.set === setId && set.pieces.includes(e.templateId))
    .map(e => e.templateId));
  return Math.min(worn.size, set.pieces.length);
}

function equipmentRecommendation(eq) {
  const owner = eq.boundHero ? heroById(eq.boundHero) : null;
  const setPieces = eq.set ? state.equipment.filter(item => item.set === eq.set) : [];
  const setInfo = eq.set && EQUIP_SETS[eq.set] ? EQUIP_SETS[eq.set] : null;
  const looseCards = state.socketCards.filter(card => !card.boundEquip && card.slot === eq.slot);
  const emptySlots = (eq.slots || []).filter(slot => !slot).length;
  const injured = new Set(state.roster.filter(hero => hero.injured).map(hero => hero.uid));
  let recommendHero = null;
  if (!owner) {
    const setOwnerId = setPieces.find(item => item.boundHero && item.uid !== eq.uid)?.boundHero;
    const candidates = state.roster.filter(hero => !injured.has(hero.uid));
    recommendHero = heroById(setOwnerId) || candidates.find(hero => hero.uid === state.selectedHero) || candidates.find(hero => defaultPosition(hero.job) === 'front') || candidates[0] || null;
  }
  const roleHint = eq.slot === 'shield' || eq.slot === 'armor'
    ? '偏前排防守'
    : eq.slot === 'weapon' || eq.slot === 'accessory'
      ? '偏輸出強化'
      : eq.slot === 'headgear' || eq.slot === 'boots'
        ? '偏支援生產'
        : '綜合配件';
  const targetHero = owner || recommendHero;
  const setCount = setInfo ? wornSetCount(targetHero?.uid, eq.set) : 0;
  const nextTier = setInfo ? Object.keys(setInfo.bonus).map(Number).sort((a, b) => a - b).find(tier => setCount < tier) : null;
  const setText = setInfo
    ? `套裝已穿 ${setCount}/${setInfo.pieces.length} 件${nextTier ? `｜還差 ${nextTier - setCount} 件啟動 ${nextTier} 件共鳴` : '｜共鳴件數已達'}`
    : '一般裝備，無套裝共鳴';
  const cardText = emptySlots > 0 && looseCards.length
    ? `相容未鑲卡 ${looseCards.length} 張`
    : emptySlots > 0
      ? '尚無相容未鑲卡'
      : '已滿鑲嵌孔';
  const ownerText = owner
    ? `配置：${owner.name}｜${roleHint}｜${setText}｜${cardText}`
    : `配置建議：${recommendHero ? recommendHero.name : '尚無同伴'}｜${roleHint}｜${setText}｜${cardText}`;
  return { owner: owner?.uid ?? null, recommendHero: recommendHero?.uid ?? null, setCount, nextTier: nextTier ?? null, looseCardCount: looseCards.length, emptySlots, roleHint, setId: eq.set || null, text: ownerText };
}

function socketCardRecommendation(card) {
  const bound = card.boundEquip ? equipById(card.boundEquip) : null;
  const compatible = bound
    ? []
    : state.equipment.filter(eq => eq.slot === card.slot && (eq.slots || []).some(slot => !slot));
  const recommendEquip = compatible[0] || null;
  const duplicateCount = state.socketCards.filter(item => item.id === card.id).length;
  const text = bound
    ? `卡片配置：${bound.name}｜${slotName(card.slot)}｜同型卡片 ×${duplicateCount}`
    : recommendEquip
      ? `卡片建議：${recommendEquip.name}｜${slotName(card.slot)}｜相容空裝備 ${compatible.length} 件｜同型卡片 ×${duplicateCount}`
      : `卡片建議：尚無相容空孔裝備｜${slotName(card.slot)}｜同型卡片 ×${duplicateCount}`;
  return { bound: bound?.uid ?? null, recommendEquip: recommendEquip?.uid ?? null, compatibleCount: compatible.length, duplicateCount, text };
}

function loadoutReadiness() {
  const looseCards = state.socketCards.filter(card => !card.boundEquip);
  const compatibleLoose = looseCards.filter(card => state.equipment.some(eq => eq.slot === card.slot && (eq.slots || []).some(slot => !slot)));
  const equippedEmptySocket = state.equipment.filter(eq => eq.boundHero && (eq.slots || []).some(slot => !slot)).length;
  const incompleteSets = Object.entries(EQUIP_SETS).map(([setId, set]) => {
    const owned = set.pieces.filter(id => state.equipment.some(eq => eq.templateId === id)).length;
    const count = Math.max(0, ...state.roster.map(h => wornSetCount(h.uid, setId)), 0);
    return { setId, name: set.name, count, owned, total: set.pieces.length, ready: count >= 2 };
  }).filter(item => item.owned > 0 && !item.ready);
  const setText = incompleteSets.length
    ? incompleteSets.map(item => `${item.name} 已穿 ${item.count}/${item.total} 件未達 2 件共鳴`).join('；')
    : '已有套裝皆達 2 件共鳴或尚無套裝';
  const text = `配置預覽：未鑲卡 ${looseCards.length} 張（可安置 ${compatibleLoose.length}）｜已裝備仍有空孔 ${equippedEmptySocket} 件｜${setText}`;
  return { looseCardCount: looseCards.length, compatibleLooseCount: compatibleLoose.length, equippedEmptySocket, incompleteSets, text };
}

function squadLoadoutPreview() {
  const inspect = (hero, assignmentLabel) => {
    const equipped = state.equipment.filter(eq => eq.boundHero === hero.uid);
    const hasSlot = slot => equipped.some(eq => eq.slot === slot);
    const emptySocketCount = equipped.reduce((sum, eq) => sum + (eq.slots || []).filter(slot => !slot).length, 0);
    const cards = equipped.flatMap(eq => (eq.slots || []).filter(Boolean).map(uid => cardById(uid))).filter(Boolean);
    const activeSets = activeSetBonuses(hero);
    const role = defenderRole(hero);
    const position = hero.position || defaultPosition(hero.job);
    const taunting = defenderTaunting(hero);
    const stats = hero.jobBase ? heroStats(hero) : { hp: '—', atk: '—', def: '—', crit: '—', dodge: '—', hit: '—' }; // 其他槽位 raw 資料無 jobBase
    const power = combatPower(hero);
    const criticalMissing = [];
    if (role === 'combat' && !hasSlot('weapon')) criticalMissing.push('武器');
    if (!hasSlot('armor')) criticalMissing.push('護甲');
    if ((position === 'front' || taunting) && role === 'combat' && !hasSlot('shield')) criticalMissing.push('盾牌');
    const warnings = [];
    if (criticalMissing.length) warnings.push(`缺少${criticalMissing.join('、')}`);
    if (emptySocketCount > 0) warnings.push(`${emptySocketCount} 個裝備孔仍未鑲卡`);
    if (!activeSets.length && equipped.some(eq => eq.set)) warnings.push('身上套裝尚未湊成共鳴');
    return {
      uid: hero.uid,
      name: hero.name,
      assignment: assignmentLabel,
      role,
      position,
      taunting,
      healer: (stats.heal || 0) > 0,
      power,
      equipmentCount: equipped.length,
      criticalMissing,
      emptySocketCount,
      cardCount: cards.length,
      avgCardLevel: cards.length ? Math.round(cards.reduce((sum, card) => sum + card.level, 0) / cards.length) : 0,
      activeSetCount: activeSets.length,
      warnings,
      ready: criticalMissing.length === 0
    };
  };
  const defense = defenders().map(hero => inspect(hero, '守城'));
  const world = worldDefenders().map(hero => inspect(hero, '遠征'));
  const units = [...defense, ...world];
  const missingWeapon = units.filter(unit => unit.criticalMissing.includes('武器')).length;
  const missingArmor = units.filter(unit => unit.criticalMissing.includes('護甲')).length;
  const missingShield = units.filter(unit => unit.criticalMissing.includes('盾牌')).length;
  const emptySocketCount = units.reduce((sum, unit) => sum + unit.emptySocketCount, 0);
  const underEquipped = units.filter(unit => !unit.ready).length;
  const recommendations = [];
  if (missingWeapon) recommendations.push(`先為 ${missingWeapon} 名戰鬥同伴補上武器`);
  if (missingArmor) recommendations.push(`為 ${missingArmor} 名同伴補齊護甲，降低入夜或遠征承傷`);
  if (missingShield) recommendations.push(`前排嘲諷單位應優先裝備盾牌`);
  if (emptySocketCount) recommendations.push('把未鑲卡的裝備孔補上相容卡片，不要貿然出售未綁定卡片');
  if (!units.length) recommendations.push('目前尚無守城或遠征編制，配置前可先從武器與護甲開始盤點');
  const text = `編制裝備預覽：守城 ${defense.length} 人｜遠征 ${world.length} 人｜未備齊 ${underEquipped} 人｜缺武器 ${missingWeapon}、缺護甲 ${missingArmor}、前排缺盾 ${missingShield}｜未鑲孔 ${emptySocketCount}${units.length && !underEquipped ? '｜編制裝備大致齊全' : ''}`;
  return { defense, world, units, missingWeapon, missingArmor, missingShield, emptySocketCount, underEquipped, recommendations, text };
}

function combatCoveragePreview() {
  const zone = currentZone();
  const inspect = (hero, assignmentLabel) => {
    const position = hero.position || defaultPosition(hero.job);
    const stats = heroStats(hero);
    const attackType = hero.attackType || hero.jobBase?.attackType || '';
    const statusType = statusTypeForAttack({ attackType });
    const status = statusType ? { type: statusType, label: STATUS_DEFS[statusType].label, kind: STATUS_DEFS[statusType].kind } : null;
    const races = Object.keys(stats.raceBonus || {});
    const counter = zone.boss.weakness.includes(attackType);
    const taunting = defenderTaunting(hero);
    const healer = (stats.heal || 0) > 0;
    return {
      uid: hero.uid,
      name: hero.name,
      assignment: assignmentLabel,
      role: defenderRole(hero),
      attackType,
      attackTypeLabel: attackTypeLabel(attackType),
      status,
      races,
      counter,
      taunting,
      healer,
      power: combatPower(hero)
    };
  };
  const defense = defenders().map(hero => inspect(hero, '守城'));
  const world = worldDefenders().map(hero => inspect(hero, '遠征'));
  const units = [...defense, ...world];
  const statusTypes = [...new Set(units.map(unit => unit.status?.type).filter(Boolean))];
  const statusLabels = statusTypes.map(type => STATUS_DEFS[type]?.label || type);
  const races = [...new Set(units.flatMap(unit => unit.races))];
  const counterCount = world.filter(unit => unit.counter).length;
  const tauntCount = units.filter(unit => unit.taunting).length;
  const healCount = units.filter(unit => unit.healer).length;
  const risks = [];
  if (world.length && counterCount === 0) risks.push('遠征隊尚未對應目前首領弱點屬性');
  if (world.length && statusTypes.length === 0) risks.push('遠征隊基礎攻擊無法附帶中毒、灼燒、弱化或緩速');
  if (units.length && races.length === 0) risks.push('尚未配置針對特定種族增傷的卡片');
  if (defense.length && tauntCount === 0) risks.push('守城隊缺少前排嘲諷');
  if (defense.length && healCount === 0) risks.push('守城隊缺少治療來源');
  const recommendations = [];
  if (world.length && counterCount === 0) recommendations.push('查看首領弱點，安排對應攻擊屬性的同伴或卡片');
  if (world.length && statusTypes.length === 0) recommendations.push('可考慮毒素、火焰、暗影、冰霜或水流屬性同伴，以附帶狀態壓制');
  if (races.length === 0) recommendations.push('依常見怪物種族補上種族增傷卡片');
  if (!units.length) recommendations.push('目前尚無守城或遠征編制，先完成編制後再檢查戰術覆蓋');
  const text = `戰術覆蓋預覽：守城 ${defense.length} 人｜遠征 ${world.length} 人｜弱點克制 ${counterCount}｜前排 ${tauntCount}｜治療 ${healCount}｜狀態來源 ${statusLabels.length ? statusLabels.join('、') : '無'}｜種族加成 ${races.length ? races.join('、') : '無'}`;
  return { zone: zone.id, defense, world, units, statusTypes, statusLabels, races, counterCount, tauntCount, healCount, risks, recommendations, text };
}

function recoveryReadinessPreview() {
  const injured = state.roster.filter(hero => hero.injured);
  const available = state.roster.filter(hero => !hero.injured);
  const healers = available.filter(hero => heroSkillProfile(hero) === 'heal');
  const healStatOnly = available.filter(hero => (heroStats(hero).heal || 0) > 0 && heroSkillProfile(hero) !== 'heal');
  const assignedHealers = [...defenders(), ...worldDefenders()].filter(hero => heroSkillProfile(hero) === 'heal');
  const potionRecipe = RECIPES.find(recipe => recipe.id === 'potion') || EQUIP_CRAFT.find(recipe => recipe.id === 'potion');
  const potionCost = potionRecipe ? recipeCostState(potionRecipe.cost) : resourceCostState({});
  const healersByAssignment = healers.map(hero => ({
    uid: hero.uid,
    name: hero.name,
    assignment: hero.assignment || 'idle',
    heal: heroStats(hero).heal || 0,
    skillProfile: heroSkillProfile(hero)
  }));
  const risks = [];
  if (injured.length && (state.potions?.hp || 0) <= 0 && assignedHealers.length === 0) risks.push('已有同伴受傷，但現役編制沒有治療技能同伴且沒有治療藥水');
  if ((state.potions?.hp || 0) <= 0 && !potionCost.enough) risks.push('治療藥水不足，且目前材料無法調配治療藥水');
  if (available.length < 2) risks.push('可戰鬥同伴不足，受傷後補位空間有限');
  if (assignedHealers.length === 0 && healers.length > 0) risks.push('有治療技能同伴但尚未排入守城或遠征編制');
  if (healStatOnly.length > 0) risks.push('有同伴具備治療數值但主技能不是治療，不應視為穩定補師');
  const recommendations = [];
  if (injured.length && assignedHealers.length === 0 && (state.potions?.hp || 0) <= 0) recommendations.push('出戰前補上治療技能同伴或保留治療藥水');
  if ((state.potions?.hp || 0) <= 0 && potionCost.enough) recommendations.push('材料足夠時可調配治療藥水');
  if (assignedHealers.length === 0 && healers.length > 0) recommendations.push('將治療技能同伴納入現役編制，減少連戰耗損');
  if (healStatOnly.length > 0) recommendations.push('實戰補血優先看治療技能與藥水，不要只看治療數值');
  if (!risks.length) recommendations.push('目前恢復資源與治療來源大致足夠');
  const text = `恢復預覽：受傷 ${injured.length}｜可用紅藥 ${state.potions?.hp || 0}、藍藥 ${state.potions?.sp || 0}｜現役治療技能 ${assignedHealers.length}｜備用治療技能 ${healers.length}｜治療數值但非治療技 ${healStatOnly.length}｜藥水配方${potionCost.enough ? '材料足夠' : '材料不足'}${risks.length ? `｜風險：${risks.join('、')}` : '｜續戰大致穩定'}`;
  return { injuredCount: injured.length, injuredNames: injured.map(hero => hero.name), availableCount: available.length, healerCount: healers.length, assignedHealerCount: assignedHealers.length, healStatOnlyCount: healStatOnly.length, healers: healersByAssignment, potionHp: state.potions?.hp || 0, potionSp: state.potions?.sp || 0, potionCost, risks, recommendations, text };
}

function assignmentIntegrityPreview() {
  const buildingIds = Object.keys(state.buildings || {});
  const validAssignments = new Set(['idle', 'defense', 'world', 'outpost', ...buildingIds]);
  const unknownAssignments = [];
  const heroBuildingMismatches = [];
  const injuredAssigned = [];
  state.roster.forEach(hero => {
    if (!validAssignments.has(hero.assignment)) unknownAssignments.push({ uid: hero.uid, name: hero.name, assignment: hero.assignment });
    const building = state.buildings?.[hero.assignment];
    if (building && building.worker !== hero.uid) heroBuildingMismatches.push({ uid: hero.uid, name: hero.name, assignment: hero.assignment, reason: '同伴指派到生產建築，但建築工人欄位不是該同伴' });
    if (building && hero.assignment !== 'idle' && hero.injured) injuredAssigned.push({ uid: hero.uid, name: hero.name, assignment: hero.assignment });
    if ((hero.assignment === 'defense' || hero.assignment === 'world' || hero.assignment === 'outpost') && hero.injured) injuredAssigned.push({ uid: hero.uid, name: hero.name, assignment: hero.assignment });
  });
  const workerMismatches = [];
  const workerUids = new Set();
  Object.entries(state.buildings || {}).forEach(([buildingId, building]) => {
    if (!building.worker) return;
    const hero = heroById(building.worker);
    if (!hero) workerMismatches.push({ buildingId, workerUid: building.worker, reason: '建築工人引用的同伴不存在' });
    else if (hero.assignment !== buildingId) workerMismatches.push({ buildingId, workerUid: building.worker, reason: '建築工人存在，但同伴指派欄位不是該建築' });
    if (workerUids.has(building.worker)) workerMismatches.push({ buildingId, workerUid: building.worker, reason: '同一名同伴被多座生產建築重複指派' });
    workerUids.add(building.worker);
  });
  Object.entries(state.outposts || {}).forEach(([zoneId, record]) => {
    if (!record?.worker) return;
    const hero = heroById(record.worker);
    if (!hero) workerMismatches.push({ buildingId: `outpost:${zoneId}`, workerUid: record.worker, reason: '採集駐點引用的同伴不存在' });
    else if (hero.assignment !== 'outpost' || outpostZoneOfHero(hero) !== zoneId) workerMismatches.push({ buildingId: `outpost:${zoneId}`, workerUid: record.worker, reason: '採集駐點存在，但同伴指派欄位不是該採集點' });
    if (workerUids.has(record.worker)) workerMismatches.push({ buildingId: `outpost:${zoneId}`, workerUid: record.worker, reason: '同一名同伴被多處生產或駐點重複指派' });
    workerUids.add(record.worker);
  });
  const conflicts = [...unknownAssignments, ...heroBuildingMismatches, ...workerMismatches, ...injuredAssigned];
  const recommendations = [];
  if (unknownAssignments.length) recommendations.push('檢查同伴指派欄位是否為遺留的未知編制');
  if (heroBuildingMismatches.length || workerMismatches.length) recommendations.push('重新指派生產建築工人，讓同伴指派與建築工人欄位一致');
  if (injuredAssigned.length) recommendations.push('受傷同伴先保留為備用，避免列入守城、遠征或生產編制');
  if (!conflicts.length) recommendations.push('目前同伴指派與建築工人引用一致');
  const text = `指派一致性檢查：同伴 ${state.roster.length}｜守城 ${defenders().length}｜遠征 ${worldDefenders().length}｜生產工人 ${workerUids.size}｜衝突 ${conflicts.length}${conflicts.length ? `｜${unknownAssignments.length ? `未知指派 ${unknownAssignments.length}` : ''}${workerMismatches.length ? `、工人失配 ${workerMismatches.length}` : ''}${injuredAssigned.length ? `、受傷仍編制 ${injuredAssigned.length}` : ''}` : '｜指派一致'}`;
  return { unknownAssignments, heroBuildingMismatches, workerMismatches, injuredAssigned, conflictCount: conflicts.length, workerCount: workerUids.size, recommendations, text };
}
function repairAssignmentIntegrity() {
  // v1168 一鍵修復：以同伴指派欄位為準重建建築工人欄位，清除失效引用與受傷編制
  const buildingIds = Object.keys(state.buildings || {});
  const valid = new Set(['idle', 'defense', 'world', 'outpost', ...buildingIds]);
  let fixed = 0;
  state.roster.forEach(hero => {
    if (!valid.has(hero.assignment)) { hero.assignment = 'idle'; fixed += 1; }
    if (hero.injured && hero.assignment !== 'idle') { hero.assignment = 'idle'; fixed += 1; }
  });
  Object.entries(state.buildings || {}).forEach(([id, b]) => {
    const worker = state.roster.find(h => h.assignment === id && !h.injured);
    if ((b.worker || null) !== (worker?.uid || null)) { b.worker = worker?.uid || null; fixed += 1; }
  });
  Object.entries(state.outposts || {}).forEach(([zoneId, record]) => {
    if (record?.worker && !state.roster.some(h => h.uid === record.worker && h.assignment === 'outpost')) { record.worker = null; fixed += 1; }
  });
  addLog(fixed ? `指派一致性已修復 ${fixed} 處。` : '指派一致性沒有需要修復的地方。');
  afterChange(); refreshRelatedModal();
}

function productionOf(hero, resource) {
  const stats = heroStats(hero);
  const levelMult = 1 + (hero.level - 1) * 0.08;
  const base = hero.jobBase.production[resource] || 0;
  return Math.max(0, Math.round(base * hero.rarityMult * heroStarMult(hero) * levelMult + (stats.production[resource] || 0)));
}

// 派班要看「這個人生產的東西對不對口」：鍛造師站農田只有基礎值，
// 實測一鍵派班把鍛造師派去種田，產量和戰鬥型差不多。2=對口生產職、1=生產職但不同資源、0=非生產職。
// v1169：生產加成全遊戲同一口徑（召喚池/召喚結果/同伴卡/詳情/指派預估都用 productionOf）。
function productionBonusText(hero) {
  if (!hero) return '無生產加成';
  const keys = [...new Set([...Object.keys(hero.jobBase?.production || {}), ...Object.keys(heroStats(hero).production || {})])];
  const parts = keys.map(k => resourceText(k, productionOf(hero, k), '+'));
  return parts.length ? parts.join('、') : '無生產加成';
}
function productionFitScore(hero, buildingId) {
  const def = BUILDINGS[buildingId];
  if (!hero) return -1;
  if (!def || !def.resource) return isHomeSupportJob(hero.job) ? 2 : 0;
  if (productionOf(hero, def.resource) > 0) return 2;
  return isHomeSupportJob(hero.job) ? 1 : 0;
}

function productionDisplay(hero, resource) {
  const prod = productionOf(hero, resource);
  if (prod > 0) return resourceText(resource, prod);
  if (hero?.isPlayer) return '見習協助 1';
  return resourceText(resource, 0);
}

function workerTickEstimate(buildingId, hero) {
  const bd = BUILDINGS[buildingId];
  const level = state.buildings[buildingId]?.level || 1;
  const prod = hero ? productionOf(hero, bd.resource) : 0;
  const amount = hero
    ? Math.max(1, Math.round(Math.max(1, Math.round((bd.base + level) * 0.35 + prod * (1 + level * 0.12))) * productionMultFor(buildingId)))
    : 0;
  return {
    prod,
    amount,
    text: hero
      ? `生產加成 ${productionBonusText(hero)}；預估 ${resourceText(bd.resource, amount)}/tick`
      : '空閒：本輪不生產'
  };
}

// 建築卡片的「生產 X/tick」要和預估同一個算法，否則會出現「0/tick」但預估 1/tick 的矛盾。
function buildingWorkerTickText(buildingId, hero) {
  if (!hero) return '空閒：本輪不生產';
  const bd = BUILDINGS[buildingId];
  const est = workerTickEstimate(buildingId, hero);
  return resourceText(bd.resource, est.amount);
}

// v1359 守軍追趕（里程碑定案）：落後遠征平均 8 級才觸發、倍率封頂 2 倍、
// 上限最低同伴（不含主角）等級、只放大現行 nightExp/pityExp 不新增固定筆。
function defenderCatchupExp(h, base) {
  if (!h || h.isPlayer) return base;
  const world = (state.roster || []).filter(x => x.assignment === 'world');
  if (!world.length) return base;
  const avg = world.reduce((s, x) => s + (Number(x.level) || 1), 0) / world.length;
  if (avg - (Number(h.level) || 1) < 8) return base;
  const companions = world.filter(x => !x.isPlayer);
  if (!companions.length) return base;
  const cap = Math.min(...companions.map(x => Number(x.level) || 1));
  if ((Number(h.level) || 1) >= cap) return base;
  let need = -(Number(h.exp) || 0);
  for (let lv = Number(h.level) || 1; lv < cap; lv++) need += expNextThreshold(lv);
  const lag = avg - (Number(h.level) || 1);
  const mult = lag >= 15 ? 3 : 2;
  const effBase = lag >= 15 ? Math.max(base, Math.round(avg * 20 * 0.10)) : base;
  return Math.max(base, Math.min(effBase * mult, need));
}

function gainExp(hero, amount) {
  if (!hero || !Number.isFinite(Number(amount))) return;
  if ((Number(hero.level) || 1) >= MAX_LEVEL) { hero.level = MAX_LEVEL; hero.exp = 0; return; } // v1185 上限 Lv.150
  hero.exp = (Number(hero.exp) || 0) + Math.max(0, Math.round(Number(amount))); // v1176 EXP 只進本人、擋 NaN 串號
  let threshold = expNextThreshold(hero);
  while (hero.exp >= threshold && hero.level < MAX_LEVEL) {
    hero.exp -= threshold;
    hero.level += 1;
    threshold = expNextThreshold(hero);
    addLog(`${hero.name} 升到 ${hero.level} 級！`);
  }
  if (hero.level >= MAX_LEVEL) { hero.level = MAX_LEVEL; hero.exp = 0; }
}

function stageInfo(hero) {
  const stages = hero.jobBase.stages || [];
  const stage = Math.min(hero.advanceStage || 0, Math.max(0, stages.length - 1));
  const next = stage + 1;
  const branchLocked = hero.isPlayer && hero.job === 'traveler';
  return {
    stages,
    stage,
    next,
    levels: ADV_STAGE_LEVELS,
    canPromote: (hero.type === 'hero' || hero.isPlayer) && stage < 4 && (branchLocked || next < stages.length), // v1176 四轉滿階晉升鈕不再可點
    nextLevel: branchLocked ? ADV_STAGE_LEVELS[1] || 8 : ADV_STAGE_LEVELS[next] || 0,
    currentName: stages[stage]?.name || hero.name,
    // 實機提示寫成「下一轉『選擇轉職分支』還差 Lv.8」：把選單標題當成職業名，玩家看不懂。
    nextName: branchLocked ? '九條分支之一' : stages[next]?.name || null
  };
}

const PROTAGONIST_BRANCHES = ['knight', 'archer', 'mage', 'priest', 'rogue', 'summoner', 'shadowblade', 'berserker', 'beastrider'];

function starterCombatJobs() {
  return STARTER_COMBAT_JOB_IDS
    .map(id => JOBS.find(job => job.id === id))
    .filter(job => job && job.tierRarity === 'rare' && job.skill);
}

function ensureStarterLoadout(owner, companion) {
  if (!companion) return;
  owner.equipment = Array.isArray(owner.equipment) ? owner.equipment : [];
  if (owner.equipment.some(eq => Number(eq.boundHero) === Number(companion.uid))) return;
  const weapon = makeEquipment('iron-sword', owner.uid++, owner);
  const armor = makeEquipment('leather-armor', owner.uid++, owner);
  weapon.boundHero = companion.uid;
  armor.boundHero = companion.uid;
  owner.equipment.push(weapon, armor);
}

function grantStarterCompanion(owner = state) {
  if (owner.roster.some(hero => hero.starter)) return null;
  const pool = starterCombatJobs();
  if (!pool.length) return null;
  const job = pool[Math.floor(Math.random() * pool.length)];
  const companion = makeCharacter(job.id, 'rare', owner);
  companion.starter = true;
  companion.assignment = 'idle';
  companion.position = defaultPosition(job.id);
  owner.roster.push(companion);
  ensureStarterLoadout(owner, companion);
  return companion;
}

function branchPromotionCost() {
  return { coin: 35, essence: 1 };
}

function expToReachLevel(hero, targetLevel) {
  if (!targetLevel || hero.level >= targetLevel) return 0;
  let needed = 0;
  for (let level = hero.level; level < targetLevel; level += 1) needed += expNextThreshold(level);
  return Math.max(0, needed - (hero.exp || 0));
}

function promotionState(hero) {
  const info = stageInfo(hero);
  const materialKey = hero.isPlayer ? 'traveler' : hero.job;
  // 看名冊的這一刻就把「守城勝場該給的主角結晶」補到位，不然舊檔要等到隔天早上才會補，
  // 玩家當下按轉職只會被拒絕（而且看不出為什麼）。
  if (hero.isPlayer) {
    const winCrystals = Math.min(4, Math.floor((Number(state.stats.wins) || 0) / 6));
    if (winCrystals > (Number(state.advancement.traveler) || 0)) state.advancement.traveler = winCrystals;
  }
  const material = state.advancement[materialKey] || 0;
  const branchLocked = hero.isPlayer && hero.job === 'traveler';
  const cost = branchLocked ? branchPromotionCost() : { coin: 20 + info.next * 15, essence: info.next };
  const resource = resourceCostState(cost);
  const levelEnough = hero.level >= info.nextLevel;
  const materialEnough = material >= 1;
  const expToPromote = expToReachLevel(hero, info.nextLevel || 0);
  const reasons = [];
  if (!info.canPromote) {
    reasons.push('已滿階');
  } else {
    if (!levelEnough) {
      // 只寫「尚差 414 EXP」玩家無法判斷要練多久；用目前夜戰一場的實際收益換算成晚數。
      const perNight = Math.max(6, Math.round(expNextThreshold(hero) * 0.25));
      const nights = Math.max(1, Math.ceil(expToPromote / perNight));
      reasons.push(`Lv.${info.nextLevel}（差 ${expToPromote} EXP）`);
    }
    if (!materialEnough) reasons.push(`轉職結晶 ${material}/1`);
    if (!resource.enough) reasons.push(resource.missing.join('、')); // v898：條件清單只列一次，不重複「缺少」
  }
  return {
    info,
    materialKey,
    material,
    cost,
    resource,
    levelEnough,
    materialEnough,
    exp: hero.exp || 0,
    expThreshold: expNextThreshold(hero),
    expToPromote,
    ready: info.canPromote && levelEnough && materialEnough && resource.enough,
    hint: reasons.length ? `條件：${reasons.join('｜')}` : '材料充足'
  };
}

function openBranchChoice(heroId) {
  const hero = heroById(Number(heroId));
  if (!hero || !hero.isPlayer || hero.job !== 'traveler') return;
  const info = stageInfo(hero);
  if (hero.level < info.nextLevel) { addLog(`${hero.name} 需要 Lv.${info.nextLevel} 才能選擇轉職分支。`); return afterChange(); }
  if ((state.advancement.traveler || 0) < 1) { visibleNotice('轉職結晶不足', `缺少${hero.name}的主角轉職結晶（0/1）：守城勝利每 6 場給 1 個，大世界區域首領也會掉。`); return; }
  const choices = PROTAGONIST_BRANCHES.map(branchId => {
    const job = JOBS.find(j => j.id === branchId);
    const meta = JOB_META[branchId];
    if (!job || !meta) return '';
    const firstStage = meta.stages[1] || {};
    const combat = job.combat || {};
    const healText = combat.heal ? `｜治療 ${combat.heal}` : '';
    return `<button type="button" class="branch-choice preview-job" data-action="choose-branch" data-id="${branchId}" data-hero="${hero.uid}">
      <div class="item-top"><strong>${meta.line}</strong><span class="muted">第一步：${firstStage.name || meta.chain[1]}</span></div>
      <div class="muted">${meta.chain.slice(1).join(' → ')}</div>
      <div class="muted">屬性：${attackTypeLabel(job.attackType)}｜血 ${combat.hp || 0}｜攻 ${combat.atk || 0}｜防 ${combat.def || 0}${healText}</div>
      <div class="muted">技能：${job.skill ? job.skill.name : '—'}</div>
    </button>`;
  }).join('');
  openModal(`<h2>選擇主角轉職分支</h2><p class="muted">Lv.${info.nextLevel} 與主角轉職結晶已備好；選擇後主角會沿該路線繼續晉升，目前原型不可隨意轉換分支。</p><div class="branch-grid">${choices}</div><div class="unit-actions"><button data-close>先暫不選擇</button></div>`);
}

function chooseBranch(heroId, branchId) {
  const hero = heroById(Number(heroId));
  const branch = PROTAGONIST_BRANCHES.includes(branchId) ? JOBS.find(j => j.id === branchId) : null;
  if (!hero || !hero.isPlayer || hero.job !== 'traveler' || !branch) return;
  const info = stageInfo(hero);
  if (hero.level < info.nextLevel) { addLog(`${hero.name} 需要 Lv.${info.nextLevel} 才能選擇轉職分支。`); return afterChange(); }
  const material = state.advancement.traveler || 0;
  const cost = branchPromotionCost();
  if (material < 1) { addLog(`缺少${hero.name}的主角轉職結晶：守城勝利每 6 場給 1 個，大世界區域首領也會掉。`); return afterChange(); }
  if (!payCost(cost)) return;
  state.advancement.traveler = material - 1;
  hero.job = branch.id;
  refreshJobBase(hero);
  hero.type = 'protagonist';
  hero.advanceStage = 1;
  hero.branch = branch.id;
  hero.name = state.playerName || hero.name;
  hero.icon = hero.jobBase.icon || hero.icon;
  hero.attackType = hero.jobBase.attackType || hero.attackType;
  hero.rarity = 'common';
  hero.rarityMult = 1;
  const meta = JOB_META[branch.id];
  const nextStageName = meta?.stages[1]?.name || branch.name;
  closeModal();
  addLog(`${hero.name} 選擇${meta?.line || branch.name}，成為${nextStageName}（轉職費：金幣 ${cost.coin}、星界精華 ${cost.essence}、主角轉職結晶 1）；HP/攻擊/防禦依分支成長。`);
  afterChange();
}

function openAdminJobChoice() {
  const hero = heroById(state.selectedHero) || state.roster[0];
  if (!hero) { addLog('管理員測試：目前沒有可調整的同伴。'); render(); return; }
  state.selectedHero = hero.uid;
  const choices = PROTAGONIST_BRANCHES.map(branchId => {
    const job = JOBS.find(j => j.id === branchId);
    const meta = JOB_META[branchId];
    if (!job || !meta) return '';
    const active = hero.job === branchId;
    return `<button type="button" class="branch-choice ${active ? 'preview-job' : ''}" data-action="admin-choose-job" data-id="${branchId}" data-hero="${hero.uid}">
      <div class="item-top"><strong>${meta.line}</strong>${active ? '<span class="muted">目前職業</span>' : ''}</div>
      <div class="muted">${meta.chain.join(' → ')}</div>
    </button>`;
  }).join('');
  openModal(`<h2>自由轉職（除錯）</h2><p class="muted">選中同伴：${hero.name}；不受等級、結晶、金幣或解鎖前置限制，只影響本機測試存檔。</p><div class="branch-grid">${choices}</div><div class="unit-actions"><button data-close>關閉</button></div>`);
}

function expBarHtml(hero) {
  const threshold = expNextThreshold(hero);
  const exp = hero.exp || 0;
  const pct = Math.max(0, Math.min(100, Math.round(exp / threshold * 100)));
  return `<div class="exp-bar" title="EXP ${exp}/${threshold}"><span class="exp-label">Lv.${hero.level} · EXP ${exp}/${threshold}</span><i style="width:${pct}%"></i></div>`;
}

// v1185 星紋覺醒：Lv.90 起、最高5階，每階全屬性+4%（技能吃 atk/heal 同步成長），成本隨階上升
function starRuneCost(hero) { const n = (Number(hero?.starRune) || 0) + 1; return { essence: n * 2, shard: n * 4, coin: n * 200 }; }
function starRuneState(hero) {
  const level = Number(hero?.starRune) || 0;
  const cost = starRuneCost(hero);
  const ready = Boolean(hero) && level < 5 && (Number(hero.level) || 0) >= 90 && Object.entries(cost).every(([k, v]) => (Number(state.resources[k]) || 0) >= v);
  return { level, max: 5, cost, ready, locked: (Number(hero?.level) || 0) < 90 };
}
function awakenStarRune(uid) {
  const hero = heroById(Number(uid));
  if (!hero) return;
  const st = starRuneState(hero);
  if (st.level >= 5) { addLog(`${hero.name} 星紋已滿階（5/5）。`); return afterChange(); }
  if (st.locked) { addLog(`星紋覺醒需 Lv.90（${hero.name} 目前 Lv.${hero.level}）。`); return afterChange(); }
  const gap = Object.entries(st.cost).filter(([k, v]) => (Number(state.resources[k]) || 0) < v).map(([k, v]) => `${(RESOURCE_LABELS[k] || k)} ${Number(state.resources[k]) || 0}/${v}`).join('、');
  if (gap) { addLog(`星紋覺醒材料不足：${gap}。`); return afterChange(); }
  Object.entries(st.cost).forEach(([k, v]) => state.resources[k] -= v);
  hero.starRune = st.level + 1;
  addLog(`✦ ${hero.name} 星紋覺醒 ${hero.starRune}/5：全屬性 +${hero.starRune * 4}%。`);
  afterChange();
  refreshRelatedModal();
}
function promoteHero(heroId) {
  const hero = heroById(Number(heroId));
  if (!hero) return;
  if (expeditionBlocker('晉升')) return;
  if (hero.isPlayer && hero.job === 'traveler') return openBranchChoice(heroId);
  const info = stageInfo(hero);
  if (!info.canPromote) { addLog('這個角色已完成目前原型可見的進階階段。'); return afterChange(); }
  if (hero.level < info.nextLevel) { addLog(`${hero.name} 需要 Lv.${info.nextLevel} 才能晉升為${info.nextName}。`); return afterChange(); }
  const materialKey = hero.isPlayer ? 'traveler' : hero.job;
  const material = state.advancement[materialKey] || 0;
  const cost = { coin: 20 + info.next * 15, essence: info.next };
  if (material < 1) { visibleNotice('轉職結晶不足', `缺少${hero.name}的轉職結晶（0/1）：守城勝利每 6 場給 1 個，大世界區域首領也會掉。`); return; }
  if (!payCost(cost)) return;
  state.advancement[materialKey] = material - 1;
  hero.advanceStage = info.next;
  const promotedStage = info.stages[info.next] || {};
  if (hero.isPlayer) {
    hero.name = state.playerName || hero.name;
  } else {
    hero.name = info.nextName;
  }
  if (promotedStage.icon) hero.icon = promotedStage.icon;
  addLog(`${hero.name} 晉升為 ${info.nextName}（轉職費：金幣 ${cost.coin}、星界精華 ${cost.essence}、轉職結晶 1），HP/攻擊/防禦提升 12%。`);
  afterChange();
  refreshRelatedModal();
}

function combatPower(hero) { // v1171 統一口徑：不因駐守/遠征指派改變顯示戰力
  const s = heroStats({ ...hero, assignment: 'idle' });
  const barracksBonus = state.defense.barracks.plot ? 1 + (state.defense.barracks.level - 1) * 0.05 : 1;
  const racePower = Object.values(s.raceBonus || {}).reduce((sum, v) => sum + v * 25, 0);
  const traitPower = s.dodge * 1.1 + s.crit * 1.6 + Math.max(0, s.critDmg - 150) * 0.15 + Math.max(0, s.hit - 90) * 0.25 + racePower;
  return Math.round((s.hp / 20 + s.atk * 2.2 + s.def * 1.8 + s.heal * 1.2 + traitPower) * barracksBonus);
}

const POSITIONS = {
  front: { name: '前排城門', icon: '🛡️', order: 0 },
  tower: { name: '箭塔', icon: '🏹', order: 1 },
  back: { name: '後排', icon: '✨', order: 2 }
};

function defaultPosition(job) {
  if (['knight','berserker','beastrider','angelknight','gateguard','earthwalker','hearn','eleora','chaosannihilation'].includes(job)) return 'front';
  if (job === 'archer' || job === 'rogue' || job === 'shadowblade') return 'tower';
  return 'back';
}

function defenders() { return state.roster.filter(h => h.assignment === 'defense' && !h.injured); }
function worldDefenders() { return state.roster.filter(h => h.assignment === 'world' && !h.injured); }

// 守城角色分類：有生產配方、綁定生產建築的家族算工人，其餘守城單位算戰鬥型。
const WORKER_JOB_REGEX = /^(adv|senior|elite|master|legend)?(blacksmith|farmer|lumberjack|lumber|miner|smith|herbalist)$/;
function isWorkerJob(jobId) {
  if (!jobId) return false;
  const job = JOBS.find(item => item.id === jobId);
  if (!job || job.type === 'hero' || job.type === 'final') return false;
  const ref = job.reference || '';
  if (/\/workers\/|\/blacksmith\/|\/herbalist\/|smith-reference/.test(ref)) return true;
  return WORKER_JOB_REGEX.test(jobId);
}
function defenderRole(hero) {
  // 生產系職業（農夫、礦工、藥劑師、鍛造師…）以前一律當「工人」，
  // 戰鬥時會被留在鎮內不出手，導致藥劑師整晚站著、戰報永遠「治療 0」。
  // 現在：帶治療技能的生產職業照樣算戰鬥單位，只有純生產職業才留守。
  if (!isWorkerJob(hero?.job)) return 'combat';
  return heroSkillProfile(hero) === 'heal' ? 'combat' : 'worker';
}

const TAUNT_DEFENDER_JOBS = new Set(['knight', 'angelknight', 'beastrider', 'berserker', 'gateguard', 'earthwalker', 'hearn', 'eleora', 'chaosannihilation']);
function defenderTaunting(defender) {
  if (!defender) return false;
  return Boolean(defender.position === 'front' || defender.shieldTurns > 0 || TAUNT_DEFENDER_JOBS.has(defender.job));
}

function defenderTargetRank(defender) {
  return {
    taunt: defenderTaunting(defender) ? 0 : 1,
    role: defender?.role === 'worker' ? 1 : 0,
    position: POSITIONS[defender?.position]?.order ?? 2,
    hp: Number(defender?.hp) || 0
  };
}

function pickDefenderTarget(defenders = []) {
  return defenders
    .filter(defender => defender && !defender.dead && defender.hp > 0)
    .slice()
    .sort((a, b) => {
      const ra = defenderTargetRank(a);
      const rb = defenderTargetRank(b);
      return ra.taunt - rb.taunt || ra.role - rb.role || ra.position - rb.position || ra.hp - rb.hp;
    })[0] || null;
}

function defenderPreview(hero) {
  const position = hero.position || defaultPosition(hero.job);
  const projected = { ...hero, assignment: 'defense', position };
  const stats = heroStats(projected);
  const role = defenderRole(projected);
  const taunting = defenderTaunting(projected);
  const pos = POSITIONS[position] || POSITIONS.back;
  const power = combatPower(projected);
  const text = `守城預覽：${pos.name}｜${role === 'worker' ? '工人後備' : '戰鬥型'}｜${taunting ? '可嘲諷前排' : '不嘲諷'}｜HP ${stats.hp}｜防禦 ${stats.def}｜戰力 ${power}${stats.guardianBonus ? '｜最終守護加成生效' : ''}`;
  return { position, role, taunting, stats, power, text };
}

function upgradeMaterialGaps() {
  return HOME_BUILDING_DEFS
    .filter(def => ['wall', 'tower', 'barracks', 'warehouse', 'trap'].includes(def.id))
    .map(def => {
      const building = homeBuildingState(def.id);
      const level = building?.level || 1;
      const cost = def.kind === 'defense'
        ? defenseUpgradeCost(def.id, level)
        : def.kind === 'facility'
          ? facilityUpgradeCost(def.id, level)
          : buildingUpgradeCost(def.id, level);
      const missing = Object.entries(cost)
        .filter(([key, amount]) => (state.resources[key] || 0) < amount)
        .map(([key, amount]) => ({
          key,
          label: RESOURCE_LABELS[key],
          needed: amount,
          have: state.resources[key] || 0,
          short: Math.max(0, amount - (state.resources[key] || 0))
        }));
      return { id: def.id, name: def.name, level, cost, missing };
    })
    .filter(record => record.missing.length > 0);
}

function defenseReadinessPreview() {
  const squad = defenders();
  const totalPower = defensePower();
  const details = squad.map(hero => {
    const position = hero.position || defaultPosition(hero.job);
    const projected = { ...hero, position };
    const stats = heroStats(projected);
    const power = combatPower(projected);
    const taunting = defenderTaunting(projected);
    const healer = (stats.heal || 0) > 0;
    return { uid: hero.uid, name: hero.name, icon: hero.icon, position, taunting, healer, power, stats };
  });
  const tauntCount = details.filter(item => item.taunting).length;
  const healCount = details.filter(item => item.healer).length;
  const wave = state.day;
  const threat = siegeThreat(wave);
  const enemyCount = threat.enemyCount;
  const hpScale = threat.hpScale;
  const combatScale = threat.combatScale;
  const construction = defenseBuildingBonuses();
  const pool = MONSTERS.filter(m => m.minWave <= wave && !m.siegeBoss && !m.worldOnly && m.id !== 'boss');
  const avgPower = pool.length ? Math.round(pool.reduce((sum, m) => sum + (m.power || 0), 0) / pool.length) : 10;
  const avgHp = pool.length ? Math.round(pool.reduce((sum, m) => sum + (m.hp || 0), 0) / pool.length) : 40;
  const bossIds = ['siege-rhino', 'siege-octopus', 'boss'];
  const bossTemplate = isSiegeBossWave(wave)
    ? bossIds.map(id => MONSTERS.find(m => m.id === id)).filter(Boolean)[Math.floor((wave - 1) / 5) % bossIds.length]
    : null;
  const bossPower = bossTemplate ? Math.round((bossTemplate.power || 0) * combatScale * 1.08) : 0;
  const bossHp = bossTemplate ? Math.round((bossTemplate.hp || 0) * 2.15 * hpScale) : 0;
  const normalCount = bossTemplate ? Math.max(0, enemyCount - 1) : enemyCount;
  // v747：原本 enemyPower 沒乘 atkMult，實測出現「敵總戰力 203、我方 2785、守得住」的夜晚
  // 卻承傷 3,400。至少要把攻擊倍率算進去，讓兩個數字在同一個尺度上。
  const enemyPower = bossPower + Math.round(avgPower * combatScale * (threat.atkMult || 1) * normalCount);
  const enemyHpEstimate = bossHp + Math.round(avgHp * 1.72 * hpScale * (threat.hpLengthPush || 1) * normalCount);
  const powerGap = Math.max(0, enemyPower - totalPower);
  const wall = state.defense.wall;
  const tower = state.defense.tower;
  const barracks = state.defense.barracks;
  const wallMissing = Math.max(0, Math.round(wall.maxHp - wall.hp));
  const injuredCount = state.roster.filter(h => h.injured).length;
  const materialGaps = upgradeMaterialGaps();
  const constructionMaterialGaps = materialGaps.filter(record => ['wall', 'tower', 'warehouse', 'trap'].includes(record.id));
  const risks = [];
  if (!squad.length) risks.push('尚未指派守城角色');
  if (squad.length && tauntCount === 0) risks.push('沒有前排嘲諷，友方可能承受集中火力');
  if (squad.length && healCount === 0) risks.push('沒有治療角色，長戰續航較吃緊');
  if (totalPower < enemyPower) risks.push(`守城戰力低於預估敵方 ${powerGap}`);
  if (wallMissing > 0) risks.push(`城牆耐久缺口 ${wallMissing} HP`);
  if (!tower.plot) risks.push('箭塔未放置，不提供額外防守戰力');
  if (!barracks.plot) risks.push('兵營未放置，同伴名額與戰力加成較低');
  if (threat.tier === 'late' && construction.wallLevel < 3) risks.push('後期攻城怪物強化，城牆等級建議至少 3 級');
  if ((threat.tier === 'mid' || threat.tier === 'late') && constructionMaterialGaps.length) {
    const gapText = constructionMaterialGaps.map(record => `${record.name}缺${record.missing.map(missing => `${missing.label}×${missing.short}`).join('、')}`).join('、');
    risks.push(`守城建材缺口：${gapText}`);
  }
  if (injuredCount > 0) risks.push(`${injuredCount} 名同伴受傷，未列入守城編制`);
  const recommendations = [];
  if (!squad.length) recommendations.push('先指派主角或同伴駐守防守');
  if (squad.length && tauntCount === 0) recommendations.push('優先安排前排嘲諷或盾衛');
  if (squad.length && healCount === 0) recommendations.push('補上治療角色或保留治療藥水');
  if (threat.tier !== 'tutorial') recommendations.push('升級城牆、箭塔與兵營，並把高戰力同伴排入守城編制');
  if (totalPower < enemyPower) recommendations.push('升級箭塔／兵營、強化裝備或更換高戰力守城角色');
  if (constructionMaterialGaps.length) recommendations.push('先在工藝坊加工精製木材、砌石，並備好皮革，再升級守城與倉庫建設');
  if (wallMissing > 0) recommendations.push('使用修復配方或等守城結束後補滿城牆');
  const threatLabel = threat.tier === 'late' ? '後期攻城' : threat.tier === 'mid' ? '中期攻城' : '新手攻城';
  const combo = squadComboInfo(squad);
  const text = `守城預覽：${squad.length} 人｜防守戰力 ${totalPower}｜預估敵方 ${enemyPower}｜${threatLabel}｜前排 ${tauntCount}｜治療 ${healCount}｜城牆 ${Math.max(0, Math.round(wall.hp))}/${wall.maxHp}｜${combo.text}${risks.length ? `｜風險：${risks.join('、')}` : '｜編制大致完整'}`;
  return {
    wave,
    threat: threat.tier,
    enemyCount,
    squad: details,
    totalPower,
    enemyPower,
    enemyHpEstimate,
    powerGap,
    construction,
    tauntCount,
    healCount,
    wallHp: Math.max(0, Math.round(wall.hp)),
    wallMaxHp: wall.maxHp,
    wallMissing,
    towerPlaced: Boolean(tower.plot),
    barracksPlaced: Boolean(barracks.plot),
    injuredCount,
    materialGaps: constructionMaterialGaps,
    risks,
    recommendations,
    text
  };
}

function worldSquadPreview(zoneArg) {
  const zone = zoneArg || currentZone();
  const squad = worldDefenders();
  const items = squad.map(hero => {
    const position = hero.position || defaultPosition(hero.job);
    const projected = { ...hero, assignment: 'world', position };
    const stats = heroStats(projected);
    const power = combatPower(projected);
    const attackType = hero.attackType || hero.jobBase?.attackType || '';
    const counter = zone.boss.weakness.includes(attackType);
    const taunting = defenderTaunting(projected);
    const skillProfile = heroSkillProfile(projected);
    const healerSkill = skillProfile === 'heal';
    const healerStat = Number(stats.heal || 0) > 0;
    const role = defenderRole(projected);
    const dps = role !== 'worker' && (Number(stats.atk || 0) > 0 || skillProfile === 'aoe' || skillProfile === 'attack');
    return {
      uid: hero.uid,
      name: hero.name,
      icon: hero.icon,
      job: hero.job,
      position,
      role,
      taunting,
      healer: healerSkill,
      healerSkill,
      healerStat,
      skillProfile,
      dps,
      counter,
      stats,
      power,
      text: `遠征預覽：${hero.name}｜${role === 'worker' ? '工人後備' : '戰鬥型'}｜${taunting ? '前排嘲諷' : '非嘲諷'}｜${healerSkill ? '治療技能' : healerStat ? '治療數值・非治療技' : '無治療'}｜${counter ? '克制首領弱點' : '未克制弱點'}｜戰力 ${power}`
    };
  });
  const totalPower = items.reduce((sum, item) => sum + item.power, 0);
  const avgLevel = squad.length ? Math.max(1, Math.round(squad.reduce((sum, hero) => sum + (hero.level || 1), 0) / squad.length)) : 0;
  const counters = items.filter(item => item.counter).length;
  const tauntCount = items.filter(item => item.taunting).length;
  const healSkillCount = items.filter(item => item.healerSkill).length;
  const healStatOnlyCount = items.filter(item => item.healerStat && !item.healerSkill).length;
  const healerCount = healSkillCount;
  const dpsCount = items.filter(item => item.dps).length;
  const levelGap = Math.max(0, zone.minLevel - avgLevel);
  const risks = [];
  const roleAlerts = [];
  if (!squad.length) risks.push('尚未指派大世界探索角色');
  if (squad.length && tauntCount === 0) {
    risks.push('沒有前排嘲諷：首領反擊與小怪仇恨可能集中到非坦位');
    roleAlerts.push('missing-taunt');
  }
  if (squad.length && healSkillCount === 0) {
    risks.push('沒有實際治療技能：長戰續航主要依靠藥水，壓線時可能補不住');
    roleAlerts.push('missing-heal-skill');
  }
  if (squad.length && dpsCount === 0) {
    risks.push('輸出不足：戰鬥時間拉長會累積首領階段反擊與小怪壓力');
    roleAlerts.push('missing-dps');
  }
  if (levelGap > 0) risks.push(`平均等級低於建議 ${levelGap} 級`);
  if (squad.length && counters === 0) risks.push('目前隊伍沒有對應首領弱點的攻擊屬性');
  const combo = squadComboInfo(squad);
  const text = `遠征隊預覽：${items.length} 人｜總戰力 ${totalPower}｜平均 Lv.${avgLevel}｜對策 ${counters}｜前排 ${tauntCount}｜治療技 ${healSkillCount}｜輸出 ${dpsCount}｜${combo.text}${risks.length ? `｜風險：${risks.join('、')}` : '｜編制大致完整'}`;
  return { zone: zone.id, squad: items, totalPower, avgLevel, counters, tauntCount, healerCount, healSkillCount, healStatOnlyCount, dpsCount, levelGap, missing: squad.length === 0, roleAlerts, risks, text };
}

function worldExpeditionPreview(zoneArg, isBoss = false) {
  const zone = typeof zoneArg === 'string' ? zoneById(zoneArg) : (zoneArg || currentZone());
  const squad = worldDefenders();
  const companions = worldCompanions();
  const companionCap = worldCompanionCap();
  const staminaCost = isBoss ? 25 : 15;
  const staminaEnough = state.stamina >= staminaCost;
  const cooldown = Math.max(0, state.world?.cooldown || 0);
  const inWorld = state.world?.mode !== 'idle';
  const repBonus = reputationBonus(zone.id);
  const globalBonus = bestReputationBonus();
  const materialMult = repBonus.lootMult;
  const estimated = {};
  const base = {
    food: 8 + state.day,
    wood: 6 + state.day,
    stone: 4 + Math.floor(state.day / 2),
    leather: 2 + Math.floor(state.day / 3),
    dust: 1 + Math.floor(state.day / 3),
    coin: 12 + state.day * 2
  };
  Object.entries(base).forEach(([key, value]) => { estimated[key] = Math.round(value * materialMult); });
  Object.entries(zone.loot || {}).forEach(([key, value]) => { estimated[key] = (estimated[key] || 0) + Math.round(value * materialMult); });
  const firstClear = !state.stats.clearedZones?.[zone.id];
  const estimatedRepFavor = (isBoss ? 25 : 8) + (firstClear ? 20 : 0);
  const expGain = worldExpGain(zone, isBoss);
  const squadTaunts = squad.filter(hero => defenderTaunting({ ...hero, assignment: 'world' })).length;
  const squadHealSkills = squad.filter(hero => heroSkillProfile({ ...hero, assignment: 'world' }) === 'heal').length;
  const squadDps = squad.filter(hero => defenderRole(hero) !== 'worker' && (Number(heroStats(hero).atk || 0) > 0 || ['aoe', 'attack'].includes(heroSkillProfile(hero)))).length;
  const roleReadiness = {
    tauntCount: squadTaunts,
    healSkillCount: squadHealSkills,
    dpsCount: squadDps,
    missingTaunt: squad.length > 0 && squadTaunts === 0,
    missingHealSkill: squad.length > 0 && squadHealSkills === 0,
    missingDps: squad.length > 0 && squadDps === 0
  };
  const risks = [];
  if (!squad.length) risks.push('尚未指派大世界探索角色');
  if (!staminaEnough) risks.push(`體力不足：需要 ${staminaCost}，目前 ${state.stamina}`);
  if (cooldown > 0) risks.push(`遠征小隊尚未回營，冷卻 ${cooldown} 秒`);
  if (inWorld) risks.push('目前已有大世界戰鬥或索敵進行中');
  if (isBoss && !defenders().length) risks.push('首領戰需要先派家園防守角色');
  if (companions.length > companionCap) risks.push(`隨隊同伴 ${companions.length} 超過上限 ${companionCap}`);
  if (roleReadiness.missingTaunt) risks.push('遠征隊缺少嘲諷前排，非坦位可能被集中攻擊');
  if (roleReadiness.missingHealSkill) risks.push('遠征隊缺少治療技能同伴，長戰需保留藥水');
  if (roleReadiness.missingDps) risks.push('遠征隊輸出不足，可能拖長首領階段壓力');
  const recommendations = [];
  if (!squad.length) recommendations.push('先指派主角或同伴加入遠征小隊');
  if (!staminaEnough) recommendations.push('等待體力回復，或先整理背包、製作配方');
  if (isBoss && !defenders().length) recommendations.push('先配置守城角色再挑戰首領');
  if (roleReadiness.missingTaunt) recommendations.push('編入前排守衛或騎士，讓嘲諷單位先承擔仇恨');
  if (roleReadiness.missingHealSkill) recommendations.push('編入治療技能同伴，並保留治療藥水應對壓線回合');
  if (roleReadiness.missingDps) recommendations.push('補足輸出角色，避免戰鬥時間過長而累積首領階段反擊');
  if (firstClear) recommendations.push('首次攻略額外結晶 1、卡片碎片 2');
  const lootText = resourceEntriesText(estimated, { sep: '、' });
  const text = `遠征補給預覽：${zone.name}｜${isBoss ? '首領' : '野外'}｜體力 ${staminaCost}（剩餘 ${state.stamina}）｜EXP +${expGain}／人｜預估素材：${lootText}｜隨隊同伴 ${companions.length}/${companionCap}｜聲望貢獻約 ${estimatedRepFavor}｜冷卻 ${cooldown} 秒${risks.length ? `｜風險：${risks.join('、')}` : '｜補給大致就緒'}`;
  return {
    zone: zone.id,
    isBoss,
    squadCount: squad.length,
    companionCount: companions.length,
    companionCap,
    staminaCost,
    staminaEnough,
    staminaAfter: Math.max(0, state.stamina - staminaCost),
    cooldown,
    expGain,
    resources: estimated,
    materialMult,
    firstClear,
    repFavor: estimatedRepFavor,
    reputation: repBonus,
    globalDiscount: globalBonus.craftDiscount,
    roleReadiness,
    risks,
    recommendations,
    text
  };
}

function growthGapPreview() {
  const zone = currentZone();
  const minLevel = Number(zone?.minLevel) || 1;
  const groups = { defense: [], world: [], production: [], idle: [] };
  const heroes = state.roster.map(hero => {
    const stats = heroStats(hero);
    const power = combatPower(hero);
    const projected = { ...hero, position: hero.position || defaultPosition(hero.job) };
    const taunting = defenderTaunting(projected);
    const healer = (stats.heal || 0) > 0;
    const equipped = state.equipment.filter(eq => eq.boundHero === hero.uid);
    const emptySlots = equipped.reduce((sum, eq) => sum + (eq.slots || []).filter(slot => !slot).length, 0);
    const promotion = promotionState(hero);
    const issues = [];
    if (hero.injured) issues.push('受傷休養中');
    if (!equipped.length) issues.push('尚未配置裝備');
    if (emptySlots > 0) issues.push(`${emptySlots} 個裝備孔尚未鑲卡`);
    if (hero.level < minLevel) issues.push(`等級低於區域建議 ${minLevel - hero.level} 級`);
    if (promotion.info.canPromote) {
      if (promotion.ready) issues.push('可優先晉升');
      else issues.push(`晉升待補：${promotion.hint}`);
    }
    const record = {
      uid: hero.uid,
      name: hero.name,
      icon: hero.icon,
      job: hero.job,
      assignment: hero.assignment,
      power,
      taunting,
      healer,
      equippedCount: equipped.length,
      emptySlots,
      promotionReady: promotion.ready,
      issues,
      text: `${hero.name}：${issues.length ? issues.join('、') : '編制狀態平穩'}`
    };
    let group = 'idle';
    if (hero.assignment === 'defense') group = 'defense';
    else if (hero.assignment === 'world') group = 'world';
    else if (hero.assignment !== 'idle') group = 'production';
    groups[group].push(record);
    return record;
  });
  const risks = [];
  if (groups.defense.length && !groups.defense.some(h => h.taunting)) risks.push('守城沒有前排嘲諷');
  if (groups.defense.length && !groups.defense.some(h => h.healer)) risks.push('守城沒有治療角色');
  if (groups.world.length && !groups.world.some(h => h.taunting)) risks.push('遠征沒有前排嘲諷');
  if (groups.world.length && !groups.world.some(h => h.healer)) risks.push('遠征沒有治療角色');
  if (groups.idle.length) risks.push(`${groups.idle.length} 名同伴閒置，可指派守城、遠征或生產`);
  const priorities = heroes.filter(h => h.issues.length).slice(0, 3);
  const recommendations = [];
  if (!groups.defense.length) recommendations.push('先配置守城角色，首領戰需要家園駐守支援');
  if (!groups.world.length) recommendations.push('先指派遠征小隊探索目前區域');
  if (groups.idle.length) recommendations.push('把閒置同伴補入守城、遠征或生產建築');
  if (priorities.length) recommendations.push(`優先處理：${priorities.map(p => p.name).join('、')}`);
  const issueCount = heroes.reduce((sum, h) => sum + h.issues.length, 0);
  const text = `成長缺口預覽：守城 ${groups.defense.length}｜遠征 ${groups.world.length}｜生產 ${groups.production.length}｜閒置 ${groups.idle.length}｜待處理 ${issueCount} 項${risks.length ? `｜風險：${risks.join('、')}` : '｜編制大致完整'}`;
  return { groups, heroes, priorities, risks, recommendations, issueCount, text };
}

function investmentOrderPreview() {
  const resourceNeeds = {};
  const addNeed = (key, amount) => { if (key && amount > 0) resourceNeeds[key] = (resourceNeeds[key] || 0) + amount; };
  const heroRecords = state.roster.map(hero => {
    const promotion = promotionState(hero);
    const equipped = state.equipment.filter(eq => eq.boundHero === hero.uid);
    const power = combatPower(hero);
    const missing = Object.entries(promotion.cost || {}).map(([key, need]) => {
      const have = state.resources[key] || 0;
      return { key, need, have, missing: Math.max(0, need - have) };
    }).filter(item => item.missing > 0);
    Object.entries(promotion.cost || {}).forEach(([key, need]) => addNeed(key, need));
    let score = 0;
    if (promotion.ready) score += 100;
    else if (promotion.info.canPromote) score += 55;
    if (hero.assignment === 'defense' || hero.assignment === 'world') score += 20;
    if (equipped.length === 0) score += 10;
    const text = promotion.ready
      ? `${hero.name}：可晉升｜戰力 ${power}｜${hero.assignment === 'idle' ? '閒置中' : '已編制'}`
      : promotion.info.canPromote
        ? `${hero.name}：晉升待補 ${promotion.hint}｜戰力 ${power}`
        : `${hero.name}：${promotion.hint}｜戰力 ${power}`;
    return { type: 'hero', uid: hero.uid, name: hero.name, icon: hero.icon, assignment: hero.assignment, power, promotionReady: promotion.ready, promotionHint: promotion.hint, missing, score, text };
  });
  const equipmentRecords = state.equipment.map(eq => {
    const owner = eq.boundHero ? heroById(eq.boundHero) : null;
    const upgrade = equipmentUpgradeState(eq);
    const emptySlots = (eq.slots || []).filter(slot => !slot).length;
    Object.entries(upgrade.refineCost || {}).forEach(([key, need]) => addNeed(key, need));
    Object.entries(upgrade.upgradeCost || {}).forEach(([key, need]) => addNeed(key, need));
    let score = 0;
    if (owner) score += 50;
    if (owner && (owner.assignment === 'defense' || owner.assignment === 'world')) score += 25;
    if ((eq.refine || 0) < 3) score += 15;
    if (emptySlots > 0) score += 10;
    if (eq.locked || eq.boundHero) score += 5;
    const recommendation = equipmentRecommendation(eq);
    const text = `${eq.name}${owner ? `｜綁定 ${owner.name}` : '｜未綁定角色'}｜精煉 +${eq.refine}｜空孔 ${emptySlots}｜${recommendation.roleHint}`;
    return { type: 'equipment', uid: eq.uid, name: eq.name, boundHero: eq.boundHero || null, refine: eq.refine || 0, emptySlots, upgrade, score, text };
  });
  const cardRecords = state.socketCards.map(card => {
    const upgrade = cardUpgradeState(card);
    Object.entries({ shard: upgrade.maxed ? 0 : upgrade.cost }).forEach(([key, need]) => addNeed(key, need));
    const recommendation = socketCardRecommendation(card);
    let score = 0;
    if (card.boundEquip) score += 60;
    if (!card.boundEquip && recommendation.recommendEquip) score += 25;
    if (!upgrade.maxed) score += 15;
    if (recommendation.duplicateCount > 1) score -= 10;
    const text = `${card.name} Lv.${card.level}｜${card.boundEquip ? '已鑲入裝備' : '尚未鑲嵌'}｜${upgrade.hint}｜同型 ×${recommendation.duplicateCount}`;
    return { type: 'card', uid: card.uid, name: card.name, level: card.level, boundEquip: card.boundEquip || null, upgrade, duplicateCount: recommendation.duplicateCount, score, text };
  });
  HOME_BUILDING_DEFS.forEach(def => {
    const upgrade = homeUpgradeState(def);
    if (upgrade.locked) return;
    Object.entries(upgrade.cost).forEach(([key, need]) => { if (key !== 'coin') addNeed(key, need); });
  });
  Object.entries(state.outposts || {}).forEach(([zoneId, record]) => {
    const zone = zoneById(zoneId);
    if (!record?.worker || !outpostUnlocked(zone) || !zoneOutpostResource(zone)) return;
    const level = outpostLevel(record);
    if (level >= MAX_OUTPOST_LEVEL) return;
    Object.entries(outpostUpgradeCost(zone, level)).forEach(([key, need]) => { if (key !== 'coin') addNeed(key, need); });
  });
  const needs = Object.entries(resourceNeeds).map(([key, needed]) => {
    const have = state.resources[key] || 0;
    return { key, label: RESOURCE_LABELS[key], needed, have, missing: Math.max(0, needed - have), protected: ['essence', 'ore', 'shard'].includes(key) };
  }).sort((a, b) => b.missing - a.missing);
  const priorities = [...heroRecords, ...equipmentRecords, ...cardRecords]
    .sort((a, b) => b.score - a.score)
    .slice(0, 5);
  const risks = [];
  if (needs.some(item => item.protected && item.missing > 0)) risks.push('結晶、礦石或碎片仍有缺口，避免用於低價配方');
  if (equipmentRecords.some(eq => eq.boundHero && eq.emptySlots > 0)) risks.push('已綁定戰鬥角色的裝備仍有空孔');
  if (!heroRecords.some(hero => hero.promotionReady)) risks.push('目前沒有材料與等級皆就緒的晉升對象');
  const recommendations = [];
  const readyHero = heroRecords.find(hero => hero.promotionReady);
  if (readyHero) recommendations.push(`優先晉升：${readyHero.name}`);
  const boundEquipment = equipmentRecords.find(eq => eq.boundHero && eq.upgrade.refine.enough);
  if (boundEquipment) recommendations.push(`可先強化綁定裝備：${boundEquipment.name}`);
  const boundCard = cardRecords.find(card => card.boundEquip && card.upgrade.enough);
  if (boundCard) recommendations.push(`可先升級已鑲卡片：${boundCard.name}`);
  if (needs.some(item => item.key === 'essence' && item.missing > 0)) recommendations.push('結晶缺口優先保留給晉升與高階裝備，不建議分解關鍵裝備');
  const needText = needs.filter(item => item.missing > 0).slice(0, 3).map(item => `${item.label}缺 ${item.missing}`).join('、') || '常見成長材料暫無明顯缺口';
  const text = `投資順序預覽：建議優先 ${priorities.length ? priorities.map(item => item.name).join('、') : '檢查現有裝備與卡片'}｜${needText}${risks.length ? `｜風險：${risks.join('、')}` : '｜成長資源大致健康'}`;
  return { priorities, heroes: heroRecords, equipment: equipmentRecords, cards: cardRecords, needs, risks, recommendations, text };
}

function archiveSafetyPreview() {
  const issues = [];
  const addIssue = (severity, area, message, recoverable = true) => issues.push({ severity, area, message, recoverable });
  const cap = resourceCap();
  Object.entries(state.resources || {}).forEach(([key, amount]) => {
    if (!RESOURCE_LABELS[key]) addIssue('error', 'resource', `未知資源 ${key}`);
    if (!Number.isFinite(Number(amount)) || Number(amount) < 0) addIssue('error', 'resource', `${RESOURCE_LABELS[key] || key} 數值異常`);
    if (key !== 'coin' && Number(amount) > cap) addIssue('warning', 'resource', `${RESOURCE_LABELS[key] || key} 超過倉庫上限 ${Math.floor(Number(amount) || 0)}/${cap}`);
  });
  if (!Number.isInteger(Number(state.stamina)) || Number(state.stamina) < 0 || Number(state.stamina) > STAMINA_MAX) addIssue('error', 'stamina', '體力超出合法範圍');
  const heroIds = new Set(state.roster.map(hero => Number(hero.uid)));
  state.equipment.forEach(eq => {
    if (!EQUIPMENT_POOL.some(template => template.id === eq.templateId)) addIssue('error', 'equipment', `未知裝備模板 ${eq.uid}`);
    if (eq.boundHero != null && !heroIds.has(Number(eq.boundHero))) addIssue('error', 'equipment', `裝備 ${eq.name} 綁定同伴不存在`);
    if (typeof eq.locked !== 'boolean') addIssue('warning', 'equipment', `裝備 ${eq.name} 鎖定狀態異常`);
    (eq.slots || []).forEach(cardUid => {
      if (cardUid != null && !state.socketCards.some(card => Number(card.uid) === Number(cardUid))) addIssue('error', 'equipment', `裝備 ${eq.name} 的卡片引用不存在`);
    });
  });
  state.socketCards.forEach(card => {
    const eq = card.boundEquip == null ? null : state.equipment.find(item => Number(item.uid) === Number(card.boundEquip));
    if (card.boundEquip != null && !eq) addIssue('error', 'card', `卡片 ${card.name} 的裝備引用不存在`);
    if (eq && !eq.slots.map(Number).includes(Number(card.uid))) addIssue('error', 'card', `卡片 ${card.name} 的鑲嵌關係不一致`);
    if (!Number.isInteger(Number(card.level)) || Number(card.level) < 1 || Number(card.level) > MAX_SOCKET_CARD_LEVEL) addIssue('error', 'card', `卡片 ${card.name} 等級超出範圍`);
  });
  if (combatRosterCount() > rosterCap()) addIssue('warning', 'roster', `名冊 ${rosterCapText()} 超出上限`);
  const validAssignments = ['idle', 'defense', 'world', 'outpost', ...Object.keys(state.buildings || {})];
  state.roster.forEach(hero => {
    if (!validAssignments.includes(hero.assignment)) addIssue('warning', 'roster', `${hero.name} 的編制狀態異常`);
    if (hero.injured && (hero.assignment === 'defense' || hero.assignment === 'world' || hero.assignment === 'outpost')) addIssue('warning', 'roster', `${hero.name} 受傷但仍列入戰鬥或駐點編制`);
    if (!Number.isFinite(Number(hero.exp)) || Number(hero.exp) < 0 || Number(hero.level) < 1) addIssue('error', 'roster', `${hero.name} 經驗或等級異常`);
  });
  Object.keys(state.milestones?.claimed || {}).forEach(id => { if (!MILESTONES.some(milestone => milestone.id === id)) addIssue('error', 'milestone', `未知里程碑 ${id}`); });
  Object.keys(state.worldQuests || {}).forEach(id => { if (!WORLD_QUESTS.some(quest => quest.id === id)) addIssue('error', 'quest', `未知世界任務 ${id}`); });
  const errors = issues.filter(issue => issue.severity === 'error');
  const warnings = issues.filter(issue => issue.severity === 'warning');
  const recommendations = [];
  if (errors.length) recommendations.push('載入存檔時會由正規化流程修復引用與無效欄位');
  if (warnings.length) recommendations.push('檢查受傷同伴編制、同伴名額與倉庫飽和狀態');
  if (!issues.length) recommendations.push('存檔引用、資源邊界與鎖定保護檢查正常');
  const lockedEquipment = state.equipment.filter(eq => eq.locked).length;
  const lockedCards = state.socketCards.filter(card => card.locked).length;
  const text = `存檔安全預覽：錯誤 ${errors.length}｜警告 ${warnings.length}｜裝備 ${state.equipment.length}（鎖定 ${lockedEquipment}）｜卡片 ${state.socketCards.length}（鎖定 ${lockedCards}）｜同伴 ${state.roster.length}${issues.length ? `｜${issues[0].message}` : '｜狀態正常'}`;
  return { issues, errors, warnings, lockedEquipment, lockedCards, recommendations, text };
}

function pacingBalancePreview() {
  const defense = defenseReadinessPreview();
  const expedition = worldExpeditionPreview(currentZone(), false);
  const workers = [...Object.values(state.buildings || {}), ...Object.values(state.outposts || {})].filter(record => record.worker);
  const injuredCount = state.roster.filter(hero => hero.injured).length;
  const lowResources = ['food', 'wood', 'stone', 'iron'].filter(key => (state.resources[key] || 0) < 5);
  const phase = state.day <= 2 || (state.stats.wins || 0) === 0 ? 'tutorial'
    : state.day <= 5 || (state.stats.wins || 0) < 3 ? 'early'
      : state.day <= 10 ? 'mid' : 'progressed';
  const risks = [];
  if (defense.squad.length === 0) risks.push('尚未配置守城角色');
  if (defense.squad.length && defense.tauntCount === 0) risks.push('守城缺少前排嘲諷');
  if (defense.squad.length && defense.healCount === 0) risks.push('守城缺少治療角色');
  if (workers.length === 0) risks.push('尚未指派生產工人');
  if ((state.potions?.hp || 0) <= 0) risks.push('治療藥水已用完');
  if (state.stamina < 10) risks.push('體力偏低，遠征或召喚前需留意');
  if (defense.wallMissing > 0) risks.push('城牆耐久未滿');
  if (state.day >= 2 && expedition.squadCount === 0) risks.push('尚未編制遠征小隊');
  if (lowResources.length) risks.push(`基礎材料偏少：${lowResources.map(key => RESOURCE_LABELS[key]).join('、')}`);
  if (injuredCount > 0) risks.push(`${injuredCount} 名同伴受傷，未列入戰鬥編制`);
  const recommendations = [];
  if (defense.squad.length === 0) recommendations.push('先指派主角或同伴駐守防守，再準備入夜');
  if (defense.squad.length && defense.tauntCount === 0) recommendations.push('補上盾職或前排嘲諷，避免友方被集中攻擊');
  if (defense.squad.length && defense.healCount === 0) recommendations.push('保留治療藥水，或安排治療同伴');
  if (workers.length === 0) recommendations.push('在生產建築指派工人，穩定基礎資源');
  if (expedition.squadCount === 0 && state.day >= 2) recommendations.push('守城編制穩定後，再組遠征小隊探索區域');
  if (!risks.length) recommendations.push('目前守城、生產與遠征節奏大致平穩');
  const phaseText = { tutorial: '新手引導期', early: '前期鞏固期', mid: '中期推進期', progressed: '後期推進期' }[phase];
  const text = `節奏平衡預覽：${phaseText}｜第 ${state.day} 天｜守城 ${defense.squad.length} 人｜遠征 ${expedition.squadCount} 人｜生產工人 ${workers.length}｜風險 ${risks.length} 項${risks.length ? `｜${risks.join('、')}` : '｜節奏平穩'}`;
  return { phase, phaseText, day: state.day, wins: state.stats.wins || 0, defenderCount: defense.squad.length, expeditionCount: expedition.squadCount, workerCount: workers.length, injuredCount, lowResources, risks, recommendations, text };
}

function recipeCraftableCount(recipe) {
  if (!recipe?.cost) return 0;
  const cost = adjustedRecipeCost(recipe.cost);
  return Math.min(...Object.entries(cost).map(([key, need]) => Math.floor((state.resources[key] || 0) / need)));
}

function materialSourcePreview() {
  const investment = investmentOrderPreview();
  const gaps = investment.needs.filter(item => item.missing > 0);
  const items = gaps.map(gap => {
    const zoneSources = WORLD_ZONES
      .filter(zone => zone.loot && zone.loot[gap.key])
      .map(zone => {
        const unlocked = zoneUnlocked(zone);
        const lockReason = unlocked ? '' : zoneLockReasonText(zone);
        return {
          zoneId: zone.id,
          name: zone.name,
          level: zone.level,
          amount: zone.loot[gap.key],
          unlocked,
          available: unlocked,
          lockReason,
          text: `${zone.name}（${zone.level}）${lockReason ? `｜未解鎖：${lockReason}` : ''}`
        };
      })
      .sort((a, b) => Number(b.unlocked) - Number(a.unlocked));
    const homeSource = Object.values(BUILDINGS).find(building => building.resource === gap.key) || null;
    const reputationSources = Object.entries(REPUTATION_LEVEL_REWARDS)
      .filter(([, reward]) => reward[gap.key])
      .map(([level, reward]) => ({ level: Number(level), amount: reward[gap.key], available: true, text: `聲望 Lv.${level} 晉級補給` }));
    const decomposeSources = Object.entries(DECOMPOSE_REWARDS)
      .filter(([, reward]) => reward[gap.key])
      .map(([quality, reward]) => ({ quality, qualityName: EQUIP_QUALITY[quality]?.name || quality, amount: reward[gap.key], available: true, text: `分解${EQUIP_QUALITY[quality]?.name || quality}裝備` }));
    const recipe = RECIPES.find(item => item.id === gap.key || (item.result && item.result[gap.key]));
    const craftable = recipe ? recipeCraftableCount(recipe) : 0;
    const afterCraft = (state.resources[gap.key] || 0) + craftable;
    const craftShort = Math.max(0, gap.needed - afterCraft);
    const recipeSource = recipe ? { recipeId: recipe.id, name: recipe.name, craftable, craftShort, available: true, text: `配方提煉：${recipe.name}（現有素材可加工 ${craftable} 個）` } : null;
    const sources = [
      ...(homeSource ? [{ kind: 'home', available: true, name: homeSource.name, amount: homeSource.base, text: `家園生產：${homeSource.name}` }] : []),
      ...zoneSources.map(source => ({ kind: 'zone', ...source })),
      ...reputationSources.map(source => ({ kind: 'reputation', ...source })),
      ...decomposeSources.map(source => ({ kind: 'decompose', ...source })),
      ...(recipeSource ? [{ kind: 'recipe', ...recipeSource }] : [])
    ];
    const bestSource = sources.find(source => source.available) || sources[0] || null;
    const craftText = recipe ? `可加工 ${craftable} 個；加工後缺 ${craftShort}` : null;
    const bestSourceText = bestSource
      ? `${bestSource.text}${bestSource.available ? '' : '（目前尚未開放直接前往）'}`
      : '目前未標示直接來源';
    const text = `${gap.label} 缺 ${gap.missing}｜來源：${bestSourceText}${craftText ? `｜${craftText}` : ''}`;
    return { ...gap, zoneSources, homeSource: homeSource ? { name: homeSource.name, amount: homeSource.base, text: `家園生產：${homeSource.name}` } : null, reputationSources, decomposeSources, recipeSource, craftable, craftShort, craftText, sources, bestSource, text };
  });
  const risks = [];
  if (items.some(item => item.protected && !item.zoneSources.some(source => source.unlocked))) risks.push('部分關鍵材料尚無已解鎖區域可直接取得，可優先推進前期區域、衝聲望或分解多餘裝備');
  if (items.some(item => item.zoneSources.length === 0 && item.decomposeSources.length === 0 && !item.homeSource && !item.recipeSource)) risks.push('有缺口材料尚未標示穩定來源');
  const recommendations = [];
  const openZoneItem = items.find(item => item.bestSource?.kind === 'zone' && item.bestSource.unlocked);
  if (openZoneItem) recommendations.push(`優先前往 ${openZoneItem.bestSource.name} 補 ${openZoneItem.label}`);
  const lockedOnlyZoneItem = items.find(item => !item.sources.some(source => source.available) && item.zoneSources.length);
  if (lockedOnlyZoneItem) recommendations.push(`${lockedOnlyZoneItem.label} 的直接區域來源尚未解鎖；先推進前期區域、累積聲望或分解多餘裝備，不要直接前往後期區域`);
  if (items.some(item => item.homeSource)) recommendations.push('指派工人對應生產建築，可穩定補足基礎材料');
  if (items.some(item => item.recipeSource && item.craftable > 0 && item.missing > 0)) recommendations.push('先把多餘基礎素材加工成缺口建材，再升級守城或倉庫');
  if (items.some(item => item.decomposeSources.length)) recommendations.push('多餘未綁定、未鎖定裝備可分解成碎片、礦石或結晶');
  const text = `素材來源預覽：缺口 ${items.length} 種${items.length ? `｜${items.slice(0, 3).map(item => item.text).join('｜')}` : '｜成長材料暫無明顯缺口'}${risks.length ? `｜風險：${risks.join('、')}` : ''}`;
  return { items, gaps: items.length, risks, recommendations, text };
}

function stockConversionPreview() {
  const cap = resourceCap();
  const stockKeys = ['food', 'wood', 'stone', 'iron', 'leather', 'dust', 'scrap', 'shard', 'ore', 'essence'];
  const resources = stockKeys.map(key => {
    const amount = state.resources[key] || 0;
    const ratio = cap > 0 ? amount / cap : 0;
    const saturated = amount >= Math.floor(cap * 0.85);
    return { key, label: RESOURCE_LABELS[key], amount, cap, ratio, saturated };
  }).filter(item => item.amount > 0 || item.saturated);
  const saturated = resources.filter(item => item.saturated);
  const readyRecipes = [...RECIPES, ...EQUIP_CRAFT].map(recipe => {
    const cost = recipeCostState(recipe.cost);
    return { id: recipe.id, name: recipe.name, icon: recipe.icon, cost: cost.cost, enough: cost.enough, missing: cost.missing, hint: cost.hint };
  }).filter(recipe => recipe.enough);
  const reusableEquipment = state.equipment
    .filter(eq => !eq.boundHero && !eq.locked)
    .map(eq => ({ uid: eq.uid, name: eq.name, quality: eq.quality, reward: decomposeReward(eq), text: `${eq.name} → ${resourceEntriesText(decomposeReward(eq))}` }))
    .slice(0, 5);
  const reusableCards = state.socketCards
    .filter(card => !card.boundEquip && !card.locked)
    .map(card => ({ uid: card.uid, name: card.name, level: card.level, price: 8 + card.level * 3, text: `${card.name} Lv.${card.level} → ${8 + card.level * 3} 金幣` }))
    .slice(0, 5);
  const protectedStock = ['essence', 'ore', 'shard'].map(key => ({ key, label: RESOURCE_LABELS[key], amount: state.resources[key] || 0 }));
  const risks = [];
  if (saturated.length) risks.push(`${saturated.map(item => item.label).join('、')} 接近倉庫上限`);
  if (!readyRecipes.length) risks.push('目前沒有材料充足的配方可消化素材');
  if (!reusableEquipment.length && !reusableCards.length) risks.push('沒有可安全分解或出售的未綁定裝備卡片');
  const recommendations = [];
  if (readyRecipes.length) recommendations.push(`可優先製作：${readyRecipes.slice(0, 3).map(item => item.name).join('、')}`);
  if (reusableEquipment.length) recommendations.push(`多餘裝備可分解：${reusableEquipment.length} 件`);
  if (reusableCards.length) recommendations.push(`重複未綁定卡片可出售：${reusableCards.length} 張`);
  if (saturated.length) recommendations.push('先消耗或轉換高庫存素材，避免超出倉庫上限');
  const stockText = saturated.length ? saturated.map(item => `${item.label} ${item.amount}/${item.cap}`).join('、') : '素材未達飽和警戒';
  const text = `庫存轉換預覽：倉庫上限 ${cap}｜飽和素材 ${saturated.length} 種｜可製作配方 ${readyRecipes.length} 個｜可分解裝備 ${reusableEquipment.length} 件｜可出售卡片 ${reusableCards.length}｜${stockText}${risks.length ? `｜風險：${risks.join('、')}` : '｜庫存大致健康'}`;
  return { cap, resources, saturated, readyRecipes, reusableEquipment, reusableCards, protectedStock, risks, recommendations, text };
}

const REPUTATION_THRESHOLDS = [40, 100, 180];
const REPUTATION_BONUSES = [
  { name: '陌生', lootMult: 1, craftDiscount: 0 },
  { name: '熟識', lootMult: 1.08, craftDiscount: 0.05 },
  { name: '同盟', lootMult: 1.16, craftDiscount: 0.1 },
  { name: '聲望卓著', lootMult: 1.25, craftDiscount: 0.15 }
];
const REPUTATION_LEVEL_REWARDS = {
  1: { essence: 1, shard: 2 },
  2: { ore: 2, scrap: 3 },
  3: { essence: 2, shard: 3 }
};

function reputationLevel(favor) {
  const value = Number(favor) || 0;
  if (value >= REPUTATION_THRESHOLDS[2]) return 3;
  if (value >= REPUTATION_THRESHOLDS[1]) return 2;
  if (value >= REPUTATION_THRESHOLDS[0]) return 1;
  return 0;
}

function zoneReputationRecord(zoneId) {
  if (!state.zoneReputation) state.zoneReputation = {};
  const record = state.zoneReputation[zoneId] || { favor: 0, level: 0 };
  record.favor = Math.max(0, Number(record.favor) || 0);
  record.level = reputationLevel(record.favor);
  state.zoneReputation[zoneId] = record;
  return record;
}

function reputationBonus(zoneId) {
  const record = zoneReputationRecord(zoneId);
  return REPUTATION_BONUSES[Math.min(record.level, REPUTATION_BONUSES.length - 1)];
}

function bestReputationBonus() {
  const level = Object.values(state.zoneReputation || {}).reduce((max, record) => Math.max(max, Number(record?.level) || 0), 0);
  return REPUTATION_BONUSES[Math.min(level, REPUTATION_BONUSES.length - 1)];
}

function zoneReputationPreview(zoneArg) {
  const zone = typeof zoneArg === 'string' ? zoneById(zoneArg) : (zoneArg || currentZone());
  const zoneId = zone?.id;
  const record = zoneReputationRecord(zoneId);
  const zoneBonus = reputationBonus(zoneId);
  const globalBonus = bestReputationBonus();
  const level = record.level;
  const nextThreshold = level < REPUTATION_THRESHOLDS.length ? REPUTATION_THRESHOLDS[level] : null;
  const remaining = nextThreshold == null ? 0 : Math.max(0, nextThreshold - record.favor);
  const progress = nextThreshold == null ? 1 : Math.min(1, Math.max(0, record.favor / nextThreshold));
  const nextReward = REPUTATION_LEVEL_REWARDS[level + 1] || null;
  const nextRewardText = nextReward ? resourceEntriesText(nextReward) : '已達最高聲望';
  const thresholdText = nextThreshold == null ? '已滿級' : `${record.favor} / ${nextThreshold}（剩 ${remaining}）`;
  const text = `聲望預覽：${zoneBonus.name} Lv.${level}｜貢獻 ${thresholdText}｜素材 ×${zoneBonus.lootMult}｜全域配方折扣 ${Math.round(globalBonus.craftDiscount * 100)}%｜晉級補給 ${nextRewardText}`;
  return { zoneId, level, favor: record.favor, nextThreshold, remaining, progress, zoneBonus, globalBonus, nextReward, nextRewardText, text };
}

function zoneRecommendationPreview() {
  const squad = worldDefenders();
  const items = WORLD_ZONES.map(zone => {
    const unlocked = zoneUnlocked(zone);
    const cleared = Boolean(state.stats.clearedZones?.[zone.id]);
    const lockReason = unlocked ? '' : zoneLockReasonText(zone);
    const squadPreview = worldSquadPreview(zone);
    const rep = zoneReputationPreview(zone);
    const status = !unlocked ? 'locked' : squadPreview.levelGap > 2 ? 'caution' : cleared ? 'cleared' : 'open';
    const text = `${zone.name}｜${zone.level}｜${status === 'locked' ? lockReason : status === 'caution' ? '等級差距較大' : cleared ? '已攻略' : '可探索'}｜克制 ${squadPreview.counters}｜聲望 Lv.${rep.level}`;
    return {
      zoneId: zone.id,
      name: zone.name,
      level: zone.level,
      biome: zone.biome,
      minLevel: zone.minLevel,
      unlocked,
      cleared,
      lockReason,
      levelGap: squadPreview.levelGap,
      counters: squadPreview.counters,
      squadPower: squadPreview.totalPower,
      avgLevel: squadPreview.avgLevel,
      reputation: rep,
      status,
      loot: zone.loot,
      bossWeakness: zone.boss.weakness,
      text
    };
  });
  const open = items.filter(item => item.unlocked && item.status !== 'caution');
  const caution = items.filter(item => item.unlocked && item.status === 'caution');
  const locked = items.filter(item => !item.unlocked);
  const recommended = open.find(item => !item.cleared) || open[0] || caution.find(item => !item.cleared) || caution[0] || items[0];
  const risks = [];
  if (!squad.length) risks.push('尚未指派大世界探索角色');
  if (recommended?.status === 'caution') risks.push(`${recommended.name} 平均等級差距 ${recommended.levelGap} 級，建議先練等或補強`);
  if (recommended && recommended.counters === 0) risks.push(`目前隊伍未克制 ${recommended.name} 首領弱點`);
  if (locked.length) risks.push(`${locked.map(item => item.name).join('、')} 尚未解鎖`);
  const recommendations = [];
  if (recommended) recommendations.push(`推薦目標：${recommended.name}（${recommended.level}）${recommended.cleared ? '｜可補滿聲望' : '｜尚未攻略'}`);
  if (caution.length && recommended?.status !== 'caution') recommendations.push(`暫時避開：${caution.slice(0, 2).map(item => item.name).join('、')}`);
  if (!squad.length) recommendations.push('先在同伴列表指派遠征小隊，再選擇區域');
  if (open.some(item => !item.cleared)) recommendations.push('優先攻略未完成區域，解鎖後續地圖');
  const text = `區域推薦預覽：可探索 ${open.length} 區｜審慎 ${caution.length} 區｜未解鎖 ${locked.length} 區｜${recommended ? `建議：${recommended.name}` : '尚無區域'}${risks.length ? `｜風險：${risks.join('、')}` : ''}`;
  return { recommendedZone: recommended?.zoneId ?? null, recommendedName: recommended?.name ?? null, open, caution, locked, risks, recommendations, text };
}

function offlinePreview(minutesArg) {
  const now = Date.now();
  const lastSeen = typeof state.lastSeen === 'number' ? state.lastSeen : now;
  const minutes = minutesArg == null
    ? Math.max(0, Math.min(120, (now - lastSeen) / 60000))
    : Math.max(0, Math.min(120, Number(minutesArg) || 0));
  const available = state.roster.filter(hero => !hero.injured);
  const squad = available.slice(0, 3);
  const injuredCount = state.roster.length - available.length;
  const idleCount = available.filter(hero => hero.assignment === 'idle').length;
  const expEach = squad.length ? Math.max(1, Math.round(minutes * 0.1)) : 0;
  const coin = Math.round(squad.length * minutes * 0.15);
  const baseMaterial = squad.length ? Math.max(1, Math.round(squad.length * minutes / 30)) : 0;
  const resources = {
    coin,
    food: baseMaterial,
    wood: baseMaterial,
    stone: Math.floor(baseMaterial / 2),
    iron: Math.floor(baseMaterial / 3)
  };
  const timeScale = minutes / 120;
  const chances = {
    equipment: minutes >= 15 ? 0.04 * timeScale : 0,
    card: minutes >= 15 ? 0.03 * timeScale : 0,
    material: 0.06 * timeScale
  };
  const productionTicks = Math.max(0, Math.min(4, Math.floor(minutes / 30)));
  const production = HOME_BUILDING_DEFS.filter(def => def.kind === 'production').map(def => {
    const b = homeBuildingState(def.id);
    const hero = heroById(b?.worker);
    const assigned = Boolean(b?.plot && hero && hero.assignment === def.id);
    const estimate = assigned ? workerTickEstimate(def.id, hero) : null;
    return {
      kind: 'building',
      id: def.id,
      name: def.name,
      resource: BUILDINGS[def.id]?.resource || null,
      placed: Boolean(b?.plot),
      assigned,
      worker: hero?.name || null,
      estimate,
      amount: estimate?.amount ? estimate.amount * productionTicks : 0
    };
  });
  const outpostList = Object.entries(state.outposts || {}).map(([zoneId, record]) => {
    const zone = zoneById(zoneId);
    const resource = zoneOutpostResource(zone);
    const hero = heroById(record?.worker);
    const assigned = Boolean(zone && resource && hero && hero.assignment === 'outpost' && !hero.injured && outpostUnlocked(zone));
    const amount = assigned ? outpostProduction(zone, record, hero) * productionTicks : 0;
    return {
      kind: 'outpost',
      id: zoneId,
      name: zone?.name || '',
      resource,
      level: outpostLevel(record),
      assigned,
      worker: hero?.name || null,
      amount
    };
  });
  const productionResources = {};
  [...production, ...outpostList].forEach(item => {
    if (!item.assigned || !item.resource) return;
    productionResources[item.resource] = (productionResources[item.resource] || 0) + item.amount;
  });
  Object.entries(productionResources).forEach(([key, amount]) => {
    resources[key] = (resources[key] || 0) + amount;
  });
  const idleWorkerCount = production.filter(item => item.placed && !item.assigned).length;
  const risks = [];
  if (!squad.length) risks.push('無可用同伴：離線狩獵不會取得 EXP 與基礎材料');
  if (injuredCount > 0) risks.push(`${injuredCount} 名受傷同伴未列入離線小隊`);
  if (squad.length && idleCount > 0) risks.push(`${idleCount} 名可用同伴目前閒置`);
  if (idleWorkerCount > 0) risks.push(`${idleWorkerCount} 座生產建築尚未指派工人`);
  const resourceText = resourceEntriesText(resources, { sep: '、' });
  const productionText = Object.keys(productionResources).length ? `｜生產收穫 ${resourceEntriesText(productionResources, { sep: '、' })}` : '';
  const chanceText = `裝備 ${Math.round(chances.equipment * 100)}%｜卡片 ${Math.round(chances.card * 100)}%｜額外材料 ${Math.round(chances.material * 100)}%`;
  const text = `離線預覽：${Math.floor(minutes)} 分鐘｜小隊 ${squad.length} 人｜每人 EXP +${expEach}｜${resourceText}${productionText}｜${chanceText}${risks.length ? `｜風險：${risks.join('、')}` : '｜編制大致可用'}`;
  return {
    minutes: Math.floor(minutes),
    squad: squad.map(hero => ({ uid: hero.uid, name: hero.name, icon: hero.icon, job: hero.job })),
    availableCount: available.length,
    injuredCount,
    idleCount,
    expEach,
    coin,
    baseMaterial,
    resources,
    chances,
    production,
    outposts: outpostList,
    productionTicks,
    productionResources,
    idleWorkerCount,
    risks,
    text
  };
}

function addZoneReputation(zoneId, amount) {
  if (!zoneId) return null;
  const record = zoneReputationRecord(zoneId);
  const oldLevel = record.level;
  record.favor = Math.max(0, Math.round(record.favor + (Number(amount) || 0)));
  record.level = reputationLevel(record.favor);
  const bonus = REPUTATION_BONUSES[record.level];
  return { favor: record.favor, level: record.level, leveledUp: record.level > oldLevel, bonus };
}

function adjustedRecipeCost(cost) {
  const discount = bestReputationBonus().craftDiscount;
  return Object.fromEntries(Object.entries(cost || {}).map(([key, value]) => [key, Math.max(1, Math.round((Number(value) || 0) * (1 - discount)))]));
}

function emptyCombatReport() {
  // defenderStatused：我方被上狀態的次數（跟「我方施加狀態」的 statuses 分開，避免一晚被算成幾百次）。
  return { attacks: 0, damage: 0, taken: 0, heal: 0, crits: 0, misses: 0, statuses: 0, taunted: 0, skills: 0, moves: 0, targetSwitches: 0, defenderStatused: 0, dotTaken: 0, setSkillProcs: 0, mechanicProcs: 0 }; // v1192 首領機制觸發另計
}

// iframe 送來的是「本場累計」計數，這裡只累加增量；同一場用 report._setSkillSeen 記住上次的值。
function addSetSkillProcs(report, totals) {
  if (!report || !totals) return;
  const seen = report._setSkillSeen || (report._setSkillSeen = {});
  let delta = 0;
  ['shield', 'bastion', 'echo', 'tempo', 'regen', 'critheal'].forEach(key => { // v1192 豐饒回春/裂星星療一併計入
    const now = Math.max(0, Math.round(Number(totals[key]) || 0));
    const before = Math.max(0, Number(seen[key]) || 0);
    if (now > before) delta += now - before;
    seen[key] = now;
  });
  if (delta > 0) addReportStat(report, 'setSkillProcs', delta);
  const mechNow = Math.max(0, Math.round(Number(totals.mechanic) || 0)); // v1192 首領機制觸發（護盾吸收/狂暴/反傷等）
  const mechBefore = Math.max(0, Number(seen.mechanic) || 0);
  if (mechNow > mechBefore) addReportStat(report, 'mechanicProcs', mechNow - mechBefore);
  seen.mechanic = mechNow;
}

function addReportStat(report, key, amount = 1) {
  if (!report || !Number.isFinite(Number(report[key]))) return;
  report[key] = Math.max(0, Math.round(Number(report[key]) + Number(amount) || 0));
}

function combatReportAnalysis(report) {
  const r = report || state.battle?.combatReport || state.world?.combatReport || emptyCombatReport();
  const attacks = Number(r.attacks) || 0;
  const damage = Number(r.damage) || 0;
  const taken = Number(r.taken) || 0;
  const heal = Number(r.heal) || 0;
  const crits = Number(r.crits) || 0;
  const misses = Number(r.misses) || 0;
  const statuses = Number(r.statuses) || 0;
  const taunted = Number(r.taunted) || 0;
  const skills = Number(r.skills) || 0;
  const moves = Number(r.moves) || 0;
  const targetSwitches = Number(r.targetSwitches) || 0;
  const setSkillProcs = Number(r.setSkillProcs) || 0;
  const missRate = attacks > 0 ? misses / attacks : 0;
  const healRatio = taken > 0 ? heal / taken : 1;
  const sustainGap = Math.max(0, taken - heal);
  const causes = [];
  const recommendations = [];
  if (taken > damage && taken > 0) {
    causes.push('承傷高於輸出');
    recommendations.push('強化前排防禦、血量或嘲諷覆蓋');
  }
  // 隊伍裡明明有藥劑師、但本晚沒人受傷時，戰報原本照樣寫「補上治療角色」，玩家會以為補師沒作用。
  const squadUnits = state.battle?.defenders || state.world?.defenders || [];
  const squadHealers = squadUnits.filter(unit => unit.skillProfile === 'heal' || /heal|tonic|elixir|potion/i.test(String(unit.skill?.id || ''))).length;
  // 實機第 22 晚：藥劑師明明在守軍名單、也「戰鬥型／不嘲諷」，但治療量 0 而且全滅。
  // 真正原因是她 HP 53 開場就被 8 隻怪集火倒下 —— 原本的文案卻叫玩家「確認藥劑師設駐守防守」，
  // 玩家照做一百次也沒用。這裡先分辨「她是倒了」還是「根本沒參戰」。
  const squadHealersDown = squadUnits.filter(unit => (unit.skillProfile === 'heal' || /heal|tonic|elixir|potion/i.test(String(unit.skill?.id || ''))) && unit.dead).length;
  if (heal < taken * 0.6 && taken > 10) {
    if (squadHealers > 0 && heal === 0 && squadHealersDown > 0) {
      causes.push(`治療角色開場就被擊倒（${squadHealersDown} 名，血量太低撐不住集火），本晚治療量 0`);
      recommendations.push('先給治療角色加血裝備（她血量太低）、升級城牆吸收傷害，或先減少同時上場的脆皮人數');
    } else if (squadHealers > 0 && heal === 0) {
      // 真正的原因通常不是「沒人需要補」，而是補師被當工人留在鎮內（role: worker）沒參戰。
      causes.push('有治療角色但本晚治療量 0（補師沒實際參戰或沒人掉到需要補的血線）');
      recommendations.push('確認藥劑師設「駐守防守」而不是生產工人；承傷偏高時治療才有意義');
    } else if (squadHealers > 0) {
      // 已經有補師卻補不回來：問題在補師等級／治療裝備，不是「沒帶補師」。
      const healPct = Math.round((heal / Math.max(1, taken)) * 100);
      causes.push(`治療量跟不上承傷（覆蓋 ${healPct}%）`);
      recommendations.push(healPct >= 30
        ? '續航吃緊但還撐得住：連續兩晚失敗時先全隊休養，或換更高階藥劑師'
        : '補師等級與治療裝備偏低：可換更高階藥劑師，或先備好治療藥水');
    } else {
      causes.push('治療不足以覆蓋承傷');
      recommendations.push('補上治療角色或保留治療藥水');
    }
  }
  if (attacks > 0 && missRate >= 0.2) {
    causes.push('命中落差偏高');
    recommendations.push('檢查命中飾品、卡片或等級差距');
  }
  if (taunted === 0 && taken > 0) {
    causes.push('嘲諷未吸引目標');
    recommendations.push('安排盾職或前排嘲諷，確認站位');
  }
  if (statuses === 0 && (damage > 0 || taken > 0)) {
    causes.push('未觸發狀態效果');
    recommendations.push('攜帶中毒、燃燒、減益或控制角色測試');
  }
  if (attacks === 0 && damage === 0 && taken === 0) causes.push('尚無戰鬥資料');
  const text = `分析｜未命中 ${Math.round(missRate * 100)}%${causes.length ? `｜${causes.join('｜')}` : '｜節奏平穩'}`;
  return { report: r, metrics: { attacks, damage, taken, heal, crits, misses, statuses, taunted, skills, moves, targetSwitches, missRate, healRatio, sustainGap }, causes, recommendations, text };
}

function reportAdviceHtml(report) {
  const analysis = combatReportAnalysis(report);
  const { attacks, damage, taken } = analysis.metrics;
  if (attacks === 0 && damage === 0 && taken === 0) return '';
  const advices = analysis.recommendations.length ? analysis.recommendations : ['節奏平穩｜依怪物弱點調整'];
  return `<div class="loot-section report-advice"><span>戰報建議</span><div class="loot-chips">${advices.map(advice => `<span class="loot-chip">${advice}</span>`).join('')}</div></div>`;
}

function reportHtml(report) {
  const r = report || {};
  const analysis = combatReportAnalysis(r);
  const rows = [
    ['攻擊次數', r.attacks],
    ['我方傷害', r.damage],
    ['我方承受', r.taken],
    ['治療量', r.heal],
    ['暴擊', r.crits],
    ['未命中', r.misses],
    ['狀態觸發', r.statuses],
    ['我方中狀態', r.defenderStatused],
    ['嘲諷吸引', r.taunted],
    ['技能施放', r.skills],
    ['走位/狀態切換', r.moves],
    ['目標切換', r.targetSwitches],
    ['套裝技能觸發', r.setSkillProcs],
    ['首領機制觸發', r.mechanicProcs]
  ]; // v1193 機制行原本重複兩列
  // v1193 套裝特效狀態：已穿件數/啟動門檻明示（鐵衛 3/5 未啟動就不會計觸發，避免誤讀成沒數）
  const setStatusChips = [];
  try {
    const squadHeroes = (state.world?.defenders || []).map(d => heroById(d.uid)).filter(Boolean);
    const heroes = squadHeroes.length ? squadHeroes : worldDefenders();
    Object.values(SET_SKILLS).forEach(skill => {
      const worn = Math.max(0, ...heroes.map(h => wornSetCount(h, skill.setId)));
      if (worn >= 2) setStatusChips.push(`${EQUIP_SETS[skill.setId].name} ${worn}/${skill.need} 件${worn >= skill.need ? '特效啟動' : '特效未啟動'}`);
    });
  } catch (e) {}
  return `<div class="loot-section"><span>戰鬥回報</span><div class="loot-chips">${rows.map(([label, value]) => `<span class="loot-chip">${label} ${Number(value) || 0}</span>`).join('')}${setStatusChips.map(t => `<span class="loot-chip">${t}</span>`).join('')}</div><details class="report-desc" ${state.ui?.reportOpen?'open':''} ontoggle="state.ui.reportOpen=this.open"><summary>說明</summary><div class="stat-line muted">${analysis.text}</div>${reportAdviceHtml(r)}</details></div>`;
}

function statusLegendHtml() {
  return `<details class="loot-section" ${state.ui?.legendOpen?'open':''} ontoggle="state.ui.legendOpen=this.open"><summary>狀態圖例</summary><div class="loot-chips">${Object.entries(STATUS_DEFS).map(([id, def]) => `<span class="loot-chip">${def.label}：${STATUS_HINTS[id]}</span>`).join('')}</div></details>`;
}

const SIEGE_MID_WAVE = 5;

// 首領波（每 5 晚）在第 1～5 晚只會是「精英波」：新手那時通常只有 2 人、沒有治療，
// 真的塞一隻首領進去就是必敗，而且畫面上完全看不出是設計還是做壞。
// 從第 10 晚起才是真正的守城首領。所有「wave % 5」判斷都要走這一個入口，避免只在某處改到。
function specialNight(day) {
  const d = Math.max(0, Number(day) || 0);
  if (d < 7 || isSiegeBossWave(d)) return null;
  if (d % 7 === 3) return { id: 'blood-moon', name: '🌕 血月之夜', atkMult: 1.2, hpMult: 1.1, rewardMult: 1.5, desc: '怪物更兇，守住獎勵 +50%' };
  if (d % 7 === 6) return { id: 'harvest', name: '🌾 豐收之夜', atkMult: 0.85, hpMult: 0.9, rewardMult: 1.3, desc: '怪物較弱，守住獎勵 +30%' };
  if (d % 7 === 0) return { id: 'fog', name: '🌫️ 濃霧之夜', atkMult: 1.1, hpMult: 1.2, rewardMult: 1.4, desc: '怪物更耐打，守住獎勵 +40%' };
  return null;
}
function isSiegeBossWave(wave) {
  const w = Math.max(0, Number(wave) || 0);
  return w % 5 === 0 && w >= 10;
}

function siegeThreat(wave) {
  const w = Math.max(1, Math.round(Number(wave) || 1));
  const late = Math.max(0, w - SIEGE_MID_WAVE + 1);
  // 連敗救濟：新手（只有主角 + 保底同伴、沒治療）連兩晚撤退後就會卡在「資源 -20% → 更沒力 → 再撤退」。
  // 連續撤退 2 次起，敵人的數量與強度都會下調，贏一場就歸零。
  const streak = Math.max(0, Number(state?.stats?.defeatStreak) || 0);
  // 實機連敗到 18 晚仍然場場輸：原本救援上限只到 30% 減免，
  // 對「全普通職、沒有治療」的隊伍完全拉不回來。放寬到最多 55%。
  const relief = streak >= 1 ? Math.min(0.55, 0.1 * streak) : 0;
  const tier = w <= 4 ? 'tutorial' : w <= 8 ? 'mid' : 'late';
  // 實機試玩：原本 day5/day6 就算四人守城（含 Lv.8 主角）也必敗，
  // 因為怪物數量與 HP 長得比玩家的養成快。這裡把曲線壓到「練一練就守得住」。
  // 實機試玩到第 30 天：6 人守軍戰力 478 對敵 153，後期幾乎躺著守 → 第 25 天後再慢慢加壓，
  // 讓「建城／換裝／補治療」在後期仍然有意義，但不至於一下打回連敗。
  const deep = Math.max(0, w - 25);
  // 攻城強度改以「玩家自己的守軍戰力」為錨：實機第 65 晚，守軍戰力 400 出頭，
  // 首領卻已經長到 HP 920 —— 因為難度只看晚數，玩家練不動時晚數照樣往上加。
  // 現在拿守軍戰力對一條成長參考線：落後的隊伍敵人會被壓下來，練起來就自然回升（最多 +15%）。
  const squadPower = Math.max(1, accountStrength());
  // 實玩 D66：守軍戰力 620、敵方 scale 3.11、9 隻怪一晚承傷 1008 直接全滅。
  // 晚數一路加、玩家戰力卻只從 340 長到 620，期望值太快被晚數甩開 → 基準線改陡。
  // v750：參考線固定在「玩家目前的天數」，不是「正在計算的那一波」。
  // 平常 state.day === wave、結果完全一樣；但預覽未來波次（或測試直接算第 10 波）時，
  // 用當天參考線才不會出現「同一支守軍在第 10 波反而比第 1 波好打」的假象。
  const anchorDay = Math.max(1, Number(state?.day) || w);
  const expectedPower = 150 + anchorDay * 10;
  const powerRatio = squadPower / expectedPower;
  // v725：錨定玩家總強度是對的方向，但上限 1.15 等於「練到 D145、總強度 4350
  // 對上參考線 1600（2.7 倍）也只換到 +15%」，夜晚因此 10 秒結束、守城變成簽到。
  // 這裡改成「超出參考線的部分打折計入」：1.15 以內照舊 1:1，超出部分只算 30%，
  // 上限 1.6 —— 練得越強敵人越硬，但不會因為玩家練太快就被一拳打爆。
  const playerFactor = powerRatio <= 1.15
    ? Math.max(0.5, powerRatio)
    : Math.min(1.6, 1.15 + (powerRatio - 1.15) * 0.3);
  // 血量吃更重的權重：練到 2.7 倍參考線時，怪的總血量要跟著長到打得完 20 秒以上，
  // 否則夜晚會變成「5 秒清場、守城只是簽到」。上限 3.0 避免無限膨脹。
  // 下限 0.5 → 0.75：參考線 expectedPower 會隨晚數長大，落後的玩家 powerRatio 於是逐晚變小，
  // 0.5 的下限讓「第 10 晚的怪比第 1 晚還軟」，smoke 的「攻城曲線要遞增」也因此炸掉。
  // 打折照給（弱隊仍然比較好過），但不能把曲線本身吃掉。
  // v749：不再對「落後玩家」打折（原本 ratio < 1.15 會把怪物血量壓到 ×0.5～×0.75）。
  // 問題是參考線 expectedPower 隨晚數長大：不練功的玩家 ratio 逐晚變小，
  // 於是「第 10 晚的怪比第 1 晚還軟」——這在實際遊戲裡很荒謬，smoke 的遞增曲線也會炸。
  // 現在只有「練得比參考線強」才加血量（×1 起跳，上限 ×3），落後的救濟交給連敗 relief。
  // v758：實測練到 2.7 倍參考線時，單隻怪血量 ×1.9、再乘 9 隻，我方 39 秒打 6,203 仍清不完。
  // 係數 1.2 → 0.95、上限 3.0 → 2.6，讓「清得完」回到 30～45 秒，而不是靠撤退結束。
  const hpFactor = Math.max(1, Math.min(2.6, 1.15 + (powerRatio - 1.15) * 0.95));
  const baseCount = Math.max(2, Math.min(
      w <= 8 ? 3
        : w <= 20 ? Math.min(9, 3 + Math.ceil((w - 9) / 2))
          // 實機第 23 晚：4 人守軍、主角 Lv.5、沒有治療，前晚 4 隻已經全滅，
          // 這一晚直接跳到 7 隻（20 晚前是 4 隻、21 晚起吃「8 隻上限」）。
          // 一次跳 3 隻玩家根本沒有中間的練功窗口 → 改成 20 晚後每 6 晚 +1，
          // 30 晚才回到 8 隻。
          // v758 實測 D146/D147（8 人守軍、戰力 2565、1 補師）：非首領夜固定 9 隻，
          // 承傷 3,310／3,783 連續兩晚撤退，而第 145 晚（首領波只有 5 隻）卻輕鬆過。
          // 「平常夜比首領夜更硬」完全反了 → 後期非首領夜上限 9 → 7。
          : Math.min(7, 5 + Math.floor((w - 20) / 8)),
      2 + Math.ceil(w * 0.5),
      Math.min(10, 8 + Math.floor(deep / 5)),
      // 實機第 51～56 晚（4 人守軍、總戰力 487）：8 隻怪同時圍上來，一晚承傷 739～886、
      // 攻擊只有 21～47 次，撐不住就直接撤退。修掉跨夜殘血後這已經是「真實長戰」，
      // 但 4 人打 2 倍數量的怪還是過硬 → 4 人最多 7 隻、5 人 9 隻（×1.75）。
      // 怪數也不能看「今晚派幾個人」：那同樣能被少派人鑽空子。
      // 改成看名冊上限（兵營）—— 名額是你花資源升上來的真實力。
      Math.max(3, Math.round(fieldCap() * 1.15) - (playerFactor < 0.7 ? 1 : 0))
    ));

  // v1189 攻城怪隨章節變強：破關後每攻略一區第二章 +5%（上限+50%），前期不卡牆、後期不升級佈置守不住
  const ch2Cleared = WORLD_ZONES.filter(z => z.chapter === 2 && state?.stats?.clearedZones?.[z.id]).length;
  const chapterFactor = 1 + Math.min(0.5, ch2Cleared * 0.05) + (state?.endingDone ? 0.1 : 0);
  // v1196 後期溢出加壓：powerRatio 約 6（第26晚 Lv.90+ 名冊）時 hpFactor/atkMult 上限早已飽和，
  // 攻城怪總血量約 2000、8 秒清場、弱駐守/無建築也輕鬆守住。超出 2.5 倍參考線的部分再折算，
  // 血量上限 +85%、攻擊上限 +45%，前期（ratio<=2.5）完全不動，真檔不調到必破。
  const endgameHpPush = 1 + Math.min(0.85, Math.max(0, powerRatio - 2.5) * 0.2);
  const endgameAtkPush = 1 + Math.min(0.45, Math.max(0, powerRatio - 2.5) * 0.12);
  return {
    wave: w,
    tier,
    chapterFactor,
    // 第 25 天後敵人也會慢慢變多（上限 10），否則後期永遠是 8 隻、越打越沒壓力。
    // 起步期（1～8 晚）玩家通常只有 2 人、主角還只有 Lv.2～4 且沒裝備，
    // 6 隻怪圍 2 個人的結果是「主角一定倒、然後全員撤退」，連兩晚就卡死。
    // 這裡把起步期的怪數壓到 2→3 隻，第 9 晚之後才回到正常曲線。
    // 實機第 18 晚：3 人守軍（主角 Lv.3、凱洛 Lv.3、伐木者 Lv.2）對上 8 隻怪，
    // 打 507 傷害、承傷 220 仍然全滅 —— 3 人清不掉 8 隻的總血量，城牆先被打爆。
    // 「人數吃虧」不能只在預估列寫警告，敵人數量要真的跟守軍人數掛鉤：
    // 守軍 3 人最多 6 隻、4 人 8 隻、5 人以上才 10 隻。少於 3 人也給 3 隻上限，避免一開場就無解。
    // 實況：spawnNight 用 `Math.max(3, enemyCount - (首領波 ? 4 : 0))` 決定真的來幾隻，
    // 但預估列直接印 threat.enemyCount → 新檔預估「2 隻」實際 3 隻、首領波預估「7 隻」實際 3 隻。
    // 玩家第一晚就發現數字對不上，之後的預估全不可信。這裡統一成同一個數字。
    enemyCount: Math.max(2, baseCount - Math.min(2, Math.max(0, streak - 1))),
    // 真正會出現在場上的數量（spawnNight 的規則）：首領波少 4 隻小怪，最少 3 隻。
    actualCount: Math.max(3, Math.max(2, baseCount - Math.min(2, Math.max(0, streak - 1))) - (isSiegeBossWave(w) ? 4 : 0)),
    // v542 修掉「快照每幀把守軍血量補滿」之後，夜晚才第一次變成真打：
    // 同一個第 43 晚從「輕鬆守住」變成 6 人全撤退（承傷 863、治療 65）。
    // 這裡把中後期曲線壓回真實戰鬥該有的難度：怪的傷害與血量成長都調緩，
    // 讓「6 人中等編成 + 1 補師」能守住普通夜，首領波才需要補牆、補裝備。
    // 第 9 晚是斷崖：起步保護在第 8→9 晚一刀切掉，怪物同時換成更硬的模板，
    // 實機第 8 晚承傷 7、第 9 晚承傷 222（直接全滅）。保護改成從第 9 晚線性淡出到第 14 晚。
    earlyGuard: w <= 8 ? 0.65 : Math.max(0.65, Math.min(1, 1 - Math.max(0, 14 - w) * 0.07)),
    // v725：血量用比攻擊更陡的係數。原因是「打不打得動」取決於我方輸出，
    // 而我方輸出跟裝備一起暴漲（D145 守軍戰力 2367、單隻怪只有 730 血，5 隻 10 秒清光）。
    // 攻擊維持 playerFactor（1.6 上限），避免一次拉太硬直接秒人。
    powerRatio,
    // v728：戰鬥長度補正（只影響怪物血量）。值放在 threat 裡，預估列與生成共用同一個數字，
    // 不然「預估敵方戰力」會跟實際打起來的硬度對不上。
    hpLengthPush: Math.min(w <= 8 ? 1.3 : 2.0, Math.max(1, 1 + (Math.max(0, powerRatio - 1.3)) * 0.75)), // v1168 前期血量不再拖長
    special: specialNight(w),
    hpScale: endgameHpPush * chapterFactor * (specialNight(w)?.hpMult || 1) * (1 + (w <= 20 ? w * 0.024 : 0.48 + (w - 20) * 0.010) + late * 0.003) * (1 + Math.min(0.3, deep * 0.004)) * (1 - relief * 0.5) * hpFactor,
    playerFactor,
    // 起步期教學保護：實機第 5～7 晚連續撤退，血量交換是「我方 194 傷害／承傷 215」，
    // 兩隻角色 209 總血被 3 隻小怪磨光。起步期（1～8 晚）敵人傷害再降 35%，
    // 讓玩家有餘裕去建城牆、補裝備、開引導任務，而不是每晚上線看角色躺下。
    // 實機第 12 晚：5 隻怪在「六回合內」打出 218 承傷（我方總血 217），戰鬥約 6 秒就結束，
    // 我方只打出 5 次攻擊 —— 也就是「一開場就被集火打死」，玩家看到的是滿血進場、瞬間躺平。
    // 中前期基礎傷害再降（0.45 → 0.35），讓 5 隻怪的火力落在 8 秒以上，玩家才有時間清怪。
    combatScale: endgameAtkPush * chapterFactor * (0.45 + (w <= 20 ? w * 0.02 : 0.4 + (w - 20) * 0.012) + late * 0.002) * (w <= 8 ? 0.65 : Math.max(0.65, Math.min(1, 1 - Math.max(0, 14 - w) * 0.07))) * (1 + Math.min(0.32, deep * 0.004)) * (1 - relief) * (0.72 + 0.28 * playerFactor) * (w <= 8 ? 1 : 1 + Math.min(0.35, (w - 8) * 0.02)), // v1178 第9晚起守城漸進加壓，前8晚不動
    relief, defeatStreak: streak,
    // 只調 combatScale 對「整數化的怪物 atk」幾乎沒用：12 × 0.68 和 12 × 0.63 都會四捨五入成 8，
    // 所以第 12、13 晚明明調降了係數，實機承傷還是 218 / 220。這裡改成在 atk 上再乘一個折扣，
    // 前期（1～8 晚）0.6、9～14 晚 0.75，15 晚之後恢復 1。
    // v726：攻速／傷害要跟上「玩家練得比參考線快」的部分，否則 D145 一場只承傷 491，
    // 五隻怪打 25 下等於在幫玩家抓癢。這裡用同一個 powerRatio，但只取 0.75 倍、上限 1.9，
    // 讓「練太強 → 怪更痛」成立，同時避免一刀回到必敗。
    atkMult: (specialNight(w)?.atkMult || 1) * (w <= 8 ? 1.05 : w <= 14 ? 0.95 : 1)
      * (tier === 'late' ? Math.min(1.65, Math.max(1, powerRatio * 0.68)) : 1), // v1178 後期攻城攻擊跟上玩家強度
    // 前期怪血太薄：8 人滿編 7 次攻擊就清完 3 隻、承傷 0，戰報看起來像「怪物沒打人」。
    // 教學期血量提到 1.9 倍，讓 D1–8 也能打到 12～20 次攻擊、承傷落在個位數到十幾。
    bodyHpMult: tier === 'tutorial' ? 1.4 : w <= 14 ? 1.35 : tier === 'mid' ? 1.2 : 1.3, // v1168 教學期血量下修
    reinforcementCount: Math.min(1 + Math.floor(w / 4) + Math.floor(late / 4), 4),
    reinforcementScale: 0.8 + w * 0.06 + late * 0.03
  };
}

// ===== v1189 家園完整設計（楊城市拍板）=====
// 佈置格 4×4（plot-1..16）；最下排 plot-13..16 是進攻路線前線。
function plotGridIndex(plot) { const i = PLOT_IDS.indexOf(plot); return i >= 0 ? i : -1; }
function isFrontlinePlot(plot) { return plotGridIndex(plot) >= 12; }
function adjacentBuildingIds(id) {
  const plot = homeBuildingState(id)?.plot; const i = plotGridIndex(plot);
  if (i < 0) return [];
  const r = Math.floor(i / 4), c = i % 4, out = [];
  [[r - 1, c], [r + 1, c], [r, c - 1], [r, c + 1]].forEach(([rr, cc]) => {
    if (rr < 0 || rr > 3 || cc < 0 || cc > 3) return;
    const occ = buildingAtPlot(PLOT_IDS[rr * 4 + cc], id);
    if (occ) out.push(occ.id);
  });
  return out;
}
// 相鄰加成：生產相鄰倉庫產量+20%；箭塔/陷阱相鄰城牆傷害+20%
function buildingAdjacencyBonus(id) {
  const def = HOME_BUILDING_DEFS.find(d => d.id === id);
  if (!def || !homeBuildingState(id)?.plot) return 0;
  const adj = adjacentBuildingIds(id);
  if (def.kind === 'production' && adj.includes('warehouse')) return 0.2;
  if ((id === 'tower' || id === 'trap') && adj.includes('wall')) return 0.2;
  return 0;
}
function buildingDamaged(id) {
  const until = Number(state.home?.damaged?.[id]) || 0;
  return until >= state.day;
}
function productionMultFor(id) {
  let mult = 1 + buildingAdjacencyBonus(id);
  if (buildingDamaged(id)) mult *= 0.5; // 受損產量減半，修復或隔天自動修好
  if ((Number(state.home?.prodPenaltyDay) || 0) === state.day) mult *= 0.9; // 攻破隔天生產-10%
  return mult;
}
function homeLayoutInfo() {
  const placed = HOME_BUILDING_DEFS.filter(d => homeBuildingState(d.id)?.plot);
  const adjacencyCount = placed.filter(d => buildingAdjacencyBonus(d.id) > 0).length;
  const frontlineCount = placed.filter(d => ['tower', 'trap', 'wall'].includes(d.id) && isFrontlinePlot(homeBuildingState(d.id).plot)).length;
  const totalLevels = placed.reduce((s, d) => s + (homeBuildingState(d.id).level || 1), 0);
  const score = Math.min(100, placed.length * 5 + adjacencyCount * 10 + frontlineCount * 10 + totalLevels * 2);
  const borrowedCount = defenders().filter(h => state.home?.borrowed?.[h.uid]).length;
  // 佈置評分換遠征加成（最高+10%）；駐守借遠征隊的人時加成打折一半，畫面講清楚
  const expeditionBonus = (score / 100) * 0.10 * (borrowedCount ? 0.5 : 1);
  const damagedIds = placed.filter(d => buildingDamaged(d.id)).map(d => d.id);
  return { score, adjacencyCount, frontlineCount, placedCount: placed.length, totalLevels, borrowedCount, expeditionBonus, damagedIds,
    expeditionCount: worldDefenders().length, defenseCount: defenders().length };
}
function repairBuilding(id) {
  const def = HOME_BUILDING_DEFS.find(d => d.id === id);
  if (!def || !buildingDamaged(id)) return;
  const level = homeBuildingState(id)?.level || 1;
  const cost = { wood: 3 + level, stone: 3 + level };
  if (!payCost(cost)) return;
  delete state.home.damaged[id];
  addLog(`🔧 ${def.name} 修復完成，產量恢復（花費 ${resourceEntriesText(cost, { sep: ' / ' })}）。`);
  afterChange();
}
function claimLayoutReward() {
  const info = homeLayoutInfo();
  if ((Number(state.home.layoutClaimDay) || 0) === state.day) { addLog('佈置獎勵今天已領取，明天再來。'); render(); return; }
  if (info.score <= 0) { addLog('先把建築放上空地，佈置評分才有獎勵。'); render(); return; }
  state.home.layoutClaimDay = state.day;
  const coin = info.score, wood = Math.floor(info.score / 10), stone = Math.floor(info.score / 10);
  state.resources.coin = (state.resources.coin || 0) + coin;
  state.resources.wood = (state.resources.wood || 0) + wood;
  state.resources.stone = (state.resources.stone || 0) + stone;
  clampResources();
  addLog(`佈置評分 ${info.score}/100：每日獎勵金幣 ${coin}、木材 ${wood}、石頭 ${stone}；遠征加成 +${Math.round(info.expeditionBonus * 100)}%。`);
  afterChange();
}

function defenseBuildingBonuses() {
  const wall = state.defense.wall;
  const tower = state.defense.tower;
  const barracks = state.defense.barracks;
  const trap = state.facilities.trap;
  const wallLevel = wall.plot ? Number(wall.level) || 1 : 0;
  const towerLevel = tower.plot ? Number(tower.level) || 1 : 0;
  const barracksLevel = barracks.plot ? Number(barracks.level) || 1 : 0;
  const trapLevel = trap.plot ? Number(trap.level) || 1 : 0;
  // v1189 防線位置：塔/陷阱在前線（進攻路線）傷害+30%、相鄰城牆再+20%；城牆在前線吸收+30%
  const frontMult = id => isFrontlinePlot(homeBuildingState(id)?.plot) ? 1.3 : 1;
  const wallHp = wallLevel > 0 ? Math.round(wallLevel * 18 * frontMult('wall')) : 0; // v1178 城牆一蓋就有感（原 Lv.1 給 0）
  const wallDef = wallLevel > 0 ? (wallLevel - 1) * 2 : 0;
  const towerAtk = towerLevel > 0 ? Math.round(towerLevel * 3 * frontMult('tower') * (1 + buildingAdjacencyBonus('tower'))) : 0; // v1178 箭塔一蓋就有感（原 Lv.1 給 0）
  const barracksHp = barracksLevel > 0 ? (barracksLevel - 1) * 8 : 0;
  const barracksAtk = barracksLevel > 0 ? barracksLevel - 1 : 0;
  const trapDamage = trapLevel > 0 ? Math.round(trapLevel * 14 * frontMult('trap') * (1 + buildingAdjacencyBonus('trap'))) : 0; // v1178 陷阱開場傷害有感
  const bonusPower = Math.round((wallHp + barracksHp) / 20 + wallDef * 1.8 + (towerAtk + barracksAtk) * 2.2);
  return { wallLevel, towerLevel, barracksLevel, trapLevel, wallHp, wallDef, towerAtk, barracksHp, barracksAtk, trapDamage, bonusPower };
}

function applyHomeDefenseBonuses(defender) {
  const bonus = defenseBuildingBonuses();
  const hpBonus = bonus.wallHp + bonus.barracksHp;
  const atkBonus = bonus.towerAtk + bonus.barracksAtk;
  defender.hp += hpBonus;
  defender.maxHp += hpBonus;
  defender.def += bonus.wallDef;
  defender.atk += atkBonus;
  defender.power = Math.max(0, Math.round((defender.power || 0) + bonus.bonusPower));
  return bonus;
}

function defensePower() {
  const towerBonus = state.defense.tower.plot ? state.defense.tower.power : 0;
  return defenders().reduce((sum, h) => sum + combatPower(h), 0) + towerBonus + defenseBuildingBonuses().bonusPower;
}

// 隱藏的「帳號總強度」：攻城強度的錨點，數字不顯示給玩家。
// 你點出的漏洞：原本拿「當晚守軍戰力」當錨，玩家只要故意少派人、讓主力掛傷，
// 今晚的敵人就自動變弱 —— 空城反而最安全。這裡改成只算「你真正養出來的東西」：
// 全名冊（含候補、含傷兵）的實戰力、裝備、建築，跟你今晚派幾個人上場無關。
function accountStrength() {
  const all = Array.isArray(state.roster) ? state.roster : [];
  // 只取「最強的 fieldCap() 個人」（＝你真正能上場的上限），不是全名冊總和：
  // 全名冊會讓「抽到一堆用不上的新兵」也把敵人養強，變成抽卡反而害自己。
  // 也不看傷兵狀態，掛傷不會讓今晚的怪變弱。
  const topPower = all
    .map(h => combatPower(h))
    .sort((a, b) => b - a)
    .slice(0, Math.max(2, fieldCap()))
    .reduce((sum, v) => sum + v, 0);
  const towerPower = state.defense?.tower?.plot ? (state.defense.tower.power || 0) : 0;
  const wallPower = state.defense?.wall?.plot ? Math.round((state.defense.wall.maxHp || state.defense.wall.hp || 0) * 0.05) : 0;
  const barracksPower = (state.defense?.barracks?.level || 0) * 10;
  // 收集度與大世界推進原本也折算成「總強度」（codex ×2、區域 ×10，上限 200）。
  // 實玩 D67：圖鑑收到 40+ 隻重複角色，明明場上戰力沒變，playerFactor 被推到 1.15，
  // 敵人直接被判定「你已經很強」而加壓 —— 抽卡反而害自己。改成只算真正能上場的東西。
  return Math.max(1, Math.round(topPower + towerPower + wallPower + barracksPower));
}

function worldSkillBarHtml() {
  const heroes = worldDefenders();
  if (!heroes.length) return '<span class="muted">尚未指派大世界角色</span>';
  return heroes.map(h => {
    const job = JOBS.find(j => j.id === h.job);
    const cd = h.worldSkillCooldown || 0;
    if (!job || !job.skill) return `<span class="chip">${h.name} 支援</span>`;
    return `<button type="button" data-action="world-skill" data-id="${h.uid}" ${cd > 0 ? 'disabled' : ''}>${job.skill.name}${cd > 0 ? `（${cd}）` : ''}</button>`;
  }).join(''); // v1178 自動練功鈕移到出征操作列固定可見（原在技能列深處判定 not_visible）
}

function worldPower() {
  return worldDefenders().reduce((sum, h) => sum + combatPower(h), 0);
}

function zoneById(id) {
  return WORLD_ZONES.find(z => z.id === id) || WORLD_ZONES[0];
}

function currentZone() {
  return zoneById(state.world && state.world.zoneId);
}

// 大世界一鍵組隊要對標的「這區大概多強」。野怪是出發時才擲出來的，
// 這裡用區域等級上限粗估（Lv.10 → 約 230），只用來決定要派幾個人、值不值得出發。
function zoneThreatEstimate(zone = currentZone()) {
  const lvMax = Math.max(...(String(zone.level || 'Lv.1').match(/\d+/g) || ['1']).map(Number));
  return Math.max(80, Math.round(lvMax * 20 * 1.15));
}

function selectWorldZone(zoneId) {
  const z = zoneById(zoneId);
  try { localStorage.setItem('prism-selected-zone' + slotSuffix(SAVE_SLOT), z.id); } catch (e) {} // v1173 選區獨立持久化，stale 擋存檔時重整也不被吃掉
  state.world.zoneId = z.id;
  state.world.zone = z.name;
  state.world.zoneLevel = z.level;
  state.world.zoneDesc = z.desc;
  if (!zoneUnlocked(z)) {
    addLog(`尚未解鎖 ${z.name}，${zoneLockReasonText(z)}。`);
    afterChange();
    return false;
  }
  state.world.zone = z.name;
  state.world.zoneLevel = z.level;
  state.world.zoneDesc = z.desc;
  afterChange();
  return true;
}

function mapNodeKind(node) {
  if (node.includes('首領')) return '首領入口';
  if (node.includes('迷宮')) return '迷宮入口';
  if (node.includes('採集') || node.includes('礦') || node.includes('釣魚') || node.includes('海水')) return '採集據點';
  if (node.includes('傳送')) return '傳送據點';
  if (node.includes('寶箱')) return '寶箱據點';
  if (node.includes('商店') || node.includes('旅店') || node.includes('鍛造') || node.includes('工匠') || node.includes('市集') || node.includes('鎮') || node.includes('小屋') || node.includes('營地')) return '城鎮設施';
  return '探索據點';
}

function openMapNodeModal(zoneId, nodeIndex) {
  const zone = zoneById(zoneId);
  const node = zone.nodes[Number(nodeIndex)];
  if (!zone || !node) return;
  const kind = mapNodeKind(node);
  openModal(`<h2>📍 ${node}</h2>
    <p class="muted">所屬區域：${zone.name}｜${zone.level}｜${zone.biome}</p>
    <p class="muted">節點類型：${kind}</p>
    <p class="muted">${zone.desc}</p>
    <p class="muted">原型說明：此節點目前做為地圖脈絡與探索目標標記；尚未接入自由走位、資源刷新、寶箱獎勵或迷宮流程。後續可依節點類型擴充互動。</p>
    <div class="unit-actions"><button data-close>返回地圖</button></div>`);
}

function playerHero() {
  return state.roster.find(hero => hero.isPlayer) || null;
}

function finalBossGateState() {
  const hero = playerHero();
  const currentStage = Number(hero?.advanceStage || 0);
  const currentLevel = Number(hero?.level || 0);
  const expToRequiredLevel = hero ? expToReachLevel(hero, FINAL_BOSS_REQUIRED_LEVEL) : 0;
  const passed = Boolean(hero && hero.job !== 'traveler' && currentStage >= FINAL_BOSS_REQUIRED_STAGE && currentLevel >= FINAL_BOSS_REQUIRED_LEVEL);
  const reasons = [];
  if (!hero) {
    reasons.push('尚未建立主角');
  } else {
    if (hero.job === 'traveler') reasons.push('尚未選擇轉職分支');
    if (currentStage < FINAL_BOSS_REQUIRED_STAGE) reasons.push(`主角需完成四轉（Stage ${FINAL_BOSS_REQUIRED_STAGE}，目前 Stage ${currentStage}）`);
    if (currentLevel < FINAL_BOSS_REQUIRED_LEVEL) reasons.push(`主角需達 Lv.${FINAL_BOSS_REQUIRED_LEVEL}（目前 Lv.${currentLevel}，尚差 ${expToRequiredLevel} EXP）`);
  }
  return {
    requiredStage: FINAL_BOSS_REQUIRED_STAGE,
    requiredLevel: FINAL_BOSS_REQUIRED_LEVEL,
    currentStage,
    currentLevel,
    expToRequiredLevel,
    passed,
    reasons,
    reason: reasons.join('｜')
  };
}

function finalBossGateProgression() {
  const gate = finalBossGateState();
  const hero = playerHero();
  if (!hero) {
    return { ...gate, heroUid: null, currentJob: null, remainingStages: 0, needsBranch: true, travelerCrystalsNeeded: 0, essenceNeeded: 0, coinNeeded: 0, essenceHave: 0, coinHave: 0, essenceGap: 0, coinGap: 0, blockers: [...gate.reasons] };
  }

  const currentStage = Number(hero.advanceStage || 0);
  const needsBranch = hero.job === 'traveler';
  const remainingStages = Math.max(0, FINAL_BOSS_REQUIRED_STAGE - currentStage);
  const crystalsNeeded = Math.max(0, remainingStages + (needsBranch ? 1 : 0) - (state.advancement.traveler || 0));
  let essenceNeeded = needsBranch ? 1 : 0;
  let coinNeeded = needsBranch ? 35 : 0;
  for (let stage = Math.max(currentStage, 1) + 1; stage <= FINAL_BOSS_REQUIRED_STAGE; stage += 1) {
    essenceNeeded += stage;
    coinNeeded += 20 + stage * 15;
  }
  const essenceHave = Number(state.resources.essence || 0);
  const coinHave = Number(state.resources.coin || 0);
  const essenceGap = Math.max(0, essenceNeeded - essenceHave);
  const coinGap = Math.max(0, coinNeeded - coinHave);
  const blockers = [...gate.reasons];
  if (crystalsNeeded > 0) blockers.push(`主角轉職結晶尚需 ${crystalsNeeded} 個`);
  if (essenceGap > 0) blockers.push(`轉職素材 essence 尚需 ${essenceGap}`);
  if (coinGap > 0) blockers.push(`轉職金幣尚需 ${coinGap}`);

  return {
    ...gate,
    heroUid: hero.uid,
    currentJob: hero.job,
    remainingStages,
    needsBranch,
    travelerCrystalsNeeded: crystalsNeeded,
    essenceNeeded,
    coinNeeded,
    essenceHave,
    coinHave,
    essenceGap,
    coinGap,
    blockers
  };
}

function zoneUnlocked(zone) {
  const clearedCount = Object.keys(state.stats?.clearedZones || {}).length;
  if (zone.chapter === 2) {
    // v1185 第二章：破關＋攻略前區＋首領討伐數逐區開，不純天數；美術未齊的區先鎖（不進破圖畫面）
    if (!zone.artReady) return false;
    if (!state.endingDone) return false;
    if (zone.prevZone && !state.stats?.clearedZones?.[zone.prevZone]) return false;
    return (Number(state.stats?.bossKills) || 0) >= (zone.requiresBossKills || 0);
  }
  if (FINAL_ZONE_IDS.includes(zone.id) && !finalBossGateState().passed) return false;
  return state.day >= zone.unlockDay && clearedCount >= (zone.requiresCleared || 0);
}
function chapter2ClearedCount() { return WORLD_ZONES.filter(z => z.chapter === 2 && state.stats?.clearedZones?.[z.id]).length; }

function zoneLockReasonText(targetZone) {
  const clearedCount = Object.keys(state.stats?.clearedZones || {}).length;
  const reasons = [];
  if (targetZone.chapter === 2) {
    if (!targetZone.artReady) reasons.push('美術製作中·下一批開放');
    if (!state.endingDone) reasons.push('需先破關（討伐兩名滅世首領）');
    if (targetZone.prevZone && !state.stats?.clearedZones?.[targetZone.prevZone]) reasons.push(`需先攻略${WORLD_ZONES.find(z => z.id === targetZone.prevZone)?.name || '前區'}`);
    if ((Number(state.stats?.bossKills) || 0) < (targetZone.requiresBossKills || 0)) reasons.push(`需首領討伐 ${targetZone.requiresBossKills}（${Number(state.stats?.bossKills) || 0}/${targetZone.requiresBossKills}）`);
    return reasons.join('｜');
  }
  if (state.day < targetZone.unlockDay) reasons.push(`第 ${targetZone.unlockDay} 天解鎖`);
  if (targetZone.requiresCleared && clearedCount < targetZone.requiresCleared) reasons.push(`需攻略 ${targetZone.requiresCleared} 區（${clearedCount}/${targetZone.requiresCleared}）`);
  if (FINAL_ZONE_IDS.includes(targetZone.id)) {
    const gate = finalBossGateState();
    if (!gate.passed) reasons.push(gate.reason);
  }
  return reasons.join('｜');
}

function worldExpGain(zone, isBoss = false) {
  if (zone?.chapter === 2) { const g = Math.round((Number(zone.minLevel) || 95) * 7); return isBoss ? Math.round(g * 1.6) : g; } // v1185 新區 EXP 跟 Lv.100+ 門檻
  const base = isEarlyRegularZone(zone) ? 7 : 3;
  const minLevel = Number(zone?.minLevel) || 1;
  // 野外是主要練功來源，卻固定只給 7：等級一高就完全追不上門檻。
  const scaled = Math.round(minLevel * 20 * 0.06); // v1178 用線性基準，避免新門檻曲線把結算 EXP 一起放大
  const gain = Math.max(base + Math.floor(minLevel / 8) + (isBoss ? 4 : 0), scaled); // v1168 EXP 隨區域等級成長，v1170 小幅下調
  // 首領戰要花 25 體力、3-4 分鐘，經驗卻只跟野外一樣，玩家沒有理由打王。
  // 首領經驗 x1.6（其餘獎勵不動），讓打王本身也是一條養成路線。
  return isBoss ? Math.round(gain * 1.6) : gain;
}

function targetEnemy() {
  const w = state.world;
  return w.enemies.find(e => e.eid === w.targetEid && e.hp > 0) || w.enemies.find(e => e.hp > 0);
}

function aliveWorldEnemies() {
  return (state.world.enemies || []).filter(e => e.hp > 0);
}

function nearestAliveEnemy() {
  const enemies = aliveWorldEnemies();
  const defenders = (state.world.defenders || []).filter(d => !d.dead);
  const anchor = defenders[0]?.visual || { x: 22, y: 50 };
  return enemies.sort((a, b) => {
    const va = a.visual || { x: 78, y: 50 };
    const vb = b.visual || { x: 78, y: 50 };
    const da = Math.hypot((va.x || 78) - anchor.x, (va.y || 50) - anchor.y);
    const db = Math.hypot((vb.x || 78) - anchor.x, (vb.y || 50) - anchor.y);
    return da - db;
  })[0];
}

function autoHuntActive() {
  return autoHuntEnabled;
}
// v1175：同伴彈窗逐個指派遠征時，自動續打在彈窗後開戰（隊伍未組滿就打、首敗）。
// 任何 modal 開啟期間不自動開戰、不自動接戰；關閉後才續。
function modalOpen() { try { const b=document.getElementById('modalBackdrop'); return Boolean(b && !b.classList.contains('hidden')); } catch(e){ return false; } }

const PATHFIND_GRID_SIZE = 10;
const BLOCKED_PATH_CELLS = new Set(['2,2', '7,2', '2,7', '7,7', '4,4', '5,5']);

function pathGridClamp(value) {
  return Math.max(0, Math.min(PATHFIND_GRID_SIZE - 1, Math.round(value)));
}

function pathCell(point) {
  return [
    pathGridClamp(Math.floor((point?.x ?? 50) / 10)),
    pathGridClamp(Math.floor((point?.y ?? 50) / 10))
  ];
}

function blockedPathCell(x, z) {
  return BLOCKED_PATH_CELLS.has(`${x},${z}`);
}

function passablePathPoint(point) {
  const [x, z] = pathCell(point);
  return !blockedPathCell(x, z);
}

function nearestFreePathPoint(point) {
  if (passablePathPoint(point)) return { x: point.x, y: point.y };
  for (let radius = 1; radius <= 3; radius += 1) {
    for (let dx = -radius; dx <= radius; dx += 1) {
      for (let dz = -radius; dz <= radius; dz += 1) {
        const x = pathGridClamp(Math.floor((point?.x ?? 50) / 10) + dx);
        const z = pathGridClamp(Math.floor((point?.y ?? 50) / 10) + dz);
        if (!blockedPathCell(x, z)) return { x: x * 10 + 5, y: z * 10 + 5 };
      }
    }
  }
  return { x: 50, y: 50 };
}

function pathHeuristic(a, b) {
  const [ax, az] = a.split(',').map(Number);
  const [bx, bz] = b.split(',').map(Number);
  return Math.abs(ax - bx) + Math.abs(az - bz);
}

function findPath(start, goal) {
  const safeStart = nearestFreePathPoint(start || { x: 22, y: 50 });
  const safeGoal = nearestFreePathPoint(goal || { x: 50, y: 50 });
  const startKey = pathCell(safeStart).join(',');
  const goalKey = pathCell(safeGoal).join(',');
  if (startKey === goalKey) return [safeGoal];

  const open = [{ key: startKey, g: 0, h: pathHeuristic(startKey, goalKey), parent: null }];
  const closed = new Set();
  const gScore = new Map([[startKey, 0]]);

  while (open.length) {
    open.sort((a, b) => (a.g + a.h) - (b.g + b.h));
    const current = open.shift();
    if (current.key === goalKey) {
      const cells = [];
      let node = current;
      while (node) { cells.unshift(node.key); node = node.parent; }
      return cells.slice(1).map(key => {
        const [x, z] = key.split(',').map(Number);
        return { x: x * 10 + 5, y: z * 10 + 5 };
      }).concat([safeGoal]);
    }
    closed.add(current.key);
    const [cx, cz] = current.key.split(',').map(Number);
    [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([dx, dz]) => {
      const nx = cx + dx;
      const nz = cz + dz;
      if (nx < 0 || nz < 0 || nx >= PATHFIND_GRID_SIZE || nz >= PATHFIND_GRID_SIZE || blockedPathCell(nx, nz)) return;
      const nextKey = `${nx},${nz}`;
      if (closed.has(nextKey)) return;
      const tentative = (gScore.get(current.key) || 0) + 1;
      if (!gScore.has(nextKey) || tentative < gScore.get(nextKey)) {
        gScore.set(nextKey, tentative);
        open.push({ key: nextKey, g: tentative, h: pathHeuristic(nextKey, goalKey), parent: current });
      }
    });
  }
  return [safeGoal];
}

function randomPatrolPoint() {
  let point = { x: 50, y: 50 };
  for (let attempt = 0; attempt < 12; attempt += 1) {
    point = { x: 15 + Math.random() * 70, y: 32 + Math.random() * 36 };
    if (passablePathPoint(point)) return point;
  }
  return nearestFreePathPoint(point);
}

function rangedWorldUnit(unit) {
  return ['archer', 'mage', 'priest', 'rogue', 'summoner', 'silveredge', 'doomgiver', 'batranger', 'tideclockalchemist', 'midnightnecromancer', 'abyssqueen', 'foresthunter', 'magicapprentice', 'saif', 'xiya', 'roen', 'crimsonembercannon', 'waltzgunner'].includes(unit.job);
}

function nearestLootDrop(visual, drops) {
  if (!drops?.length) return null;
  return drops.reduce((best, drop) => {
    const distance = Math.hypot((drop.x - visual.x || 0), (drop.y - visual.y || 0));
    return !best || distance < best.distance ? { drop, distance } : best;
  }, null)?.drop;
}

function updateAutoHunt() {
  const w = state.world;
  if (!LEGACY_COMBAT_METHOD || !autoHuntActive()) return;
  if (w.mode === 'roam') {
    if (modalOpen()) return; // v1175 指派中不自動接戰
    const roamingTarget = nearestAliveEnemy();
    if (roamingTarget) beginWorldCombat(roamingTarget.eid);
    return;
  }
  if (w.mode !== 'combat') return;
  const defenders = w.defenders.filter(d => !d.dead);
  if (!defenders.length) return;
  const target = nearestAliveEnemy();
  if (target) w.targetEid = target.eid;

  defenders.forEach((defender, index) => {
    if (defender.potionCooldown > 0) defender.potionCooldown -= 1;
    defender.sp = defender.sp ?? defender.maxSp ?? 100;
    defender.maxSp = defender.maxSp ?? 100;
    const hpRatio = defender.hp / Math.max(1, defender.maxHp);
    const needHp = hpRatio < 0.5;
    const needSp = defender.sp < 30;
    const useHpPotion = needHp && state.potions.hp > 0;
    const useSpPotion = !needHp && needSp && state.potions.sp > 0;
    if ((useHpPotion || useSpPotion) && defender.potionCooldown <= 0) {
      if (useHpPotion) {
        state.potions.hp -= 1;
        const heal = Math.max(POTION_DEFS.hp.heal, Math.round(defender.maxHp * 0.18));
        defender.hp = Math.min(defender.maxHp, defender.hp + heal);
        defender.lastHeal = heal;
      } else {
        state.potions.sp -= 1;
        defender.sp = Math.min(defender.maxSp, defender.sp + POTION_DEFS.sp.restore);
        defender.lastHeal = 0;
      }
      defender.lastDamage = 0;
      defender.potionCooldown = 3;
      markCastVisual(defender);
    }
    if (defender.skill && defender.skillCooldown <= 0 && defender.sp >= 25) {
      castWorldSkill(defender.uid, true);
    }

    const v = ensureUnitVisual(defender, 'def', index, w.defenders.length);
    v.path = Array.isArray(v.path) ? v.path : [];
    const laneY = 50 + (index - (defenders.length - 1) / 2) * 12;
    let goal = null;

    if (w.lootPending) {
      goal = nearestLootDrop(v, w.lootDrops);
    } else if (target) {
      const stopX = rangedWorldUnit(defender) ? 36 : 45;
      const stopDistance = rangedWorldUnit(defender) ? 22 : 9;
      const targetDistance = Math.hypot((target.visual?.x || 78) - v.x, (target.visual?.y || 50) - v.y);
      if (targetDistance > stopDistance) {
        goal = { x: stopX, y: laneY };
      } else {
        v.path = [];
        v.tx = v.x;
        v.ty = v.y;
      }
      v.facing = (target.visual?.x || 78) > v.x ? 'right' : 'left';
    } else {
      goal = randomPatrolPoint();
      v.facing = goal.x > v.x ? 'right' : 'left';
    }

    if (goal) v.path = findPath(v, goal);
    if (v.path.length) {
      v.state = 'walk';
      v.walkAt = v.walkAt || performance.now();
    }

    const now = performance.now();
    if (v.path.length) {
      if (typeof v.lastX !== 'number' || typeof v.lastY !== 'number') {
        v.lastX = v.x;
        v.lastY = v.y;
        v.stuckAt = now;
      }
      const moved = Math.hypot(v.x - v.lastX, v.y - v.lastY);
      if (moved < 1.2) {
        if (!v.stuckAt) v.stuckAt = now;
        if (now - v.stuckAt >= 1000) {
          v.path = [];
          v.x = Math.max(12, Math.min(88, v.x + (Math.random() * 4 - 2)));
          v.y = Math.max(30, Math.min(72, v.y + (Math.random() * 4 - 2)));
          v.stuckAt = 0;
          v.lastX = v.x;
          v.lastY = v.y;
        }
      } else {
        v.lastX = v.x;
        v.lastY = v.y;
        v.stuckAt = 0;
      }
    }
  });

  w.enemies.forEach(enemy => {
    const v = enemy.visual;
    if (!v) return;
    const anchor = defenders[0]?.visual || { x: 22, y: 50 };
    v.facing = anchor.x > (v.x || 78) ? 'right' : 'left';
  });
}

function beginWorldCombat(eid) {
  const w = state.world;
  const enemy = w.enemies.find(e => e.eid === Number(eid));
  if (!enemy || enemy.hp <= 0) return;
  if (!LEGACY_COMBAT_METHOD) {
    w.report = '舊大世界戰鬥方式已移除，等待新戰鬥規格。';
    addLog(w.report);
    return afterChange();
  }
  if (w.mode === 'combat') {
    w.targetEid = enemy.eid;
    w.report = `切換目標：${enemy.name}。`;
    afterChange();
    return;
  }
  w.mode = 'combat';
  w.active = true;
  w.targetEid = enemy.eid;
  w.approaching = true;
  w.defenders.forEach((defender, index) => {
    const visual = ensureUnitVisual(defender, 'def', index, w.defenders.length);
    const lane = w.defenders.length <= 1 ? 0 : index - (w.defenders.length - 1) / 2;
    visual.state = 'walk';
    visual.walkAt = performance.now();
    visual.tx = 40 + lane * 4;
    visual.ty = 50 + lane * 12;
  });
  w.enemies.forEach((monster, index) => {
    const visual = ensureUnitVisual(monster, 'enemy', index, w.enemies.length);
    const lane = w.enemies.length <= 1 ? 0 : index - (w.enemies.length - 1) / 2;
    visual.state = 'walk';
    visual.walkAt = performance.now();
    visual.tx = 60 - lane * 4;
    visual.ty = 50 + lane * 12;
  });
  w.report = `我方小隊選中${enemy.name}，走近交鋒線後即時開戰。`;
  addLog(`大世界戰鬥：目標 ${enemy.name}，正在靠近交鋒。`);
  afterChange();
  window.setTimeout(() => {
    if (state.world.active && state.world.mode === 'combat') {
      state.world.approaching = false;
      render();
    }
  }, 780);
}

function partyLevel() {
  const heroes = worldDefenders().length ? worldDefenders() : state.roster;
  if (!heroes.length) return 1;
  return Math.max(1, Math.round(heroes.reduce((sum, h) => sum + (h.level || 1), 0) / heroes.length));
}

// 大世界兩顆按鈕停用時，說清楚「卡在哪一步」，避免玩家按了沒反應。
// 「提早入夜」停用時也要說原因，避免新手只看到灰掉的按鈕。
const SIEGE_MIN_WALL = 6;
function earlyNightBlocker() {
  if (state.postNight) return { key: 'post-night', text: '夜晚剛結束，先按「迎接早晨」進入新的一天。' };
  if (state.phase !== 'day') return { key: 'night', text: '現在已經是夜晚，直接等攻城或按準備畫面的「立即守城」。' };
  if (state.world.mode === 'combat') return { key: 'combat', text: '遭遇戰進行中，打完這一場或按「撤退回城」才能入夜。' };
  if (state.world.mode === 'roam') return { key: 'roam', text: '野外巡邏中，小隊回來後才能入夜。' };
  // v881：實玩第 12 天，城牆只有 4 人還是照樣按入夜，結果 4 個守軍 HP 全部歸零，
  // 隔天全員重傷 → 守軍 0 人 → 連敗。這種「重壓波 + 守軍太少」要擋在門外，不是只給一行警告。
  // 但擋人要有逃生門（玩家可能就是想硬打），所以給一顆「仍要硬打」，按了今天就放行。
  // v882：第一版把 `hpLengthPush >= 1.6` 也算成重壓波，結果它本身就是「守軍少 → 敵人更硬」
  // 反推出來的數字，於是「守軍 4 人 → 判定重壓 → 要求 6 人 → 玩家天天被擋」變成自我強化的迴圈。
  // 實玩第 17～20 天連四晚都被擋一次，每天都要按一次「召回」。改成只認「首領波」與「正在連敗」，
  // 一般夜晚的門檻降到 4 人（出兵去大世界留 4 人上牆是正常玩法，不該每晚攔）。
  const bossNight = isSiegeBossWave(state.day);
  const streakNow = Math.max(0, Number(state.stats.defeatStreak) || 0);
  const heavyWave = bossNight || streakNow >= 1;
  const minWall = bossNight ? SIEGE_MIN_WALL : 4;
  const healthyPool = state.roster.filter(h => !h.injured).length;
  const onWallNow = state.roster.filter(h => !h.injured && h.assignment === 'defense').length;
  if (heavyWave && onWallNow < minWall && healthyPool >= minWall && state.bossNightOverride !== state.day) {
    return {
      key: 'thin-wall',
      text: `今晚${bossNight ? '是首領波（首領會帶隨從）' : `你在連敗中（已連輸 ${streakNow} 晚）`}，城牆只有 ${onWallNow} 人（建議至少 ${minWall} 人）：先按「🛡️ 按戰力補滿守軍」，或把大世界的人召回再入夜。`
    };
  }
  if (defensePower() <= 0) {
    const assigned = state.roster.filter(h => h.assignment === 'defense');
    const injuredNow = assigned.filter(h => h.injured);
    if (assigned.length && injuredNow.length === assigned.length) {
      return { key: 'injured', text: `守城角色受傷（${injuredNow.map(h => h.name).join('、')}）：先到「👥 同伴」按「休息」治療，或改派其他同伴駐守。` };
    }
    const injuredAll = state.roster.filter(h => h.injured);
    if (injuredAll.length) {
      return { key: 'injured-idle', text: `目前沒有可守城的角色：${injuredAll.map(h => h.name).join('、')} 受傷中，先到「👥 同伴」按「治療」或「休息」，再把有裝備的角色設為「駐守防守」。` };
    }
    const awayNow = state.roster.filter(h => h.assignment === 'world' && !h.injured);
    if (awayNow.length) {
      return { key: 'no-defense-world', text: `城牆沒有守軍：${awayNow.length} 名同伴（${awayNow.slice(0, 3).map(h => h.name).join('、')}${awayNow.length > 3 ? ' 等' : ''}）正在大世界遠征。召回他們、或直接按入夜讓系統幫你補人。` };
    }
    return { key: 'no-defense', text: '尚無守城戰力：到「👥 同伴」把角色設為「駐守防守」，或先建箭塔。' };
  }
  return null;
}

// 入夜前完全看不到今晚會來多少、打不打得過，只能被打爆才知道。這裡給一個明碼預估。
function siegeEnemyPowerEstimate(wave) {
  const threat = siegeThreat(wave);
  const pool = MONSTERS.filter(m => m.minWave <= wave && !m.siegeBoss && !m.worldOnly && m.id !== 'boss');
  const avgPower = pool.length ? pool.reduce((sum, m) => sum + m.power, 0) / pool.length : 30;
  // v747：乘上 atkMult，否則「敵總戰力 203 對我方 2,785」看起來穩贏，實際承傷 3,400。
  return Math.round(avgPower * threat.combatScale * (threat.atkMult || 1) * (threat.actualCount || threat.enemyCount));
}
function nightSiegeForecast() {
  const wave = Math.max(1, Number(state.day) || 1);
  const threat = siegeThreat(wave);
  const enemyPower = siegeEnemyPowerEstimate(wave);
  const power = defensePower();
  // 戰報治療量一直是 0，玩家卻不知道是「隊伍裡根本沒有治療角」。
  const healers = defenders().filter(h => heroSkillProfile(h) === 'heal').length;
  // 首領波實際比預估硬很多：第 35 晚顯示「守得住 508 對 247」，結果 6 人全撤退。
  // 首領要額外算一份戰力，且沒有治療角時再往上加，寧可講話保守也不要騙玩家。
  const isBossWave = isSiegeBossWave(wave);
  // 第 5 晚是「精英波」：沒有首領，但怪比平常硬一點，讓玩家知道每 5 晚有節點。
  let effectiveEnemy = Math.round(enemyPower * (isBossWave ? (healers ? 1.7 : 2.1) : 1));
  // 戰力總和比不代表打得過：實機第 5 晚顯示「137 對 28（守得住）」，
  // 結果 5 隻怪圍 2 個人，兩人撤退、承傷 95。這裡把「幾隻怪對幾個人」算進去。
  const squadSize = Math.max(1, defenders().length);
  const crowd = (threat.actualCount || threat.enemyCount) / squadSize;
  const crowdMult = crowd >= 2 ? 1.5 : crowd >= 1.3 ? 1.2 : 1;
  effectiveEnemy = Math.round(effectiveEnemy * crowdMult);
  const ratio = effectiveEnemy > 0 ? power / effectiveEnemy : 1;
  // 閾值上調：以前 1.25 就寫「守得住」，實測照樣翻車；寧可保守。
  // 實機第 16 晚：2 人守軍戰力 160、敵總戰力 31，畫面寫「守得住」，
  // 結果 4 隻怪圍 2 個人，只打出 9 次攻擊就兩個都倒。戰力總和比在高壓人數下會說謊，
  // 所以「守軍 <3 人 且 怪 ≥4 隻」時一律不給「守得住」，最多「勉強（人數吃虧）」。
  const outnumbered = squadSize < 3 && (threat.actualCount || threat.enemyCount) >= 4;
  const verdict = outnumbered
    ? (ratio >= 2.6 ? '勉強（人數吃虧）' : '偏弱（人數吃虧）')
    : (ratio >= 1.9 ? '守得住' : ratio >= 1.2 ? '勉強' : '偏弱');
  const crowdNote = crowd >= 1.3 ? `｜注意：${threat.enemyCount} 隻怪對上 ${squadSize} 名守軍：人數吃虧，容易被圍攻` : '';
  const bossRiskNote = isBossWave && squadSize < 3
    ? '｜注意：首領波守軍不足（建議 3 人以上＋至少 1 個治療）：這一晚撤退機率高'
    : isBossWave && squadSize >= 3 && !healers
      ? '｜注意：首領波沒有治療角色：長戰會被磨光，建議先完成「裝備鍛造」引導拿進階藥劑師'
      : '';
  const eliteNote = wave % 5 === 0 && !isBossWave ? '｜🗡️ 精英波：沒有首領，但怪物比平時硬一些' : '';
  // v728：玩家練得比同晚參考線快時，敵人血量會被上調（公平縮放）。一定要寫出來，
  // 否則玩家只會覺得「我變強了怎麼反而打更久」，以為是 bug。
  // v747：戰力數字對不上體感時，直接給「上一晚實際打了多少」。
  const lastReport = (state.battle && state.battle.combatReport) || null;
  // 戰報裡根本沒有 win 欄位（emptyCombatReport 沒有這個 key），所以「撤退」永遠不會顯示：
  // 實測連輸兩晚，預估列還是寫「上一晚實測…（過關）」，把撤退講成過關。
  // 改用連敗計數判定：贏一場會歸零，輸一場 +1。
  const lastLost = Number(state.stats?.defeatStreak) > 0;
  const lastNote = lastReport && (lastReport.taken || 0) > 0
    ? `｜上一晚實測：承傷 ${Math.round(lastReport.taken)}／治療 ${Math.round(lastReport.heal || 0)}（${lastLost ? '撤退' : '過關'}）`
    : '';
  const stretchNote = (threat.hpLengthPush || 1) > 1.05
    ? `｜⚖️ 守軍總強度已超出同晚參考線：本晚敵人血量依比例上調 ×${(threat.hpLengthPush).toFixed(1)}（練越強、夜戰越長，不是變難打不死）`
    : '';
  // 玩家不知道「家園建築也在算守城戰力」：連續撤退時只知道補人，卻沒發現空地一直空著。
  const towerState = state.defense?.tower || {};
  const wallState = state.defense?.wall || {};
  const buildNote = !towerState.plot
    ? `｜${buildingIconHtml('tower', true)} 空地還空著：建 ${buildingIconHtml('tower', true)} 箭塔（塔戰力）、${buildingIconHtml('wall', true)} 城牆（吸收傷害）都能直接加守軍戰力，現在 0`
    : (!wallState.plot ? `｜${buildingIconHtml('wall', true)} 還沒有城牆：城牆能吸收一部分傷害，建議補上` : '');
  // v875：整局都沒有生產建築時，夜戰預估也要講一句——不然玩家只看到「守得住」，
  // 完全不知道自己六天來的資源全靠打怪，家園其實一座田都沒有。
  const noProductionNote = unplacedProductionIds().length === productionIdList().length
    ? `｜${buildingIconHtml('farm', true)} 尚無生產建築`
    : '';
  const reliefNote = threat.relief > 0
    ? `｜🛟 已連續撤退 ${threat.defeatStreak} 次：本晚敵人已下調（怪數 -${Math.min(2, Math.max(0, threat.defeatStreak - 1))}、強度 -${Math.round(threat.relief * 100)}%），先休養再打`
    : '';
  // 新手前幾晚敵人刻意很少（有保底同伴），但畫面上只寫「守得住」，
  // 玩家會以為整款遊戲都這麼軟。這裡明講是教學波。
  const waveTag = wave <= 3
    ? '🔰 教學波（怪物較少，先熟悉指派與城牆）｜'
    : wave <= 8
      ? '🌱 起步波（壓力還輕，可開始補生產與裝備）｜'
      : '';
  const tip = ratio >= 0.9 ? '' : '：可再派人「駐守防守」、建箭塔／城牆，或先撐過今晚再補';
  // 難度會跟著守軍戰力浮動，玩家看到敵人變弱要有一個說法，不然會以為系統在放水或壞了。
  // 校正倍率是內部數字，不給玩家看（否則等於告訴他「少派人就打得到弱怪」）。
  const calibrateNote = threat.playerFactor < 0.95
    ? '｜🎚️ 今晚敵人強度已依你的整體戰力自動調整'
    : '';
  // 每 5 晚是首領波，但畫面上完全看不出來，玩家會以為只是普通一晚，被打爆才發現。
  // 實機：首頁只寫「首領波」，玩家完全不知道自己今晚要打誰、多硬（實測 D16 撞上 HP 337 的攻城巨人）。
  const bossPick = ['siege-rhino', 'siege-octopus', 'boss']
    .map(id => MONSTERS.find(m => m.id === id))
    .filter(Boolean)[Math.floor((wave - 1) / 5) % 3];
  const bossHpForecast = bossPick ? Math.round(bossPick.hp * 1.35 * (threat.hpScale || 1)) : 0;
  const bossNote = isBossWave
    ? `｜注意：首領波：本晚 ${bossPick ? `${bossPick.name}（HP 約 ${bossHpForecast}）` : '守城首領'}` +
      ` 會帶 ${Math.max(0, (threat.actualCount || threat.enemyCount) - 1)} 隻小怪一起來（已算進預估），建議先補治療角色、城牆與嘲諷前排`
    : '';
  // 玩家看到「治療 0」卻不知道治療角從哪來：進階藥劑師是引導任務「裝備鍛造」的固定獎勵。
  const hasHerbalist = [...state.roster, ...(state.reserveRoster || [])].some(h => JOBS.find(j => j.id === h.job)?.skill && heroSkillProfile(h) === 'heal');
  const refineClaimed = Boolean(state.milestones?.claimed?.['refine-1']);
  // 「強化一次裝備」其實拿不到藥劑師：任務鏈是 first-produce → first-defense → 符文鑲嵌(socket-1)
  // → 裝備鍛造(refine-1)，refine-1 未解鎖時強化 3 次也領不到。實測玩家照字面做完只會覺得系統壞了，
  // 所以這裡改成「先做哪一條、再做哪一條」，而不是承諾一個步驟就好。
  const milestoneUnlocked = (id) => {
    const m = MILESTONES.find(x => x.id === id);
    if (!m) return false;
    const prev = m.requires ? MILESTONES.find(x => x.id === m.requires) : null;
    return !prev || Boolean(state.milestones?.claimed?.[prev.id]);
  };
  const socketClaimed = Boolean(state.milestones?.claimed?.['socket-1']);
  const chainStep = ['first-produce', 'first-defense', 'socket-1', 'refine-1'].find(id => !state.milestones?.claimed?.[id]);
  const chainName = { 'first-produce': '第一筆生產（鋪生產建築並指派工作者）', 'first-defense': '第一次守城（守住 1 個夜晚）', 'socket-1': '符文鑲嵌（鑲嵌 1 次卡片）', 'refine-1': '裝備鍛造（強化 1 次裝備）' }[chainStep];
  const healSource = !hasHerbalist && !refineClaimed && chainStep
    ? `（免費取得進階藥劑師：下一步先完成家園任務「${chainName}」並按領取，任務鏈依序到「裝備鍛造」就會加入）`
    : '';
  const healNote = healers
    ? ''
    : hasHerbalist
      ? '｜💧 守軍裡沒有治療角色：把藥劑師類型同伴設「駐守防守」，戰報才會有治療量'
      : `｜💧 目前守軍沒有治療角色：戰報治療量會是 0，續戰只能靠藥水與休養${healSource}`;
  // 藥劑師被排去生產時，守城就是零治療；以前系統完全沒說，玩家只覺得「補師沒用」。
  const healBusy = [...state.roster, ...(state.reserveRoster || [])]
    .filter(h => heroSkillProfile(h) === 'heal' && h.assignment === 'worker')
    .map(h => h.name);
  const busyNote = healBusy.length ? `｜🚧 ${healBusy.join('、')} 目前被編在生產工人，今晚不會補血；想補血請改「駐守防守」` : '';
  // 實機第 36 天：主角 Lv.10、轉職結晶也在身上，首頁整整一版沒有任何一句「你可以轉職」，
  // 玩家只看到等級一直漲，卻不知道九條分支從哪裡開；轉職入口埋在「同伴名單 → 詳情 → 晉升」。
  // 轉完一轉也要接下去寫下一轉門檻，否則轉完就斷線（最終 Boss 要四轉）。
  const mainHeroForAdv = state.roster.find(h => h.isPlayer);
  const advInfo = mainHeroForAdv ? stageInfo(mainHeroForAdv) : null;
  const advCrystals = Number(state.advancement?.traveler || 0);
  const isFreshTraveler = Boolean(mainHeroForAdv && mainHeroForAdv.job === 'traveler');
  const advMaterialHint = advCrystals >= 1 ? '轉職結晶已在身上' : `轉職結晶 1 個（${isFreshTraveler ? '第一次守城會給' : '打區域首領／活動首領會掉'}）`;
  let advNote = '';
  if (mainHeroForAdv && advInfo) {
    if (!advInfo.canPromote) {
      advNote = `｜⚔️ 主角已到原型最終階段（${advInfo.currentName || mainHeroForAdv.job}）`;
    } else if (promotionState(mainHeroForAdv).ready) { // v1175 與晉升判定同一套（含金幣），不再誤報可轉
      advNote = `｜⚔️ 主角 Lv.${mainHeroForAdv.level} 已可轉職：同伴名單 → 主角 → 「晉升」${isFreshTraveler ? '選九條分支之一' : `升為 ${advInfo.nextName}`}（${advMaterialHint}）`;
    } else {
      advNote = `｜⚔️ 主角下一轉「${advInfo.nextName || '—'}」還差 ${promotionState(mainHeroForAdv).hint.replace(/^條件：/,'')}`;
    }
  }
  // 實機第 36 天：名單 6 人，實際只有 4 人駐守，預估列只寫「7 隻怪對上 4 名守軍」，
  // 玩家看不出是那兩個閒著的人在拖累人數。這裡直接把沒上場的人點名。
  const idleBench = state.roster.filter(h => h.assignment === 'idle' && !h.injured).map(h => h.name);
  // 名冊放寬到 29 格之後，實測待命名單一次列 30 個人名，整段預估被沖成一大坨文字，
  // 反而看不到「守軍 7/11、還差 4 個人」這個真正的訊息。超過 3 人就只點名前 3 位。
  const benchShort = idleBench.length > 3
    ? `${idleBench.slice(0, 3).join('、')} 等 ${idleBench.length} 人`
    : idleBench.join('、');
  const freeSlots = Math.max(0, fieldCap() - defenders().length);
  const benchNote = idleBench.length
    ? `｜🪑 ${benchShort} 待命、今晚不會上場${freeSlots > 0 ? `（守軍 ${defenders().length}/${fieldCap()}，還空 ${freeSlots} 個位子，按「按戰力自動補滿守軍」最快）` : ''}：到同伴名單按「駐守防守」就能一起守`
    : '';
  // 第 28 晚實機：藥劑師 Lv.2 只有 66 HP，8 隻怪一開場就被集火倒下，戰報治療量 0。
  // 這件事在開打前就看得出來（她的血量不到敵方總戰力的一半），先講清楚玩家才有得補。
  const frail = defenders()
    .map(h => ({ name: h.name, hp: Number(heroStats(h).hp) || 0, heal: heroSkillProfile(h) === 'heal' }))
    .filter(m => m.hp > 0 && (m.heal ? m.hp < enemyPower * 0.9 : m.hp < enemyPower * 0.35))
    .sort((a, b) => a.hp - b.hp);
  const frailNote = frail.length
    ? `｜🩹 ${frail.slice(0, 2).map(m => `${m.name} 只有 ${m.hp} HP${m.heal ? '（治療職）' : ''}`).join('、')}：敵方總戰力 ${enemyPower}，開場容易被集火倒下。先給 ${frail[0].name} 加血裝備、升級 ${buildingIconHtml('wall', true)} 城牆吸收傷害，或減少同時上場的人數`
    : '';
  // 城牆被打掉後不會自己長回來（失敗時只留 35%），玩家卻只看得到「守得住」
  // 就去打了，隔晚牆更薄。這裡把耐久與修法直接寫在預估裡。
  const wallNow = state.defense?.wall || {};
  const wallMissing = Math.max(0, Math.round((wallNow.maxHp || 0) - (wallNow.hp || 0)));
  const wallNote = wallNow.plot && wallMissing > (wallNow.maxHp || 0) * 0.25
    ? `｜${buildingIconHtml('wall', true)} 城牆只剩 ${Math.max(0, Math.round(wallNow.hp))}/${wallNow.maxHp} 耐久：本晚吸收的傷害會變少，先修再打`
    : '';
  // 戰報一直寫「嘲諷吸引 0」，因為 defenderTaunting() 只認前排/盾職，
  // 而新角色預設全是「後排」。玩家要自己到名單點站位才會有人擋，這條提示原本不存在。
  const frontCount = defenders().filter(h => h.position === 'front').length;
  // 實機：主角一路裸裝（Lv.4 只有 43 HP、戰力 30），預估卻只寫「守得住」，
  // 玩家打到第 39、40 晚連敗才發現。背包裝上武器＋鎧甲＋飾品後 HP 43→186、戰力 30→169。
  const mainHero = defenders().find(h => h.isPlayer);
  const mainGearCount = mainHero
    ? state.equipment.filter(eq => Number(eq.boundHero) === Number(mainHero.uid)).length
    : 0;
  const mainGearNote = mainHero && mainGearCount < 2
    ? `｜主角 ${mainHero.name} 只穿了 ${mainGearCount} 件裝備（HP ${heroStats(mainHero).hp}／戰力 ${combatPower(mainHero)}）：先到 背包 → 「裝備給 星界旅人」裝武器與鎧甲，這一項對勝負影響最大`
    : '';
  // 實機第 53～59 晚（4 人守軍、總戰力 487）連敗：主角 5 件滿裝，但凱洛只有鐵劍＋皮甲、
  // 藥劑師只有護符＋皮甲、伐木者只有 1 件皮甲，背包裡圓盾／布帽／披風全空著。
  // 玩家完全看不出「敗因是同伴裸裝」——所以把薄裝的同伴直接點名，而不是只查主角。
  const thinGear = defenders()
    .map(h => ({ h, n: state.equipment.filter(eq => Number(eq.boundHero) === Number(h.uid)).length }))
    .filter(({ h, n }) => n < 2 && !h.isPlayer)
    .sort((a, b) => a.n - b.n);
  const partyGearNote = thinGear.length
    ? `｜🎽 ${thinGear.slice(0, 3).map(({ h, n }) => `${h.name} 只穿了 ${n} 件`).join('、')}：背包按角色分頁可直接裝備，坦克優先補盾與鎧甲`
    : '';
  const gearNote = `${mainGearNote}${partyGearNote}`;
  const tauntNote = defenders().length && frontCount === 0
    ? `｜🛡️ 守軍全在「後排」：沒有前排擋怪，怪物會直接咬血量最低的人`
      + ` <button class="ghost small" data-action="auto-frontline">顧問建議前排（站位自己按）</button>`
    : '';
  return { text: `${waveTag}🌙 今晚 ${threat.actualCount || threat.enemyCount} 隻・敵戰力 ${enemyPower}｜守軍 ${power}（${verdict}）${tip}${eliteNote}${stretchNote}${lastNote}${reliefNote}${bossNote}${calibrateNote}${crowdNote}${buildNote}${noProductionNote}${bossRiskNote}${healNote}${busyNote}${benchNote}${frailNote}${advNote}${gearNote}${tauntNote}`, ratio, wallNote, isBossWave, healers, effectiveEnemy, healBusy, crowd, frail, wallNote, tauntNote, frontCount, threat };
}

// 主力全在遠征時，夜晚守城只剩工人；這件事原本完全沒提示，玩家會莫名被打爆倉庫。
function earlyNightWarning() {
  if (earlyNightBlocker()) return null;
  const away = worldDefenders();
  if (!away.length) return null;
  // 實測 D154：守軍已經 11/11、戰力 3,550，每天還是被「遠征中 2 人不會回防」洗一次。
  // 牆站滿、戰力也高過當天預期強度時，這句只是噪音，直接不顯示。
  const wallCap = fieldCap();
  const expectedToday = 150 + Number(state.day || 1) * 10;
  if (defenders().length >= wallCap && defensePower() >= expectedToday) return null;
  const names = away.map(h => h.name).join('、');
  // 只講「不會回防」還不夠：玩家要一位一位點同伴改成駐守，晚上就這樣被打爆過一次（D143 六人重傷）。
  // 直接在警告裡給一顆召回鍵。
  return `注意：遠征中 ${away.length} 人（${names}）不會回防：今晚守軍戰力只有 ${defensePower()}。`
    + `想穩一點可以把主力叫回來 <button class="ghost small" data-action="recall-expedition">召回遠征隊</button>`;
}

// 守軍裸裝（實玩 D144：牆上三個人 0 件裝備，背包卻有 75 件）→ 給一顆守軍換裝鍵。
function defenseGearWarning() {
  if (earlyNightBlocker()) return null;
  const thin = defenders().filter(h => state.equipment.filter(eq => Number(eq.boundHero) === Number(h.uid)).length < 2);
  const unbound = state.equipment.filter(e => e.boundHero == null).length;
  if (!thin.length || !unbound) return null;
  return `🎽 守軍 ${thin.length} 人裝備不足（${thin.slice(0, 3).map(h => h.name).join('、')}），背包還有 ${unbound} 件沒人穿。`
    + ` <button class="ghost small" data-action="auto-gear-defense">顧問</button>`;
}

function resetWorldExpedition(reason) { const w=state.world; w.active=false; w.mode='idle'; w.enemies=[]; w.targetEid=null; w.cooldown=0; w.isBoss=false;
  state.roster.forEach(h=>{ if(h.assignment==='world') h.assignment='idle'; });
  addLog(`遠征隊已重置${reason?`（${reason}）`:''}：請重新指派 4 人後出發，今晚也可入夜。`); }
function worldStartBlocker() {
  const w = state.world;
  if (state.postNight) return { key: 'post-night', text: '夜晚剛結束：先按上方「迎接早晨」進入新的一天，才能再出發。' };
  if (state.phase !== 'day') return { key: 'night', text: '現在是夜晚攻城的時段：白天才能出發探索。' };
  if (w.mode === 'combat') return { key: 'combat', text: '遭遇戰正在進行：等這一場打完再出發。' };
  if (w.mode === 'roam') return { key: 'roam', text: '野外巡邏中：怪物會自動接戰，清空或撤退後才能挑戰首領。' };
  if (w.cooldown > 0) return { key: 'cooldown', text: `整頓中：還要 ${w.cooldown} 秒才能再出發。` };
  if (!worldDefenders().length) return { key: 'no-squad', text: '遠征隊沒有成員：先到左側同伴卡按「大世界探索」派人。' };
  if (state.stamina < 15) return { key: 'stamina', text: `體力不足（目前 ${state.stamina}）：野外要 15、首領要 25，等回復或先迎接早晨。` };
  return null;
}

function worldBossBlocker() {
  const base = worldStartBlocker();
  if (base) return base;
  if (!defenders().length) return { key: 'no-defense', text: '首領戰需要家園掩護：先派 1 人「駐守防守」再挑戰首領。' };
  if (state.stamina < 25) return { key: 'stamina-boss', text: `體力不足（目前 ${state.stamina}）：首領戰要 25 體力，野外 15 尚可出發。` };
  return null;
}

// 兼容舊呼叫點：任一按鈕被擋就算被擋。
function worldActionBlocker() {
  return worldStartBlocker() || worldBossBlocker();
}

function worldActionHintText() {
  const zone = currentZone();
  const squad = worldDefenders();
  const startBlocker = worldStartBlocker();
  const bossBlocker = worldBossBlocker();
  const boss = zone.boss ? `${zone.boss.name}（Lv.${zone.bossLevel}）` : '區域首領';
  const inField = (state.world?.mode === 'roam' || state.world?.mode === 'combat')
    ? '｜可撤退回城'
    : '';
  if (startBlocker) return `無法出發：${startBlocker.text}${inField}｜本區 EXP 一般 +${worldExpGain(zone,false)}／首領 +${worldExpGain(zone,true)}`;
  // 只看戰力會出現「明明上一區首領打到只剩 1 個人活著，下一區還是 ✅ 可出發」：
  // 補一條等級落差警示，讓玩家知道首領血量跳級了（不擋人，只是先講清楚）。
  const squadLevel = squad.length ? partyLevel() : 0;
  const levelGap = squad.length > 0 && squadLevel < zone.minLevel;
  const ready = `${levelGap ? '注意：' : ''}可出發｜${squad.length} 人・戰力 ${worldPower()}`;
  if (bossBlocker) return `${ready}｜首領暫停：${bossBlocker.text.split('：')[0]}｜EXP 一般 +${worldExpGain(zone,false)}／首領 +${worldExpGain(zone,true)}`;
  const gapNote = levelGap ? `｜注意：建議 Lv.${zone.minLevel}+（平均 Lv.${squadLevel}）` : '';
  return `${ready}｜首領 ${boss}${gapNote}｜EXP 一般 +${worldExpGain(zone,false)}／首領 +${worldExpGain(zone,true)}`;
}

// 實玩 D139：門檻過了（四轉＋Lv36）之後，日蝕神域／星淵海天的首領 Lv.62／67，
// 提示只寫「建議 Lv.50」，但玩家看不出「我這隊到底差多少、該把誰拉上來」。
// 這裡直接算出理論最強 4 人與本區敵方預估，把差距講白。
function finalPrepNote(zone) {
  if (!zone || !zone.requiresCleared) return '';
  const gate = finalBossGateState();
  if (!gate.passed) return '';
  const pool = state.roster.filter(h => !h.injured && h.assignment !== 'outpost');
  if (!pool.length) return '';
  const top = [...pool].sort((a, b) => combatPower(b) - combatPower(a)).slice(0, 4);
  const sum = top.reduce((acc, h) => acc + combatPower(h), 0);
  const threat = zoneThreatEstimate(zone);
  const avg = Math.round(top.reduce((acc, h) => acc + h.level, 0) / top.length);
  const verdict = sum >= threat
    ? '戰力夠了，缺的是等級與裝備'
    : `還差 ${threat - sum} 戰力：先把主力練到建議等級或補裝備`;
  return `｜終盤準備：理論最強 4 人（${top.map(h => `${h.name} Lv.${h.level}`).join('、')}）平均 Lv.${avg}・總戰力 ${sum}，本區敵方預估 ${threat}；${verdict}`;
}


function zoneLevelRange(zone){const n=(String(zone?.level||'').match(/\d+/g)||[]).map(Number);return{min:n[0]||zone?.minLevel||1,max:n[1]||n[0]||zone?.minLevel||1};}
function suggestedZone(){const avg=partyLevel();const cands=WORLD_ZONES.filter(z=>zoneUnlocked(z)&&zoneLevelRange(z).min<=avg&&avg<=zoneLevelRange(z).max);return cands.length?cands.reduce((a,b)=>zoneLevelRange(b).max>zoneLevelRange(a).max?b:a):null;}
function zoneHintHtml(){const zone=currentZone();const avg=partyLevel();if(!zone||!avg||state.stats?.zoneHintDismissedDay===state.day)return'';const sug=suggestedZone();if(!sug||sug.id===zone.id)return'';const over=avg>zoneLevelRange(zone).max+10;const cleared=Boolean(state.stats?.clearedZones?.[zone.id]);if(!over&&!cleared)return'';const why=cleared?`本區首領已討伐，下一區建議 ${sug.name} ${sug.level}`:`本區 ${zone.level}，你的平均 Lv.${avg} 已遠超，建議換 ${sug.name} ${sug.level} 挑戰首領`;return `<div class="chips"><span class="chip wr-risk">${why}</span><button data-action="open-zone-picker">換區</button><button data-action="dismiss-zone-hint">今天不再提示</button></div>`;}

function worldReadinessHtml() {
  const squad = worldDefenders();
  const home = defenders();
  const zone = currentZone();
  const preview = worldSquadPreview(zone);
  const expedition = worldExpeditionPreview(zone, false);
  const injured = state.roster.filter(h => h.injured).length;
  const companionCount = worldCompanions().length;
  const companionCap = worldCompanionCap();
  const levelText = !squad.length
    ? '尚未編制遠征小隊'
    : partyLevel() >= zone.minLevel
      ? `等級符合 Lv.${zone.minLevel} 建議`
      : `建議提升至 Lv.${zone.minLevel} 以上`;
  // v822：原本是「遠征 3 人｜總戰力 4200｜平均 Lv.42」「家園駐守 6 人」「隨隊同伴 1/1（主角四轉＋保底 1 名）」
  // 五條長 chip 疊起來，數字埋在句子中間。改成 6 格數值表 + 狀態旗標 + 風險清單，
  // 完整句子收進「完整預覽」折疊區（文字一個字都沒丟，smoke 仍找得到「遠征準備」「家園駐守」「首領對策」）。
  const levelOk = Boolean(squad.length) && partyLevel() >= zone.minLevel;
  const flags = [
    `<span class="wr-flag${preview.tauntCount ? ' is-ok' : ' is-bad'}">前排 ${preview.tauntCount}</span>`,
    `<span class="wr-flag${preview.healerCount ? ' is-ok' : ' is-bad'}">治療 ${preview.healerCount}</span>`,
    `<span class="wr-flag${preview.counters ? ' is-ok' : ' is-warn'}">剋制 ${preview.counters}</span>`,
    injured > 0 ? `<span class="wr-flag is-warn">受傷 ${injured}</span>` : '',
    `<span class="wr-flag wr-cap">隨隊上限 ${companionCap}（主角${protagonistStageLabel(protagonistStage())}＋保底 1）</span>`
  ].filter(Boolean).join('');
  const riskChips = [...new Set([...preview.risks, ...expedition.risks])].filter((r,i,a)=>{const k=r.includes('前排')||r.includes('嘲諷')?'front':r.includes('治療')?'heal':r;return a.findIndex(x=>(x.includes('前排')||x.includes('嘲諷')?'front':x.includes('治療')?'heal':x)===k)===i;})
    .map(risk => `<span class="chip wr-risk">注意：${risk}</span>`).join('');
  return `<div class="world-readiness-title">遠征準備</div>
    <div class="wr-grid">
      <div class="wr-cell"><b>${squad.length}</b><i>遠征</i></div>
      <div class="wr-cell wr-power"><b>${preview.totalPower}</b><i>總戰力</i></div>
      <div class="wr-cell"><b>Lv.${preview.avgLevel}</b><i>平均等級</i></div>
      <div class="wr-cell"><b>${home.length}</b><i>家園駐守</i></div>
      <div class="wr-cell" title="隨隊同伴 ${companionCount}/${companionCap}（主角${protagonistStageLabel(protagonistStage())}＋保底 1 名）"><b>${companionCount}/${companionCap}</b><i>隨隊同伴</i></div>
      <div class="wr-cell"><b>${preview.counters}</b><i>首領對策</i></div>
    </div>
    <div class="wr-flags">${flags}<span class="wr-flag wr-level-flag${levelOk ? ' is-ok' : ' is-warn'}">${levelText}</span></div>
    ${riskChips ? `<div class="chips wr-risks">${riskChips}</div>` : ''}${zoneHintHtml()}
    <details class="wr-detail" ${state.ui?.wrDetailOpen?'open':''} ontoggle="state.ui.wrDetailOpen=this.open"><summary>完整預覽文字</summary><div class="muted">${preview.text}<br>${expedition.text}</div></details>`;
}

function snapshotDefender(hero) {
  const stats = heroStats(hero);
  return {
    uid: hero.uid,
    name: hero.name,
    icon: hero.icon,
    job: hero.job,
    rarity: hero.rarity,
    position: hero.position || defaultPosition(hero.job),
    role: defenderRole(hero),
    taunting: defenderTaunting(hero),
    healer: Number(stats.heal || 0) > 0,
    attackType: hero.jobBase.attackType || 'physical',
    skill: hero.jobBase.skill || null,
    skillProfile: heroSkillProfile(hero),
    hp: stats.hp,
    maxHp: stats.hp,
    atk: stats.atk,
    def: stats.def,
    heal: stats.heal,
    crit: stats.crit,
    dodge: stats.dodge,
    critDmg: stats.critDmg,
    hit: stats.hit,
    raceBonus: { ...stats.raceBonus },
    power: combatPower(hero),
    dead: false,
    lastDamage: 0,
    skillCooldown: 0,
    shieldTurns: 0,
    sp: 100,
    maxSp: 100,
    potionCooldown: 0,
    statuses: []
  };
}

function roActiveBattle() {
  return state.page === 'world' && state.world.mode !== 'idle' && state.world.defenders.some(defender => !defender.dead);
}

function roEnemyDrops(enemy) {
  const zone = zoneById(state.world.zoneId) || currentZone();
  const drops = [];
  const zeny = Math.max(3, Math.round(4 + (enemy.level <= 30 ? enemy.level * 1.2 : 36 + (enemy.level - 30) * 0.6) + (enemy.boss ? 20 : enemy.elite ? 8 : 0))); // v1178 後區金幣遞減
  drops.push({ type: 'coin', amount: zeny, rarity: enemy.boss ? 'rare' : 'common', label: 'Zeny' });
  Object.entries(zone.loot || {}).forEach(([key, value]) => {
    drops.push({
      type: key,
      amount: Math.max(1, Math.round(value * 0.8 + enemy.level * 0.08)),
      rarity: key === 'essence' || key === 'ore' ? 'rare' : 'common'
    });
  });
  if (enemy.elite || enemy.boss) {
    drops.push({ type: enemy.boss ? 'card' : 'equipment', amount: 1, rarity: 'rare' });
  }
  return drops;
}

function roWorldSnapshotMessage() {
  const w = state.world;
  const zone = zoneById(w.zoneId) || currentZone();
  // v1182 閒置站場根因：戰後 w.defenders 殘留死者編制（mode 已 idle），
  // v1181 只在 defenders 空時才用待命隊預覽，真檔因此 player 血量 0、party 全死、空場。
  // 改：閒置且沒有活著的戰鬥編制就用待命遠征隊（或上次編制/名冊前5）站場。
  const aliveDefenders = w.defenders.filter(d => !d.dead && d.hp > 0);
  const previewHeroes = (w.mode === 'idle' && !aliveDefenders.length)
    ? ((worldDefenders().length ? worldDefenders() : (w.lastSquadUids || []).map(uid => heroById(uid)).filter(Boolean)).slice(0, 5).length
        ? (worldDefenders().length ? worldDefenders() : (w.lastSquadUids || []).map(uid => heroById(uid)).filter(Boolean)).slice(0, 5)
        : state.roster.slice(0, 5))
    : null;
  const defender = aliveDefenders[0] || (w.mode !== 'idle' ? w.defenders[0] || null : null);
  const hero = previewHeroes ? previewHeroes[0] : defender ? heroById(defender.uid) : (worldDefenders()[0] || state.roster.find(h => h.isPlayer) || state.roster[0]); // v1181 閒置預覽主角入鏡
  const oldLevel = w.roPlayerLevel || hero?.level || 1;
  const playerBase = defender || (hero ? (() => { const st = heroStats(hero); return { uid: hero.uid, name: hero.name, icon: hero.icon, job: hero.job, hp: st.hp, maxHp: st.hp, sp: 100, maxSp: 100, atk: st.atk, def: st.def, heal: st.heal }; })() : { hp: 100, maxHp: 100, sp: 100, maxSp: 100, atk: 10, def: 0 }); // v1181
  const player = {
    ...playerBase,
    exp: hero?.exp || 0,
    expNext: hero ? expNextThreshold(hero) : 20,
    level: hero?.level || playerBase.level || 1,
    advanceStage: Number(hero?.advanceStage ?? playerBase?.advanceStage ?? 0),
    spriteUrl: heroSpriteSheet(hero || playerBase) || '../assets/sprites/traveler-sprite-sheet.webp',
    aspd: Math.max(0.65, 1.15 + (defender?.crit || 0) / 100),
    // 實玩：金穗平原首領戰 12 隻打了約 12 分鐘，瓶頸是走位與追怪而不是傷害公式，
    // 因此只提速移動（3.1→4.4），命中／閃避／暴擊／傷害公式一律不動。
    moveSpeed: 4.4,
    skill: defender?.skill || null,
    skillProfile: defender?.skillProfile || (hero ? heroSkillProfile(hero) : null),
    skillCooldown: defender?.skillCooldown || 0,
    setSkills: setSkillOf(hero),
    potions: { ...state.potions }
  };
  player.leveledUpAt = hero && hero.level > oldLevel ? Date.now() : null;
  w.roPlayerLevel = hero?.level || oldLevel;

  const partySource = previewHeroes ? previewHeroes.slice(1).map(h => { const st = heroStats(h); return { uid: h.uid, name: h.name, icon: h.icon, job: h.job, hp: st.hp, maxHp: st.hp, sp: 100, maxSp: 100, atk: st.atk, def: st.def, heal: st.heal, position: h.position, skill: null, skillProfile: heroSkillProfile(h), skillCooldown: 0, dead: false }; }) : w.defenders.slice(1);
  const party = partySource.map((defender, index) => {
    const partyHero = heroById(defender.uid);
    return {
      uid: defender.uid,
      slot: index,
      name: defender.name,
      icon: defender.icon,
      job: defender.job,
      role: defenderRole(partyHero || defender),
      taunting: defenderTaunting(defender),
      healer: Boolean(defender.healer) || Number(defender.heal || 0) > 0,
      level: partyHero?.level || 1,
      hp: defender.hp,
      maxHp: defender.maxHp,
      sp: defender.sp,
      maxSp: defender.maxSp,
      atk: defender.atk,
      def: defender.def || 0,
      heal: defender.heal || 0,
      position: defender.position,
      shieldTurns: defender.shieldTurns || 0,
      skill: defender.skill || null,
      skillProfile: defender.skillProfile || (partyHero ? heroSkillProfile(partyHero) : null),
      skillCooldown: defender.skillCooldown || 0,
      setSkills: setSkillOf(partyHero),
      spriteUrl: (partyHero ? heroSpriteSheet(partyHero) : '') || '../assets/sprites/traveler-sprite-sheet.webp',
      statuses: statusList(defender).map(({ type, turns, power, def }) => ({ type, label: def.label, icon: def.icon, turns, power })),
      alive: !defender.dead
    };
  });

  const zoneIndex = WORLD_ZONES.findIndex(item => item.id === zone.id) + 1;
  return {
    type: 'ro:snapshot',
    battle: 'world',
    battleId: w && w.battleId != null ? w.battleId : null,
    active: roActiveBattle(),
    zone: { id: zone.id, name: zone.name, level: zone.level, index: zoneIndex, biome: zone.biome },
    player,
    party,
    enemies: w.enemies.filter(enemy => enemy.hp > 0).map((enemy, index) => ({
      eid: enemy.eid,
      slot: index,
      id: enemy.id,
      name: enemy.name,
      icon: enemy.icon,
      race: enemy.race,
      level: enemy.level,
      hp: enemy.hp,
      maxHp: enemy.maxHp,
      atk: enemy.atk,
      def: enemy.def || 0,
      aspd: Math.max(0.65, 1 + (enemy.crit || 0) / 100),
      moveSpeed: enemy.boss ? 1.8 : 2.6,
      // 實玩：野外 13 隻只有首領／精英會主動追人，其餘在外圈遊走，玩家 80% 時間在繞場找怪
      // （281 秒只清 6 隻）。世界遭遇戰一律改成主動接近，加快節奏；傷害公式不動。
      isAggressive: true,
      spriteUrl: enemy.spriteUrl || '../assets/sprites/slime-sprite-sheet.webp',
      boss: Boolean(enemy.boss),
      elite: Boolean(enemy.elite),
      mechanic: enemy.mechanic || null,
      ...bossPhaseSnapshot(enemy),
      statuses: statusList(enemy).map(({ type, turns, power, def }) => ({ type, label: def.label, icon: def.icon, turns, power })),
      drops: roEnemyDrops(enemy)
    }))
  };
}

// 實玩：快照裡的 player 是由戰鬥單位展開（{...playerBase}），單位物件會夾帶 DOM 節點快取，
// postMessage 直接丟出「HTMLDivElement object could not be cloned」→ render 中斷，
// 撤退回城後畫面還停在「自動索敵中」、連「迎接早晨」都不更新。這裡做一次可克隆性檢查後再送。
function postRoMessage(iframe, message) {
  if (!iframe?.contentWindow) return;
  let payload = message;
  try {
    if (typeof structuredClone === 'function') structuredClone(message);
  } catch (err) {
    payload = JSON.parse(JSON.stringify(message));
    if (!postRoMessage.warned) {
      postRoMessage.warned = true;
      console.warn('RO 快照含不可克隆的值，已降級為純資料傳送', err?.message || err);
    }
  }
  iframe.contentWindow.postMessage(payload, '*');
}

let lastRoActiveForScroll = false;
let lastRoSnapshotSig = '';
function syncRoBattleFrame(force = false) {
  const frame = document.getElementById('roBattleFrame');
  const iframe = document.getElementById('roBattleIframe');
  const message = roWorldSnapshotMessage();
  if (frame) frame.classList.toggle('ro-active', message.active);
  // v1182 閒置戰場真的顯示待命隊站場：v1181 快照有 party 但 frame 只有 ro-active 才 display，
  // 閒置時整個框被藏起來、只剩待命提示，所以真檔看起來空無一人。
  if (frame) frame.classList.toggle('ro-idle-preview', !message.active && state.page === 'world' && state.world.mode === 'idle' && state.roster.length > 0);
  // v1182 開戰自動捲到戰場：手機/橫式戰場在頁首資訊下方摺線外，不捲玩家看不到全隊入鏡
  if (message.active && !lastRoActiveForScroll && typeof window !== 'undefined' && window.innerWidth <= 900) {
    const stage = document.getElementById('worldStage');
    if (stage?.scrollIntoView) requestAnimationFrame(() => stage.scrollIntoView({ block: 'start' }));
  }
  lastRoActiveForScroll = Boolean(message.active);
  // v1184 快照去重：戰鬥中 iframe 是權威端，簽名（場次/啟動/存活敵數/編制/區域）未變就不重送，
  // 免每700ms structuredClone 檢查＋postMessage＋iframe 全量 syncSnapshot。敵人死亡/新場/切換都會改簽名。
  const sig = [message.battleId, message.active ? 1 : 0, message.zone?.id, message.enemies.map(e => e.eid).join('.'), // v1192 簽名含敵人 eid：增援同隻數時舊簽名相同、快照被去重擋下永不送出
    message.party.map(m => m.uid).join('.'), message.player?.uid].join('|');
  if (!force && sig === lastRoSnapshotSig && message.active) return; // ro:ready（iframe 重載）強制重送
  lastRoSnapshotSig = sig;
  postRoMessage(iframe, message);
}

function roDefenseSnapshotMessage() {
  state.battle = state.battle || { defenders: [] };
  if (!state.battle.defenders.length) setupDefenders();
  const defenderList = state.battle?.defenders || [];
  const aliveDefenderList = defenderList.filter(d => !d.dead);
  // v885：player 身分整場固定為守軍名單第一人，不可改成「第一個還活著的」。
  // 舊寫法在第一人倒下後把 player 換成第二人，iframe 戰鬥中又保護血量不接受
  // 快照覆蓋，於是第二人帶著第一人的 0 血被回報倒下，連鎖全滅、承傷對不上總血量。
  const defender = defenderList[0] || null;
  const hero = defender ? heroById(defender.uid) : defenders()[0] || null;
  const playerBase = defender || { hp: 1, maxHp: 1, sp: 0, maxSp: 1, atk: 0, def: 0, heal: 0, job: 'traveler' };
  const player = {
    ...playerBase,
    role: defenderRole(defender || hero || { job: 'traveler' }),
    taunting: defenderTaunting(defender || hero || { job: 'traveler' }),
    exp: hero?.exp || 0,
    expNext: hero ? expNextThreshold(hero) : 20,
    level: hero?.level || playerBase.level || 1,
    advanceStage: Number(hero?.advanceStage ?? playerBase?.advanceStage ?? 0),
    spriteUrl: heroSpriteSheet(hero || playerBase) || '../assets/sprites/traveler-sprite-sheet.webp',
    aspd: Math.max(0.65, 1.15 + (defender?.crit || 0) / 100),
    moveSpeed: 3.1,
    skill: defender?.skill || null,
    skillCooldown: defender?.skillCooldown || 0,
    setSkills: setSkillOf(hero),
    potions: { ...state.potions }
  };
  const enemies = (state.enemy?.units || []).filter(enemy => enemy.hp > 0).map((enemy, index) => {
    const asset = enemySpriteAsset(enemy);
    return {
      eid: enemy.eid,
      slot: index,
      id: enemy.id,
      name: enemy.name,
      icon: enemy.icon,
      race: enemy.race,
      level: state.day,
      hp: enemy.hp,
      maxHp: enemy.maxHp,
      atk: enemy.atk,
      def: 0,
      aspd: Math.max(0.65, 1 + (enemy.crit || 0) / 100),
      moveSpeed: enemy.boss ? 1.4 : 2.0,
      isAggressive: true,
      spriteUrl: asset.spriteUrl,
      boss: Boolean(enemy.boss),
      elite: false,
      ...bossPhaseSnapshot(enemy),
      statuses: statusList(enemy).map(({ type, turns, power, def }) => ({ type, label: def.label, icon: def.icon, turns, power })),
      drops: []
    };
  });
  const party = defenderList.map((defender, index) => {
    const hero = heroById(defender.uid);
    return {
      uid: defender.uid,
      slot: index,
      name: defender.name,
      icon: defender.icon,
      job: defender.job,
      role: defenderRole(defender),
      taunting: Boolean(defender.taunting),
      level: hero?.level || 1,
      hp: defender.hp,
      maxHp: defender.maxHp,
      sp: defender.sp,
      maxSp: defender.maxSp,
      atk: defender.atk || 0,
      def: defender.def || 0,
      heal: defender.heal || 0,
      position: defender.position,
      shieldTurns: defender.shieldTurns || 0,
      skill: defender.skill || null,
      skillProfile: defender.skillProfile || (hero ? heroSkillProfile(hero) : null),
      skillCooldown: defender.skillCooldown || 0,
      setSkills: setSkillOf(hero),
      spriteUrl: (hero ? heroSpriteSheet(hero) : '') || '../assets/sprites/traveler-sprite-sheet.webp',
      statuses: statusList(defender).map(({ type, turns, power, def }) => ({ type, label: def.label, icon: def.icon, turns, power })),
      alive: !defender.dead
    };
    // player 固定為守軍名單第一人（v885），party 固定排除他的 uid，
    // 同一個人不會在 player 與 party 各算一次（實機第 53 晚兩個人同時上場）。
  }).filter(item => !defender || String(item.uid) !== String(defender.uid));

  return {
    type: 'ro:snapshot',
    battle: 'defense',
    battleId: state.battle && state.battle.battleId != null ? state.battle.battleId : null,
    // 夜晚攻城不該因為玩家切到別的頁面就停擺（以前會卡死：沒有任何按鈕能推進戰鬥）
    active: Boolean(state.enemy) && aliveDefenderList.length > 0,
    zone: { id: 'home-siege', name: '城牆守備' },
    player,
    party,
    enemies,
    wall: { hp: state.defense.wall.hp, maxHp: state.defense.wall.maxHp }
  };
}

function refreshDefenseEnemyTotals() {
  if (!state.enemy?.units) return;
  const alive = state.enemy.units.filter(enemy => enemy.hp > 0);
  state.enemy.count = alive.length;
  state.enemy.hp = alive.reduce((sum, enemy) => sum + enemy.hp, 0);
  state.enemy.maxHp = state.enemy.units.reduce((sum, enemy) => sum + enemy.maxHp, 0);
  state.enemy.power = alive.reduce((sum, enemy) => sum + enemy.power, 0);
}

// 除錯觀察窗（只讀，不影響遊戲）：確認「守軍 4 人」是否真的 4 個人都被送進 RO 戰場。
if (typeof window !== 'undefined') {
  window.__defenseDiag = () => {
    const msg = roDefenseSnapshotMessage();
    return {
      day: state.day,
      phase: state.phase,
      postNight: Boolean(state.postNight),
      enemyUnits: (state.enemy?.units || []).filter(u => u.hp > 0).length,
      rosterDefense: defenders().map(h => `${h.name}(Lv.${h.level})`),
      snapshotActive: Boolean(msg.active),
      snapshotPlayer: msg.player ? `${msg.player.name || 'player'} hp ${msg.player.hp}/${msg.player.maxHp}` : null,
      snapshotParty: (msg.party || []).map(p => `${p.name} hp ${p.hp}/${p.maxHp} alive ${p.alive}`),
      battleDefenders: (state.battle?.defenders || []).map(d => `${d.name} hp ${Math.round(d.hp)}/${d.maxHp} dead ${d.dead}`),
      wall: `${state.defense.wall.hp}/${state.defense.wall.maxHp}`
    };
  };
}

let lastDefenseSnapshotSig = '';
function syncDefenseBattleFrame(force = false) {
  const frame = document.getElementById('defenseBattleFrame');
  const iframe = document.getElementById('defenseBattleIframe');
  const message = roDefenseSnapshotMessage();
  if (frame) frame.classList.toggle('ro-active', message.active);
  const sig = [message.battleId, message.active ? 1 : 0, message.enemies.map(e => e.eid).join('.'), // v1192 簽名含敵人 eid（增援同隻數不得被去重擋下，守城實測卡夜晚不結算）
    message.party.map(m => m.uid).join('.'), message.player?.uid].join('|'); // v1184 快照去重（同野外）
  if (!force && sig === lastDefenseSnapshotSig && message.active) return;
  lastDefenseSnapshotSig = sig;
  postRoMessage(iframe, message);
}

function applyRoLoot(drop) {
  if (!drop) return;
  const amount = Math.max(1, Number(drop.amount) || 1);
  if (drop.type === 'coin') {
    state.resources.coin = (state.resources.coin || 0) + amount;
    if (state.world) state.world.pickupCoin = (Number(state.world.pickupCoin) || 0) + amount; // v1173 戰鬥拾取金幣另計，結算說明差額
  } else if (RESOURCE_LABELS[drop.type]) {
    state.resources[drop.type] = (state.resources[drop.type] || 0) + amount;
  } else if (drop.type === 'hp') {
    state.potions.hp = Math.max(0, state.potions.hp + amount);
  } else if (drop.type === 'sp') {
    state.potions.sp = Math.max(0, state.potions.sp + amount);
  } else if (drop.type === 'equipment') {
    const template = EQUIPMENT_POOL.find(item => item.id === drop.templateId) || randomLootTemplate(zoneById(state.world?.zoneId)); // v1185 地板裝備掉落跟區域階梯
    const eq = makeEquipment(template.id);
    eq.quality = drop.quality || 'common';
    state.equipment.push(eq);
    addLog(`自動撿取裝備：${eq.name}（${EQUIP_QUALITY[eq.quality]?.name || '普通'}）。`);
  } else if (drop.type === 'card') {
    const template = SOCKET_POOL.find(card => card.id === drop.cardId) || SOCKET_POOL[Math.floor(Math.random() * SOCKET_POOL.length)];
    state.socketCards.push({ ...template, uid: state.uid++, level: 1, boundEquip: null });
    addLog(`自動撿取鑲嵌卡：${template.name}。`);
  } else if (drop.type === 'exp') {
    const hero = worldDefenders()[0] || state.roster.find(h => h.isPlayer);
    if (hero) gainExp(hero, amount);
    if (state.world) { state.world.pickupExp = (Number(state.world.pickupExp) || 0) + amount; if (!state.world.pickupExpByUid) state.world.pickupExpByUid = {}; state.world.pickupExpByUid[hero.uid] = (Number(state.world.pickupExpByUid[hero.uid]) || 0) + amount; } // v1175 拾取 EXP 另計
  }
}

let lastRoMessageAt = 0; let combatSyncTimer = 0;
// v1173 戰鬥卡頁根因：iframe 每一下傷害都 postMessage，主頁面每則都 afterChange
// （全量 stringify 存檔＋整頁 render），主執行緒被洗版、頁面數分鐘讀不到、看門狗 interval 也被餓死。
// 改高頻戰鬥訊息合併同步：狀態即時更新，存檔＋render 最多每 700ms 一次；結算類訊息仍即時。
let lastCombatSaveAt = 0;
// v1184 戰鬥同步輕量化：render 已改頁面範圍化；存檔（全量 stringify＋主/備/快照三寫）戰鬥中最多每 3 秒一次，
// 結算/死亡/拾取完成仍走 afterChange 即時落盤，崩潰最多損失 3 秒戰鬥進度。
function scheduleCombatSync(){ if(combatSyncTimer) return; combatSyncTimer=setTimeout(()=>{ combatSyncTimer=0; clampResources(); if (Date.now() - lastCombatSaveAt >= 3000) { lastCombatSaveAt = Date.now(); saveState(); } render(); },700); }
function handleRoBridgeMessage(event) {
  const data = event.data;
  if (!data || typeof data !== 'object' || typeof data.type !== 'string' || !data.type.startsWith('ro:')) return;
  lastRoMessageAt = Date.now();
  const defenseIframe = document.getElementById('defenseBattleIframe');
  const battle = data.battle || (event.source === defenseIframe?.contentWindow ? 'defense' : 'world');
  if (battle === 'defense') return handleDefenseRoMessage(data);
  handleWorldRoMessage(data);
}

function handleWorldRoMessage(data) {
  const w = state.world;
  if (!w) return;

  if (data.type === 'ro:ready') {
    syncRoBattleFrame(true);
    return;
  }
  if (data.type === 'ro:bossPhase') {
    const enemy = w.enemies.find(item => item.eid === Number(data.eid));
    if (enemy) {
      enemy.phase = Number(data.phase) || bossPhaseIndex(enemy);
      enemy.lastPhaseChange = Date.now();
    }
    scheduleCombatSync();
    return;
  }
  if (data.type === 'ro:enemyDamage') {
    w.combatReport = w.combatReport || emptyCombatReport();
    addReportStat(w.combatReport, 'attacks', 1);
    if (data.miss) {
      addReportStat(w.combatReport, 'misses', 1);
    } else {
      addReportStat(w.combatReport, 'damage', Number(data.amount) || 0);
      if (data.attackerUid != null && Number(data.amount) > 0) { if (!w.contribByUid) w.contribByUid = {}; w.contribByUid[data.attackerUid] = (Number(w.contribByUid[data.attackerUid]) || 0) + Number(data.amount); } // v1177 個人傷害貢獻
      if (data.crit) addReportStat(w.combatReport, 'crits', 1);
      if (!data.statusTick && Array.isArray(data.statuses) && data.statuses.length) addReportStat(w.combatReport, 'statuses', data.statuses.length);
    }
    const enemy = w.enemies.find(item => item.eid === Number(data.eid));
    if (enemy) {
      enemy.hp = Math.max(0, enemy.hp - (Number(data.amount) || 0));
      enemy.lastDamage = Number(data.amount) || 0;
      enemy.lastCrit = Boolean(data.crit);
      if (Array.isArray(data.statuses)) enemy.statuses = normalizeStatuses({ statuses: data.statuses });
    }
    scheduleCombatSync();
    return;
  }
  if (data.type === 'ro:enemyDead') {
    const enemy = w.enemies.find(item => item.eid === Number(data.eid));
    if (enemy && !enemy.roRewarded) {
      enemy.roRewarded = true;
      enemy.hp = 0;
      // 擊殺 EXP 原本只給隊列第一人，導致主力越練越強、同伴永遠停在原地（蜜柑 Lv.4 卡整場）。
      const exp = Math.max(2, Math.round((enemy.level <= 30 ? enemy.level * 1.6 : 48 + (enemy.level - 30) * 0.8) + (enemy.boss ? 18 : enemy.elite ? 8 : 0))); // v1178 後區擊殺 EXP 遞減
      const squad = worldDefenders().length ? worldDefenders() : [heroById(w.defenders[0]?.uid)].filter(Boolean);
      if (!state.world.killExpByUid) state.world.killExpByUid = {};
      // v1177 祭司/蜜柑增量同步根因：非隊長全員同值 exp*0.7。改總池不變、依個人傷害貢獻分配
      // （50% 平均保底＋50% 貢獻比例，治療/輔助不歸零；無貢獻資料時平均）。
      const pool = Math.round(exp * (1 + 0.7 * Math.max(0, squad.length - 1)));
      const contribs = squad.map(h => Number(state.world.contribByUid?.[h.uid]) || 0);
      const contribTotal = contribs.reduce((a, b) => a + b, 0);
      let assigned = 0;
      squad.forEach((hero, index) => {
        let g;
        if (index === squad.length - 1) g = Math.max(1, pool - assigned);
        else {
          const share = contribTotal > 0 ? (0.5 / squad.length + 0.5 * contribs[index] / contribTotal) : 1 / squad.length;
          g = Math.max(1, Math.round(pool * share)); assigned += g;
        }
        gainExp(hero, g); state.world.killExpByUid[hero.uid] = (Number(state.world.killExpByUid[hero.uid]) || 0) + g;
      });
    }
    // 實玩：13 隻怪的野外戰要打兩分半，主戰報面板全程停在「小隊自動索敵接戰中」，
    // 玩家看不出還有幾隻、有沒有在推進（進度只寫在角落的 #worldFightProgress）。
    const aliveLeft = w.enemies.filter(item => item.hp > 0);
    if (aliveLeft.length) {
      const bossLeft = w.enemies.find(item => item.boss && item.hp > 0);
      w.report = `${w.isBoss ? '首領戰' : '野外遭遇戰'}：已擊退 ${w.enemies.length - aliveLeft.length}/${w.enemies.length}｜剩 ${aliveLeft.length} 隻・敵方戰力 ${Math.round(aliveLeft.reduce((sum, item) => sum + (item.power || 0), 0))}`
        + (bossLeft ? `｜${bossLeft.name} ${Math.max(0, Math.round(bossLeft.hp))}/${Math.round(bossLeft.maxHp || 0)}` : '');
    }
    if (w.enemies.length && w.enemies.every(item => item.hp <= 0)) {
      w.lootPending = true;
      w.lootAt = Date.now();
      window.setTimeout(() => {
        if (state.world === w && w.mode !== 'idle' && w.enemies.length && w.enemies.every(item => item.hp <= 0)) {
          settleWorld(true);
          scheduleCombatSync();
        }
      }, 2500);
    }
    scheduleCombatSync();
    return;
  }
  if (data.type === 'ro:enemyHeal') {
    // v1192：首領花療/召喚星光的治療要同步回主程式，否則快照重送會把治療蓋掉、戰報血量也對不上。
    const enemy = w.enemies.find(item => item.eid === Number(data.eid));
    if (enemy && enemy.hp > 0) enemy.hp = Math.min(enemy.maxHp || enemy.hp, enemy.hp + Math.max(0, Number(data.amount) || 0));
    scheduleCombatSync();
    return;
  }
  if (data.type === 'ro:lootDone') {
    if (w.enemies.length && w.enemies.every(item => item.hp <= 0)) settleWorld(true);
    afterChange();
    return;
  }
  if (data.type === 'ro:playerSkill') {
    w.combatReport = w.combatReport || emptyCombatReport();
    addReportStat(w.combatReport, 'skills', 1);
    scheduleCombatSync();
    return;
  }
  if (data.type === 'ro:combatState') {
    w.combatReport = w.combatReport || emptyCombatReport();
    if (data.setSkills) addSetSkillProcs(w.combatReport, data.setSkills);
    if (data.state && data.state !== w.lastCombatState) addReportStat(w.combatReport, 'moves', 1);
    if (data.targetEid != null && data.targetEid !== w.lastCombatTarget) addReportStat(w.combatReport, 'targetSwitches', 1);
    w.lastCombatState = data.state || null;
    w.lastCombatTarget = data.targetEid ?? null;
    scheduleCombatSync();
    return;
  }
  if (data.type === 'ro:playerDamage' || data.type === 'ro:playerStatus') {
    w.combatReport = w.combatReport || emptyCombatReport();
    if (data.type === 'ro:playerStatus') {
      // v1192：HP 同步訊息不帶 statuses，原本每則都 +1 狀態觸發，戰報灌水（守城端早已修，野外漏修）。
      if (Array.isArray(data.statuses) && data.statuses.length) addReportStat(w.combatReport, 'statuses', data.statuses.length);
      if (Number(data.heal) > 0) addReportStat(w.combatReport, 'heal', Number(data.heal));
    } else {
      addReportStat(w.combatReport, 'taken', Number(data.amount) || 0);
      if (data.miss) addReportStat(w.combatReport, 'misses', 1);
      if (Number(data.heal) > 0) addReportStat(w.combatReport, 'heal', Number(data.heal));
      if (Boolean(data.taunted)) addReportStat(w.combatReport, 'taunted', 1);
    }
    // v1193 有 uid 卻對不到只記統計不寫血量（同守城端）；原本 fallback 把別人的 HP 寫到首位存活者身上
    const defender = data.uid == null
      ? (w.defenders.find(d => !d.dead) || w.defenders[0])
      : w.defenders.find(d => String(d.uid) === String(data.uid));
    if (defender) {
      defender.hp = Math.max(0, Number(data.hp ?? defender.hp) || 0);
      defender.sp = Math.max(0, Number(data.sp ?? defender.sp) || 0);
      if (Number.isFinite(Number(data.shieldTurns))) defender.shieldTurns = Math.max(0, Math.round(Number(data.shieldTurns)));
      if (Number.isFinite(Number(data.skillCooldown))) defender.skillCooldown = Math.max(0, Math.round(Number(data.skillCooldown)));
      const linkedHero = heroById(defender.uid);
      if (linkedHero) linkedHero.worldSkillCooldown = defender.skillCooldown;
      defender.dead = defender.hp <= 0;
      defender.lastDamage = Number(data.amount) || 0;
    }
    if (w.defenders.length && w.defenders.every(d => d.dead)) { settleWorld(false); afterChange(); return; }
    // v1184 根因修復：受擊/HP-SP 同步原本每則直接 afterChange（全量存檔＋整頁 render），
    // SP 回復讓同步達每秒數十則，主執行緒被洗版、頁面整場讀不到甚至崩潰。改走合併同步（同守城）。
    scheduleCombatSync();
    return;
  }
  if (data.type === 'ro:potion') {
    w.combatReport = w.combatReport || emptyCombatReport();
    if (Number(data.heal) > 0) addReportStat(w.combatReport, 'heal', Number(data.heal));
    if (data.kind === 'hp') state.potions.hp = Math.max(0, state.potions.hp - 1);
    if (data.kind === 'sp') state.potions.sp = Math.max(0, state.potions.sp - 1);
    const defender = w.defenders.find(d => !d.dead) || w.defenders[0];
    if (defender) {
      defender.hp = Math.max(0, Number(data.hp ?? defender.hp) || 0);
      defender.sp = Math.max(0, Number(data.sp ?? defender.sp) || 0);
    }
    scheduleCombatSync();
    return;
  }
  if (data.type === 'ro:lootPickup') {
    applyRoLoot(data.drop);
    scheduleCombatSync();
  }
}

function handleDefenseRoMessage(data) {
  if (data.type === 'ro:ready') {
    syncDefenseBattleFrame(true);
    return;
  }
  if (data.type === 'ro:playerSkill') {
    state.battle = state.battle || {};
    state.battle.combatReport = state.battle.combatReport || emptyCombatReport();
    addReportStat(state.battle.combatReport, 'skills', 1);
    scheduleCombatSync();
    return;
  }
  if (data.type === 'ro:combatState') {
    // 以前守城直接丟掉 combatState，戰報「走位／目標切換」永遠是 0，看起來像沒在打。
    state.battle = state.battle || {};
    const battle = state.battle;
    battle.combatReport = battle.combatReport || emptyCombatReport();
    if (data.setSkills) addSetSkillProcs(battle.combatReport, data.setSkills);
    if (data.state && data.state !== battle.lastCombatState) addReportStat(battle.combatReport, 'moves', 1);
    if (data.targetEid != null && data.targetEid !== battle.lastCombatTarget) addReportStat(battle.combatReport, 'targetSwitches', 1);
    battle.lastCombatState = data.state || null;
    battle.lastCombatTarget = data.targetEid ?? null;
    scheduleCombatSync();
    return;
  }
  if (data.type !== 'ro:playerDamage' && data.type !== 'ro:playerStatus' && !state.enemy) return;

  if (data.type === 'ro:bossPhase') {
    const enemy = [state.enemy?.units || [], state.world?.enemies || []]
      .flat()
      .find(item => item.eid === Number(data.eid));
    if (enemy) {
      enemy.phase = Number(data.phase) || bossPhaseIndex(enemy);
      enemy.lastPhaseChange = Date.now();
      refreshDefenseEnemyTotals();
    }
    scheduleCombatSync();
    return;
  }
  if (data.type === 'ro:enemyDamage') {
    state.battle = state.battle || {};
    state.battle.combatReport = state.battle.combatReport || emptyCombatReport();
    addReportStat(state.battle.combatReport, 'attacks', 1);
    if (data.miss) {
      addReportStat(state.battle.combatReport, 'misses', 1);
    } else {
      addReportStat(state.battle.combatReport, 'damage', Number(data.amount) || 0);
      if (data.crit) addReportStat(state.battle.combatReport, 'crits', 1);
      if (!data.statusTick && Array.isArray(data.statuses) && data.statuses.length) addReportStat(state.battle.combatReport, 'statuses', data.statuses.length);
    }
    const enemy = state.enemy.units.find(item => item.eid === Number(data.eid));
    if (enemy) {
      enemy.hp = Math.max(0, enemy.hp - (Number(data.amount) || 0));
      enemy.lastDamage = Number(data.amount) || 0;
      enemy.lastCrit = Boolean(data.crit);
      if (Array.isArray(data.statuses)) enemy.statuses = normalizeStatuses({ statuses: data.statuses });
      refreshDefenseEnemyTotals();
    }
    scheduleCombatSync();
    return;
  }
  if (data.type === 'ro:enemyDead') {
    const enemy = state.enemy.units.find(item => item.eid === Number(data.eid));
    if (enemy) {
      enemy.hp = 0;
      enemy.lastDamage = 0;
      refreshDefenseEnemyTotals();
    }
    scheduleCombatSync();
    return;
  }
  if (data.type === 'ro:playerDamage' || data.type === 'ro:playerStatus') {
    const defenderList = state.battle?.defenders || [];
    state.battle = state.battle || {};
    state.battle.combatReport = state.battle.combatReport || emptyCombatReport();
    if (data.type === 'ro:playerStatus') {
      // 「狀態觸發」原本把「我方被攻擊時身上掛著幾個狀態」也算進去，
      // 一晚被圍毆上百次就變成 354 次，看起來像放了一整晚技能。
      // 這裡只記「隊友身上冒出狀態」的受傷事件，攻擊施加狀態仍計在 ro:enemyDamage。
      if (Array.isArray(data.statuses) && data.statuses.length) addReportStat(state.battle.combatReport, 'defenderStatused', data.statuses.length);
      if (Number(data.heal) > 0) addReportStat(state.battle.combatReport, 'heal', Number(data.heal));
      if (Boolean(data.taunted)) addReportStat(state.battle.combatReport, 'taunted', 1);
    } else {
      addReportStat(state.battle.combatReport, 'taken', Number(data.amount) || 0);
      if (data.miss) addReportStat(state.battle.combatReport, 'misses', 1);
      if (Array.isArray(data.statuses) && data.statuses.length) addReportStat(state.battle.combatReport, 'defenderStatused', data.statuses.length);
      if (Number(data.heal) > 0) addReportStat(state.battle.combatReport, 'heal', Number(data.heal));
      if (Boolean(data.taunted)) addReportStat(state.battle.combatReport, 'taunted', 1);
    }
    // 依 uid 對應到被攻擊的那名防守者（主角或同伴），把各自 HP 寫回主程式；
    // 僅在沒有帶 uid（舊版 iframe）時才退回首位存活防守者。
    // 實機：iframe 回報的 uid 對不到守軍時，舊寫法會退回「第一個還活著的防守者」，
    // 於是別人的 HP 被寫到這個人身上、把他記成倒下（戰報出現「伐木者 HP 0／133 倒下」
    // 但畫面上他明明滿血）。有 uid 卻對不到就只記統計、不寫血量。
    const defender = data.uid == null
      ? (defenderList.find(d => !d.dead) || defenderList[0])
      : defenderList.find(d => String(d.uid) === String(data.uid));
    if (defender) {
      const beforeHp = Number(defender.hp) || 0;
      const nextHp = Number(data.hp ?? defender.hp);
      const nextSp = Number(data.sp ?? defender.sp);
      defender.hp = Math.max(0, Number.isFinite(nextHp) ? nextHp : defender.hp);
      // 中毒／灼燒這類持續傷害只會走 ro:playerStatus，以前完全不算「承傷」，
      // 於是戰報出現「承傷 38、兩名成員卻全部撤退」這種玩家不可能相信的數字。
      // 持續傷害已經由 iframe 的 ro:playerDamage 逐次送來（tickCombatStatuses），
      // 這裡再從 HP 差補一次就會重複計算（實機曾出現承傷 14721／15798）。維持只信 playerDamage。
      defender.sp = Math.max(0, Number.isFinite(nextSp) ? nextSp : defender.sp);
      if (Number.isFinite(Number(data.maxHp))) defender.maxHp = Math.max(1, Number(data.maxHp));
      if (Number.isFinite(Number(data.maxSp))) defender.maxSp = Math.max(1, Number(data.maxSp));
      defender.dead = defender.hp <= 0;
      defender.lastDamage = Number(data.amount) || 0;
      if (Number.isFinite(Number(data.shieldTurns))) defender.shieldTurns = Math.max(0, Math.round(Number(data.shieldTurns)));
      if (Number.isFinite(Number(data.skillCooldown))) defender.skillCooldown = Math.max(0, Math.round(Number(data.skillCooldown)));
      if (Array.isArray(data.statuses)) defender.statuses = normalizeStatuses({ statuses: data.statuses });
    }
    if (defenderList.length && defenderList.every(d => d.dead)) settleNight(false);
    scheduleCombatSync();
    return;
  }
  if (data.type === 'ro:potion') {
    state.battle = state.battle || {};
    state.battle.combatReport = state.battle.combatReport || emptyCombatReport();
    if (Number(data.heal) > 0) addReportStat(state.battle.combatReport, 'heal', Number(data.heal));
    if (data.kind === 'hp') state.potions.hp = Math.max(0, state.potions.hp - 1);
    if (data.kind === 'sp') state.potions.sp = Math.max(0, state.potions.sp - 1);
    const defender = (state.battle?.defenders || []).find(d => d.uid === Number(data.uid)) || state.battle?.defenders?.[0];
    if (defender) {
      defender.hp = Math.max(0, Number(data.hp ?? defender.hp) || 0);
      defender.sp = Math.max(0, Number(data.sp ?? defender.sp) || 0);
    }
    scheduleCombatSync();
    return;
  }
  if (data.type === 'ro:lootPickup') {
    applyRoLoot(data.drop);
    scheduleCombatSync();
    return;
  }
  if (data.type === 'ro:enemyHeal') {
    const enemy = state.enemy.units.find(item => item.eid === Number(data.eid));
    if (enemy && enemy.hp > 0) { enemy.hp = Math.min(enemy.maxHp || enemy.hp, enemy.hp + Math.max(0, Number(data.amount) || 0)); refreshDefenseEnemyTotals(); }
    scheduleCombatSync();
    return;
  }
  if (data.type === 'ro:lootDone') {
    if (state.enemy.units.every(enemy => enemy.hp <= 0)) {
      const waveNo = Number(state.enemy.wave) || state.day;
      // 前 8 晚不補兵：新手 8 人打 3 隻本來就會幾秒秒光，
      // 一補兵戰報就變「全清 5 隻」跟預估 3 隻對不上，玩家只覺得數字在亂跳。
      // 中後期怪硬、打得到 6 回合，補兵才有意義。
      if ((state.battle?.roRound || 0) < NIGHT_MIN_ROUNDS && waveNo > 8) spawnNightReinforcement();
      else settleNight(true);
    }
    scheduleCombatSync();
  }
}

if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
  window.addEventListener('message', handleRoBridgeMessage);
}
if (typeof document !== 'undefined' && typeof document.addEventListener === 'function') {
  setInterval(() => { try { battleWatchdog(); } catch (e) {} }, 500); // v1173 看門狗獨立計時，不被其他 tick 拖住
if (typeof window !== 'undefined' && window.addEventListener) { let roResizeTimer = 0; window.addEventListener('resize', () => { clearTimeout(roResizeTimer); roResizeTimer = setTimeout(() => { const f = document.getElementById('roBattleFrame'); if (f?.classList.contains('ro-active') && window.innerWidth <= 900) document.getElementById('worldStage')?.scrollIntoView({ block: 'start' }); }, 250); }); } // v1182 翻轉後戰場捲回視野
if (typeof document!=='undefined' && document.addEventListener) document.addEventListener('visibilitychange', () => {
    if (!document.hidden) {
      syncRoBattleFrame(true);
      syncDefenseBattleFrame(true);
    }
  });
}

function unitVisualKey(unit, isEnemy) {
  return isEnemy ? `e-${unit.eid}` : `d-${unit.uid}`;
}

function ensureVisualFields(unit, side) {
  if (!unit.visual) unit.visual = {};
  const v = unit.visual;
  Object.assign(v, {
    side,
    facing: side === 'def' ? 'right' : 'left',
    state: v.state || 'idle',
    frame: v.frame || 0,
    attackAt: v.attackAt || 0,
    hitAt: v.hitAt || 0,
    walkAt: v.walkAt || 0,
    deadAt: v.deadAt || 0,
    castAt: v.castAt || 0,
    kbx: v.kbx || 0,
    attackPhase: v.attackPhase || '',
    path: Array.isArray(v.path) ? v.path : [],
    stuckAt: v.stuckAt || 0,
    lastX: typeof v.lastX === 'number' ? v.lastX : null,
    lastY: typeof v.lastY === 'number' ? v.lastY : null
  });
  return v;
}

function ensureUnitVisual(unit, side, index, total) {
  const lane = total <= 1 ? 0 : index - (total - 1) / 2;
  const homeX = side === 'def' ? 22 : 78;
  const homeY = 50 + lane * 14;
  const v = ensureVisualFields(unit, side);
  if (typeof v.x !== 'number' || typeof v.y !== 'number') {
    v.x = v.tx = homeX;
    v.y = v.ty = homeY;
  }
  return v;
}

function markAttackVisual(unit, side) {
  const v = ensureVisualFields(unit, side);
  v.attackAt = performance.now();
}

function markHitVisual(unit, targetSide) {
  const v = ensureVisualFields(unit, targetSide);
  v.hitAt = performance.now();
  v.kbx = targetSide === 'def' ? -1.8 : 1.8;
}

function markCastVisual(unit) {
  const v = ensureVisualFields(unit, 'def');
  v.castAt = performance.now();
}

const SHEET_NATIVE_LEFT = new Set(['lunadrakepriest', 'midnightnecromancer', 'batranger', 'tideclockalchemist', 'doomgiver', 'silveredge', 'earthwalker']);

function worldSpriteFrame(state, now, visual) {
  if (state === 'dead') return 0;
  if (state === 'walk') return Math.floor((now - visual.walkAt) / 130) % 4;
  if (state === 'attack') return Math.floor((now - visual.attackAt) / 150) % 4;
  if (state === 'cast') return Math.floor((now - visual.castAt) / 170) % 4;
  if (state === 'hit') return Math.floor((now - visual.hitAt) / 160) % 2;
  return Math.floor(now / 650) % 4;
}

let worldVisualRaf = 0;

function updateWorldVisuals() {
  const box = document.getElementById('worldUnits');
  if (!box || state.page !== 'world') return;
  const w = state.world;
  if (!w) return;

  const defenderList = w.defenders || [];
  const enemyList = w.enemies || [];
  const units = [
    ...defenderList.map(u => ({ u, side: 'def' })),
    ...enemyList.map(u => ({ u, side: 'enemy' }))
  ];
  const now = performance.now();

  units.forEach((entry, index) => {
    const { u, side } = entry;
    const v = ensureUnitVisual(u, side, index, units.length);
    const deadUnit = Boolean(u.dead) || u.hp <= 0;
    if (Array.isArray(v.path) && v.path.length && !deadUnit) {
      const waypoint = v.path[0];
      v.tx = waypoint.x;
      v.ty = waypoint.y;
      if (Math.hypot(v.x - waypoint.x, v.y - waypoint.y) <= 3) v.path.shift();
    }
    if (deadUnit) {
      v.state = 'dead';
      v.deadAt = v.deadAt || now;
      v.kbx = 0;
      v.attackPhase = '';
      v.x += (v.tx - v.x) * 0.06;
      v.y += (v.ty - v.y) * 0.06;
    } else if (w.mode === 'combat') {
      const approaching = Boolean(w.approaching);
      const attackRecent = now - v.attackAt < 450;
      const hitRecent = now - v.hitAt < 260;
      const castRecent = now - v.castAt < 520;
      v.state = approaching ? 'walk' : attackRecent ? 'attack' : hitRecent ? 'hit' : castRecent ? 'cast' : 'idle';
      v.attackPhase = attackRecent ? (now - v.attackAt < 150 ? 'windup' : now - v.attackAt < 300 ? 'strike' : 'recover') : '';
      v.kbx = (v.kbx || 0) * 0.84;
      if (Math.abs(v.kbx) < 0.06) v.kbx = 0;
      if (approaching) {
        v.walkAt = v.walkAt || now;
        v.x += Math.max(-1.6, Math.min(1.6, v.tx - v.x));
        v.y += Math.max(-1.1, Math.min(1.1, v.ty - v.y));
      } else {
        v.x += (v.tx - v.x) * 0.08;
        v.y += (v.ty - v.y) * 0.08;
      }
      if (side === 'def') v.x = Math.min(v.x, 47);
      else v.x = Math.max(v.x, 53);
    } else {
      v.state = 'idle';
      const lane = units.length <= 1 ? 0 : index - (units.length - 1) / 2;
      v.tx = side === 'def' ? 22 : 78;
      v.ty = 50 + lane * 14;
      v.x += (v.tx - v.x) * 0.12;
      v.y += (v.ty - v.y) * 0.12;
    }
    v.x = Math.max(10, Math.min(90, v.x));
    v.y = Math.max(28, Math.min(72, v.y));
    v.frame = worldSpriteFrame(v.state, now, v);
  });

  for (let i = 0; i < units.length; i += 1) {
    for (let j = i + 1; j < units.length; j += 1) {
      const a = units[i].u.visual;
      const b = units[j].u.visual;
      if (!a || !b || a.side !== b.side || a.state === 'dead' || b.state === 'dead') continue;
      const dx = a.x - b.x;
      const dy = a.y - b.y;
      if (Math.abs(dx) < 10 && Math.abs(dy) < 15) {
        const push = (15 - Math.abs(dy)) / 2;
        const dir = dy >= 0 ? 1 : -1;
        a.y += dir * push;
        b.y -= dir * push;
        const xDir = dx >= 0 ? 1 : -1;
        a.x += xDir * 0.8;
        b.x -= xDir * 0.8;
      }
    }
  }

  units.forEach(entry => {
    const { u, side } = entry;
    const v = u.visual;
    let el = v.el;
    if (el === undefined || (el && !el.isConnected)) {
      el = box.querySelector(`[data-unit-key="${CSS.escape(unitVisualKey(u, side === 'enemy'))}"]`) || false;
      v.el = el;
      v.sheetEl = undefined;
    }
    if (!el) return;
    el.style.left = `${v.x + (v.kbx || 0)}%`;
    el.style.top = `${v.y}%`;
    el.dataset.spriteState = v.state;
    el.dataset.facing = v.facing || (side === 'enemy' ? 'left' : 'right');
    el.dataset.attackPhase = v.attackPhase || '';
    el.dataset.frame = String(v.frame);
    let sheet = v.sheetEl;
    if (sheet === undefined || (sheet && !sheet.isConnected)) {
      sheet = el.querySelector('.ro-enemy-sheet, .ro-traveler-sheet, .ro-satsuki-sheet, .ro-voidruler-sheet, .ro-eternalbalance-sheet, .ro-lunadrakepriest-sheet, .ro-midnightnecromancer-sheet, .ro-batranger-sheet, .ro-tideclockalchemist-sheet, .ro-doomgiver-sheet, .ro-silveredge-sheet, .ro-frostthundersaint-sheet, .ro-waltzgunner-sheet, .ro-malek-sheet, .ro-earthwalker-sheet, .ro-crimsonembercannon-sheet, .ro-abyssqueen-sheet, .ro-farmer-sheet, .ro-miner-sheet, .ro-lumberjack-sheet, .ro-mimiprincess-sheet, .ro-eclipseempress-sheet, .ro-seniorblacksmith-sheet, .ro-legendblacksmith-sheet, .ro-herbalist-sheet, .ro-elitefarmer-sheet, .ro-seniorfarmer-sheet, .ro-masterfarmer-sheet, .ro-eliteminer-sheet, .ro-seniorminer-sheet, .ro-masterminer-sheet, .ro-elitelumber-sheet, .ro-gateguard-sheet, .ro-foresthunter-sheet, .ro-magicapprentice-sheet, .ro-kaelo-sheet, .ro-mikan-sheet, .ro-ruka-sheet, .ro-lumi-sheet, .ro-karl-sheet, .ro-shiori-sheet, .ro-dongdong-sheet, .ro-taku-sheet, .ro-amin-sheet, .ro-aton-sheet, .ro-aegi-sheet, .ro-maru-sheet, .ro-xiya-sheet, .ro-mick-sheet, .ro-hearn-sheet, .ro-vera-sheet, .ro-roen-sheet, .ro-maren-sheet, .ro-eleora-sheet, .ro-saif-sheet, .ro-radiantgiver-sheet, .ro-chaosannihilation-sheet, .ro-angelknight-sheet, .ro-beastrider-sheet, .ro-smith-sheet, .ro-blacksmith-sheet, .ro-advblacksmith-sheet, .ro-advherbalist-sheet, .ro-seniorherbalist-sheet, .ro-seniorlumber-sheet, .ro-masterlumber-sheet, .ro-masterherbalist-sheet, .ro-knight-stage1-sheet, .ro-knight-stage2-sheet, .ro-knight-stage3-sheet, .ro-knight-stage4-sheet, .ro-beastrider-stage1-sheet, .ro-beastrider-stage2-sheet, .ro-beastrider-stage3-sheet, .ro-beastrider-stage4-sheet, .ro-rogue-stage1-sheet, .ro-rogue-stage2-sheet, .ro-rogue-stage3-sheet, .ro-rogue-stage4-sheet, .ro-priest-stage1-sheet, .ro-priest-stage2-sheet, .ro-priest-stage3-sheet, .ro-priest-stage4-sheet, .ro-mage-stage1-sheet, .ro-mage-stage2-sheet, .ro-mage-stage3-sheet, .ro-mage-stage4-sheet, .ro-archer-stage1-sheet, .ro-archer-stage2-sheet, .ro-archer-stage3-sheet, .ro-archer-stage4-sheet, .ro-berserker-stage1-sheet, .ro-berserker-stage2-sheet, .ro-berserker-stage3-sheet, .ro-berserker-stage4-sheet, .ro-shadowblade-stage1-sheet, .ro-shadowblade-stage2-sheet, .ro-shadowblade-stage3-sheet, .ro-shadowblade-stage4-sheet, .ro-kaelo-sheet, .ro-mikan-sheet, .ro-summoner-stage1-sheet, .ro-summoner-stage2-sheet, .ro-summoner-stage3-sheet, .ro-summoner-stage4-sheet') || false;
      v.sheetEl = sheet;
    }
    if (sheet) {
      const sheetRow = { idle: 0, walk: 1, attack: 2, cast: 3, hit: 4, dead: 5 };
      const row = sheetRow[v.state] ?? 0;
      const col = Math.min(3, Number(v.frame) || 0);
      sheet.style.backgroundPosition = `${(col / 3) * 100}% ${(row / 5) * 100}%`;
    }
  });
}

function startWorldVisualLoop() {
  if (worldVisualRaf) return;
  const loop = () => {
    updateWorldVisuals();
    worldVisualRaf = requestAnimationFrame(loop);
  };
  worldVisualRaf = requestAnimationFrame(loop);
}

// v1221 倉庫擴充花金幣買（楊城市拍板）：基礎上限120，第20天起可花金幣擴充，每次+60上限，
// 價格第一次20000金、之後每次+15000金（20000/35000/50000/65000...），擴到300需3次合計105000金；
// 倉庫建築加成另計不變，溢出擋下保留。v1220舊檔免費300視同已擴3次（normalize 處理）。
function warehouseExpansions() { return Math.max(0, Math.round(Number(state.warehouseExpansions) || 0)); }
function resourceCapBase() { return 120 + warehouseExpansions() * 60; }
function resourceCap() {
  return resourceCapBase() + (state.facilities.warehouse.plot ? state.facilities.warehouse.level * 80 : 0);
}
function warehouseExpansionCost() { return 20000 + warehouseExpansions() * 15000; }
function buyWarehouseExpansion() {
  if ((Number(state.day) || 1) < 20) { addLog('倉庫擴充第20天開放。'); render(); return; }
  const cost = warehouseExpansionCost();
  if (!payCost({ coin: cost })) return;
  state.warehouseExpansions = warehouseExpansions() + 1;
  addLog(`倉庫擴充完成（-${cost} 金幣）：基礎上限 ${resourceCapBase() - 60} → ${resourceCapBase()}。`);
  afterChange();
}
function homeBuildingState(id) { return state.buildings[id] || state.defense[id] || state.facilities[id] || null; }
function buildingAtPlot(plot, excludeId) {
  return HOME_BUILDING_DEFS.find(def => def.id !== excludeId && homeBuildingState(def.id)?.plot === plot);
}
function placementState(def) {
  const current = def && homeBuildingState(def.id);
  const isNew = !current?.plot;
  const cost = isNew ? (PLOT_BUILD_COSTS[def.id] || {}) : {};
  const locked = def.id === 'trap' && !isUnlocked('trap');
  const resource = resourceCostState(cost);
  return {
    cost,
    resource,
    isNew,
    locked,
    disabled: locked || (isNew && !resource.enough),
    hint: locked ? '尚未解鎖' : isNew ? resource.hint : '搬遷免費'
  };
}

function setHomePlot(id, plot) {
  const current = homeBuildingState(id);
  if (!current) return false;
  if (!PLOT_IDS.includes(plot)) {
    addLog('這塊地不存在（畫面資料過期），請關掉視窗重新選一次空地。');
    return false;
  }
  if (id === 'trap' && !isUnlocked('trap')) { addLog('守住第 1 晚後，才能放置守備陷阱。'); return false; }
  const isNew = !current.plot;
  if (isNew && !payCost(PLOT_BUILD_COSTS[id] || {})) return false;
  const occupant = buildingAtPlot(plot, id);
  let displaced = null;
  if (occupant) {
    // 實機：連續把新建設放到同一塊空地時，前一棟被默默移回未放置、資源不退，
    // 日誌卻只寫「已配置到空地 5」，玩家會以為兩棟都放好了。
    homeBuildingState(occupant.id).plot = null;
    displaced = BUILDINGS[occupant.id]?.name || HOME_BUILDING_DEFS.find(d => d.id === occupant.id)?.name || occupant.id;
  }
  current.plot = plot;
  return { ok: true, displaced };
}
function plotLabel(plotId) { return `空地 ${PLOT_IDS.indexOf(plotId) + 1}`; }

function isUnlocked(key) {
  if (key === 'trap') return state.stats.wins >= 1;
  if (key === 'holo-craft') return state.stats.wins >= 5;
  return true;
}

function clampResources() {
  const cap = resourceCap();
  Object.keys(state.resources).forEach(k => {
    if (k === 'coin') return;
    state.resources[k] = Math.min(cap, Math.max(0, Math.floor(state.resources[k] || 0)));
  });
}

// v736：玩家看得到資源數字，卻看不到「生產線有沒有在動」。
// D145 實測：4 座生產建築都建好了、worker 全部 null（全員在守城與遠征），
// 資源只在守城與大世界拿，家園生產等於停擺，而畫面上完全沒有提示。
function productionStatus() {
  const list = Object.entries(state.buildings || {})
    .filter(([id, b]) => b && b.plot && BUILDINGS[id] && BUILDINGS[id].resource)
    .map(([id, b]) => ({
      id,
      name: BUILDINGS[id].name,
      level: b.level || 1,
      worker: b.worker ?? null,
      hero: b.worker != null ? heroById(b.worker) : null
    }));
  const idle = list.filter(row => !row.hero || row.hero.assignment !== row.id || row.hero.injured);
  const idleHeroes = state.roster.filter(h => !h.injured && h.assignment === 'idle');
  return { list, staffed: list.length - idle.length, idle, idleHeroes };
}

function productionTick() {
  const reward = {
    source: 'production',
    win: true,
    day: state.day,
    title: '本次生產收穫',
    resources: {},
    equipment: [],
    cards: [],
    crystals: [],
    bonuses: [],
    expGain: 0,
    members: [],
    detail: '目前營運週期：已配置建築或採集駐點生產資源，指派角色獲得少量 EXP。'
  };
  Object.entries(state.buildings).forEach(([buildingId, building]) => {
    const def = BUILDINGS[buildingId];
    const hero = heroById(building.worker);
    if (!building.plot || !hero || hero.assignment !== buildingId) return;
    const before = { level: hero.level, exp: hero.exp, threshold: expNextThreshold(hero) };
    const prod = productionOf(hero, def.resource);
    const baseAmount = prod > 0 ? Math.max(1, Math.round((def.base + building.level) * 0.35 + prod * (1 + building.level * 0.12))) : Math.max(1, Math.round(def.base * 0.15));
    const amount = Math.max(1, Math.round(baseAmount * productionMultFor(buildingId))); // v1189 相鄰/受損/攻破隔天倍率
    state.resources[def.resource] = (state.resources[def.resource] || 0) + amount;
    reward.resources[def.resource] = (reward.resources[def.resource] || 0) + amount;
    gainExp(hero, 1);
    reward.expGain += 1;
    reward.members.push({
      name: hero.name,
      level: hero.level,
      beforeLevel: before.level,
      exp: hero.exp,
      expGain: 1,
      threshold: expNextThreshold(hero),
      leveledUp: hero.level > before.level
    });
  });
  Object.entries(state.outposts || {}).forEach(([zoneId, record]) => {
    const zone = zoneById(zoneId);
    const resource = zoneOutpostResource(zone);
    const hero = heroById(record?.worker);
    const amount = outpostProduction(zone, record, hero);
    if (!resource || !hero || hero.assignment !== 'outpost' || hero.injured || amount <= 0) return;
    const before = { level: hero.level, exp: hero.exp, threshold: expNextThreshold(hero) };
    state.resources[resource] = (state.resources[resource] || 0) + amount;
    reward.resources[resource] = (reward.resources[resource] || 0) + amount;
    gainExp(hero, 1);
    reward.expGain += 1;
    reward.members.push({
      name: hero.name,
      level: hero.level,
      beforeLevel: before.level,
      exp: hero.exp,
      expGain: 1,
      threshold: expNextThreshold(hero),
      leveledUp: hero.level > before.level
    });
  });
  // 實機第 37 晚：守城一結束，生產週期立刻跑一次把 state.homeReward 蓋成「本次生產收穫」，
  // 玩家永遠看不到該晚的傷害／承傷／治療戰報。生產改用獨立槽位，當天已有守城戰報就不覆蓋。
  clampResources(); // v1175 生產入帳後夾上限，不再 128/120
  if (reward.members.length) {
    state.productionReward = reward;
    const keepDefense = state.homeReward && state.homeReward.source === 'defense' && state.homeReward.day === state.day;
    if (!keepDefense) state.homeReward = reward;
  }
}

function staminaReminderEnabled() {
  return state.settings.staminaReminder && !state.staminaReminderSnoozed;
}

function enterSiegeStandby(openPrompt = true) {
  if (state.siegeStandby || state.phase !== 'day' || state.world.mode !== 'idle') return;
  state.siegeStandby = true;
  state.prepareLeft = SIEGE_PREPARE_SECONDS;
  addLog('偵測到怪物接近，進入攻城準備階段：可先指派守城角色、檢查裝備與站位。');
  if (openPrompt) openSiegeWarning();
}

// 只有「真的會痛」的情況才攔：首領波、或敵人血量已因超出參考線被上調，且守軍裡沒有治療。
// v742：守軍 0 人時原本只丟一行 log，玩家按了入夜看起來「沒反應」；
// 而 0 人最常見的原因就是「全員受傷」（上一晚被打爆）。這裡直接給一顆修好的按鈕。
function openNoDefenderModal() {
  const injured = state.roster.filter(h => h.injured);
  const healthy = state.roster.filter(h => !h.injured);
  const onWorld = healthy.filter(h => h.assignment === 'world');
  const shield = healthy.filter(h => (heroStats(h).def || 0) > 0 && (heroSkillProfile(h) === 'heal' || heroSkillProfile(h) === 'tank'));
  openModal(`<h2>🛡️ 守軍 0 人，這一晚擋不住</h2>
    <div class="stat-line">可上場同伴 <strong>${healthy.length}</strong> 人｜受傷 <strong>${injured.length}</strong> 人｜守軍戰力 <strong>0</strong></div>
    <p class="muted">${healthy.length
      ? `全部同伴都活著但沒人駐守防守：${onWorld.length ? `其中 ${onWorld.length} 位在遠征隊` : '請把同伴設成「駐守防守」'}。`
      : '所有同伴都受傷了：先休養（免費）或付費治療，再重新編回守軍。'}</p>
    ${injured.length ? `<p class="muted">受傷：${injured.map(h => h.name).slice(0, 5).join('、')}${injured.length > 5 ? ' 等' : ''}</p>` : ''}
    <div class="unit-actions">
      ${injured.length ? '<button data-action="heal-and-redefend">一鍵休養並重編守軍</button>' : ''}
      ${onWorld.length ? '<button class="primary" data-action="recall-and-defend">召回遠征隊並排守軍（一鍵）</button>' : ''}
      ${(!onWorld.length && !injured.length && healthy.length)
        ? `<button class="primary" data-action="auto-defenders-night">自動補滿守軍並開打（${Math.min(fieldCap(), healthy.length)} 人）</button>`
        : ''}
      ${onWorld.length ? '<button data-action="recall-expedition">只召回、我自己編</button>' : ''}
      <button data-action="auto-defenders">只自動排守軍</button>
      <button data-close>我自己編</button>
    </div>`);
}

function needsHealerConfirm() {
  if (state.phase !== 'day') return false;
  const preview = defenseReadinessPreview();
  if (preview.healCount > 0) return false;
  const threat = siegeThreat(state.day);
  // v864：教學波（第 1～4 晚）不彈這張「沒有治療，確定要打？」。
  // 實玩第 1 天：8 人 499 戰力對 3 隻怪（敵總戰力 7），照樣跳「確定要打？全員受傷撤退」，
  // 新手第一天就被嚇一次，而且那場根本不會輸。教學波改成只留提示列、不擋。
  if (threat.tier === 'tutorial' && !isSiegeBossWave(state.day)) return false;
  const stretched = (threat.hpLengthPush || 1) > 1.05;
  return isSiegeBossWave(state.day) || stretched;
}

function openHealerConfirm() {
  const preview = defenseReadinessPreview();
  const threat = siegeThreat(state.day);
  const isBossWave = isSiegeBossWave(state.day);
  const healersOnBench = state.roster.filter(hero => hero.assignment !== 'defense' && (heroStats(hero).heal || 0) > 0);
  const bossLine = isBossWave ? '本晚是首領波（首領會帶隨從一起來）' : '';
  const stretchLine = (threat.hpLengthPush || 1) > 1.05 ? `敵人血量已依你的總強度上調 ×${threat.hpLengthPush.toFixed(1)}` : '';
  const reason = [bossLine, stretchLine].filter(Boolean).join('、') || '長戰壓力偏高';
  // v876：原本不管哪一波都寫「沒補師會被磨光（全員受傷撤退）」。實玩第 5–7 晚沒有補師照樣全勝，
  // 這種與事實相反的文案會讓玩家不再相信警告。改成依實際戰力比例分級講。
  const push = threat.hpLengthPush || 1;
  const powerRatio = (defensePower() || 1) / Math.max(1, threat.expectedPower || 1);
  // 不要寫「實測會被打穿」：實玩第 5–8 晚沒有補師照樣全勝，這種話會讓警告失去可信度。
  const riskLine = (isBossWave || push >= 1.6)
    ? `敵人血量是平日的 ${push.toFixed(1)} 倍、又沒有治療：就算打贏也會有一批人受傷，建議先換治療或補嘲諷坦。`
    : powerRatio >= 1.6
      ? '你的防守戰力仍明顯高於敵方，沒補師大概還是打得過，只是受傷的人會變多、隔天要休養。'
      : '沒補師會打得比較辛苦：受傷人數會變多，戰力接近時還是有翻車可能。';
  openModal(`<h2>💧 這一晚沒有治療，確定要打？</h2>
    <div class="stat-line">守軍 <strong>${defenders().length}</strong> 人｜防守戰力 <strong>${preview.totalPower || defensePower()}</strong>｜治療角色 <strong>0</strong></div>
    <p class="muted">${reason}。${riskLine}</p>
    <p class="muted">${healersOnBench.length ? `你還有 ${healersOnBench.length} 位會治療的同伴沒上場：${healersOnBench.map(h => h.name).slice(0, 4).join('、')}${healersOnBench.length > 4 ? ' 等' : ''}。` : '目前沒有可換的治療同伴：可以先去「裝備鍛造」引導拿進階藥劑師，或補城牆／嘲諷前排硬扛。'}</p>
    <div class="unit-actions">
      ${healersOnBench.length ? '<button data-action="start-night-get-healer">先換治療上場</button>' : ''}
      <button data-action="start-night-force">仍然入夜（承擔風險）</button>
      <button data-close>回佈置</button>
    </div>`, { });
}

function openHealerPickList(preview) {
  const bench = state.roster
    .filter(hero => hero.assignment !== 'defense' && (heroStats(hero).heal || 0) > 0)
    .sort((a, b) => (heroStats(b).heal || 0) - (heroStats(a).heal || 0));
  const rows = bench.map(hero => {
    const stats = heroStats(hero);
    return `<div class="row"><span>${hero.name}・${hero.job || ''} Lv.${hero.level}</span><span class="muted">治療 ${stats.heal}｜${hero.assignment === 'world' ? '遠征中' : hero.assignment === 'production' ? '生產中' : '待命'}</span><button data-action="assign-hero" data-uid="${hero.uid}" data-assignment="defense">派去防守</button></div>`;
  }).join('');
  openModal(`<h2>💧 選一位治療上場</h2><p class="muted">目前守軍 ${defenders().length} 人、治療 0 人。派去防守後守軍會變 ${defenders().length + 1} 人；派完直接按「立即守城」。</p>${rows || '<p class="muted">沒有可換的治療同伴。</p>'}<div class="unit-actions"><button data-close>知道了</button><button data-action="start-night">立即守城</button></div>`);
}

function openSiegeWarning() {
  const defenseList = defenders();
  const preview = defenseReadinessPreview();
  const reminder = state.settings.staminaReminder && !state.staminaReminderSnoozed ? '之後體力不足仍會提醒' : '下次體力不足不會彈窗提醒';
  const autoNote = defensePower() <= 0 ? '尚未配置守城戰力，準備時間會先等待；配置防守後才會自動入夜。' : '準備時間結束後自動開戰。';
  const recommendationText = preview.recommendations.join('、') || '維持目前編制。';
  openModal(`<h2>注意：體力不足，怪物即將攻城</h2><div class="stat-line">目前守城角色：<strong>${defenseList.length}</strong>｜防守戰力：<strong>${defensePower()}</strong></div><p class="muted">${preview.text}</p><p class="muted">第 ${state.day} 晚約有 ${preview.enemyCount} 隻怪物來犯，預估敵方 HP ${preview.enemyHpEstimate}。準備時間剩 <strong>${state.prepareLeft}</strong> 秒；你可以先關閉視窗布置。${autoNote}</p><p class="muted">建議：${recommendationText}</p><p class="muted">提醒偏好：${reminder}</p><div class="unit-actions"><button data-action="start-night" ${defensePower() <= 0 ? 'disabled' : ''}>立即守城</button><button data-action="extend-siege">延長 10 秒</button><button data-action="remind-always">之後都提醒</button><button data-action="remind-snooze-next">下次不用提醒</button><button data-close>繼續準備</button></div>`);
}

function standbyTick() {
  if (!LEGACY_COMBAT_METHOD) return;
  state.prepareLeft -= 1;
  if (state.prepareLeft <= 0 && defensePower() <= 0) {
    state.prepareLeft = 10;
    addLog('尚未配置守城戰力：請先指派同伴防守，或放置箭塔；準備階段會先等待，不會自動失守。');
  } else if (state.prepareLeft <= 0) {
    state.siegeStandby = false;
    state.prepareLeft = 0;
    startNight();
  }
}

function startNight() {
  // v867：舊存檔（v866 以前）自動編隊把 8 人全寫成「後排」，沒有人吸怪。
  // 這裡在開打前修一次，並把修了什麼寫進戰報，而不是讓玩家帶著錯站位去打。
  const stanceFix = normalizeDefenseStances();
  state.siegeStandby = false;
  state.prepareLeft = 0;
  const wave = state.day;
  const threat = siegeThreat(wave);
  // 首領波（每 5 晚）除了首領本身更硬，還會擠滿小怪 → 幾乎必敗。
  // 實機第 35 晚（deep=10、敵數上限已升到 10）：首領 + 7 隻小怪直接把 6 人守軍打到全員撤退，
  // 承傷 838、治療 6。首領波改成「隻數明顯少、個體更硬」，把壓力集中在首領身上。
  const count = Math.max(3, threat.enemyCount - (isSiegeBossWave(wave) ? 4 : 0));
  const hpScale = threat.hpScale;
  const combatScale = threat.combatScale;
  // 實機第 40 晚首領波（4 人守軍、總戰力 340）：首領 852 HP + 3 隻隨從，
  // 60 次攻擊打出 1063 傷害仍然全滅，城牆先被打穿 —— 前期首領波對 4 人編成來說過硬。
  // 首領血量倍率 1.75 → 1.35（852 → 657），讓「打得完但很硬」而不是「打不動」。
  const bossHpMult = 1.35;
  const bossCombatMult = 1.0;
  // v728：前幾版一路加 hpScale／atkMult，D145 的夜戰還是 20 秒打完、只承傷 922。
  // 原因是「玩家練得比參考線快」這件事只被折價計入，而戰鬥長度取決於我方輸出。
  // 這裡改成明確的「戰鬥長度補正」：只有當守軍強度超過參考線 1.3 倍才開始拉長，
  // 打不過的玩家（ratio < 1）完全不受影響，避免把落後的玩家再壓一層。
  const available = MONSTERS.filter(m => m.minWave <= wave && !m.siegeBoss && !m.worldOnly && m.id !== 'boss');
  // v745：同一晚、同一份守軍，實測兩場一場承傷 3900 全滅、一場 2822 過關 —— 變異太大。
  // 原因是小怪模板完全隨機，抽到一排高攻怪就翻車。這裡把「極端高攻」限制在最多一隻，
  // 其餘從中間 60% 取，讓同一晚的難度落在同一個帶狀區間。
  const byAtk = available.slice().sort((a, b) => (a.atk || 0) - (b.atk || 0));
  const midStart = Math.floor(byAtk.length * 0.2);
  const midEnd = Math.max(midStart + 1, Math.ceil(byAtk.length * 0.8));
  const midPool = byAtk.slice(midStart, midEnd);
  const brutePool = byAtk.slice(midEnd);
  let bruteLeft = 1;
  const siegeBossPool = ['siege-rhino', 'siege-octopus', 'boss'].map(id => MONSTERS.find(m => m.id === id));
  const units = [];

  for (let i = 0; i < count; i += 1) {
    const isBoss = isSiegeBossWave(wave) && i === 0;
    let template;
    if (isBoss) template = siegeBossPool[Math.floor((wave - 1) / 5) % siegeBossPool.length];
    else if (brutePool.length && bruteLeft > 0 && Math.random() < 0.22) { template = brutePool[Math.floor(Math.random() * brutePool.length)]; bruteLeft -= 1; }
    else {
      const pool = midPool.length ? midPool : available;
      template = pool[Math.floor(Math.random() * pool.length)];
    }
    units.push({
      id: template.id,
      name: template.name,
      icon: template.icon,
      race: template.race,
      weakness: [...template.weakness],
      // 實機第 65 晚首領 HP 920（6 人隊只有 Lv.10）：首領 HP 吃完整 hpScale 太狠，
      // 打掉 629 還是輸。首領的成長係數砍到六成，晚數越高差距越明顯。
      hp: Math.round(template.hp * (isBoss ? bossHpMult : (threat.bodyHpMult || 1.72)) * (isBoss ? 1 + (hpScale - 1) * 0.6 : hpScale * (threat.hpLengthPush || 1))),
      maxHp: Math.round(template.hp * (isBoss ? bossHpMult : (threat.bodyHpMult || 1.72)) * (isBoss ? 1 + (hpScale - 1) * 0.6 : hpScale * (threat.hpLengthPush || 1))),
      atk: Math.max(1, Math.round(template.atk * combatScale * (isBoss ? bossCombatMult : 1) * (threat.atkMult || 1))),
      power: Math.max(1, Math.round(template.power * combatScale * (isBoss ? bossCombatMult : 1) * (threat.atkMult || 1))),
      dodge: template.dodge ?? 5,
      crit: template.crit ?? 5,
      critDmg: template.critDmg ?? 150,
      hit: template.hit ?? 100,
      boss: isBoss,
      lastDamage: 0,
      eid: state.uid++
    });
  }

  const trapDamage = defenseBuildingBonuses().trapDamage;
  if (trapDamage > 0) {
    units.forEach(u => {
      u.hp = Math.max(0, u.hp - trapDamage);
      u.lastDamage = trapDamage;
    });
    addLog(`守備陷阱啟動，對所有怪物造成 ${trapDamage} 點開場傷害。`);
  }

  state.enemy = {
    count,
    baseCount: count,
    spawnedTotal: count,
    wave,
    units,
    hp: units.reduce((sum, u) => sum + u.hp, 0),
    maxHp: units.reduce((sum, u) => sum + u.maxHp, 0),
    power: units.reduce((sum, u) => sum + u.power, 0),
    attack: units.reduce((sum, u) => sum + u.atk, 0),
    lastDamage: 0,
    lastWallDamage: 0
  };
  // 實機：iframe 跨夜沿用上一場的殘血（甚至 0 血），主程式這晚明明重建了滿血守軍，
  // 戰鬥卻幾秒全滅 → 休養只清「受傷」標記、血量照樣是 0，形成整段連敗。
  // 每場發一個新的 battleId，iframe 收到不同 id 就整段重置成快照裡的滿血值。
  state.battle = { defenders: [], combatReport: emptyCombatReport(), battleId: state.uid++ };
  state.phase = 'night';
  state.timeLeft = 18;
  if (state.page !== 'home') {
    state.page = 'home';
    addLog('怪物兵臨城下：已自動切回家園城牆畫面，請確認守軍編制。');
  }
  addLog(`第 ${wave} 晚：${count} 隻怪物接近家園！`);
}

function spawnNightReinforcement() {
  if (!state.enemy) return;
  const wave = state.day;
  const threat = siegeThreat(wave);
  // v1192：補兵原本不看 minWave、用另一套較軟的 reinforcementScale，
  // Lv.107 實測補兵血量只有首波約 1/3、還可能抽到未解鎖模板。改與首波同一池、同一縮放。
  const available = MONSTERS.filter(m => m.minWave <= wave && !m.siegeBoss && !m.worldOnly && m.id !== 'boss');
  const byAtk = available.slice().sort((a, b) => (a.atk || 0) - (b.atk || 0));
  const midPool = byAtk.slice(Math.floor(byAtk.length * 0.2), Math.max(Math.floor(byAtk.length * 0.2) + 1, Math.ceil(byAtk.length * 0.8)));
  // 實機 D1：8 人守軍兩三下清空 3 隻 → reinforcementCount 只有 1 →
  // 補 1 隻、又秒掉 → 戰報寫「全清：1 隻」，玩家以為預估 3 隻是假的。
  // 補兵至少要有原本一波的六成，才真的打得到 6 回合。
  const spawnedBefore = Math.max(1, Number(state.enemy.spawnedTotal) || state.enemy.units.length || 3);
  const count = Math.min(Math.max(threat.reinforcementCount, Math.ceil(spawnedBefore * 0.6)), available.length);
  const units = state.enemy.units.filter(u => u.hp > 0);
  for (let i = 0; i < count; i += 1) {
    const pool = midPool.length ? midPool : available;
    const template = pool[Math.floor(Math.random() * pool.length)];
    const hp = Math.round(template.hp * (threat.bodyHpMult || 1.3) * threat.hpScale * (threat.hpLengthPush || 1));
    units.push({
      id: template.id,
      name: template.name,
      icon: template.icon,
      race: template.race,
      weakness: [...template.weakness],
      hp,
      maxHp: hp,
      atk: Math.max(1, Math.round(template.atk * threat.combatScale * (threat.atkMult || 1))),
      power: Math.max(1, Math.round(template.power * threat.combatScale * (threat.atkMult || 1))),
      dodge: template.dodge ?? 5,
      crit: template.crit ?? 5,
      critDmg: template.critDmg ?? 150,
      hit: template.hit ?? 100,
      lastDamage: 0,
      eid: state.uid++
    });
  }
  state.enemy.units = units;
  state.enemy.spawnedTotal = spawnedBefore + count;
  state.enemy.count = units.length;
  state.enemy.hp = units.reduce((sum, u) => sum + u.hp, 0);
  state.enemy.maxHp = units.reduce((sum, u) => sum + u.maxHp, 0);
  state.enemy.power = units.reduce((sum, u) => sum + u.power, 0);
  state.enemy.attack = units.reduce((sum, u) => sum + u.atk, 0);
  state.enemy.lastDamage = 0;
  addLog('城門外又湧出一批怪物，守城繼續！');
}

function setupDefenders() {
  state.battle.defenders = defenders().map(hero => {
    const defender = snapshotDefender(hero);
    const passive = jobPassive(defender.job);
    defender.shieldTurns = passive.shieldTurns || 0;
    defender.taunting = defenderTaunting(defender);
    applyHomeDefenseBonuses(defender);
    return defender;
  });
  applySquadCombo(state.battle.defenders, defenders()); // v1189 技能搭配進戰鬥數值
}

function defenseRoTick() {
  if (!state.enemy) return;
  state.battle = state.battle || { defenders: [] };
  if (!state.battle.defenders.length) setupDefenders();
  if (!state.battle.defenders.length) {
    state.battle.noDefenderRound = (state.battle.noDefenderRound || 0) + 1;
    if (state.battle.noDefenderRound >= NIGHT_MIN_ROUNDS) settleNight(false);
    afterChange();
    return;
  }
  state.battle.roRound = (state.battle.roRound || 0) + 1;

  const aliveEnemies = state.enemy.units.filter(enemy => enemy.hp > 0);
  if (!aliveEnemies.length) {
    if (state.battle.roRound < NIGHT_MIN_ROUNDS) spawnNightReinforcement();
    else settleNight(true);
    afterChange();
    return;
  }
  const aliveDefenders = state.battle.defenders.filter(defender => !defender.dead);
  if (!aliveDefenders.length) settleNight(false);
  afterChange();
}

function battleTick() {
  if (!LEGACY_COMBAT_METHOD || !state.enemy) return;
  if (!state.battle || !state.battle.defenders.length) setupDefenders();
  state.battle.round = (state.battle.round || 0) + 1;

  const defenders = state.battle.defenders;
  const aliveDefenders = defenders.filter(d => !d.dead);
  const aliveEnemies = state.enemy.units.filter(u => u.hp > 0);
  defenders.forEach(defender => { if (defender.shieldTurns > 0) defender.shieldTurns -= 1; });
  aliveDefenders.forEach(tickUnitStatuses);
  state.enemy.units.forEach(tickUnitStatuses);

  aliveDefenders.forEach(defender => {
    if (statusSkipsTurn(defender)) { defender.lastDamage = 0; defender.lastAttack = 0; defender.lastStatus = 'stun'; return; }
    if (defender.job === 'priest' || defender.job === 'smith') {
      const wounded = aliveDefenders.filter(d => !d.dead).sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp)[0];
      if (wounded) {
        const passive = jobPassive(defender.job);
        const healBonus = (defender.position === 'back' ? 1.1 : 1) * passive.healMult;
        const healBase = defender.job === 'priest' ? defender.atk * 0.8 + 8 : defender.heal * 1.5 + 4;
        const heal = Math.max(4, Math.round(healBase * healBonus));
        wounded.hp = Math.min(wounded.maxHp, wounded.hp + heal);
        wounded.lastDamage = 0;
        defender.lastHeal = heal;
        defender.lastDamage = 0;
      }
      return;
    }

    if (defender.job === 'mage') {
      const mageBonus = defender.position === 'back' ? 1.1 : 1;
      const magePassive = jobPassive(defender.job);
      aliveEnemies.forEach(enemy => {
        if (enemy.hp <= 0) return;
        enemy.lastMiss = false;
        if (!attackHits(defender, enemy)) { enemy.lastDamage = 0; enemy.lastMiss = true; enemy.lastWeak = false; return; }
        const exploited = exploitsWeakness(defender, enemy);
        const weakness = exploited ? magePassive.weaknessMult : 1;
        const raceMult = raceDamageMult(defender, enemy);
        const isCrit = criticalStrike(defender);
        const damage = Math.max(1, Math.round(defender.atk * 0.42 * weakness * raceMult * mageBonus * incomingDamageTakenMult(enemy) * (isCrit ? critMultiplier(defender) : 1)));
        enemy.hp -= damage;
        applyAttackStatus(defender, enemy);
        enemy.lastDamage = damage;
        enemy.lastCrit = isCrit;
        enemy.lastWeak = exploited;
        defender.lastAttack = (defender.lastAttack || 0) + damage;
        defender.lastAttackCrit = isCrit;
        defender.lastDamage = 0;
        defender.lastCrit = false;
      });
      return;
    }

    const target = aliveEnemies.sort((a, b) => a.hp - b.hp)[0];
    if (!target) return;
    target.lastMiss = false;
    if (!attackHits(defender, target)) { target.lastDamage = 0; target.lastMiss = true; target.lastWeak = false; defender.lastDamage = 0; defender.lastAttack = 0; return; }
    const passive = jobPassive(defender.job);
    const exploited = exploitsWeakness(defender, target);
    const weakness = exploited ? passive.weaknessMult : 1;
    const raceMult = raceDamageMult(defender, target);
    const isCrit = criticalStrike(defender);
    const towerBonus = defender.position === 'tower' ? 1 + state.defense.tower.level * 0.05 : 1;
    const damage = Math.max(2, Math.round((defender.atk * 0.9 + Math.random() * 4 - target.power * 0.08) * weakness * raceMult * incomingDamageTakenMult(target) * (isCrit ? critMultiplier(defender) : 1) * towerBonus));
    target.hp -= damage;
    applyAttackStatus(defender, target);
    target.lastDamage = damage;
    target.lastCrit = isCrit;
    target.lastWeak = exploited;
    defender.lastAttack = damage;
    defender.lastAttackCrit = isCrit;
    defender.lastDamage = 0;
    defender.lastCrit = false;
    defender.attackAt = performance.now();
    target.hitAt = performance.now();
  });

  aliveEnemies.forEach(enemy => {
    if (enemy.hp <= 0) return;
    const target = pickDefenderTarget(state.battle.defenders);
    if (target) {
      target.lastMiss = false;
      if (!attackHits(enemy, target)) { target.lastDamage = 0; target.lastMiss = true; enemy.lastAttack = 0; return; }
      const isCrit = criticalStrike(enemy);
      let damage = Math.max(1, Math.round((enemy.atk * bossPhaseAttackMult(enemy) - target.def * statusDefMult(target) * 0.5) * (isCrit ? critMultiplier(enemy) : 1)));
      if (target.shieldTurns > 0) damage = Math.max(1, Math.round(damage * 0.65));
      else if (target.job === 'knight') damage = Math.max(1, Math.round(damage * 0.7));
      if (target.position === 'front') damage = Math.max(1, Math.round(damage * 0.9));
      target.hp -= damage;
      applyAttackStatus(enemy, target);
      target.lastDamage = damage;
      target.lastCrit = isCrit;
      enemy.lastAttack = damage;
      enemy.lastAttackCrit = isCrit;
      if (target.hp <= 0) {
        target.hp = 0;
        target.dead = true;
      }
    } else {
      const wallDamage = Math.max(1, Math.round(enemy.atk - defensePower() * 0.04));
      state.defense.wall.hp -= wallDamage;
      state.enemy.lastWallDamage = wallDamage;
      if (state.defense.wall.hp < 0) state.defense.wall.hp = 0;
    }
  });

  state.enemy.hp = state.enemy.units.filter(u => u.hp > 0).reduce((sum, u) => sum + u.hp, 0);
  state.enemy.power = state.enemy.units.filter(u => u.hp > 0).reduce((sum, u) => sum + u.power, 0);
  state.enemy.lastDamage = aliveDefenders.reduce((sum, d) => sum + (d.lastDamage || 0), 0);

  if (state.enemy.hp <= 0) {
    if (state.battle.round < NIGHT_MIN_ROUNDS) spawnNightReinforcement();
    else return settleNight(true);
  }
  if (state.defense.wall.hp <= 0) {
    if (state.battle.round < NIGHT_MIN_ROUNDS) {
      state.defense.wall.hp = 1;
      if (!state.battle.wallHolding) {
        state.battle.wallHolding = true;
        addLog('城牆已瀕臨崩潰，但防守仍會撐過最少守城回合，不會立刻結算入夜。');
      }
    } else {
      return settleNight(false);
    }
  }
}

function rollLootQuality(wave, isBoss) {
  if (isBoss) return 'holo';
  const pool = ['common', 'common'];
  if (wave >= 2) pool.push('rare', 'rare');
  if (wave >= 4) pool.push('holo');
  if (wave >= 6) pool.push('rare', 'holo');
  return pool[Math.floor(Math.random() * pool.length)];
}

function dropLoot(wave, isBoss, reward = null) {
  const equipChance = isBoss ? 1 : Math.min(0.35 + wave * 0.02, 0.55);
  if (Math.random() < equipChance) {
    const template = randomLootTemplate();
    const eq = makeEquipment(template.id);
    eq.quality = rollLootQuality(wave, isBoss);
    state.equipment.push(eq);
    reward?.equipment.push(`${eq.name}（${EQUIP_QUALITY[eq.quality].name}${isBoss ? '・首領' : ''}）`);
    addLog(`戰利品：${isBoss ? 'Boss 保底' : '夜戰'}裝備「${eq.name}」（${EQUIP_QUALITY[eq.quality].name}）。`);
  }

  const cardChance = isBoss ? 1 : Math.min(0.3 + wave * 0.015, 0.45);
  if (Math.random() < cardChance) {
    const t = SOCKET_POOL[Math.floor(Math.random() * SOCKET_POOL.length)];
    const level = isBoss || (wave >= 3 && Math.random() < 0.3) ? 2 : 1;
    state.socketCards.push({ ...t, uid: state.uid++, level, boundEquip: null });
    reward?.cards.push(`${t.name} Lv.${level}${isBoss ? '（首領）' : ''}`);
    addLog(`戰利品：${isBoss ? 'Boss 保底' : '夜戰'}鑲嵌卡「${t.name}」Lv.${level}。`);
  }

  if (isBoss) {
    state.resources.essence += 2;
    state.resources.scrap += 4;
    state.resources.shard += 3;
    if (reward) {
      reward.resources.essence = (reward.resources.essence || 0) + 2;
      reward.resources.scrap = (reward.resources.scrap || 0) + 4;
      reward.resources.shard = (reward.resources.shard || 0) + 3;
      reward.bonuses.push('首領高階材料：結晶 2、裝備碎片 4、卡片碎片 3');
    }
    addLog('守城首領已被擊退，額外獲得高階材料。');
  }
}

function clearBattleFeedback() {
  [...(state.battle?.defenders || []), ...(state.world?.defenders || []), ...(state.world?.enemies || [])].forEach(d => {
    d.lastDamage = 0;
    d.lastCrit = false;
    d.lastMiss = false;
    d.lastWeak = false;
    d.lastHeal = 0;
    d.lastAttack = 0;
    d.lastAttackCrit = false;
    d.lastStatus = null;
  });
}

let settlingNight = false;
function settleNight(win) {
  if (settlingNight) return; // v1168 結算防重入，避免重複 render/save
  settlingNight = true;
  try { settleNightInner(win); } finally { settlingNight = false; }
}
function settleNightInner(win) {
  // 實機第 25 晚：log 出現兩次「防守失敗！」（一次來自 iframe 全滅判定、一次來自父頁 tick），
  // 資源被扣兩次、defeatStreak 也跳兩格，最後 phase 卡在 night、按「迎接早晨」沒反應。
  // 結算只能發生一次。
  if (state.postNight) return;
  const wave = state.day;
  const isBoss = isSiegeBossWave(wave);
  // 實玩 D53–D60：一晚全滅就把全隊打成傷兵，隔天守軍 0 人必然再輸，
  // 於是「輸 → 全傷 → 空城 → 再輸」無限連敗，玩家直接被鎖死在城裡。
  // 空城夜不再判定失敗：只算「沒人守城的夜晚」，不扣資源、不記敗場，改成溫和提示。
  const noDefenseNight = defenders().length === 0;
  // 實機第 40 晚（首領波）：守軍倒了 3 人、伐木者滿血，牆被打穿才判負，
  // 但戰報只寫「4 名成員受傷撤退」，玩家完全看不出輸在城防。
  const wallBefore = { hp: Math.max(0, Math.round(state.defense.wall.hp)), max: state.defense.wall.maxHp };
  // 撤退時只寫「N 名成員受傷撤退」，玩家不知道是誰倒下、為什麼撐不住。
  // 只把「真的 0 血」的人列成倒下：實機出現過 dead 標記與血量不一致（活人寫成 HP 0／133）。
  const fallen = (state.battle?.defenders || []).filter(d => d.dead && Number(d.hp) <= 0).map(d => `${d.name}（HP 0／${Math.round(d.maxHp || 0)}）`);
  const lowestAlive = (state.battle?.defenders || []).filter(d => Number(d.hp) > 0)
    .sort((a, b) => (a.hp / Math.max(1, a.maxHp)) - (b.hp / Math.max(1, b.maxHp)))[0];
  const beforeMembers = defenders().map(h => ({ uid: h.uid, name: h.name, level: h.level, exp: h.exp, threshold: expNextThreshold(h) }));
  const resourcesBeforeNight = { ...state.resources }; // v1192 守住補給估值用發獎前快照
  // 首領波打完只寫「守城成功」，玩家不知道今晚那隻首領到底死了還是跑掉：
  // 預估列有「注意：首領波」，戰報卻整段沒有首領，看起來像首領根本沒出現。
  const bossUnit = isBoss
    ? (state.enemy?.units || []).find(u => u.id === 'boss' || MONSTERS.some(m => m.id === u.id && m.siegeBoss))
    : null;
  // 戰報只有「攻擊 39 次／傷害 1316」這種數字：玩家算不出 7 隻怪到底清了幾隻，
  // 看到「守城成功」就以為全清，下一晚又冒出同樣 7 隻時只覺得系統在騙人。
  const siegeUnits = state.enemy?.units || [];
  // units 會被補兵時的 filter 洗成「存活 + 新補」，長度不等於今晚來過的總數，
  // 所以戰報吃 spawnedTotal：預估 3 隻就是 3 隻，補兵也算進去。
  const siegeAlive = siegeUnits.filter(u => Number(u.hp) > 0).length;
  const siegeTotal = Math.max(Number(state.enemy?.spawnedTotal) || 0, siegeUnits.length);
  const siegeKilled = Math.max(0, siegeTotal - siegeAlive);
  const clearNote = siegeTotal
    ? (siegeKilled >= siegeTotal
      ? `全清：${siegeTotal} 隻怪物全部擊退${Math.max(0, siegeTotal - (Number(state.enemy?.baseCount) || siegeTotal)) ? `（含城門外補兵 ${Math.max(0, siegeTotal - (Number(state.enemy?.baseCount) || siegeTotal))} 隻）` : ''}`
      : `未全清：${siegeTotal} 隻中擊退 ${siegeKilled} 隻，剩 ${siegeTotal - siegeKilled} 隻天亮撤退（守城判定是「撐過夜晚」，不是全清）`)
    : '';
  const bossNote = bossUnit
    ? `${bossUnit.icon || '👑'} 本晚首領 ${bossUnit.name}：HP ${Math.max(0, Math.round(bossUnit.hp))}／${Math.round(bossUnit.maxHp || 0)}${Number(bossUnit.hp) <= 0 ? '（已擊退）' : '（殘存撤退）'}`
    : '';
  const reward = {
    source: 'defense',
    win,
    day: state.day,
    title: win ? '守城成功獎勵' : '守城撤退紀錄',
    resources: {},
    equipment: [],
    cards: [],
    crystals: [],
    bonuses: [],
    expGain: 0,
    members: [],
    injured: 0,
    bossNote,
    clearNote,
    report: state.battle?.combatReport || emptyCombatReport(),
    detail: win
      ? '本次守城成功的補給、掉落與防守成員 EXP。'
      : `防守失敗：倉庫資源減少兩成，受傷角色已撤退休養，本次未獲守城 EXP 與戰利品。${fallen.length ? ` 倒下：${fallen.join('、')}。` : ''}${lowestAlive ? ` 撐到最後：${lowestAlive.name}（剩 ${Math.max(0, Math.round(lowestAlive.hp))}/${Math.round(lowestAlive.maxHp || 0)}）。` : ''}`
  };
  if (noDefenseNight) {
    // 空城夜：城裡沒有守軍，怪物直接進城搜刮但不結算成「防守失敗」。
    fixStancesAfterNight();
    state.postNight = true;
    state.phase = 'night';
    state.stats.idleNights = (Number(state.stats.idleNights) || 0) + 1;
    // 空城夜也要計入連敗救援，否則「空城 → 難度不降 → 隔天治傷回來還是輸」會無限循環。
    state.stats.defeatStreak = (Number(state.stats.defeatStreak) || 0) + 1;
    state.homeReward = {
      source: 'defense',
      win: false,
      idle: true,
      day: wave,
      title: '空城過夜紀錄',
      headline: '今晚城牆上沒有人：怪物進城搜刮後離去（不算防守失敗）',
      resources: {},
      equipment: [],
      cards: [],
      crystals: [],
      bonuses: [],
      expGain: 0,
      members: [],
      injured: 0,
      bossNote: '',
      clearNote: '',
      report: emptyCombatReport(),
      detail: '沒有守軍的夜晚不扣資源、不記敗場。請按「全部休養並重新駐守」把傷兵治好再上城，或先建箭塔撐住。'
    };
    addLog('🌙 空城夜：城牆上沒有守軍，怪物搜刮後離去（不扣資源、不計敗場）。先按「全部休養並重新駐守」補人。');
    // 實機 D103–D106：輸一晚之後全員重傷，接下來每晚都是空城，而「休養」只有一個小按鈕，
    // 玩家沒按就無限空城（每晚照發補給、卻永遠打不到仗）。空城這一晚等於全隊休養，
    // 這裡直接把傷兵治好（不自動編回守軍，編隊仍由玩家決定），讓卡住的循環自己解開。
    const restingAll = state.roster.filter(h => h.injured);
    if (restingAll.length) {
      restingAll.forEach(h => { h.injured = false; });
      addLog(`🩹 空城這晚全隊休養：${restingAll.map(h => h.name).join('、')} 已恢復，下個夜晚可以重新駐守。`);
      state.homeReward.detail += ` 另外：這晚沒有戰鬥，${restingAll.length} 名傷兵休養後已恢復。`;
      state.homeReward.bonuses.push(`傷兵休養恢復 ×${restingAll.length}`);
    }
    render();
    return;
  }
  if (win) {
    const awardResource = (key, amount) => {
      state.resources[key] = (state.resources[key] || 0) + amount;
      reward.resources[key] = (reward.resources[key] || 0) + amount;
    };
    awardResource('food', 10 + wave * 2);
    awardResource('wood', 8 + wave * 2);
    awardResource('stone', 8 + wave * 2);
    awardResource('iron', 3 + wave);
    awardResource('leather', 2 + Math.floor(wave / 2));
    awardResource('dust', 1 + Math.floor(wave / 2));
    awardResource('shard', 1);
    awardResource('scrap', 2);
    awardResource('coin', 22 + wave * 6);
    // v1189 守住獎勵約攻破損失1.5倍：以當日資源20%損失估值補金幣（有上限防通膨）
    // v1192：損失估值要用發獎前的倉庫算；原本在發獎後算，剛發的補給也被算進「會損失的量」灌水。
    const lossValue = Object.entries(resourcesBeforeNight).reduce((s, [k, v]) => (k === 'coin' || k === 'dust') ? s : s + Math.floor((Number(v) || 0) * 0.2), 0);
    const awardValue = Object.values(reward.resources).reduce((s, v) => s + v, 0);
    const topUp = Math.max(0, Math.min(50 + wave * 10, Math.round(lossValue * 1.5) - awardValue));
    if (topUp > 0) { awardResource('coin', topUp); reward.bonuses.push(`守住獎勵約攻破損失1.5倍：補給金幣 ${topUp}`); }
    const special = specialNight(wave);
    if (special) {
      const bonus = Math.round((special.rewardMult - 1) * 100);
      awardResource('coin', Math.round((22 + wave * 6) * (special.rewardMult - 1)));
      awardResource('essence', 1);
      reward.bonuses.push(`${special.name}：守住獎勵 +${bonus}%、結晶 1`);
    }
    state.defense.wall.hp = state.defense.wall.maxHp;
    if (wave % 3 === 1) {
      awardResource('essence', 1);
      reward.bonuses.push('週期結晶獎勵：結晶 1');
    }
    state.stats.wins += 1;
    gainAffection(defenders(), 3, '守夜守住'); // v1206 守夜累積好感度+3
    state.stats.defeatStreak = 0;
    dropLoot(wave, isBoss, reward);
    // 原本固定 6 EXP：實測第 35 天主角還停在 Lv.4（exp 56/80），
    // 而 Stage 4 需要 Lv.36（累計約 1.2 萬 EXP）——照這條曲線要三千多晚才可能四轉。
    // 改成跟著「自己下一級門檻」走，約 4 晚升一級，等級越高單場給越多。
    // 0.30 的夜戰經驗在 Lv23 之後掉到「一晚拿不到 1/4 條」，實測 D84→D90 只升 1 級，
    // 到 Lv36（四轉）要 60 晚以上，對原型來說太拖。提到 0.36，其餘公式不動。
    // 夜戰經驗跟著「第幾晚」小幅成長：後面幾晚怪物數量與血量都變厚，經驗卻固定，
    // 玩家會覺得「越晚越虧」。0.36 起跳，每 1 晚 +0.002，上限 0.52（約第 80 晚封頂）。
    // v1192：原本讀不存在的 state.wave，永遠是第 1 晚公式（門檻×0.362）；
    // Lv.107 實測一晚 3687 EXP，v1178 設計的晚期公式應為 107×20×0.30=642。改讀本晚 wave。
    const waveNo = wave;
    // v1178：第 8 晚以前照舊；之後夜戰 EXP 改用線性基準＋較低比率，
    // 不跟新門檻曲線一起放大（原本一晚約 0.4 級，後期升級太快的主因之一）。
    const nightExpRate = waveNo <= 8 ? 0.36 + Math.min(0.16, waveNo * 0.002) : 0.24 + Math.min(0.06, (waveNo - 8) * 0.002);
    const nightExpBase = h => Math.max(6, Math.round((waveNo <= 8 ? expNextThreshold(h) : h.level * 20) * nightExpRate));
    // v1192：先把每人實際發放量定格再 gainExp；原本發完才重算 nightExp(h)，
    // 升級後門檻/等級變了，戰報 expGain 會跟實際入帳對不上。
    const nightExpByUid = new Map(defenders().map(h => [h.uid, defenderCatchupExp(h, nightExpBase(h))]));
    defenders().forEach(h => gainExp(h, nightExpByUid.get(h.uid)));
    // 實玩缺口：主角被派去大世界（assignment='world'）就不在守軍裡，整晚 0 經驗，
    // D67 主角還卡在 Lv.15、二轉與後續四轉全部走不到。隊長出門打仗也算參戰，給七成。
    const pcHero = playerHero();
    if (pcHero && !defenders().some(h => h.uid === pcHero.uid)) {
      const travelExp = Math.max(4, Math.round(nightExpBase(pcHero) * 0.85));
      gainExp(pcHero, travelExp);
      reward.bonuses.push(`${pcHero.name} 遠征在外：仍獲得 ${travelExp} EXP`);
    }
    reward.expGain = nightExpByUid.size ? Math.max(...nightExpByUid.values()) : 6;
    reward.members = defenders().map(h => {
      const before = beforeMembers.find(m => m.uid === h.uid) || { level: h.level, exp: h.exp, threshold: expNextThreshold(h) };
      return {
        name: h.name,
        level: h.level,
        beforeLevel: before.level,
        exp: h.exp,
        expGain: nightExpByUid.get(h.uid) ?? 0,
        threshold: expNextThreshold(h),
        leveledUp: h.level > before.level
      };
    });
    reward.bonuses.push(isBoss ? '守城首領討伐成功' : '夜戰防守補給');
    // 實玩：轉職提示寫「可先完成第一次守城取得」，但守城從來不發主角轉職結晶，只有大世界首領會掉。
    // 結果主角 Lv.8 想一轉，按鈕永遠是灰的、也沒有任何提示 → 後續 2/3/4 轉與最終 Boss 全部走不到。
    // 改成守城勝利累計：每 6 場勝利 1 個（最多 4 個），並按「總勝場」冪等補齊，舊檔重載也會追上。
    const siegeWins = Number(state.stats.wins) || 0;
    const crystalEarned = Math.min(4, Math.floor(siegeWins / 6));
    const crystalHave = Number(state.advancement.traveler) || 0;
    if (crystalEarned > crystalHave) {
      state.advancement.traveler = crystalEarned;
      reward.bonuses.push(`主角轉職結晶 ×${crystalEarned - crystalHave}`);
      addLog(`守城第 ${siegeWins} 場勝利：取得主角轉職結晶 ×${crystalEarned - crystalHave}（名冊裡可替主角轉職）。`);
    }
    state.homeReward = reward;
    addLog(`防守成功！來犯怪物已被擊退，獲得補給與材料。`);
  } else {
    state.stats.defeatStreak = (Number(state.stats.defeatStreak) || 0) + 1;
    const injured = new Set(beforeMembers.map(m => m.uid));
    (state.battle?.defenders || []).filter(d => d.dead).forEach(d => injured.add(d.uid));
    // 撤退罰兩成資源原本連「金幣」一起打：實機金幣 41 晚只剩 143，
    // 而金幣正是抽卡唯一貨幣 → 越輸越抽不起，永遠沒有翻身的抽卡機會。
    // 素材照扣（城牆、裝備還是要玩家自己想辦法），金幣與星辰塵保留。
    Object.keys(state.resources).forEach(k => {
      if (k === 'coin' || k === 'dust') return;
      state.resources[k] = Math.max(0, Math.floor(state.resources[k] * 0.8));
    });
    // 沒建城牆的夜晚，守城失敗照樣把「不存在的牆」打成 35%：
    // 實機玩家第 22 天第一次建牆，一放上去就看到 42/120，還以為牆一建就壞。
    state.defense.wall.hp = state.defense.wall.plot
      ? Math.round(state.defense.wall.maxHp * 0.35)
      : state.defense.wall.maxHp;
    // v1189 攻破代價：1-2棟建築受損產量減半（修復少量材料、隔天自動修好）＋隔天生產-10%；不刪檔不掉裝備等級
    state.home = state.home || { damaged: {}, borrowed: {}, prodPenaltyDay: 0, layoutClaimDay: 0 };
    const placedDefs = HOME_BUILDING_DEFS.filter(d => homeBuildingState(d.id)?.plot);
    const shuffled = placedDefs.slice().sort(() => Math.random() - 0.5);
    const damagedNow = shuffled.slice(0, Math.min(placedDefs.length, wave >= 10 ? 2 : 1));
    damagedNow.forEach(d => { state.home.damaged[d.id] = wave + 1; });
    state.home.prodPenaltyDay = wave + 1;
    if (damagedNow.length) {
      reward.bonuses.push(`建築受損：${damagedNow.map(d => d.name).join('、')} 產量減半（可修復）；隔天生產-10%`);
      reward.detail += ` 受損建築：${damagedNow.map(d => d.name).join('、')}（產量減半，修復少量木材/石頭或隔天自動修好）；隔天生產-10%。`;
    }
    // 金幣原本只在「勝利」時發（15 + 3×晚數），連敗的晚上一個金幣都沒有，
    // 而金幣是抽卡唯一貨幣 → 實機 D43–D48 連敗六晚，金幣整整卡在 143 動不了，
    // 十連永遠是灰的。失敗也給一半守城津貼，抽卡才有翻身的機會。
    const pityCoin = Math.max(8, Math.round((22 + wave * 6) * 0.5));
    state.resources.coin = Math.floor((Number(state.resources.coin) || 0) + pityCoin);
    // 實機第 25–30 晚連敗：輸的夜晚完全不給 EXP，主角卡在 Lv.6 六晚不動，
    // 而「升級 → 血量變多」正是玩家唯一能靠自己拉近差距的手段。
    // 失敗給勝利 40% 的 EXP（不是零，也不能比勝利多），至少讓玩家覺得這幾晚沒有白打。
    const pityExp = h => Math.max(2, Math.round(h.level * 20 * 0.10)); // v1178 線性基準不跟新門檻放大
    defenders().forEach(h => gainExp(h, defenderCatchupExp(h, pityExp(h))));
    // 實玩 D53–D55：輸一晚之後「所有上城的人」全部變成傷兵，隔天守軍 0 人，
    // 於是必輸 → 再全傷 → 連敗到天亮，玩家完全沒有翻身的門。改成只有真的倒下
    // 或殘血（<25%）的人才需要休養，活得好好的人明晚還能再上城。
    const battleLog = (state.battle?.defenders || []);
    defenders().forEach(h => {
      const snap = battleLog.find(d => Number(d.uid) === Number(h.uid));
      const lowHp = snap && Number(snap.hp) > 0 && Number(snap.maxHp) > 0 && Number(snap.hp) <= Number(snap.maxHp) * 0.25;
      if (!snap || lowHp) { h.prevAssignment = h.assignment; h.injured = true; h.assignment = 'idle'; }
    });
    battleLog.filter(d => d.dead).forEach(d => {
      const hero = heroById(d.uid);
      if (hero) { if (hero.assignment !== 'idle') hero.prevAssignment = hero.assignment; hero.injured = true; hero.assignment = 'idle'; }
    });
    // v1192：原本寫 injured.size（=全部守軍），實測倒 1 人戰報寫受傷 5 人。
    // 改成結算後真的被標記受傷的人數，跟名冊狀態一致。
    reward.injured = state.roster.filter(h => injured.has(h.uid) && h.injured).length;
    // 倒下名單要同時滿足「標記 dead」與「血量真的歸零」：只信其中一個會把活人寫成陣亡。
    const deadList = (state.battle?.defenders || []).filter(d => d.dead && Number(d.hp) <= 0);
    const wallBroke = wallBefore.hp <= 0;
    reward.wallLoss = { before: wallBefore.hp, max: wallBefore.max, broke: wallBroke };
    reward.detail += ` 城防：城牆 ${wallBefore.hp}/${wallBefore.max}${wallBroke ? '（被打穿，守軍還沒全倒就先破牆）' : ''}；守軍倒下 ${deadList.length}/${(state.battle?.defenders || []).length} 人，受傷休養 ${reward.injured} 人（倒下或殘血者才休養，其餘明晚可再上城）。`;
    state.homeReward = reward;
    addLog(`防守失敗！${wallBroke ? `城牆被打穿（${wallBefore.hp}/${wallBefore.max}）` : '守軍被打退'}，倉庫損失兩成資源，受傷角色需要食物治療。`);
  }
  state.enemy = null;
  clearBattleFeedback();
  state.phase = 'night';
  fixStancesAfterNight();
  state.postNight = true;
  state.siegeStandby = false;
  state.prepareLeft = 0;
}

// 舊檔補課：守城勝利現在會發主角轉職結晶，但已經打到中後期的存檔不會再回頭結算那幾場。
// 每天早上按「總勝場」冪等補齊（每 6 勝 1 個、上限 4），避免玩家明明打了 20 幾場卻卡在 0 個。
function syncSiegeCrystals() {
  const wins = Number(state.stats.wins) || 0;
  const earned = Math.min(4, Math.floor(wins / 6));
  const have = Number(state.advancement.traveler) || 0;
  if (earned > have) {
    state.advancement.traveler = earned;
    addLog(`守城累計 ${wins} 勝：補發主角轉職結晶 ×${earned - have}（現有 ${earned} 個，名冊可轉職）。`);
  }
}

function finalizeMorning() {
  if (!state.postNight) {
    // 守城還在打（或分頁在背景被瀏覽器暫停）時，「迎接早晨」按鈕是亮的，按下去卻完全沒反應，
    // 玩家只會覺得壞掉。這裡至少要把原因講出來。
    const alive = (state.enemies || []).filter(e => (e.hp ?? 0) > 0).length;
    addLog(alive
      ? `夜晚還沒結束：還有 ${alive} 隻怪物沒被擊退，守城打完才會天亮。切到別的分頁或把視窗縮到背景時，瀏覽器會暫停戰鬥動畫，回到這個分頁就會繼續打。`
      : '夜晚還沒結束：先等守城戰鬥跑完。切到別的分頁／把視窗縮到背景時，瀏覽器會暫停戰鬥動畫，回到這個分頁才會繼續。');
    render();
    return;
  }
  syncSiegeCrystals();
  // v1189 受損建築隔天自動修好；兵營（輔助）早晨自動治療傷兵
  if (state.home?.damaged) {
    const repaired = Object.keys(state.home.damaged).filter(id => (Number(state.home.damaged[id]) || 0) < state.day + 1);
    repaired.forEach(id => delete state.home.damaged[id]);
    if (repaired.length) addLog(`🔧 受損建築已修好：${repaired.map(id => HOME_BUILDING_DEFS.find(d => d.id === id)?.name || id).join('、')}。`);
  }
  if (state.defense.barracks.plot) {
    const healCap = Math.ceil((state.defense.barracks.level || 1) / 2);
    const healed = state.roster.filter(h => h.injured).slice(0, healCap);
    healed.forEach(h => { h.injured = false; });
    if (healed.length) addLog(`🏥 兵營輔助治療：${healed.map(h => h.name).join('、')} 已恢復。`);
  }
  state.postNight = false;
  state.phase = 'day';
  state.day += 1;
  state.timeLeft = 45;
  state.stamina = STAMINA_MAX;
  // v741：守城 iframe 從頭到尾是同一個（大世界打完會 clone 一個新的，守城沒有）。
  // 每打完一晚 canvas 內部快取都留在舊 document 裡，連續玩幾十晚 RSS 只會往上爬。
  // 這裡在天亮、人數與繪製都已經收工之後換一個乾淨的 iframe。
  recycleBattleFrame('defenseBattleIframe');
  // 連敗時倉庫會被砍兩成，若食物歸零就沒辦法付治療費 → 每天早上給一份保底補給。
  const relief = 8 + Math.min(12, state.day);
  // 這裡原本把上限寫死 120：玩家蓋了倉庫（上限 200）之後，每天早晨補給反而把
  // 食物 198 壓回 120、木材 125 壓回 120，像是每天被默默扣資源。
  const morningCap = resourceCap();
  state.resources.food = Math.min(morningCap, (state.resources.food || 0) + relief);
  state.resources.wood = Math.min(morningCap, (state.resources.wood || 0) + Math.round(relief * 0.5));
  addLog(`早晨補給：村民送來 🌾 食物 ${relief}、🌲 木材 ${Math.round(relief * 0.5)}。`);
  state.staminaReminderSnoozed = false;
  recallReserve();
  // 新的一天先存一份每日備份，再渲染（此刻 state.day 已是新的一天）。
  archiveDailySave('morning');
  afterChange();
}

let pendingSkirmish = null; // 玩家按了探索／首領但小隊是空的，編完隊要接回這一步

// v861：野外遭遇戰的生成參數集中一處。
// 以前「出征名單的預估敵方戰力」是 `lvMax * 20 * 1.15`（晨星城周邊 = 230），
// 跟實際生出來的怪完全無關 —— 新局首場實際敵方總戰力只有 40～80，
// 名單卻紅字寫「223 vs 230，硬打很可能全滅」。玩家因此被嚇退，或硬打完發現根本沒那麼難。
// 現在預估與生成吃同一份 spec，數字才對得上（v728 的老教訓）。
function worldSpawnSpec(isBoss = false, zone = currentZone()) {
  const scale = Math.max(0.7, 0.8 + zone.minLevel * 0.035 + state.day * 0.02);
  const earlyZone = isEarlyRegularZone(zone);
  const levelCeiling = earlyZone ? zone.minLevel + 3 : zone.maxLevel;
  const zoneNormalPool = ZONE_NORMAL_POOL[zone.id] || [];
  const preferred = MONSTERS.filter(m => !m.siegeBoss && m.id !== 'boss' && (zoneNormalPool.includes(m.id) || (!zoneNormalPool.length && zone.enemyRaces.includes(m.race))));
  const available = preferred.length ? preferred : MONSTERS.filter(m => !m.siegeBoss && m.id !== 'boss');
  // 新局前幾場的難度保護（實玩數據見 GAME_DESIGN 151-12）：
  // 首勝前 10 隻 ×0.80、不出菁英；前 3 勝 11 隻 ×0.81、菁英 12%；之後回復 12～13 隻 ×0.82。
  const grace = worldGraceTier(isBoss);
  const baseCount = Math.min(14, 12 + Math.floor(zone.minLevel / 10));
  const count = isBoss ? 11
    : grace === 'first' ? Math.min(10, baseCount)
      : grace === 'warm' ? Math.min(11, baseCount)
        : baseCount;
  const swarmScale = isBoss ? 0.92 : grace === 'first' ? 0.8 : grace === 'warm' ? 0.81 : 0.82;
  const eliteChance = grace === 'first' ? 0 : grace === 'warm' ? 0.12 : 0.25;
  return { earlyZone, scale, levelCeiling, available, grace, count, swarmScale, eliteChance };
}

// 預估這場遭遇戰的敵方總戰力（與 worldSpawnSpec 同一份參數，取期望值）。
function worldSkirmishEstimate(isBoss = false, zone = currentZone()) {
  const spec = worldSpawnSpec(isBoss, zone);
  const pool = spec.available;
  if (!pool.length) return 60;
  const avgPower = pool.reduce((a, m) => a + (m.power || 0), 0) / pool.length;
  const lvSpan = Math.max(1, spec.levelCeiling - zone.minLevel + 1);
  const avgLevelOffset = (lvSpan - 1) / 2;
  const avgLevelScale = spec.scale * (1 + avgLevelOffset * 0.03);
  const eliteMult = 1 + spec.eliteChance * 0.25;
  const total = spec.count * avgPower * avgLevelScale * spec.swarmScale * eliteMult;
  return Math.max(40, Math.round(total));
}

// v1189 第二章8首領各一機制（戰鬥內提示、自動戰鬥可應對不卡死）
const CH2_BOSS_MECHANICS = {
  'rift-ferry': { id: 'shield', name: '星骸護盾', desc: '開場護盾吸收15%生命傷害，先打碎護盾' },
  'starshard-wastes': { id: 'enrage', name: '晶砂狂暴', desc: '生命低於40%攻擊+30%，留治療應對' },
  'counterflow-river': { id: 'reflect', name: '逆流反傷', desc: '反彈10%所受傷害（不致死、保底1血），坦克與治療更重要' },
  'beyond-flower': { id: 'regen', name: '彼岸花療', desc: '每8秒回復2%生命，集中火力壓過回復' },
  'star-devour-abyss': { id: 'splash', name: '噬星範圍', desc: '攻擊濺射其他隊員30%傷害（不致死、保底1血），全隊血量要顧' },
  'end-corridor': { id: 'seal', name: '時間封印', desc: '攻擊使目標技能冷卻+2秒，靠普攻與多人輸出' },
  'rift-throne': { id: 'transform', name: '王座變身', desc: '階段變身後攻擊再+15%（另有首領階段減傷），速戰速決' },
  'beyond-end': { id: 'summon', name: '召喚星光', desc: '每10秒召喚星光治療隨從10%（無隨從時回復自身5%），先清隨從' }
};
function bossMechanicForZone(zone) { const m = zone?.chapter === 2 ? (CH2_BOSS_MECHANICS[zone.id] || null) : null; return m ? { ...m, icon: `../assets/icons/styles/mech-${m.id}.webp` } : null; }
// v1190 首領機制清單面板：8 首領各一機制，遊戲內隨時可查（原本只有戰鬥文案）。
function bossMechanicsHtml() {
  const rows = WORLD_ZONES.filter(z => z.chapter === 2 && CH2_BOSS_MECHANICS[z.id]).map(z => {
    const m = bossMechanicForZone(z);
    const cleared = Boolean(state.stats.clearedZones?.[z.id]);
    return `<div class="set-row${cleared ? ' is-live' : ''}" data-mech-zone="${z.id}"><span class="set-name"><img class="mech-icon" src="${m.icon}" alt="${m.name}" loading="lazy" decoding="async"/> ${z.name}・${z.boss?.name || '區域首領'}<em>${cleared ? '已攻略' : '未攻略'}｜首領機制「${m.name}」</em></span><span class="set-tier">${m.desc}</span></div>`;
  }).join('');
  return `<div class="set-board mech-board"><div class="set-head">第二章首領機制清單（8 首領）<span class="set-sub">每區首領各一機制，挑戰前先看應對</span></div>${rows}</div>`;
}

function startWorldSkirmish(autoEngage = true, isBoss = false) {
  const w = state.world;
  if (state.phase !== 'day') { addLog('夜晚怪物攻城時，無法派出大世界遠征。'); render(); return false; }
  const zone = currentZone();
  if (FINAL_ZONE_IDS.includes(zone.id)) {
    const gate = finalBossGateState();
    if (!gate.passed) {
      Object.assign(w, {
        active: false,
        mode: 'idle',
        targetEid: null,
        defenders: [],
        enemies: [],
        power: 0,
        enemyPower: 0,
        lastDamage: 0,
        lastDefenderDamage: 0,
        lastLoot: null,
        combatReport: emptyCombatReport(),
        zoneId: zone.id,
        zone: zone.name,
        zoneLevel: zone.level,
        zoneDesc: zone.desc,
        report: `最終首領尚未開放：${gate.reason}。`
      });
      addLog(`最終首領尚未開放：${gate.reason}。`);
      render();
      return false;
    }
  }
  const squad = worldDefenders();
  if (!squad.length) {
    // v857：新局第一次按「探索野外」時隊伍是空的，舊版只丟一行灰色 log
    // 「先從角色清單指派一名角色到大世界探索」，玩家根本不知道去哪指派，
    // 這就是新手第一個卡點。改成直接開出征名單（名單會預填戰力前 4），
    // 確認後自動接回這次探索，不用再按一次。
    pendingSkirmish = { isBoss: !!isBoss };
    addLog('還沒編隊：幫你開出征名單，選好人按「出發」就會直接開始這次探索。');
    openWorldPartyAdvisor();
    return false;
  }
  // v1358 正常練根源修復：新同伴 idle 不會自動上場。探索/首領前若遠征未滿且有可用 idle，先跳名單預填；守軍不進預填。
  const idleCompanions = state.roster.filter(h => !h.isPlayer && !h.injured && h.assignment === 'idle');
  if (!state.partyPromptSkipped && worldCompanions().length < worldCompanionCap() && idleCompanions.length && w.mode === 'idle') {
    pendingSkirmish = { isBoss: !!isBoss };
    addLog(`還有 ${idleCompanions.length} 名同伴待命未上場：先確認出征名單，守軍不會被抽走。`);
    openWorldPartyAdvisor();
    return false;
  }
  if (isBoss && !defenders().length) { addLog('挑戰區域首領前，先派一名角色駐守家園；首領會考驗守城與遠征雙線培養。'); render(); return false; }
  if (w.mode === 'combat') { addLog('大世界遭遇戰進行中。'); render(); return false; }
  if (w.mode === 'roam') { addLog('野外怪物已出現，自動索敵中。'); render(); return false; }
  if (w.cooldown > 0) { addLog(`遠征小隊尚未回營，冷卻 ${w.cooldown} 秒。`); render(); return false; }
  if (!spendStamina(isBoss ? 25 : 15, isBoss ? '首領挑戰' : '野外探索')) return false;
  w.staminaPaid = isBoss ? 25 : 15; // v1177 看門狗安全結束退還實際支付體力

  const spec = worldSpawnSpec(isBoss, zone);
  const earlyZone = spec.earlyZone;
  const scale = spec.scale;
  const levelCeiling = spec.levelCeiling;
  const available = spec.available;
  const grace = spec.grace;
  const count = spec.count;
  const swarmScale = spec.swarmScale;
  const eliteChance = spec.eliteChance;
  const enemies = [];

  for (let i = 0; i < count; i += 1) {
    const template = available[Math.floor(Math.random() * available.length)];
    const elite = !isBoss && Math.random() < eliteChance;
    const monsterLevel = zone.minLevel + Math.floor(Math.random() * Math.max(1, levelCeiling - zone.minLevel + 1));
    const levelScale = scale * (1 + (monsterLevel - zone.minLevel) * 0.03);
    const eliteHpScale = levelScale * (elite ? 1.28 : 1);
    const eliteAtkScale = levelScale * (elite ? 1.12 : 1);
    const elitePowerScale = levelScale * (elite ? 1.25 : 1);
    enemies.push({
      id: template.id,
      name: elite ? `◆ ${template.name}` : template.name,
      icon: template.icon,
      race: template.race,
      level: monsterLevel,
      weakness: [...template.weakness],
      hp: Math.round(template.hp * eliteHpScale * swarmScale),
      maxHp: Math.round(template.hp * eliteHpScale * swarmScale),
      atk: Math.round(template.atk * eliteAtkScale * swarmScale),
      power: Math.round(template.power * elitePowerScale * swarmScale),
      dodge: Math.min(18, (template.dodge ?? 5) + (elite ? 3 : 0)),
      crit: Math.min(25, (template.crit ?? 5) + (elite ? 3 : 0)),
      critDmg: template.critDmg ?? 150,
      hit: template.hit ?? 100,
      elite,
      spriteUrl: template.spriteUrl || '../assets/sprites/slime-sprite-sheet.webp',
      spriteNativeLeft: Boolean(template.spriteNativeLeft),
      lastDamage: 0,
      eid: state.uid++
    });
  }

  if (!isBoss && zone.elite && grace !== 'first') {
    const eliteProfile = BOSS_PROFILES[zone.elite.profile]?.world;
    const miniScale = Math.max(1.1, 1 + zone.minLevel * 0.035 + state.day * 0.02);
    const eliteHpMult = 1.08;
    const eliteCombatMult = 1.03;
    enemies.push({
      id: 'zone-elite',
      name: `◆ ${zone.elite.name}`,
      icon: zone.elite.icon,
      race: zone.elite.race,
      level: zone.eliteLevel || zone.bossLevel - 1, // v1185 菁英+5 明定
      weakness: [...zone.elite.weakness],
      hp: Math.round((eliteProfile?.hp ?? 180) * miniScale * eliteHpMult),
      maxHp: Math.round((eliteProfile?.hp ?? 180) * miniScale * eliteHpMult),
      atk: Math.round((eliteProfile?.atk ?? 14) * miniScale * eliteCombatMult),
      power: Math.round((eliteProfile?.power ?? 38) * miniScale * eliteCombatMult),
      dodge: eliteProfile?.dodge ?? 6,
      crit: eliteProfile?.crit ?? 8,
      critDmg: eliteProfile?.critDmg ?? 155,
      hit: 100,
      elite: true,
      miniBoss: true,
      trait: zone.elite.trait || '',
      spriteUrl: eliteProfile?.spriteSheet || '../assets/sprites/slime-sprite-sheet.webp',
      spriteNativeLeft: Boolean(eliteProfile?.nativeLeft),
      lastDamage: 0,
      eid: state.uid++
    });
  }

  if (isBoss) {
    const apocalypse = zone.boss.tier === 'apocalypse' || Boolean(zone.chapterFinal); // v1185 第二章終焉首領同滅世倍率
    const earlyBoss = earlyZone && !apocalypse;
    const bossScale = apocalypse
      ? Math.max(1.35, 1.35 + zone.minLevel * 0.045 + state.day * 0.025)
      : earlyBoss
        ? Math.max(1.05, 0.98 + zone.minLevel * 0.02 + state.day * 0.01)
        : Math.max(1.25, 1 + zone.minLevel * 0.05 + state.day * 0.03);
    const bossProfile = zone.boss.profile ? BOSS_PROFILES[zone.boss.profile]?.world : null;
    const bossHpMult = apocalypse ? 3.4 : earlyBoss ? 1.0 : 1.12; // v1178 滅世首領加強
    const bossCombatMult = apocalypse ? 4.0 : earlyBoss ? 1.0 : 1.05; // v1178 滅世首領加強
    enemies.unshift({
      id: 'zone-boss',
      name: zone.boss.name,
      icon: zone.boss.icon,
      race: zone.boss.race,
      level: zone.bossLevel,
      weakness: [...zone.boss.weakness],
      hp: Math.round((bossProfile?.hp ?? 320) * bossScale * bossHpMult),
      maxHp: Math.round((bossProfile?.hp ?? 320) * bossScale * bossHpMult),
      atk: Math.round((bossProfile?.atk ?? 16) * bossScale * bossCombatMult),
      power: Math.round((bossProfile?.power ?? 48) * bossScale * bossCombatMult),
      dodge: bossProfile?.dodge ?? 8,
      crit: bossProfile?.crit ?? 12,
      critDmg: bossProfile?.critDmg ?? 160,
      hit: 100,
      boss: true,
      apocalypse,
      mechanic: bossMechanicForZone(zone),
      trait: zone.boss.trait || '',
      spriteUrl: bossProfile?.spriteSheet || '../assets/sprites/slime-sprite-sheet.webp',
      spriteNativeLeft: Boolean(bossProfile?.nativeLeft),
      lastDamage: 0,
      eid: state.uid++
    });
  }

  const homeSupport = Math.min(0.35, (isBoss ? defensePower() / 600 : 0) + homeLayoutInfo().expeditionBonus); // v1189 佈置評分遠征加成
  w.homeSupport = homeSupport;
  w.enemies = enemies;
  w.defenders = squad.map(hero => {
    const snap = snapshotDefender(hero);
    snap.hp = Math.round(snap.hp * (1 + homeSupport));
    snap.maxHp = snap.hp;
    snap.atk = Math.round(snap.atk * (1 + homeSupport));
    snap.def = Math.round(snap.def * (1 + homeSupport));
    snap.heal = Math.round(snap.heal * (1 + homeSupport));
    snap.shieldTurns = jobPassive(snap.job).shieldTurns || 0;
    snap.role = defenderRole(hero);
    snap.taunting = defenderTaunting(snap);
    return snap;
  });
  applySquadCombo(w.defenders, squad); // v1189 技能搭配
  w.defenders.forEach((defender, index) => ensureUnitVisual(defender, 'def', index, w.defenders.length));
  enemies.forEach((monster, index) => ensureUnitVisual(monster, 'enemy', index, enemies.length));
  w.mode = 'roam';
  w.active = false;
  w.targetEid = null;
  w.isBoss = isBoss;
  w.zoneId = zone.id;
  w.zone = zone.name;
  w.zoneLevel = zone.level;
  w.zoneDesc = zone.desc;
  w.power = worldPower();
  w.enemyPower = enemies.reduce((sum, u) => sum + u.power, 0);
  w.combatReport = emptyCombatReport();
  w.killExpByUid = {}; w.pickupExpByUid = {}; w.contribByUid = {}; w.pickupCoin = 0; w.pickupExp = 0; // v1175 本場 EXP 明細歸零
  // 新一場遭遇：換 battleId，iframe 才會把血量重置成這次快照（不沿用上一場殘血）。
  w.battleId = state.uid++;
  w.lastDamage = 0;
  w.lastDefenderDamage = 0;
  const bossMech = isBoss ? bossMechanicForZone(zone) : null;
  w.report = isBoss
    ? `已遭遇${zone.boss.name}（Lv.${zone.bossLevel}）與隨從；${bossMech ? `首領機制「${bossMech.name}」：${bossMech.desc}；` : ''}家園防守支援 +${Math.round(homeSupport * 100)}%，小隊自動接戰中。`
    : `已在${zone.name}（${zone.level}）遭遇 ${enemies.length} 隻${zone.enemyRaces.join('／')}怪物，小隊自動索敵接戰中。`;
  addLog(isBoss ? `區域首領戰：${zone.name} ${zone.boss.name}（Lv.${zone.bossLevel}）。` : `大世界探索：${zone.name}（${zone.level}），${enemies.length} 隻${zone.enemyRaces.join('／')}怪物等待接戰。`);
  afterChange();
  if (autoEngage && enemies.length) beginWorldCombat(enemies[0].eid);
}

function eventBossCombatEnemy(boss, level) {
  const hpScale = 1.12;
  const combatScale = 1.05;
  const hp = Math.round(boss.plannedHp * hpScale);
  return {
    id: boss.id,
    name: boss.name,
    icon: boss.icon,
    race: boss.race,
    level,
    weakness: [...boss.weakness],
    hp,
    maxHp: hp,
    atk: Math.round(boss.plannedAtk * combatScale),
    power: Math.round(boss.plannedPower * combatScale),
    dodge: boss.dodge ?? 10,
    crit: boss.crit ?? 12,
    critDmg: boss.critDmg ?? 165,
    hit: 100,
    boss: true,
    eventBoss: true,
    trait: boss.trait || boss.title,
    spriteUrl: boss.spriteSheet || '../assets/sprites/slime-sprite-sheet.webp',
    spriteNativeLeft: Boolean(boss.nativeLeft),
    lastDamage: 0,
    eid: state.uid++
  };
}

function startEventBossBattle(bossId) {
  const boss = EVENT_BOSSES.find(item => item.id === bossId);
  if (!boss) return;
  const w = state.world;
  if (state.phase !== 'day') { addLog('夜晚攻城時，無法進行活動 Boss 試戰。'); render(); return; }
  if (w.mode === 'combat' || w.mode === 'roam') { addLog('目前已有大世界戰鬥進行中。'); render(); return; }
  if (w.cooldown > 0) { addLog(`活動 Boss 試戰準備中，冷卻 ${w.cooldown} 秒。`); render(); return; }
  const squad = worldDefenders();
  if (!squad.length) { addLog('先從角色清單指派一名角色到大世界探索。'); render(); return; }
  if (!spendStamina(25, '活動 Boss 試戰')) return;

  const zone = currentZone();
  const level = Math.max(zone.bossLevel || 65, 65);
  const enemy = eventBossCombatEnemy(boss, level);
  const homeSupport = Math.min(0.35, defensePower() / 600 + homeLayoutInfo().expeditionBonus); // v1189 佈置評分遠征加成
  w.homeSupport = homeSupport;
  w.enemies = [enemy];
  w.defenders = squad.map(hero => {
    const snap = snapshotDefender(hero);
    snap.hp = Math.round(snap.hp * (1 + homeSupport));
    snap.maxHp = snap.hp;
    snap.atk = Math.round(snap.atk * (1 + homeSupport));
    snap.def = Math.round(snap.def * (1 + homeSupport));
    snap.heal = Math.round(snap.heal * (1 + homeSupport));
    snap.shieldTurns = jobPassive(snap.job).shieldTurns || 0;
    snap.role = defenderRole(hero);
    snap.taunting = defenderTaunting(snap);
    return snap;
  });
  applySquadCombo(w.defenders, squad); // v1189 技能搭配
  w.defenders.forEach((defender, index) => ensureUnitVisual(defender, 'def', index, w.defenders.length));
  w.enemies.forEach((monster, index) => ensureUnitVisual(monster, 'enemy', index, w.enemies.length));
  w.mode = 'roam';
  w.active = false;
  w.targetEid = null;
  w.isBoss = true;
  w.eventBossId = boss.id;
  w.eventBossName = boss.name;
  w.zoneId = zone.id;
  w.zone = boss.name;
  w.zoneLevel = `Lv.${level}`;
  w.zoneDesc = boss.desc;
  w.power = worldPower();
  w.enemyPower = enemy.power;
  w.combatReport = emptyCombatReport();
  w.lastDamage = 0;
  w.lastDefenderDamage = 0;
  w.report = `已遭遇活動首領 ${boss.name}（Lv.${level}）；點選首領開始戰鬥。`;
  addLog(`活動 Boss 戰：${boss.name}（Lv.${level}），戰鬥資料可隨時調用。`);
  afterChange();
  beginWorldCombat(enemy.eid);
}

function castWorldSkill(heroId, auto = false) {
  const iframe = document.getElementById('roBattleIframe');
  iframe?.contentWindow?.postMessage({ type: 'ro:requestSkill', uid: Number(heroId), auto: Boolean(auto) }, '*');
  afterChange();
}

function worldTick() {
  const w = state.world;
  if (!LEGACY_COMBAT_METHOD || !w.active) return;

  const defenders = w.defenders;
  const aliveDefenders = defenders.filter(d => !d.dead);
  const aliveEnemies = w.enemies.filter(u => u.hp > 0);
  aliveDefenders.forEach(tickUnitStatuses);
  w.enemies.forEach(tickUnitStatuses);

  aliveDefenders.forEach(defender => {
    if (statusSkipsTurn(defender)) { defender.lastDamage = 0; defender.lastAttack = 0; defender.lastStatus = 'stun'; return; }
    if (defender.skillCooldown > 0) defender.skillCooldown -= 1;
    if (defender.shieldTurns > 0) defender.shieldTurns -= 1;
    defender.sp = defender.sp ?? defender.maxSp ?? 100;
    defender.maxSp = defender.maxSp ?? 100;
    defender.sp = Math.min(defender.maxSp, defender.sp + Math.round(6 * statusSpRegenMult(defender)));
    const linkedHero = heroById(defender.uid);
    if (linkedHero) linkedHero.worldSkillCooldown = defender.skillCooldown;

    if (defender.job === 'priest' || defender.job === 'smith') {
      const wounded = aliveDefenders.sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp)[0];
      if (wounded) {
        const passive = jobPassive(defender.job);
        const healBonus = (defender.position === 'back' ? 1.1 : 1) * passive.healMult;
        const healBase = defender.job === 'priest' ? defender.atk * 0.8 + 8 : defender.heal * 1.5 + 4;
        const heal = Math.max(4, Math.round(healBase * healBonus));
        wounded.hp = Math.min(wounded.maxHp, wounded.hp + heal);
        wounded.lastDamage = 0;
        defender.lastHeal = heal;
      }
      return;
    }

    const target = defender.job === 'archer'
      ? aliveEnemies.sort((a, b) => a.hp - b.hp)[0]
      : targetEnemy();
    if (!target) return;

    target.lastMiss = false;
    if (!attackHits(defender, target)) { target.lastDamage = 0; target.lastMiss = true; target.lastWeak = false; defender.lastDamage = 0; defender.lastAttack = 0; return; }
    const passive = jobPassive(defender.job);
    const exploited = exploitsWeakness(defender, target);
    const weakness = exploited ? passive.weaknessMult : 1;
    const raceMult = raceDamageMult(defender, target);
    const isCrit = criticalStrike(defender);
    const base = defender.job === 'priest' || defender.job === 'smith' ? defender.atk * 0.7 + 2 : defender.atk * 1.15 + Math.random() * 4;
    const damage = Math.max(1, Math.round((base - target.power * 0.08) * weakness * raceMult * incomingDamageTakenMult(target) * (isCrit ? critMultiplier(defender) : 1)));
    target.hp -= damage;
    applyAttackStatus(defender, target);
    target.lastDamage = damage;
    target.lastCrit = isCrit;
    target.lastWeak = exploited;
    defender.lastAttack = damage;
    defender.lastAttackCrit = isCrit;
    defender.lastDamage = 0;
    defender.lastCrit = false;
    markAttackVisual(defender, 'def');
    markHitVisual(target, 'enemy');
  });

  aliveEnemies.forEach(enemy => {
    if (enemy.hp <= 0) return;
    const target = pickDefenderTarget(defenders);
    if (target) {
      target.lastMiss = false;
      if (!attackHits(enemy, target)) { target.lastDamage = 0; target.lastMiss = true; enemy.lastAttack = 0; return; }
      const isCrit = criticalStrike(enemy);
      let damage = Math.max(1, Math.round((enemy.atk * bossPhaseAttackMult(enemy) - target.def * statusDefMult(target) * 0.5) * (isCrit ? critMultiplier(enemy) : 1)));
      if (target.shieldTurns > 0) damage = Math.max(1, Math.round(damage * 0.65));
      else if (target.job === 'knight') damage = Math.max(1, Math.round(damage * 0.7));
      target.hp -= damage;
      applyAttackStatus(enemy, target);
      target.lastDamage = damage;
      target.lastCrit = isCrit;
      enemy.lastAttack = damage;
      enemy.lastAttackCrit = isCrit;
      markAttackVisual(enemy, 'enemy');
      markHitVisual(target, 'def');
      w.lastDefenderDamage += damage;
      if (target.hp <= 0) {
        target.hp = 0;
        target.dead = true;
      }
    }
  });

  w.enemyPower = w.enemies.filter(u => u.hp > 0).reduce((sum, u) => sum + u.power, 0);
  w.lastDamage = aliveDefenders.reduce((sum, d) => sum + (d.lastDamage || 0), 0);
  w.report = `大世界戰鬥：我方造成 ${w.lastDamage} 傷害，小隊承受 ${w.lastDefenderDamage} 傷害。`;

  if (defenders.every(d => d.dead)) return settleWorld(false);
  if (w.enemies.every(u => u.hp <= 0)) {
    if (!w.lootPending) {
      w.lootPending = true;
      w.lootAt = Date.now();
      w.lootDrops = w.enemies.map((enemy, index) => ({
        x: 64 - index * 5,
        y: 50 + (index - (w.enemies.length - 1) / 2) * 12,
        icon: '金', // v1198 掉落標籤改純文字，不再顯示怪物 emoji
        label: enemy.name || '戰利品'
      }));
      aliveDefenders.forEach((defender, index) => {
        const v = ensureUnitVisual(defender, 'def', index, aliveDefenders.length);
        const drop = w.lootDrops[index % w.lootDrops.length];
        v.state = 'walk';
        v.tx = drop.x;
        v.ty = drop.y;
        v.walkAt = performance.now();
      });
      w.report = '怪物已擊倒，隊伍正在拾取掉落物與金幣。';
      return;
    }
    if (Date.now() - w.lootAt >= 2200) return settleWorld(true);
    return;
  }
}

let battleWatchdogSig=''; let battleWatchdogSince=0; let battleWatchdogReloaded=false;
function battleWatchdogBanner(text){ try{ let el=document.getElementById('battleWatchdogBanner'); if(!text){ if(el) el.remove(); return; } if(!el){ el=document.createElement('div'); el.id='battleWatchdogBanner'; el.style.cssText='position:fixed;top:0;left:0;right:0;z-index:2000;background:#7a2d12;color:#fff;padding:10px 14px;text-align:center;font-size:15px;'; document.body.appendChild(el); } el.textContent=text; }catch(e){} }
function tickWorldCooldown(){ const w=state.world; if(!w) return;
 if(w.cooldown>0){ w.cooldown-=1; if(w.cooldown<=0){ w.cooldown=0; render(); } return; } // v1177 補回遺失的冷卻/自動續打 tick（先前只有呼叫沒有定義，每秒丟錯、冷卻不倒數）
 if(w.mode==='idle'&&state.phase==='day'&&state.page==='world'&&autoHuntEnabled&&autoChainArmed&&!modalOpen()&&state.stamina>=15&&worldDefenders().length){ addLog(`自動續打下一場野外：體力 -15（剩 ${state.stamina-15}）。`); startWorldSkirmish(true,false); } } // v1188 只在世界頁續打且明示扣體力，非結算多扣
function battleWatchdog(){ const w=state.world; if(modalOpen()){battleWatchdogSince=Date.now();battleWatchdogBanner('');return;}
 // v1193 根因：手動探索原本停在 mode=roam/active=false，看門狗條件要求 active&&combat 永不啟動，
 // 野外卡 12/15 三分鐘無人救援；且 iframe 還在送 combatState 時 lastRoMessageAt 一直刷新也擋住判定。
 // 改以「戰鬥進度」判定：敵我 HP 總和＋攻擊次數 15 秒不變＝停滯，先強制重新接戰，30 秒重載戰鬥框，45 秒安全結束退體力並寫戰報。
 if(!w||!(w.mode==='combat'||w.mode==='roam')||w.lootPending||!(w.enemies||[]).some(e=>e.hp>0)||!(w.defenders||[]).some(d=>!d.dead)){battleWatchdogSig='';battleWatchdogReloaded=false;battleWatchdogBanner('');return;}
 const now=Date.now();
 const sig=[Math.round(w.enemies.reduce((a,e)=>a+Math.max(0,e.hp),0)),Math.round((w.defenders||[]).reduce((a,d)=>a+Math.max(0,d.hp||0),0)),Number(w.combatReport?.attacks)||0].join('|');
 if(sig!==battleWatchdogSig){battleWatchdogSig=sig;battleWatchdogSince=now;battleWatchdogReloaded=false;battleWatchdogBanner('');return;}
 const stuckMs=now-battleWatchdogSince;
 if(stuckMs>=15000&&!battleWatchdogReloaded){ battleWatchdogReloaded=true; addLog('注意：野外戰鬥停滯，正在強制重新接戰…'); const alive=w.enemies.find(e=>e.hp>0); if(alive) beginWorldCombat(alive.eid); syncRoBattleFrame(true); const iframe=document.getElementById('roBattleIframe'); try{ iframe?.contentWindow?.postMessage({type:'ro:forceEngage'},'*'); }catch(e){} }
 if(stuckMs>=15000) battleWatchdogBanner(`注意：戰鬥停滯（${Math.floor(stuckMs/1000)} 秒無進展），已強制重新接戰，45 秒安全結束退還體力…`);
 if(stuckMs<45000) return;
 const refund=Math.max(0,Math.min(25,Number(w.staminaPaid)||15)); autoChainArmed=false;
 w.lastLoot={win:false,day:state.day,at:Date.now(),zoneId:w.zoneId,zoneName:w.zone||'野外',zoneLevel:w.zoneLevel||'',target:'野外遭遇戰（停滯安全結束）',staminaCost:Number(w.staminaPaid)||15,homeSupport:Math.round((w.homeSupport||0)*100),enemyCount:w.enemies.length,injured:(w.defenders||[]).filter(d=>d.dead).length,report:w.combatReport||emptyCombatReport(),members:(w.defenders||[]).map(d=>{const h=heroById(d.uid);return{name:d.name,level:h?.level||1,exp:h?.exp||0,threshold:h?expNextThreshold(h):20,dead:Boolean(d.dead)};})}; // v1193 安全結束也要刷新戰報
 w.active=false; w.mode='idle'; w.enemies=[]; w.defenders=[]; w.targetEid=null; w.cooldown=2; w.staminaPaid=0; state.stamina=Math.min(160,(state.stamina||0)+refund); battleWatchdogSig=''; battleWatchdogReloaded=false; const squadUids=state.roster.filter(h=>h.assignment==='world').map(h=>h.uid); if(squadUids.length) w.lastSquadUids=squadUids; addLog(`注意：戰鬥停滯已安全結束：遠征隊編制保留待命，體力已退還 ${refund}（目前 ${state.stamina}），可直接再探索或入夜。`); battleWatchdogBanner(''); saveState(); render(); visibleNotice('戰鬥停滯已安全結束',`遠征隊編制保留，體力退還 ${refund}（目前 ${state.stamina}）。可直接再探索，或入夜守城。`); }

// v1176 長自動連打保護：裝備/卡片無上限累積會讓存檔與背包 DOM 越來越大，長連打頁面崩潰。
// 超量時把最舊的未綁定未鎖定普通裝備/未鑲嵌卡自動換成金幣/碎片（不動已裝備/鎖定/稀有以上），並寫紀錄。
function trimLongRunState() {
  try {
    state.log = (state.log || []).slice(0, 30);
    let coinGain = 0, shardGain = 0;
    while ((state.equipment || []).length > 260) {
      const idx = state.equipment.findIndex(eq => !eq.boundHero && !eq.locked && (eq.quality === 'common' || !eq.quality));
      if (idx < 0) break;
      state.equipment.splice(idx, 1); coinGain += 8;
    }
    while ((state.socketCards || []).length > 260) {
      const idx = state.socketCards.findIndex(c => !c.boundEquip && !c.locked);
      if (idx < 0) break;
      state.socketCards.splice(idx, 1); shardGain += 1;
    }
    if (coinGain) { state.resources.coin = (state.resources.coin || 0) + coinGain; addLog(`背包整理：超量普通裝備自動換金幣 +${coinGain}（長連打保護，已裝備/鎖定不動）。`); }
    trimLongRunState.lastGain = { coin: coinGain, shard: shardGain }; // v1178 裁切換幣要計入本場結算明細，餘額才對得上
    if (shardGain) { state.resources.shard = (state.resources.shard || 0) + shardGain; addLog(`背包整理：超量鑲嵌卡自動換卡片碎片 +${shardGain}（長連打保護）。`); }
    if (state.world?.enemies) state.world.enemies.forEach(e => { if (Array.isArray(e.statuses)) e.statuses = e.statuses.slice(0, 8); });
  } catch (e) {}
}
let settlingWorld = false;
function settleWorld(win) {
  if (settlingWorld) return; // v1192 結算防重入：lootDone/逾時結算/全滅訊息同 tick 撞在一起只結算一次
  settlingWorld = true;
  try { settleWorldInner(win); } finally { settlingWorld = false; }
}
function settleWorldInner(win) {
  const w = state.world;
  const squad = worldDefenders();
  const zone = zoneById(w.zoneId);
  const eventBoss = w.eventBossId ? EVENT_BOSSES.find(item => item.id === w.eventBossId) : null;
  const eventBossLevel = w.enemies[0]?.level || zone.bossLevel || 65;
  const zoneName = eventBoss?.name || zone.name;
  const enemyCount = w.enemies.length;
  const worldTarget = w.isBoss
    ? (eventBoss ? '活動首領' : w.enemies.some(enemy => enemy.apocalypse) ? '滅世級首領' : '區域首領')
    : w.enemies.some(enemy => enemy.miniBoss) ? '菁英小王' : '一般野外怪物';
  const staminaCost = w.isBoss ? 25 : 15;
  const homeSupport = Math.round((w.homeSupport || 0) * 100);
  const beforeMembers = squad.map(h => ({ uid: h.uid, level: h.level, exp: h.exp, threshold: expNextThreshold(h) }));

  if (win) {
    state.stats.worldWins += 1;
    gainAffection(squad, w.isBoss ? 3 : 2, w.isBoss ? '首領討伐' : '野外勝場'); // v1206 出戰累積好感度（首領+3、野外+2）
    state.stats.worldKills = (state.stats.worldKills || 0) + w.enemies.filter(e => e.hp <= 0).length;
    const firstClear = !eventBoss && !state.stats.clearedZones[zone.id];
    if (!eventBoss) state.stats.clearedZones[zone.id] = true;
    const loot = {
      win: true, day: state.day, at: Date.now(), // v1176 收穫時間戳，長連打不落後誤讀
      zoneId: eventBoss ? w.eventBossId : zone.id,
      zoneName,
      zoneLevel: eventBoss ? `Lv.${eventBossLevel}` : zone.level,
      target: worldTarget,
      expGain: 0,
      squadCount: squad.length,
      staminaCost,
      homeSupport,
      enemyCount,
      resources: {},
      equipment: [],
      cards: [],
      crystals: [],
      bonuses: [],
      members: []
    };
    const awardResource = (key, amount) => {
      state.resources[key] = (state.resources[key] || 0) + amount;
      loot.resources[key] = (loot.resources[key] || 0) + amount;
    };
    if (firstClear) {
      awardResource('essence', 1);
      awardResource('shard', 2);
      loot.bonuses.push('首次攻略：結晶 1、卡片碎片 2');
      addLog(`首次攻略${zone.name}，額外獲得結晶 1、卡片碎片 2。`);
    }
    const repFavor = eventBoss ? 20 : w.isBoss ? 25 : w.enemies.some(enemy => enemy.elite || enemy.miniBoss) ? 15 : 8;
    const repResult = addZoneReputation(zone.id, repFavor + (firstClear ? 20 : 0));
    const zoneRepBonus = repResult.bonus;
    const globalRepBonus = bestReputationBonus();
    const materialMult = zoneRepBonus.lootMult;
    awardResource('food', Math.round((8 + state.day) * materialMult));
    awardResource('wood', Math.round((6 + state.day) * materialMult));
    awardResource('stone', Math.round((4 + Math.floor(state.day / 2)) * materialMult));
    awardResource('leather', Math.round((2 + Math.floor(state.day / 3)) * materialMult));
    awardResource('dust', Math.round((1 + Math.floor(state.day / 3)) * materialMult));
    awardResource('coin', 12 + state.day * 2); const settleCoinBase = loot.resources.coin || 0;
    Object.entries(zone.loot).forEach(([k, v]) => awardResource(k, Math.round(v * materialMult)));
    loot.reputation = { favor: repResult.favor, level: repResult.level, name: zoneRepBonus.name, lootMult: zoneRepBonus.lootMult, craftDiscount: globalRepBonus.craftDiscount };
    loot.bonuses.push(`區域聲望 ${zoneRepBonus.name} Lv.${repResult.level}：本區素材掉落 ×${zoneRepBonus.lootMult}；配方折扣 ${Math.round(globalRepBonus.craftDiscount * 100)}%（全域最高聲望）`);
    if (repResult.leveledUp) {
      const repMilestoneReward = REPUTATION_LEVEL_REWARDS[repResult.level] || {};
      Object.entries(repMilestoneReward).forEach(([key, value]) => state.resources[key] = (state.resources[key] || 0) + value);
      loot.bonuses.push(`聲望晉級補給：${resourceEntriesText(repMilestoneReward)}`);
    }
    loot.pickupCoin = Number(w.pickupCoin) || 0; loot.pickupExp = Number(w.pickupExp) || 0;
    loot.totalCoin = (loot.resources.coin || 0) + loot.pickupCoin;
    // v1174 結算對齊餘額：結算獎勵＋戰鬥拾取＝本場金幣總額，EXP 同理（拾取 EXP 給隊長）
    addLog(`本場明細：金幣 結算 +${loot.resources.coin||0}／戰鬥拾取 +${loot.pickupCoin}／合計 +${loot.totalCoin}；EXP 結算小隊各 +${worldExpGain(zone, w.isBoss)}／擊殺與拾取見成員明細。家園生產收入另計。`);
    w.pickupCoin = 0; w.pickupExp = 0;
    loot.report = w.combatReport || emptyCombatReport();
    const expGain = worldExpGain(zone, w.isBoss);
    squad.forEach(h => gainExp(h, expGain));
    loot.expGain = expGain;
    // v1175：明細對上總獲得（結算+擊殺+拾取），主角必列
    const memberUids = new Set(squad.map(h => h.uid));
    const hero = playerHero(); if (hero) memberUids.add(hero.uid);
    Object.keys(w.killExpByUid || {}).forEach(u => memberUids.add(Number(u)));
    Object.keys(w.pickupExpByUid || {}).forEach(u => memberUids.add(Number(u)));
    loot.members = [...memberUids].map(uid => state.roster.find(h => h.uid === uid)).filter(Boolean).map(h => {
      const before = beforeMembers.find(m => m.uid === h.uid) || { level: h.level, exp: h.exp, threshold: expNextThreshold(h) };
      const settleExp = squad.some(x => x.uid === h.uid) ? expGain : 0;
      const killExp = Number(w.killExpByUid?.[h.uid]) || 0;
      const pickExp = Number(w.pickupExpByUid?.[h.uid]) || 0;
      return { name: h.name, isPlayer: Boolean(h.isPlayer), level: h.level, beforeLevel: before.level, exp: h.exp,
        settleExp, killExp, pickupExp: pickExp, expGain: settleExp + killExp + pickExp,
        threshold: expNextThreshold(h), leveledUp: h.level > before.level };
    });
    w.killExpByUid = {}; w.pickupExpByUid = {}; w.contribByUid = {}; w.staminaPaid = 0;

    const equipChance = Math.min(0.22 + zone.minLevel * 0.004, 0.35);
    const cardChance = Math.min(0.18 + zone.minLevel * 0.003, 0.3);
    if (Math.random() < equipChance) {
      const template = randomLootTemplate(zone); // v1185 第二章掉裂星套裝
      const eq = makeEquipment(template.id);
      eq.quality = zone.chapter === 2 ? (Math.random() < 0.35 ? 'ultra' : 'holo') : (Math.random() < 0.25 ? 'rare' : 'common');
      state.equipment.push(eq);
      loot.equipment.push(`${eq.name}（${EQUIP_QUALITY[eq.quality].name}）`);
      addLog(`野外戰利品：裝備「${eq.name}」（${EQUIP_QUALITY[eq.quality].name}）。`);
    }
    if (Math.random() < cardChance) {
      const t = SOCKET_POOL[Math.floor(Math.random() * SOCKET_POOL.length)];
      state.socketCards.push({ ...t, uid: state.uid++, level: 1, boundEquip: null });
      loot.cards.push(t.name);
      addLog(`野外戰利品：鑲嵌卡「${t.name}」。`);
    }
    if (w.isBoss) {
      state.stats.bossKills += 1;
      if (FINAL_ZONE_IDS.includes(zone.id)) state.stats.finalBosses[zone.id] = true;
      awardResource('essence', 2);
      awardResource('ore', 1);
      loot.bonuses.push('首領討伐：結晶 2、強化礦石 1');
      const heroSquad = squad.filter(h => h.type === 'hero' || h.isPlayer);
      const dropHero = heroSquad[Math.floor(Math.random() * heroSquad.length)];
      if (dropHero && Math.random() < 0.55) {
        const advanceKey = dropHero.isPlayer ? 'traveler' : dropHero.job;
        state.advancement[advanceKey] = (state.advancement[advanceKey] || 0) + 1;
        loot.crystals.push(`${dropHero.name} 轉職結晶`);
        addLog(`首領掉落 ${dropHero.name} 對應的轉職結晶。`);
      } else if (Math.random() < 0.35) {
        awardResource('essence', 1);
        loot.crystals.push('通用轉職結晶碎片 → 結晶 1');
        addLog('首領掉落通用轉職結晶碎片，已轉化為結晶 1。');
      }
      if (Math.random() < 0.5) {
        const cardTemplate = SOCKET_POOL[Math.floor(Math.random() * SOCKET_POOL.length)];
        state.socketCards.push({ ...cardTemplate, uid: state.uid++, level: 1, boundEquip: null });
        loot.cards.push(`${cardTemplate.name}（首領）`);
        addLog(`首領掉落鑲嵌卡「${cardTemplate.name}」（機率 50%）。`);
      }
      if (Math.random() < 0.5) {
        const template = randomLootTemplate(zone);
        const eq = makeEquipment(template.id);
        eq.quality = zone.chapter === 2 ? 'ultra' : (Math.random() < 0.35 ? 'holo' : 'rare');
        state.equipment.push(eq);
        loot.equipment.push(`${eq.name}（${EQUIP_QUALITY[eq.quality].name}・首領）`);
        addLog(`首領保底裝備「${eq.name}」（${EQUIP_QUALITY[eq.quality].name}）。`);
      }
    }
    loot.firstClear = firstClear;
    loot.bossKill = Boolean(w.isBoss);
    w.lastLoot = loot;
    const lootText = resourceEntriesText(loot.resources);
    clampResources();
    const bossName = w.isBoss ? (zone.boss?.name || zoneName) : '';
    w.report = eventBoss
      ? `遠征小隊擊退活動首領 ${eventBoss.name}，已帶回試戰獎勵。`
      : w.isBoss
        ? `首領討伐成功：擊退 ${bossName}（${zone.bossLevel ? `Lv.${zone.bossLevel}` : zone.level}）！收穫 ${lootText}${loot.bonuses.length ? `｜${loot.bonuses.join('、')}` : ''}`
        : `遠征小隊擊退${zone.name}的野外怪物，已帶回區域材料。`;
    w.cooldown = 5; // v1188 結算後整頓拉長，自動續打不在結算瞬間扣下一場體力
    w.report += ` 整頓中（${w.cooldown} 秒）；之後自動續打下一場野外（體力 -15），不想續打按「撤退回城」或切頁。`;
    addLog(w.isBoss ? `區域首領討伐成功：${zone.name} ${bossName}（${zone.bossLevel ? `Lv.${zone.bossLevel}` : zone.level}），區域收穫 ${lootText}，小隊 EXP +${expGain}。` : `大世界遭遇戰勝利：${zoneName}，區域收穫 ${lootText}，小隊 EXP +${expGain}。`);
  } else {
    state.stats.worldDefeats += 1;
    w.defenders.filter(d => d.dead).forEach(d => {
      const hero = heroById(d.uid);
      if (hero) { if (hero.assignment !== 'idle') hero.prevAssignment = hero.assignment; hero.injured = true; hero.assignment = 'idle'; }
    });
    worldDefenders().forEach(h => { h.assignment = 'idle'; });
    w.lastLoot = {
      win: false, day: state.day, at: Date.now(), report: w.combatReport || emptyCombatReport(), // v1193 敗退也要刷新戰報紀錄
      zoneId: eventBoss ? w.eventBossId : zone.id,
      zoneName,
      zoneLevel: eventBoss ? `Lv.${eventBossLevel}` : zone.level,
      target: worldTarget,
      staminaCost,
      homeSupport,
      enemyCount,
      injured: w.defenders.filter(d => d.dead).length,
      members: squad.map(h => {
        const defender = w.defenders.find(d => d.uid === h.uid);
        return { name: h.name, level: h.level, exp: h.exp, threshold: expNextThreshold(h), dead: Boolean(defender?.dead) };
      })
    };
    w.report = w.isBoss
      ? `首領戰失利：${zone.boss?.name || zoneName}（${zone.bossLevel ? `Lv.${zone.bossLevel}` : zone.level}）仍據守 ${zone.name}，小隊撤回家園休養。`
      : '遠征小隊撤退，受傷角色需要治療。';
    w.cooldown = 3;
    addLog(w.isBoss ? `區域首領討伐失敗：${zone.name} ${zone.boss?.name || zoneName} 未擊破，小隊撤回家園。` : '大世界遭遇戰失敗，小隊撤回家園休養。');
  }

  w.active = false;
  w.mode = 'idle';
  w.targetEid = null;
  w.approaching = false;
  w.isBoss = false;
  w.homeSupport = 0;
  w.eventBossId = null;
  w.eventBossName = null;
  w.lootPending = false;
  w.lootDrops = [];
  w.lootAt = 0;
  w.defenders = [];
  w.enemies = [];
  state.roster.forEach(h => { h.worldSkillCooldown = 0; });
  // 實機量測：一場首領戰 renderer RSS 從 437MB 漲到 1.5GB，第二場直接 3.0GB（VM 只有 4GB），
  // 第三場就被 OOM 砍掉。戰鬥畫布的內部快取不會隨 GC 回收，最快解法是「打完就換一個乾淨的
  // iframe」——舊 document 連同 canvas 一起丟掉，下一場從零開始。
  trimLongRunState(); // v1176 每場結算裁切累積，長連打不崩
  const trimGain = trimLongRunState.lastGain || { coin: 0, shard: 0 };
  if (win && w.lastLoot && (trimGain.coin || trimGain.shard)) { // v1178 背包裁切換幣/碎片計入結算合計與明細
    w.lastLoot.trimCoin = trimGain.coin; w.lastLoot.trimShard = trimGain.shard;
    w.lastLoot.totalCoin = (Number(w.lastLoot.totalCoin) || 0) + trimGain.coin;
    if (trimGain.coin) w.lastLoot.bonuses.push(`背包整理換金幣 +${trimGain.coin}`);
    if (trimGain.shard) w.lastLoot.bonuses.push(`背包整理換卡片碎片 +${trimGain.shard}`);
    addLog(`本場金幣含背包整理 +${trimGain.coin}，合計 +${w.lastLoot.totalCoin}（與餘額漲幅一致）。`);
  }
  recycleBattleFrame('roBattleIframe');
  checkMainEnding();
}

function recycleBattleFrame(id) {
  const frame = document.getElementById(id);
  if (!frame || !frame.parentNode) return;
  const src = frame.getAttribute('src') || '';
  if (!src || src === 'about:blank') return;
  const fresh = frame.cloneNode(false);
  fresh.setAttribute('src', 'about:blank');
  frame.parentNode.replaceChild(fresh, frame);
  setTimeout(() => {
    const now = document.getElementById(id);
    if (now) now.setAttribute('src', src);
  }, 150);
}

function addLog(text) {
  // v1195 品質收尾：紀錄改純文字標籤，emoji 一律剝除（重點短句保留）
  text = String(text ?? '').replace(/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{2B00}-\u{2BFF}\u{FE0F}\u{200D}]/gu, '').replace(/\s{2,}/g, ' ').trim();
  if (!text || state.log[0] === text) return; // v1168 同一句紀錄不重複寫兩次
  state.log.unshift(text);
  state.log = state.log.slice(0, 30);
}
function toastNotice(text){ try{ let el=document.getElementById('toastNotice'); if(!el){ el=document.createElement('div'); el.id='toastNotice'; el.style.cssText='position:fixed;top:12px;left:50%;transform:translateX(-50%);z-index:2100;background:#17351f;color:#eaf6ff;border:1px solid #7de3ff;padding:10px 16px;border-radius:12px;font-size:15px;max-width:92vw;text-align:center;'; document.body.appendChild(el); } el.textContent=text; el.style.display='block'; clearTimeout(el._t); el._t=setTimeout(()=>{ el.style.display='none'; },6000); }catch(e){} } // v1173 非 modal 提示，不蓋掉系統選單
function visibleNotice(title, body, actionHtml = '') {
  addLog(body);
  openModal(`<h2>${title}</h2><p>${body}</p><div class="unit-actions">${actionHtml}<button class="primary" data-close>知道了</button></div>`);
  render();
}
function expeditionBlocker(actionName) {
  if (state.world.mode === 'idle' && !worldDefenders().length) return false;
  visibleNotice('遠征進行中', `請先召回遠征隊，才能${actionName}。`,
    state.world.mode === 'idle' ? '<button data-action="recall-expedition">召回遠征隊</button>' : '');
  return true;
}

function processedTier(level) {
  return level >= 2 ? level - 1 : 0;
}

function processedCost(level, keys) {
  const tier = processedTier(level);
  if (!tier) return {};
  return Object.fromEntries(keys.map(key => [key, tier]));
}

// v1208 建築/倉庫後期盤點：升級成本線性（生產木18/石12/鐵4×等級、加工材等級-1、Lv6起礦石回流），倉庫上限120+放置等級×80、金幣不設上限
function buildingUpgradeCost(id, level) {
  return {
    wood: 18 * level,
    stone: 12 * level,
    iron: 4 * level,
    ...processedCost(level, ['plank', 'stoneblock']),
    ...(level >= 6 ? { ore: level - 5, coin: 400 * (level - 5) * (level - 5) } : {}) // v1189 材料回流、v1217 高階建築金幣消耗（Lv6起，Lv9→10為6400金）
  };
}

function defenseUpgradeCost(type, level) {
  return {
    wall: { stone: 20 * level, iron: 8 * level, ...processedCost(level, ['stoneblock']), ...(level >= 6 ? { coin: 400 * (level - 5) * (level - 5) } : {}) },
    tower: { wood: 20 * level, stone: 10 * level, iron: 4 * level, leather: 2 * level, ...processedCost(level, ['plank']), ...(level >= 6 ? { coin: 400 * (level - 5) * (level - 5) } : {}) },
    barracks: { iron: 10 * level, coin: 20 * level + (level >= 6 ? 400 * (level - 5) * (level - 5) : 0), ...(level >= 6 ? { shard: level - 5 } : {}) }
  }[type] || {};
}

function facilityUpgradeCost(type, level) {
  return {
    warehouse: { wood: 15 * level, stone: 10 * level, coin: 20 * level + (level >= 6 ? 400 * (level - 5) * (level - 5) : 0), ...processedCost(level, ['plank', 'stoneblock']) },
    trap: { wood: 12 * level, iron: 6 * level, leather: 2 * level, scrap: 2 * level, ...processedCost(level, ['plank']), ...(level >= 6 ? { coin: 400 * (level - 5) * (level - 5) } : {}) }
  }[type] || {};
}

function homeUpgradeState(def) {
  const b = homeBuildingState(def.id);
  const level = b?.level || 1;
  let cost = {};
  let locked = false;
  if (def.kind === 'production') cost = buildingUpgradeCost(def.id, level);
  else if (def.kind === 'defense') cost = defenseUpgradeCost(def.id, level);
  else {
    cost = facilityUpgradeCost(def.id, level);
    locked = def.id === 'trap' && !isUnlocked('trap');
  }
  const resource = resourceCostState(cost);
  // v875：未放置的建設（生產／城防／倉庫陷阱）升級一律沒有意義：加成全部只在放置後生效。
  // 實玩第 6 天就是「一鍵升級」把木材石頭鐵燒在一座根本不在空地圖上的農田。
  const unplaced = !b?.plot;
  return {
    cost,
    resource,
    locked,
    unplaced,
    disabled: locked || unplaced || !resource.enough,
    hint: locked ? '尚未解鎖' : unplaced ? '先放上空地' : resource.hint
  };
}

function homeUpgradePreview(def) {
  const b = homeBuildingState(def.id);
  const level = b?.level || 1;
  const next = level + 1;
  if (def.kind === 'production') {
    const bd = BUILDINGS[def.id];
    const hero = heroById(b?.worker);
    const prod = hero ? productionOf(hero, bd.resource) : 0;
    const estimate = lv => prod > 0
      ? Math.max(1, Math.round((bd.base + lv) * 0.35 + prod * (1 + lv * 0.12)))
      : Math.max(1, Math.round(bd.base * 0.15));
    const current = estimate(level);
    const nextValue = estimate(next);
    return {
      level,
      next,
      current,
      nextValue,
      text: `產量約 ${resourceText(bd.resource, current)} → ${resourceText(bd.resource, nextValue)}/tick（漲幅 +${current ? Math.round((nextValue / current - 1) * 100) : 0}%）；等級加成 ${level * 12}% → ${next * 12}%`
    };
  }
  if (def.id === 'wall') {
    const current = b.maxHp;
    const nextValue = current + 40;
    return { level, next, current, nextValue, text: `城牆耐久 ${current} → ${nextValue}（+40，漲幅 +${Math.round(40 / current * 100)}%）；防線吸收同步提升` };
  }
  if (def.id === 'tower') {
    const current = b.power;
    const nextValue = current + 8;
    return { level, next, current, nextValue, text: `塔戰力 ${current} → ${nextValue}（+8，漲幅 +${Math.round(8 / current * 100)}%，配置後生效）` };
  }
  if (def.id === 'barracks') {
    const current = fieldCap();
    const nextValue = 3 + next * 2;
    // 上場人數是 max(兵營 3+等級×2, 新手福利 8)：兵營 2 級時還是 8，寫「8 → 8」玩家會以為升級沒用。
    const effectiveNext = Math.max(current, nextValue);
    const unlockLevel = Math.floor((current - 3) / 2) + 1;
    const equalNote = effectiveNext === current ? `（新手福利已經給到 ${current}，上場人數要等兵營升到 ${unlockLevel} 級才會再增加）` : '';
    const bonus = (level - 1) * 5;
    const nextBonus = level * 5;
    return { level, next, current, nextValue: effectiveNext, text: `上場 ${current} → ${effectiveNext} 人（名冊 ${rosterCap()} → ${archiveSlotBonus() + effectiveNext} 格）${equalNote}；英雄戰力 +${bonus}% → +${nextBonus}%` };
  }
  if (def.id === 'warehouse') {
    const placed = Boolean(b.plot);
    const base = resourceCapBase(); // v1221 基礎上限120＋付費擴充×60
    const current = placed ? base + level * 80 : base;
    const nextValue = placed ? base + next * 80 : base;
    const text = placed ? `資源上限 ${current} → ${nextValue}（+80，漲幅 +${Math.round(80 / current * 100)}%）` : `放置後資源上限 ${base + next * 80}（目前基礎上限 ${base}）`;
    return { level, next, current, nextValue, text };
  }
  const current = level * 8;
  const nextValue = next * 8;
  return { level, next, current, nextValue, text: `陷阱傷害 ${current} → ${nextValue}（+8，漲幅 +${Math.round(8 / current * 100)}%）` };
}

function upgradeBuilding(id) {
  const b = state.buildings[id];
  // v875：實玩第 6 天，五座生產建築全部還 plot=null（從沒放上空地），
  // 但卡片上照樣有「升級」與 Lv.1，按下去就把木材石頭鐵燒在「地圖上不存在的農田」。
  // 沒放置的建築不生產任何東西，升級應該是「先放上去」而不是收費。
  if (!b.plot) {
    addLog(`${BUILDINGS[id].name}還沒有放上空地：先點空地放置，升級才有意義（未放置不產出、也不該吃升級費用）。`);
    render();
    return;
  }
  const cost = buildingUpgradeCost(id, b.level);
  if (!payCost(cost)) return;
  b.level += 1;
  addLog(`${BUILDINGS[id].name} 升到 ${b.level} 級。`);
  afterChange();
}

// v875：實玩第 6 天發現的真缺口。玩家從第 1 天打到第 6 天，五座生產建築 plot 全是 null，
// 首頁卻顯示「生產建築 Lv.1 …」＋「⬆️ 一鍵升級 5 級」，家園任務「第一筆生產」也永遠卡著。
// 新手要自己「點空地 → 選農田 → 指派工人」重複五次才會開始生產，實務上沒人這樣做。
// 這裡給一顆「一鍵鋪設生產建築」：按材料依序放到空格，再把待命同伴派去上班。
function productionIdList() {
  return Object.keys(BUILDINGS).filter(id => state.buildings[id]);
}
function unplacedProductionIds() {
  return productionIdList().filter(id => !state.buildings[id].plot);
}
function freePlotIds() {
  return PLOT_IDS.filter(plot => !buildingAtPlot(plot));
}
function productionPlaceSetCost(ids) {
  const spend = {};
  ids.forEach(id => Object.entries(PLOT_BUILD_COSTS[id] || {}).forEach(([key, value]) => {
    spend[key] = (spend[key] || 0) + value;
  }));
  return spend;
}
function placeProductionSet() {
  const todo = unplacedProductionIds();
  if (!todo.length) {
    addLog('五座生產建築都已經在空地上了。');
    return afterChange();
  }
  if (!freePlotIds().length) {
    addLog('沒有空地了：先搬走或改建其他建設，才鋪得下生產建築。');
    return afterChange();
  }
  const placed = [];
  const short = [];
  const spend = {};
  todo.forEach(id => {
    const plot = freePlotIds()[0];
    if (!plot) { short.push(id); return; }
    const cost = PLOT_BUILD_COSTS[id] || {};
    const enough = Object.entries(cost).every(([key, value]) => (state.resources[key] || 0) >= value);
    if (!enough) { short.push(id); return; }
    Object.entries(cost).forEach(([key, value]) => {
      state.resources[key] -= value;
      spend[key] = (spend[key] || 0) + value;
    });
    state.buildings[id].plot = plot;
    placed.push(id);
  });
  // 鋪好就順手派人：對口家園人手的產量是戰鬥型的數倍，不派等於只拿基礎值。
  const idle = state.roster.filter(h => !h.injured && !h.isPlayer && h.assignment === 'idle');
  const staffed = [];
  placed.forEach(id => {
    if (!idle.length) return;
    idle.sort((a, b) => (productionFitScore(b, id) - productionFitScore(a, id)) || (a.level - b.level));
    const pick = idle.shift();
    assignHero(pick.uid, id, id);
    staffed.push(`${pick.name}→${BUILDINGS[id].name}`);
  });
  const names = placed.map(id => BUILDINGS[id].name).join('、');
  addLog(placed.length
    ? `一鍵鋪設生產建築 ${placed.length} 座：${names}（花費 ${resourceEntriesText(spend)}）。`
      + (staffed.length ? ` 已派 ${staffed.length} 位同伴上班：${staffed.join('、')}。` : ' 目前沒有待命同伴可以上班，記得到同伴名單派工。')
    : '一鍵鋪設失敗：材料不足，連最便宜的一座都放不下。');
  if (short.length) {
    addLog(`還有 ${short.length} 座沒鋪（${short.map(id => BUILDINGS[id].name).join('、')}）：缺 ${resourceEntriesText(productionPlaceSetCost(short))}。`);
  }
  afterChange();
  refreshRelatedModal();
}

// v800：D155 五座生產建築全部還是 Lv1（農田／伐木場／石礦場／鐵礦坑／工藝坊），
// 玩家只有「點開建築 → 升級」一條路，五座就是五次開關彈窗。給一顆貪婪式一鍵升級：
// 每次挑「目前等級最低且付得起」的生產建築升一級，最多 maxSteps 級，避免一次點掉全部資源。
function productionBuildingIds() {
  return Object.keys(BUILDINGS).filter(id => state.buildings[id]);
}
function buildingBatchPlan(maxSteps = 8) {
  const levels = {};
  // v875：一鍵升級只算「真的放上空地」的生產建築。未放置的升了也不產出，
  // 實玩第 6 天就是這樣被吃掉木材 90／石頭 60／鐵 20 而產量仍是 0。
  productionBuildingIds().forEach(id => { if (state.buildings[id].plot) levels[id] = state.buildings[id].level; });
  const pool = { ...state.resources };
  const steps = [];
  const levelIds = () => Object.keys(levels);
  for (let i = 0; i < maxSteps; i += 1) {
    const candidates = levelIds()
      .filter(id => levels[id] < 30)
      .sort((a, b) => levels[a] - levels[b] || a.localeCompare(b));
    let picked = null;
    for (const id of candidates) {
      const cost = buildingUpgradeCost(id, levels[id]);
      if (Object.entries(cost).every(([k, v]) => (pool[k] || 0) >= v)) { picked = { id, cost }; break; }
    }
    if (!picked) break;
    Object.entries(picked.cost).forEach(([k, v]) => { pool[k] -= v; });
    steps.push({ id: picked.id, from: levels[picked.id], to: levels[picked.id] + 1 });
    levels[picked.id] += 1;
  }
  const spend = {};
  steps.forEach(step => {
    Object.entries(buildingUpgradeCost(step.id, step.from)).forEach(([k, v]) => { spend[k] = (spend[k] || 0) + v; });
  });
  return { steps, spend };
}
function upgradeAllBuildings() {
  const plan = buildingBatchPlan();
  if (!plan.steps.length) {
    // v875：全部生產建築都還沒放上空地時，原本只寫「資源不夠升」，
    // 玩家會一直去打怪存木材，卻不知道真正卡住的是「根本沒有建築在生產」。
    if (unplacedProductionIds().length === productionIdList().length) {
      addLog('一鍵升級：目前沒有任何生產建築在空地上（未放置不產出）。先按「一鍵鋪設生產建築」把它們放上去。');
    } else {
      addLog('一鍵升級：目前資源不夠升任何已放置的生產建築（每一級要木材 18×等級、石頭 12×等級、鐵 4×等級）。');
    }
    render();
    return;
  }
  plan.steps.forEach(step => {
    const b = state.buildings[step.id];
    Object.entries(buildingUpgradeCost(step.id, b.level)).forEach(([k, v]) => { state.resources[k] -= v; });
    b.level += 1;
  });
  const summary = plan.steps.map(step => `${BUILDINGS[step.id].name} Lv${step.from}→${step.to}`).join('、');
  addLog(`一鍵升級 ${plan.steps.length} 級：${summary}（花費 ${resourceEntriesText(plan.spend)}）。`);
  afterChange();
  refreshRelatedModal();
}

function upgradeDefense(type) {
  const d = state.defense[type];
  // v875：未放上空地的城防（城牆／箭塔／兵營）升級拿不到任何加成，先擋掉避免白花材料。
  if (!d.plot) {
    addLog(`${HOME_BUILDING_DEFS.find(x => x.id === type)?.name || '這座城防'}還沒有放上空地：先點空地放置，升級才會生效。`);
    render();
    return;
  }
  const cost = defenseUpgradeCost(type, d.level);
  if (!payCost(cost)) return;
  const capBefore = type === 'barracks' ? rosterCap() : 0;
  d.level += 1;
  if (type === 'wall') { d.maxHp += 40; d.hp += 40; }
  if (type === 'tower') d.power += 8;
  if (type !== 'barracks') addLog(`${type === 'wall' ? '城牆' : '箭塔'}升到 ${d.level} 級。`);
  if (type === 'barracks') {
    const capNow = rosterCap();
    // 名額沒真的變大時，不要寫「提升到 8 名」（玩家花了鐵礦卻覺得沒反應，會以為是 bug）。
    if (capNow > capBefore) {
      addLog(`兵營擴編：同伴名額提升到 ${capNow} 名（英雄戰力 +${(d.level - 1) * 5}%）。`);
      if (Array.isArray(state.reserveRoster) && state.reserveRoster.length) recallReserve();
    } else {
      const unlockLevel = Math.floor((capNow - 3) / 2) + 1;
      addLog(`兵營升到 ${d.level} 級：名額仍是 ${capNow} 名（新手福利已經先給 ${capNow}，要升到 ${unlockLevel} 級才會再增加名額）；英雄戰力 +${(d.level - 1) * 5}%。`);
    }
  }
  // 只 afterChange() 時，開著的建築詳情還寫「耐久 120/120、120→160」，玩家
  // 看不出升級到底有沒有成功（要關掉再開才更新）。升級完直接重繪這個視窗。
  afterChange();
  refreshRelatedModal();
}

function upgradeFacility(type) {
  const facility = state.facilities[type];
  if (type === 'trap' && !isUnlocked('trap')) { addLog('守住第 1 晚後，才能升級守備陷阱。'); render(); return; }
  // v875：倉庫／陷阱未放上空地時，升級不會提高任何上限或傷害（放置後才生效）。
  if (!facility.plot) {
    addLog(`${type === 'warehouse' ? '倉庫' : '守備陷阱'}還沒有放上空地：先點空地放置，升級才會生效。`);
    render();
    return;
  }
  const cost = facilityUpgradeCost(type, facility.level);
  if (!payCost(cost)) return;
  facility.level += 1;
  addLog(type === 'warehouse' ? `倉庫升到 ${facility.level} 級，資源上限提高。` : `陷阱升到 ${facility.level} 級，開場傷害提高。`);
  afterChange();
  refreshRelatedModal();
}

function spendStamina(amount, reason) {
  if (state.stamina < amount) { addLog(`體力不足：${reason}需要 ${amount} 體力。`); render(); return false; }
  state.stamina -= amount;
  return true;
}

function payCost(cost) {
  for (const [k, v] of Object.entries(cost)) {
    if ((state.resources[k] || 0) < v) { addLog(`資源不足：需要 ${RESOURCE_LABELS[k]} ${v}。`); render(); return false; }
  }
  Object.entries(cost).forEach(([k, v]) => state.resources[k] -= v);
  return true;
}

const OUTPOST_RESOURCE_PRIORITY = ['food', 'wood', 'stone', 'iron', 'leather', 'dust'];

function zoneOutpostResource(zone) {
  if (!zone || FINAL_ZONE_IDS.includes(zone.id)) return null;
  return OUTPOST_RESOURCE_PRIORITY.find(key => Number(zone.loot?.[key]) > 0) || 'food';
}

function outpostRecord(zoneId) {
  if (!state.outposts[zoneId]) state.outposts[zoneId] = { worker: null, level: 1 };
  return state.outposts[zoneId];
}

function outpostLevel(record) {
  const raw = Number(record?.level);
  return Math.max(1, Math.min(MAX_OUTPOST_LEVEL, Number.isFinite(raw) && raw >= 1 ? Math.floor(raw) : 1));
}

function outpostProduction(zone, record, hero) {
  const resource = zoneOutpostResource(zone);
  if (!resource || !hero || hero.assignment !== 'outpost' || hero.injured) return 0;
  const level = outpostLevel(record);
  return Math.max(1, productionOf(hero, resource) + 1 + (level - 1));
}

function outpostUpgradeCost(zone, level) {
  return {
    wood: 8 * level,
    stone: 6 * level,
    leather: 2 * level,
    ...processedCost(level, ['plank'])
  };
}

function outpostUnlocked(zone) {
  return Boolean(zone && !FINAL_ZONE_IDS.includes(zone.id) && state.stats.clearedZones?.[zone.id]);
}

function outpostZoneOfHero(hero) {
  const entry = Object.entries(state.outposts || {}).find(([, record]) => Number(record.worker) === Number(hero?.uid));
  return entry ? entry[0] : null;
}

function outpostState(zone) {
  const resource = zoneOutpostResource(zone);
  if (!resource) return { unlocked: false, resource: null, worker: null, hero: null, level: 1, amount: 0, nextAmount: 0, available: [], maxed: true };
  const record = state.outposts[zone.id];
  const level = outpostLevel(record);
  const hero = record?.worker == null ? null : heroById(record.worker);
  const validWorker = hero && hero.assignment === 'outpost' && !hero.injured ? hero : null;
  const amount = outpostProduction(zone, record, validWorker);
  const nextRecord = { ...record, level: Math.min(MAX_OUTPOST_LEVEL, level + 1) };
  const nextAmount = validWorker ? outpostProduction(zone, nextRecord, validWorker) : 0;
  const available = state.roster.filter(h => !h.injured && (h.assignment === 'idle' || h.uid === validWorker?.uid));
  return { unlocked: outpostUnlocked(zone), resource, worker: record?.worker ?? null, level, hero: validWorker, amount, nextAmount, available, maxed: level >= MAX_OUTPOST_LEVEL };
}

function outpostUpgradeState(zone) {
  const preview = outpostState(zone);
  if (!preview.resource || preview.maxed) return { ...preview, cost: {}, resource: { enough: true, missing: [], hint: '已達最高等級' }, disabled: true, hint: '已達最高等級' };
  const record = state.outposts[zone.id];
  const cost = outpostUpgradeCost(zone, preview.level);
  const resource = resourceCostState(cost);
  const disabled = !record?.worker || !resource.enough;
  return { ...preview, cost, resource, disabled, hint: record?.worker == null ? '先指派同伴佔領採集點' : resource.hint };
}

function upgradeOutpost(zoneId) {
  const zone = zoneById(zoneId);
  if (!outpostUnlocked(zone) || !zoneOutpostResource(zone)) {
    addLog('該區域尚未開放為常駐資源採集點。');
    return afterChange();
  }
  const record = state.outposts[zoneId];
  if (!record?.worker) {
    addLog('先指派同伴佔領採集點，再升級駐點設施。');
    return afterChange();
  }
  const upgrade = outpostUpgradeState(zone);
  if (upgrade.maxed || !upgrade.resource.enough) return;
  if (!payCost(upgrade.cost)) return;
  record.level = Math.min(MAX_OUTPOST_LEVEL, upgrade.level + 1);
  addLog(`${zone.name} 採集點升級至 Lv.${record.level}，駐點產量提升。`);
  afterChange();
}

function detachHeroFromOutposts(heroUid) {
  Object.entries(state.outposts || {}).forEach(([, record]) => {
    if (Number(record.worker) === Number(heroUid)) record.worker = null;
  });
}

function assignOutpost(zoneId, heroId) {
  const zone = zoneById(zoneId);
  if (!outpostUnlocked(zone) || !zoneOutpostResource(zone)) {
    addLog('該區域尚未開放為常駐資源採集點。');
    return afterChange();
  }
  if (!heroId) return releaseOutpost(zone.id);
  const hero = heroById(heroId);
  if (!hero || hero.injured) {
    addLog('目前沒有可派駐採集點的同伴。');
    return afterChange();
  }
  detachHeroFromOutposts(hero.uid);
  Object.entries(state.buildings).forEach(([, building]) => {
    if (Number(building.worker) === Number(hero.uid)) building.worker = null;
  });
  const record = outpostRecord(zone.id);
  record.worker = hero.uid;
  hero.assignment = 'outpost';
  addLog(`${hero.name} 已佔領 ${zone.name} 的資源採集點。`);
  afterChange();
}

function releaseOutpost(zoneId) {
  const zone = zoneById(zoneId);
  const record = state.outposts[zoneId];
  const hero = record?.worker == null ? null : heroById(record.worker);
  if (hero && hero.assignment === 'outpost') hero.assignment = 'idle';
  if (record) record.worker = null;
  addLog(`${zone.name} 的採集點已開放新的駐點者。`);
  afterChange();
}

function assignHero(heroId, assignment, buildingId) {
  const hero = heroById(heroId);
  if (!hero) return;
  if (hero.injured) {
    // 以前受傷角色按「駐守防守」完全沒反應也沒說明，玩家會以為按鈕壞了。
    addLog(`${hero.name} 目前受傷，先按「休息」（免費休養）或「治療」恢復後才能指派。`);
    render();
    return;
  }
  detachHeroFromOutposts(hero.uid);
  if (assignment === 'world' && !canJoinWorld(hero)) {
    const cap = worldCompanionCap();
    // 這裡原本把「同伴上限」當成轉職階段去查標籤，未轉職時會顯示成「一轉」，容易誤導。
    addLog(`大世界隨隊同伴上限 ${cap} 名（目前 ${protagonistStageLabel(protagonistStage())}）；提升轉職階段後才能再帶同伴。`);
    render();
    return;
  }
  Object.entries(state.buildings).forEach(([id, b]) => { if (b.worker === hero.uid) b.worker = null; });
  // v1189 分隊借人：遠征隊被借去駐守時標記，遠征加成打折（畫面明示）
  state.home = state.home || { damaged: {}, borrowed: {}, prodPenaltyDay: 0, layoutClaimDay: 0 };
  if (hero.assignment === 'world' && assignment === 'defense') state.home.borrowed[hero.uid] = state.day;
  else if (assignment !== 'defense') delete state.home.borrowed[hero.uid];
  hero.assignment = assignment; hero.prevAssignment = null;
  if (assignment === 'defense' || assignment === 'world') hero.position = hero.position || defaultPosition(hero.job);
  if (buildingId) {
    state.buildings[buildingId].worker = hero.uid;
    // 里程碑要「達成過就算」，否則把工人調去守城會讓第一筆生產退回未達成，後面的引導全部卡住。
    // 注意：BUILDINGS 這個 map 沒有 kind 欄位（kind 在 PRODUCTION_BUILDINGS 那個陣列的元素上），
    // 所以原本的 `BUILDINGS[id].kind === 'production'` 永遠 false，producedOnce 從沒被寫過。
    // 生產建築都帶 resource，改用這個判斷。
    if (BUILDINGS[buildingId] && BUILDINGS[buildingId].resource) {
      state.stats.producedOnce = Math.max(1, Number(state.stats.producedOnce) || 0);
    }
  }
  afterChange();
  refreshRelatedModal(); // v1168 指派後同伴卡片即時更新
}

function protagonistHero() {
  return state.roster.find(h => h.isPlayer) || null;
}

function protagonistStage() {
  return protagonistHero()?.advanceStage || 0;
}

function protagonistStageLabel(stage) {
  return ['未轉職', '一轉', '二轉', '三轉', '四轉', '限定'][stage] || `第 ${stage} 轉`; // v1176 四轉已實作，清規劃中殘留
}

function finalBossDefeatCount() {
  return FINAL_ZONE_IDS.filter(id => state.stats.finalBosses?.[id]).length;
}

function regularZoneCount() {
  return WORLD_ZONES.filter(zone => !FINAL_ZONE_IDS.includes(zone.id) && zone.chapter !== 2).length; // v1185 一般19與第二章8分開計
}

function openMainEndingModal() {
  openModal(`<h2>結局：星界重綻</h2>
    <p class="muted">日蝕神凰・曜燼與天淵玄鯤・無垠先後陷落，吞噬世界的失衡裂縫終於收攏。Prism 之光重新落入晨星城，家園燈火再度點亮，倖存者終於可以在安定的星空下重整隊伍。</p>
    <p>最終討伐獎勵：結晶 5、強化礦石 5、卡片碎片 10、金幣 50。</p>
    <p class="muted">結局已記錄。第二章「裂星彼岸」已開啟：裂隙未全關，先往裂星渡口（Lv.95–100）遠征；等級上限 Lv.150，裝備與星紋覺醒跟上新區。</p>
    <div class="unit-actions"><button data-close>繼續冒險</button></div>`);
}

function checkMainEnding() {
  if (state.endingDone || finalBossDefeatCount() < FINAL_ZONE_IDS.length) return;
  state.endingDone = true;
  state.resources.essence = (state.resources.essence || 0) + 5;
  state.resources.ore = (state.resources.ore || 0) + 5;
  state.resources.shard = (state.resources.shard || 0) + 10;
  state.resources.coin = (state.resources.coin || 0) + 50;
  clampResources();
  addLog('主線結局達成：兩名滅世級首領已討伐，星界恢復平衡。');
  saveState();
  render();
  openMainEndingModal();
}

function worldCompanionCap() {
  const hasStarterWorldCompanion = state.roster.some(hero => hero.starter && !hero.isPlayer);
  // v859：原本新手 cap=1（只能帶 1 名同伴），但出征名單允許選到 4 人，
  // 而且存檔載入時會把超額的人 assignment 砍回 idle —— 玩家下次開遊戲發現隊友消失。
  // 三處必須同一個數字：這裡的 cap、party-draft-toggle 的上限、存檔載入的 worldCap。
  return Math.max(3, protagonistStage() + (hasStarterWorldCompanion ? 1 : 0));
}

function worldCompanions() {
  return state.roster.filter(hero => hero.assignment === 'world' && !hero.isPlayer);
}

function canJoinWorld(hero) {
  if (!hero || hero.isPlayer || hero.assignment === 'world') return true;
  return worldCompanions().length < worldCompanionCap();
}

function jobUnlocked(job) {
  return (job.unlockStage || 0) <= protagonistStage();
}

function availableRecruitJobs() {
  return JOBS.filter(j => (j.type === 'npc' || j.pool === 'special' || j.pool === 'ultra-recruit') && j.pool !== 'reward-only' && j.pool !== 'ultra-future' && j.pool !== 'ultra-limited' && jobUnlocked(j));
}

function homePoolPreviewJobs() {
  const rarityOrder = { common: 0, rare: 1, holo: 2, ultra: 3, secret: 4, eventEpic: 5, mythic: 6 };
  return JOBS
    .filter(j => (j.type === 'npc' || j.pool === 'special' || j.pool === 'ultra-recruit') && j.pool !== 'reward-only' && j.pool !== 'ultra-future' && j.pool !== 'ultra-limited')
    .map((job, index) => ({ job, index }))
    .sort((a, b) => {
      const rarityA = rarityOrder[a.job.tierRarity || a.job.rarity || 'common'] ?? 9;
      const rarityB = rarityOrder[b.job.tierRarity || b.job.rarity || 'common'] ?? 9;
      return rarityA - rarityB || (a.job.unlockStage || 0) - (b.job.unlockStage || 0) || a.index - b.index;
    })
    .map(entry => entry.job);
}

function recruitJobWeight(job) {
  const currentStage = protagonistStage();
  const unlockStage = job.unlockStage || 0;
  const stageFactor = [1, 0.65, 0.45, 0.25][unlockStage] || 0.25;
  const rarityFactor = job.tierRarity === 'holo' ? 0.7 : job.tierRarity === 'rare' ? 0.75 : 1;
  const promotionRamp = job.tierRarity === 'common'
    ? Math.max(0.72, 1 - currentStage * 0.08)
    : Math.min(1.15, 1 + Math.max(0, currentStage - unlockStage) * 0.12);
  if (typeof job.poolWeight === 'number') return Math.max(1, Math.round(job.poolWeight * stageFactor * rarityFactor * promotionRamp));
  if (job.tierRarity && RARITIES[job.tierRarity]) return Math.max(1, Math.round(RARITIES[job.tierRarity].weight * stageFactor * rarityFactor * promotionRamp));
  return Math.max(1, Math.round(100 * stageFactor * rarityFactor * promotionRamp));
}

function weightedRecruitJob(pool) {
  const total = pool.reduce((sum, job) => sum + recruitJobWeight(job), 0);
  let roll = Math.random() * total;
  for (const job of pool) {
    roll -= recruitJobWeight(job);
    if (roll < 0) return job;
  }
  return pool[pool.length - 1];
}

let pendingRecruit = null;
let ritualAudio = null;

function ritualSound(kind, rarityId) {
  try {
    if (state.settings?.soundMuted) return;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    if (window.navigator?.userActivation && !window.navigator.userActivation.hasBeenActive) return;
    ritualAudio = ritualAudio || new AudioCtx();
    const ctx = ritualAudio;
    if (ctx.state === 'suspended') void ctx.resume();
    const now = ctx.currentTime;
    const master = ctx.createGain();
    master.gain.value = kind === 'reveal' ? 0.1 : 0.07;
    master.connect(ctx.destination);
    const tone = (freq, delay, duration, wave = 'triangle', level = 1) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = wave;
      osc.frequency.setValueAtTime(freq, now + delay);
      gain.gain.setValueAtTime(0.0001, now + delay);
      gain.gain.exponentialRampToValueAtTime(level, now + delay + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + delay + duration);
      osc.connect(gain).connect(master);
      osc.start(now + delay);
      osc.stop(now + delay + duration + 0.05);
    };
    if (kind === 'ready') {
      tone(120, 0, 0.46, 'sine', 0.5);
      tone(240, 0, 0.28, 'sine', 0.7);
      tone(480, 0.12, 0.32, 'triangle', 0.65);
      tone(640, 0.18, 0.3, 'sine', 0.32);
    } else if (kind === 'tear') {
      tone(72, 0, 0.26, 'sine', 0.8);
      const length = Math.floor(ctx.sampleRate * 0.18);
      const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
      const noise = ctx.createBufferSource();
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();
      noise.buffer = buffer;
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(1100, now);
      filter.frequency.exponentialRampToValueAtTime(360, now + 0.18);
      gain.gain.setValueAtTime(0.8, now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.18);
      noise.connect(filter).connect(gain).connect(master);
      noise.start(now);
    } else {
      const chords = {
        common: [392],
        rare: [392, 494],
        holo: [523, 659, 784],
        ultra: [523, 659, 784, 988],
        secret: [523, 659, 784, 1047],
        eventEpic: [659, 784, 988, 1175]
      };
      (chords[rarityId] || chords.rare).forEach((freq, i) => tone(freq, i * 0.06, 0.5, 'sine', 0.8 - i * 0.08));
      if (['ultra', 'secret', 'eventEpic'].includes(rarityId)) tone(1568, 0.18, 0.42, 'sine', 0.35);
    }
  } catch {
    /* 離線原型不強制音效；靜音或不支援 AudioContext 時保持流程可用。 */
  }
}

let titleSceneRaf = 0;
let titleSceneBooted = false;
let titleLoop = null;
let selectTerraceRaf = 0;
let selectTerraceBooted = false;
let selectTerraceLoop = null;
let selectView = 0;
let titleAudio = null;

function menuSound(kind) {
  try {
    if (state.settings?.soundMuted) return;
    if (window.navigator?.userActivation && !window.navigator.userActivation.hasBeenActive) return;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    titleAudio = titleAudio || new AudioCtx();
    const ctx = titleAudio;
    if (ctx.state === 'suspended') void ctx.resume();
    const now = ctx.currentTime;
    const master = ctx.createGain();
    master.gain.value = kind === 'hover' ? 0.045 : 0.085;
    master.connect(ctx.destination);
    const tone = (freq, delay, duration, wave = 'sine', level = 1) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = wave;
      osc.frequency.setValueAtTime(freq, now + delay);
      gain.gain.setValueAtTime(0.0001, now + delay);
      gain.gain.exponentialRampToValueAtTime(level, now + delay + 0.018);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + delay + duration);
      osc.connect(gain).connect(master);
      osc.start(now + delay);
      osc.stop(now + delay + duration + 0.05);
    };
    if (kind === 'hover') {
      tone(1240, 0, 0.055, 'triangle', 0.55);
      tone(1860, 0.018, 0.045, 'sine', 0.28);
    } else {
      tone(196, 0, 0.16, 'sine', 0.85);
      tone(294, 0.055, 0.18, 'triangle', 0.42);
      const length = Math.floor(ctx.sampleRate * 0.08);
      const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
      const noise = ctx.createBufferSource();
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();
      noise.buffer = buffer;
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(260, now);
      filter.frequency.exponentialRampToValueAtTime(90, now + 0.08);
      gain.gain.setValueAtTime(0.55, now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.08);
      noise.connect(filter).connect(gain).connect(master);
      noise.start(now);
    }
  } catch {
    /* 離線原型不強制音效；AudioContext 不可用時保持流程可用。 */
  }
}

function setupTitleScene() {
  const canvas = document.getElementById('titleScene');
  if (!canvas || !canvas.getContext) return;
  if (!titleSceneBooted) {
    const ctx = canvas.getContext('2d');
    let cssWidth = 0;
    let cssHeight = 0;
    let dpr = 1;
    const resize = () => {
      dpr = Math.min(2, window.devicePixelRatio || 1);
      const rect = canvas.getBoundingClientRect();
      cssWidth = Math.max(1, rect.width);
      cssHeight = Math.max(1, rect.height);
      canvas.width = Math.floor(cssWidth * dpr);
      canvas.height = Math.floor(cssHeight * dpr);
    };
    window.addEventListener('resize', resize);
    resize();

    const clouds = Array.from({ length: 5 }, (_, i) => ({
      x: (i * 0.23 + 0.08) % 1,
      y: 0.12 + ((i * 0.17) % 0.2),
      speed: 0.004 + ((i * 0.11) % 0.008),
      scale: 0.72 + ((i * 0.19) % 0.62)
    }));
    const fluff = Array.from({ length: 24 }, (_, i) => ({
      x: (i * 0.41 + 0.09) % 1,
      phase: i * 0.73,
      speed: 0.000035 + ((i * 0.000021) % 0.00005),
      size: 1.6 + ((i * 0.29) % 2.4)
    }));

    const hillY = (x, H, t) => H * 0.72 + Math.sin(x * 0.012 + t * 0.22) * 12;

    const draw = (now) => {
      const t = now / 1000;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, cssWidth, cssHeight);
      const W = cssWidth;
      const H = cssHeight;

      const sky = ctx.createLinearGradient(0, 0, 0, H);
      sky.addColorStop(0, '#79bfe8');
      sky.addColorStop(0.58, '#cdefff');
      sky.addColorStop(1, '#f6f4d9');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, W, H);

      const sun = ctx.createRadialGradient(W * 0.18, H * 0.18, 8, W * 0.18, H * 0.18, W * 0.28);
      sun.addColorStop(0, 'rgba(255, 238, 166, 0.72)');
      sun.addColorStop(1, 'rgba(255, 238, 166, 0)');
      ctx.fillStyle = sun;
      ctx.fillRect(0, 0, W, H);

      clouds.forEach(cloud => {
        const x = ((cloud.x + t * cloud.speed / 60) % 1.25 - 0.12) * W;
        const y = cloud.y * H;
        ctx.globalAlpha = 0.82;
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.ellipse(x, y, 46 * cloud.scale, 13 * cloud.scale, 0, 0, Math.PI * 2);
        ctx.ellipse(x + 24 * cloud.scale, y + 5, 32 * cloud.scale, 10 * cloud.scale, 0, 0, Math.PI * 2);
        ctx.ellipse(x - 24 * cloud.scale, y + 6, 28 * cloud.scale, 9 * cloud.scale, 0, 0, Math.PI * 2);
        ctx.fill();
      });
      ctx.globalAlpha = 1;

      const millX = W * 0.24;
      const millBase = H * 0.79;
      const millTop = H * 0.47;
      ctx.fillStyle = '#f3e7cf';
      ctx.strokeStyle = '#8b6a3e';
      ctx.lineWidth = Math.max(2, W * 0.003);
      ctx.beginPath();
      ctx.moveTo(millX - 28 * W / 1200, millBase);
      ctx.lineTo(millX - 14 * W / 1200, millTop);
      ctx.lineTo(millX + 14 * W / 1200, millTop);
      ctx.lineTo(millX + 28 * W / 1200, millBase);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#8b4f35';
      ctx.beginPath();
      ctx.moveTo(millX - 20 * W / 1200, millTop);
      ctx.lineTo(millX, millTop - 24 * H / 675);
      ctx.lineTo(millX + 20 * W / 1200, millTop);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#6b4a2e';
      ctx.fillRect(millX - 5 * W / 1200, millTop + 18 * H / 675, 10 * W / 1200, 14 * H / 675);

      const hubX = millX;
      const hubY = millTop + 12 * H / 675;
      const bladeLen = 46 * Math.min(W, H) / 675;
      ctx.save();
      ctx.translate(hubX, hubY);
      ctx.rotate(t * 0.35);
      ctx.strokeStyle = '#71512f';
      ctx.fillStyle = 'rgba(250, 241, 214, 0.88)';
      ctx.lineWidth = Math.max(3, bladeLen * 0.12);
      for (let i = 0; i < 4; i += 1) {
        ctx.save();
        ctx.rotate(i * Math.PI / 2);
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(bladeLen, -bladeLen * 0.18);
        ctx.lineTo(bladeLen * 0.92, bladeLen * 0.22);
        ctx.lineTo(0, bladeLen * 0.1);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
      ctx.restore();
      ctx.fillStyle = '#5c3f25';
      ctx.beginPath();
      ctx.arc(hubX, hubY, Math.max(4, bladeLen * 0.12), 0, Math.PI * 2);
      ctx.fill();

      const shipX = ((t * 0.035) % 1.35 - 0.17) * W;
      const shipY = H * 0.24 + Math.sin(t * 0.7) * 10;
      ctx.save();
      ctx.globalAlpha = 0.78;
      ctx.fillStyle = '#5d6d86';
      ctx.beginPath();
      ctx.ellipse(shipX, shipY, W * 0.105, H * 0.052, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#40516a';
      ctx.fillRect(shipX - W * 0.034, shipY + H * 0.035, W * 0.068, H * 0.035);
      ctx.beginPath();
      ctx.moveTo(shipX - W * 0.052, shipY + H * 0.034);
      ctx.lineTo(shipX - W * 0.082, shipY + H * 0.012);
      ctx.lineTo(shipX - W * 0.055, shipY + H * 0.012);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#334157';
      ctx.lineWidth = 2;
      ctx.save();
      ctx.translate(shipX - W * 0.074, shipY + H * 0.052);
      ctx.rotate(t * 7);
      ctx.beginPath();
      ctx.moveTo(-8, 0); ctx.lineTo(8, 0);
      ctx.moveTo(0, -6); ctx.lineTo(0, 6);
      ctx.stroke();
      ctx.restore();
      ctx.globalAlpha = 1;
      ctx.restore();

      const ground = H * 0.7;
      const groundGrad = ctx.createLinearGradient(0, ground, 0, H);
      groundGrad.addColorStop(0, '#86ad58');
      groundGrad.addColorStop(1, '#3f7038');
      ctx.fillStyle = groundGrad;
      ctx.beginPath();
      ctx.moveTo(0, H);
      ctx.lineTo(0, hillY(0, H, t));
      for (let x = 0; x <= W; x += 32) ctx.lineTo(x, hillY(x, H, t));
      ctx.lineTo(W, H);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = 'rgba(43, 92, 45, 0.55)';
      ctx.lineWidth = 1.5;
      for (let x = 14; x < W; x += 26) {
        const y = hillY(x, H, t);
        const sway = Math.sin(t * 1.4 + x * 0.05) * 3;
        ctx.beginPath();
        ctx.moveTo(x, y + 2);
        ctx.quadraticCurveTo(x + sway, y - 10, x + sway * 1.4, y - 16);
        ctx.stroke();
      }

      fluff.forEach(dot => {
        const rise = (t * dot.speed * 1000 + dot.phase) % 1;
        const x = dot.x * W + Math.sin(t * 0.8 + dot.phase) * 22;
        const y = H * 0.34 + rise * H * 0.44;
        const alpha = 0.35 + 0.65 * Math.abs(Math.sin(t * 1.6 + dot.phase));
        ctx.fillStyle = `rgba(255, 255, 255, ${alpha.toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(x, y, dot.size, 0, Math.PI * 2);
        ctx.fill();
      });
    };

    const loop = (now) => {
      draw(now);
      titleSceneRaf = requestAnimationFrame(loop);
    };
    titleLoop = loop;
    titleSceneBooted = true;
  }
  if (!titleSceneRaf && titleLoop) titleSceneRaf = requestAnimationFrame(titleLoop);
}

function setupSelectTerrace() {
  const canvas = document.getElementById('selectTerrace');
  if (!canvas || !canvas.getContext) return;
  if (!selectTerraceBooted) {
    const ctx = canvas.getContext('2d');
    let cssWidth = 0;
    let cssHeight = 0;
    let dpr = 1;
    const resize = () => {
      dpr = Math.min(2, window.devicePixelRatio || 1);
      const rect = canvas.getBoundingClientRect();
      cssWidth = Math.max(1, rect.width);
      cssHeight = Math.max(1, rect.height);
      canvas.width = Math.floor(cssWidth * dpr);
      canvas.height = Math.floor(cssHeight * dpr);
    };
    window.addEventListener('resize', resize);
    resize();

    const clouds = Array.from({ length: 4 }, (_, i) => ({
      x: (i * 0.27 + 0.05) % 1,
      y: 0.16 + ((i * 0.12) % 0.22),
      speed: 0.003 + ((i * 0.009) % 0.006),
      scale: 0.75 + ((i * 0.17) % 0.5)
    }));
    const motes = Array.from({ length: 18 }, (_, i) => ({
      x: (i * 0.37 + 0.11) % 1,
      y: 0.3 + ((i * 0.23) % 0.5),
      phase: i * 0.61,
      size: 1.4 + ((i * 0.19) % 2)
    }));

    const draw = (now) => {
      const t = now / 1000;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, cssWidth, cssHeight);
      const W = cssWidth;
      const H = cssHeight;

      const sky = ctx.createLinearGradient(0, 0, 0, H);
      sky.addColorStop(0, '#9fd7f2');
      sky.addColorStop(0.55, '#dff4ff');
      sky.addColorStop(1, '#f8f0dd');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, W, H);

      clouds.forEach(cloud => {
        const x = ((cloud.x + t * cloud.speed / 60) % 1.2 - 0.1) * W;
        const y = cloud.y * H;
        ctx.globalAlpha = 0.78;
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.ellipse(x, y, 42 * cloud.scale, 12 * cloud.scale, 0, 0, Math.PI * 2);
        ctx.ellipse(x + 22 * cloud.scale, y + 5, 28 * cloud.scale, 9 * cloud.scale, 0, 0, Math.PI * 2);
        ctx.fill();
      });
      ctx.globalAlpha = 1;

      const topY = H * 0.56;
      const floorGrad = ctx.createLinearGradient(0, topY, 0, H);
      floorGrad.addColorStop(0, '#efe7d8');
      floorGrad.addColorStop(1, '#b8a88e');
      ctx.fillStyle = floorGrad;
      ctx.beginPath();
      ctx.moveTo(W * 0.12, topY);
      ctx.lineTo(W * 0.88, topY);
      ctx.lineTo(W, H);
      ctx.lineTo(0, H);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = 'rgba(68, 58, 96, 0.18)';
      ctx.lineWidth = 1.5;
      for (let i = 1; i < 5; i += 1) {
        const y = topY + (H - topY) * (i / 5);
        ctx.beginPath();
        ctx.moveTo(W * 0.12 - (W * 0.12) * (i / 5), y);
        ctx.lineTo(W * 0.88 + (W * 0.12) * (i / 5), y);
        ctx.stroke();
      }
      for (let i = -3; i <= 3; i += 1) {
        ctx.beginPath();
        ctx.moveTo(W / 2 + i * W * 0.055, topY);
        ctx.lineTo(W / 2 + i * W * 0.16, H);
        ctx.stroke();
      }

      ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
      for (let i = 0; i < 6; i += 1) {
        const x = (i * 0.19 + 0.05) * W + Math.sin(t * 0.3 + i) * 10;
        ctx.beginPath();
        ctx.ellipse(x, topY - H * 0.045 + Math.cos(i) * 4, W * 0.11, H * 0.035, 0, 0, Math.PI * 2);
        ctx.fill();
      }

      const drawColumn = (x) => {
        ctx.fillStyle = '#f1eee6';
        ctx.strokeStyle = '#b9ac96';
        ctx.lineWidth = Math.max(2, W * 0.003);
        ctx.fillRect(x - W * 0.018, H * 0.08, W * 0.036, topY - H * 0.08);
        ctx.strokeRect(x - W * 0.018, H * 0.08, W * 0.036, topY - H * 0.08);
        ctx.fillRect(x - W * 0.026, H * 0.065, W * 0.052, H * 0.035);
        ctx.fillRect(x - W * 0.026, topY - H * 0.018, W * 0.052, H * 0.024);
        ctx.strokeStyle = 'rgba(58, 112, 64, 0.72)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(x, H * 0.13);
        ctx.quadraticCurveTo(x + W * 0.02, H * 0.3, x - W * 0.008, topY - H * 0.05);
        ctx.stroke();
        for (let i = 0; i < 7; i += 1) {
          const y = H * (0.15 + i * 0.055);
          const offset = Math.sin(i * 1.7 + x) * W * 0.012;
          ctx.fillStyle = i % 3 === 0 ? '#f2a7b7' : '#6fa85c';
          ctx.beginPath();
          ctx.arc(x + offset, y, Math.max(2, W * 0.004), 0, Math.PI * 2);
          ctx.fill();
        }
      };
      drawColumn(W * 0.06);
      drawColumn(W * 0.94);

      ctx.strokeStyle = '#d8cfbd';
      ctx.lineWidth = Math.max(3, H * 0.012);
      ctx.beginPath();
      ctx.moveTo(W * 0.1, topY - H * 0.02);
      ctx.lineTo(W * 0.9, topY - H * 0.02);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(120, 105, 82, 0.4)';
      ctx.lineWidth = 2;
      for (let x = W * 0.13; x < W * 0.88; x += W * 0.055) {
        ctx.beginPath();
        ctx.moveTo(x, topY - H * 0.02);
        ctx.lineTo(x, topY + H * 0.015);
        ctx.stroke();
      }

      motes.forEach(mote => {
        const x = mote.x * W + Math.sin(t * 0.9 + mote.phase) * 18;
        const y = mote.y * H + Math.cos(t * 0.7 + mote.phase) * 10;
        const alpha = 0.25 + 0.75 * Math.abs(Math.sin(t * 1.8 + mote.phase));
        ctx.fillStyle = `rgba(255, 224, 138, ${alpha.toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(x, y, mote.size, 0, Math.PI * 2);
        ctx.fill();
      });
    };

    const loop = (now) => {
      draw(now);
      selectTerraceRaf = requestAnimationFrame(loop);
    };
    selectTerraceLoop = loop;
    selectTerraceBooted = true;
  }
  if (!selectTerraceRaf && selectTerraceLoop) selectTerraceRaf = requestAnimationFrame(selectTerraceLoop);
}

function stopSelectTerrace() {
  if (selectTerraceRaf) {
    cancelAnimationFrame(selectTerraceRaf);
    selectTerraceRaf = 0;
  }
}

function stopTitleScene() {
  if (titleSceneRaf) {
    cancelAnimationFrame(titleSceneRaf);
    titleSceneRaf = 0;
  }
  stopSelectTerrace();
}

let enteredGame = false; // v1187 已進遊戲後 SW 更新不重載彈回標題
function closeTitleMenu() {
  enteredGame = true;
  const menu = document.getElementById('titleMenu');
  if (menu) menu.classList.add('hidden');
  closeSelectScreen();
  document.body.classList.remove('title-open');
  stopTitleScene();
}

function selectedCharacter() {
  return heroById(state.selectedHero) || protagonistHero() || state.roster[0] || null;
}

function orderedSelectRoster() {
  const player = protagonistHero();
  const companions = state.roster.filter(h => h !== player);
  return [player, ...companions].filter(Boolean);
}

// v926 選角預載：選角底座用 background-image 顯示 RO Q 版多幀精靈圖，
// 圖片沒先載入＋decode 的話，進選角畫面會先看到空白底座再跳出本體。
// 主選單階段就先 preload 選角會用到的精靈圖（前 3 位＋預設旅人 fallback），
// 開選角畫面前再等 decode 完成（上限 3 秒，避免慢網路卡死進不去）。
const selectSpritePreloads = new Map();
function selectSpriteUrls() {
  const urls = orderedSelectRoster().slice(0, 3)
    .map(h => heroSpriteSheet(h) || '../assets/sprites/traveler-sprite-sheet.webp');
  urls.push('../assets/sprites/traveler-sprite-sheet.webp');
  return [...new Set(urls)];
}
function preloadSelectSprites() {
  if (typeof Image === 'undefined') return Promise.resolve();
  const jobs = selectSpriteUrls().map(url => {
    if (!selectSpritePreloads.has(url)) {
      const img = new Image();
      img.decoding = 'async';
      img.src = url;
      const ready = img.decode ? img.decode().catch(() => {}) : Promise.resolve();
      selectSpritePreloads.set(url, ready);
    }
    return selectSpritePreloads.get(url);
  });
  return Promise.all(jobs);
}

let selectedSaveSlot = SAVE_SLOT;
function slotSummary(slot) {
  try {
    const raw = localStorage.getItem('prism-home-save-v1' + slotSuffix(slot));
    const data = raw ? parseSaveRaw(raw) : null;
    if (!data || !Array.isArray(data.roster) || !data.roster.length) return null;
    const hero = data.roster.find(h => h.isPlayer) || data.roster[0];
    return { slot, day: Number(data.day) || 1, name: hero?.name || '冒險者', level: Number(hero?.level) || 1, roster: data.roster.length, job: hero?.job || 'traveler', advanceStage: Number(hero?.advanceStage) || 0 };
  } catch (e) { return null; }
}
function switchSaveSlot(slot, isNew = false) {
  saveState(); // 切換前先備份目前進度
  try {
    localStorage.setItem(ACTIVE_SLOT_KEY, String(slot));
    if (isNew) sessionStorage.setItem('prism-new-slot', String(slot));
  } catch (e) {}
  location.reload();
}
function renderSelectStatus() {
  const root = document.getElementById('selectStatus');
  const detail = document.getElementById('selectDetail');
  const slots = document.getElementById('selectSlots');
  if (!root || !detail || !slots) return;

  const roster = orderedSelectRoster().slice(0, 3);
  // v1178 冒險者手札顯示「選中槽位的主角」，不是 state.selectedHero（可能是同伴伐木者，資料錯位）
  let hero = protagonistHero() || selectedCharacter();
  let slotDay = state.day || 1, slotCoin = state.resources?.coin || 0, slotZoneName = currentZone().name;
  if (selectedSaveSlot !== SAVE_SLOT) {
    try {
      const raw = localStorage.getItem('prism-home-save-v1' + slotSuffix(selectedSaveSlot));
      const data = raw ? parseSaveRaw(raw) : null;
      const ph = data?.roster?.find(h => h.isPlayer) || data?.roster?.[0];
      if (ph) { hero = ph; slotDay = Number(data.day) || 1; slotCoin = Number(data.resources?.coin) || 0; slotZoneName = (WORLD_ZONES.find(z => z.id === data.world?.zoneId) || WORLD_ZONES[0]).name; }
    } catch (e) {}
  }
  if (!hero) {
    detail.innerHTML = '<div class="select-detail-empty">尚無冒險者紀錄；點擊空白底座或「進入世界」，將以預設旅人建立 Slot 1 存檔。</div>';
    slots.innerHTML = Array.from({ length: 3 }, (_, index) => `
      <div class="select-slot empty">
        <button type="button" class="slot-avatar" data-action="select-slot" data-slot="${index + 1}" aria-label="Slot ${index + 1} 空白紀錄位">
          <span class="rune-circle"></span>
          <span class="paper-hero view-${selectView}"><em class="paper-icon">星</em></span>
          <span class="slot-slot-label">Slot ${index + 1}</span>
          <strong class="slot-name">空白紀錄位</strong>
          <span class="slot-meta">等待冒險者登入</span>
        </button>
        <span class="slot-arrows">
          <button type="button" data-action="select-rotate" data-dir="-1" aria-label="向左旋轉" disabled>◀</button>
          <button type="button" data-action="select-rotate" data-dir="1" aria-label="向右旋轉" disabled>▶</button>
        </span>
      </div>`).join('');
    return;
  }

  const stats = heroStats(hero);
  const equippedWeapon = selectedSaveSlot === SAVE_SLOT ? state.equipment.find(e => e.boundHero === hero.uid && e.slot === 'weapon') : null;
  // v1183 手札頭像真顯示精靈圖（原本只顯示 hero.icon emoji，轉職後是 ⚔️ 小劍、像破圖空白）
  const jobName = (hero.jobBase?.stages?.length ? stageInfo(hero).currentName : null) || hero.jobBase?.name || hero.job;
  const stageLabel = protagonistStageLabel(hero.advanceStage || 0);
  detail.innerHTML = `
    <div class="select-detail-title">冒險者手札</div>
    <div class="select-detail-main">
      <span class="select-detail-icon"><img src="${heroSpriteSheet(hero) || '../assets/sprites/traveler-sprite-sheet.webp'}" alt="${hero.name}" decoding="async" onerror="this.onerror=null;if(!this.src.endsWith('traveler-sprite-sheet.webp'))this.src='../assets/sprites/traveler-sprite-sheet.webp';else this.style.display='none'"></span>
      <div>
        <strong>${hero.name}</strong>
        <span>${jobName}｜${stageLabel}｜Lv.${hero.level}</span>
      </div>
    </div>
    <dl class="select-detail-meta">
      <dt>所在區域</dt><dd>${slotZoneName}</dd>
      <dt>遊戲時間</dt><dd>第 ${slotDay} 天</dd>
      <dt>金幣</dt><dd>${slotCoin}</dd>
      <dt>武器</dt><dd>${equippedWeapon?.name || '無裝備武器'}</dd>
    </dl>
    <dl class="select-detail-stats six">
      <dt>HP</dt><dd>${stats.hp}</dd>
      <dt>ATK</dt><dd>${stats.atk}</dd>
      <dt>DEF</dt><dd>${stats.def}</dd>
      <dt>CRIT</dt><dd>${stats.crit}%</dd>
      <dt>DODGE</dt><dd>${stats.dodge}%</dd>
      <dt>HIT</dt><dd>${stats.hit}%</dd>
    </dl>
    <p class="select-detail-note">存檔與同伴資料同步寫入本機 localStorage；Slot 1～3 為獨立存檔，點空槽可建立新角色。</p>`;

  slots.innerHTML = [1, 2, 3].map(slot => {
    const sum = slotSummary(slot);
    const selected = slot === selectedSaveSlot;
    if (!sum) return `<div class="select-slot empty ${selected ? 'selected' : ''}">
      <button type="button" class="slot-avatar" data-action="select-slot" data-slot="${slot}" aria-label="Slot ${slot} 空白紀錄位">
        <span class="rune-circle"></span>
        <span class="paper-hero view-${selectView}"><em class="paper-icon">星</em></span>
        <span class="slot-slot-label">Slot ${slot}</span>
        <strong class="slot-name">空白紀錄位</strong>
        <span class="slot-meta">${selected ? '已選中：按「建立角色」開新檔' : '點選後可建立新角色'}</span>
      </button>
    </div>`;
    return `<div class="select-slot occupied ${selected ? 'selected' : ''}">
      <button type="button" class="slot-avatar" data-action="select-slot" data-slot="${slot}" aria-label="Slot ${slot}：${sum.name}">
        <span class="rune-circle"></span>
        <span class="select-sprite"><img src="${heroSpriteSheet(sum) || '../assets/sprites/traveler-sprite-sheet.webp'}" alt="${sum.name}" decoding="async" onerror="this.onerror=null;if(!this.src.endsWith('traveler-sprite-sheet.webp'))this.src='../assets/sprites/traveler-sprite-sheet.webp';else{this.style.display='none';this.parentElement.insertAdjacentHTML('beforeend','<em class=&quot;paper-icon&quot;>星</em>')}"></span>
        <span class="slot-slot-label">Slot ${slot}${slot === SAVE_SLOT ? '｜目前' : ''}</span>
        <strong class="slot-name">${sum.name}</strong>
        <span class="slot-meta">Lv.${sum.level}｜第 ${sum.day} 天｜同伴 ${sum.roster} 人</span>
      </button>
    </div>`;
  }).join('');
}

function createSelectCharacter() {
  const slot = selectedSaveSlot;
  if (slotSummary(slot)) {
    visibleNotice('此槽已有存檔', `Slot ${slot} 已有角色，請先點選空白紀錄位再按「建立角色」，或按「進入遊戲」使用此存檔。`);
    return;
  }
  if (slot === SAVE_SLOT && !protagonistHero()) { openIntroName(true); return; }
  switchSaveSlot(slot, true); // v1168 空槽建立新檔，不覆蓋其他槽
}

function deleteSelectCharacter() {
  if (selectedSaveSlot !== SAVE_SLOT && slotSummary(selectedSaveSlot)) {
    const sum = slotSummary(selectedSaveSlot);
    if (!confirm(`確定刪除 Slot ${selectedSaveSlot}「${sum.name}」（第 ${sum.day} 天）嗎？會先備份到救援欄位。`)) return;
    try {
      const raw = localStorage.getItem('prism-home-save-v1' + slotSuffix(selectedSaveSlot));
      if (raw) localStorage.setItem('prism-home-rescue-v1' + slotSuffix(selectedSaveSlot), raw);
      ['prism-home-save-v1','prism-home-backup-v1','prism-home-day-snapshot-v1','prism-home-daily-archive-v1'].forEach(k => localStorage.removeItem(k + slotSuffix(selectedSaveSlot)));
    } catch (e) {}
    renderSelectStatus();
    return;
  }
  const hero = selectedCharacter();
  if (!hero) {
    addLog('目前沒有可刪除的角色。');
    renderSelectStatus();
    return;
  }
  if (hero.isPlayer) {
    addLog('主角是目前單一存檔的核心；若要重新開始，請在系統選單選擇重開存檔。');
    render();
    renderSelectStatus();
    return;
  }
  if (!confirm(`確定刪除同伴「${hero.name}」嗎？此動作會寫入目前本機存檔。`)) return;
  const uid = hero.uid;
  Object.values(state.buildings).forEach(b => { if (b.worker === uid) b.worker = null; });
  Object.values(state.outposts || {}).forEach(record => { if (record.worker === uid) record.worker = null; });
  state.equipment.forEach(e => { if (e.boundHero === uid) e.boundHero = null; });
  state.roster = state.roster.filter(h => h.uid !== uid);
  if (state.selectedHero === uid) state.selectedHero = state.roster[0]?.uid || null;
  addLog(`已刪除同伴 ${hero.name}。`);
  saveState();
  render();
  renderSelectStatus();
}

function selectCharacter(uid) {
  state.selectedHero = Number(uid);
  saveState();
  renderSelectStatus();
}

async function openSelectScreen() {
  const screen = document.getElementById('selectScreen');
  if (!screen) return;
  // 先在隱藏狀態把選角內容渲染好，等畫面上實際那幾張精靈圖 <img> decode 完
  // 才顯示畫面，玩家第一眼就看到精靈圖本體、不空白（上限 3 秒避免慢網路卡死）。
  renderSelectStatus();
  const spriteImgs = [...screen.querySelectorAll('.select-sprite img')];
  await Promise.race([
    Promise.all([preloadSelectSprites(), ...spriteImgs.map(img => (img.decode ? img.decode().catch(() => {}) : Promise.resolve()))]),
    new Promise(resolve => setTimeout(resolve, 3000))
  ]);
  screen.classList.remove('hidden');
  document.body.classList.add('title-open');
  setupSelectTerrace();
}

function closeSelectScreen() {
  const screen = document.getElementById('selectScreen');
  if (screen) screen.classList.add('hidden');
  stopSelectTerrace();
  document.body.classList.remove('title-open');
}

function openTitleMenu() {
  document.getElementById('selectScreen')?.classList.add('hidden');
  const menu = document.getElementById('titleMenu');
  if (!menu) return;
  menu.classList.remove('hidden');
  document.body.classList.add('title-open');
  const logo = document.getElementById('gameLogo');
  if (logo) logo.textContent = GAME_TITLE;
  const hasSave = state.roster.length > 0;
  const continueBtn = document.getElementById('menuStart');
  if (continueBtn) continueBtn.disabled = false;
  preloadSelectSprites();
  setupTitleScene();
}

// 每日召喚補給：實機 36 晚只抽到 2 次單抽（都是普通職），十連從頭到尾是灰的。
// 抽卡系統最好看的部分玩家一年看不到一次 → 每天登入固定給一次抽卡貨幣。
const DAILY_GIFT = { coin: 120, dust: 10, stamina: 30 };
// 實測 D154：金幣 76,228、體力永遠卡在 160（上限），十連一次要 40 體力，
// 結果玩家手上滿滿的金幣卻什麼都不能做，抽卡被體力鎖死。給「金幣換體力」。
// v1207 體力/鍛造後期盤點：上限160早晨全滿、野外15/首領25、購買500金+10每日3次
const STAMINA_PURCHASE = { coin: 500, stamina: 10, dailyLimit: 3 };
function staminaPurchaseInfo() {
  const today = localDayKey();
  const record = state.staminaPurchase && state.staminaPurchase.date === today ? state.staminaPurchase : { date: today, count: 0 };
  const used = Math.max(0, Math.min(STAMINA_PURCHASE.dailyLimit, Number(record.count) || 0));
  const fullStamina = Number(state.stamina) >= STAMINA_MAX;
  const poor = (Number(state.resources.coin) || 0) < STAMINA_PURCHASE.coin;
  return { today, used, left: STAMINA_PURCHASE.dailyLimit - used, fullStamina, poor, canBuy: !fullStamina && !poor && used < STAMINA_PURCHASE.dailyLimit };
}
function buyStamina() {
  const info = staminaPurchaseInfo();
  if (info.fullStamina) { addLog(`體力已經滿了（${state.stamina}/${STAMINA_MAX}），先花掉再換。`); return afterChange(); }
  if (info.used >= STAMINA_PURCHASE.dailyLimit) { addLog(`今天已經換滿 ${STAMINA_PURCHASE.dailyLimit} 次體力，明天再來。`); return afterChange(); }
  if (info.poor) { addLog(`金幣不足：換 ${STAMINA_PURCHASE.stamina} 體力需要 ${STAMINA_PURCHASE.coin} 金幣。`); return afterChange(); }
  const before = Number(state.stamina) || 0;
  state.resources.coin -= STAMINA_PURCHASE.coin;
  state.stamina = Math.min(STAMINA_MAX, before + STAMINA_PURCHASE.stamina);
  state.staminaPurchase = { date: info.today, count: info.used + 1 };
  addLog(`用 ${STAMINA_PURCHASE.coin} 金幣換 ${state.stamina - before} 體力（今天第 ${info.used + 1}/${STAMINA_PURCHASE.dailyLimit} 次）。`);
  afterChange();
}
function localDayKey(date = new Date()) {
  const pad = n => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}
function dailyGiftInfo() {
  const gift = state.dailyGift && typeof state.dailyGift === 'object' ? state.dailyGift : {};
  const today = localDayKey();
  const last = String(gift.lastDate || '');
  const streak = Math.max(0, Math.round(Number(gift.streak) || 0));
  let continuing = false;
  if (/^\d{4}-\d{2}-\d{2}$/.test(last)) {
    const yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 1);
    continuing = last === localDayKey(yesterday);
  }
  const canClaim = last !== today;
  return { today, last, streak, canClaim, nextStreak: canClaim ? (continuing ? streak + 1 : 1) : streak };
}
const DAILY_QUESTS = [
  { id: 'dq-world', name: '野外勝利 2 場', stat: 'worldWins', target: 2, reward: { coin: 120 } },
  { id: 'dq-night', name: '守住 1 個夜晚', stat: 'wins', target: 1, reward: { essence: 1, coin: 80 } },
  { id: 'dq-boss', name: '擊敗首領 1 隻', stat: 'bossKills', target: 1, reward: { shard: 4 } }
];
function dailyQuestState() {
  const today = `day-${Math.max(1, Number(state.day) || 1)}`; // v1168 以遊戲天數重置
  if (!state.dailyQuests || state.dailyQuests.date !== today) {
    state.dailyQuests = { date: today, base: {}, claimed: {} };
    DAILY_QUESTS.forEach(q => { state.dailyQuests.base[q.stat] = Number(state.stats[q.stat]) || 0; });
  }
  return state.dailyQuests;
}
function dailyQuestProgress(q) {
  const dq = dailyQuestState();
  return Math.max(0, (Number(state.stats[q.stat]) || 0) - (Number(dq.base[q.stat]) || 0));
}
// v1205 每日任務後期獎勵：固定獎勵（金幣合計200/天）對照後期餘額約19.5萬與市集消耗3350金/天偏弱。
// 第10天起金幣獎勵隨天數溫和成長（野外任務+(天數-9)*15、守夜任務+(天數-9)*10），第20天起首領任務卡片碎片+2；前期不動。
function dailyQuestReward(q) {
  const day = Math.max(1, Number(state.day) || 1);
  const reward = { ...q.reward };
  if (day >= 10 && reward.coin) reward.coin += (day - 9) * (q.id === 'dq-world' ? 15 : 10);
  if (day >= 20 && q.id === 'dq-boss' && reward.shard) reward.shard += 2;
  return reward;
}
const DAILY_REWARD_LABELS = { coin: '金幣', essence: '結晶', shard: '卡片碎片' };
function dailyQuestRewardText(q) {
  return Object.entries(dailyQuestReward(q)).map(([k, v]) => `${DAILY_REWARD_LABELS[k] || k} +${v}`).join('、');
}
function claimDailyQuest(id) {
  const q = DAILY_QUESTS.find(x => x.id === id);
  const dq = dailyQuestState();
  if (!q || dq.claimed[id] || dailyQuestProgress(q) < q.target) return afterChange();
  Object.entries(dailyQuestReward(q)).forEach(([k, v]) => { state.resources[k] = (Number(state.resources[k]) || 0) + v; });
  dq.claimed[id] = true;
  addLog(`每日任務完成：${q.name}，獎勵已領。`);
  afterChange();
}
function dailyQuestsHtml() {
  const dq = dailyQuestState();
  return weeklyChallengeHtml() + DAILY_QUESTS.map(q => {
    const p = Math.min(q.target, dailyQuestProgress(q));
    const done = p >= q.target;
    return `<div class="panel-note">每日：${q.name} ${p}/${q.target}（獎勵：${dailyQuestRewardText(q)}）${dq.claimed[q.id] ? ' <button disabled>已領取</button>' : done ? ` <button data-action="claim-daily-quest" data-quest="${q.id}">領獎勵</button>` : ''}</div>`;
  }).join('');
}
function weekKey() { const d = new Date(); const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate())); const day = (t.getUTCDay() + 6) % 7; t.setUTCDate(t.getUTCDate() - day + 3); const first = new Date(Date.UTC(t.getUTCFullYear(), 0, 4)); const week = 1 + Math.round(((t - first) / 86400000 - 3 + ((first.getUTCDay() + 6) % 7)) / 7); return `${t.getUTCFullYear()}-W${String(week).padStart(2, '0')}`; }
function weeklyChallengeState() { const wk = `gw-${Math.ceil(Math.max(1, Number(state.day) || 1) / 7)}`; if (!state.weeklyChallenge || state.weeklyChallenge.week !== wk) { const badges = state.weeklyChallenge?.badges || 0; state.weeklyChallenge = { week: wk, baseWins: Number(state.stats.wins) || 0, claimed: false, badges }; } return state.weeklyChallenge; }
function weeklyChallengeProgress() { const wc = weeklyChallengeState(); return Math.max(0, (Number(state.stats.wins) || 0) - wc.baseWins); }
function claimWeeklyChallenge() { const wc = weeklyChallengeState(); if (wc.claimed || weeklyChallengeProgress() < 3) return afterChange(); state.resources.essence = (Number(state.resources.essence) || 0) + 2; state.resources.shard = (Number(state.resources.shard) || 0) + 6; wc.claimed = true; wc.badges += 1; addLog(`每週挑戰完成：結晶 +2、卡片碎片 +6，徽章 x${wc.badges}。`); afterChange(); }
function weeklyChallengeHtml() { const wc = weeklyChallengeState(); const p = Math.min(3, weeklyChallengeProgress()); return `<div class="panel-note">每週挑戰：守住 3 個夜晚 ${p}/3（徽章 x${wc.badges}）${wc.claimed ? ' <button disabled>已領取</button>' : p >= 3 ? ' <button data-action="claim-weekly-challenge">領獎勵</button>' : ''}</div>`; }
function balanceExportData() { const pc = playerHero(); return { version: APP_VERSION, day: state.day, wins: state.stats.wins, worldWins: state.stats.worldWins, bossKills: state.stats.bossKills, playerLevel: pc?.level, playerStage: pc?.advanceStage, roster: state.roster.length, resources: state.resources }; }
async function leaderboardSubmit() { const code = document.getElementById('cloudCode')?.value?.trim() || localStorage.getItem(('prism-cloud-code' + slotSuffix(SAVE_SLOT))) || ''; if (!code) { addLog('排行榜需先輸入存檔碼。'); render(); return; } try { const hashed = await cloudHashCode(code); const res = await fetch('https://game-cloud-saves.yiyu-games.workers.dev/api/leaderboard', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ game: 'prism', code: hashed, nights: state.stats.wins, level: playerHero()?.level || 1 }) }); addLog(res.ok ? '已送出排行榜成績。' : '排行榜尚未開放。'); } catch (e) { addLog('排行榜連不上。'); } render(); }
function claimDailyGift() {
  const info = dailyGiftInfo();
  if (!info.canClaim) { addLog('今日的召喚補給已經領過了，明天再來。'); return afterChange(); }
  const streak = info.nextStreak;
  const bonus = streak % 7 === 0;
  const coin = DAILY_GIFT.coin * (bonus ? 2 : 1);
  const dust = DAILY_GIFT.dust * (bonus ? 2 : 1);
  // awardResource 只是 settleNight 裡的區域函式，全域呼叫會直接丟 ReferenceError
  // （實機：金幣加了、星辰塵沒加、領取記錄沒寫，按鈕一直停在「可領取」）。
  const cap = resourceCap();
  state.resources.coin = Math.floor((Number(state.resources.coin) || 0) + coin);
  state.resources.dust = Math.min(cap, Math.floor((Number(state.resources.dust) || 0) + dust));
  const beforeStamina = Number(state.stamina) || 0;
  state.stamina = Math.min(STAMINA_MAX, beforeStamina + DAILY_GIFT.stamina);
  state.dailyGift = { lastDate: info.today, streak };
  addLog(`🎁 每日召喚補給（連續 ${streak} 天）：金幣 +${coin}、星辰塵 +${dust}、體力 +${state.stamina - beforeStamina}${bonus ? '（連續 7 天加倍）' : ''}。`);
  afterChange();
}

// 實機踩到：手動換人時先按「移至候補」換掉一位，名額就滿了，想召回的人按鈕是灰的；
// 結果稀有主力（蜜柑）留在候補、守軍全是普通職，一晚被打掉 257 血。
// 一鍵換人：把候補裡最該上場的人（稀有度 → 有技能 → 等級）換掉隊上最弱的非主角成員。
function swapInBestReserve() {
  const reserve = Array.isArray(state.reserveRoster) ? state.reserveRoster : [];
  if (!reserve.length) { addLog('候補名單是空的，沒有可召回的人。'); return afterChange(); }
  const order = Object.keys(RARITIES);
  const rank = h => order.indexOf(h.rarity || 'common');
  // 實玩：原本只比稀有度，結果「1 級稀有生產 NPC」被當成最強換進來，還把 Lv7 的普通戰鬥職踢出隊，
  // 按一次「一鍵換進來」戰力反而下降。改成先看有沒有戰鬥／輔助價值，再比戰力、等級、稀有度。
  const valueOf = h => {
    const job = JOBS.find(j => j.id === h.job) || {};
    const prod = Object.values(job.production || {}).reduce((a, b) => a + b, 0);
    const isCombat = job.type === 'hero' || ((job.combat?.atk || 0) >= 6 && prod <= 2);
    const support = job.skill ? 1 : 0;
    return { useful: isCombat || support ? 1 : 0, power: combatPower(h) * (support ? 1.18 : 1) };
  };
  const better = (a, b) => {
    const va = valueOf(a), vb = valueOf(b);
    return vb.useful - va.useful || vb.power - va.power || (Number(b.level) || 1) - (Number(a.level) || 1) || rank(b) - rank(a);
  };
  const best = reserve.slice().sort(better)[0];
  const inRoster = state.roster.filter(h => !h.isPlayer);
  if (rosterHasRoomFor(best) || !inRoster.length) {
    best.assignment = 'idle';
    state.roster.push(best);
    state.reserveRoster = reserve.filter(h => h.uid !== best.uid);
    addLog(`候補召回：${best.name}（${RARITIES[best.rarity]?.name || '普通'}）已進隊伍。`);
    return afterChange();
  }
  const worst = inRoster.slice().sort((a, b) => better(b, a))[0];
  worst.assignment = 'idle';
  state.reserveRoster = reserve.filter(h => h.uid !== best.uid);
  state.reserveRoster.push(worst);
  best.assignment = worst.assignment === 'defense' ? 'defense' : 'idle';
  state.roster = state.roster.filter(h => h.uid !== worst.uid);
  state.roster.push(best);
  addLog(`交換完成：${best.name}（${RARITIES[best.rarity]?.name || '普通'}）進隊伍，${worst.name} 移至候補（可在名冊召回）。`);
  afterChange();
}

const SUMMON_SINGLE_COST = 80;
const SUMMON_TEN_COST = 600;
const SUMMON_SINGLE_STAMINA = 10;
const SUMMON_TEN_STAMINA = 40;

let gachaLastResults = [];
let gachaFx = null;
let gachaAudio = null;
let gachaHum = null;
let gachaFxBound = false;

function gachaTier(rarityId) {
  return ['ultra', 'secret', 'eventEpic', 'mythic'].includes(rarityId) ? 2 : rarityId === 'holo' ? 1 : 0;
}
function gachaRarityRgb(rarityId) {
  const tier = gachaTier(rarityId);
  return tier === 2 ? '255,214,107' : tier === 1 ? '199,146,255' : '125,183,255';
}
function gachaAudioCtx() {
  if (state.settings?.soundMuted) return null;
  const AudioCtx = window.AudioContext || window.webkitAudioContext;
  if (!AudioCtx) return null;
  gachaAudio = gachaAudio || new AudioCtx();
  if (gachaAudio.state === 'suspended') void gachaAudio.resume();
  return gachaAudio;
}
function startGachaHum() {
  const ctx = gachaAudioCtx();
  if (!ctx || gachaHum) return;
  const osc = ctx.createOscillator(); const gain = ctx.createGain();
  osc.type = 'sawtooth'; osc.frequency.value = 80; gain.gain.value = 0.035;
  osc.connect(gain).connect(ctx.destination); osc.start();
  gachaHum = { osc, gain };
}
function updateGachaHum(energy) {
  if (!gachaHum || !gachaAudio) return;
  gachaHum.osc.frequency.setTargetAtTime(80 + energy * 260, gachaAudio.currentTime, 0.05);
  gachaHum.gain.gain.setTargetAtTime(0.035 + energy * 0.045, gachaAudio.currentTime, 0.05);
}
function stopGachaHum() {
  if (gachaHum) { try { gachaHum.osc.stop(); } catch { /* already stopped */ } gachaHum = null; }
}
function gachaMagicCircle(ctx, cx, cy, radius, t, direction, color) {
  ctx.save(); ctx.translate(cx, cy); ctx.rotate(t * direction);
  ctx.strokeStyle = color; ctx.globalAlpha = 0.7; ctx.lineWidth = 2;
  for (let ring = 0; ring < 3; ring += 1) {
    const r = radius * (1 - ring * 0.22); ctx.beginPath();
    for (let a = 0; a < Math.PI * 2; a += 0.18) {
      ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
      ctx.lineTo(Math.cos(a + 0.06) * r, Math.sin(a + 0.06) * r);
    }
    ctx.stroke();
  }
  for (let i = 0; i < 12; i += 1) {
    const a = i / 12 * Math.PI * 2;
    ctx.beginPath(); ctx.arc(Math.cos(a) * radius * 0.78, Math.sin(a) * radius * 0.78, 3, 0, Math.PI * 2); ctx.stroke();
  }
  ctx.restore();
}
function openGachaFx(pending) {
  const overlay = document.getElementById('gachaFxOverlay');
  const canvas = document.getElementById('gachaFxCanvas');
  if (!overlay || !canvas) return;
  if (!gachaFxBound) {
    const charge = event => { if (gachaFx?.stage === 2) gachaFx.energy = Math.min(1, gachaFx.energy + (event.type === 'pointermove' && !event.buttons ? 0 : 0.34)); };
    overlay.addEventListener('pointerdown', charge);
    overlay.addEventListener('pointermove', charge);
    gachaFxBound = true;
  }
  stopGachaHum();
  const w = canvas.width = overlay.clientWidth || window.innerWidth;
  const h = canvas.height = overlay.clientHeight || window.innerHeight;
  const tier = gachaTier(pending.rarityId);
  gachaFx = {
    pending, active: true, stage: 1, start: performance.now(), last: performance.now(),
    energy: 0, tier, reversal: tier === 2 && Math.random() < 0.3,
    particles: Array.from({ length: 140 }, () => ({
      angle: Math.random() * Math.PI * 2, radius: Math.random() * Math.max(w, h) * 0.55,
      speed: 0.008 + Math.random() * 0.02, size: 1 + Math.random() * 2.4, alpha: 0.25 + Math.random() * 0.6
    }))
  };
  overlay.classList.remove('hidden');
  document.getElementById('gachaChargeHint').classList.add('hidden');
  document.getElementById('gachaEnergyBar').classList.add('hidden');
  requestAnimationFrame(gachaFxLoop);
}
function closeGachaFx() {
  if (gachaFx) { gachaFx.active = false; cancelAnimationFrame(gachaFx.raf); }
  gachaFx = null; stopGachaHum();
  const overlay = document.getElementById('gachaFxOverlay');
  if (overlay) overlay.classList.add('hidden');
}
function skipGachaFx() {
  if (!gachaFx) return;
  if (gachaFx.pending && gachaFx.pending.phase !== 'revealing') {
    gachaFx.pending.phase = 'card-ready';
    gachaFx.pending.stage = '召喚結果已就緒，正在跳過過場演出…';
  }
  gachaFx.energy = 1; gachaFx.stage = 4; gachaFx.start = performance.now(); gachaFx.last = performance.now();
  closeGachaFx(); revealPendingCard(); // v1168 跳過立即顯示結果
}
function gachaFxLoop(now) {
  if (!gachaFx || !gachaFx.active) return;
  const fx = gachaFx; const pending = fx.pending;
  const canvas = document.getElementById('gachaFxCanvas'); const ctx = canvas.getContext('2d');
  const w = canvas.width, h = canvas.height, cx = w / 2, cy = h / 2;
  const t = (now - fx.start) / 1000; const dt = now - fx.last; fx.last = now;
  ctx.clearRect(0, 0, w, h);

  if (fx.stage === 1) {
    gachaMagicCircle(ctx, cx, cy, Math.min(w, h) * 0.26, t, 1, 'rgba(125,183,255,.55)');
    gachaMagicCircle(ctx, cx, cy, Math.min(w, h) * 0.36, t, -1, 'rgba(199,146,255,.42)');
    fx.particles.forEach(p => {
      p.radius -= p.speed * 22; if (p.radius < 12) p.radius = Math.max(w, h) * 0.55;
      const x = cx + Math.cos(p.angle) * p.radius, y = cy + Math.sin(p.angle) * p.radius;
      ctx.globalAlpha = p.alpha; ctx.fillStyle = '#d8c9ff'; ctx.beginPath(); ctx.arc(x, y, p.size, 0, Math.PI * 2); ctx.fill();
    });
    if (t > 1.15) {
      fx.stage = 2; fx.start = now; fx.last = now;
      pending.phase = 'pack-tearing'; pending.stage = '水晶封印正在裂開，魔力沿著召喚陣匯向星靈卡片…';
      ritualSound('tear'); startGachaHum();
      document.getElementById('gachaChargeHint').classList.remove('hidden');
      document.getElementById('gachaEnergyBar').classList.remove('hidden');
      afterChange();
    }
  } else if (fx.stage === 2) {
    gachaMagicCircle(ctx, cx, cy, Math.min(w, h) * 0.24, t, -1, 'rgba(255,214,107,.35)');
    const pulse = 1 + Math.sin(t * 5) * 0.06;
    ctx.save(); ctx.translate(cx, cy); ctx.scale(pulse, pulse);
    const grad = ctx.createLinearGradient(-70, -90, 70, 90);
    grad.addColorStop(0, 'rgba(125,183,255,.9)'); grad.addColorStop(.5, 'rgba(255,255,255,.92)'); grad.addColorStop(1, 'rgba(199,146,255,.9)');
    ctx.fillStyle = grad; ctx.shadowColor = '#7db7ff'; ctx.shadowBlur = 34;
    ctx.beginPath(); ctx.moveTo(0, -92); ctx.lineTo(68, 0); ctx.lineTo(0, 92); ctx.lineTo(-68, 0); ctx.closePath(); ctx.fill();
    ctx.restore();
    fx.energy = Math.min(1, fx.energy + dt * 0.00012);
    updateGachaHum(fx.energy);
    document.getElementById('gachaEnergyFill').style.width = `${fx.energy * 100}%`;
    if (fx.energy >= 1) {
      fx.stage = 3; fx.start = now; fx.last = now; fx.third = now;
      pending.phase = 'card-ready'; pending.stage = '星靈光線貫穿召喚台，卡片軌跡正在顯現…';
      stopGachaHum(); ritualSound('reveal', pending.rarityId); afterChange();
    }
  } else if (fx.stage === 3) {
    const local = (now - fx.third) / 1000;
    const shake = fx.tier === 2 ? 10 : fx.tier === 1 ? 6 : 3;
    ctx.save(); ctx.translate((Math.random() - .5) * shake, (Math.random() - .5) * shake);
    let color = gachaRarityRgb(pending.rarityId);
    if (fx.reversal && local < .5) color = '125,183,255';
    else if (fx.tier === 2 || (fx.reversal && local >= .5)) color = '255,214,107';
    const pillarW = Math.min(120, w * .16) * Math.min(1, local * 5);
    const grad = ctx.createLinearGradient(cx - pillarW, 0, cx + pillarW, 0);
    grad.addColorStop(0, `rgba(${color},0)`); grad.addColorStop(.5, `rgba(${color},.95)`); grad.addColorStop(1, `rgba(${color},0)`);
    ctx.fillStyle = grad; ctx.fillRect(cx - pillarW / 2, -20, pillarW, h + 40);
    if (fx.reversal && local >= .5) {
      ctx.fillStyle = 'rgba(255,255,255,.85)'; ctx.fillRect(0, 0, w, h);
      for (let i = 0; i < 7; i += 1) {
        ctx.strokeStyle = 'rgba(255,255,255,.9)'; ctx.lineWidth = 2; ctx.beginPath();
        ctx.moveTo(Math.random() * w, 0);
        for (let seg = 1; seg <= 8; seg += 1) ctx.lineTo(Math.random() * w, h * seg / 8);
        ctx.stroke();
      }
    }
    fx.particles.forEach((p, i) => {
      p.radius += p.speed * 30; p.angle += .01;
      const x = cx + Math.cos(p.angle) * p.radius, y = cy + Math.sin(p.angle) * p.radius - local * 80;
      ctx.globalAlpha = Math.max(0, p.alpha - local * .25); ctx.fillStyle = i % 3 === 0 ? '#ffd66b' : '#c792ff';
      ctx.beginPath(); ctx.arc(x, y, p.size, 0, Math.PI * 2); ctx.fill();
    });
    ctx.restore();
    if (now - fx.third > 2050) { fx.stage = 4; fx.start = now; }
  } else {
    const local = (now - fx.start) / 600;
    ctx.fillStyle = `rgba(255,255,255,${Math.min(1, local)})`; ctx.fillRect(0, 0, w, h);
    if (local >= 1) { closeGachaFx(); revealPendingCard(); return; }
  }
  fx.raf = requestAnimationFrame(gachaFxLoop);
}
function openGachaFocus(result) {
  if (!result) return;
  const job = JOBS.find(j => j.id === result.jobId) || {};
  const portrait = document.getElementById('gachaFocusPortrait');
  portrait.innerHTML = `<div class="gacha-focus-avatar">${avatarHtml(result.jobId, result.rarityId)}</div>`;
  if (job.reference) {
    const img = document.createElement('img'); img.src = job.reference; img.alt = result.jobName;
    img.onerror = () => img.classList.add('is-hidden'); portrait.append(img);
  }
  document.getElementById('gachaFocusName').textContent = `${result.jobName}`;
  document.getElementById('gachaFocusJob').textContent = `${RARITIES[result.rarityId]?.name || '星靈'}｜${result.typeLabel}`;
  document.getElementById('gachaFocusQuote').textContent = job.desc || job.skill?.desc || result.prodText || '星靈軌跡在召喚陣上顯現。';
  document.getElementById('gachaFocusOverlay').classList.remove('hidden');
}
function closeGachaFocus() { document.getElementById('gachaFocusOverlay')?.classList.add('hidden'); }
function flipResultCard(index) {
  const result = gachaLastResults[index];
  const card = document.querySelector(`.recruit-result-card[data-index="${index}"]`);
  if (!result || !card) return;
  card.classList.add('flipped');
  if (gachaTier(result.rarityId) >= 2) openGachaFocus(result);
}
function revealAllResultCards() {
  document.querySelectorAll('.recruit-result-card[data-index]').forEach(card => card.classList.add('flipped'));
  const high = gachaLastResults.find(r => gachaTier(r.rarityId) >= 2);
  if (high) openGachaFocus(high);
}

function scheduleRitualOpening(pending) {
  ritualSound('ready', pending.rarityId);
  pending.phase = 'summon-charge';
  pending.stage = '召喚陣正在匯集星靈：星塵、星光與軌跡向水晶集中…';
  openGachaFx(pending);
  afterChange();
}

function recruitResultCardHtml(result, index) {
  return `
    <button type="button" class="recruit-result-card flip-card rarity-${result.rarityId} pending-flip" data-action="flip-result-card" data-index="${index}" style="--flip-delay:${index * 70}ms">
      <span class="flip-card-inner">
        <span class="flip-card-back"><span>✦</span><small>星靈卡</small></span>
        <span class="flip-card-front">
          ${avatarHtml(result.jobId, result.rarityId)}
          <span class="flip-card-info">
            <strong class="rarity-${result.rarityId}">${result.jobName}</strong>
            <p>稀有度：${RARITIES[result.rarityId].name}｜${result.typeLabel}${result.duplicate ? (result.starUp ? '｜重複升星' : '｜重複轉換') : ''}</p>
            <p>${result.starUp ? `${result.starUp.name} 升至 ${result.starUp.stars} 星（數值 +${result.starUp.stars * 8}%）` : result.duplicate ? `已滿星，轉換 ${result.bonusShard} 張卡片碎片${result.bonusEssence ? ` 與 ${result.bonusEssence} 結晶` : ''}` : `生產：${result.prodText}｜數值 ×${result.hero.rarityMult}`}</p>
          </span>
        </span>
      </span>
    </button>`;
}
function recruit(count = 1) {
  if (expeditionBlocker('召喚')) return;
  const summonCount = count === 10 ? 10 : 1;
  const coinCost = summonCount === 10 ? SUMMON_TEN_COST : SUMMON_SINGLE_COST;
  const staminaCost = summonCount === 10 ? SUMMON_TEN_STAMINA : SUMMON_SINGLE_STAMINA;
  // 名額滿就完全不能抽卡的結果：玩家卡在 6/6 時永遠抽不到治療角色，也換不掉爛工人。
  // 改成新同伴先進候補名單（不會消失、不會超額），兵營擴編後自動歸隊。
  const recruitPool = availableRecruitJobs();
  if (!recruitPool.length) { addLog('目前沒有可召喚的家園支援角色；戰鬥職業池後續等級解鎖。'); afterChange(); return; }
  if (state.resources.coin < coinCost) { addLog('金幣不足，無法召喚。'); render(); return; }
  if (!spendStamina(staminaCost, '召喚同伴')) return;
  state.resources.coin -= coinCost;

  const rarityOrder = Object.keys(RARITIES);
  const results = [];
  let reserved = false;
  // 十連保底：實機第一次十連（720 金幣 + 100 體力）10 抽全部是普通職，一張稀有都沒有。
  // 新手階段（stage 0）池子裡幾乎只有普通職，等於十連純虧。
  // 保證十連最後一抽至少稀有：優先挑「還沒擁有、有技能（治療／輔助）」的稀有支援職。
  const ownedJobIds = new Set([...state.roster, ...(state.reserveRoster || [])].map(h => h.job));
  const guaranteeRareJob = (() => {
    if (summonCount !== 10) return null;
    const rarePool = JOBS.filter(j => (j.type === 'npc' || j.pool === 'special')
      && j.pool !== 'reward-only' && j.pool !== 'ultra-future' && j.pool !== 'ultra-limited'
      && (j.tierRarity === 'rare' || j.rarity === 'rare'));
    if (!rarePool.length) return null;
    const missing = rarePool.filter(j => !ownedJobIds.has(j.id));
    const pool = missing.length ? missing : rarePool;
    // 實玩：十連保底原本優先挑「有技能」的稀有支援職，結果整批還是生產 NPC，玩家抽卡等於沒補戰力。
    // 改為先給「能打的稀有戰鬥職」，真的沒有才退回支援職。權重與稀有度機率完全沒動。
    const isCombat = j => j.type === 'hero' || ((j.combat?.atk || 0) >= 6
      && Object.values(j.production || {}).reduce((a, b) => a + b, 0) <= 2);
    const combatPool = pool.filter(isCombat);
    const finalPool = combatPool.length ? combatPool : pool;
    return finalPool.slice().sort((x, y) => (y.skill ? 1 : 0) - (x.skill ? 1 : 0))[0];
  })();
  const rareIdx = rarityOrder.indexOf('rare');
  for (let draw = 0; draw < summonCount; draw += 1) {
    const needsGuarantee = Boolean(guaranteeRareJob) && draw === summonCount - 1
      && !results.some(r => rarityOrder.indexOf(r.rarityId) >= rareIdx);
    const job = needsGuarantee ? guaranteeRareJob : weightedRecruitJob(recruitPool);
    const rarityId = needsGuarantee ? 'rare' : (job.tierRarity || job.rarity || rollRarity());
    const owned = [...state.roster, ...(state.reserveRoster || [])].some(h => h.job === job.id) || (Number(state.codex?.[job.id]) || 0) > 0; // v1176 與卡池已擁有同口徑（codex），十連新同伴計數正確
    const duplicate = owned;
    const typeLabel = needsGuarantee ? '十連保底・稀有支援角色' : jobTypeLabel(job);
    let hero = null;
    let prodText = '無生產加成';
    let bonusShard = 0;
    let bonusEssence = 0;
    let starUp = null;
    if (duplicate) {
      // v888：重複同職轉升星（挑等級最高的那隻；同級先名冊後候補）。
      const target = [...state.roster, ...(state.reserveRoster || [])]
        .filter(h => h.job === job.id)
        .sort((a, b) => (b.level || 1) - (a.level || 1))[0];
      if (target && heroStars(target) < HERO_STAR_MAX) {
        target.stars = heroStars(target) + 1;
        starUp = { name: target.name, stars: target.stars };
        hero = target;
      } else {
        // 已滿星：退回碎片＋結晶，抽卡不落空。
        bonusShard = 2 + rarityOrder.indexOf(rarityId);
        bonusEssence = rarityId === 'holo' ? 1 : rarityId === 'ultra' ? 1 : rarityId === 'secret' ? 2 : 0;
        state.resources.shard += bonusShard;
        state.resources.essence += bonusEssence;
      }
    } else {
      hero = makeCharacter(job.id, rarityId, state);
      const goesReserve = !rosterHasRoomFor(hero);
      if (goesReserve) {
        state.reserveRoster = state.reserveRoster || [];
        hero.assignment = 'idle';
        state.reserveRoster.push(hero);
      } else {
        state.roster.push(hero);
      }
      reserved = reserved || goesReserve;
      prodText = productionBonusText(hero); // v1169 與卡面同一計算
      if (goesReserve) prodText += `（名額已滿 → 候補名單，目前 ${state.reserveRoster.length} 人）`;
    }
    // 圖鑑／收集度：每次抽到都累加（重複也算「覺醒 +1」），抽卡才有長期累積感。
    state.codex = state.codex || {};
    state.codex[job.id] = (state.codex[job.id] || 0) + 1;
    results.push({
      jobId: job.id,
      jobName: job.name,
      icon: job.icon,
      typeLabel,
      rarityId,
      duplicate,
      hero,
      prodText,
      bonusShard,
      bonusEssence,
      starUp
    });
  }

  results.sort((a, b) => rarityOrder.indexOf(b.rarityId) - rarityOrder.indexOf(a.rarityId) || Number(a.duplicate) - Number(b.duplicate));
  const highest = results.reduce((best, result) => rarityOrder.indexOf(result.rarityId) > rarityOrder.indexOf(best.rarityId) ? result : best, results[0]);
  // 抽完只看得到立繪視窗，關掉之後日誌完全沒有紀錄（實測抽到重複只加到碎片，
  // 玩家回頭查不到「我剛剛抽到什麼」）。這裡補一行可回溯的摘要。
  const shardGain = results.reduce((sum, r) => sum + (r.bonusShard || 0), 0);
  const essenceGain = results.reduce((sum, r) => sum + (r.bonusEssence || 0), 0);
  const starGain = results.filter(r => r.starUp).map(r => `${r.starUp.name}→${r.starUp.stars}星`).join('、');
  state.partyPromptSkipped = false; // v1358 新召喚清除編成提示跳過
  addLog(`召喚 ${results.length} 次：${results.map(r => `${r.starUp ? '升星' : r.duplicate ? '重複' : '新'} ${r.icon} ${r.jobName}（${RARITIES[r.rarityId].name}）`).join('、')}`
    + `${starGain ? `；升星 ${starGain}` : ''}${shardGain ? `；滿星重複轉卡片碎片 +${shardGain}` : ''}${essenceGain ? `、結晶 +${essenceGain}` : ''}`);
  pendingRecruit = {
    count: results.length,
    results,
    html: recruitResultHtml(results),
    jobId: highest.jobId,
    rarityId: highest.rarityId,
    jobName: highest.jobName,
    duplicate: results.every(result => result.duplicate),
    phase: 'summon-charge',
    progress: 0,
    stage: '召喚陣正在匯集星靈：星塵、星光與軌跡向卡包集中…'
  };
  scheduleRitualOpening(pendingRecruit);
}

function recruitResultHtml(results) {
  const rarityOrder = Object.keys(RARITIES);
  const highest = results.reduce((best, result) => rarityOrder.indexOf(result.rarityId) > rarityOrder.indexOf(best.rarityId) ? result : best, results[0]);
  const newCount = results.filter(result => !result.duplicate).length;
  // 名額滿的時候，「抽到新角色」其實等於「進候補名單繼續排隊」（實測十連後候補 27 人）。
  // 結果面板沒有出口，玩家只能自己想到去同伴名單，所以直接把出口放在這裡。
  const rosterFull = combatRosterCount() >= rosterCap();
  const reserveCount = Array.isArray(state.reserveRoster) ? state.reserveRoster.length : 0;
  const fullNote = rosterFull && newCount > 0
    ? `<p class="muted">注意：名冊已滿（${rosterCapText()}）：這 ${newCount} 位新同伴裡，戰鬥型會先進候補名單（目前 ${reserveCount} 人），家園人手類會直接進隊。想現在換人，按下面的「去名單換人」。</p>`
    : '';
  if (results.length === 1 && !results[0].duplicate) {
    return `<div class="modal-hero reveal-result rarity-${results[0].rarityId}">${avatarHtml(results[0].jobId, results[0].rarityId)}<div><h2 class="rarity-${results[0].rarityId}">${results[0].jobName}</h2><p>職業：${results[0].typeLabel}</p><p>稀有度：${RARITIES[results[0].rarityId].name}｜運氣加成：生產或戰鬥數值 ×${results[0].hero.rarityMult}</p><p>生產：${results[0].prodText}</p>${fullNote}<div class="unit-actions">${rosterFull ? '<button data-action="open-roster">去名單換人</button>' : ''}<button data-close>繼續</button></div></div></div>`;
  }
  if (results.length === 1) {
    return results[0].starUp
      ? `<h2>重複角色升星</h2><p>重複的 ${results[0].jobName}（${RARITIES[results[0].rarityId].name}）化為星輝，${results[0].starUp.name} 升至 ${results[0].starUp.stars} 星（戰鬥／生產數值 +${results[0].starUp.stars * 8}%）。名冊不增加。</p><div class="unit-actions"><button data-close>繼續</button></div>`
      : `<h2>重複角色轉換</h2><p>${results[0].jobName} 已滿 ${HERO_STAR_MAX} 星，重複的（${RARITIES[results[0].rarityId].name}）轉換成 ${results[0].bonusShard} 張卡片碎片${results[0].bonusEssence ? ` 與 ${results[0].bonusEssence} 結晶` : ''}。</p><div class="unit-actions"><button data-close>繼續</button></div>`;
  }
  return `<div class="modal-hero reveal-result recruit-result-modal rarity-${highest.rarityId}"><h2>十連召喚結果｜${newCount} 名新同伴</h2>${fullNote}<div class="recruit-result-grid">${results.map(recruitResultCardHtml).join('')}</div><div class="unit-actions"><button data-action="reveal-all-result-cards">一鍵翻開</button>${rosterFull ? '<button data-action="open-roster">去名單換人</button>' : ''}<button data-close>繼續</button></div></div>`;
}

function revealPendingCard() {
  if (!pendingRecruit || pendingRecruit.phase !== 'card-ready') return;
  pendingRecruit.phase = 'revealing';
  pendingRecruit.progress = 1;
  pendingRecruit.stage = '卡片翻轉中，星靈軌跡與稀有度光環正在顯現…';
  const resultHtml = pendingRecruit.html;
  const rarityId = pendingRecruit.rarityId;
  ritualSound('tear');
  afterChange();
  setTimeout(() => {
    ritualSound('reveal', rarityId);
    gachaLastResults = pendingRecruit.results;
    pendingRecruit = null;
    openModal(resultHtml);
    const cards = [...document.querySelectorAll('.reveal-result .recruit-result-card[data-index]')];
    cards.forEach((card, index) => window.setTimeout(() => card.classList.add('flipped'), 180 + index * 70));
    const high = gachaLastResults.find(result => gachaTier(result.rarityId) >= 2);
    if (high) window.setTimeout(() => openGachaFocus(high), 420 + cards.length * 70);
    afterChange();
  }, 1250);
}

function previewRitual(rarityId, count = 1) {
  if (!RARITIES[rarityId]) return;
  const rarity = RARITIES[rarityId];
  const job = JOBS.find(j => (j.tierRarity || j.rarity) === rarityId) || JOBS.find(j => (j.tierRarity || j.rarity) === 'common') || JOBS[0];
  const previewResult = {
    jobId: job.id,
    jobName: job.name,
    icon: job.icon,
    typeLabel: '特效預覽',
    rarityId,
    duplicate: false,
    hero: { rarityMult: rarity.mult },
    prodText: '未實際加入隊伍',
    bonusShard: 0,
    bonusEssence: 0
  };
  const results = count === 10
    ? Array.from({ length: 10 }, (_, index) => ({ ...previewResult, jobName: `${job.name} · 預覽 ${index + 1}` }))
    : [previewResult];
  const html = results.length === 1
    ? `<div class="modal-hero reveal-result rarity-${rarityId}">${avatarHtml(job.id, rarityId)}<div><h2 class="rarity-${rarityId}">${job.name}</h2><p>稀有度：${rarity.name}｜完整開卡特效預覽</p><p class="muted">這只是視覺測試，不會消耗金幣或體力，也不會把角色加入隊伍或寫入存檔。</p><div class="unit-actions"><button data-close>繼續</button></div></div></div>`
    : `<div class="modal-hero reveal-result recruit-result-modal rarity-${rarityId}"><h2>十連翻牌特效預覽｜不消耗資源、不入隊伍、不寫存檔</h2><div class="recruit-result-grid">${results.map(recruitResultCardHtml).join('')}</div><div class="unit-actions"><button data-action="reveal-all-result-cards">一鍵翻開</button><button data-close>繼續</button></div></div>`;
  pendingRecruit = {
    count: results.length,
    results,
    html,
    jobId: job.id,
    rarityId,
    jobName: job.name,
    duplicate: false,
    previewOnly: true,
    phase: 'summon-charge',
    progress: 0,
    stage: `${rarity.name}召喚特效預覽：星塵先向卡包集結，封印撕裂後再點擊漂浮卡揭示。`
  };
  scheduleRitualOpening(pendingRecruit);
}

// 實玩 D142：背包躺著 104 件沒人穿的裝備，遠征 4 人裡 3 人只有 0–2 件，
// 終盤首領一直卡在 11/12。玩家要一件一件點開背包比素質才能變強，這裡給一鍵。
function gearScore(eq) {
  const b = eq.baseStats || {};
  const sb = eq.subStats || {};
  const atk = (b.atk || 0) + (sb.atk || 0);
  const def = (b.def || 0) + (sb.def || 0);
  const hp = (b.hp || 0) + (sb.hp || 0);
  const crit = sb.crit || 0;
  const critDmg = sb.critDmg || 0;
  const quality = { common: 0, rare: 1, holo: 2, ultra: 3, secret: 4 }[eq.quality] || 0;
  return atk * 3 + def * 2 + hp * 0.25 + crit * 1.5 + critDmg * 0.8 + quality * 6 + (eq.refine || 0) * 8;
}

function autoGearHeroes(heroList) {
  const targets = (heroList || []).filter(Boolean);
  if (!targets.length) return { swaps: 0, sockets: 0, before: 0, afterGear: 0, after: 0, names: [] };
  const before = targets.reduce((acc, h) => acc + combatPower(h), 0);
  const slots = [...new Set(state.equipment.map(e => e.slot))];
  let swaps = 0;
  for (const hero of targets) {
    for (const slot of slots) {
      const equipped = state.equipment.find(e => e.boundHero === hero.uid && e.slot === slot);
      const pool = state.equipment.filter(e => e.boundHero == null && e.slot === slot);
      if (!pool.length) continue;
      const best = [...pool].sort((a, b) => gearScore(b) - gearScore(a))[0];
      if (equipped && gearScore(equipped) >= gearScore(best)) continue;
      if (equipped) equipped.boundHero = null;
      best.boundHero = hero.uid;
      swaps += 1;
    }
  }
  const afterGear = targets.reduce((acc, h) => acc + combatPower(h), 0);
  // 同一件事：背包還有 87 張沒鑲的卡（攻擊/暴擊/暴傷），空槽不補就是白白浪費。
  // 只挑跟戰鬥有關的卡（純產出卡留給家園建築用），每個空槽挑分數最高的一張。
  const cardScore = (c) => {
    const e = c.effects || {};
    return (e.atk || 0) * 3 + (e.def || 0) * 2 + (e.hp || 0) * 0.2
      + (e.crit || 0) * 1.5 + (e.critDmg || 0) * 0.8 + (e.raceDmg || 0) * 0.5;
  };
  let sockets = 0;
  for (const hero of targets) {
    const worn = state.equipment.filter(e => e.boundHero === hero.uid);
    for (const eq of worn) {
      for (let i = 0; i < eq.slots.length; i += 1) {
        if (eq.slots[i] != null) continue;
        const pool = (state.socketCards || []).filter(c => !c.boundEquip && c.slot === eq.slot && cardScore(c) > 0);
        if (!pool.length) continue;
        const best = [...pool].sort((a, b) => cardScore(b) - cardScore(a))[0];
        eq.slots[i] = best.uid;
        best.boundEquip = eq.uid;
        state.stats.socketed = (state.stats.socketed || 0) + 1;
        sockets += 1;
      }
    }
  }
  const after = targets.reduce((acc, h) => acc + combatPower(h), 0);
  return { swaps, sockets, before, afterGear, after, names: targets.map(h => h.name) };
}

function autoGearExpedition() {
  const party = worldDefenders();
  return autoGearHeroes(party.length ? party : [state.roster.find(h => h.isPlayer)].filter(Boolean));
}

// ── v703 顧問制 ───────────────────────────────────────────────────────────
// 玩家回饋：「全部都變主動的，玩家感覺都不用去思考搭配」。
// 所以把三個一鍵代打降級成顧問：顧問只做貪心比對（gearScore 不看套裝共鳴、
// 不看職業相性、不看站位技能），會端出「屬性看起來賺、實際戰力反而掉」的建議；
// 每一列都標真實戰力差，換哪幾件由玩家決定，全部採納會變弱。
let gearAdvisorScope = 'world';
let partyDraft = [];

function gearAdvisorTargets(scope) {
  if (scope === 'defense') return defenders();
  const squad = worldDefenders();
  return squad.length ? squad : [state.roster.find(h => h.isPlayer)].filter(Boolean);
}

function gearAdvisorPlan(hero) {
  const slots = [...new Set(state.equipment.map(e => e.slot))];
  const rows = [];
  for (const slot of slots) {
    const equipped = state.equipment.find(e => Number(e.boundHero) === Number(hero.uid) && e.slot === slot) || null;
    const pool = state.equipment.filter(e => e.boundHero == null && e.slot === slot);
    if (!pool.length) continue;
    const best = [...pool].sort((a, b) => gearScore(b) - gearScore(a))[0];
    if (equipped && gearScore(equipped) >= gearScore(best)) continue;
    // 真實戰力差（含套裝共鳴）：先換上算一次，再換回來
    const before = combatPower(hero);
    if (equipped) equipped.boundHero = null;
    best.boundHero = hero.uid;
    const after = combatPower(hero);
    best.boundHero = null;
    if (equipped) equipped.boundHero = hero.uid;
    // 實測：顧問會建議「皮革護甲（菁英）→ 皮革護甲（菁英） +0」這種換了等於沒換的項目，
    // 一條一條看下去很浪費時間。實際戰力沒有變好就不列。
    if (after - before <= 0) continue;
    rows.push({ hero, slot, from: equipped, to: best, delta: after - before });
  }
  return rows;
}

function gearAdvisorRows(scope) {
  const targets = gearAdvisorTargets(scope);
  const rows = [];
  targets.forEach(hero => gearAdvisorPlan(hero).forEach(row => {
    if (!rows.some(r => r.hero.uid === row.hero.uid && r.slot === row.slot)) rows.push(row);
  }));
  rows.sort((a, b) => b.delta - a.delta);
  const seenEquip = new Set();
  const deduped = rows.filter(r => { if (seenEquip.has(r.to.uid)) return false; seenEquip.add(r.to.uid); return true; });
  return { targets, rows: deduped }; // v1168 一件裝備只建議一人
}

function advisorRoleTag(hero) {
  const prof = heroSkillProfile(hero);
  return { heal: '治療', shield: '坦克', summon: '召喚', aoe: '範圍', attack: '輸出' }[prof] || '輸出';
}

// 顧問用的是同一組權重，看不出「坦穿暴擊弓、治療穿重甲」這種不合定位的搭配。
// 這裡只做提示，不影響排序——要不要聽，玩家自己判斷。
function advisorFitNote(hero, eq) {
  const role = advisorRoleTag(hero);
  const b = eq.baseStats || {};
  const sb = eq.subStats || {};
  const atk = (b.atk || 0) + (sb.atk || 0);
  const def = (b.def || 0) + (sb.def || 0);
  const hp = (b.hp || 0) + (sb.hp || 0);
  const crit = sb.crit || 0;
  if (role === '坦克' && atk > def + hp * 0.2) return '偏攻擊，可能擋不住';
  if (role === '坦克' && crit >= 4) return '偏暴擊，坦克用不到';
  if ((role === '治療' || role === '輸出') && def > atk * 1.2) return '偏防禦，輸出會變鈍';
  if (role === '治療' && crit >= 5) return '治療不吃暴擊';
  return '';
}

function eqShortName(eq) {
  if (!eq) return '（空）';
  const q = (EQUIP_QUALITY[eq.quality] && EQUIP_QUALITY[eq.quality].name) || '';
  return `${eq.name}${eq.refine ? `+${eq.refine}` : ''}${q ? `（${q}）` : ''}`;
}

function applyAdvisorSwap(heroUid, equipUid) {
  const hero = heroById(heroUid);
  const eq = equipById(equipUid);
  if (!hero || !eq) return null;
  const before = combatPower(hero);
  state.equipment.filter(e => Number(e.boundHero) === Number(hero.uid) && e.slot === eq.slot).forEach(e => { e.boundHero = null; });
  eq.boundHero = hero.uid;
  return { hero, eq, delta: combatPower(hero) - before };
}

function openGearAdvisor(scope = 'world') {
  gearAdvisorScope = scope;
  const { targets, rows } = gearAdvisorRows(scope);
  if (!targets.length) {
    const msg = scope === 'defense' ? '城牆上沒有守軍：先派人「駐守防守」再談換裝。' : '目前沒有遠征隊成員：先派人到大世界探索，再回來用換裝顧問。';
    addLog(msg);
    afterChange();
    openModal(`<h2>🧠 換裝顧問</h2><p class="muted">${msg}</p><div class="unit-actions"><button data-close>知道了</button></div>`);
    return;
  }
  const before = targets.reduce((a, h) => a + combatPower(h), 0);
  // 好的建議排前面；會虧的也要露出來（這才是顧問的破口），但最多 3 條免得洗版。
  const goodRows = rows.filter(r => r.delta > 0).slice(0, 7);
  const badRows = rows.filter(r => r.delta <= 0).slice(0, 3);
  const shown = goodRows.concat(badRows);
  const badCount = rows.filter(r => r.delta <= 0).length;
  const unbound = state.equipment.filter(e => e.boundHero == null).length;
  const rowHtml = shown.map(r => {
    const bad = r.delta <= 0;
    return `<div class="advisor-row${bad ? ' is-bad' : ''}">`
      + `<span class="advisor-who">${r.hero.name}<em>${slotName(r.slot)} · ${advisorRoleTag(r.hero)}${advisorFitNote(r.hero, r.to) ? ` 注意：${advisorFitNote(r.hero, r.to)}` : ''}</em></span>`
      + `<span class="advisor-swap">${eqShortName(r.from)}<i>→</i><b>${eqShortName(r.to)}</b></span>`
      + `<span class="advisor-delta ${bad ? 'down' : 'up'}">${bad ? '' : '+'}${r.delta}</span>`
      + `<button class="ghost small" data-action="advisor-swap" data-hero="${r.hero.uid}" data-eq="${r.to.uid}">換這件</button>`
      + `</div>`;
  }).join('');
  const html = `<div class="advisor-head">🧠 換裝顧問<span>${scope === 'defense' ? '守軍' : '遠征隊'}：${targets.map(h => h.name).join('、')}｜總戰力 ${before}</span></div>`
    + `<p class="advisor-lead">顧問只看屬性加權：<b>不會算套裝共鳴</b>、也<b>不分職業定位</b>（坦拿到暴擊弓它照樣說變強）。`
    + `換哪幾件、要不要拆套裝，由你自己決定；背包還有 ${unbound} 件沒人穿。</p>`
    + (rowHtml || '<p class="advisor-empty">這隊目前已經沒有「屬性上更強」的散裝可換了。</p>')
    + (rows.length > shown.length ? `<p class="advisor-more">還有 ${rows.length - shown.length} 件更弱的建議沒列出來（換了多半不划算）。</p>` : '')
    + (badCount ? `<p class="advisor-warn">注意：上面紅字那幾件照換會<b>掉戰力</b>（多半是拆掉套裝共鳴）——全部 ${badCount} 件都在背包裡，顧問看不出來。</p>` : '')
    + `<div class="advisor-actions">`
    + `<button class="primary" data-action="advisor-socket">先鑲戰鬥卡到空槽</button>`
    + `<button class="ghost" data-action="advisor-all">全部採納${badCount ? `（含 ${badCount} 件虧的）` : ''}</button>`
    + `<button class="ghost" data-close>我自己去背包挑</button>`
    + `</div>`;
  openModal(html);
}

function socketBattleCards(heroList) {
  const targets = (heroList || []).filter(Boolean);
  const before = targets.reduce((a, h) => a + combatPower(h), 0);
  const score = (c) => {
    const e = c.effects || {};
    return (e.atk || 0) * 3 + (e.def || 0) * 2 + (e.hp || 0) * 0.2
      + (e.crit || 0) * 1.5 + (e.critDmg || 0) * 0.8 + (e.raceDmg || 0) * 0.5;
  };
  let sockets = 0;
  for (const hero of targets) {
    const worn = state.equipment.filter(e => Number(e.boundHero) === Number(hero.uid));
    for (const eq of worn) {
      for (let i = 0; i < eq.slots.length; i += 1) {
        if (eq.slots[i] != null) continue;
        const pool = (state.socketCards || []).filter(c => !c.boundEquip && c.slot === eq.slot && score(c) > 0);
        if (!pool.length) continue;
        const best = [...pool].sort((a, b) => score(b) - score(a))[0];
        eq.slots[i] = best.uid;
        best.boundEquip = eq.uid;
        state.stats.socketed = (state.stats.socketed || 0) + 1;
        sockets += 1;
      }
    }
  }
  return { sockets, before, after: targets.reduce((a, h) => a + combatPower(h), 0) };
}

// v861：新局保護分級。首勝前（worldWins 0）= first，前 3 勝 = warm，之後回復原難度。
// startWorldSkirmish 用它決定怪數／強度，partyAdvisorTarget 用它決定「預估敵方戰力」，
// 兩邊吃同一個係數，預估數字才不會跟實際打起來的硬度對不上（v728 的教訓）。
function worldGraceTier(isBoss = false) {
  if (isBoss) return 'none';
  const wins = state.stats.worldWins || 0;
  if (wins <= 0) return 'first';
  return wins < 3 ? 'warm' : 'none';
}

function partyAdvisorTarget(zone) {
  return worldSkirmishEstimate(false, zone);
}

function openWorldPartyAdvisor() {
  const hurt = state.roster.filter(h => h.injured);
  if (hurt.length) {
    hurt.forEach(h => { h.injured = false; });
    addLog(`🩹 先休養 ${hurt.length} 名傷兵（免費）：${hurt.map(h => h.name).join('、')} 已恢復。`);
  }
  partyDraft = worldDefenders().map(h => h.uid);
  // v1358 預填 idle 補滿（依戰力），守軍/生產/world 以外不進預填；上限依 cap。
  const idleFill = state.roster.filter(h => !h.isPlayer && !h.injured && h.assignment === 'idle').sort((a,b)=>combatPower(b)-combatPower(a));
  for (const h of idleFill) { if (partyDraft.length >= worldCompanionCap() + 1) break; if (!partyDraft.includes(h.uid)) partyDraft.push(h.uid); }
  // v857：新局第一次按「探索野外」時 worldDefenders() 是空的 → 名單 0 人，
  // 玩家看到的就是一顆綠色的「帶這 0 人出發」。改成先預填戰力前 4（主角一定在內），
  // 玩家仍可自行換人／抽城牆的人；不直接開打。
  if (!partyDraft.length) partyDraft = topPartyCandidateUids(worldCompanionCap() + 1);
  renderWorldPartyAdvisor();
}

// 出征名單的「戰力前 N 名」：主角優先放入，其餘依戰力。
function topPartyCandidateUids(n) {
  const pool = state.roster.filter(h => !h.injured && h.assignment !== 'defense');
  const protag = pool.find(h => h.isPlayer);
  const rest = pool.filter(h => !h.isPlayer).sort((a, b) => combatPower(b) - combatPower(a));
  const list = protag ? [protag].concat(rest) : rest;
  return list.slice(0, Math.max(1, n)).map(h => h.uid);
}

function renderWorldPartyAdvisor() {
  const zone = currentZone();
  const target = partyAdvisorTarget(zone);
  const pool = state.roster.filter(h => !h.injured);
  // 純戰力排序：治療不再被硬塞第一位（v697 的教訓——Lv.3 祭司會擠掉 Lv.12 主力），
  // 治療只在下面用一行提示提醒玩家，帶不帶由他自己判斷。
  // v862：主角固定排第一（他是必帶成員，戰力低也會被丟到名單最後，看起來像雜魚）。
  const ranked = [...pool].sort((a, b) => {
    if (Boolean(a.isPlayer) !== Boolean(b.isPlayer)) return a.isPlayer ? -1 : 1;
    return combatPower(b) - combatPower(a);
  });
  const hasHealer = state.roster.some(h => partyDraft.includes(h.uid) && heroSkillProfile(h) === 'heal');
  const picked = ranked.filter(h => partyDraft.includes(h.uid));
  const total = picked.reduce((a, h) => a + combatPower(h), 0);
  const wallLeft = defenders().length;
  // v878：實玩第 10 天在「守軍只有 2 人」時照樣把人派出去，當晚守軍 0 人直接被攻城打穿。
  // 出征名單要擋住「抽完會讓城牆沒人」的配置（遠征不是不能去，但不能這樣去）。
  const wallAfter = Math.max(0, wallLeft - picked.filter(h => h.assignment === 'defense').length);
  const wallUndefended = wallLeft > 0 && wallAfter === 0;
  const rowsHtml = ranked.slice(0, 12).map(h => {
    const on = partyDraft.includes(h.uid);
    const prof = heroSkillProfile(h);
    const roleZh = { heal: '治療', shield: '坦／護盾', summon: '召喚', aoe: '範圍', attack: '輸出' }[prof] || '輸出';
    return `<div class="advisor-row${on ? ' is-on' : ''}">`
      + `<span class="advisor-who">${h.name}${h.isPlayer ? '<b class="advisor-lead-tag">主角</b>' : ''}<em>Lv.${h.level}・${roleZh}${h.assignment === 'defense' ? '・城牆上' : ''}</em></span>`
      + `<span class="advisor-swap">戰力 ${combatPower(h)}</span>`
      + `<span class="advisor-delta ${on ? 'up' : ''}">${on ? '已選' : ''}</span>`
      + `<button class="ghost small" data-action="party-draft-toggle" data-hero="${h.uid}">${on ? '移除' : '加入'}</button>`
      + `</div>`;
  }).join('');
  const html = `<div class="advisor-head">出征名單<span>${zone.name}（${zone.level}）｜預估敵方戰力 ${target}</span></div>`
    + `<p class="advisor-lead">這是我照「治療優先、再看戰力」排的候選，<b>要帶誰由你決定</b>（最多 ${worldCompanionCap() + 1} 人＝主角＋${worldCompanionCap()} 名同伴）。`
    + `目前小隊 ${partyDraft.length} 人・合計戰力 <b>${total}</b>${total < target ? '，<b class="down">低於預估敵方</b>，硬打很可能全滅' : '，打這個區域夠用'}。`
    + (wallLeft > 0
      ? (wallUndefended
        ? ` <b class="down">這樣抽會讓守軍剩 0 人，今晚一定被攻破</b>：先少帶一位，或先補守軍。`
        : `從城牆抽人會讓守軍剩 ${wallAfter} 人。`)
      : '城牆目前沒有守軍，抽人不影響守城。')
    + (partyDraft.length ? ' 要換人按右邊「加入／移除」，或按下面的「重排最強 4 人」。' : ' <b class="down">名單是空的</b>，先按「重排最強 4 人」或逐個「加入」。')
    + `</p>`
    + (worldGraceTier() === 'first' ? '<p class="advisor-more grace">🌱 首場遠征保護：怪物數量與強度已下修、不會出菁英，先把「拉怪、放技能、喝水」練熟。打贏第一場後恢復正常難度。</p>' : '')
    + (hasHealer ? '' : '<p class="advisor-more">注意：名單裡沒有治療：首領長戰容易在第三階段掉人，想穩一點就自己補一個。</p>')
    + (rowsHtml || '<p class="advisor-empty">名冊上沒有可派的人。</p>')
    + `<div class="advisor-actions">`
    + `<button class="ghost" data-action="party-draft-auto">重排最強 4 人</button>`
    + `<button class="primary" data-action="party-draft-confirm"${(partyDraft.length && !wallUndefended) ? '' : ' disabled'}>${wallUndefended ? '守軍會變 0 人（先補守軍）' : `帶這 ${partyDraft.length} 人出發`}</button>`
    + `<button class="ghost" data-action="party-draft-skip">照目前編成出發</button>`
    + `<button class="ghost" data-action="reset-expedition">重置遠征隊</button><button class="ghost" data-action="party-draft-cancel">再想想</button>`
    + `</div>`;
  openModal(html);
}

function equipItem(equipId, heroId) {
  const eq = equipById(equipId);
  const hero = heroById(heroId || state.selectedHero);
  if (!eq || !hero) return;
  state.equipment.filter(e => e.boundHero === hero.uid && e.slot === eq.slot).forEach(e => e.boundHero = null);
  eq.boundHero = hero.uid;
  afterChange();
  refreshRelatedModal();
}

function insertSocket(cardUid, equipUid) {
  const card = cardById(cardUid);
  const eq = equipById(equipUid);
  if (!card || !eq || card.boundEquip || card.slot !== eq.slot) return;
  const empty = eq.slots.indexOf(null);
  if (empty < 0) return;
  eq.slots[empty] = card.uid;
  card.boundEquip = eq.uid;
  state.stats.socketed += 1;
  addLog(`${card.name} 已鑲入 ${eq.name}。`);
  afterChange();
  refreshRelatedModal();
}

function punchMaxSlots(eq) { return eq.quality === 'holo' || eq.quality === 'ultra' || eq.quality === 'secret' ? 3 : 2; }
function punchChance(eq) { return [0.88, 0.7, 0.5][eq.slots.length] || 0.4; }
function punchCost(eq) { return { ore: 1 + eq.slots.length, scrap: 2 + eq.slots.length * 2, coin: 15 + eq.slots.length * 15 }; }

function punchSocket(equipId) {
  const eq = equipById(equipId);
  if (!eq) return;
  if (eq.slots.length >= punchMaxSlots(eq)) { addLog('這件裝備已經到目前原型可鑲的孔位上限。'); return afterChange(); }
  const cost = punchCost(eq);
  if (!payCost(cost)) return;
  const destroyChance = 0.08;
  if (Math.random() < punchChance(eq)) {
    eq.slots.push(null);
    state.stats.punched = (state.stats.punched || 0) + 1;
    addLog(`打孔成功：${eq.name} 新增一個鑲嵌孔。`);
  } else if (Math.random() < destroyChance) {
    eq.slots.filter(Boolean).forEach(uid => {
      const card = cardById(uid);
      if (card) card.boundEquip = null;
    });
    state.equipment = state.equipment.filter(e => e.uid !== eq.uid);
    addLog(`打孔失敗並炸裂：${eq.name} 毀損消失，已鑲卡片退回背包。`);
  } else {
    addLog(`打孔失敗：${eq.name} 沒有新增孔位，材料已損耗。`);
  }
  afterChange();
  refreshRelatedModal();
}

function restorePrevAssignment(hero) {
  if (!hero || hero.injured || !hero.prevAssignment) return;
  const prev = hero.prevAssignment; hero.prevAssignment = null;
  if (prev === 'defense' || prev === 'world') { hero.assignment = prev; hero.position = hero.position || defaultPosition(hero.job); }
}
function healHero(heroId) {
  const hero = heroById(heroId);
  if (!hero || !hero.injured) return;
  if (state.resources.food < 10) { addLog('治療需要 10 食物。'); render(); return; }
  state.resources.food -= 10;
  hero.injured = false; restorePrevAssignment(hero);
  addLog(`治療完成：${hero.name} 已恢復${hero.assignment === 'defense' ? '並自動回守軍原位' : '，可以重新指派'}。`);
  afterChange();
  // 治療是從同伴名單彈窗按的，彈窗不重畫會一直顯示「受傷」，玩家會以為沒生效。
  refreshRelatedModal();
}

// v1218 楊城市指示「傳說以上要用神色金屬才能強化，一般強化素材＋金幣（很貴）
// 買的神色金，才能多吃玩家金幣」：傳說/史詩精煉必須消耗神色金屬
// （+0→1需1顆、+3→4起2顆、+6→7起3顆、+9→10需3顆），普通到菁英維持一般素材。
// 神色金屬用一般強化素材＋金幣合成；v1219 楊城市定價「在便宜一點吧」「一顆一萬」，固定10000金/顆。
function godmetalRefineNeed(eq) {
  if (!eq || !['ultra', 'secret'].includes(eq.quality) || eq.refine >= 10) return 0;
  return eq.refine < 3 ? 1 : eq.refine < 6 ? 2 : 3;
}
function godmetalSynthCost() { return { ore: 10, iron: 10, essence: 2, coin: 10000 }; } // v1219 楊城市定價「一顆一萬」固定價
function craftGodmetal() {
  const cost = godmetalSynthCost();
  if (!payCost(cost)) return;
  state.resources.godmetal = (state.resources.godmetal || 0) + 1;
  addLog(`合成神色金屬 ×1（-${resourceEntriesText(cost, { sep: ' / ' })}，持有 ${state.resources.godmetal} 顆）。`);
  afterChange();
  refreshRelatedModal();
}
function refineCostFor(eq) {
  if (!eq || eq.refine >= 10) return null;
  const cost = { ore: 1 + eq.refine, iron: 2 + eq.refine * 2, coin: 10 + eq.refine * 15 + eq.refine * eq.refine * 5 };
  const need = godmetalRefineNeed(eq);
  if (need) cost.godmetal = need;
  return cost;
}
function refineEquipment(equipId) {
  const eq = equipById(equipId);
  if (!eq || eq.refine >= 10) return;
  const cost = refineCostFor(eq);
  if (!payCost(cost)) return;
  eq.refine += 1;
  state.stats.refined += 1;
  addLog(`${eq.name} 強化至 +${eq.refine}。`);
  afterChange();
  refreshRelatedModal();
}

// v1217 金幣精煉：第20天起可用金幣代替礦石/鐵精煉（省材料），價格隨精煉等級陡升
// （第30天 +0→1 為2700金、+9→10 為13580金，單件0→10合計約8.1萬金）。
function coinRefineCost(eq) {
  if (!eq || eq.refine >= 10) return null;
  const cost = { coin: 1200 * (eq.refine + 1) + state.day * 50 };
  const need = godmetalRefineNeed(eq); // v1218 金幣精煉省礦石/鐵，但傳說以上神色金屬不能省
  if (need) cost.godmetal = need;
  return cost;
}
function coinRefineEquipment(equipId) {
  const eq = equipById(equipId);
  if (!eq || eq.refine >= 10) return;
  if (state.day < 20) { addLog('金幣精煉第20天開放。'); render(); return; }
  const cost = coinRefineCost(eq);
  if (!payCost(cost)) return;
  eq.refine += 1;
  state.stats.refined += 1;
  addLog(`${eq.name} 金幣精煉至 +${eq.refine}（-${cost.coin} 金幣，省下礦石/鐵）。`);
  afterChange();
  refreshRelatedModal();
}
function decomposeReward(eq) {
  const base = DECOMPOSE_REWARDS[eq?.quality] || DECOMPOSE_REWARDS.common;
  const refine = Number(eq?.refine) || 0;
  return {
    ...base,
    ore: (base.ore || 0) + refine,
    scrap: (base.scrap || 0) + Math.floor(refine / 2)
  };
}

function decomposeEquipment(equipId) {
  const eq = equipById(equipId);
  if (!eq) return;
  if (eq.boundHero) { addLog('請先卸下這件裝備，才能分解。'); render(); return; }
  if (eq.locked) { addLog('這件裝備已鎖定，請先解鎖才能分解。'); render(); return; }
  if (!confirm(`確定分解「${eq.name}」？已鑲卡片會退回背包，材料不會返還鑲嵌卡。`)) return;
  eq.slots.filter(Boolean).forEach(cardUid => {
    const card = cardById(cardUid);
    if (card) card.boundEquip = null;
  });
  const reward = decomposeReward(eq);
  Object.entries(reward).forEach(([k, v]) => state.resources[k] = (state.resources[k] || 0) + v);
  state.equipment = state.equipment.filter(x => x.uid !== eq.uid);
  state.stats.decomposes = (state.stats.decomposes || 0) + 1;
  const rewardText = resourceEntriesText(reward);
  addLog(`分解「${eq.name}」，獲得 ${rewardText}。`);
  afterChange();
  refreshRelatedModal();
}

// v798：D155 有 38 件沒人穿的裝備，只能一件一件點「分解換材料」。
// 玩家實際行為是「全部都不要」——但怕誤砍，所以只分解「未穿、未綁定、未鎖定」；
// 鎖定就是玩家的保護傘，已鑲的卡片一律退回背包。
function decomposableLooseGear() {
  return state.equipment.filter(eq => eq && !eq.boundHero && !eq.locked);
}
function decomposeLooseGearTotal(list) {
  const total = {};
  list.forEach(eq => {
    const reward = decomposeReward(eq);
    Object.entries(reward).forEach(([k, v]) => { total[k] = (total[k] || 0) + v; });
  });
  return total;
}
function decomposeLooseGear() {
  const list = decomposableLooseGear();
  if (!list.length) { addLog('目前沒有可分解的未穿裝備（已裝備或已鎖定的不會列入）。'); render(); return; }
  const total = decomposeLooseGearTotal(list);
  const locked = state.equipment.filter(eq => !eq.boundHero && eq.locked).length;
  // v799：實測時裝備碎片剛好 520/520，分解 39 件回收 100 片全部溢出丟掉，玩家只會覺得白做。
  const cappedKeys = Object.entries(total)
    .filter(([k]) => (Number(state.resources[k]) || 0) >= resourceCap())
    .map(([k]) => `${resourceText(k, state.resources[k])}/${resourceCap()}`);
  const ok = confirm(`要分解 ${list.length} 件未穿裝備？\n\n預估回收：${resourceEntriesText(total)}\n`
    + (cappedKeys.length ? `\n注意：這些已經滿了，回收會溢出浪費：${cappedKeys.join('、')}。先升級倉庫或加工掉再分解。\n` : '')
    + (locked ? `\n已鎖定 ${locked} 件會保留（想留著的先按「🔒 鎖定裝備」）。\n` : '\n')
    + '裝備上的鑲嵌卡會退回背包。');
  if (!ok) return;
  let cardsBack = 0;
  list.forEach(eq => {
    (eq.slots || []).filter(Boolean).forEach(cardUid => {
      const card = cardById(cardUid);
      if (card) { card.boundEquip = null; cardsBack += 1; }
    });
  });
  Object.entries(total).forEach(([k, v]) => state.resources[k] = (state.resources[k] || 0) + v);
  const removeIds = new Set(list.map(eq => eq.uid));
  state.equipment = state.equipment.filter(eq => !removeIds.has(eq.uid));
  state.stats.decomposes = (state.stats.decomposes || 0) + list.length;
  addLog(`分解 ${list.length} 件未穿裝備，獲得 ${resourceEntriesText(total)}${cardsBack ? `；${cardsBack} 張鑲嵌卡退回背包` : ''}。`);
  afterChange();
  refreshRelatedModal();
}

// v713：套裝部件專屬洗練。一般重鑄是純隨機（rollSubStats），
// 玩家湊齊套裝後沒有任何手段把它推向自己的定位——坦的套裝可能洗出暴擊。
// 這裡給四個方向，各自有固定成本，讓「這件要往哪個方向推」變成一個決定。
const SET_REFORGE = {
  assault: { name: '攻擊流', icon: '⚔️', hint: '攻擊、暴傷', cost: { scrap: 3, coin: 30, essence: 1 } },
  crit: { name: '暴擊流', icon: '🎯', hint: '暴擊、暴傷', cost: { scrap: 3, coin: 30, essence: 1 } },
  guard: { name: '生存流', icon: '🛡️', hint: '防禦、血量、閃避', cost: { scrap: 3, coin: 30, essence: 1 } },
  swift: { name: '速度流', icon: '💨', hint: '閃避、命中、暴擊', cost: { scrap: 3, coin: 30, essence: 1 } },
  mend: { name: '治療流', icon: '🌿', hint: '治療、血量、命中', cost: { scrap: 3, coin: 30, essence: 1 } },
  harvest: { name: '生產流', icon: '🌾', hint: '資源產出', cost: { scrap: 2, coin: 20 } }
};

function rollDirectedSubStats(slot, dir) {
  const r = (min, range) => min + Math.floor(Math.random() * range);
  const sub = {};
  if (dir === 'assault') {
    sub.atk = r(5, 6);
    if (Math.random() < 0.6) sub.critDmg = r(8, 8);
  } else if (dir === 'crit') {
    sub.crit = r(5, 5);
    sub.critDmg = r(8, 10);
    if (Math.random() < 0.5) sub.atk = r(2, 4);
  } else if (dir === 'swift') {
    sub.dodge = r(4, 4);
    sub.hit = r(3, 3);
    if (Math.random() < 0.6) sub.crit = r(3, 4);
  } else if (dir === 'guard') {
    sub.def = r(3, 4);
    sub.hp = r(16, 15);
    if (Math.random() < 0.4) sub.dodge = r(3, 3);
  } else if (dir === 'mend') {
    sub.heal = r(2, 3);
    sub.hp = r(12, 11);
    if (Math.random() < 0.4) sub.hit = r(2, 3);
  } else {
    const keys = ['food', 'wood', 'stone', 'iron', 'dust'];
    sub.production = { [keys[Math.floor(Math.random() * keys.length)]]: 2 };
  }
  return sub;
}

function reforgeSetPiece(equipId, dir) {
  const eq = equipById(equipId);
  const plan = SET_REFORGE[dir];
  if (!eq || !plan) return; // v1189 詞條流派重鑄所有裝備可選
  const costState = resourceCostState(plan.cost);
  if (!costState.enough) { addLog(`洗練材料不足：${costState.hint}。`); return; }
  if (!payCost(plan.cost)) return;
  eq.subStats = rollDirectedSubStats(eq.slot, dir);
  eq.affixStyle = dir;
  const parts = [];
  const sub = eq.subStats || {};
  if (sub.atk) parts.push(`攻擊 +${sub.atk}`);
  if (sub.def) parts.push(`防禦 +${sub.def}`);
  if (sub.hp) parts.push(`血量 +${sub.hp}`);
  if (sub.heal) parts.push(`治療 +${sub.heal}`);
  if (sub.crit) parts.push(`暴擊 +${sub.crit}%`);
  if (sub.critDmg) parts.push(`暴傷 +${sub.critDmg}%`);
  if (sub.dodge) parts.push(`閃避 +${sub.dodge}%`);
  if (sub.hit) parts.push(`命中 +${sub.hit}%`);
  Object.entries(sub.production || {}).forEach(([k, v]) => parts.push(`${resourceText(k, v, '+')}`));
  addLog(`🧩 詞條流派重鑄：「${eq.name}」→ ${plan.name}（${parts.join('、')}）；同流派2件啟動流派加成。`);
  afterChange();
  refreshRelatedModal();
}

// v1217 金幣詞條重鑄：第20天起可用金幣代替廢料/精華選流派重鑄，且雙擲取高（省材料＋變強）。
// v1218 楊城市指示「重鑄能力 那個貴一點 然後可以鎖能力更貴」：一般調貴
// （第31天25300金），鎖1條55500金、鎖2條111000金（約翻倍），鎖定能力保留、
// 其他能力重擲雙擲取高。鎖定勾選是 session 暫存、不進存檔，舊檔相容。
const reforgeLockSelection = {};
const SUBSTAT_LOCK_LABELS = { atk: '攻擊', def: '防禦', hp: '血量', heal: '治療', crit: '暴擊', critDmg: '暴傷', dodge: '閃避', hit: '命中' };
function subStatLockKeys(eq) {
  const sub = eq?.subStats || {};
  const keys = Object.keys(sub).filter(k => k !== 'production' && typeof sub[k] === 'number');
  Object.keys(sub.production || {}).forEach(k => keys.push(`production:${k}`));
  return keys;
}
function subStatLockLabel(eq, key) {
  const sub = eq?.subStats || {};
  if (key.startsWith('production:')) {
    const rk = key.slice('production:'.length);
    return resourceText(rk, sub.production?.[rk] || 0, '+');
  }
  return `${SUBSTAT_LOCK_LABELS[key] || key} +${sub[key] || 0}`;
}
function reforgeLocksFor(eq) {
  const valid = new Set(subStatLockKeys(eq));
  return (reforgeLockSelection[eq?.uid] || []).filter(k => valid.has(k)).slice(0, 2);
}
function toggleReforgeLock(equipId, key) {
  const eq = equipById(equipId);
  if (!eq || !subStatLockKeys(eq).includes(key)) return;
  const cur = reforgeLocksFor(eq);
  reforgeLockSelection[eq.uid] = cur.includes(key)
    ? cur.filter(k => k !== key)
    : [...cur, key].slice(-2); // 最多鎖2條，勾第3條擠掉最早勾的
  render();
  refreshRelatedModal();
}
function coinReforgeCost(lockCount = 0) {
  if (lockCount >= 2) return { coin: 80000 + state.day * 1000 };
  if (lockCount === 1) return { coin: 40000 + state.day * 500 };
  return { coin: 16000 + state.day * 300 };
}
function coinReforgeSetPiece(equipId, dir, lockKeys) {
  const eq = equipById(equipId);
  const plan = SET_REFORGE[dir];
  if (!eq || !plan) return;
  if (state.day < 20) { addLog('金幣詞條重鑄第20天開放。'); render(); return; }
  const locks = (Array.isArray(lockKeys) ? lockKeys : reforgeLocksFor(eq))
    .filter(k => subStatLockKeys(eq).includes(k)).slice(0, 2);
  const cost = coinReforgeCost(locks.length);
  if (!payCost(cost)) return;
  const lockedValues = {};
  locks.forEach(k => {
    if (k.startsWith('production:')) {
      const rk = k.slice('production:'.length);
      lockedValues.production = { ...(lockedValues.production || {}), [rk]: eq.subStats.production[rk] };
    } else lockedValues[k] = eq.subStats[k];
  });
  const applyLocks = sub => {
    const out = { ...sub };
    locks.forEach(k => {
      if (k.startsWith('production:')) out.production = { ...(out.production || {}), ...lockedValues.production };
      else out[k] = lockedValues[k];
    });
    return out;
  };
  const score = sub => Object.values(sub || {}).reduce((a, v) => a + (typeof v === 'number' ? v : Object.values(v || {}).reduce((x, y) => x + y, 0)), 0);
  const a = applyLocks(rollDirectedSubStats(eq.slot, dir));
  const b = applyLocks(rollDirectedSubStats(eq.slot, dir));
  eq.subStats = score(b) > score(a) ? b : a;
  eq.affixStyle = dir;
  const lockText = locks.length ? `，鎖定 ${locks.map(k => subStatLockLabel(eq, k)).join('、')}` : '';
  addLog(`金幣詞條重鑄：「${eq.name}」→ ${plan.name}（-${cost.coin} 金幣，省廢料/精華，雙擲取高${lockText}）；同流派2件啟動流派加成。`);
  afterChange();
  refreshRelatedModal();
}
function reforgeEquipment(equipId) {
  const eq = equipById(equipId);
  if (!eq) return;
  const cost = { scrap: 2, coin: 20 };
  if (!payCost(cost)) return;
  eq.subStats = rollSubStats(eq.slot);
  eq.affixStyle = null;
  addLog(`重新鍛造「${eq.name}」的副屬性（流派未定）。`);
  afterChange();
  refreshRelatedModal();
}

function upgradeEquipment(equipId) {
  const eq = equipById(equipId);
  if (!eq) return;
  if (eq.boundHero) { addLog('請先卸下這件裝備，再進行升階。'); render(); return; }
  if (eq.locked) { addLog('這件裝備已鎖定，請先解鎖才能做為升階主裝。'); render(); return; }
  const next = EQUIP_QUALITY[eq.quality]?.next;
  if (!next) { addLog('這件裝備已是最高品質。'); render(); return; }
  const dup = state.equipment.find(x => x.uid !== eq.uid && x.templateId === eq.templateId && !x.boundHero && !x.locked);
  if (!dup) { addLog('升階需要一件同名的未裝備、未鎖定裝備作為素材。'); render(); return; }
  if (!dup) { addLog('升階需要一件同名的未裝備裝備作為素材。'); render(); return; }
  const rank = Object.keys(EQUIP_QUALITY).indexOf(eq.quality);
  const cost = { scrap: 3 + rank * 3, coin: 20 + rank * 20, essence: Math.max(0, rank) };
  if (!payCost(cost)) return;
  dup.slots.filter(Boolean).forEach(cardUid => {
    const card = cardById(cardUid);
    if (card) card.boundEquip = null;
  });
  state.equipment = state.equipment.filter(x => x.uid !== dup.uid);
  eq.quality = next;
  addLog(`裝備「${eq.name}」升階為${EQUIP_QUALITY[next].name}品質。`);
  afterChange();
  refreshRelatedModal();
}

function upgradeSocketCard(cardId) {
  const card = cardById(cardId);
  if (!card) return;
  if (card.level >= MAX_SOCKET_CARD_LEVEL) { addLog('卡片已達等級上限。'); render(); return; }
  const cost = { shard: 3 + card.level * 2 };
  if (!payCost(cost)) return;
  card.level += 1;
  addLog(`${card.name} 升到 ${card.level} 級，效果提升。`);
  afterChange();
  refreshRelatedModal();
}

function craft(recipeId) {
  const recipe = RECIPES.find(r => r.id === recipeId) || EQUIP_CRAFT.find(r => r.id === recipeId);
  if (!recipe) return;
  const equipTemplate = EQUIPMENT_POOL.find(e => e.id === recipe.equip);
  if (equipTemplate?.quality === 'holo' && !isUnlocked('holo-craft')) { addLog('擊退 5 波怪物後，才能鍛造菁英裝備。'); render(); return; }
  const adjustedCost = adjustedRecipeCost(recipe.cost);
  if (!payCost(adjustedCost)) return;
  if (recipe.equip) {
    const eq = makeEquipment(recipe.equip);
    const style = state.ui?.craftStyle;
    if (style && SET_REFORGE[style]) { eq.affixStyle = style; eq.subStats = rollDirectedSubStats(eq.slot, style); }
    state.equipment.push(eq);
    addLog(`鍛造獲得裝備「${eq.name}」${eq.affixStyle ? `（${SET_REFORGE[eq.affixStyle].name}詞條）` : ''}。`);
  }
  if (recipe.result) {
    Object.entries(recipe.result).forEach(([key, amount]) => {
      state.resources[key] = (state.resources[key] || 0) + amount;
    });
    clampResources();
  }
  if (recipeId === 'ore') state.resources.ore += 1;
  if (recipeId === 'repair-kit') state.defense.wall.hp = state.defense.wall.maxHp;
  if (recipeId === 'potion') state.roster.forEach(h => { h.injured = false; });
  if (recipeId === 'socket-pack') {
    const t = SOCKET_POOL[Math.floor(Math.random() * SOCKET_POOL.length)];
    state.socketCards.push({ ...t, uid: state.uid++, level: 1, boundEquip: null });
    addLog(`合成獲得鑲嵌卡「${t.name}」。`);
  }
  addLog(`完成製作：${recipe.name}。`);
  afterChange();
}

// 實測 D152：木材／石頭／鐵／皮革／食物全部卡在 360/360（倉庫上限），加工卻只能一次一次點，
// 玩家不會為了清 30 份木材點 5 次。給「×5 一鍵加工」，把滿出來的材料真的換成建材。
function craftBatch(recipeId, times = 5) {
  const recipe = RECIPES.find(r => r.id === recipeId);
  if (!recipe) return;
  const affordable = cost => Object.entries(cost).every(([k, v]) => (state.resources[k] || 0) >= v);
  let made = 0;
  const spent = {};
  for (let i = 0; i < times; i++) {
    const cost = adjustedRecipeCost(recipe.cost);
    if (!affordable(cost)) break;
    Object.entries(cost).forEach(([k, v]) => { state.resources[k] -= v; spent[k] = (spent[k] || 0) + v; });
    if (recipe.result) Object.entries(recipe.result).forEach(([k, v]) => { state.resources[k] = (state.resources[k] || 0) + v; });
    made += 1;
  }
  if (!made) { addLog(`材料不夠，${recipe.name} 一份都做不出來。`); return afterChange(); }
  clampResources();
  const spentText = Object.entries(spent).map(([k, v]) => `${RESOURCE_LABELS[k] || k} −${v}`).join('、');
  const gotText = Object.entries(recipe.result || {}).map(([k, v]) => `${RESOURCE_LABELS[k] || k} +${v * made}`).join('、');
  addLog(`🛠 批量製作「${recipe.name}」×${made}：${spentText}${gotText ? `，${gotText}` : ''}。`);
  afterChange();
}

function claimMilestone(id) {
  const milestone = MILESTONES.find(m => m.id === id);
  if (!milestone || state.milestones.claimed[id] || !milestone.check(state)) return;
  if (milestone.requires && !state.milestones.claimed[milestone.requires]) return;
  Object.entries(milestone.reward).forEach(([k, v]) => state.resources[k] = (state.resources[k] || 0) + v);
  const granted = (milestone.grant || []).map(grantCompanion).filter(Boolean);
  const grantNotes = (milestone.grant || []).map(jobId => { const job = JOBS.find(j => j.id === jobId); const got = granted.find(c => c.job === jobId); return got ? `同伴 ${got.name} 加入` : `同伴 ${job ? job.name : jobId} 已在隊伍／候補（獎勵已記錄，不重複加入）`; }); // v1175 領獎紀錄必顯示
  if (milestone.grantAdvance) state.advancement[milestone.grantAdvance] = (state.advancement[milestone.grantAdvance] || 0) + 1;
  state.milestones.claimed[id] = true;
  const rewardText = resourceEntriesText(milestone.reward);
  const advanceText = milestone.grantAdvance ? '主角轉職結晶 ×1' : '';
  const grantText = [granted.map(c => `${c.name}`).join('、'), advanceText].filter(Boolean).join('、');
  state.homeReward = {
    source: 'milestone',
    win: true,
    day: state.day,
    title: `家園任務：${milestone.name}`,
    resources: { ...milestone.reward },
    equipment: [],
    cards: [],
    crystals: milestone.grantAdvance ? ['主角轉職結晶 ×1'] : [],
    bonuses: grantNotes,
    expGain: 0,
    members: [],
    detail: '任務獎勵已入包；結晶用於主角或職業晉升，同伴會加入家園 roster。'
  };
  addLog(`任務「${milestone.name}」達成，獲得 ${[rewardText, grantNotes.join('、'), advanceText].filter(Boolean).join('、')}。`);
  afterChange();
}

function worldQuestProgress(quest) {
  const current = quest.metric === 'kills' ? (state.stats.worldKills || 0) : quest.metric === 'wins'
    ? (state.stats.worldWins || 0)
    : quest.metric === 'boss'
      ? (state.stats.bossKills || 0)
      : quest.metric === 'ending'
        ? (state.endingDone ? 1 : 0)
        : quest.metric === 'ch2' // v1189 第二章主線每區一項
          ? chapter2ClearedCount()
        : quest.metric === 'ch2finale'
          ? (state.stats.clearedZones?.['beyond-end'] ? 1 : 0)
        : quest.metric === 'ch3echo'
          ? (state.worldQuests?.['ch2-finale'] ? 1 : 0)
        : Object.keys(state.stats.clearedZones || {}).length;
  return { current: Math.min(current, quest.target), target: quest.target };
}

function nextStepsTrackerHtml() {
  const claimableMilestones = claimableMilestoneList().length;
  const claimableQuests = WORLD_QUESTS.filter(q => !state.worldQuests[q.id] && q.check(state)).length;
  const incompleteQuests = WORLD_QUESTS.filter(q => !state.worldQuests[q.id] && !q.check(state)).length;
  const staminaText = state.stamina < 15 ? `體力 ${state.stamina} 偏低，可先製作、整理背包或等待回復。` : `目前體力 ${state.stamina}，可繼續遠征或召喚。`;
  const offline = offlinePreview(30);
  const assignedWorkers = offline.production.filter(item => item.assigned).length;
  const offlineText = `${offline.text}｜已配置工人 ${assignedWorkers} 名；生產 tick 預估請看個別建築卡片。`;
  const growth = growthGapPreview();
  const stock = stockConversionPreview();
  const zoneRec = zoneRecommendationPreview();
  const investment = investmentOrderPreview();
  const archive = archiveSafetyPreview();
  const pacing = pacingBalancePreview();
  const squadLoadout = squadLoadoutPreview();
  const coverage = combatCoveragePreview();
  const recovery = recoveryReadinessPreview();
  const assignment = assignmentIntegrityPreview();
  const material = materialSourcePreview();
  const finalCount = finalBossDefeatCount();
  const mainGoalText = state.endingDone
    ? '主線結局已達成：星界重綻；第二章「裂星彼岸」開啟，等級上限 Lv.150，往裂星渡口遠征。'
    : `主線目標：討伐滅世級首領 ${finalCount}/${FINAL_ZONE_IDS.length}（日蝕神凰・曜燼、天淵玄鯤・無垠）。`;
  const protagonist = protagonistHero();
  const promotionHint = protagonist?.isPlayer && protagonist.job === 'traveler'
    ? (promotionState(protagonist).ready ? '主角已滿足轉職條件：打開同伴詳情或點「進階」選擇分支。' : '')
    : '';
  // 13 段「…預覽」全部攤在左欄，玩家的下一步反而被埋掉；改成上方只留 3 行，其餘收進可折疊的內部分析。
  const focusRisks = (recovery.risks || []).slice(0, 2);
  const focusLine = `${assignment.text}${focusRisks.length ? `｜注意：續戰風險：${focusRisks.join('、')}` : ''}`;
  const detailBlocks = [
    `<div class="panel-note">${offlineText}</div>`,
    `<div class="panel-note">${growth.text}${growth.recommendations.length ? `｜${growth.recommendations.join('、')}` : ''}</div>`,
    `<div class="panel-note">${investment.text}${investment.recommendations.length ? `｜${investment.recommendations.join('、')}` : ''}</div>`,
    `<div class="panel-note">${archive.text}${archive.recommendations.length ? `｜${archive.recommendations.join('、')}` : ''}</div>`,
    `<div class="panel-note">${pacing.text}${pacing.recommendations.length ? `｜${pacing.recommendations.join('、')}` : ''}</div>`,
    `<div class="panel-note">${squadLoadout.text}${squadLoadout.recommendations.length ? `｜${squadLoadout.recommendations.join('、')}` : ''}</div>`,
    `<div class="panel-note">${coverage.text}${coverage.recommendations.length ? `｜${coverage.recommendations.join('、')}` : ''}</div>`,
    `<div class="panel-note">${recovery.text}${recovery.recommendations.length ? `｜${recovery.recommendations.join('、')}` : ''}</div>`,
    `<div class="panel-note">${assignment.text}${assignment.recommendations.length ? `｜${assignment.recommendations.join('、')}` : ''}${assignment.conflictCount ? ' <button class="ghost small" data-action="repair-assignment">一鍵修復指派</button>' : ' <button class="ghost small" data-action="repair-assignment" title="目前指派一致，點了會再檢查一次">指派一致（一鍵修復指派）</button>'}</div>`,
    `<div class="panel-note">${material.text}${material.recommendations.length ? `｜${material.recommendations.join('、')}` : ''}</div>`,
    `<div class="panel-note">${stock.text}${stock.recommendations.length ? `｜${stock.recommendations.join('、')}` : ''}</div>`,
    `<div class="panel-note">${zoneRec.text}${zoneRec.recommendations.length ? `｜${zoneRec.recommendations.join('、')}` : ''}</div>`,
  ].join('');
  // v802：三行摘要原本全是同一個灰字方塊，玩家看不出哪行是主線、哪行是風險。
  const nextStepText = state.postNight ? '下一步：昨夜已守住，先領獎勵/整理隊伍，按「迎接早晨」進入新的一天。' // v1178 夜戰勝利後不再顯示過時「守住今晚」
    : state.endingDone ? '下一步：第二章「裂星彼岸」已開啟，去大世界選裂星渡口（Lv.95–100）遠征，星紋覺醒與裂星裝備跟上。'
    : claimableMilestones ? `下一步：先領取 ${claimableMilestones} 個里程碑獎勵。`
    : promotionHint ? '下一步：主角轉職選分支。'
    : specialNight(state.day) ? `下一步：今晚是${specialNight(state.day).name}（${specialNight(state.day).desc}），守軍編滿再入夜。`
    : state.phase === 'night' ? '下一步：守住今晚，戰後整理隊伍。'
    : state.stamina >= 15 ? '下一步：去大世界遠征升級，入夜前回來守城。'
    : '下一步：體力不足，先製作/整理背包，入夜守城。';
  const summaryHtml = `<div class="panel-note note-next">${nextStepText}</div>`
    + `<div class="panel-note note-goal">${mainGoalText}${promotionHint ? `｜${promotionHint}` : ''}</div>`
    + `<div class="panel-note note-progress">可領里程碑 ${claimableMilestones}；可領世界任務 ${claimableQuests}；進行中世界任務 ${incompleteQuests}。${staminaText}</div>`
    + `<div class="panel-note note-risk">${focusLine}</div>`;
  return `${summaryHtml}${dailyQuestsHtml()}<details class="tracker-detail" ${state.ui?.trackerDetailOpen ? 'open' : ''}><summary>內部分析報告（${detailBlocks ? 12 : 0} 段，點開查看）</summary>${detailBlocks}</details>`;
}
function renderWorldQuests() {
  const questCard = quest => {
    const claimed = Boolean(state.worldQuests[quest.id]);
    const done = quest.check(state);
    const progress = worldQuestProgress(quest);
    const rewardText = resourceEntriesText(quest.reward) || '無額外資源';
    const action = claimed
      ? '<span class="muted">已領取</span>'
      : done
        ? `<button data-action="claim-world-quest" data-id="${quest.id}">領取獎勵</button>`
        : `<button disabled>進行中 ${progress.current}/${progress.target}</button>`;
    // v822：獎勵原本是「食物 15、木材 10、金幣 20」一行灰字，改成三顆小膠囊；
    // 進度從括號數字變成進度條＋右上角金膠囊，任務狀態另外給邊框色（可領取/進行中/已領取）。
    const rewardChips = Object.entries(quest.reward || {})
      .map(([key, value]) => `<span class="quest-reward">${resourceText(key, value)}</span>`)
      .join('') || '<span class="quest-reward quest-reward-none">無額外資源</span>';
    const pct = Math.max(0, Math.min(100, Math.round((progress.current / Math.max(1, progress.target)) * 100)));
    const questState = claimed ? 'is-claimed' : done ? 'is-ready' : 'is-progress';
    const mainTag = quest.metric === 'ch2' ? '<span class="quest-main-tag">主線・第二章</span>' : quest.metric === 'ch2finale' ? '<span class="quest-main-tag">主線・終章</span>' : quest.metric === 'ch3echo' ? '<span class="quest-main-tag">主線・第三章伏筆</span>' : quest.metric === 'ending' ? '<span class="quest-main-tag">主線</span>' : '';
    const zoneArt = quest.zoneId ? (WORLD_ZONES.find(z => z.id === quest.zoneId)?.map || '') : '';
    const questIcon = zoneArt ? `<img class="quest-zone-art" src="${zoneArt}" alt="">` : '任'; // v1199 任務 icon 改純文字
    return `<div class="building-card world-quest-card ${questState}" data-quest-id="${quest.id}">
      <div class="building-head"><strong>${questIcon} ${quest.name}</strong>${mainTag}<span class="quest-progress-pill">${progress.current}/${progress.target}</span></div>
      <div class="quest-bar"><span style="width:${pct}%"></span></div>
      <p class="quest-goal">${quest.desc.split('；')[0].split('，')[0]}｜目標 ${progress.current}/${progress.target}</p><details class="quest-desc" ${state.ui?.questOpen?.[quest.id]?'open':''} ontoggle="state.ui.questOpen=state.ui.questOpen||{};state.ui.questOpen['${quest.id}']=this.open"><summary>說明</summary><div class="muted">獎勵：${rewardText}</div></details>
      <div class="quest-rewards">${rewardChips}</div>
      <div class="building-actions">${action}</div>
    </div>`;
  };
  // v1189 主線置頂：第二章8項+終章+伏筆；下一步未領可見、已領收合
  const isMain = q => ['ch2', 'ch2finale', 'ch3echo', 'ending'].includes(q.metric);
  const mainQuests = WORLD_QUESTS.filter(isMain);
  const sideQuests = WORLD_QUESTS.filter(q => !isMain(q));
  const ch2Count = WORLD_QUESTS.filter(q => q.metric === 'ch2').length;
  const mainOpen = mainQuests.filter(q => !state.worldQuests[q.id]);
  const mainClaimed = mainQuests.filter(q => state.worldQuests[q.id]);
  const nextMain = mainOpen.find(q => q.metric === 'ch2') || mainOpen[0];
  return `<p class="quest-sub">任務 ${WORLD_QUESTS.length} 項｜主線・第二章 ${ch2Count} 項｜已領 ${Object.keys(state.worldQuests||{}).length}｜第 ${state.day} 天${nextMain ? `｜下一步：${nextMain.name}` : '｜主線全完成'}</p>`
    + `<h4 class="quest-group-title">主線（${mainQuests.length} 項）</h4><div class="card-row world-quests world-quests-main">${mainOpen.map(questCard).join('') || '<p class="muted">主線已全領取</p>'}</div>`
    + (mainClaimed.length ? `<details class="quest-claimed"><summary>已領主線 ${mainClaimed.length} 項（收合）</summary><div class="card-row world-quests">${mainClaimed.map(questCard).join('')}</div></details>` : '')
    + `<h4 class="quest-group-title">支線（${sideQuests.length} 項）</h4><div class="card-row world-quests">${sideQuests.map(questCard).join('')}</div>`;
}

function claimWorldQuest(id) {
  const quest = WORLD_QUESTS.find(item => item.id === id);
  if (!quest || state.worldQuests[id] || !quest.check(state)) return;
  Object.entries(quest.reward).forEach(([k, v]) => { state.resources[k] = (state.resources[k] || 0) + v; });
  state.worldQuests[id] = true;
  const rewardText = resourceEntriesText(quest.reward) || '無額外資源';
  addLog(`大世界任務「${quest.name}」完成，${rewardText}。`);
  afterChange();
}

function afterChange() { clampResources(); saveState(); render(); }

let otherTabCleanupAt = 0;
function render() {
  // v1175：舊 other-tab 備份在任何頁面都清掉，不等進大世界才處理
  if (Date.now() - otherTabCleanupAt > 5000) { otherTabCleanupAt = Date.now(); try { const raw = localStorage.getItem(SAVE_OTHER_TAB_KEY); if (raw) { const other = JSON.parse(raw); if ((Number(other?.day)||0) >= 2 && progressScore(other) <= progressScore(state)) localStorage.removeItem(SAVE_OTHER_TAB_KEY); } } catch(e){} }
  // 實玩卡死：夜晚打完但有時候 phase 停在 'night'、postNight 沒被寫上、敵人已清空，
  // 於是「迎接早晨」不顯示、「提早入夜」也點不動，玩家永遠停在同一天。
  // 這裡做執行期兜底：夜晚、沒有敵人、沒有進行中的戰鬥 → 視同已結算，直接給早晨按鈕。
  if (state.phase === 'night' && !state.postNight && !state.enemy && !state.battle?.active) {
    state.postNight = true;
    state.postNightAutoFixed = true;
  }
  const standby = state.siegeStandby && state.phase === 'day';
  const postNight = state.postNight;
  document.getElementById('dayNo').textContent = state.day;
  document.getElementById('phaseName').textContent = postNight ? '戰後整頓' : (state.phase === 'day' ? (standby ? '攻城準備' : '白天') : '夜晚');
  const timerEl = document.getElementById('timer');
  if (timerEl) {
    timerEl.textContent = standby ? `${state.prepareLeft} 秒準備` : '';
    timerEl.classList.toggle('hidden', !standby);
  }
  const versionBadge = document.getElementById('appVersion');
  if (versionBadge) versionBadge.textContent = APP_VERSION;
  document.querySelectorAll('[data-version-badge]').forEach(el => { el.textContent = APP_VERSION; });
  document.getElementById('phaseBanner').textContent = postNight
    ? '戰後整頓'
    : (standby ? '攻城準備' : (state.phase === 'day' ? '白天' : '夜晚守城'));
  const siegeWarning = document.getElementById('siegeWarning');
  if (siegeWarning) {
    // v1360 夜晚入口可見性：不在家園分頁時顯示守城橫幅＋小入口，結算後跳回家園看獎勵。
    const nightAway = state.phase === 'night' && state.page !== 'home';
    siegeWarning.classList.toggle('hidden', !(standby || nightAway || ((state.stats?.defeatStreak || 0) >= 2 && state.page === 'home')));
    if (standby) siegeWarning.innerHTML = `注意：怪物將在 <strong>${state.prepareLeft}</strong> 秒後攻城　<button data-action="start-night">立即守城</button> <button data-action="extend-siege">延長 10 秒</button>`;
    else if ((state.stats?.defeatStreak || 0) >= 2 && state.page === 'home') { siegeWarning.classList.remove('hidden'); siegeWarning.innerHTML = '守軍連敗，考慮換更強同伴駐守／升級防禦建築'; }
    else if (nightAway) siegeWarning.innerHTML = state.postNight
      ? `守城已結算　<button data-action="switch-page" data-page="home">回家園看獎勵</button>`
      : `守城進行中　<button data-action="switch-page" data-page="home">回家園守城</button>`;
  }

  renderResources();
  renderBattle();
  // v1184 render 頁面範圍化：原本每次 render 都重建三頁全部 DOM（建築15ms＋卡池54卡＋名冊…，
  // 接近真檔狀態實測 render 約47ms），戰鬥高頻同步時主執行緒飽和、頁面讀不到。
  // 只重建目前頁面；切頁走 afterChange 會重建該頁，隱藏頁不需即時更新。
  const pageMode = state.page === 'gacha' ? 'gacha' : state.page === 'world' ? 'world' : 'home';
  if (pageMode === 'home') { renderBuildings(); renderHomeRewardPanel(); renderRoster(); }
  else if (pageMode === 'world') { renderWorldSidebar(); }
  else { renderGacha(); }
}

function jobDisplayRarityId(job) {
  return job.tierRarity || job.rarity || 'common';
}

function jobDisplayRarity(job) {
  return RARITIES[jobDisplayRarityId(job)] || RARITIES.common;
}

function openRecruitJobPreview(jobId) {
  const job = JOBS.find(j => j.id === jobId);
  if (!job) return;
  const rarityId = jobDisplayRarityId(job);
  const rarity = RARITIES[rarityId] || RARITIES.common;
  const lockedNote = job.preview === 'event'
    ? '活動限定：活動開放前無法抽取，本視窗只供瀏覽完整參考圖。'
    : job.preview === 'mythic'
      ? '神話預覽：尚未開放抽取，本視窗只供瀏覽完整參考圖。'
      : job.pool === 'special'
        ? '低機率現身：本期已納入召喚池，職業權重為全卡池最低。'
        : job.pool === 'ultra-recruit'
          ? '三轉傳說：已納入一般召喚池，權重維持傳說低機率。'
          : job.pool === 'ultra-future'
            ? '四轉規劃：後續主角四轉內容開放後再納入常駐傳說池，目前無法抽取。'
            : job.pool === 'ultra-limited'
              ? '限定預告：目前規劃為未來活動或限定傳說池，一般招募不會開放。'
              : '傳說預告：目前尚未進入一般召喚池，後續依對應卡池解鎖規劃開放。';
  const combat = job.combat ? `血 ${job.combat.hp}｜攻 ${job.combat.atk}｜防 ${job.combat.def}${job.combat.heal ? `｜治療 ${job.combat.heal}` : ''}｜屬性 ${attackTypeLabel(job.attackType)}` : '無戰鬥定位';
  openModal(`
    <div class="job-preview-modal rarity-border-${rarityId}">
      <div class="preview-hero-card">
        <div class="preview-avatar">${avatarHtml(job.id, rarityId)}</div>
        <div>
          <h2 class="rarity-${rarityId}">${job.name}</h2>
          <p>定位：${job.line || (job.type === 'special' ? '特殊召喚角色' : '生活生產系')}｜稀有度：<span class="preview-rarity-text rarity-${rarityId}">${rarity.name}</span></p>
          <p>技能：${job.skill ? `${job.skill.name}：${job.skill.desc}` : '無主動技能'}</p>
          <p class="muted">被動：${jobPassive(job.id).desc || '一般作戰單位'}</p>
          <p class="muted">${combat}</p>
          <p class="muted">${lockedNote}</p>
        </div>
      </div>
      ${job.reference ? `<img class="preview-ref-large" src="${job.reference}" alt="${job.name}完整參考圖" loading="lazy" decoding="async"/>` : ''}
      <div class="unit-actions"><button data-close>關閉預覽</button></div>
    </div>`, { hideClosePreview: true });
}

function openEventBossPreview(bossId) {
  const boss = EVENT_BOSSES.find(b => b.id === bossId);
  if (!boss) return;
  const combat = `預計血量 ${boss.plannedHp}｜預計攻擊 ${boss.plannedAtk}｜預計戰力 ${boss.plannedPower}｜弱點：${boss.weakness.map(attackTypeLabel).join('、')}`;
  const statusText = boss.status === 'active' ? '原型試戰開放｜正式活動獎勵與開放時間待定' : '活動未開放';
  openModal(`
    <div class="job-preview-modal rarity-border-eventEpic">
      <div class="preview-hero-card">
        <div class="preview-avatar">${monsterAvatarHtml(boss)}</div>
        <div>
          <h2 class="rarity-eventEpic">${boss.name}</h2>
          <p>定位：${boss.title}｜狀態：${statusText}</p>
          <p>技能：${boss.skills.join('、')}</p>
          <p class="muted">${combat}</p>
          <p class="muted">${boss.desc}</p>
          <p class="muted">${boss.unlock}</p>
        </div>
      </div>
      ${boss.reference ? `<img class="preview-ref-large" src="${boss.reference}" alt="${boss.name}完整參考圖" loading="eager"/>` : ''}
      <div class="unit-actions"><button data-action="start-event-boss" data-id="${boss.id}">原型試戰（25 體力）</button><button data-close>關閉預覽</button></div>
    </div>`, { hideClosePreview: true });
}

function openZoneBossPreview(bossId) {
  const boss = BOSS_PROFILES[bossId];
  if (!boss) return;
  const combat = `大世界血量 ${boss.world.hp}｜大世界攻擊 ${boss.world.atk}｜大世界戰力 ${boss.world.power}｜弱點：${boss.weakness.map(attackTypeLabel).join('、')}`;
  openModal(`
    <div class="job-preview-modal rarity-border-eventEpic">
      <div class="preview-hero-card">
        <div class="preview-avatar">${monsterAvatarHtml(boss)}</div>
        <div>
          <h2 class="rarity-eventEpic">${boss.name}</h2>
          <p>種族：${boss.race}｜定位：區域首領</p>
          <p class="muted">${boss.trait}</p>
          <p class="muted">${combat}</p>
        </div>
      </div>
      ${boss.reference ? `<img class="preview-ref-large" src="${boss.reference}" alt="${boss.name}完整參考圖" loading="eager"/>` : ''}
      <div class="unit-actions"><button data-close>關閉預覽</button></div>
    </div>`, { hideClosePreview: true });
}

// v837：卡池 54 張卡一次全展開太長，給一排稀有度篩選（保留選擇，重繪後仍生效）。
let gachaPoolFilter = 'all'; let poolShowAll = false; // v1181 卡池預設只展開前12張抓重點
function applyPoolFilter() { // v1181 預設收合長清單：未按顯示全部只露前12張符合篩選的卡
  const box = document.getElementById('gachaContent');
  if (!box) return;
  let shown = 0;
  box.querySelectorAll('.gj-pj').forEach(card => {
    const hit = gachaPoolFilter === 'all' || card.dataset.rarity === gachaPoolFilter;
    const over = hit && !poolShowAll && shown >= 12; // v1181 預設前12張
    if (hit && !over) shown += 1;
    card.classList.toggle('pf-off', !hit || over);
    card.style.display = (!hit || over) ? 'none' : ''; // v1182 inline 兜底：真檔卡池 54 全展開，CSS 快取/特異性蓋不過時也收合
  });
  const moreBtn = box.querySelector ? box.querySelector('[data-action="pool-show-all"]') : null;
  if (moreBtn) moreBtn.textContent = poolShowAll ? '收合卡池（只看前 12 張）' : '顯示全部卡池';
  box.querySelectorAll('.pf-btn').forEach(b => b.classList.toggle('is-on', (b.dataset.rarity || 'all') === gachaPoolFilter));
}

function renderGacha() {
  const box = document.getElementById('gachaContent');
  if (!box) return;
  if (pendingRecruit) {
    box.innerHTML = `<section class="gacha-hero gacha-fx-host" aria-live="polite"><h2>召喚演出進行中</h2><p class="muted">${pendingRecruit.stage}</p></section>`;
    return;
  }
  const entries = Object.entries(RARITIES);
  const unlocked = entries.filter(([, r]) => !r.pool && (!Number.isInteger(r.minStage) || protagonistStage() >= r.minStage));
  const total = unlocked.reduce((sum, [, r]) => sum + r.weight, 0) || 1;
  const rarityHtml = entries.map(([id, r]) => {
    const locked = !r.pool && Number.isInteger(r.minStage) && protagonistStage() < r.minStage;
    const chance = locked ? 0 : r.weight / total * 100;
    const lockedText = r.pool === 'event' ? '活動限定｜尚未開放抽取' : r.pool === 'locked' ? '神話限定｜尚未開放抽取' : locked ? `主角${protagonistStageLabel(r.minStage)}解鎖` : `機率 ${chance.toFixed(1)}%｜基礎權重 ${r.weight}`;
    // v808：機率是玩家最想第一眼看到的數字，原本埋在 12px 灰字裡（「機率 3.0%｜基礎權重 30」）。
    return `<div class="gacha-rarity rarity-${id}">
      <div class="item-top"><strong>${r.name}</strong><span>數值 ×${r.mult}</span></div>
      ${locked ? '' : `<div class="rarity-chance"><b>${chance.toFixed(1)}%</b><span>出現機率</span></div>`}
      <div class="muted">${lockedText}</div>
    </div>`;
  }).join('');

  const poolJobs = availableRecruitJobs();
  const homeJobs = homePoolPreviewJobs();
  const poolTotal = poolJobs.reduce((sum, job) => sum + recruitJobWeight(job), 0) || 1;
  const previewJobs = JOBS.filter(j => j.preview);
  const previewHtml = previewJobs.map(job => {
    const rarityId = jobDisplayRarityId(job);
    const rarity = RARITIES[rarityId] || RARITIES.secret;
    const eventOnly = job.preview === 'event';
    const status = eventOnly
      ? '活動限定｜目前未開放'
      : job.preview === 'mythic'
        ? '神話｜目前未開放'
        : job.pool === 'ultra-future'
          ? '四轉傳說｜常駐池'
          : job.pool === 'ultra-limited'
            ? '限定傳說｜活動池'
            : '未來卡池預告';
    const combat = job.combat ? `血 ${job.combat.hp}｜攻 ${job.combat.atk}｜防 ${job.combat.def}${job.combat.heal ? `｜治療 ${job.combat.heal}` : ''}` : '無戰鬥定位';
    return `<button type="button" class="gacha-job preview-job rarity-border-${rarityId}" data-action="preview-job" data-id="${job.id}">
      <img class="preview-thumb" src="${job.reference}" alt="${job.name}完整參考圖" loading="lazy" decoding="async"/>
      <span class="job-copy">
        <span class="item-top"><strong class="rarity-${rarityId}">${job.name}</strong><span class="muted"><span class="preview-rarity-text rarity-${rarityId}">${rarity.name}</span>｜${status}</span></span>
        <span class="muted">${job.line}｜${attackTypeLabel(job.attackType)}｜${combat}</span>
        <span class="muted">${job.skill ? `${job.skill.name}：${job.skill.desc}` : ''}</span>
        <span class="preview-open">✦ 打開完整瀏覽圖</span>
      </span>
    </button>`;
  }).join('');
  const eventBossHtml = EVENT_BOSSES.map(boss => {
    const combat = `預計血 ${boss.plannedHp}｜攻 ${boss.plannedAtk}｜戰力 ${boss.plannedPower}｜弱點 ${boss.weakness.map(attackTypeLabel).join('、')}`;
    return `<button type="button" class="gacha-job preview-job rarity-border-eventEpic" data-action="preview-event-boss" data-id="${boss.id}">
      <img class="preview-thumb" src="${boss.reference}" alt="${boss.name}完整參考圖" loading="lazy" decoding="async"/>
      <span class="job-copy">
        <span class="item-top"><strong class="rarity-eventEpic">${boss.name}</strong><span class="muted">活動 BOSS｜${boss.unlock}</span></span>
        <span class="muted">${boss.title}｜${combat}</span>
        <span class="muted">技能：${boss.skills.join('、')}</span>
        <span class="preview-open">✦ 打開完整瀏覽圖</span>
      </span>
    </button>`;
  }).join('');
  const jobHtml = homeJobs.map(job => {
    const owned = [...state.roster, ...(state.reserveRoster || [])].some(h => h.job === job.id) || (Number(state.codex?.[job.id]) || 0) > 0; // v1176 卡池已擁有與抽卡計數同口徑
    const locked = !jobUnlocked(job);
    const rarity = jobDisplayRarity(job);
    const rarityId = jobDisplayRarityId(job);
    const weight = recruitJobWeight(job);
    const chance = locked ? 0 : weight / poolTotal * 100;
    const typeLabel = jobTypeLabel(job);
    const prod = productionBonusText({ uid: -1, job: job.id, type: job.type, level: 1, stars: 0, rarity: rarityId, rarityMult: RARITIES[rarityId]?.mult || 1, jobBase: job }); // v1169 與卡面同一計算（該稀有度 Lv.1）
    const attackLabel = attackTypeLabel(job.attackType);
    const combat = job.combat ? `屬性：${attackLabel}｜血 ${job.combat.hp}｜攻 ${job.combat.atk}｜防 ${job.combat.def}${job.combat.heal ? `｜治療 ${job.combat.heal}` : ''}` : `屬性：${attackLabel}｜無戰鬥定位`;
    const guardianText = job.type === 'final' && !job.draft ? '<div class="muted">守城特化：駐守時獲生命與防禦強化；大世界不保留額外加成。</div>' : job.draft ? '<div class="muted">草稿規劃：前置轉職鏈與守城定位待後續規劃。</div>' : '';
    const referenceThumb = job.reference ? `<img class="preview-thumb" src="${job.reference}" alt="${job.name}參考圖" loading="lazy" decoding="async"/>` : '';
    const cardClass = `gj-pj gacha-job ${owned ? 'owned' : ''} ${job.type}${job.reference ? ' preview-job' : ''} rarity-border-${rarityId}${locked ? ' preview-job' : ''}`;
    const cardOpen = job.reference ? `data-action="preview-job" data-id="${job.id}"` : '';
    const statusText = owned ? '已擁有' : locked ? `未開放｜主角${protagonistStageLabel(job.unlockStage || 0)}解鎖` : `機率 ${chance.toFixed(1)}%`;
    // v836：卡池卡片改成「稀有度色帶 + 徽章 + 三格數值 + 標籤」四段式。
    // 原本 40 張共用 8 張重複縮圖、資訊全串成「｜」長句，五欄並排看不出稀有度差異。
    const statsHtml = job.combat
      ? `<div class="gj-stats">
          <span class="gj-stat"><i>❤</i><b>${job.combat.hp}</b></span>
          <span class="gj-stat"><i>⚔</i><b>${job.combat.atk}</b></span>
          <span class="gj-stat"><i>🛡</i><b>${job.combat.def}</b></span>
          ${job.combat.heal ? `<span class="gj-stat is-heal"><i>✚</i><b>${job.combat.heal}</b></span>` : ''}
          <span class="gj-attr">屬性：${attackLabel}</span>
        </div>`
      : `<div class="gj-stats"><span class="gj-attr">屬性：${attackLabel}｜無戰鬥定位</span></div>`;
    return `<button type="button" class="${cardClass}" ${cardOpen} data-rarity="${rarityId}" title="${job.name}｜${rarity.name}｜${typeLabel}">
      <span class="gj-head">
        <span class="gj-badge">職</span>
        <span class="gj-id">
          <span class="gj-name rarity-${rarityId}">${job.name}</span>
          <span class="gj-tags">
            <span class="gj-tag tag-kind">${typeLabel}</span>
            <span class="gj-tag tag-rar rarity-${rarityId}"><span class="job-stars" aria-hidden="true">✦ ◇ ✦</span><span class="preview-rarity-text rarity-${rarityId}">${rarity.name}</span></span>
            <span class="gj-tag tag-state${owned ? ' is-owned' : locked ? ' is-lock' : ''}">${statusText}</span>
          </span>
        </span>
      </span>
      ${statsHtml}
      <span class="gj-prod">${prod}</span>
      ${job.skill ? `<span class="gj-skill">「${job.skill.name}」</span>` : ''}
      ${job.desc ? `<span class="gj-desc">${job.desc}</span>` : ''}
      ${guardianText ? `<span class="gj-desc is-note">${guardianText.replace(/<\/?div[^>]*>/g, '')}</span>` : ''}
      ${job.reference ? `<span class="gj-open">點開參考圖 ›</span>` : ''}
    </button>`;
  }).join('');

  const full = combatRosterCount() >= rosterCap();
  const poorSingle = state.resources.coin < SUMMON_SINGLE_COST || state.stamina < SUMMON_SINGLE_STAMINA;
  const poorTen = state.resources.coin < SUMMON_TEN_COST || state.stamina < SUMMON_TEN_STAMINA;
  const disabledSingle = poorSingle;
  const disabledTen = poorTen;
  const reasonSingle = poorSingle ? '單次召喚金幣或體力不足' : full ? `單次召喚（名額已滿 → 新同伴進候補 ${state.reserveRoster?.length || 0} 人）` : '單次召喚';
  const reasonTen = poorTen ? '十連召喚金幣或體力不足' : full ? `十連召喚｜金幣 7.5 折（省 200）（名額已滿 → 新同伴進候補）` : '十連召喚｜金幣 7.5 折（省 200）';

  box.innerHTML = `
    <section class="gacha-hero">
      <div>
        <span class="gacha-kicker">STAR REALM SUMMON ARCHIVE</span>
        <h2>星界召喚台</h2>
        <p class="summon-sub">單抽 ${SUMMON_SINGLE_COST} 金・${SUMMON_SINGLE_STAMINA} 體｜十連 ${SUMMON_TEN_COST} 金・${SUMMON_TEN_STAMINA} 體（7.5 折，省 200）｜金幣 ${Math.floor(state.resources.coin)}｜體力 ${state.stamina}</p>
        <p class="summon-rates">稀有度機率｜${entries.map(([id,r])=>{const locked=!r.pool&&Number.isInteger(r.minStage)&&protagonistStage()<r.minStage; const chance=locked?0:r.weight/total*100; return r.pool?`${r.name} 未開放`:locked?`${r.name} 主角${protagonistStageLabel(r.minStage)}解鎖`:`${r.name} ${chance.toFixed(1)}%`;}).join('｜')}</p>
        <ul class="summon-points">
          <li><b>消耗</b>單抽 ${SUMMON_SINGLE_COST}｜十連 ${SUMMON_TEN_COST}</li>
          <li><b>重複</b>升星 +8%｜上限 5 星</li>
          <li><b>卡池</b>基礎／資深／稀有／菁英</li>
        </ul>
        <details class="summon-detail" ${state.ui?.summonDetailOpen?'open':''} ontoggle="state.ui.summonDetailOpen=this.open"><summary>完整規則與開放規劃</summary>
          <p class="muted">召喚台會先展開星空召喚陣與星塵卡包；卡包集結完成後會化為漂浮的星靈卡片，點擊卡片才會打開揭示結果。卡池包含基礎、資深、稀有、菁英與里程碑支援家園 NPC，以及低機率特殊角色；傳說、史詩、神話與活動神話保留給未來戰鬥預覽或活動角色。主角轉職分支不進入抽取，後續依主角轉職階段或家園進度規劃對應開放。單次召喚消耗 ${SUMMON_SINGLE_COST} 金幣與 ${SUMMON_SINGLE_STAMINA} 體力；十連召喚金幣 7.5 折（省 200）為 ${SUMMON_TEN_COST}，體力 ${SUMMON_TEN_STAMINA}。抽到重複同職會轉為該職業最高等級同伴升星（每星數值 +8%，上限 5 星）；滿星後重複才依稀有度轉成卡片碎片，高稀有度額外給結晶。</p>
        </details>
      </div>
      <div class="gacha-status"><span>同伴 ${rosterCapText()}</span><span>金幣 ${Math.floor(state.resources.coin)}</span><span>體力 ${state.stamina}</span></div>
      ${(() => {
        const sp = staminaPurchaseInfo();
        if (sp.used >= STAMINA_PURCHASE.dailyLimit) return `<p class="muted summon-gap">今天的體力兌換已用完（${sp.used}/${STAMINA_PURCHASE.dailyLimit}），明天重置。</p>`;
        return `<p class="muted summon-gap">金幣換體力：${STAMINA_PURCHASE.coin} 金 → ${STAMINA_PURCHASE.stamina} 體力（今天 ${sp.used}/${STAMINA_PURCHASE.dailyLimit}）`
          + ` <button class="ghost small" data-action="buy-stamina" ${sp.canBuy ? '' : 'disabled'}>${sp.fullStamina ? '體力已滿' : sp.poor ? '金幣不足' : `換 ${STAMINA_PURCHASE.stamina} 體力`}</button></p>`;
      })()}
      <div class="summon-button-row">
        <button class="primary ritual-summon-btn" data-action="recruit" ${disabledSingle ? 'disabled' : ''}>${disabledSingle ? reasonSingle : `單次召喚｜${SUMMON_SINGLE_COST} 金幣・${SUMMON_SINGLE_STAMINA} 體力`}${full && !disabledSingle ? '（名額已滿→候補）' : ''}</button>
        <button class="secondary ritual-summon-btn" data-action="recruit-ten" ${disabledTen ? 'disabled' : ''}>${disabledTen ? reasonTen : `十連召喚｜${SUMMON_TEN_COST} 金幣・${SUMMON_TEN_STAMINA} 體力（7.5 折，省 200）`}${full && !disabledTen ? '（名額已滿→候補）' : ''}</button>
      </div>
      ${(() => {
        const gapCoin = Math.max(0, SUMMON_TEN_COST - Math.floor(state.resources.coin));
        const gapStam = Math.max(0, SUMMON_TEN_STAMINA - state.stamina);
        if (!gapCoin && !gapStam) return '<p class="muted summon-gap">✦ 金幣與體力已足夠十連，可以直接開十抽。</p>';
        const perNight = 15 + Number(state.day || 1) * 3;
        const nights = Math.max(1, Math.ceil(gapCoin / Math.max(1, perNight)));
        return `<p class="muted summon-gap">距離十連還差 金幣 ${gapCoin}／體力 ${gapStam}（收入來源：守城、大世界戰鬥掉落、每日補給）。</p>`; // v895：拿掉晚數估算
      })()}
      <div class="effect-preview-row ritual-preview-panel">
        <span class="muted">開卡預覽</span>
        <button class="secondary rarity-common" data-action="preview-rarity" data-id="common">普通星光預覽</button>
        <button class="secondary rarity-rare" data-action="preview-rarity" data-id="rare">稀有藍光預覽</button>
        <button class="secondary rarity-holo" data-action="preview-rarity" data-id="holo">菁英奶茶光暈預覽</button>
        <button class="secondary rarity-ultra" data-action="preview-rarity" data-id="ultra">傳說金輝預覽</button>
        <button class="secondary rarity-secret" data-action="preview-rarity" data-id="secret">史詩紫曜預覽</button>
        <button class="secondary rarity-eventEpic" data-action="preview-rarity" data-id="eventEpic">活動神話赤光預覽</button>
        <button class="secondary rarity-ultra" data-action="preview-ten">十連翻牌預覽</button>
      </div>
    </section>
    <section class="gacha-columns">
      <div class="gacha-side"><h3>稀有度與機率</h3><div class="gacha-rarity-grid">${rarityHtml}</div></div>
      <div class="gacha-pool"><h3>本期家園建設與特殊角色</h3>
        <div class="pool-filters">
          <button class="pf-btn${gachaPoolFilter === 'all' ? ' is-on' : ''}" data-action="pool-filter" data-rarity="all">全部 <b>${homeJobs.length}</b></button>
          ${[...new Set(homeJobs.map(j => jobDisplayRarityId(j)))].map(rid => {
            const n = homeJobs.filter(j => jobDisplayRarityId(j) === rid).length;
            return `<button class="pf-btn rarity-${rid}${gachaPoolFilter === rid ? ' is-on' : ''}" data-action="pool-filter" data-rarity="${rid}">${(RARITIES[rid] && RARITIES[rid].name) || rid} <b>${n}</b></button>`;
          }).join('')}
          <button class="pf-btn" data-action="pool-show-all">顯示全部卡池</button>
        </div>
        <div class="card-row">${jobHtml}</div></div>
    </section>
    <section class="gacha-preview">
      <h3>傳說、神話與活動限定戰鬥 NPC 預覽</h3>
      <p class="muted">戰鬥預覽</p>
      <div class="preview-grid">${previewHtml}</div>
    </section>
    <section class="gacha-preview">
      <h3>活動 BOSS 預覽（尚未開放）</h3>
      <p class="muted">活動預覽</p>
      <div class="preview-grid">${eventBossHtml}</div>
    </section>`;
  applyPoolFilter();
}

function resourceChip(key, value, cap = 0) {
  const icon = RESOURCE_ICONS[key] || '物';
  const amount = Math.floor(value || 0);
  const hasCap = cap > 0 && key !== 'coin';
  const capText = hasCap ? `/${cap}${amount > cap ? '（已滿倉，生產暫停累積）' : ''}` : ''; // v1175 超上限明講
  // v840：12 顆資源 chip 只寫「520/520」，滿倉跟快空看起來一樣。
  // 在 pill 底部畫一條容量細條（2px），滿倉轉金邊＋金色數值。
  const pct = hasCap ? Math.min(1, amount / cap) : -1;
  const full = pct >= 0.998;
  const style = hasCap ? ` style="--fill:${pct.toFixed(3)}"` : '';
  const title = `${RESOURCE_LABELS[key]} ${amount}${capText}${full ? '（已滿倉，生產暫停累積）' : hasCap ? `（剩 ${cap - amount}）` : ''}`;
  return `<span class="resource res-${key}${full ? ' is-full' : ''}"${style} title="${title}"><span class="res-icon" aria-hidden="true">${icon}</span><span class="res-copy">${RESOURCE_LABELS[key]}</span><b>${amount}${capText}</b></span>`;
}

function resourceText(key, amount, prefix = '') {
  const icon = RESOURCE_ICONS[key] || '物';
  const amountText = amount === '' || amount == null ? '' : ` ${prefix}${amount}`;
  return `${icon} ${RESOURCE_LABELS[key]}${amountText}`;
}

function resourceEntriesText(map, options = {}) {
  const sep = options.sep || '、';
  const prefix = options.prefix || '';
  return Object.entries(map || {}).map(([key, value]) => resourceText(key, value, prefix)).join(sep);
}

function resourceCostState(cost) {
  if (!cost) return { maxed: true, enough: false, missing: [], hint: '已滿級' };
  const missing = Object.entries(cost).map(([key, value]) => {
    const have = state.resources[key] || 0;
    return have >= value ? null : `${RESOURCE_LABELS[key] || key} 缺 ${value - have}`;
  }).filter(Boolean);
  // 城牆 Lv.2→3 開始要「砌石」、後期要「精製木材」，但缺料只寫「砌石 缺 1」，
  // 玩家完全不知道這兩種是工藝坊加工出來的（實測在建築視窗卡住）。
  const craftable = ['plank', 'stoneblock'].filter(key => missing.some(text => text.startsWith(`${RESOURCE_LABELS[key]} 缺`)));
  const craftHint = craftable.length ? `（到製作與鍛造 → 中級建材加工 ${craftable.map(key => RESOURCE_LABELS[key]).join('、')}）` : '';
  return { maxed: false, enough: missing.length === 0, missing, hint: missing.length ? `缺少：${missing.join('、')}${craftHint}` : '材料充足' };
}

function recipeCostState(rawCost) {
  const cost = adjustedRecipeCost(rawCost);
  return { cost, ...resourceCostState(cost) };
}

function recipeShortageText(rawCost) {
  return recipeCostState(rawCost).hint;
}

function recipePreview(recipeInput) {
  const recipe = typeof recipeInput === 'string'
    ? RECIPES.find(item => item.id === recipeInput) || EQUIP_CRAFT.find(item => item.id === recipeInput)
    : recipeInput;
  if (!recipe) return null;
  const costState = recipeCostState(recipe.cost);
  const costText = resourceEntriesText(costState.cost, { sep: ' / ' });
  const discount = Math.round(bestReputationBonus().craftDiscount * 100);
  let output = {};
  let outputText = '';
  let reference = {};
  let referenceText = '';
  const meta = {};
  if (recipe.equip) {
    const template = EQUIPMENT_POOL.find(item => item.id === recipe.equip);
    const qualityName = EQUIP_QUALITY[template?.quality]?.name || '一般';
    reference = decomposeReward({ quality: template?.quality || 'common', refine: 0 });
    output = { equipment: template?.name || recipe.name };
    outputText = `獲得 ${template?.name || recipe.name}（${qualityName}）`;
    referenceText = `無強化分解參考：${resourceEntriesText(reference)}`;
  } else if (recipe.result) {
    output = { ...recipe.result };
    outputText = `獲得 ${resourceEntriesText(recipe.result, { prefix: '×' })}；用於中期後家園與防禦設施升級`;
  } else if (recipe.id === 'ore') {
    output = { ore: 1 };
    outputText = '獲得強化礦石 ×1；用於裝備強化';
  } else if (recipe.id === 'socket-pack') {
    output = { card: 1 };
    reference = { coin: 11 };
    outputText = '獲得隨機鑲嵌卡 ×1（Lv.1）';
    referenceText = '出售參考 11 金；實際卡片效果隨機';
  } else if (recipe.id === 'repair-kit') {
    meta.wallMissing = Math.max(0, Math.round(state.defense.wall.maxHp - state.defense.wall.hp));
    output = { wallHp: meta.wallMissing };
    outputText = `修復城牆至滿耐久；目前缺口 ${meta.wallMissing} HP`;
  } else if (recipe.id === 'potion') {
    meta.injured = state.roster.filter(hero => hero.injured).length;
    output = { heal: meta.injured };
    outputText = `治療 ${meta.injured} 名受傷角色；未受傷則不產生材料收益`;
  } else {
    outputText = recipe.desc || '依配方說明生效';
  }
  const text = `配方預覽：成本 ${costText}（聲望折扣 ${discount}%）｜${outputText}${referenceText ? `｜${referenceText}` : ''}｜${costState.hint}`;
  return { recipeId: recipe.id, name: recipe.name, cost: costState.cost, enough: costState.enough, hint: costState.hint, output, reference, outputText, referenceText, meta, discount, text };
}

// v709：套裝是「要自己鍛造」的長期目標，工坊頂部先給一張總表，
// 不然玩家只會在掉落裡找散裝，永遠不知道有 4／5 件共鳴。
function setCollectionHtml() {
  const ownedTemplates = new Set(state.equipment.map(e => e.templateId));
  const rows = Object.entries(EQUIP_SETS).map(([setId, set]) => {
    const owned = set.pieces.filter(id => ownedTemplates.has(id)).length;
    const tiers = Object.keys(set.bonus).map(Number).sort((a, b) => a - b);
    const top = set.bonus[tiers[tiers.length - 1]];
    const equippedCount = Math.max(0, ...state.roster.map(h => (
      state.equipment.filter(e => Number(e.boundHero) === Number(h.uid) && e.set === setId).length
    )), 0);
    const skillId = Object.keys(SET_SKILLS).find(id => SET_SKILLS[id].setId === setId);
    const skill = skillId ? SET_SKILLS[skillId] : null;
    const skillNeed = skillId ? SET_SKILLS[skillId].need : 0;
    const skillLine = skill
      ? `<span class="set-skill">套裝技能 ${skillNeed} 件｜${skill.name}｜${skill.desc}</span>`
      : '';
    const tierLines = tiers.map(tier => `<span class="set-tier${equippedCount >= tier ? ' is-active' : ''}">${equippedCount >= tier ? '已啟動' : '未啟動'} ${tier} 件｜${set.bonus[tier].desc.replace(/^\d+ 件：/,'').split('、').map(x=>`<span class="set-bonus-part">${x}</span>`).join('')}</span>`).join('');
    const pieceLines = set.pieces.map(templateId => {
      const template = EQUIPMENT_POOL.find(e => e.id === templateId);
      const has = ownedTemplates.has(templateId);
      return `<span class="set-piece${has ? ' is-owned' : ''}">${template ? template.name : templateId}・${has ? '在庫' : '未鍛造'}</span>`;
    }).join('');
    return `<div class="set-row${owned >= tiers[0] ? ' is-live' : ''}">`
      + `<span class="set-name">${set.name}<em>${owned}/${set.pieces.length} 件在庫${equippedCount ? `・某人已穿 ${equippedCount} 件` : ''}</em></span>`
      + tierLines
      + skillLine
      + `<span class="set-pieces">${pieceLines}</span>`
      + `</div>`;
  }).join('');
  return `<div class="set-board"><div class="set-head">🧩 套裝圖鑑<span class="set-sub">同套 2／3／4／5 件逐階啟動</span></div><details class="set-desc"><summary>說明</summary><div class="muted">部件自己鍛造｜掉落只有散裝</div></details>${rows}</div>`;
}

function equipmentUpgradeState(e) {
  const nextQuality = EQUIP_QUALITY[e.quality]?.next;
  const upgradeRank = Object.keys(EQUIP_QUALITY).indexOf(e.quality);
  const upgradeCost = nextQuality ? { scrap: 3 + upgradeRank * 3, coin: 20 + upgradeRank * 20, essence: Math.max(0, upgradeRank) } : null;
  const refineCost = refineCostFor(e); // v1218 傳說以上含神色金屬
  const punchable = e.slots.length < punchMaxSlots(e);
  const punchCostMap = punchCost(e);
  const reforgeCost = { scrap: 2, coin: 20 };
  return {
    nextQuality,
    upgradeCost,
    refineCost,
    punchable,
    punchCost: punchable ? punchCostMap : null,
    reforgeCost,
    upgrade: resourceCostState(upgradeCost),
    refine: resourceCostState(refineCost),
    punch: punchable ? resourceCostState(punchCostMap) : { maxed: true, enough: false, missing: [], hint: '孔位已滿' },
    reforge: resourceCostState(reforgeCost)
  };
}

// v1179 手機子分頁：家園（建設/戰況/角色）、大世界（出征/行囊/戰場）、召喚（召喚/卡池/預覽）。
// 只切 data 屬性讓 CSS 顯示一區，內容全留 DOM；桌面 CSS 不套用、全部並排照舊。
let lastWorldModeForSubtab = 'idle';
function scrollPageTop() { // v1180 切頁/子分頁回頂部
  const go = () => { window.scrollTo(0, 0); if (document.documentElement) document.documentElement.scrollTop = 0; if (document.body) document.body.scrollTop = 0; };
  go(); requestAnimationFrame(go); setTimeout(go, 60);
}
function applyMobileSubtabs() {
  state.ui = state.ui || {};
  if (!['build','battle','roster'].includes(state.ui.homeTab)) state.ui.homeTab = 'build';
  if (!['field','bag','stage'].includes(state.ui.worldTab)) state.ui.worldTab = 'field';
  if (!['summon','pool','preview'].includes(state.ui.gachaTab)) state.ui.gachaTab = 'summon';
  // 野外開戰瞬間自動切戰場子分頁，玩家不用自己找；之後手動切換不被搶
  const wm = state.world?.mode || 'idle';
  if (wm !== lastWorldModeForSubtab) {
    if ((wm === 'combat' || wm === 'roam') && lastWorldModeForSubtab === 'idle') state.ui.worldTab = 'stage';
    lastWorldModeForSubtab = wm;
  }
  const set = (id, attr, val) => { const el = document.getElementById(id); if (el) el.dataset[attr] = val; };
  set('homePage', 'homeTab', state.ui.homeTab);
  set('worldPage', 'worldTab', state.ui.worldTab);
  set('gachaPage', 'gachaTab', state.ui.gachaTab);
  document.querySelectorAll('[data-action="mobile-subtab"]').forEach(btn => {
    btn.classList.toggle('active', state.ui[btn.dataset.group + 'Tab'] === btn.dataset.tab);
  });
}
function renderBattle() {
  const mode = state.page === 'gacha' ? 'gacha' : state.page === 'world' ? 'world' : 'home';
  state.worldMode = mode === 'gacha' ? state.worldMode : mode;
  document.body?.classList?.toggle('home-layout', mode === 'home'); if(document.body?.dataset) { document.body.dataset.phase=state.phase||'day'; document.body.dataset.page=mode; }
  applyMobileSubtabs(); // v1179 手機子分頁狀態同步
  const homePage = document.getElementById('homePage');
  const worldPage = document.getElementById('worldPage');
  const gachaPage = document.getElementById('gachaPage');
  if (homePage) homePage.classList?.toggle('hidden', mode !== 'home');
  if (worldPage) worldPage.classList?.toggle('hidden', mode !== 'world');
  if (gachaPage) gachaPage.classList?.toggle('hidden', mode !== 'gacha');
  document.querySelectorAll('[data-action="switch-page"]').forEach(btn => btn.classList?.toggle('active', btn.dataset.page === mode));
  syncRoBattleFrame();
  syncDefenseBattleFrame();

  const wall = state.defense.wall;
  document.getElementById('wallBar').style.width = `${Math.max(0, wall.hp / wall.maxHp * 100)}%`;
  document.getElementById('defPower').textContent = defensePower();
  document.getElementById('defenders').innerHTML = defenders().map(h => {
    const pos = POSITIONS[h.position] || POSITIONS.back;
    return `<span class="chip">${h.name} · ${pos.name}</span>`;
  }).join('') || '<span class="muted">無駐守英雄</span>';
  const defList = defenders();
  if (defList.length) {
    const noFront = !defList.some(h => h.position === 'front');
    document.getElementById('defenders').innerHTML += noFront
      ? `<button class="ghost small danger" data-action="auto-stances">沒有人站前排（怪物會直接打後排）· 依職業重排</button>`
      : `<button class="ghost small" data-action="auto-stances">依職業重排站位</button>`;
  }

  const enemy = state.enemy;
  document.getElementById('enemyBar').style.width = enemy ? `${Math.max(0, enemy.hp / enemy.maxHp * 100)}%` : '0%';
  document.getElementById('enemyPower').textContent = enemy ? enemy.power : 0;
  document.getElementById('enemyInfo').textContent = enemy ? `${enemy.count} 隻來犯怪物` : '夜晚結束後才會出現';
  document.getElementById('combatReport').textContent = enemy && enemy.lastDamage ? `本輪我方造成 ${enemy.lastDamage} 傷害，城牆承受 ${enemy.lastWallDamage || 0} 傷害` : '';

  const world = state.world;
  const zone = currentZone();
  document.getElementById('worldPower').textContent = worldPower();
  document.getElementById('worldSquad').innerHTML = worldDefenders().map(h => {
    const pos = POSITIONS[h.position] || POSITIONS.back;
    return `<span class="chip">${h.name} · ${pos.name}</span>`;
  }).join('') || '<span class="muted">尚未指派遠征角色</span>';
  const skillBar = document.getElementById('worldSkillBar');
  if (skillBar) skillBar.innerHTML = worldSkillBarHtml();
  const zoneSelect = document.getElementById('worldZoneSelect');
  if (zoneSelect) {
    zoneSelect.innerHTML = WORLD_ZONES.map(z => {
      const unlocked = zoneUnlocked(z);
      const lockReason = !unlocked ? ` · ${zoneLockReasonText(z)}` : '';
      return `<option value="${z.id}" ${z.id === zone.id ? 'selected' : ''} ${unlocked ? '' : 'disabled'}>${z.name} · ${z.level}${lockReason}</option>`;
    }).join('');
  }
  const zonePickerBtn = document.getElementById('worldZonePickerBtn'); if (zonePickerBtn) zonePickerBtn.textContent = `${zone.name} · ${zone.level}（點我換區）`; const zoneInfo = document.getElementById('worldZoneInfo');
  if (zoneInfo) {
    const lockText = zoneUnlocked(zone) ? '' : `｜${zoneLockReasonText(zone)}`;
    zoneInfo.textContent = `${zone.biome}${lockText}｜${String(zone.desc||'').split('。')[0]}`;
  }
  const worldStage = document.getElementById('worldStage');
  if (worldStage) worldStage.dataset.zone = zone.id;
  const worldTerrain = document.getElementById('worldTerrain');
  if (worldTerrain) {
    // v886：14 區都有專屬 RO 美術戰鬥地面圖（assets/maps/battle/），
    // 不再拿導覽地圖／SVG 程序圖當底，也不再壓暗模糊（見 home.css battle tone）。
    worldTerrain.style.backgroundImage = `url("../assets/maps/battle/battle-${zone.id}.webp")`;
    worldTerrain.style.backgroundPosition = 'center';
    worldTerrain.style.backgroundSize = 'cover';
    worldTerrain.style.backgroundRepeat = 'no-repeat';
    worldTerrain.dataset.tone = 'battle';
  }
  const record = document.getElementById('worldRecord');
  if (record) {
    const clearedCount = Object.keys(state.stats.clearedZones || {}).length;
    record.textContent = `戰績 勝${state.stats.worldWins || 0}/敗${state.stats.worldDefeats || 0}｜首領 ${state.stats.bossKills || 0}｜一般區域 ${WORLD_ZONES.filter(z=>!FINAL_ZONE_IDS.includes(z.id)&&z.chapter!==2&&state.stats.clearedZones?.[z.id]).length}/${regularZoneCount()}｜滅世 ${finalBossDefeatCount()}/${FINAL_ZONE_IDS.length}｜第二章 ${chapter2ClearedCount()}/8`; // v1185 一般19+滅世2+第二章8分開計
  }
  const readiness = document.getElementById('worldReadiness');
  if (readiness) readiness.innerHTML = worldReadinessHtml();
  document.getElementById('worldEnemyPower').textContent = world.active || world.mode === 'roam' ? world.enemyPower : 0;
  document.getElementById('worldEnemyInfo').textContent = world.mode === 'roam' ? `${world.enemies.length} 隻野外怪物，點選目標開戰` : world.active ? `${world.enemies.length} 隻野外怪物` : (world.cooldown > 0 ? `整頓中（${world.cooldown} 秒）` : '等待出發');
  document.getElementById('worldReport').textContent = String(world.report||'').split('。')[0];
  renderWorldLootPanel();
  const staminaNo = document.getElementById('staminaNo');
  if (staminaNo) staminaNo.textContent = state.stamina;
  const earlyNight = document.getElementById('earlyNight');
  // v864：原本這裡有 `|| defensePower() <= 0`，守軍 0 人時按鈕直接鎖死。
  // 實玩第 1 天：4 名同伴全在大世界，玩家想入夜只看到一顆灰按鈕、點不動、沒有任何說明，
  // 而 openNoDefenderModal（會解釋＋給召回遠征隊按鈕）只有按得下去才會出現。
  // 改成不鎖：按下去由 start-night 的守軍檢查接住，開那張有解法的彈窗。
  // v881：blocker 以前只換文字，按鈕本身沒有 disabled —— 「注意：還不能入夜」寫在那裡，玩家照樣按得下去。
  // 重壓波守軍 4 人就是這樣被打穿的。現在真的把按鈕鎖起來（每個 blocker 都有對應解法或硬打逃生門）。
  const nightBlockerNow = earlyNightBlocker();
  if (earlyNight) earlyNight.disabled = state.phase !== 'day' || state.postNight || state.world.mode !== 'idle' || Boolean(nightBlockerNow && !['no-defense','no-defense-world','thin-wall'].includes(nightBlockerNow.key)); // v917 入夜自動補守軍，不鎖死
  const earlyNightHint = document.getElementById('earlyNightHint');
  if (earlyNightHint) {
    const blocker = nightBlockerNow;
    const warning = blocker ? null : earlyNightWarning();
    const forecast = blocker ? null : nightSiegeForecast();
    const lines = [];
    // 每日補給放在最上面：玩家一開頁就要看到今天能領，不然永遠不會去點。
    if (staleTabBlocked && localOpsWhileStale > 0) { // v1173 首次進入/尚未操作不跳假 banner
      lines.push('注意：<strong>另一個分頁正在遊玩</strong>：本分頁正在同步最新存檔，請只在一個分頁遊玩'
        + ' <button class="ghost small" data-action="reload-page">重新整理載入最新</button>');
    }
    // 另一個分頁的存檔被覆蓋前已備份，給一顆回溯入口，免得玩家只能認賠。
    try {
      const otherRaw = localStorage.getItem(SAVE_OTHER_TAB_KEY);
      if (otherRaw) {
        const other = JSON.parse(otherRaw);
        const otherDay = Number(other?.day) || 0;
        // v1175：舊備份比目前舊就自動清掉，不常駐誘點回滾；只有比目前新才提示
        if (otherDay >= 2 && progressScore(other) <= progressScore(state)) { try{ localStorage.removeItem(SAVE_OTHER_TAB_KEY); }catch(e){} }
        else if (otherDay >= 2 && progressScore(other) > progressScore(state)) {
          lines.push(`♻️ 另一個分頁的存檔（第 ${otherDay} 天、${Array.isArray(other.roster) ? other.roster.length : 0} 名同伴）被備份了`
            + ` <button class="ghost small" data-action="restore-other-tab">改用這份</button>`);
        }
      }
    } catch (e) { /* 備份檔壞掉就當沒有 */ }
    // 新手十連改成首頁按鈕而不是自動彈窗：自動彈會蓋住整個畫面，
    // 玩家（和所有自動化流程）在選完之前什麼都不能做。
    if (!state.starterDraft || !state.starterDraft.done) {
      lines.push(`<strong>免費十連</strong>`
        + ` <button class="ghost small" data-action="open-starter">現在挑</button>`);
    }
    if (state.offlineReport) lines.unshift(`🌙 離線收益 ${state.offlineReport.minutes}分 金+${state.offlineReport.coin} EXP+${state.offlineReport.expEach}`); // v1179 首屏短句講明來源（無冒號、不被 hintRow 截斷）
    if (state.productionReward && (state.productionReward.members || []).length) {
      const prodTop = Object.entries(state.productionReward.resources || {}).filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]).slice(0, 2).map(([k, v]) => `${(RESOURCE_LABELS[k] || k).slice(0, 1)}+${v}`).join(' ');
      lines.unshift(`🏭 生產收益 ${prodTop} EXP+${state.productionReward.expGain || 0}`); // v1179 生產收益首屏短句
    }
    const giftInfo = dailyGiftInfo();
    if (giftInfo.canClaim) {
      const giftBonus = giftInfo.nextStreak % 7 === 0;
      lines.push(`🎁 今日補給`
        + ` <button class="ghost small" data-action="claim-daily-gift">領取</button>`);
    }
    // 存檔退回時，玩家只會覺得「進度不見了」；這裡直接給可點的救援入口。
    const snap = daySnapshotInfo();
    if (snap && snap.day >= 3 && Number(state.day) + 1 < snap.day) {
      lines.push(`♻️ 偵測到存檔退回第 ${state.day} 天（快照曾到第 ${snap.day} 天，${snap.roster} 名同伴）`
        + ` <button class="ghost small" data-action="restore-snapshot">回溯到第 ${snap.day} 天</button>`);
    }
    // 存檔被重置／覆蓋時，每日備份通常還在（除非整個 profile 被清）。直接把「有到第幾天」說出來。
    const dailyNewest = readDailyArchive().reduce((max, entry) => Math.max(max, Number(entry.day) || 0), 0);
    if (dailyNewest > Number(state.day) + 1) {
      lines.push(`💾 每日備份已到第 ${dailyNewest} 天（目前第 ${state.day} 天）`
        + ` <button class="ghost small" data-action="open-daily-archive">打開每日存檔</button>`);
    }
    // v874：實玩第 2 天，4 個人在大世界遠征、城牆只剩 4 人，首頁提示列一句話都沒講，
    // 直接按入夜就開打（少 4 個人守城），玩家打完才發現「怎麼這麼硬」。
    // 這裡在白天就把「有幾個人不在城牆上」講清楚，並給一鍵召回。
    if (state.phase === 'day' && !state.postNight) {
      const awayNow = worldDefenders();
      const wallNow = defenders();
      const keepCap = Math.min(fieldCap(), state.roster.filter(h => !h.injured).length);
      if (awayNow.length && wallNow.length < keepCap && !(blocker && String(blocker.key).startsWith('no-defense'))) {
        lines.push(`🌙 今晚守軍只有 ${wallNow.length}/${keepCap} 人：${awayNow.length} 名同伴（${awayNow.slice(0, 3).map(h => h.name).join('、')}${awayNow.length > 3 ? ' 等' : ''}）還在大世界`
          + (state.world.mode === 'idle'
            ? ` <button class="ghost small" data-action="recall-and-defend">召回並補滿守軍</button>`
            : `（遠征隊戰鬥中，打完就能召回）`)
          + (wallNow.length < 3 ? '｜注意：守軍不到 3 人，晚上很容易被圍攻' : ''));
      }
    }
    // v875：實玩第 6 天最大的坑——五座生產建築 plot 全是 null（從沒放上空地），
    // 家園產量 0，玩家卻在「⬆️ 一鍵升級」上把木材 90／石頭 60／鐵 20 花掉，
    // 家園任務「第一筆生產」也永遠卡著。這裡在首頁直接講清楚並給一鍵鋪設。
    const unplacedNow = unplacedProductionIds();
    if (unplacedNow.length) {
      if (unplacedNow.length === productionIdList().length) {
        lines.push(`🏠 尚無生產建築`
          + ` <button class="ghost small" data-action="place-production-set">${buildingIconHtml('farm', true)} 一鍵鋪設 ${unplacedNow.length} 座並派人</button>`);
      } else {
        lines.push(`${buildingIconHtml('farm', true)} 還有 ${unplacedNow.length} 座生產建築沒放上空地（${unplacedNow.map(id => `${buildingIconHtml(id, true)}${BUILDINGS[id].name}`).join('、')}）：放了才開始產出`
          + ` <button class="ghost small" data-action="place-production-set">${buildingIconHtml('farm', true)} 一鍵鋪設</button>`);
      }
    }
    // 實機：首領波撤退後玩家卡在「還不能入夜」，只看到「去治療」，
    // 完全不知道自己其實有 500 金幣、50 星辰塵、一堆沒穿的裝備與空著的空地。
    const struggling = Boolean(blocker) || Number(state.stats?.defeatStreak) > 0;
    const struggling0 = struggling;
    // v736：生產線停擺要講，否則玩家只會覺得「資源好慢」。
    try {
      const prod = productionStatus();
      // 所有建築都有人上班時，上面那段不會出現——但站著的可能不是生產職（戰鬥型上去只有基礎產量），
      // 玩家看到「生產線正常」卻沒有入口換人。這裡補一條。
      if (prod.list.length && !prod.idle.length) {
        const mismatched = prod.list.filter(row => row.hero && !row.hero.isPlayer
          && productionFitScore(row.hero, row.id) < 2
          && prod.idleHeroes.some(h => productionFitScore(h, row.id) > productionFitScore(row.hero, row.id)));
        if (mismatched.length) {
          lines.push(`${buildingIconHtml('farm', true)} ${mismatched.length} 座生產建築站著不對口的人（${mismatched.map(r => `${buildingIconHtml(r.id, true)}${r.name}：${r.hero.name}`).join('、')}），產量只有基礎值`
            + `；名冊還有 ${prod.idleHeroes.length} 位待命同伴`
            + ` <button class="ghost small" data-action="assign-idle-workers">換成對口的人</button>`);
        }
      }
      if (prod.list.length && prod.idle.length) {
        const idleNote = prod.idleHeroes.length
          ? `有 ${prod.idleHeroes.length} 位待命同伴可以上班`
          : '目前沒有待命同伴（守城／遠征佔滿），可先召回遠征隊';
        // v875：沒有遠征隊時也照樣出現「召回遠征隊待命」，按下去什麼都不會發生（實玩第 1 天 0 遠征）。
        const awayForProd = worldDefenders().length;
        // v876：遠征 0 人、守軍佔滿時，這句「可先召回遠征隊」是死路（實玩第 2–7 天每天都看到）。
        // 真正能做的只有兩件事：把守城的人調一個去生產（守軍少 1 人），或擴編同伴。
        const defenseCrew = state.roster.filter(h => !h.injured && h.assignment === 'defense');
        const noWayOut = !prod.idleHeroes.length && !awayForProd;
        // v876：抽人要有底線。守軍被抽到只剩 1 人也照樣給鈕，玩家連按六次就自廢武功。
        // 底線＝守城名額的 6 成（至少 3 人）；低於底線就不給鈕，改成請玩家擴編。
        const draftFloor = Math.max(3, Math.ceil(fieldCap() * 0.6));
        const canDraft = defenseCrew.length > draftFloor;
        // v876：守軍不一定「佔滿名額」（實玩抽人後 6／8 人還寫佔滿）。照實際人數講。
        const crewLine = defenseCrew.length >= fieldCap()
          ? `守軍 ${defenseCrew.length} 人已佔滿守城名額（上限 ${fieldCap()}）`
          : `守軍 ${defenseCrew.length} 人（名額上限 ${fieldCap()}）、遠征 0 人，名冊裡已經沒有閒人`;
        const note = noWayOut
          ? (canDraft
            ? `目前沒有待命同伴：${crewLine}。想多派人上班，只能把守城的一位調去生產（那一晚守軍少 1 人），或再招募同伴擴編。`
            : `目前沒有待命同伴：守軍 ${defenseCrew.length} 人已接近守城下限（${draftFloor} 人），不建議再抽人。先招募同伴（名冊上限 ${rosterCap()}）或升級兵營 +2 名額。`)
          : idleNote;
        lines.push(`${buildingIconHtml('farm', true)} 生產線停擺：${prod.idle.length}／${prod.list.length} 座沒人上班（${prod.idle.map(r => `${buildingIconHtml(r.id, true)}${r.name}`).join('、')}），這幾座現在 0 產出。${note}`
          + (prod.idleHeroes.length ? ` <button class="ghost small" data-action="assign-idle-workers">一鍵派待命同伴上班</button>` : '')
          + (awayForProd ? ` <button class="ghost small" data-action="recall-for-production">召回遠征隊待命（${awayForProd} 人）</button>` : '')
          + (noWayOut && canDraft ? ` <button class="ghost small" data-action="draft-defender-to-production">從守軍抽 1 人上工</button>` : ''));
      }
      // 倉庫滿了就沒有提示：實測 D149 木頭/石頭一直是 360/360，生產整段時間都在溢出浪費，
      // 玩家只會覺得「資源怎麼都不會動」。這裡直接講清楚並給升級入口。
      const capNow = resourceCap();
      const cappedRes = ['wood', 'stone', 'iron', 'leather', 'food'].filter(key => (Number(state.resources?.[key]) || 0) >= capNow);
      if (cappedRes.length) {
        // v876：倉庫沒放上空地時，「升級倉庫」按下去只會跳「先放上空地」，等於沒有出口。
        // 實玩第 2 天起木材／食物 120/120 連續 6 天，提示卻一直叫人升級倉庫。
        const wh = state.facilities?.warehouse;
        const whUnplaced = !wh?.plot;
        const freePlot = whUnplaced ? freePlotIds()[0] : null;
        lines.push(`${buildingIconHtml('warehouse', true)} 倉庫已經滿了（${cappedRes.map(key => `${resourceText(key, state.resources[key])}/${capNow}`).join('、')}）：再生產也只會溢出浪費`
          + (whUnplaced
            ? `；倉庫本身還沒放上空地（容量加成不生效）`
              + (freePlot ? ` <button class="ghost small" data-action="place-building" data-id="warehouse" data-plot="${freePlot}">先放倉庫</button>` : `，但目前沒有空地`)
            : (() => {
              // v876：玩家看到「倉庫滿了」只會按升級倉庫 → 跳一個要再看一次的彈窗。
              // 這裡直接寫出升級後容量與費用，材料夠就一鍵升，不夠才開詳情。
              const whDef = HOME_BUILDING_DEFS.find(def => def.id === 'warehouse');
              const whState = homeUpgradeState(whDef);
              const curCap = resourceCap();
              const nextCap = 120 + (Number(wh.level) + 1) * 80;
              const costText = resourceEntriesText(whState.cost, { sep: '／' });
              return whState.resource.enough
                ? `；升到 Lv.${Number(wh.level) + 1} 容量 ${curCap} → ${nextCap}（${costText}） <button class="ghost small" data-action="upgrade-facility" data-id="warehouse">一鍵升級倉庫</button>`
                : `；升到 Lv.${Number(wh.level) + 1} 容量 ${curCap} → ${nextCap} 需要 ${costText}（${whState.hint}） <button class="ghost small" data-action="building-detail" data-id="warehouse">看倉庫</button>`;
            })()));
      }
    } catch (err) { /* 待辦列不該讓整個首頁掛掉 */ }
    // v734：不只在連敗時才講。D145 實測：背包有 80 張卡沒鑲、數十件散裝沒穿，
    // 這些是「已經拿到卻沒變成戰力」的部分，平常就必須看得到入口。
    if (!struggling) {
      const looseCards = (state.socketCards || []).filter(card => !card.boundEquip).length;
      const looseGear = (state.equipment?.items || state.equipment || []).filter(it => it && !it.boundHero && !it.ownerUid).length;
      if (looseCards > 0 || looseGear > 0) {
        lines.push(`🧩 還沒變成戰力的庫存：未鑲卡片 ${looseCards} 張、沒人穿的裝備 ${looseGear} 件`
          + (looseGear > 0 ? ` <button class="ghost small" data-action="open-bag-loose-equip">看未穿裝備</button>` : '')
          + (looseGear > 1 ? ` <button class="ghost small" data-action="decompose-loose-gear">分解未穿的 ${looseGear} 件</button>` : '')
          + (looseCards > 0 ? ` <button class="ghost small" data-action="open-bag-loose-cards">看未鑲卡片</button>` : ''));
      }
    }
    if (struggling) {
      const unboundGear = (state.equipment?.items || []).filter(it => !it.ownerUid).length;
      lines.push(`📈 打不過就先練三件事：① 召喚卡池（金幣 ${Math.round(state.resources.coin)}／星辰塵 ${Math.round(state.resources.dust)}）`
        + (unboundGear > 0
          ? ` ② 背包還有 ${unboundGear} 件沒人穿的裝備，開背包給主角裝上（這一項影響最大）`
          : ' ② 背包目前沒有空閒裝備：先到首頁「製作與鍛造」做武器／鎧甲，再開背包裝給主角')
        + ` ③ 空地建 ${buildingIconHtml('tower', true)} 箭塔／${buildingIconHtml('wall', true)} 城牆（現在塔 ${state.defense?.tower?.plot ? '有' : '無'}、牆 ${state.defense?.wall?.plot ? '有' : '無'}）`
        + ` <button class="ghost small" data-action="switch-page" data-page="gacha">去召喚</button>`
        + ` <button class="ghost small" data-action="open-bag">開背包</button>`
        + ` <button class="ghost small" data-action="place-building">建城防</button>`);
    }
    // 連敗時真正的缺口常常不是裝備，而是「能上場的人太少」（兵營 Lv.1 只能帶 4 人）。
    if (Number(state.stats?.defeatStreak) >= 2 && (state.defense?.barracks?.plot || state.buildings?.barracks?.plot)) {
      lines.push(`⬆️ 連敗 ${state.stats.defeatStreak} 晚：現在最多帶 ${fieldCap()} 人上場，升級兵營可以多帶 2 人（等級越高怪也越難，但多一個人多一份承傷）`
        + ` <button class="ghost small" data-action="building-detail" data-id="barracks">看兵營</button>`);
    }
    // 候補裡躺著稀有主力（實機：蜜柑、進階藥劑師）時，首頁要能一鍵換進來。
    const benchReserve = Array.isArray(state.reserveRoster) ? state.reserveRoster : [];
    if (benchReserve.length) {
      const order = Object.keys(RARITIES);
      const bestRank = benchReserve.reduce((m, h) => Math.max(m, order.indexOf(h.rarity || 'common')), -1);
      // 比的是「隊上最弱的那位」：蜜柑與藥劑師同為稀有，用「隊上最好」比較永遠不會觸發。
      const rosterWorst = state.roster.reduce((m, h) => Math.min(m, order.indexOf(h.rarity || 'common')), 99);
      const bestOne = benchReserve.slice().sort((a, b) => order.indexOf(b.rarity || 'common') - order.indexOf(a.rarity || 'common'))[0];
      if (bestRank > rosterWorst) {
        lines.push(`🌟 候補裡有比隊上更好的同伴：${bestOne.name}（${RARITIES[bestOne.rarity]?.name || '普通'}）`
          + ` <button class="ghost small" data-action="swap-in-reserve">一鍵換進來</button>（會把隊上最弱的一位移到候補）`);
      }
    }
    const hurt = state.roster.filter(h => h.injured);
    if (hurt.length) {
      lines.push(`🩹 ${hurt.length} 名同伴受傷休養中（${hurt.map(h => h.name).join('、')}）：休養是免費的，但休養後不會自己回去守城。`
        + ` <button class="ghost small" data-action="heal-and-redefend">全部休養並重新駐守</button>`);
    }
    // 名額滿了 → 任務送來的治療職被塞進候補，玩家做完任務鏈、治療還是 0，卻完全看不到人在哪。
    const reserveList = Array.isArray(state.reserveRoster) ? state.reserveRoster : [];
    const cap = rosterCap();
    if (reserveList.length && combatRosterCount() >= cap) {
      const isHealer = (h) => Boolean(JOBS.find(j => j.id === h.job)?.skill) && heroSkillProfile(h) === 'heal';
      const healReserve = reserveList.filter(isHealer);
      // 原本這句是寫死的「守軍目前沒有治療」：實測把藥劑師換進守軍後，提示還是照寫，
      // 玩家會以為換人沒生效。改成只在守軍真的沒有治療職時才說。
      const healOnDefense = defenders().some(isHealer);
      const healNames = healReserve.length
        ? `，其中 ${healReserve.map(h => h.name).join('、')} 是治療職${healOnDefense ? '（守軍已有治療，可不換）' : '（守軍目前沒有治療）'}`
        : '';
      lines.push(`👥 同伴名額已滿 ${state.roster.length}/${cap}：${reserveList.length} 名候補（${reserveList.map(h => h.name).join('、')}）在隊伍外${healNames}`
        + ` <button class="ghost small" data-action="open-roster">到名單換人</button>`
        + `（名單裡對一位同伴按「移至候補」，再開系統 → 名冊「候補名單」召回想要的治療職）`
        // 兵營還沒放上地块时，「升级兵营」按钮点了完全没反应（没有 building-detail 可开）。
        + (state.buildings.barracks?.plot
          ? ` <button class="ghost small" data-action="building-detail" data-id="barracks">升級兵營 +2 名額</button>`
          : ` <button class="ghost small" data-action="place-building">建兵營 +2 名額</button>`));
    }
    // 城牆受損時給一顆直接修的按鈕：修理工具箱（木 5／石 3／碎片 2）原本藏在
    // 「製作與鍛造」的長表單裡，玩家撤退後根本不會想到要去那裡翻。
    const wall = state.defense?.wall || {};
    const wallMissing = Math.max(0, Math.round((wall.maxHp || 0) - (wall.hp || 0)));
    if (!blocker && wall.plot && wallMissing > 0) {
      const kit = RECIPES.find(r => r.id === 'repair-kit');
      const cost = adjustedRecipeCost(kit.cost);
      const canPay = Object.entries(cost).every(([k, v]) => (state.resources[k] || 0) >= v);
      const costText = Object.entries(cost).map(([k, v]) => `${RESOURCE_LABELS[k] || k} ${v}`).join('／');
      lines.push(canPay
        ? `${buildingIconHtml('wall', true)} 城牆 ${Math.max(0, Math.round(wall.hp))}/${wall.maxHp} 耐久（缺 ${wallMissing}）：`
          + ` <button class="ghost small" data-action="repair-wall">花 ${costText} 修滿</button>`
        : `${buildingIconHtml('wall', true)} 城牆 ${Math.max(0, Math.round(wall.hp))}/${wall.maxHp} 耐久：修理工具箱需要 ${costText}，目前材料不足`);
    }
    // 任務獎勵要回到「製作與鍛造」那一大段長表單最下面按「領取獎勵」才會發同伴。
    // 實測新手強化完裝備（stats.refined=1），任務說明寫「完成後進階藥劑師前來加入」，
    // 但 roster 還是只有 2 人、戰前一直提示「沒有治療角色」——玩家只會覺得壞了。
    const unlockedMilestones = MILESTONES.filter(m => {
      if (state.milestones.claimed[m.id]) return false;
      const prev = m.requires ? MILESTONES.find(x => x.id === m.requires) : null;
      return !prev || Boolean(state.milestones.claimed[prev.id]);
    });
    const claimable = claimableMilestoneList();
    if (claimable.length) {
      lines.push(`🎁 任務獎勵可領取：${claimable.map(m => m.name).join('、')}`
        + claimable.slice(0, 2).map(m => ` <button class="ghost small" data-action="claim-milestone" data-id="${m.id}">領取「${m.name}」</button>`).join(''));
    } else {
      // 實測新檔玩到第 7 天：贏了 6 晚、鑲嵌 1 次、強化 1 次，但一條任務都沒領 →
      // 整條鏈卡在「第一筆生產」沒領取，後面的伐木者／礦工／藥劑師全部拿不到，
      // 而任務面板埋在「製作與鍛造」的長表單底部，玩家根本不會發現。這裡直接把下一步說出來。
      const nextTodo = unlockedMilestones.find(m => !m.check(state));
      if (nextTodo) {
        const hintText = String(nextTodo.hint || nextTodo.desc || '').replace(/^操作：/, '').slice(0, 96);
        lines.push(`下一個家園任務「${nextTodo.name}」：${hintText}`
          + ` <button class="ghost small" data-action="open-milestones">看任務面板</button>`);
      }
    }
    // 存檔只在本機 localStorage：實測環境重置把第 65 晚整份存檔清成第 1 天（三份 key 一起沒）。
    // 遊戲有「匯出存檔碼」卻從不提醒，玩家不會主動備份 → 5 天沒匯出就在首頁提一次，並給可點入口。
    const exportMeta = readExportMeta();
    const exportGap = Number(state.day) - (exportMeta ? exportMeta.day : 0);
    // 每日自動下載打開後，備份已經會離開瀏覽器（下載夾的 prism-save-dayN.json），
    // 就不該再每天跳「你還沒匯出」；改成一天只提醒一次「備份在哪、怎麼還原」。
    const autoDl = state.ui?.dailyAutoDownload !== false;
    if (!blocker && state.day >= 3 && autoDl && dailyNewest >= 1) {
      lines.push(`💾 每日自動備份：第 ${dailyNewest} 天的 prism-save-day${dailyNewest}.json 已下載到瀏覽器下載資料夾（每天一份，localStorage 被清也能從檔案還原）`
        + ` <button class="ghost small" data-action="import-save">從檔案還原</button>`);
    } else if (!blocker && state.day >= 3 && exportGap >= 5) {
      lines.push(exportMeta
        ? `💾 上次匯出存檔是第 ${exportMeta.day} 天（已過 ${exportGap} 天）：存檔只在這台瀏覽器，重置或清快取就全丟`
          + ` <button class="ghost small" data-action="export-save">立即匯出</button>`
        : `💾 還沒匯出過存檔：進度只存在這台瀏覽器，清快取或換裝置就消失`
          + ` <button class="ghost small" data-action="export-save">匯出存檔碼</button>`);
    }
    // 名額沒補滿 / 主角裸裝：給玩家一鍵處理的入口，而不是只寫一行字叫他去翻名單。
    const healthyCount = state.roster.filter(h => !h.injured).length;
    if (!blocker && defenders().length < Math.min(fieldCap(), healthyCount)) {
      lines.push(`<button class="ghost small" data-action="auto-defenders">按戰力自動補滿守軍（${defenders().length}／${Math.min(fieldCap(), healthyCount)}）</button>`);
    }
    const mainHero = protagonistHero();
    if (!blocker && mainHero && state.equipment.filter(e => e.boundHero === mainHero.uid).length === 0) {
      lines.push(`<button class="ghost small" data-action="auto-equip-main">一鍵製作＋裝備主角</button>`);
    }
    // 實機 D103：一晚打贏但 5 個守軍全重傷，隔天「提早入夜」變灰，
    // 而 ⛔ 說明被排在一長串補給／練功建議的最後面（手機要滑到底才看得到），
    // 玩家只看到灰按鈕，以為遊戲壞了。改成：卡住時把原因放最上面，並直接給能按的按鈕。
    if (blocker) {
      const hurtNow = state.roster.filter(h => h.injured);
      const acts = [];
      const awayForActs = state.roster.filter(h => h.assignment === 'world' && !h.injured);
      // v876：野外巡邏／遭遇戰中卡住時，這裡給的是「按戰力補滿守軍」——按了對解除卡住毫無幫助。
      // 實玩：出征後 mode 停在 roam，入夜鈕灰掉，提示卻叫人補守軍，玩家只能亂點。
      if (blocker.key === 'thin-wall') acts.push(`<button class="ghost small" data-action="boss-night-force">仍要硬打（承擔全滅風險）</button>`);
      if (state.world.mode !== 'idle') acts.push(`<button class="ghost small" data-action="world-retreat">撤退回城（結束巡邏，今晚可入夜）</button>`);
      else if (hurtNow.length) acts.push(`<button class="ghost small" data-action="heal-and-redefend">全部休養並重新駐守</button>`);
      else if (awayForActs.length) acts.push(`<button class="ghost small" data-action="recall-and-defend">召回遠征隊並排守軍（${awayForActs.length} 人）</button>`);
      else if (defensePower() > 0) acts.push(`<button class="ghost small" data-action="auto-defenders">按戰力補滿守軍</button>`);
      lines.unshift(blocker.key === 'night' ? `第 ${state.day} 晚守城中（守軍 ${state.roster.filter(h => h.assignment === 'defense' && !h.injured).length} 人）` : `注意：還不能入夜：${blocker.text}${acts.length ? ' ' + acts.join(' ') : ''}`); // v895：夜晚顯示守城狀態，不顯示矛盾紅字
    }
    if (warning) lines.push(warning);
    const gearWarn = defenseGearWarning();
    if (gearWarn) lines.push(gearWarn);
    if (forecast) lines.push(forecast.text);
    // v826：原本四～六條提醒用 <br> 串成一大坨文字（含按鈕），在 1900px 寬的頁首讀不下去。
    // 改成每條一張 .hint-row 卡片行：左圖示徽章、中間文字、右側動作。
    // 同上（v826）：超過 4 條時只展開前 4 條，其餘收進「還有 N 條」，避免右側一直出現滾動條。
    const hintRow = line => {
      const m = String(line).match(/^([\p{Emoji_Presentation}\u2600-\u27bf\u2b00-\u2bff\uFE0F\u200d\u{1F300}-\u{1FAFF}]+)\s*([\s\S]*)$/u);
      const icon = m ? m[1].trim() : '\u2022';
      let body = (m ? m[2].trim() : String(line)).replace(/<img[^>]*>/g, ''); const btn = body.match(/<button[\s\S]*$/); const btnHtml = btn ? btn[0] : ''; let txt = btn ? body.slice(0, btn.index) : body; txt = txt.split('：')[0].slice(0, 24); body = txt + (btnHtml ? ' ' + btnHtml : '');
      return `<div class="hint-row"><span class="hint-ico" aria-hidden="true">${icon}</span><span class="hint-body">${body}</span></div>`;
    };
    // v1164：存檔回溯入口必須首屏可見可點，不能收進「還有 N 條」。
    const restoreIdx = lines.findIndex(l => String(l).includes('restore-snapshot'));
    if (restoreIdx > 0) lines.unshift(lines.splice(restoreIdx, 1)[0]);
    const otherIdx = lines.findIndex(l => String(l).includes('restore-other-tab'));
    if (otherIdx > 0) lines.unshift(lines.splice(otherIdx, 1)[0]); // v1176 舊備份回溯入口首屏可見可點
    // v1179 離線/生產收益短句釘首屏展開，不收進「還有 N 條」
    const gainLines = lines.filter(l => String(l).includes('離線收益') || String(l).includes('生產收益'));
    gainLines.forEach(l => lines.splice(lines.indexOf(l), 1));
    lines.unshift(...gainLines);
    const headCount = Math.min(3, Math.max(1, gainLines.length)); // v919 首屏只展開1條，收益短句例外全展開
    const head = lines.slice(0, headCount).map(hintRow).join('');
    const rest = lines.slice(headCount);
    const hintHtml = rest.length
      ? `<p class="hint-sub">提醒 ${lines.length} 條｜第 ${state.day} 天</p>${head}<details class="hint-more" ${state.ui?.hintMoreOpen?'open':''} ontoggle="state.ui.hintMoreOpen=this.open"><summary>還有 ${rest.length} 條｜共 ${lines.length} 條</summary>${rest.map(hintRow).join('')}</details>`
      : `<p class="hint-sub">提醒 ${lines.length} 條｜第 ${state.day} 天</p>${head}`;
    if (earlyNightHint._lastHtml !== hintHtml) { earlyNightHint.innerHTML = hintHtml; earlyNightHint._lastHtml = hintHtml; } // v1169 每秒 render 不重建，否則 hint 內按鈕點擊被吃掉
    earlyNightHint.classList.toggle('hidden', !lines.length);
    earlyNightHint.classList.toggle('blocked', Boolean(blocker));
    earlyNightHint.classList.toggle('partial', !blocker && Boolean(warning || (forecast && forecast.ratio < 0.8)));
    if (earlyNight) earlyNight.title = String(blocker ? blocker.text : (warning || (forecast ? forecast.text : '進入夜晚守城'))).replace(/<[^>]*>/g, ''); // v1169 title 不可含 img/button 原始 HTML
  }
  const morningBtn = document.getElementById('morningBtn');
  if (morningBtn) morningBtn.classList.toggle('hidden', !state.postNight);
  const worldStart = document.getElementById('worldStart');
  if (worldStart) {
    // v858：這裡原本有 `!worldDefenders().length`，導致新局第一次進大世界時
    // 「探索野外」是 disabled — 按鈕只是灰著、沒有說明，玩家會一直點沒反應。
    // 隊伍空的狀況改由 startWorldSkirmish 接住（開出征名單並預填最強 4 人）。
    worldStart.disabled = state.phase !== 'day' || world.mode !== 'idle' || world.cooldown > 0 || state.stamina < 15;
    worldStart.textContent = world.mode === 'combat' ? '遭遇戰進行中' : world.mode === 'roam' ? '自動索敵中' : world.cooldown > 0 ? `整頓中（${world.cooldown} 秒）` : '探索野外（15 體力）';
  }
  const worldBoss = document.getElementById('worldBoss');
  if (worldBoss) {
    worldBoss.disabled = state.phase !== 'day' || world.mode !== 'idle' || world.cooldown > 0 || state.stamina < 25;
    worldBoss.textContent = defenders().length ? '挑戰區域首領（25 體力）' : '先派防守再打首領（點我指派）';
    worldBoss.title = worldBoss.disabled ? (defenders().length ? '目前不能挑戰：白天、體力 25、野外閒置時才能挑戰' : '先派 1 人駐守防守，再挑戰首領') : '挑戰區域首領';
    if (worldStart) worldStart.title = worldStart.disabled ? '目前不能探索：白天、體力 15、野外閒置時才能出發' : '探索野外';
  }
  const worldHint = document.getElementById('worldActionHint');
  if (worldHint) {
    // 實機玩到第 26 天：守城每天強制、所有同伴都掛在城牆上，大世界永遠 0 人，
    // 「探索野外」一直是灰的。提示只寫「去左側同伴卡按大世界探索」，玩家要自己翻名單。
    // 這裡在提示後面直接給一顆「派一人隨隊」的按鈕。
    // 只有「野外 0 人」時才給這顆，會出現「已派 1 人（戰力 49）必輸卻沒有補人入口」的死角，
    // 改成野外不足 4 人、不在戰鬥中、而且戰力還不到這區預估水準時才顯示。
    const worldNowPower = worldDefenders().reduce((sum, h) => sum + combatPower(h), 0);
    const needWorldParty = worldDefenders().length < 4 && state.world.mode === 'idle'
      && worldNowPower < zoneThreatEstimate() * 1.15;
    const zoneNow = currentZone();
    const powerPartyTip = (zoneNow.requiresCleared && state.world.mode === 'idle' && worldNowPower < zoneThreatEstimate())
      ? ' <button class="ghost small" data-action="world-power-party">戰力優先組隊</button>' : '';
    const unboundGear = state.equipment.filter(e => e.boundHero == null).length;
    const gearTip = (unboundGear > 0 && state.world.mode === 'idle')
      ? ` <button class="ghost small" data-action="auto-gear">遠征隊換裝顧問（背包 ${unboundGear} 件）</button>` : '';
    const restoreTip = ((state.world.lastSquadUids||[]).length && !worldDefenders().length && state.world.mode === 'idle') ? ' <button class="ghost small" data-action="restore-squad">↩ 依原編制再出發</button>' : '';
    const staminaTip = (state.stamina < 15 && state.world.mode === 'idle' && state.phase === 'day')
      ? (() => { const sp = staminaPurchaseInfo(); return ` <button class="ghost small" data-action="buy-stamina" ${sp.canBuy ? '' : 'disabled'}>${sp.used >= STAMINA_PURCHASE.dailyLimit ? '今天換體力已用完，明天重置' : sp.poor ? `金幣不足換體力（要 ${STAMINA_PURCHASE.coin} 金）` : `用 ${STAMINA_PURCHASE.coin} 金換 ${STAMINA_PURCHASE.stamina} 體力（今天 ${sp.used}/${STAMINA_PURCHASE.dailyLimit}）`}</button>`; })() : '';
    const worldHintHtml = worldActionHintText() + staminaTip + restoreTip + (needWorldParty
      ? ' <button class="ghost small" data-action="world-auto-party">出征名單（自己挑人）</button>' : '') + powerPartyTip + gearTip;
    if (worldHint._lastHtml !== worldHintHtml) { worldHint.innerHTML = worldHintHtml; worldHint._lastHtml = worldHintHtml; } // v1169 同上，顧問/撤退按鈕點擊不被每秒重建吃掉
    worldHint.classList.toggle('blocked', Boolean(worldStartBlocker()));
    worldHint.classList.toggle('partial', !worldStartBlocker() && Boolean(worldBossBlocker()));
    // 實玩第 49 天：野外打完 13 隻要一分半，畫面上看不到「還剩幾隻」，
    // 只有 iframe 裡的血條在動。補一行擊退進度，玩家才知道還要打多久。
    const fightProgress = document.getElementById('worldFightProgress');
    if (fightProgress) {
      const total = (state.world.enemies || []).length;
      const aliveNow = (state.world.enemies || []).filter(u => u.hp > 0).length;
      const alivePower = (state.world.enemies || []).filter(u => u.hp > 0).reduce((sum, u) => sum + (u.power || 0), 0);
      fightProgress.textContent = (state.world.mode !== 'idle' && total)
        ? `已擊退 ${total - aliveNow}/${total}${aliveNow ? `｜剩 ${aliveNow} 隻・戰力 ${alivePower}` : '｜清場！'}`
        : '';
    }
  }

  const homeUnits = document.getElementById('units');
  if (homeUnits) homeUnits.className = `units ${state.phase}-scene big-world`;
  const worldUnits = document.getElementById('worldUnits');
  if (worldUnits) worldUnits.className = `units world-scene big-world`;
  renderUnits();
  const homeLog = document.getElementById('log');
  if (homeLog) homeLog.innerHTML = state.log.slice(0, 5).map(l => `<div>• ${String(l).replace(/Lv\.Lv\./g,'Lv.')}</div>`).join('');
  const worldLog = document.getElementById('worldLog');
  if (worldLog) worldLog.innerHTML = state.log.slice(0, 10).map(l => `<div>• ${String(l).replace(/Lv\.Lv\./g,'Lv.')}</div>`).join('');
}

function renderUnits() {
  const mode = state.page === 'gacha' ? 'gacha' : state.page === 'world' ? 'world' : (state.worldMode || 'home');
  if (mode === 'gacha') return;
  const box = document.getElementById(mode === 'world' ? 'worldUnits' : 'units');
  if (!box) return;
  let lineDefenders = [];
  let enemies = [];
  let defenderLabel = '駐守單位';
  let enemyLabel = '怪物單位';
  let emptyEnemy = '夜晚才會出現';

  if (mode === 'world') {
    defenderLabel = '遠征小隊';
    enemyLabel = '野外怪物';
    emptyEnemy = '等待出發';
    lineDefenders = state.world.mode === 'idle' ? worldDefenders().map(snapshotDefender) : state.world.defenders;
    enemies = state.world.enemies || [];
  } else {
    lineDefenders = state.battle?.defenders || [];
    if (!lineDefenders.length) lineDefenders = defenders().map(snapshotDefender);
    enemies = state.enemy?.units || [];
  }

  if (!lineDefenders.length && !enemies.length) { box.innerHTML = ''; return; }
  if (mode === 'world') box.className = `units world-scene big-world ${state.world.mode === 'combat' ? 'combat-active' : 'roam'}`;

  const unitHtml = (unit, isEnemy, index = 0, total = 0) => {
    const hp = Math.max(0, unit.hp);
    const pct = Math.max(0, Math.round(hp / unit.maxHp * 100));
    const dead = hp <= 0;
    const skill = unit.skill?.name ? `<span class="skill-bubble">${unit.skill.name}</span>` : '';
    const shield = unit.shieldTurns > 0 ? '<span class="skill-bubble shield">聖盾</span>' : '';
    const statusText = statusBubbles(unit);
    const spText = !isEnemy && typeof unit.sp === 'number' ? `<span class="skill-bubble sp">SP ${Math.round(unit.sp)}/${unit.maxSp || 100}</span>` : '';
    const damage = unit.lastDamage
      ? `<span class="damage-number ${unit.lastCrit ? 'crit' : ''} ${unit.lastWeak ? 'weak' : ''}">${unit.lastDamage}${unit.lastWeak ? ' 克制' : ''}</span>`
      : (unit.lastMiss ? '<span class="damage-number miss">閃避</span>' : '');
    const critLabel = unit.lastDamage && unit.lastCrit ? '<span class="crit-float">Critical!</span>' : '';
    const heal = unit.lastHeal ? `<span class="damage-number heal">+${unit.lastHeal}</span>` : '';
    const feedback = unit.lastHeal ? heal : unit.lastAttack ? '' : `${damage}${critLabel}`;
    const weaknessText = isEnemy ? weaknessLabelText(unit.weakness) : '';
    const attackText = !isEnemy && unit.attackType ? (ATTACK_TYPE_LABELS[unit.attackType] || unit.attackType) : '';
    const counterReady = !isEnemy && enemies.some(enemy => enemy.hp > 0 && exploitsWeakness(unit, enemy));
    const attackLine = attackText
      ? `<div class="unit-attack">屬性：${attackText}${counterReady ? '｜<strong>克制</strong>' : ''}</div>`
      : '';
    const portrait = !isEnemy ? avatarHtml(unit.job || 'knight', unit.rarity || 'common') : mode === 'world' ? enemySpriteHtml(unit) : monsterAvatarHtml(unit);
    const targeted = mode === 'world' && isEnemy && unit.eid === state.world.targetEid;
    const rankY = unit.position === 'front' ? 10 : unit.position === 'back' ? -10 : (index % 3 - 1) * 6;
    const approachClass = mode === 'world' && state.world.mode === 'combat' && state.world.approaching && !dead ? ' approaching' : '';
    const hitClass = !dead && unit.lastDamage ? ' recent-hit' : '';
    const critClass = !dead && unit.lastDamage && unit.lastCrit ? ' recent-crit' : '';
    const weakClass = !dead && unit.lastDamage && unit.lastWeak ? ' recent-weak' : '';
    const missClass = !dead && unit.lastMiss ? ' recent-miss' : '';
    const attackClass = !dead && unit.lastAttack ? ' recent-attack' : '';
    const summonerStageSprite = mode === 'world' && !isEnemy && unit.job === 'summoner' && [1, 2, 3, 4].includes(Number(unit.advanceStage)) ? `summoner-stage${unit.advanceStage}` : '';
const knightStageSprite = mode === 'world' && !isEnemy && unit.job === 'knight' ? (unit.advanceStage === 1 ? 'knight-stage1' : unit.advanceStage === 2 ? 'knight-stage2' : unit.advanceStage === 3 ? 'knight-stage3' : unit.advanceStage === 4 ? 'knight-stage4' : '') : '';
const beastriderStageSprite = mode === 'world' && !isEnemy && unit.job === 'beastrider' ? (unit.advanceStage === 1 ? 'beastrider-stage1' : unit.advanceStage === 2 ? 'beastrider-stage2' : unit.advanceStage === 3 ? 'beastrider-stage3' : unit.advanceStage === 4 ? 'beastrider-stage4' : '') : '';
const berserkerStageSprite = mode === 'world' && !isEnemy && unit.job === 'berserker' ? (unit.advanceStage === 1 ? 'berserker-stage1' : unit.advanceStage === 2 ? 'berserker-stage2' : unit.advanceStage === 3 ? 'berserker-stage3' : unit.advanceStage === 4 ? 'berserker-stage4' : '') : '';
const shadowbladeStageSprite = mode === 'world' && !isEnemy && unit.job === 'shadowblade' ? (unit.advanceStage === 1 ? 'shadowblade-stage1' : unit.advanceStage === 2 ? 'shadowblade-stage2' : unit.advanceStage === 3 ? 'shadowblade-stage3' : unit.advanceStage === 4 ? 'shadowblade-stage4' : '') : '';
const rogueStageSprite = mode === 'world' && !isEnemy && unit.job === 'rogue' ? (unit.advanceStage === 1 ? 'rogue-stage1' : unit.advanceStage === 2 ? 'rogue-stage2' : unit.advanceStage === 3 ? 'rogue-stage3' : unit.advanceStage === 4 ? 'rogue-stage4' : '') : '';
const priestStageSprite = mode === 'world' && !isEnemy && unit.job === 'priest' ? (unit.advanceStage === 1 ? 'priest-stage1' : unit.advanceStage === 2 ? 'priest-stage2' : unit.advanceStage === 3 ? 'priest-stage3' : unit.advanceStage === 4 ? 'priest-stage4' : '') : '';
const mageStageSprite = mode === 'world' && !isEnemy && unit.job === 'mage' ? (unit.advanceStage === 1 ? 'mage-stage1' : unit.advanceStage === 2 ? 'mage-stage2' : unit.advanceStage === 3 ? 'mage-stage3' : unit.advanceStage === 4 ? 'mage-stage4' : '') : '';
const archerStageSprite = mode === 'world' && !isEnemy && unit.job === 'archer' ? (unit.advanceStage === 1 ? 'archer-stage1' : unit.advanceStage === 2 ? 'archer-stage2' : unit.advanceStage === 3 ? 'archer-stage3' : unit.advanceStage === 4 ? 'archer-stage4' : '') : '';
const branchStageSprite = knightStageSprite || beastriderStageSprite || berserkerStageSprite || shadowbladeStageSprite || rogueStageSprite || priestStageSprite || mageStageSprite || archerStageSprite;
    const spriteSheetJob = summonerStageSprite || branchStageSprite || (mode === 'world' && !isEnemy && (unit.job === 'traveler' || unit.job === 'knight' || unit.job === 'rogue' || unit.job === 'satsuki' || unit.job === 'voidruler' || unit.job === 'eternalbalance' || unit.job === 'lunadrakepriest' || unit.job === 'midnightnecromancer' || unit.job === 'batranger' || unit.job === 'tideclockalchemist' || unit.job === 'doomgiver' || unit.job === 'silveredge' || unit.job === 'frostthundersaint' || unit.job === 'waltzgunner' || unit.job === 'malek' || unit.job === 'earthwalker' || unit.job === 'crimsonembercannon' || unit.job === 'abyssqueen' || unit.job === 'farmer' || unit.job === 'miner' || unit.job === 'lumberjack' || unit.job === 'mimiprincess' || unit.job === 'eclipseempress' || unit.job === 'seniorblacksmith' || unit.job === 'legendblacksmith' || unit.job === 'herbalist' || unit.job === 'elitefarmer' || unit.job === 'seniorfarmer' || unit.job === 'masterfarmer' || unit.job === 'eliteminer' || unit.job === 'seniorminer' || unit.job === 'masterminer' || unit.job === 'elitelumber' || unit.job === 'gateguard' || unit.job === 'foresthunter' || unit.job === 'magicapprentice' || unit.job === 'kaelo' || unit.job === 'mikan' || unit.job === 'ruka' || unit.job === 'lumi' || unit.job === 'karl' || unit.job === 'shiori' || unit.job === 'dongdong' || unit.job === 'taku' || unit.job === 'amin' || unit.job === 'aton' || unit.job === 'aegi' || unit.job === 'maru' || unit.job === 'xiya' || unit.job === 'mick' || unit.job === 'hearn' || unit.job === 'vera' || unit.job === 'roen' || unit.job === 'maren' || unit.job === 'eleora' || unit.job === 'saif' || unit.job === 'radiantgiver' || unit.job === 'chaosannihilation' || unit.job === 'angelknight' || unit.job === 'beastrider' || unit.job === 'smith' || unit.job === 'blacksmith' || unit.job === 'advblacksmith' || unit.job === 'advherbalist' || unit.job === 'seniorherbalist' || unit.job === 'seniorlumber' || unit.job === 'masterlumber' || unit.job === 'masterherbalist') ? unit.job : '');
    const travelerSheet = spriteSheetJob === 'traveler' ? '<span class="ro-traveler-sheet" aria-hidden="true"></span>' : '';
    const knightSheet = spriteSheetJob === 'knight' ? '<span class="ro-knight-sheet" aria-hidden="true"></span>' : '';
    const rogueSheet = spriteSheetJob === 'rogue' ? '<span class="ro-rogue-sheet" aria-hidden="true"></span>' : '';
    const satsukiSheet = spriteSheetJob === 'satsuki' ? '<span class="ro-satsuki-sheet" aria-hidden="true"></span>' : '';
    const voidrulerSheet = spriteSheetJob === 'voidruler' ? '<span class="ro-voidruler-sheet" aria-hidden="true"></span>' : '';
    const eternalbalanceSheet = spriteSheetJob === 'eternalbalance' ? '<span class="ro-eternalbalance-sheet" aria-hidden="true"></span>' : '';
    const lunadrakepriestSheet = spriteSheetJob === 'lunadrakepriest' ? '<span class="ro-lunadrakepriest-sheet" aria-hidden="true"></span>' : '';
    const midnightnecromancerSheet = spriteSheetJob === 'midnightnecromancer' ? '<span class="ro-midnightnecromancer-sheet" aria-hidden="true"></span>' : '';
    const batrangerSheet = spriteSheetJob === 'batranger' ? '<span class="ro-batranger-sheet" aria-hidden="true"></span>' : '';
    const tideclockalchemistSheet = spriteSheetJob === 'tideclockalchemist' ? '<span class="ro-tideclockalchemist-sheet" aria-hidden="true"></span>' : '';
    const doomgiverSheet = spriteSheetJob === 'doomgiver' ? '<span class="ro-doomgiver-sheet" aria-hidden="true"></span>' : '';
    const silveredgeSheet = spriteSheetJob === 'silveredge' ? '<span class="ro-silveredge-sheet" aria-hidden="true"></span>' : '';
    const frostthundersaintSheet = spriteSheetJob === 'frostthundersaint' ? '<span class="ro-frostthundersaint-sheet" aria-hidden="true"></span>' : '';
    const waltzgunnerSheet = spriteSheetJob === 'waltzgunner' ? '<span class="ro-waltzgunner-sheet" aria-hidden="true"></span>' : '';
    const malekSheet = spriteSheetJob === 'malek' ? '<span class="ro-malek-sheet" aria-hidden="true"></span>' : '';
    const earthwalkerSheet = spriteSheetJob === 'earthwalker' ? '<span class="ro-earthwalker-sheet" aria-hidden="true"></span>' : '';
    const crimsonembercannonSheet = spriteSheetJob === 'crimsonembercannon' ? '<span class="ro-crimsonembercannon-sheet" aria-hidden="true"></span>' : '';
    const abyssqueenSheet = spriteSheetJob === 'abyssqueen' ? '<span class="ro-abyssqueen-sheet" aria-hidden="true"></span>' : '';
    const farmerSheet = spriteSheetJob === 'farmer' ? '<span class="ro-farmer-sheet" aria-hidden="true"></span>' : '';
    const minerSheet = spriteSheetJob === 'miner' ? '<span class="ro-miner-sheet" aria-hidden="true"></span>' : '';
    const lumberjackSheet = spriteSheetJob === 'lumberjack' ? '<span class="ro-lumberjack-sheet" aria-hidden="true"></span>' : '';
    const mimiprincessSheet = spriteSheetJob === 'mimiprincess' ? '<span class="ro-mimiprincess-sheet" aria-hidden="true"></span>' : '';
    const eclipseempressSheet = spriteSheetJob === 'eclipseempress' ? '<span class="ro-eclipseempress-sheet" aria-hidden="true"></span>' : '';
    const seniorblacksmithSheet = spriteSheetJob === 'seniorblacksmith' ? '<span class="ro-seniorblacksmith-sheet" aria-hidden="true"></span>' : '';
    const legendblacksmithSheet = spriteSheetJob === 'legendblacksmith' ? '<span class="ro-legendblacksmith-sheet" aria-hidden="true"></span>' : '';
    const herbalistSheet = spriteSheetJob === 'herbalist' ? '<span class="ro-herbalist-sheet" aria-hidden="true"></span>' : '';
    const elitefarmerSheet = spriteSheetJob === 'elitefarmer' ? '<span class="ro-elitefarmer-sheet" aria-hidden="true"></span>' : '';
    const seniorfarmerSheet = spriteSheetJob === 'seniorfarmer' ? '<span class="ro-seniorfarmer-sheet" aria-hidden="true"></span>' : '';
    const masterfarmerSheet = spriteSheetJob === 'masterfarmer' ? '<span class="ro-masterfarmer-sheet" aria-hidden="true"></span>' : '';
    const eliteminerSheet = spriteSheetJob === 'eliteminer' ? '<span class="ro-eliteminer-sheet" aria-hidden="true"></span>' : '';
    const seniorminerSheet = spriteSheetJob === 'seniorminer' ? '<span class="ro-seniorminer-sheet" aria-hidden="true"></span>' : '';
    const masterminerSheet = spriteSheetJob === 'masterminer' ? '<span class="ro-masterminer-sheet" aria-hidden="true"></span>' : '';
    const elitelumberSheet = spriteSheetJob === 'elitelumber' ? '<span class="ro-elitelumber-sheet" aria-hidden="true"></span>' : '';
    const gateguardSheet = spriteSheetJob === 'gateguard' ? '<span class="ro-gateguard-sheet" aria-hidden="true"></span>' : '';
    const foresthunterSheet = spriteSheetJob === 'foresthunter' ? '<span class="ro-foresthunter-sheet" aria-hidden="true"></span>' : '';
    const magicapprenticeSheet = spriteSheetJob === 'magicapprentice' ? '<span class="ro-magicapprentice-sheet" aria-hidden="true"></span>' : '';
    const kaeloSheet = spriteSheetJob === 'kaelo' ? '<span class="ro-kaelo-sheet" aria-hidden="true"></span>' : '';
    const mikanSheet = spriteSheetJob === 'mikan' ? '<span class="ro-mikan-sheet" aria-hidden="true"></span>' : '';
    const rukaSheet = spriteSheetJob === 'ruka' ? '<span class="ro-ruka-sheet" aria-hidden="true"></span>' : '';
    const lumiSheet = spriteSheetJob === 'lumi' ? '<span class="ro-lumi-sheet" aria-hidden="true"></span>' : '';
    const karlSheet = spriteSheetJob === 'karl' ? '<span class="ro-karl-sheet" aria-hidden="true"></span>' : '';
    const shioriSheet = spriteSheetJob === 'shiori' ? '<span class="ro-shiori-sheet" aria-hidden="true"></span>' : '';
    const dongdongSheet = spriteSheetJob === 'dongdong' ? '<span class="ro-dongdong-sheet" aria-hidden="true"></span>' : '';
    const takuSheet = spriteSheetJob === 'taku' ? '<span class="ro-taku-sheet" aria-hidden="true"></span>' : '';
    const aminSheet = spriteSheetJob === 'amin' ? '<span class="ro-amin-sheet" aria-hidden="true"></span>' : '';
    const atonSheet = spriteSheetJob === 'aton' ? '<span class="ro-aton-sheet" aria-hidden="true"></span>' : '';
    const aegiSheet = spriteSheetJob === 'aegi' ? '<span class="ro-aegi-sheet" aria-hidden="true"></span>' : '';
    const maruSheet = spriteSheetJob === 'maru' ? '<span class="ro-maru-sheet" aria-hidden="true"></span>' : '';
    const xiyaSheet = spriteSheetJob === 'xiya' ? '<span class="ro-xiya-sheet" aria-hidden="true"></span>' : '';
    const mickSheet = spriteSheetJob === 'mick' ? '<span class="ro-mick-sheet" aria-hidden="true"></span>' : '';
    const hearnSheet = spriteSheetJob === 'hearn' ? '<span class="ro-hearn-sheet" aria-hidden="true"></span>' : '';
    const veraSheet = spriteSheetJob === 'vera' ? '<span class="ro-vera-sheet" aria-hidden="true"></span>' : '';
    const roenSheet = spriteSheetJob === 'roen' ? '<span class="ro-roen-sheet" aria-hidden="true"></span>' : '';
    const marenSheet = spriteSheetJob === 'maren' ? '<span class="ro-maren-sheet" aria-hidden="true"></span>' : '';
    const eleoraSheet = spriteSheetJob === 'eleora' ? '<span class="ro-eleora-sheet" aria-hidden="true"></span>' : '';
    const saifSheet = spriteSheetJob === 'saif' ? '<span class="ro-saif-sheet" aria-hidden="true"></span>' : '';
    const radiantgiverSheet = spriteSheetJob === 'radiantgiver' ? '<span class="ro-radiantgiver-sheet" aria-hidden="true"></span>' : '';
    const chaosannihilationSheet = spriteSheetJob === 'chaosannihilation' ? '<span class="ro-chaosannihilation-sheet" aria-hidden="true"></span>' : '';
    const angelknightSheet = spriteSheetJob === 'angelknight' ? '<span class="ro-angelknight-sheet" aria-hidden="true"></span>' : '';
    const beastriderSheet = spriteSheetJob === 'beastrider' ? '<span class="ro-beastrider-sheet" aria-hidden="true"></span>' : '';
    const smithSheet = spriteSheetJob === 'smith' ? '<span class="ro-smith-sheet" aria-hidden="true"></span>' : '';
    const blacksmithSheet = spriteSheetJob === 'blacksmith' ? '<span class="ro-blacksmith-sheet" aria-hidden="true"></span>' : '';
    const advblacksmithSheet = spriteSheetJob === 'advblacksmith' ? '<span class="ro-advblacksmith-sheet" aria-hidden="true"></span>' : '';
    const advherbalistSheet = spriteSheetJob === 'advherbalist' ? '<span class="ro-advherbalist-sheet" aria-hidden="true"></span>' : '';
    const seniorherbalistSheet = spriteSheetJob === 'seniorherbalist' ? '<span class="ro-seniorherbalist-sheet" aria-hidden="true"></span>' : '';
    const seniorlumberSheet = spriteSheetJob === 'seniorlumber' ? '<span class="ro-seniorlumber-sheet" aria-hidden="true"></span>' : '';
    const masterlumberSheet = spriteSheetJob === 'masterlumber' ? '<span class="ro-masterlumber-sheet" aria-hidden="true"></span>' : '';
    const masterherbalistSheet = spriteSheetJob === 'masterherbalist' ? '<span class="ro-masterherbalist-sheet" aria-hidden="true"></span>' : '';
    const summonerStageSheet = summonerStageSprite ? `<span class="ro-${summonerStageSprite}-sheet" aria-hidden="true"></span>` : '';
    const branchStageSheet = branchStageSprite ? `<span class="ro-${branchStageSprite}-sheet" aria-hidden="true"></span>` : '';
    const spriteSheetBaseClass = spriteSheetJob === 'traveler' ? 'traveler-sheet-on' : spriteSheetJob === 'knight' ? 'knight-sheet-on' : spriteSheetJob === 'rogue' ? 'rogue-sheet-on' : spriteSheetJob === 'satsuki' ? 'satsuki-sheet-on' : spriteSheetJob === 'voidruler' ? 'voidruler-sheet-on' : spriteSheetJob === 'eternalbalance' ? 'eternalbalance-sheet-on' : spriteSheetJob === 'lunadrakepriest' ? 'lunadrakepriest-sheet-on' : spriteSheetJob === 'midnightnecromancer' ? 'midnightnecromancer-sheet-on' : spriteSheetJob === 'batranger' ? 'batranger-sheet-on' : spriteSheetJob === 'tideclockalchemist' ? 'tideclockalchemist-sheet-on' : spriteSheetJob === 'doomgiver' ? 'doomgiver-sheet-on' : spriteSheetJob === 'silveredge' ? 'silveredge-sheet-on' : spriteSheetJob === 'frostthundersaint' ? 'frostthundersaint-sheet-on' : spriteSheetJob === 'waltzgunner' ? 'waltzgunner-sheet-on' : spriteSheetJob === 'malek' ? 'malek-sheet-on' : spriteSheetJob === 'earthwalker' ? 'earthwalker-sheet-on' : spriteSheetJob === 'crimsonembercannon' ? 'crimsonembercannon-sheet-on' : spriteSheetJob === 'abyssqueen' ? 'abyssqueen-sheet-on' : spriteSheetJob === 'farmer' ? 'farmer-sheet-on' : spriteSheetJob === 'miner' ? 'miner-sheet-on' : spriteSheetJob === 'lumberjack' ? 'lumberjack-sheet-on' : spriteSheetJob === 'mimiprincess' ? 'mimiprincess-sheet-on' : spriteSheetJob === 'eclipseempress' ? 'eclipseempress-sheet-on' : spriteSheetJob === 'seniorblacksmith' ? 'seniorblacksmith-sheet-on' : spriteSheetJob === 'legendblacksmith' ? 'legendblacksmith-sheet-on' : spriteSheetJob === 'herbalist' ? 'herbalist-sheet-on' : spriteSheetJob === 'elitefarmer' ? 'elitefarmer-sheet-on' : spriteSheetJob === 'seniorfarmer' ? 'seniorfarmer-sheet-on' : spriteSheetJob === 'masterfarmer' ? 'masterfarmer-sheet-on' : spriteSheetJob === 'eliteminer' ? 'eliteminer-sheet-on' : spriteSheetJob === 'seniorminer' ? 'seniorminer-sheet-on' : spriteSheetJob === 'masterminer' ? 'masterminer-sheet-on' : spriteSheetJob === 'elitelumber' ? 'elitelumber-sheet-on' : spriteSheetJob === 'gateguard' ? 'gateguard-sheet-on' : spriteSheetJob === 'foresthunter' ? 'foresthunter-sheet-on' : spriteSheetJob === 'magicapprentice' ? 'magicapprentice-sheet-on' : spriteSheetJob === 'kaelo' ? 'kaelo-sheet-on' : spriteSheetJob === 'mikan' ? 'mikan-sheet-on' : spriteSheetJob === 'ruka' ? 'ruka-sheet-on' : spriteSheetJob === 'lumi' ? 'lumi-sheet-on' : spriteSheetJob === 'karl' ? 'karl-sheet-on' : spriteSheetJob === 'shiori' ? 'shiori-sheet-on' : spriteSheetJob === 'dongdong' ? 'dongdong-sheet-on' : spriteSheetJob === 'taku' ? 'taku-sheet-on' : spriteSheetJob === 'amin' ? 'amin-sheet-on' : spriteSheetJob === 'aton' ? 'aton-sheet-on' : spriteSheetJob === 'aegi' ? 'aegi-sheet-on' : spriteSheetJob === 'maru' ? 'maru-sheet-on' : spriteSheetJob === 'xiya' ? 'xiya-sheet-on' : spriteSheetJob === 'mick' ? 'mick-sheet-on' : spriteSheetJob === 'hearn' ? 'hearn-sheet-on' : spriteSheetJob === 'vera' ? 'vera-sheet-on' : spriteSheetJob === 'roen' ? 'roen-sheet-on' : spriteSheetJob === 'maren' ? 'maren-sheet-on' : spriteSheetJob === 'eleora' ? 'eleora-sheet-on' : spriteSheetJob === 'saif' ? 'saif-sheet-on' : spriteSheetJob === 'radiantgiver' ? 'radiantgiver-sheet-on' : spriteSheetJob === 'chaosannihilation' ? 'chaosannihilation-sheet-on' : spriteSheetJob === 'angelknight' ? 'angelknight-sheet-on' : spriteSheetJob === 'beastrider' ? 'beastrider-sheet-on' : spriteSheetJob === 'smith' ? 'smith-sheet-on' : spriteSheetJob === 'blacksmith' ? 'blacksmith-sheet-on' : spriteSheetJob === 'advblacksmith' ? 'advblacksmith-sheet-on' : spriteSheetJob === 'advherbalist' ? 'advherbalist-sheet-on' : spriteSheetJob === 'seniorherbalist' ? 'seniorherbalist-sheet-on' : spriteSheetJob === 'seniorlumber' ? 'seniorlumber-sheet-on' : spriteSheetJob === 'masterlumber' ? 'masterlumber-sheet-on' : spriteSheetJob === 'masterherbalist' ? 'masterherbalist-sheet-on' : summonerStageSprite ? `${summonerStageSprite}-sheet-on` : branchStageSprite ? `${branchStageSprite}-sheet-on` : '';
    const spriteSheetClass = spriteSheetBaseClass ? `${spriteSheetBaseClass}${SHEET_NATIVE_LEFT.has(spriteSheetJob) ? ' sheet-native-left' : ''}` : '';
    const visual = mode === 'world' ? ensureUnitVisual(unit, isEnemy ? 'enemy' : 'def', index, total || (isEnemy ? enemies.length : lineDefenders.length)) : null;
    const castBar = visual?.state === 'cast' ? '<span class="cast-bar"><i></i></span>' : '';
    const visualKey = mode === 'world' ? unitVisualKey(unit, isEnemy) : '';
    const spriteClass = mode === 'world' ? ' sprite-unit' : '';
    const rankZ = unit.position === 'front' ? 5 : unit.position === 'back' ? 2 : 4;
    const visualAttrs = mode === 'world' ? `data-unit-key="${visualKey}" data-sprite-state="${visual?.state || 'idle'}" data-frame="${visual?.frame || 0}" data-job="${unit.job || ''}" data-race="${unit.race || ''}"` : '';
    const unitLeft = visual ? `${visual.x}%` : '50%';
    const unitTop = visual ? `${visual.y}%` : '50%';
    const targetAttr = isEnemy && mode === 'world' && !dead ? `data-action="world-engage" data-eid="${unit.eid}" title="點選接戰"` : ''; // v1193 點怪直接接戰（原本只選取不接戰）
    const bossPhase = bossPhaseIndex(unit);
    const phaseClass = unit.boss && bossPhase > 1 ? ` boss-phase-${bossPhase}` : '';
    const phaseBadge = unit.boss && bossPhase > 1 ? `<span class="boss-phase-badge phase-${bossPhase}">P${bossPhase}</span>` : '';
    return `<div class="battle-unit${spriteClass} ${dead ? 'dead' : ''} ${isEnemy ? 'enemy-unit' : 'defender-unit'} ${unit.elite ? 'elite-unit' : ''} ${targeted ? 'targeted' : ''}${spriteSheetClass ? ` ${spriteSheetClass}` : ''}${phaseClass}${approachClass}${hitClass}${critClass}${weakClass}${missClass}${attackClass}" style="left:${unitLeft};top:${unitTop};z-index:${rankZ};--rank-y:${rankY}px" ${targetAttr} ${visualAttrs}>
      <span class="unit-portrait">${portrait}<span class="ro-pixel-sprite${isEnemy ? ' enemy-pixel-hidden' : ''}" aria-hidden="true"><i class="px-leg px-leg-a"></i><i class="px-leg px-leg-b"></i><i class="px-torso"></i><i class="px-arm px-arm-a"></i><i class="px-arm px-arm-b"></i><i class="px-head"></i><i class="px-cloak"></i><i class="px-shield"></i><i class="px-weapon"></i></span>${travelerSheet}${knightSheet}${rogueSheet}${satsukiSheet}${voidrulerSheet}${eternalbalanceSheet}${lunadrakepriestSheet}${midnightnecromancerSheet}${batrangerSheet}${tideclockalchemistSheet}${doomgiverSheet}${silveredgeSheet}${frostthundersaintSheet}${waltzgunnerSheet}${malekSheet}${earthwalkerSheet}${crimsonembercannonSheet}${abyssqueenSheet}${farmerSheet}${minerSheet}${lumberjackSheet}${mimiprincessSheet}${eclipseempressSheet}${seniorblacksmithSheet}${legendblacksmithSheet}${herbalistSheet}${elitefarmerSheet}${seniorfarmerSheet}${masterfarmerSheet}${eliteminerSheet}${seniorminerSheet}${masterminerSheet}${elitelumberSheet}${gateguardSheet}${foresthunterSheet}${magicapprenticeSheet}${kaeloSheet}${mikanSheet}${rukaSheet}${lumiSheet}${karlSheet}${shioriSheet}${dongdongSheet}${takuSheet}${aminSheet}${atonSheet}${aegiSheet}${maruSheet}${xiyaSheet}${mickSheet}${hearnSheet}${veraSheet}${roenSheet}${marenSheet}${eleoraSheet}${saifSheet}${radiantgiverSheet}${chaosannihilationSheet}${angelknightSheet}${beastriderSheet}${smithSheet}${blacksmithSheet}${advblacksmithSheet}${advherbalistSheet}${seniorherbalistSheet}${seniorlumberSheet}${masterlumberSheet}${masterherbalistSheet}${summonerStageSheet}${branchStageSheet}${feedback}${castBar}<span class="ro-weapon-slash" aria-hidden="true"></span><span class="ro-particles" aria-hidden="true"><i></i><i></i><i></i><i></i></span><span class="ro-foot-dust" aria-hidden="true"><i></i><i></i></span></span><span class="blob-shadow" aria-hidden="true"></span>
      <div class="unit-info">${skill}${shield}${statusText}${spText}<div class="unit-name">${unit.boss ? '👑 ' : ''}${phaseBadge}${unit.name}${unit.level ? ` Lv.${unit.level}` : ''}${unit.race ? ` · ${unit.race}` : ''}</div>${weaknessText ? `<div class="unit-weak">弱點：${weaknessText}</div>` : ''}${unit.trait ? `<div class="unit-trait">${unit.trait}</div>` : ''}${attackLine}<div class="mini-bar"><i style="width:${pct}%"></i></div></div>
    </div>`;
  };

  const w = state.world;
  const lootMarkup = mode === 'world' && w.lootDrops?.length
    ? `<div class="loot-drops">${w.lootDrops.map(drop => `<span class="loot-drop" style="left:${drop.x}%;top:${drop.y}%"><i>${drop.icon}</i><em>${drop.label}</em></span>`).join('')}</div>`
    : '';
  box.innerHTML = `
    ${lootMarkup}
    <div class="unit-group"><h4>${defenderLabel}</h4><div class="unit-row">${lineDefenders.map((d, i) => unitHtml(d, false, i, lineDefenders.length)).join('') || '<span class="muted">無</span>'}</div></div>
    <div class="unit-group"><h4>${enemyLabel}</h4><div class="unit-row">${enemies.map((e, i) => unitHtml(e, true, i, enemies.length)).join('') || `<span class="muted">${emptyEnemy}</span>`}</div></div>`;
}

function renderRoster() {
  const tab = state.selectedTab;
  const box = document.getElementById('tabContent');
  if (tab === 'roster') {
    box.innerHTML = `<div class="panel-note">同伴 ${rosterCapText()}｜兵營等級決定名額，任務會逐步介紹生產、守城、裝備、卡片與大世界。</div><div class="card-row">${state.roster.map(heroCard).join('')}</div>`;
  } else if (tab === 'gear') {
    box.innerHTML = `<div class="card-row">${state.equipment.map(equipmentCard).join('') || '<p class="muted">尚無裝備，守住夜晚怪物可獲得戰利品。</p>'}</div>`;
  } else {
    box.innerHTML = `<div class="card-row">${state.socketCards.map(socketCardHtml).join('') || '<p class="muted">尚無鑲嵌卡。</p>'}</div>`;
  }
}

function outpostPanelHtml(zone) {
  const preview = outpostState(zone);
  if (!preview.resource) {
    return `<section class="world-map-panel"><h3>資源採集點</h3><p class="muted">滅世首領領域不設置常駐採集點；討伐結果會記錄在首領進度中。</p></section>`;
  }
  if (!preview.unlocked) {
    return `<section class="world-map-panel"><h3>資源採集點</h3><p class="muted">攻略本區一般怪物並完成區域通關後，可指派同伴佔領此採集點，駐點者會隨生產週期取得少量區域素材。</p></section>`;
  }
  const options = [
    `<option value="" ${!preview.hero ? 'selected' : ''}>釋出駐點者</option>`,
    ...preview.available.map(h => {
      const amount = h.uid === preview.hero?.uid ? preview.amount : Math.max(1, productionOf(h, preview.resource) + 1);
      const heroLabel = h.isPlayer ? `主角：${h.name}` : `${h.name}`;
      return `<option value="${h.uid}" ${preview.hero?.uid === h.uid ? 'selected' : ''}>${heroLabel}｜${resourceText(preview.resource, amount, '+')}</option>`;
    })
  ].join('');
  const upgrade = outpostUpgradeState(zone);
  const nextProductionText = preview.hero && !preview.maxed ? `｜下一週期 ${resourceText(preview.resource, preview.nextAmount, '+')}` : '';
  const workerText = preview.hero
    ? `${preview.hero.name}｜預估每生產週期 ${resourceText(preview.resource, preview.amount, '+')}${nextProductionText}`
    : '目前尚未指派駐點者。';
  const upgradeButton = preview.maxed
    ? `<p class="muted">採集點已達最高等級 Lv.${MAX_OUTPOST_LEVEL}。</p>`
    : `<button data-action="upgrade-outpost" data-zone="${zone.id}" ${upgrade.disabled ? 'disabled' : ''}>升級採集點 Lv.${preview.level}→${preview.level + 1}｜${resourceEntriesText(upgrade.cost, { sep: ' / ' })}｜${upgrade.hint}</button>`;
  return `<section class="world-map-panel"><h3>資源採集點｜Lv.${preview.level}</h3><p class="muted">產出：${RESOURCE_LABELS[preview.resource]}｜${workerText}</p><label class="muted">指派採集駐點者<select data-action="assign-outpost" data-zone="${zone.id}">${options}</select></label>${upgradeButton}</section>`;
}

function renderWorldMap() {
  const zone = currentZone();
  const level = partyLevel();
  const unlocked = zoneUnlocked(zone);
  const clearedCount = Object.keys(state.stats.clearedZones || {}).length;
  const cleared = state.stats.clearedZones[zone.id] ? '｜已攻略' : '';
  const advice = unlocked
    ? (level >= zone.minLevel ? `隊伍平均 Lv.${level}，符合「${zone.name}」的建議等級。` : `隊伍平均 Lv.${level}，建議先提升到 Lv.${zone.minLevel} 再深入「${zone.name}」。`)
    : `${zone.name} 尚未開放：${zoneLockReasonText(zone)}。`;
  const progressSummary = `一般區域 ${WORLD_ZONES.filter(z=>!FINAL_ZONE_IDS.includes(z.id)&&z.chapter!==2&&state.stats.clearedZones?.[z.id]).length}/${regularZoneCount()}｜滅世首領 ${finalBossDefeatCount()}/${FINAL_ZONE_IDS.length}｜第二章 ${chapter2ClearedCount()}/8｜野外勝場 ${state.stats.worldWins || 0}｜敗場 ${state.stats.worldDefeats || 0}｜首領討伐 ${state.stats.bossKills || 0}｜隊伍平均 Lv.${level}`;
  const repPreview = zoneReputationPreview(zone);
  const reputationSummary = `區域${repPreview.text}`;
  const bossWeaknessText = weaknessLabelText(zone.boss.weakness);
  const counterJobs = JOBS.filter(job => (job.type === 'hero' || job.type === 'final') && !job.draft && zone.boss.weakness.includes(job.attackType));
  const counterText = counterJobs.length ? `｜對策：${counterJobs.map(job => `${job.name}`).join('、')}` : '';
  const eliteWeaknessText = zone.elite ? weaknessLabelText(zone.elite.weakness) : '';
  const fieldMonsters = (ZONE_NORMAL_POOL[zone.id] || []).map(id => MONSTERS.find(monster => monster.id === id)).filter(Boolean);
  const fieldMonsterText = fieldMonsters.length ? fieldMonsters.map(monster => `<span class="monster-chip">${monster.spriteUrl ? `<span class="monster-sprite" style="background-image:url('${monster.spriteUrl}')"></span>` : monster.icon}${monster.name}</span>`).join(' ') : '依區域種族隨機遭遇'; // v917 怪物列表精靈圖
  const fieldWeaknesses = [...new Set(fieldMonsters.flatMap(monster => monster.weakness || []))];
  const fieldWeaknessText = fieldWeaknesses.length ? weaknessLabelText(fieldWeaknesses) : '未知';
  const fieldExp = worldExpGain(zone, false);
  const bossExp = worldExpGain(zone, true);
  const zoneProgress = WORLD_ZONES.map(targetZone => {
    const unlockedNow = zoneUnlocked(targetZone);
    const clearedNow = Boolean(state.stats.clearedZones[targetZone.id]);
    const finalDefeated = Boolean(state.stats.finalBosses?.[targetZone.id]);
    const status = clearedNow
      ? '已攻略'
      : finalDefeated
        ? (state.endingDone ? '結局已達成｜首領已討伐' : '首領已討伐')
        : unlockedNow ? '可探索' : zoneLockReasonText(targetZone);
    const eliteText = targetZone.elite ? `｜菁英 ${targetZone.elite.name}` : '';
    const tierText = targetZone.boss.tier === 'apocalypse' ? '滅世級首領' : '區域首領';
    const current = targetZone.id === zone.id;
    return `<div class="zone-progress-item ${clearedNow ? 'cleared' : unlockedNow ? 'open' : 'locked'}${current ? ' current' : ''}">
      <strong>${targetZone.name}${current ? ' · 目前' : ''}</strong>
      <span class="muted">${targetZone.level}｜${tierText} ${targetZone.boss.name}${eliteText}｜${status}</span>
    </div>`;
  }).join('');
  // v849：這張卡原本是「標題＋220px 地圖＋13 行灰字」，玩家只看到前三行，其餘全埋在下面，
  // 而且沒有任何層級。改成：狀態膠囊＋帶印章的地圖＋四格關鍵數字＋三組可折疊事實。
  // 存檔的 clearedZones 同時含一般區與首領區，直接數會出現 14/12 這種看起來像壞掉的數字。
  const regularCleared = WORLD_ZONES.filter(target => !FINAL_ZONE_IDS.includes(target.id) && target.chapter !== 2 && state.stats.clearedZones[target.id]).length;
  const statusText = cleared ? '已攻略' : unlocked ? '可探索' : '未解鎖';
  const statusClass = cleared ? 'is-cleared' : unlocked ? 'is-open' : 'is-locked';
  const kpi = [
    [regularCleared + '/' + regularZoneCount(), '一般區域'],
    [finalBossDefeatCount() + '/' + FINAL_ZONE_IDS.length, '滅世首領'],
    [String(state.stats.worldWins || 0), '野外勝場'],
    ['Lv.' + level, '隊伍平均']
  ].map(([v, k]) => `<div class="zone-kpi-cell"><b>${v}</b><span>${k}</span></div>`).join('');
  return `<div class="zone-map-card">
    <div class="zone-map-head">
      <div class="zone-map-title"><strong>${zone.name}</strong><span>${zone.level} · ${zone.biome}</span></div>
      <span class="zone-status-pill ${statusClass}">${statusText}</span>
    </div>
    <div class="zone-map-hero">${cleared ? '<span class="zone-map-stamp">已攻略</span>' : ''}${zone.artReady === false ? '<div class="zone-map-locked">美術製作中·下一批開放</div>' : `<img class="zone-map-img" src="${zone.map}" alt="${zone.name}地圖" loading="lazy" onerror="this.remove()">`}</div>
    <p class="world-sub">隊伍 Lv.${level}｜${statusText}｜一般 ${regularCleared}/${regularZoneCount()}｜EXP 一般 +${fieldExp}／首領 +${bossExp}</p><details class="zone-desc-fold"><summary>說明</summary><p class="zone-desc">${zone.desc}</p></details>
    <div class="zone-kpi">${kpi}</div>
    <div class="zone-advice">${advice}</div>
    <details class="zone-fold">
      <summary>威脅與對策</summary>
      <div class="stat-line muted">主要威脅：${zone.enemyRaces.join('、')}</div>
      <div class="stat-line muted">區域材料：${resourceEntriesText(zone.loot)}</div>
      <div class="stat-line muted">野外遭遇：${fieldMonsterText}</div>
      <div class="stat-line muted">野外弱點：${fieldWeaknessText}</div>
      <div class="stat-line muted">預估 EXP：一般戰 +${fieldExp}｜首領戰 +${bossExp}；首領另掉裝備/卡/結晶/礦石。</div>
      ${outpostPanelHtml(zone)}
    </details>
    <details class="zone-fold">
      <summary>首領情報</summary>
      <div class="stat-line muted">${zone.boss.tier === 'apocalypse' ? '滅世級首領' : '區域首領'}：${zone.boss.name} Lv.${zone.bossLevel}｜弱點：${bossWeaknessText}${counterText}${zone.boss.trait ? `｜特性：${zone.boss.trait}` : ''}｜建議留守軍。${zone.boss.reference && zone.boss.profile ? ` <button type="button" class="boss-ref-button" data-action="preview-zone-boss" data-id="${zone.boss.profile}">完整美術圖</button>` : ''}</div>
      <div class="stat-line muted">${BOSS_PHASE_HINT}</div>
      ${zone.elite ? `<div class="stat-line muted">菁英小王：${zone.elite.name} Lv.${zone.eliteLevel || zone.bossLevel - 1}｜弱點：${eliteWeaknessText}${zone.elite.trait ? `｜特性：${zone.elite.trait}` : ''}</div>` : ''}
      <div class="chips">${zone.nodes.map((node, index) => `<button type="button" class="chip map-node" data-action="inspect-map-node" data-zone="${zone.id}" data-index="${index}">${node}</button>`).join('')}</div>
    </details>
    <details class="zone-fold">
      <summary>進度與聲望</summary>
      <div class="stat-line muted">大世界進度：${progressSummary}</div>
      <div class="stat-line muted">${reputationSummary}</div>
      <div class="zone-progress">
        <div class="zone-progress-title">區域探索進度</div>
        ${zoneProgress}
      </div>
    </details>
  </div>`;
}

// v1216 彼岸Lv116/好感度34到3階/鍛造流派後期/守城趨勢盤點：彼岸野外10敵Lv.135-145總血6125
// 約30秒敗、首領女帝Lv.145 HP21680總血29245約25秒敗，對Lv.116含治療弱注入隊（heal97/總血3129-4224）
// 仍終局門檻（對照v1210較強隊野外勝，門檻對編制完整度敏感）；好感度真檔34點到3階60點需26點
// 混合約1.9天/純野外約1.3天/駐守24點起12晚；流派6種1件不啟動、2件啟動（攻+6%/暴+6%/血+8%防+5%/
// 閃+5%命+3%/治+15%/生產詞條），精煉單件0到+10礦55/鐵110/金2200約餘額0.97%、重鑄5件廢料15/金150/精華5；
// 第61-65晚敵總血3459-4819（首領夜2360）趨勢持平，注入弱駐守敗不代表真檔。
// v1215 迴廊王座Lv116/好感度3階/市集第31天/守城趨勢盤點：迴廊野外10敵Lv.123-130總血4940
// 約35秒勝EXP840、首領守門者Lv.140 HP7372總血13680雙治療注入隊（heal146+140/總血4494）
// 約71秒勝（對照v1213單治療弱隊敗、v1208 heal108勝，迴廊首領門檻對治療編制敏感）；
// 王座野外12敵總血9514約25秒敗、首領Lv.140 HP18981總血26108約45秒敗仍終局門檻；
// 好感度真檔30點到3階60點需30點混合約2.1天/純野外約1.5天/駐守21點起13晚；
// 第31天市集限量3575金/天約餘額1.58%、每日750金約消耗21.0%；第56-60晚敵總血3976-5300
// （首領夜3115）趨勢持平，注入弱駐守敗不代表真檔。
// v1213 迴廊王座Lv115/好感度2階/市集第30天/守城趨勢盤點：迴廊野外10敵Lv.121-130總血4759
// 約25秒勝EXP840、首領守門者Lv.140 HP7344總血13786對Lv.115弱注入含治療隊（heal88/總血4132）
// 約40秒敗（對照v1208 heal108勝，門檻對治療量敏感）；王座野外12敵總血9686約20秒敗、首領
// Lv.140 HP18921總血26149約30秒敗屬終局門檻；好感度真檔24點到2階30點需6點約0.3-0.4天；
// 第30天市集限量3500金/天約餘額1.60%、每日725金約消耗20.7%；第46-50晚敵總血3903-5109
// （首領夜2764）趨勢持平，注入弱駐守敗不代表真檔。
// v1212 彼岸Lv114/好感度2階/星級成本/守城趨勢盤點：彼岸野外10敵Lv.135-144總血5967、
// 首領女帝Lv.145 HP21614總血29331對Lv.114含治療弱注入隊（總血3090-4172）皆敗屬終局門檻；
// 好感度真檔20點到2階30點需10點，混合約0.7天/純野外約0.5天；抽卡300抽18000金升星54星
// 滿星11人，每星+8%滿星+40%；第41-45晚敵總血3131-4679（首領夜2474）趨勢持平。
// v1211 王座Lv114/好感度滿階/家園評分/守城趨勢盤點：王座野外10敵Lv.130-139總血5279、
// 首領Lv.140 HP18861總血25919對Lv.114含治療隊仍敗屬未達區間門檻；好感度滿階150點，
// 真檔16點起混合約9.6天/純野外約6.7天/駐守45晚；家園評分生產5棟Lv5=75分/+7.5%，
// 加倉庫相鄰或城防前線Lv10即滿分100/+10%（借人減半+5%）、每日獎勵100金/木10/石10；
// 第36-40晚敵總血3717-4400（首領夜2227）趨勢持平，注入弱駐守敗不代表真檔。
// v1210 彼岸終焉/好感度3階/裂星成本/守城趨勢盤點：彼岸野外 Lv.135-145 可刷（EXP945）、
// 首領女帝 Lv.145 HP21614 總血約29500 對 Lv.113 隊仍敗屬終局門檻；好感度3階60點、
// 真檔12點起混合約3.4天/純野外約2.4天/駐守16晚；裂星5件鍛造結晶15/礦10/卡碎30/金1500，
// 精煉0到+10五件礦275/鐵550/金11000；第31-35晚敵總血約4700-5400（首領夜約3100）趨勢持平。
// v1209 王座/市集/好感度節奏盤點：第29天市集限量素材合計3425金/天、每日獎勵金幣700/天（約消耗20%）；
// 好感度2階門檻30點，遠征同伴日累積約14-20點（野外+2/首領+3）、駐守+3/晚，1階到2階約1-2天出戰或約7晚守夜。
function ensureMarket() {
  // v1218 修：真檔當天清單在舊版已生成（只有6項）時，同日直接 return 會讓
  // 第20天稀有大包永遠補不上、標題寫大包清單卻沒有。改成同日也補齊缺的品項，
  // 已成交狀態保留。
  const expected = marketExpectedListings();
  if (state.market.day === state.day && state.market.listings.length) {
    const keyOf = l => `${l.kind}:${l.resource || l.potion || ''}:${l.amount}`;
    const have = new Set(state.market.listings.map(keyOf));
    expected.filter(l => !have.has(keyOf(l))).forEach(l => state.market.listings.push(l));
    return;
  }
  state.market = { day: state.day, listings: expected };
}
function marketExpectedListings() {
  const listings = [
    { id: state.uid++, kind: 'potion', potion: 'hp', amount: 1, cost: { coin: 10 + state.day * 2 } },
    { id: state.uid++, kind: 'potion', potion: 'sp', amount: 1, cost: { coin: 12 + state.day * 2 } }
  ];
  // v1203 後期金幣消耗端：第10天起每日限量上架強化素材（買完當天不再上架），
  // 價格隨天數成長對照後期收入；藥水價不動、前期不加品項避免干擾。
  if (state.day >= 10) {
    listings.push(
      { id: state.uid++, kind: 'resource', resource: 'ore', amount: 5, cost: { coin: 300 + state.day * 20 } },
      { id: state.uid++, kind: 'resource', resource: 'shard', amount: 5, cost: { coin: 250 + state.day * 15 } },
      { id: state.uid++, kind: 'resource', resource: 'essence', amount: 2, cost: { coin: 500 + state.day * 30 } },
      { id: state.uid++, kind: 'resource', resource: 'scrap', amount: 10, cost: { coin: 200 + state.day * 10 } }
    );
  }
  // v1217 後期金幣消耗：市集稀有素材大包（第20天起每日限量，價格隨天數漲；
  // 第30天結晶大包7000＋卡碎大包5900＋礦石大包5100＝18000金/天，連同既有限量約21500金/天）。
  if (state.day >= 20) {
    listings.push(
      { id: state.uid++, kind: 'resource', resource: 'essence', amount: 5, cost: { coin: 4000 + state.day * 100 } },
      { id: state.uid++, kind: 'resource', resource: 'shard', amount: 15, cost: { coin: 3500 + state.day * 80 } },
      { id: state.uid++, kind: 'resource', resource: 'ore', amount: 15, cost: { coin: 3000 + state.day * 70 } }
    );
  }
  return listings;
}

function listingText(listing) {
  if (listing.kind === 'potion') {
    const potion = POTION_DEFS[listing.potion];
    return `${potion.icon} ${potion.name} ×${listing.amount}（持有 ${state.potions[listing.potion] || 0}）`;
  }
  if (listing.kind === 'resource') return `${resourceText(listing.resource, listing.amount, '×')}（持有 ${state.resources[listing.resource] || 0}）`;
  if (listing.kind === 'equipment') return `隨機${EQUIP_QUALITY[listing.quality]?.name || '普通'}裝備`;
  if (listing.kind === 'card') return '隨機鑲嵌卡 ×1';
  if (listing.kind === 'exchange') return `${resourceText(listing.from, listing.amount, '×')} → ${resourceText(listing.to, listing.amount, '×')}`;
  if (listing.job === 'traveler') return '主角轉職結晶 ×1';
  const jobName = JOB_META[listing.job]?.chain?.at(-1) || listing.job;
  return `${jobName} 轉職結晶 ×1`;
}

function marketListingIcon(listing) {
  if (listing.kind === 'potion') return `<img class="market-drop-icon" src="../assets/icons/drops/drop-${listing.potion === 'sp' ? 'sp' : 'hp'}.webp" alt="">`; // v1198 市集用既有 RO 藥水圖示
  if (listing.kind === 'resource') {
    // v1203 素材品項用既有 RO 掉落圖：礦石/碎片用裝備圖、結晶用結晶圖、卡片碎片用卡片圖
    const drop = { ore: 'equipment', scrap: 'equipment', essence: 'crystal', shard: 'card' }[listing.resource];
    return drop ? `<img class="market-drop-icon" src="../assets/icons/drops/drop-${drop}.webp" alt="">` : (RESOURCE_ICONS[listing.resource] || '物');
  }
  if (listing.kind === 'equipment') return '<img class="market-drop-icon" src="../assets/icons/drops/drop-equipment.webp" alt="">';
  if (listing.kind === 'card') return '<img class="market-drop-icon" src="../assets/icons/drops/drop-card.webp" alt="">';
  if (listing.kind === 'exchange') return '換';
  return '<img class="market-drop-icon" src="../assets/icons/drops/drop-crystal.webp" alt="">';
}

// v1218 自檢修：素材買入會被倉庫上限 clamp 丟棄溢出（實測卡碎118/120買大包
// 花5980金只入帳2個），購買前先擋下並顯示原因，不讓玩家花大錢買空氣。
function marketOverflow(listing) {
  if (!listing || listing.kind !== 'resource') return 0;
  const cap = resourceCap();
  return Math.max(0, (Number(state.resources[listing.resource]) || 0) + listing.amount - cap);
}
function buyListing(listingId) {
  const listing = state.market.listings.find(l => l.id === Number(listingId));
  if (!listing || listing.sold) return;
  if (marketOverflow(listing) > 0) {
    addLog(`倉庫空間不足：${resourceText(listing.resource, state.resources[listing.resource] || 0)}/${resourceCap()}，買入會溢出浪費。先消耗或升級倉庫（未扣款）。`);
    render(); return;
  }
  if (!payCost(listing.cost)) return;
  if (listing.kind === 'potion') {
    state.potions[listing.potion] = (state.potions[listing.potion] || 0) + listing.amount;
  } else if (listing.kind === 'resource') state.resources[listing.resource] = (state.resources[listing.resource] || 0) + listing.amount;
  else if (listing.kind === 'equipment') {
    const eq = makeEquipment(randomLootTemplate().id);
    eq.quality = listing.quality;
    state.equipment.push(eq);
  } else if (listing.kind === 'card') {
    const t = SOCKET_POOL[Math.floor(Math.random() * SOCKET_POOL.length)];
    state.socketCards.push({ ...t, uid: state.uid++, level: 1, boundEquip: null });
  } else if (listing.kind === 'exchange') state.resources[listing.to] = (state.resources[listing.to] || 0) + listing.amount;
  else if (listing.kind === 'adv') state.advancement[listing.job] = (state.advancement[listing.job] || 0) + 1;
  if (listing.kind !== 'potion') listing.sold = true;
  addLog(`交易所成交：${listingText(listing)}。`);
  afterChange();
}

function sellEquipment(equipId) {
  const eq = equipById(equipId);
  if (!eq) return;
  if (eq.boundHero) { addLog('請先卸下這件裝備，才能出售。'); render(); return; }
  if (eq.locked) { addLog('這件裝備已鎖定，請先解鎖才能出售。'); render(); return; }
  const price = ({ common: 8, rare: 18, holo: 35, ultra: 50, secret: 70 }[eq.quality] || 10) + eq.refine * 5;
  state.equipment = state.equipment.filter(e => e.uid !== eq.uid);
  state.resources.coin += price;
  addLog(`出售裝備「${eq.name}」，獲得 ${price} 金幣。`);
  afterChange();
}

function toggleEquipmentLock(equipId) {
  const eq = equipById(equipId);
  if (!eq) return;
  eq.locked = !eq.locked;
  addLog(`${eq.locked ? '已鎖定' : '已解鎖'}裝備「${eq.name}」。`);
  afterChange();
  refreshRelatedModal();
}

function toggleCardLock(cardId) {
  const card = cardById(cardId);
  if (!card) return;
  card.locked = !card.locked;
  addLog(`${card.locked ? '已鎖定' : '已解鎖'}鑲嵌卡「${card.name}」。`);
  afterChange();
  refreshRelatedModal();
}

// 實測 D151：一鍵鑲卡只補得進 1 張（裝備槽位就那麼多），背包還躺著 74 張卡；
// 玩家只能一張一張點進去看售價再賣，等於沒有處置手段。給一鍵出售（先跳確認）。
function sellLooseCards(preview = true) {
  const loose = state.socketCards.filter(c => !c.boundEquip && !c.locked);
  if (!loose.length) { addLog('沒有可出售的未鑲嵌卡片。'); render(); return; }
  const total = loose.reduce((sum, c) => sum + 8 + c.level * 3, 0);
  if (preview) {
    openModal(`<h2>出售未鑲嵌的卡</h2>`
      + `<p>裝備槽位已經滿了，這些卡現在加不到任何戰力：共 <b>${loose.length}</b> 張，可換 <b>${total}</b> 金幣。`
      + `已鑲嵌、已鎖定的一張都不會動。</p>`
      + `<div class="unit-actions"><button class="primary" data-action="sell-loose-cards-confirm">確定出售 ${loose.length} 張</button>`
      + `<button data-close>先不要</button></div>`);
    activeModal = { view: 'bag' };
    return;
  }
  state.socketCards = state.socketCards.filter(c => c.boundEquip || c.locked);
  state.resources.coin += total;
  addLog(`出售 ${loose.length} 張沒槽位的鑲嵌卡，獲得 ${total} 金幣。`);
  closeModal();
  afterChange();
}

function sellCard(cardId) {
  const card = cardById(cardId);
  if (!card) return;
  if (card.boundEquip) { addLog('這張卡片已鑲入裝備，無法出售。'); render(); return; }
  if (card.locked) { addLog('這張卡片已鎖定，請先解鎖才能出售。'); render(); return; }
  const price = 8 + card.level * 3;
  if (!confirm(`確定出售鑲嵌卡「${card.name}」Lv.${card.level}，獲得 ${price} 金幣？`)) return;
  state.socketCards = state.socketCards.filter(c => c.uid !== card.uid);
  state.resources.coin += price;
  addLog(`出售鑲嵌卡「${card.name}」，獲得 ${price} 金幣。`);
  afterChange();
}

function renderMarket() {
  ensureMarket();
  const listings = state.market.listings.map(listing => {
    const cost = resourceEntriesText(listing.cost, { sep: ' / ' });
    const overflow = listing.sold ? 0 : marketOverflow(listing); // v1218 倉庫會溢出就擋下購買
    const afford = listing.sold ? { enough: false, hint: '已成交' }
      : overflow > 0 ? { enough: false, hint: `倉庫空間不足（${state.resources[listing.resource] || 0}/${resourceCap()}）` }
      : resourceCostState(listing.cost);
    const disabled = listing.sold || !afford.enough;
    // v822：原本標題、價格、按鈕三段各自拉開，一屏只看得到兩張卡；
    // 改成「圖示徽章＋標題／價格列／購買鈕」一列式，價格與材料狀態拆成兩顆 tag。
    const icon = marketListingIcon(listing);
    const priceText = listing.sold ? '已成交' : cost;
    return `<div class="item-card market-card${listing.sold ? ' is-sold' : ''}">
      <div class="market-icon" aria-hidden="true">${icon}</div>
      <div class="market-body">
        <div class="item-top"><strong>${listingText(listing)}</strong></div>
        <div class="market-tags">
          <span class="market-price">${priceText}</span>
          <span class="market-afford${afford.enough ? ' is-ok' : ' is-short'}">${afford.hint}</span>
        </div>
      </div>
      <div class="item-actions"><button data-action="market-buy" data-id="${listing.id}" ${disabled ? 'disabled' : ''}>購買</button></div>
    </div>`;
  }).join('');
  const expandCost = warehouseExpansionCost();
  const expandBtn = state.day >= 20 ? `<div class="item-card market-card"><div class="market-body">
      <div class="item-top"><strong>倉庫擴充</strong></div>
      <div class="market-tags"><span class="market-price">${expandCost} 金幣</span>
      <span class="market-afford${state.resources.coin >= expandCost ? ' is-ok' : ' is-short'}">上限 ${resourceCap()} → ${resourceCap() + 60}${state.resources.coin >= expandCost ? '' : '｜金幣不足'}</span></div>
    </div><div class="item-actions"><button data-action="warehouse-expand" ${state.resources.coin >= expandCost ? '' : 'disabled'}>擴充 +60</button></div></div>` : '';
  return `<h3>世界交易所</h3><p class="market-sub">${state.day >= 20 ? '藥水＋限量素材＋稀有大包' : state.day >= 10 ? '藥水＋每日限量強化素材' : 'HP／SP 藥水'}｜金幣 ${Math.floor(state.resources.coin)}｜倉庫上限 ${resourceCap()}｜第 ${state.day} 天</p>
    ${expandBtn}
    <details class="market-note" ${state.ui?.marketNoteOpen?'open':''} ontoggle="state.ui.marketNoteOpen=this.open"><summary>說明</summary><p class="muted">每天更新商品，購買後當天不再上架</p></details>
    <div class="card-row market-row">${listings}</div>`;
}

function renderHomeRewardPanel() {
  const box = document.getElementById('homeRewardPanel');
  if (!box) return;
  const reward = state.homeReward;
  if (!reward) {
    box.innerHTML = `<div class="loot-empty">
      <strong>家園紀錄</strong>
      <p class="log-sub">紀錄 ${state.log.length} 條｜最新在前</p>
    </div>`;
    return;
  }
  const resourceChips = Object.entries(reward.resources || {})
    .filter(([, value]) => value > 0)
    .map(([key, value]) => `<span class="loot-chip">${resourceText(key, value)}</span>`)
    .join('') || '<span class="muted">無素材入包</span>';
  const memberChips = (reward.members || []).map(member => {
    const levelText = member.leveledUp ? `Lv.${member.beforeLevel}→${member.level} ⬆` : `Lv.${member.level}`;
    const expGain = member.expGain ?? reward.expGain ?? 0;
    const detail = (member.killExp || member.pickupExp || member.settleExp) ? `（結算+${member.settleExp||0}／擊殺+${member.killExp||0}／拾取+${member.pickupExp||0}）` : '';
    return `<span class="loot-chip">${member.isPlayer ? '主角 ' : ''}${member.name} ${levelText} · EXP ${member.exp}/${expNextThreshold(member.level)} · 合計 +${expGain}${detail}</span>`;
  }).join('') || '<span class="muted">無成員 EXP 紀錄</span>';
  const extras = [
    ...(reward.equipment || []).map(item => `裝備 ${item}`),
    ...(reward.cards || []).map(item => `卡片 ${item}`),
    ...(reward.crystals || []).map(item => `結晶 ${item}`),
    ...(reward.bonuses || []).map(item => `獎勵 ${item}`)
  ];
  const sourceText = reward.source === 'production' ? '建築生產週期' : reward.source === 'milestone' ? '家園任務' : reward.win ? '守城成功' : '守城撤退';
  const expBlock = reward.win
    ? reward.expGain > 0
      ? `<div class="loot-row"><span>EXP</span><strong>${reward.source === 'production' ? `工人每人 +1（合計 +${reward.expGain}）` : `${(()=>{const gs=(reward.members||[]).map(m=>m.expGain??reward.expGain);return gs.length&&gs.every(g=>g===gs[0])?`參與成員各 +${gs[0]}`:`參與成員合計 +${gs.reduce((a,b)=>a+b,0)}（逐人見下）`;})()}`}</strong></div><div class="loot-chips">${memberChips}</div>`
      : `<div class="loot-row"><span>EXP</span><strong>本次無 EXP 變化</strong></div>`
    : `<div class="loot-row"><span>撤退</span><strong>${reward.injured || 0} 名成員受傷撤退，本次未取得戰利品</strong></div><div class="loot-chips">${memberChips}</div>`;
  const reportBlock = reportHtml(reward.report || state.battle?.combatReport || {});
  // 守城戰報優先；同一天的生產收穫另外列一段，不再把戰報蓋掉。
  const prod = reward.source === 'defense' ? state.productionReward : null;
  const productionBlock = prod
    ? `<div class="loot-section"><span>本輪生產（第 ${prod.day} 天）</span><div class="loot-chips">${Object.entries(prod.resources || {}).filter(([, v]) => v > 0).map(([k, v]) => `<span class="loot-chip">${resourceText(k, v)}</span>`).join('') || '<span class="muted">本輪無產出</span>'}</div><div class="muted">${(prod.members || []).map(m => `${m.name} +${m.expGain ?? 1} EXP`).join('、') || '無指定工人'}</div></div>`
    : '';
  box.innerHTML = `<div class="loot-title">${reward.title}</div><p class="log-sub">紀錄 ${state.log.length} 條｜最新在前</p>
    <div class="loot-row"><span>來源</span><strong>${sourceText}</strong></div>
    ${reward.bossNote ? `<div class="loot-row boss-row"><span>首領</span><strong>${reward.bossNote}</strong></div>` : ''}
    ${reward.clearNote ? `<div class="loot-row clear-row"><span>清剿</span><strong>${reward.clearNote}</strong></div>` : ''}
    <div class="loot-row"><span>日期</span><strong>第 ${reward.day || state.day} 天</strong></div>
    ${expBlock}
    ${reportBlock}
    <div class="loot-section"><span>素材與金幣</span><div class="loot-chips">${resourceChips}</div></div>
    <div class="loot-section"><span>額外掉落與獎勵</span><div class="loot-chips">${extras.map(item => `<span class="loot-chip">${item}</span>`).join('') || '<span class="muted">本次未獲額外裝備、卡片、結晶或同伴獎勵。</span>'}</div></div>
    ${productionBlock}
    <div class="loot-hint muted">${reward.detail || ''}</div>`;
}

function renderWorldLootPanel() {
  const box = document.getElementById('worldLootPanel');
  if (!box) return;
  const loot = state.world?.lastLoot;
  const zone = currentZone();
  const expected = resourceEntriesText(zone.loot);
  if (!loot) {
    box.innerHTML = `<div class="loot-empty">
      <strong>戰利品紀錄</strong>
      <div class="muted">本區材料：${expected}</div>
    </div>`;
    return;
  }
  const resourceChips = (Object.entries(loot.resources || {})
    .filter(([, value]) => value > 0)
    .map(([key, value]) => `<span class="loot-chip">${key === 'coin' ? `結算金幣 +${value}` : resourceText(key, value)}</span>`)
    .concat(loot.pickupCoin > 0 ? [`<span class="loot-chip">戰鬥拾取金幣 +${loot.pickupCoin}</span>`] : []).concat(loot.trimCoin > 0 ? [`<span class="loot-chip">背包整理金幣 +${loot.trimCoin}</span>`] : [])
    .join('')) || '<span class="muted">無素材入包</span>'; // v1177 戰利品清單補拾取金幣行，與金幣明細合計對上
  const supportText = loot.homeSupport ? `家園防守支援 +${loot.homeSupport}%` : '無額外家園支援';
  const enemyText = loot.enemyCount ? `${loot.enemyCount} 名敵方單位` : '—';
  const memberChips = (loot.members || []).map(member => {
    if (!loot.win) return `<span class="loot-chip">${member.name} Lv.${member.level} · ${member.dead ? '受傷撤退' : '撤退休養'}</span>`;
    const levelText = member.leveledUp ? `Lv.${member.beforeLevel}→${member.level} ⬆` : `Lv.${member.level}`;
    const expGain = member.expGain ?? loot.expGain ?? 0;
    const detail = `（結算+${member.settleExp||0}／擊殺+${member.killExp||0}／拾取+${member.pickupExp||0}）`; // v1176 世界收穫面板逐人拆分（v1175 只加在家園面板，毛毛看不到）
    return `<span class="loot-chip">${member.isPlayer ? '主角 ' : ''}${member.name} ${levelText} · EXP ${member.exp}/${expNextThreshold(member.level)} · 合計 +${expGain}${detail}</span>`;
  }).join('') || '<span class="muted">無小隊成員紀錄</span>';
  const expBlock = loot.win
    ? `<div class="loot-row"><span>EXP</span><strong>結算小隊各 +${loot.expGain}／擊殺與拾取見下方成員合計</strong></div>
      <div class="loot-row"><span>金幣明細</span><strong>結算 +${loot.resources?.coin || 0}／戰鬥拾取 +${loot.pickupCoin || 0}${loot.trimCoin ? `／背包整理 +${loot.trimCoin}` : ''}／合計 +${Math.max(Number(loot.totalCoin)||0, (loot.resources?.coin || 0) + (loot.pickupCoin || 0) + (loot.trimCoin || 0))}</strong></div>
      <div class="loot-chips">${memberChips}</div>`
    : `<div class="loot-row"><span>撤退</span><strong>${loot.injured || 0} 名成員受傷，本次未取得戰利品</strong></div>
      <div class="loot-chips">${memberChips}</div>`;
  const extras = [
    ...(loot.equipment || []).map(item => `裝備 ${item}`),
    ...(loot.cards || []).map(item => `卡片 ${item}`),
    ...(loot.crystals || []).map(item => `結晶 ${item}`),
    ...(loot.bonuses || []).map(item => `獎勵 ${item}`)
  ];
  const reportBlock = reportHtml(loot.report || state.world?.combatReport || {});
  box.innerHTML = `<div class="loot-title">${loot.win ? '本次收穫紀錄' : '撤退紀錄'}${loot.day ? `（第 ${loot.day} 天${loot.at ? ' ' + new Date(loot.at).toLocaleTimeString('zh-TW',{hour:'2-digit',minute:'2-digit'}) : ''}）` : ''}</div>
    <div class="loot-row"><span>區域</span><strong>${loot.zoneName} ${(WORLD_ZONES.find(z=>z.id===loot.zoneId)?.level) || loot.zoneLevel}</strong></div>
    <div class="loot-row"><span>目標</span><strong>${loot.target}</strong></div>
    <div class="loot-row"><span>消耗</span><strong>體力 ${loot.staminaCost || '—'}</strong></div>
    <div class="loot-row"><span>支援</span><strong>${supportText}</strong></div>
    <div class="loot-row"><span>敵人</span><strong>${enemyText}</strong></div>
    ${expBlock}
    ${reportBlock}
    <div class="loot-section"><span>素材與金幣</span><div class="loot-chips">${resourceChips}</div></div>
    <div class="loot-section"><span>額外掉落</span><div class="loot-chips">${extras.map(item => `<span class="loot-chip">${item}</span>`).join('') || '<span class="muted">本次未獲額外裝備、卡片或結晶。</span>'}</div></div>
    <div class="loot-hint muted">本區常見材料：${expected}</div>`;
}

function renderWorldSidebar() {
  const box = document.getElementById('worldTabContent');
  if (!box) return;
  const tab = state.selectedWorldTab || 'squad';
  if (tab === 'quest') {
    box.innerHTML = renderWorldQuests();
  } else if (tab === 'skills') {
    box.innerHTML = renderSkillBook();
  } else if (tab === 'bag') {
    box.innerHTML = bagHtml({ compact: true });
  } else if (tab === 'market') {
    box.innerHTML = renderMarket();
  } else if (tab === 'map') {
    box.innerHTML = renderWorldMap();
  } else {
    box.innerHTML = `${statusLegendHtml()}${comboCatalogHtml(worldDefenders())}${bossMechanicsHtml()}${squadToolsHtml()}<div class="card-row squad-row">${state.roster.map(hero => heroCard(hero, { collapse: true })).join('')}</div>`;
  }
  document.querySelectorAll('[data-action="world-tab"]').forEach(btn => btn.classList?.toggle('active', btn.dataset.wtab === tab));
}

function advancementHtml(h) {
  const stages = h.jobBase.stages || [];
  const hideProtagonistTraveler = h.type === 'protagonist' && h.job === 'traveler';
  if (!stages.length || hideProtagonistTraveler) return '';
  const draft = Boolean(h.jobBase?.draft || h.draft);
  const title = draft ? '草稿形態參考' : stages.length === 1 ? '最終形態參考' : '五段進階';
  const draftNote = draft ? '<p class="muted">草稿資料保留；暫不開放守城特化，前置轉職鏈與正式定位待後續規劃。</p>' : '';
  return `<div class="advancement-box">
    <h3>${title}</h3>
    ${draftNote}
    <div class="adv-stage-row">${stages.map((s, i) => `<div class="adv-stage">
      <div class="adv-stage-top"><strong>${i + 1}. ${s.name}</strong><span class="muted">${s.level || `Lv.${ADV_STAGE_LEVELS[i] || 1}`}</span></div>
      <div class="muted">裝備：${s.equip || '—'}</div>
      <div class="muted">技能：${(s.skills || []).join('、') || '—'}</div>
      ${s.note ? `<div class="muted">${s.note}</div>` : ''}
      ${s.image ? `<img class="adv-reference" src="${s.image}" alt="${s.name}最終職業參考圖" loading="lazy" decoding="async"/>` : ''}
    </div>`).join('')}</div>
  </div>`;
}

function renderSkillBook() {
  const rows = state.roster.map(h => {
    const s = heroStats(h);
    const promotion = promotionState(h);
    const info = promotion.info;
    const material = promotion.material;
    const variants = (h.jobBase.variants || []).map(v => `<div class="muted">· ${v.branch}：${(v.skills || []).join('、')}</div>`).join('');
    const attackLabel = attackTypeLabel(h.attackType || h.jobBase.attackType);
    const passive = jobPassive(h.job);
    const cooldown = SKILL_COOLDOWNS[h.job];
    const cooldownText = cooldown ? `｜冷卻 ${cooldown} 回合` : '';
    const guardianText = finalGuardianText(h);
    const draftText = h.jobBase?.draft ? '草稿規劃：暫不開放守城特化，前置轉職鏈之後再規劃。' : '';
    const chain = (h.jobBase.chain || [h.jobBase.first || '初心居民', h.name]).join(' → ');
    const promoteText = info.canPromote ? `｜下一階：${info.nextName}（Lv.${info.nextLevel}｜結晶 ${material}/1｜${resourceEntriesText(promotion.cost, { sep: ' / ' })}｜${promotion.hint}）` : '｜已滿階';
    return `<div class="item-card">
      <div class="item-top"><strong>${h.name}</strong><span class="muted">${h.jobBase.line || '生活生產系'}｜進階 ${info.stage + 1}/5</span></div>
      <div class="muted skill-stats">戰力 ${combatPower(h)}｜血 ${s.hp}｜攻 ${s.atk}｜防 ${s.def}｜治療 ${s.heal}</div>
      ${expBarHtml(h)}
      <p class="skill-goal">技能：${h.jobBase.skill ? `${h.jobBase.skill.name}｜${h.jobBase.skill.desc}｜攻 ${s.atk}｜治療 ${s.heal}｜冷卻 ${cooldown || 3} 回合` : `無主動技能｜攻 ${s.atk}｜治療 ${s.heal}`}</p><details class="skill-desc" ${state.ui?.skillOpen?.[h.uid]?'open':''} ontoggle="state.ui.skillOpen=state.ui.skillOpen||{};state.ui.skillOpen['${h.uid}']=this.open"><summary>說明</summary>
      <div class="muted">進階路線：${chain}</div>
      <div class="muted">被動定位：${passive.desc || '一般作戰單位'}｜屬性：${attackLabel}${cooldownText}</div>
      ${guardianText ? `<div class="muted">守城定位：${guardianText}</div>` : draftText ? `<div class="muted">${draftText}</div>` : ''}
      <div class="muted">${promoteText}</div>
      ${variants}</details>
    </div>`;
  }).join('');
  return rows ? `<p class="skill-sub">技能 ${state.roster.length} 人｜戰力預設可見</p>${rows}` : '<p class="skill-sub">技能｜尚無同伴</p>';
}

// v822：隊伍分頁 11 人 × 719px ≈ 7,900px，滑到底很累。折疊狀態放 localStorage 而不是存檔——
// 這是純 UI 偏好，不該跟著存檔膨脹，也不會動到存檔結構與 smoke 的存檔比對。
const COLLAPSE_HERO_KEY = 'prism-home-collapsed-heroes-v1';
let collapsedHeroCache = null;
function collapsedHeroes() {
  if (collapsedHeroCache) return collapsedHeroCache;
  try {
    const raw = localStorage.getItem(COLLAPSE_HERO_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    collapsedHeroCache = new Set(Array.isArray(parsed) ? parsed : []);
  } catch {
    collapsedHeroCache = new Set();
  }
  return collapsedHeroCache;
}
function persistCollapsedHeroes() {
  try { localStorage.setItem(COLLAPSE_HERO_KEY, JSON.stringify([...collapsedHeroes()])); } catch { /* 無 localStorage 時只是不記住 */ }
}
function toggleHeroCollapse(uid) {
  const set = collapsedHeroes();
  if (set.has(uid)) set.delete(uid); else set.add(uid);
  persistCollapsedHeroes();
  renderWorldSidebar(); render();
}
function setAllHeroesCollapsed(collapsed) {
  const set = collapsedHeroes();
  set.clear();
  if (collapsed) state.roster.forEach(hero => set.add(hero.uid));
  persistCollapsedHeroes();
  renderWorldSidebar(); render();
}
function squadToolsHtml() {
  const total = state.roster.length;
  const collapsed = state.roster.filter(hero => collapsedHeroes().has(hero.uid)).length;
  return `<div class="squad-tools">
    <span class="squad-count">同伴 ${total} 位${collapsed ? `｜已收合 ${collapsed}` : ''}</span>
    <button data-action="collapse-all" ${collapsed === total ? 'disabled' : ''}>全部收合</button>
    <button data-action="expand-all" ${collapsed === 0 ? 'disabled' : ''}>全部展開</button>
  </div>`;
}

function heroCard(h, opts = {}) {
  const s = heroStats(h);
  // 只有側欄呼叫時傳 { collapse: true }，同伴名單彈窗永遠展開（否則點開名單看到一排收合卡）
  const collapseEnabled = Boolean(opts && typeof opts === 'object' && opts.collapse);
  const collapsed = collapseEnabled && collapsedHeroes().has(h.uid);
  const promotion = promotionState(h);
  const info = promotion.info;
  const material = promotion.material;
  // v797：一件件列名字會長到七八行；超過 5 件就收成「…等 N 件」，完整清單留給 title。
  const boundNames = state.equipment.filter(e => e.boundHero === h.uid).map(e => e.name);
  const bound = boundNames.length
    ? (boundNames.length > 5 ? `<span title="${boundNames.join('、')}">${boundNames.slice(0, 5).join('、')}…等 ${boundNames.length} 件</span>` : boundNames.join('、'))
    : '無裝備';
  const setSkillNames = (typeof setSkillOf === 'function' ? setSkillOf(h) : []).map(id => SET_SKILLS[id].name);
  // 共鳴原本每個門檻都重印一次套裝名（同一個名字出現三四次），只留效果本身。
  const setText = (activeSetBonuses(h).map(b => b.desc).join('；') || '無套裝共鳴')
    + (setSkillNames.length ? `｜套裝技能：${setSkillNames.join('、')}` : '');
  const setSummary = equippedSetSummary(h);
  // 站位同時影響守城與大世界（前排 -10% 承傷、後排給脆皮），所以兩種指派都要能調。
  const canSetPosition = h.assignment === 'defense' || h.assignment === 'world';
  const positionButtons = canSetPosition
    ? Object.entries(POSITIONS).map(([p, pos]) => `<button data-action="position" data-id="${h.uid}" data-position="${p}" ${h.position === p ? 'class="active"' : ''}>${pos.name}</button>`).join('')
    : '';
  const positionText = canSetPosition && h.position ? ` · ${POSITIONS[h.position].name}` : '';
  const runeState = starRuneState(h);
  const runeButton = (h.type === 'hero' || h.isPlayer) && !runeState.locked ? `<button data-action="awaken-star-rune" data-id="${h.uid}" class="${runeState.ready ? '' : 'needs-material'}" title="星紋覺醒 ${runeState.level}/5：每階全屬性+4%${runeState.level >= 5 ? '（已滿階）' : `，下一階需結晶${runeState.cost.essence}、碎片${runeState.cost.shard}、金幣${runeState.cost.coin}`}">星紋 ${runeState.level}/5</button>` : '';
  const promoteButton = info.canPromote ? `<button data-action="promote-hero" data-id="${h.uid}" class="${promotion.ready ? '' : 'needs-material'}" title="${promotion.hint}；結晶來源：守城每6場、區域首領掉落">晉升</button>` : '';
  const raceText = Object.entries(s.raceBonus || {}).map(([race, value]) => `剋${race} +${Math.round(value * 100)}%`).join('、');
  const attackLabel = attackTypeLabel(h.attackType || h.jobBase.attackType);
  const zone = currentZone();
  const bossCounter = Array.isArray(zone?.boss?.weakness) && zone.boss.weakness.includes(h.attackType || h.jobBase.attackType);
  const guardianText = finalGuardianText(h);
  const defensePreview = defenderPreview(h);
  const worldLocked = !canJoinWorld(h);
  const assignedOutpostZone = outpostZoneOfHero(h);
  const assignedOutpostZoneDef = assignedOutpostZone ? zoneById(assignedOutpostZone) : null;
  // v821：狀態原本混在「職業 · 主角 · 屬性：物理 · 狀態：空閒」一整句裡，340px 側欄會折成一坨灰字。
  // 拆成獨立 pill，狀態另外上色（駐守金／遠征藍／受傷紅／生產綠／空閒灰）。
  // 注意：這段依賴 assignedOutpostZoneDef，必須放在它宣告之後（第一版放在上面，直接 TDZ 炸掉）。
  const heroStateText = h.injured ? '受傷' : h.assignment === 'defense' ? '駐守' : h.assignment === 'world' ? '遠征中' : h.assignment === 'outpost' ? `駐點中（${assignedOutpostZoneDef?.name || '採集點'}）` : h.assignment === 'idle' ? '空閒' : '生產中';
  const heroStateKey = h.injured ? 'injured' : (h.assignment || 'idle');
  const heroTypeText = h.type === 'protagonist' ? '主角' : h.type === 'hero' ? '戰鬥' : h.type === 'final' ? '最終' : '生產';
  const occupyDisabled = h.injured || (h.assignment === 'outpost' && assignedOutpostZone === zone.id);
  const occupyButton = outpostUnlocked(zone) ? `<button data-action="occupy-outpost" data-id="${h.uid}" ${occupyDisabled ? 'disabled' : ''}>佔領目前採集點</button>` : '';
  // 同行人數上限是隱形規則：按鈕停用卻沒說原因，玩家只會覺得壞掉。
  const worldCap = worldCompanionCap();
  const worldLockText = worldLocked ? `大世界探索（同行已滿 ${worldCompanions().length}/${worldCap}）` : '大世界探索';
  const worldLockTitle = worldLocked
    ? `大世界同行上限：主角 + ${worldCap} 名同伴（每次轉職 +1）。先讓一位同伴「休息」再換人上陣。`
    : `可加入遠征：主角 + ${worldCap} 名同伴（目前 ${worldCompanions().length}/${worldCap}）`;
  const actions = `
    <button data-action="defense" data-id="${h.uid}" ${h.injured ? 'disabled title="受傷中：先按「休息」免費休養或「治療」"' : ''}>${h.assignment === 'defense' ? '已駐守（點擊撤下）' : (h.injured ? '駐守防守（需先休養）' : '駐守防守')}</button>
    <button data-action="world" data-id="${h.uid}" title="${worldLockTitle}" ${worldLocked ? 'disabled' : ''}>${h.assignment === 'world' ? '同行中（點擊召回）' : worldLockText}</button>
    ${occupyButton}
    <button data-action="rest" data-id="${h.uid}" ${h.injured ? 'title="免費休養：立刻恢復，不消耗食物"' : (h.assignment === 'idle' ? 'title="已在待命：到生產建築就能指派工作"' : 'title="改回待命：不守城也不隨隊，之後可到生產建築指派工作"')}>${h.injured ? '休息' : (h.assignment === 'idle' ? '待命中' : '改回待命')}</button>
    <button data-action="detail-hero" data-id="${h.uid}">詳情</button>
    ${promoteButton}
    ${runeButton}
    ${positionButtons}
    ${!h.isPlayer && state.day >= 20 ? (() => { const g = affectionGiftState(h); return `<button data-action="affection-gift" data-id="${h.uid}" ${g.disabled ? 'disabled' : ''} title="好感度禮物 +5點（每位同伴每日1次）"><img class="style-icon" src="${AFFECTION_ICON}" alt="">禮物 +5｜${g.cost.coin}金${g.disabled ? `｜${g.hint}` : ''}</button>`; })() : ''}
    ${h.isPlayer ? '' : `<button data-action="to-reserve" data-id="${h.uid}" ${state.roster.length <= 1 ? 'disabled' : ''} title="移到候補名單，騰出名額給新同伴；隨時可以召回">移至候補</button>`}
    ${h.injured ? `<button data-action="heal" data-id="${h.uid}">治療（10 食物）</button>` : ''}`;
  return `<div class="unit-card hero-card rarity-border-${h.rarity}${collapsed ? ' is-collapsed' : ''}">
    <div class="hero-avatar">${avatarHtml(h.job, h.rarity)}</div>
    <div class="hero-main">
      <div class="unit-top"><strong class="rarity-${h.rarity}">${h.name}</strong><span class="muted">${RARITIES[h.rarity].name}</span>${collapseEnabled ? `<button class="hero-collapse" data-action="toggle-hero" data-id="${h.uid}" aria-expanded="${collapsed ? 'false' : 'true'}" title="${collapsed ? '展開完整數值、裝備與守城預覽' : '收合，只留戰力與指派'}">${collapsed ? '▸' : '▾'}</button>` : ''}</div>
      <div class="hero-meta">
        <span class="meta-pill meta-job">${info.currentName || h.jobBase.name}</span>
        <span class="meta-pill meta-type">${heroTypeText}</span>
        <span class="meta-pill meta-attr">屬性：${attackLabel}</span>
        <span class="meta-pill meta-state state-${heroStateKey}">${heroStateText}</span>
        ${collapsed ? `<span class="meta-pill meta-power">戰力 ${combatPower(h)}</span>` : ''}
        ${canSetPosition && h.position ? `<span class="meta-pill meta-pos">${POSITIONS[h.position].name}</span>` : ''}
      </div>
      ${expBarHtml(h)}
      <div class="hero-stats-grid">
        <span class="stat-chip stat-power"><b>${combatPower(h)}</b><i>戰力</i></span>
        <span class="stat-chip"><b>${s.hp}</b><i>血</i></span>
        <span class="stat-chip"><b>${s.atk}</b><i>攻</i></span>
        <span class="stat-chip"><b>${s.def}</b><i>防</i></span>
        <span class="stat-chip"><b>${s.crit}%</b><i>暴擊</i></span>
        <span class="stat-chip"><b>${s.dodge}%</b><i>閃避</i></span>
        <span class="stat-chip"><b>${s.hit}%</b><i>命中</i></span>
        ${h.type === 'protagonist' && h.job === 'traveler' ? '' : `<span class="stat-chip stat-stage"><i>進階</i><b>${info.stage + 1}/5</b></span>`}
        ${raceText ? `<span class="stat-chip stat-race">${raceText}</span>` : ''}
        ${h.jobBase.skill ? `<span class="stat-chip stat-skill">技能 ${h.jobBase.skill.name}</span>` : ''}
        ${bossCounter ? '<span class="counter-tag">首領對策</span>' : ''}
      </div>
      <div class="hero-facts">
        <div class="hero-fact"><span class="fact-key">裝備</span><span class="fact-val">${bound}</span></div>
        <div class="hero-fact"><span class="fact-key">套裝</span><span class="fact-val">${setSummary}</span></div>
        <div class="hero-fact"><span class="fact-key">流派</span><span class="fact-val">${heroAffixStyleInfo(h).style ? `<img class="style-icon" src="${AFFIX_STYLES[heroAffixStyleInfo(h).style].icon}" alt="">` : ''}${heroAffixStyleInfo(h).text}</span></div>
        ${h.isPlayer ? '' : `<div class="hero-fact"><span class="fact-key">好感</span><span class="fact-val"><img class="style-icon" src="${AFFECTION_ICON}" alt="">好感度 ${affectionInfoText(h)}</span></div>`}
        ${setText !== '無套裝共鳴' ? `<div class="hero-fact fact-sub"><span class="fact-key"></span><span class="fact-val">${setText}</span></div>` : ''}
        ${guardianText ? `<div class="hero-fact"><span class="fact-key">特化</span><span class="fact-val">${guardianText}</span></div>` : ''}
        <div class="hero-fact"><span class="fact-key">生產</span><span class="fact-val">${productionBonusText(h)}</span></div>
        <div class="hero-fact"><span class="fact-key">守城</span><span class="fact-val">${defensePreview.text.replace(/^守城預覽：/, '')}${h.assignment === 'defense' ? '（目前駐守）' : ''}</span></div>
      </div>
    </div>
    <div class="unit-actions">${actions}</div>
  </div>`;
}

function equipmentStatList(e) {
  const stats = [];
  if (e.affixStyle && AFFIX_STYLES[e.affixStyle]) stats.push(`詞條流派：${AFFIX_STYLES[e.affixStyle].name}`);
  if (e.baseStats.atk) stats.push(`攻擊 ${e.baseStats.atk}`);
  if (e.baseStats.def) stats.push(`防禦 ${e.baseStats.def}`);
  if (e.baseStats.hp) stats.push(`血量 ${e.baseStats.hp}`);
  if (e.baseStats.heal) stats.push(`治療 +${e.baseStats.heal}`);
  if (e.baseStats.crit) stats.push(`暴擊 +${e.baseStats.crit}%`);
  if (e.baseStats.dodge) stats.push(`閃避 +${e.baseStats.dodge}%`);
  if (e.baseStats.hit) stats.push(`命中 +${e.baseStats.hit}%`);
  if (e.baseStats.critDmg) stats.push(`暴擊傷害 +${e.baseStats.critDmg}%`);
  Object.entries(e.baseStats.production || {}).forEach(([k, v]) => stats.push(resourceText(k, v, '+')));
  const sub = e.subStats || {};
  if (sub.heal) stats.push(`副屬治療 +${sub.heal}`);
  if (sub.atk) stats.push(`副屬攻擊 +${sub.atk}`);
  if (sub.def) stats.push(`副屬防禦 +${sub.def}`);
  if (sub.hp) stats.push(`副屬血量 +${sub.hp}`);
  if (sub.crit) stats.push(`副屬暴擊 +${sub.crit}%`);
  if (sub.dodge) stats.push(`副屬閃避 +${sub.dodge}%`);
  if (sub.hit) stats.push(`副屬命中 +${sub.hit}%`);
  if (sub.critDmg) stats.push(`副屬暴擊傷害 +${sub.critDmg}%`);
  Object.entries(sub.production || {}).forEach(([k, v]) => stats.push(`副屬${resourceText(k, v, '+')}`));
  const refineTrait = refineTraitBonus(e.slot, e.refine || 0);
  if (refineTrait.crit) stats.push(`強化暴擊 +${refineTrait.crit}%`);
  if (refineTrait.dodge) stats.push(`強化閃避 +${refineTrait.dodge}%`);
  if (refineTrait.hit) stats.push(`強化命中 +${refineTrait.hit}%`);
  return stats;
}

function equipmentActionButtons(e) {
  const owner = e.boundHero ? heroById(e.boundHero) : null;
  const selected = heroById(state.selectedHero);
  const equipLabel = owner
    ? `已在 ${owner.name} 身上`
    : selected ? `裝備給 ${selected.name}` : '裝備給選中角色（先選人）';
  const equipDisabled = Boolean(owner) || !selected;
  const dupCount = state.equipment.filter(x => x.uid !== e.uid && x.templateId === e.templateId && !x.boundHero && !x.locked).length;
  const upgrade = equipmentUpgradeState(e);
  const upgradeText = upgrade.upgradeCost ? resourceEntriesText(upgrade.upgradeCost, { sep: ' / ' }) : '已滿階';
  const refineText = upgrade.refineCost ? resourceEntriesText(upgrade.refineCost, { sep: ' / ' }) : '已滿等';
  const punchCostText = upgrade.punchCost ? resourceEntriesText(upgrade.punchCost, { sep: ' / ' }) : '孔位已滿';
  const reforgeText = resourceEntriesText(upgrade.reforgeCost, { sep: ' / ' });
  const upgradeDisabled = Boolean(owner || !upgrade.nextQuality || dupCount === 0 || e.locked || !upgrade.upgrade.enough);
  const refineDisabled = !upgrade.refineCost || !upgrade.refine.enough;
  // 實機：鐵 100／廢料 10，但強化礦石 0，整排「強化」全是灰的，玩家找不到礦石從哪來。
  // 只在「缺礦石」這一個原因上點出來源，其他材料不足維持原本的 refineText。
  const oreNeed = Number(upgrade.refineCost?.ore || 0);
  const oreHave = Number(state.resources.ore || 0);
  const refineOreNote = oreNeed > oreHave
    ? `<p class="muted refine-ore-note">強化礦石 ${oreHave}／${oreNeed}</p>`
    : '';
  const punchDisabled = !upgrade.punchable || !upgrade.punch.enough;
  const reforgeDisabled = !upgrade.reforge.enough;
  const coinRefine = coinRefineCost(e);
  const coinRefineState = coinRefine ? resourceCostState(coinRefine) : null;
  return `
      <button data-action="equip" data-id="${e.uid}" ${equipDisabled ? 'disabled' : ''}>${equipLabel}</button>
      <button data-action="socket-ui" data-id="${e.uid}">鑲嵌卡片</button>
      <button data-action="punch-socket" data-id="${e.uid}" ${punchDisabled ? 'disabled' : ''}>${upgrade.punchable ? (punchDisabled ? `打孔｜${upgrade.punch.hint}` : `打孔 ${Math.round(punchChance(e) * 100)}%`) : '孔位已滿'}</button>
      <button data-action="refine-equipment" data-id="${e.uid}" ${refineDisabled ? 'disabled' : ''}>${refineDisabled ? `強化｜${upgrade.refine.hint}` : '強化'}</button>
      <button data-action="reforge-equipment" data-id="${e.uid}" ${reforgeDisabled ? 'disabled' : ''}>${reforgeDisabled ? `重鑄｜${upgrade.reforge.hint}` : '重鑄'}</button>
      ${state.day >= 20 && coinRefine ? `<button data-action="coin-refine-equipment" data-id="${e.uid}" ${coinRefineState.enough ? '' : 'disabled'} title="金幣精煉：代替礦石/鐵（第20天開放）">金幣精煉｜${coinRefine.coin}金${coinRefineState.enough ? '' : `｜${coinRefineState.hint}`}</button>` : ''}
      ${godmetalRefineNeed(e) ? (() => { const need = godmetalRefineNeed(e); const have = state.resources.godmetal || 0; const sc = godmetalSynthCost(); const st = resourceCostState(sc);
        return `<div class="muted"><img class="style-icon" src="../assets/icons/drops/drop-godmetal.webp" alt="">傳說以上精煉需神色金屬 ×${need}（持有 ${have}）${have < need ? '，缺少神色金屬' : ''}</div>`
          + `<button data-action="craft-godmetal" ${st.enough ? '' : 'disabled'} title="合成神色金屬：一般強化素材＋金幣">合成神色金屬｜${resourceEntriesText(sc, { sep: ' / ' })}${st.enough ? '' : `｜${st.hint}`}</button>`; })() : ''}
      ${`<div class="set-reforge"><div class="muted">詞條流派重鑄｜選流派決定副屬性，同流派2件啟動加成</div>`
        + Object.entries(SET_REFORGE).map(([key, plan]) => {
          const st = resourceCostState(plan.cost);
          return `<button data-action="reforge-set" data-id="${e.uid}" data-dir="${key}" ${st.enough ? '' : 'disabled'} title="${st.hint}"><img class="style-icon" src="../assets/icons/styles/style-${key}.webp" alt="">${plan.name}｜${plan.hint}｜${resourceEntriesText(plan.cost, { sep: ' / ' })}${st.enough ? '' : `｜${st.hint}`}</button>`;
        }).join('') + (state.day >= 20 ? (() => {
          const locks = reforgeLocksFor(e);
          const lockUi = subStatLockKeys(e).length
            ? `<div class="muted">鎖能力（最多2條，鎖定保留、其他重擲；鎖1條 ${coinReforgeCost(1).coin}金、鎖2條 ${coinReforgeCost(2).coin}金）</div>`
              + subStatLockKeys(e).map(k => `<label class="reforge-lock"><input type="checkbox" data-action="toggle-reforge-lock" data-id="${e.uid}" data-key="${k}" ${locks.includes(k) ? 'checked' : ''}>鎖 ${subStatLockLabel(e, k)}</label>`).join('')
            : '';
          return lockUi + Object.entries(SET_REFORGE).map(([key, plan]) => {
            const c = coinReforgeCost(locks.length); const st = resourceCostState(c);
            return `<button data-action="coin-reforge-set" data-id="${e.uid}" data-dir="${key}" ${st.enough ? '' : 'disabled'} title="金幣重鑄：代替廢料/精華，雙擲取高${locks.length ? `，鎖${locks.length}條` : ''}（第20天開放）"><img class="style-icon" src="../assets/icons/styles/style-${key}.webp" alt="">金幣重鑄·${plan.name}${locks.length ? `（鎖${locks.length}）` : ''}｜${c.coin}金${st.enough ? '' : `｜${st.hint}`}</button>`;
          }).join('');
        })() : '') + `</div>`}
      <button data-action="upgrade-equipment" data-id="${e.uid}" ${upgradeDisabled ? 'disabled' : ''}>${upgradeDisabled ? `升階｜${owner ? '已裝備中' : e.locked ? '已鎖定' : !upgrade.nextQuality ? '已滿階' : dupCount === 0 ? '缺同名裝備' : upgrade.upgrade.hint}` : '升階'}</button>
      <button data-action="lock-equipment" data-id="${e.uid}">${e.locked ? '解鎖裝備' : '鎖定裝備'}</button>
      <button data-action="decompose-equipment" data-id="${e.uid}" ${owner || e.locked ? 'disabled' : ''}>${owner ? '分解｜已裝備中' : e.locked ? '分解｜已鎖定' : '分解換材料'}</button>${refineOreNote}`;
}

function equipmentCard(e) {
  const owner = e.boundHero ? heroById(e.boundHero) : null;
  const stats = equipmentStatList(e);
  const filled = e.slots.filter(Boolean).length;
  const setInfo = e.set && EQUIP_SETS[e.set] ? EQUIP_SETS[e.set] : null;
  const setName = setInfo ? setInfo.name : '無套裝';
  const setBonusText = setInfo ? Object.entries(setInfo.bonus || {}).map(([tier,bonus]) => `${tier} 件｜${bonus.desc.replace(/^\d+ 件：/,'').split('、').join('<br>')}`).join('<br>') + `<br>${setEffectTextForSet(e.set)}` : '';
  const qualityName = EQUIP_QUALITY[e.quality]?.name || e.quality;
  const compareHero = heroById(state.selectedHero);
  const currentSlot = compareHero && !owner ? state.equipment.find(x => x.boundHero === compareHero.uid && x.slot === e.slot && x.uid !== e.uid) : null;
  const compareText = compareHero && !owner ? `對照 ${compareHero.name}：${currentSlot ? `${currentSlot.name} +${currentSlot.refine}` : '同槽空置'}` : '';
  const recommendation = equipmentRecommendation(e);
  return `<div class="item-card quality-${e.quality}">
    <div class="item-top"><strong>${e.name} +${e.refine}</strong><span class="muted equip-quality quality-text-${e.quality}">${qualityName} · ${slotName(e.slot)} · 孔 ${filled}/${e.slots.length}${e.locked ? ' · 已鎖定' : ''}</span></div>
    <div class="muted">${stats.join('、') || '無額外數值'}</div>
    <div class="muted">套裝：${setName}${setBonusText ? `｜${setBonusText}` : ''}</div>
    <div class="muted">${owner ? `裝備給：${owner.name}` : '未裝備'}</div>
    <div class="muted">${recommendation.text}</div>
    ${compareText ? `<div class="muted">${compareText}</div>` : ''}
    <div class="item-actions"><button data-action="inspect-equip" data-id="${e.uid}">檢視詳情</button>${equipmentActionButtons(e)}</div>
  </div>`;
}

function equipmentDetailHtml(e) {
  const owner = e.boundHero ? heroById(e.boundHero) : null;
  const stats = equipmentStatList(e);
  const filled = e.slots.filter(Boolean).length;
  const slotMeta = EQUIP_SLOTS.find(slot => slot.id === e.slot) || { id: e.slot, name: slotName(e.slot), icon: '物' };
  const setInfo = e.set && EQUIP_SETS[e.set] ? EQUIP_SETS[e.set] : null;
  const setName = setInfo ? setInfo.name : '無套裝';
  const setBonusText = setInfo ? Object.entries(setInfo.bonus || {}).map(([tier,bonus]) => `${tier} 件｜${bonus.desc.replace(/^\d+ 件：/,'').split('、').join('<br>')}`).join('<br>') + `<br>${setEffectTextForSet(e.set)}` : '';
  const qualityName = EQUIP_QUALITY[e.quality]?.name || e.quality;
  const upgrade = equipmentUpgradeState(e);
  const recommendation = equipmentRecommendation(e);
  const refineMaterialText = upgrade.refineCost ? `${resourceEntriesText(upgrade.refineCost, { sep: ' / ' })}｜${upgrade.refine.hint}` : '已滿等';
  const promotionMaterialText = upgrade.upgradeCost ? `${resourceEntriesText(upgrade.upgradeCost, { sep: ' / ' })}｜${upgrade.upgrade.hint}` : '已滿階';
  const punchMaterialText = upgrade.punchCost ? `${resourceEntriesText(upgrade.punchCost, { sep: ' / ' })}｜${upgrade.punch.hint}` : '孔位已滿';
  const reforgeMaterialText = `${resourceEntriesText(upgrade.reforgeCost, { sep: ' / ' })}｜${upgrade.reforge.hint}`;
  const slotDesc = {
    weapon: '武器',
    shield: '盾牌',
    armor: '鎧甲',
    headgear: '頭飾',
    garment: '披風',
    boots: '靴子',
    trinket: '飾品',
    accessory: '飾品'
  };
  const socketHtml = e.slots.length ? e.slots.map((uid) => {
    const card = uid ? cardById(uid) : null;
    const cls = card ? 'has-card' : 'empty';
    const label = card ? `${card.name} Lv.${card.level}` : '空鑲嵌孔';
    const icon = card ? '卡' : '空';
    const small = card ? `Lv.${card.level}` : '空孔';
    return `<div class="ro-socket ${cls}" title="${label}"><span class="ro-socket-gem">${icon}</span><small>${small}</small></div>`;
  }).join('') : '<div class="ro-socket-empty">此裝備尚未打孔，也沒有鑲嵌槽。</div>';
  const infoRows = [
    ['裝備類', slotMeta.name],
    ['品質', qualityName],
    ['目前位置', owner ? `已裝備給 ${owner.name}` : '未裝備（背包）'],
    ['強化', `+${e.refine}`],
    ['強化材料', refineMaterialText],
    ['升階材料', promotionMaterialText],
    ['打孔材料', punchMaterialText],
    ['重鑄材料', reforgeMaterialText],
    ['套裝', `${setName}${setBonusText ? `｜${setBonusText}` : ''}`],
    ['鑲卡規則', filled > 0 ? '拔卡 90% 安全' : '空孔可鑲卡'],
    ['配置預覽', recommendation.text],
    ['數值', stats.join('、') || '無額外數值'],
    ['職業限制', '全職業'],
    ['原型規則', '強化/打孔/鑲卡']
  ].map(([label, value]) => `<div class="ro-equip-row"><span>${label}</span><b>${value}</b></div>`).join('');
  return `<div class="ro-equip-window quality-${e.quality}">
    <div class="ro-equip-head">
      <div class="ro-equip-icon" aria-hidden="true">${slotMeta.icon}</div>
      <div class="ro-equip-title">
        <strong>${e.name} +${e.refine}</strong>
        <span class="muted equip-quality quality-text-${e.quality}">${qualityName} · ${slotMeta.name} · 孔 ${filled}/${e.slots.length}</span>
        <p class="equip-sub">${e.name}｜${slotMeta.name}｜強化 +${e.refine}｜孔 ${filled}/${e.slots.length}</p>
      </div>
    </div>
    <details class="equip-desc"><summary>說明</summary><p class="ro-equip-desc">${slotDesc[e.slot] || '裝備說明'}</p><div class="ro-equip-info">${infoRows}</div></details>
    <div class="ro-equip-sockets">
      <div class="ro-socket-label">鑲嵌孔位</div>
      <div class="ro-socket-row">${socketHtml}</div>
    </div>
    <div class="item-actions">${equipmentActionButtons(e)}</div>
  </div>`;
}

function cardRoleInfo(card) {
  const e = card.effects || {};
  const hasAttack = Boolean(e.atk || e.crit || e.critDmg || e.hit || e.race);
  const hasDefense = Boolean(e.def || e.hp || e.dodge);
  const hasProduction = Boolean(e.production && Object.keys(e.production).length);
  if (hasProduction && !hasAttack && !hasDefense) return '生產卡';
  if (hasAttack && !hasDefense) return '攻擊卡';
  if (hasDefense && !hasAttack) return '防禦卡';
  return '綜合卡';
}

function cardUpgradeState(card) {
  const maxed = card.level >= MAX_SOCKET_CARD_LEVEL;
  const cost = 3 + card.level * 2;
  const have = state.resources.shard || 0;
  const enough = !maxed && have >= cost;
  const hint = maxed ? '已達等級上限' : enough ? `卡片碎片 ${have}/${cost}` : `卡片碎片缺 ${cost - have}`;
  return { cost, enough, maxed, hint };
}

function cardRemovalState(card) {
  const eq = card?.boundEquip ? equipById(card.boundEquip) : null;
  const cost = { ...CARD_REMOVE_COST };
  const costState = resourceCostState(cost);
  const successChance = Math.round(CARD_REMOVE_SUCCESS_CHANCE * 100);
  const breakChance = 100 - successChance;
  const removable = Boolean(eq) && !card.locked;
  const enough = removable && costState.enough;
  const rule = eq
    ? card.locked
      ? '已鎖定卡片不可拔卡；請先解鎖。'
      : `拔卡成功率 ${successChance}%，失敗時卡片損毀且孔位清空；材料消耗：${resourceEntriesText(cost)}。`
    : '卡片尚未鑲入裝備，可放入相容空孔。';
  const hint = eq && !card.locked && !enough ? `${rule}｜${costState.hint}` : rule;
  return { eq, cost, successChance, breakChance, removable, enough, missing: costState.missing, hint };
}

function removeSocketCard(cardId) {
  const card = cardById(cardId);
  if (!card) return;
  const removal = cardRemovalState(card);
  if (!removal.eq) {
    addLog('這張卡片尚未鑲入裝備，無需移除。');
    afterChange();
    refreshRelatedModal();
    return;
  }
  if (card.locked) {
    addLog('這張卡片已鎖定，請先解鎖才能拔卡。');
    afterChange();
    refreshRelatedModal();
    return;
  }
  if (!confirm(`確定要拔卡「${card.name}」嗎？成功 ${removal.successChance}% 退回背包；失敗 ${removal.breakChance}% 卡片會損毀消失，孔位清空。材料 ${resourceEntriesText(removal.cost)} 一經消耗不退還。`)) return;
  if (!payCost(removal.cost)) return;
  const eq = removal.eq;
  const slotIndex = eq.slots.indexOf(card.uid);
  if (slotIndex >= 0) eq.slots[slotIndex] = null;
  if (Math.random() < CARD_REMOVE_SUCCESS_CHANCE) {
    card.boundEquip = null;
    addLog(`拔卡成功：「${card.name}」已從 ${eq.name} 退回背包。`);
  } else {
    state.socketCards = state.socketCards.filter(item => item.uid !== card.uid);
    addLog(`拔卡失敗：「${card.name}」損毀消失，${eq.name} 的孔位已清空。`);
  }
  afterChange();
  refreshRelatedModal();
}

function socketCardHtml(c) {
  const eq = c.boundEquip ? equipById(c.boundEquip) : null;
  const upgrade = cardUpgradeState(c);
  const recommendation = socketCardRecommendation(c);
  const sellPrice = 8 + c.level * 3;
  const duplicateCount = recommendation.duplicateCount;
  const removal = cardRemovalState(c);
  const lockButton = `<button data-action="lock-card" data-id="${c.uid}">${c.locked ? '解鎖卡片' : '鎖定卡片'}</button>`;
  const sellButton = eq || c.locked ? '' : `<button data-action="sell-card" data-id="${c.uid}">出售（${sellPrice} 金）</button>`;
  const upgradeButton = `<button data-action="upgrade-card" data-id="${c.uid}" ${upgrade.enough ? '' : 'disabled'}>${upgrade.maxed ? '已達等級上限' : `升級（卡片碎片 ${upgrade.cost}）`}</button>`;
  const removeButton = removal.eq && !c.locked ? `<button data-action="remove-card" data-id="${c.uid}" ${removal.enough ? '' : 'disabled'}>拔卡 ${removal.successChance}%</button>` : '';
  return `<div class="item-card">
    <div class="item-top"><strong>${c.name} Lv.${c.level}</strong><span class="muted">${slotName(c.slot)} · ${cardRoleInfo(c)}${c.locked ? ' · 已鎖定' : ''}</span></div>
    <div class="muted">${c.desc}</div>
    <div class="muted">效果強化：+${Math.round((c.level - 1) * 25)}% · ${eq ? `已鑲入：${eq.name}` : '尚未鑲嵌'} · 同型卡片 ×${duplicateCount}</div>
    <div class="muted">${recommendation.text}</div>
    <div class="muted">升級材料：${upgrade.hint}</div>
    <div class="item-actions"><button data-action="inspect-card" data-id="${c.uid}">檢視詳情</button>${upgradeButton}${removeButton}${lockButton}${sellButton}</div>
  </div>`;
}

function cardDetailHtml(c) {
  const eq = c.boundEquip ? equipById(c.boundEquip) : null;
  const role = cardRoleInfo(c);
  const roleClass = role === '攻擊卡' ? 'attack' : role === '防禦卡' ? 'defense' : role === '生產卡' ? 'production' : 'mixed';
  const roleIcon = role === '攻擊卡' ? '攻' : role === '防禦卡' ? '守' : role === '生產卡' ? '產' : '綜';
  const upgrade = cardUpgradeState(c);
  const removal = cardRemovalState(c);
  const sellPrice = 8 + c.level * 3;
  const lockButton = `<button data-action="lock-card" data-id="${c.uid}">${c.locked ? '解鎖卡片' : '鎖定卡片'}</button>`;
  const sellButton = eq || c.locked ? '' : `<button data-action="sell-card" data-id="${c.uid}">出售（${sellPrice} 金）</button>`;
  const upgradeButton = `<button data-action="upgrade-card" data-id="${c.uid}" ${upgrade.enough ? '' : 'disabled'}>${upgrade.maxed ? '已達等級上限' : `升級（卡片碎片 ${upgrade.cost}）`}</button>`;
  const removeButton = removal.eq && !c.locked ? `<button data-action="remove-card" data-id="${c.uid}" ${removal.enough ? '' : 'disabled'}>拔卡（${removal.successChance}% 成功）</button>` : '';
  const detailRow = (label, value) => `<div class="ro-equip-row"><span>${label}</span><b>${value}</b></div>`;
  const rows = [
    detailRow('卡片編號', c.id),
    detailRow('裝備槽', slotName(c.slot)),
    detailRow('卡片類型', role),
    detailRow('等級', `Lv.${c.level}`),
    detailRow('綁定裝備', eq ? eq.name : '尚未鑲嵌'),
    detailRow('取下規則', removal.eq ? `${removal.successChance}% 成功` : '未鑲嵌'),
    detailRow('鎖定狀態', c.locked ? '已鎖定' : '未鎖定'),
    detailRow('效果強化', `+${Math.round((c.level - 1) * 25)}%`),
    detailRow('升級材料', upgrade.hint),
    detailRow('重量', '0')
  ].join('');
  return `<div class="ro-card-window">
    <div class="ro-card-head">
      <div class="ro-card-art ${roleClass}" aria-hidden="true"><span>${roleIcon}</span><i></i></div>
      <div class="ro-card-title">
        <strong>${c.name}</strong>
        <span class="muted">${slotName(c.slot)} · ${role} · Lv.${c.level}</span>
        <p class="card-sub">卡片效果：${c.desc}</p>
      </div>
    </div>
    <details class="card-desc"><summary>說明</summary><div class="ro-equip-info">${rows}</div></details>
    <div class="item-actions">${upgradeButton}${removeButton}${lockButton}${sellButton}</div>
  </div>`;
}

function slotName(slot) {
  return { weapon: '武器', shield: '盾牌', armor: '鎧甲', headgear: '頭飾', garment: '披風', boots: '靴子', trinket: '飾品', accessory: '第二飾品' }[slot] || slot;
}

function equipmentSlotsHtml(hero) {
  const slots = EQUIP_SLOTS.map(slot => {
    const eq = state.equipment.find(e => e.boundHero === hero.uid && e.slot === slot.id);
    if (!eq) {
      return `<div class="equip-slot empty"><span>${slot.icon}</span><small>${slot.name}</small><small>未裝備</small></div>`;
    }
    const filled = eq.slots.filter(Boolean).length;
    const cardNames = eq.slots.filter(Boolean).map(uid => cardById(uid)?.name).filter(Boolean).join('、') || '尚未鑲卡';
    return `<button class="equip-slot" data-action="inspect-equip" data-id="${eq.uid}">
      <span>${slot.icon}</span><strong>${eq.name}</strong><small>孔 ${filled}/${eq.slots.length}｜${cardNames}</small>
    </button>`;
  }).join('');
  return `<div class="equip-grid" aria-label="${hero.name} 的裝備欄">${slots}</div>`;
}

function heroDetailModalHtml(h) {
  const s = heroStats(h);
  const detailRow = (label, value) => `<div class="ro-stat-row"><span>${label}</span><b>${value}</b></div>`;
  const promotion = promotionState(h);
  const promotionInfo = promotion.info;
  const roleText = h.type === 'protagonist' && h.job === 'traveler'
    ? (JOB_META.traveler?.chain || ['見習旅人', '轉職分支']).join(' → ')
    : h.jobBase.chain
      ? h.jobBase.chain.join(' → ')
      : (h.jobBase.tier ? `${h.jobBase.first || '初心居民'} → ${h.name}` : '一般同伴');
  const promotionRow = detailRow('轉職進度', h.isPlayer && h.job === 'traveler'
    ? (promotion.ready ? '可轉職' : `待${promotion.hint}`)
    : promotionInfo.canPromote ? `下一階：${promotionInfo.nextName}｜${promotion.hint}` : '已滿階');
  const promoteButton = promotionInfo.canPromote
    ? `<button data-action="promote-hero" data-id="${h.uid}" class="${promotion.ready ? '' : 'needs-material'}" title="${promotion.hint}；結晶來源：守城每6場、區域首領掉落">晉升</button>`
    : '';
  const setSkillNames2 = (typeof setSkillOf === 'function' ? setSkillOf(h) : []).map(id => SET_SKILLS[id].name);
  const setText = `${equippedSetSummary(h)}${activeSetBonuses(h).length ? `｜${activeSetBonuses(h).map(b => b.desc).join('；')}` : '｜目前未啟動套裝效果'}${setSkillNames2.length ? `｜套裝技能：${setSkillNames2.join('、')}` : ''}`;
  const raceText = Object.entries(s.raceBonus || {}).map(([race, value]) => `${race} +${Math.round(value * 100)}%`).join('；') || '無';
  const guardianRow = finalGuardianText(h) ? detailRow('守衛定位', finalGuardianText(h)) : '';
  const variantRow = h.jobBase.variants ? detailRow('技能分支', h.jobBase.variants.map(v => v.branch).join('、')) : '';
  const basicRows = [
    detailRow('等級 / 經驗', `Lv.${h.level} EXP ${h.exp||0}/${expNextThreshold(h)}`),
    // 實機 D137：主角已經 Lv.36、advanceStage=3（聖殿騎士），詳情「職業」卻寫「聖盾戰士」——
    // jobBase.name 是分支的終階名，不是目前階段名，玩家會以為已經四轉。
    detailRow('職業', (h.jobBase.stages && h.jobBase.stages.length) ? stageInfo(h).currentName : h.jobBase.name),
    detailRow('攻擊屬性', attackTypeLabel(h.attackType || h.jobBase.attackType)),
    detailRow('稀有度', RARITIES[h.rarity].name),
    detailRow('站位', h.assignment === 'defense' && h.position ? POSITIONS[h.position].name : '未駐守'),
    // 同一個坑：技能欄也直接寫分支終階的主動技能，Lv.36 未轉職時就顯示「聖盾守護」，
    // 玩家會以為現在就能用。改成：有階段資料時先寫「本階段」的技能清單，主動技能標註解鎖階段。
    detailRow('技能', (() => {
      const si = (h.jobBase.stages && h.jobBase.stages.length) ? stageInfo(h) : null;
      const cur = si && si.stages[si.stage] ? si.stages[si.stage].skills : null;
      if (cur && cur.length) {
        const locked = si.stage < si.stages.length - 1 && h.jobBase.skill
          ? `（${h.jobBase.skill.name} 未解鎖）` : '';
        return `${cur.join('、')}${locked}`;
      }
      return h.jobBase.skill ? h.jobBase.skill.name : '無主動技能';
    })()),
    detailRow('星級', h.isPlayer ? '主角' : heroStars(h) ? `${heroStarText(h)} +${heroStars(h) * 8}%` : '☆☆☆☆☆'),
    detailRow('好感度', h.isPlayer ? '主角' : affectionInfoText(h)), // v1206
    detailRow('生產加成', productionBonusText(h)),
    detailRow('被動定位', jobPassive(h.job).name || '一般'),
    promotionRow,
    guardianRow,
    variantRow
  ].join('');
  const combatRows = [
    detailRow('血量', s.hp),
    detailRow('攻擊', s.atk),
    detailRow('防禦', s.def),
    detailRow('治療', s.heal),
    detailRow('暴擊', `${s.crit}%`),
    detailRow('閃避', `${s.dodge}%`),
    detailRow('暴擊傷害', `${s.critDmg}%`),
    detailRow('命中', `${s.hit}%`),
    detailRow('種族剋制', raceText)
    // v895：套裝共鳴只留下方完整面板，戰鬥數值區不再重複摘要列。
  ].join('');
  return `<div class="detail-status">
    <p class="hero-sub">${h.name}｜Lv.${h.level}｜HP ${s.hp}｜攻擊 ${s.atk}</p><div class="modal-hero rarity-${h.rarity} rarity-border-${h.rarity}">${avatarHtml(h.job, h.rarity)}<div><h2>${h.name}</h2></div></div>
    <details class="hero-desc"><summary>說明</summary><div class="ro-status-grid">
      <section class="ro-panel"><h3>基礎資料</h3>${basicRows}</section>
      <section class="ro-panel"><h3>戰鬥數值</h3>${combatRows}</section>
    </div></details>
    <section class="ro-equipment-panel"><h3>裝備與卡片</h3>${equipmentSlotsHtml(h)}</section>
    ${heroSetPanelHtml(h)}
    ${advancementHtml(h)}
    <div class="unit-actions">${promoteButton}${h.isPlayer ? '' : `<button data-action="to-reserve" data-id="${h.uid}" ${state.roster.length <= 1 ? 'disabled' : ''}>移至候補（騰出名額）</button>`}<button data-close>關閉</button></div>
  </div>`;
}

function bagHtml(opts = {}) {
  // v823：340px 側欄原本平鋪整個背包——實測 148 張卡 × 三段區塊 = 109,597px 頁高，
  // 玩家在側欄根本滑不到底，也永遠看不到「雜物與材料」。compact 版只留工具列＋篩選＋前幾筆，
  // 完整清單交給已經做好的 1040px 背包彈窗（同一個 bagHtml，不傳 opts 就是完整版）。
  const compact = Boolean(opts && typeof opts === 'object' && opts.compact === true);
  if (!state.selectedHero && state.roster.length) state.selectedHero = state.roster[0].uid;
  const equipFilter = state.ui.bagEquipFilter || 'all';
  const cardFilter = state.ui.bagCardFilter || 'all';
  const matchesEquip = eq => equipFilter === 'all' || (equipFilter === 'equipped' ? Boolean(eq.boundHero) : equipFilter === 'locked' ? Boolean(eq.locked) : !eq.boundHero);
  const matchesCard = card => cardFilter === 'all' || (cardFilter === 'bound' ? Boolean(card.boundEquip) : !card.boundEquip);
  const qualityRank = eq => Object.keys(EQUIP_QUALITY).indexOf(eq.quality);
  const filteredEquip = state.equipment.filter(matchesEquip).sort((a, b) => Number(Boolean(b.boundHero)) - Number(Boolean(a.boundHero)) || Number(Boolean(b.locked)) - Number(Boolean(a.locked)) || qualityRank(b) - qualityRank(a) || b.refine - a.refine);
  const filteredCards = state.socketCards.filter(matchesCard).sort((a, b) => Number(Boolean(b.boundEquip)) - Number(Boolean(a.boundEquip)) || b.level - a.level);
  const equipCounts = {
    all: state.equipment.length,
    equipped: state.equipment.filter(eq => eq.boundHero).length,
    locked: state.equipment.filter(eq => eq.locked).length,
    loose: state.equipment.filter(eq => !eq.boundHero).length
  };
  const cardCounts = {
    all: state.socketCards.length,
    bound: state.socketCards.filter(card => card.boundEquip).length,
    loose: state.socketCards.filter(card => !card.boundEquip).length
  };
  const equipFilterButtons = [['all', '全部'], ['equipped', '已裝備'], ['locked', '已鎖定'], ['loose', '未裝備']]
    .map(([value, label]) => `<button data-action="bag-filter-equip" data-filter="${value}" ${equipFilter === value ? 'disabled' : ''}>${label} ${equipCounts[value]}</button>`).join('');
  const cardFilterButtons = [['all', '全部'], ['bound', '已鑲嵌'], ['loose', '未鑲嵌']]
    .map(([value, label]) => `<button data-action="bag-filter-card" data-filter="${value}" ${cardFilter === value ? 'disabled' : ''}>${label} ${cardCounts[value]}</button>`).join('');
  const recyclableEquip = state.equipment.filter(eq => !eq.boundHero && !eq.locked).length;
  const sellableCards = state.socketCards.filter(card => !card.boundEquip && !card.locked).length;
  const loadout = loadoutReadiness();
  const misc = ['food', 'wood', 'stone', 'iron', 'leather', 'dust', 'essence', 'ore', 'shard', 'scrap', 'coin']
    .map(k => resourceChip(k, state.resources[k] || 0)).join('');
  const selected = heroById(state.selectedHero);
  // 換裝備對象原本只能關背包→開名單→點卡片→再開背包，玩家在第 30 晚前想
  // 給伐木者補護甲時直接迷路（實測 selectedHero 仍是藥劑師）。這裡給下拉。
  const ownerSelect = `<select class="bag-owner-select" data-action="bag-owner">`
    + `<option value="">— 選角色 —</option>`
    + state.roster.map(h => `<option value="${h.uid}"${selected && selected.uid === h.uid ? ' selected' : ''}>${h.name}（Lv.${h.level}）${h.assignment === 'defense' ? '・駐守' : h.assignment === 'world' ? '・遠征' : ''}</option>`).join('')
    + `</select>`;
  const ownerBanner = `<p class="bag-owner">角色：<strong>${selected ? `${selected.name}（Lv.${selected.level}）` : '未選擇'}</strong>${ownerSelect}</p>`;
  // 實測 D151：守軍換上裝備、首頁的「裝備不足」警告消失後，換裝顧問整顆按鈕也跟著不見，
  // 結果背包 75 張卡、37 件裝完全沒有入口可以處置。顧問入口改放背包，永遠找得到。
  const advisorEntry = `<button class="ghost small" data-action="auto-gear-defense">顧問</button>`
    + (sellableCards ? ` <button class="ghost small" data-action="sell-loose-cards">售卡 ${sellableCards}</button>` : '');
  const decomposeAllEntry = recyclableEquip > 1
    ? `<button class="ghost small" data-action="decompose-loose-gear">分解 ${recyclableEquip}</button>` : '';
  const cleanupHint = `<p class="bag-sub">裝備 ${state.equipment.length} 件｜卡片 ${state.socketCards.length} 張｜可分解 ${recyclableEquip}｜可售卡 ${sellableCards}</p><details class="bag-desc"><summary>說明</summary><p class="muted">已裝備／已鑲嵌／已鎖定不列入整理</p></details>${advisorEntry}${decomposeAllEntry}${ownerBanner}<p class="muted" style="display:none">「全部」含已裝備與未裝備；要專看未裝備請點「未裝備」。整理建議：可分解裝備 ${recyclableEquip} 件；可出售卡片 ${sellableCards} 張。已裝備、已鑲嵌或已鎖定物品不會列入。</p><p class="muted" style="display:none">${loadout.text}</p>`;
  // 角色圖鑑：抽卡一直只加碎片，玩家看不到「我到底收集了什麼」，抽到重複也沒有任何回饋感。
  let codexEntries = Object.entries(state.codex || {})
    .map(([jobId, count]) => ({ job: JOBS.find(j => j.id === jobId), count: Number(count) || 0 }))
    .filter(entry => entry.job && entry.count > 0)
    .sort((a, b) => b.count - a.count || String(a.job.name).localeCompare(String(b.job.name)));
  if (!codexEntries.length && state.roster?.length) codexEntries = state.roster.map(h => ({ job: h.jobBase, count: 1 }));
  // v1175：主角卡置頂標「主角」，不讓最高 count 的同伴當頭像
  const heroForCodex = playerHero();
  if (heroForCodex) {
    const heroJob = JOBS.find(j => j.id === heroForCodex.job) || heroForCodex.jobBase;
    if (heroJob) {
      codexEntries = codexEntries.filter(e => e.job.id !== heroJob.id);
      codexEntries.unshift({ job: heroJob, count: Math.max(1, Number(state.codex?.[heroJob.id]) || 1), isPlayer: true });
    }
  }
  const codexHtml = `<section class="bag-section"><h3>角色圖鑑 <span class="codex-count">（${codexEntries.length}/${JOBS.length}）</span></h3>`
    + `<p class="codex-sub">圖鑑 ${codexEntries.length}/${JOBS.length}｜覺醒標籤保留</p><details class="codex-desc" ${state.ui?.codexOpen?'open':''} ontoggle="state.ui.codexOpen=this.open"><summary>說明</summary><p class="muted">收集記錄</p></details>`
    + `<div class="card-row codex-grid">${codexEntries.length
      ? codexEntries.map(({ job, count, isPlayer }) => {
        const rarityId = job.tierRarity || job.rarity || 'common';
        const rarityName = RARITIES[rarityId]?.name || RARITIES.common.name;
        return `<article class="unit-card codex-card rarity-${rarityId}"><div class="unit-head"><span>${job.icon || '✦'}</span><strong>${isPlayer ? '主角・' : ''}${job.name}</strong><span class="pill">${isPlayer ? '主角' : rarityName}</span></div>`
          + `<p class="muted codex-awaken">${count > 1 ? `覺醒：+${count - 1}` : '覺醒：初次獲得'}</p></article>`;
      }).join('')
      : '<p class="muted">尚無收集記錄</p>'}</div>`
    // v1195 怪物圖鑑（原本只有角色圖鑑）：既有 RO 精靈圖，預設收合不拉長頁
    + `<details class="codex-desc monster-codex"><summary>怪物圖鑑（${MONSTERS.length}）</summary>`
    + `<div class="card-row codex-grid">${MONSTERS.map(m => `<article class="unit-card codex-card monster-codex-card"><div class="unit-head">${m.spriteUrl ? `<span class="monster-sprite" style="background-image:url('${m.spriteUrl}')"></span>` : ''}<strong>${m.name}</strong><span class="pill">${m.race || ''}</span></div><p class="muted codex-awaken">弱點：${(m.weakness || []).join('、') || '無'}</p></article>`).join('')}</div></details></section>`;
  if (compact) {
    const slotIcon = slotId => EQUIP_SLOTS.find(slot => slot.id === slotId)?.icon || '裝';
    const equipRow = eq => `<div class="bag-compact-row">
      <span class="bc-icon">${slotIcon(eq.slot)}</span>
      <span class="bc-name">${eq.name}${eq.refine ? ` +${eq.refine}` : ''}</span>
      <span class="bc-tag${eq.boundHero ? ' is-bound' : eq.locked ? ' is-locked' : ''}">${eq.boundHero ? '已裝備' : eq.locked ? '已鎖定' : '未裝備'}</span>
    </div>`;
    const cardRow = card => `<div class="bag-compact-row">
      <span class="bc-icon">卡</span>
      <span class="bc-name">${card.name}${card.level > 1 ? ` Lv.${card.level}` : ''}</span>
      <span class="bc-tag${card.boundEquip ? ' is-bound' : ''}">${card.boundEquip ? '已鑲嵌' : '未鑲嵌'}</span>
    </div>`;
    return `${cleanupHint}
      <section class="bag-section"><h3>裝備 <span class="muted">${equipCounts.all} 件</span></h3>
        <div class="item-actions">${equipFilterButtons}</div>
        <div class="bag-compact-list">${filteredEquip.slice(0, 5).map(equipRow).join('') || '<p class="muted">尚無裝備</p>'}</div>
      </section>
      <section class="bag-section"><h3>鑲嵌卡 <span class="muted">${cardCounts.all} 張</span></h3>
        <div class="item-actions">${cardFilterButtons}</div>
        <div class="bag-compact-list">${filteredCards.slice(0, 3).map(cardRow).join('') || '<p class="muted">尚無鑲嵌卡</p>'}</div>
      </section>
      <button class="bag-open-full" data-action="open-bag">開啟完整背包（${equipCounts.all} 件裝備／${cardCounts.all} 張卡／圖鑑）</button>`;
  }
  const bagTab = ['equip','card','codex','misc'].includes(state.ui?.bagTab) ? state.ui.bagTab : 'equip'; // v1179 背包拆子分頁不要拉超級長
  const bagTabs = `<div class="bag-subtabs">${[['equip','裝備'],['card','卡片'],['codex','圖鑑'],['misc','雜物']].map(([t, label]) => `<button data-action="bag-subtab" data-tab="${t}" class="${bagTab === t ? 'active' : ''}">${label}</button>`).join('')}</div>`;
  const bagShowAll = Boolean(state.ui?.bagShowAll); // v1181 行囊260件預設只展開前24件抓重點
  const bagMore = (total, label) => total > 24 ? `<div class="item-actions"><button data-action="bag-show-all">${bagShowAll ? '收合（只看前 24 件）' : `顯示全部${label}（共 ${total}）`}</button></div>` : '';
  return `${cleanupHint}<div class="bag-sections" data-bag-tab="${bagTab}">${bagTabs}<section class="bag-section" data-bag-section="equip"><h3>裝備 <span class="muted">${filteredEquip.length} 件</span></h3><div class="item-actions">${equipFilterButtons}</div><div class="card-row">${(bagShowAll ? filteredEquip : filteredEquip.slice(0, 24)).map(equipmentCard).join('') || '<p class="muted">尚無裝備</p>'}</div>${bagMore(filteredEquip.length, '裝備')}</section>
    <section class="bag-section" data-bag-section="card"><h3>鑲嵌卡 <span class="muted">${filteredCards.length} 張</span></h3><div class="item-actions">${cardFilterButtons}</div><div class="card-row">${(bagShowAll ? filteredCards : filteredCards.slice(0, 24)).map(socketCardHtml).join('') || '<p class="muted">尚無鑲嵌卡</p>'}</div>${bagMore(filteredCards.length, '鑲嵌卡')}</section>
    ${codexHtml.replace('class="bag-section"', 'class="bag-section" data-bag-section="codex"')}
    <section class="bag-section" data-bag-section="misc"><h3>雜物與材料</h3><div class="bag-misc">${misc}</div></section></div>`;
}

function openRosterModal() {
  const worldCapNote = `同行：主角 + ${worldCompanionCap()} 人｜目前 ${worldCompanions().length}/${worldCompanionCap()}｜轉職 +1`;
  const reserve = Array.isArray(state.reserveRoster) ? state.reserveRoster : [];
  const reserveSwapHtml = (() => {
    if (!reserve.length) return '';
    const healthy = reserve.filter(hero => !hero.injured);
    const best = (healthy.length ? healthy : reserve).reduce((a, b) => (combatPower(b) > combatPower(a) ? b : a));
    const allPool = state.roster.filter(hero => !hero.isPlayer && !isHomeSupportJob(hero.job));
    const idlePool = allPool.filter(hero => hero.assignment !== 'worker');
    const pool = idlePool.length ? idlePool : allPool;
    const worst = pool.length ? pool.reduce((a, b) => (combatPower(b) < combatPower(a) ? b : a)) : null;
    const compare = worst
      ? `候補最強 ${best.name} 戰力 ${combatPower(best)}｜隊上最弱 ${worst.name} 戰力 ${combatPower(worst)}`
      : '隊上只有主角，沒有可以換下來的人';
    const better = worst && combatPower(best) > combatPower(worst) && !best.injured;
    return `<p class="muted">${compare}${better ? '' : '（候補沒有更強的人）'}</p><div class="unit-actions"><button data-action="swap-reserve-best" ${better ? '' : 'disabled'}>用候補最強的換掉隊上最弱的</button></div>`;
  })();
  const reserveHtml = reserve.length
    ? `<section class="bag-section"><h3>候補名單 ${reserve.length} 人（名冊 ${rosterCapText()}）</h3>${reserveSwapHtml}<details class="roster-desc"><summary>說明</summary><p class="muted">名冊與上場上限說明</p></details><div class="card-row">${reserve.map(h => `<article class="unit-card"><div class="unit-head"><span>${h.icon || '🙂'}</span><strong>${h.name}</strong><span class="pill">${RARITIES[h.rarity]?.name || ''}</span></div><p class="muted">Lv.${h.level}・${JOBS.find(j => j.id === h.job)?.name || h.job}</p><div class="unit-actions"><button data-action="recall-reserve" data-id="${h.uid}" ${rosterHasRoomFor(h) ? '' : 'disabled'}>召回 ${h.name}${rosterHasRoomFor(h) ? '（名冊還有位子）' : `（名冊已滿 ${rosterCapText()}：先對一張戰鬥卡按「移至候補」再召回）`}</button></div></article>`).join('')}</div></section>`
    : '';
  // 全隊受傷時（例如首領波撤退）玩家要一張一張點「休息」，六個人六次；守軍直接變 0 卻沒有捷徑。
  const injuredHeroes = state.roster.filter(hero => hero.injured);
  const restAllHtml = injuredHeroes.length
    ? `<p class="muted">🩹 ${injuredHeroes.length} 名受傷</p><div class="unit-actions"><button data-action="rest-all">全部休養（${injuredHeroes.length} 人，免費）</button></div>`
    : '';
  openModal(`<h2>同伴名單</h2><p class="roster-sub">同伴 ${state.roster.length} 人（戰鬥 ${combatRosterCount()}・家園人手 ${homeSupportCount()}）｜名冊 ${rosterCapText()}</p><details class="roster-desc" ${state.ui?.rosterOpen?'open':''} ontoggle="state.ui.rosterOpen=this.open"><summary>說明</summary><p class="muted roster-note">${worldCapNote}</p></details>${restAllHtml}<div class="card-row">${state.roster.map(heroCard).join('')}</div>${reserveHtml}<div class="unit-actions"><button data-close>關閉</button></div>`);
  // 名單原本不在 activeModal 追蹤裡：按「休息／全部休養」後整個名單會被關掉，玩家得重新打開。
  activeModal = { view: 'roster' };
}

function openBagModal() {
  // 實機踩到：玩家上次停在「已裝備」篩選，首頁又跳「主角只穿了 0 件，到背包裝武器」，
  // 一打開背包只有 2 件已裝備的東西、一個可按的按鈕都沒有，看起來像壞掉。
  // 開背包時若篩選停在「已裝備」而背包裡其實有未裝備的，就自動切回「全部」。
  openModal(`<h2>背包</h2>${bagHtml()}<div class="unit-actions"><button data-close>關閉</button></div>`);
  activeModal = { view: 'bag' };
}

function inspectEquipment(equipId) {
  const eq = equipById(equipId);
  if (!eq) { openBagModal(); return; }
  openModal(`<h2>裝備檢視</h2>${equipmentDetailHtml(eq)}<div class="unit-actions"><button data-close>關閉</button></div>`);
  activeModal = { view: 'equip', id: eq.uid };
}

function inspectCard(cardId) {
  const c = cardById(cardId);
  if (!c) { openBagModal(); return; }
  openModal(`<h2>鑲嵌卡檢視</h2>${cardDetailHtml(c)}<div class="unit-actions"><button data-close>關閉</button></div>`);
  activeModal = { view: 'card', id: c.uid };
}

function refreshRelatedModal() {
  if (!activeModal || document.getElementById('modalBackdrop')?.classList.contains('hidden')) return;
  if (activeModal.view === 'equip' || activeModal.view === 'socket') {
    const eq = equipById(activeModal.id);
    if (eq) { inspectEquipment(eq.uid); return; }
  }
  if (activeModal.view === 'card') {
    const c = cardById(activeModal.id);
    if (c) { inspectCard(c.uid); return; }
  }
  if (activeModal.view === 'roster') { openRosterModal(); return; }
  if (activeModal.view === 'hero') {
    const hh = heroById(activeModal.id);
    if (hh) { openModal(heroDetailModalHtml(hh)); return; }
  }
  // 建築詳情升完級還顯示舊耐久／舊塔戰力，玩家會以為升級失敗（實測城牆已 160、
  // 視窗仍寫 120）。activeModal.view === 'building' 原本沒被處理。
  if (activeModal.view === 'building') { openBuildingModal(activeModal.id); return; }
  if (activeModal.view === 'bag' || activeModal.view === 'equip' || activeModal.view === 'socket' || activeModal.view === 'card') openBagModal();
}

function openModal(html, options = {}) {
  activeModal = null;
  document.getElementById('modalBody').innerHTML = html;
  const closeButton = document.getElementById('modalClose');
  if (closeButton) closeButton.style.display = '';
  document.getElementById('modalBackdrop').classList.remove('hidden');
}

document.addEventListener('keydown',e=>{if(e.key==='Escape')closeModal()});
document.addEventListener('click',e=>{if(e.target.id==='modalBackdrop')closeModal()});
function closeModal() {
  activeModal = null;
  document.getElementById('modalBackdrop').classList.add('hidden');
  // v1176 彈窗關閉後立刻檢查自動續打，不靜默停住等下一秒 tick 或手動探索
  setTimeout(() => { try { tickWorldCooldown(); } catch (e) {} }, 50);
}

document.addEventListener('click', (ev) => {
  const btn = ev.target.closest('[data-action], [data-close]');
  if (!btn || btn.disabled) return;
  if (btn.hasAttribute('data-close')) return closeModal();
  let action = btn.dataset.action;
  if (action === 'menu-system') action = 'system-menu';
  const id = btn.dataset.id;
  if (action === 'recruit') return recruit(1);
  if (action === 'recruit-ten') return recruit(10);
  if (action === 'reveal-card') return revealPendingCard();
  if (action === 'flip-result-card') return flipResultCard(Number(btn.dataset.index));
  if (action === 'reveal-all-result-cards') return revealAllResultCards();
  if (action === 'gacha-skip') return skipGachaFx();
  if (action === 'close-gacha-focus') return closeGachaFocus();
  if (action === 'preview-rarity') return previewRitual(id);
  if (action === 'preview-ten') return previewRitual('ultra', 10);
  if (action === 'pool-filter') { gachaPoolFilter = btn.dataset.rarity || 'all'; poolShowAll = false; applyPoolFilter(); scrollPageTop(); return; } // v1181 篩選一律回頂＋預設收合
  if (action === 'pool-show-all') { poolShowAll = !poolShowAll; applyPoolFilter(); if (!poolShowAll) scrollPageTop(); return; }
  if (action === 'confirm-name') return confirmIntroName();
  if (action === 'reload-page') {
    if (typeof location !== 'undefined' && location.reload) location.reload();
    return;
  }
  if (action === 'restore-other-tab') {
    const otherRaw = localStorage.getItem(SAVE_OTHER_TAB_KEY);
    if (!otherRaw) return;
    try { const other=JSON.parse(otherRaw); if (progressScore(other) < progressScore(state) && typeof confirm==='function' && !confirm(`這份備份比目前舊（備份第 ${other.day} 天／目前第 ${state.day} 天），改用會倒退進度。確定要改用嗎？`)) return; } catch(e){}
    try { localStorage.setItem(SAVE_OTHER_TAB_KEY, JSON.stringify(state)); } catch(e){} // 目前進度先備份，可回溯
    localStorage.setItem(SAVE_KEY, otherRaw); // v1175 不刪備份：裡面是剛備份的目前進度
    if (typeof location !== 'undefined' && location.reload) location.reload();
    return;
  }
  if (action === 'open-starter') return openStarterDraft();
  if (action === 'starter-pick') return starterPick(id);
  if (action === 'toggle-records') { // v938：戰鬥/家園獎勵紀錄預設收合，按鈕切換展開
    const el = document.getElementById(btn.dataset.target);
    if (el) {
      const open = el.classList.toggle('records-open');
      el.classList.toggle('records-collapsed', !open);
      btn.setAttribute('aria-expanded', String(open));
      btn.textContent = `${open ? '▾' : '▸'} ${btn.dataset.label}（${open ? '展開中' : '收合中'}）`;
    }
    return;
  }
  if (action === 'toggle-hero') return toggleHeroCollapse(id);
  if (action === 'collapse-all') return setAllHeroesCollapsed(true);
  if (action === 'expand-all') return setAllHeroesCollapsed(false);
  if (action === 'auto-defenders') {
    const fromNoDefender = document.getElementById('modalBackdrop')?.innerText?.includes('守軍 0 人');
    autoFillDefenders();
    if (fromNoDefender) closeModal(); // v1154：排好後舊彈窗的「0 人」數字已過期，不要留著誤導
    return;
  }
  if (action === 'auto-defenders-night') {
    // v870：全新存檔第一次按「入夜」時，這個彈窗以前只有「自動排守軍／我自己編」，
    // 沒有一顆按下去就會繼續入夜的按鈕 —— 玩家補完守軍還得自己再按一次入夜。
    autoFillDefenders();
    closeModal();
    if (defenders().length) return startNight();
    return;
  }
  if (action === 'auto-stances') {
    const list = defenders();
    if (!list.length) { addLog('守軍名單是空的：先按「按戰力自動補滿守軍」。'); return afterChange(); }
    const res = assignDefenseStances(list);
    addLog(`依職業重排站位：${res.note}（治療一律後排、坦職前排）`);
    return afterChange();
  }
  if (action === 'auto-equip-main') return autoEquipMain();
  if (action === 'starter-confirm') return starterConfirm();
  if (action === 'starter-finish') { closeModal(); render(); return afterChange(); }
  if (action === 'select-system') action = 'system-menu';
  if (action === 'select-quit') action = 'menu-quit';
  if (action === 'select-help') { openHelpModal(); return; }
  if (action === 'title-volume') {
    state.settings.soundMuted = !state.settings.soundMuted;
    saveState();
    addLog(state.settings.soundMuted ? '音效已靜音。' : '音效已開啟。');
    if (!state.settings.soundMuted) menuSound('confirm');
    return afterChange();
  }
  if (action === 'title-fullscreen') { toggleFullscreen(); return afterChange(); }
  if (action === 'title-language') { openLanguageModal(); return; }
  if (action === 'menu-continue') {
    menuSound('confirm');
    openSelectScreen();
    return;
  }
  if (action === 'select-slot') {
    selectedSaveSlot = Number(btn.dataset.slot) || 1;
    renderSelectStatus();
    return;
  }
  if (action === 'select-enter') {
    if (selectedSaveSlot !== SAVE_SLOT) {
      if (slotSummary(selectedSaveSlot)) return switchSaveSlot(selectedSaveSlot);
      return createSelectCharacter();
    }
    if (!state.roster.length) {
      seedProtagonist(state);
      saveState();
    }
    closeTitleMenu();
    afterChange();
    return;
  }
  if (action === 'select-back') {
    closeSelectScreen();
    openTitleMenu();
    return;
  }
  if (action === 'select-rotate') {
    selectView = ((selectView + Number(btn.dataset.dir || 1)) % 4 + 4) % 4;
    renderSelectStatus();
    return;
  }
  if (action === 'select-default') {
    selectedSaveSlot = Number(btn.dataset.slot) || SAVE_SLOT;
    renderSelectStatus();
    return;
  }
  if (action === 'return-to-select') {
    saveState();
    closeModal();
    openSelectScreen();
    return afterChange();
  }
  if (action === 'select-create') return createSelectCharacter();
  if (action === 'select-delete') return deleteSelectCharacter();
  if (action === 'select-character') return selectCharacter(id);
  if (action === 'menu-new') {
    if (state.roster.length && !(confirm('開始新的旅程會清除目前本機存檔，舊存檔會先備份，確定嗎？') && confirm('再次確認：真的要開始新旅程嗎？'))) return;
    resetState();
    closeTitleMenu();
    openIntroName();
    return;
  }
  if (action === 'menu-quit') {
    closeTitleMenu();
    openModal('<h2>離開遊戲</h2><p class="muted">瀏覽器原型不能直接關閉分頁；目前已返回家園，你可以直接關閉本頁。</p><div class="unit-actions"><button data-close>確定</button></div>');
    return;
  }
  if (action === 'save') { adoptCurrentSaveForRestore(); const wrote=saveState(); const back=parseSaveRaw(localStorage.getItem(SAVE_KEY)); const okSave=wrote&&back&&Number(back.day)===Number(state.day)&&back.saveStamp===state.saveStamp; addLog(okSave?`💾 已手動存檔（Slot ${SAVE_SLOT}・第 ${state.day} 天，落盤讀回驗證通過）。`:'注意：手動存檔失敗，請匯出檔案備份。'); toastNotice(okSave?`💾 已手動存檔（Slot ${SAVE_SLOT}・第 ${state.day} 天）`:'注意：手動存檔失敗，請匯出檔案備份'); return afterChange(); }
  if (action === 'update-app') return oneClickUpdate();
  if (action === 'export-save') return exportSave();
  if (action === 'import-save') return openImportSave();
  if (action === 'confirm-import') return confirmImportSave();
  if (action === 'cloud-upload') return uploadCloudSave();
  if (action === 'cloud-restore') return restoreCloudSave();
  if (action === 'copy-save') return copyExportSave();
  if (action === 'download-save-file') return downloadSaveFile();
  if (action === 'cloud-upload') return cloudUpload(false);
  if (action === 'cloud-force-upload') return cloudUpload(true);
  if (action === 'cloud-download') return cloudDownload();
  if (action === 'claim-weekly-challenge') return claimWeeklyChallenge();
  if (action === 'leaderboard-submit') return leaderboardSubmit();
  if (action === 'export-balance') { const t = JSON.stringify(balanceExportData()); if (navigator.clipboard) navigator.clipboard.writeText(t); addLog('平衡數據已複製：' + t); return render(); }
  if (action === 'claim-daily-quest') return claimDailyQuest(btn.dataset.quest);
  if (action === 'reset') { if (confirm('確定要清除目前存檔並重開嗎？舊存檔會先備份。') && confirm('再次確認：真的要重開存檔嗎？')) resetState(); return; }
  if (action === 'defense') {
    state.selectedHero = Number(id);
    const h = heroById(id);
    if (h && h.assignment === 'defense') { addLog(`${h.name} 已撤下守城，回到待命。`); return assignHero(id, 'idle'); }
    return assignHero(id, 'defense');
  }
  if (action === 'world') {
    state.selectedHero = Number(id);
    const h = heroById(id);
    if (h && h.assignment === 'world') { addLog(`${h.name} 已撤下大世界同行，回到待命。`); return assignHero(id, 'idle'); }
    assignHero(id, 'world');
    if (h && h.isPlayer && !worldCompanions().length) {
      const mate = state.roster.find(x => !x.isPlayer && !x.injured && x.assignment === 'idle');
      if (mate) assignHero(mate.uid, 'world');
    }
    return afterChange();
  }
  if (action === 'switch-page') { if (btn.dataset.page !== 'world') { autoChainArmed = false; const _w=state.world; if(_w && (_w.mode==='combat'||_w.mode==='roam') && !_w.lootPending && !(_w.enemies||[]).some(e=>e.hp>0)){ _w.mode='idle'; _w.active=false; _w.enemies=[]; _w.targetEid=null; } } /* v1187 回城/召喚不自動續打扣體力 */ if (btn.dataset.page === 'gacha') poolShowAll = false; /* v1182 每次進召喚卡池預設收合前12 */ state.page = ['home', 'world', 'gacha'].includes(btn.dataset.page) ? btn.dataset.page : 'home'; state.worldMode = state.page === 'gacha' ? state.worldMode : state.page; afterChange(); scrollPageTop(); return; } // v1180 切頁回頂部
  if (action === 'world-tab') { state.selectedWorldTab = btn.dataset.wtab; renderWorldSidebar(); afterChange(); scrollPageTop(); return; } // v1181 隊伍等切頁一律回頂
  if (action === 'mobile-subtab') { state.ui = state.ui || {}; state.ui[btn.dataset.group + 'Tab'] = btn.dataset.tab; applyMobileSubtabs(); scrollPageTop(); return; } // v1180 切子分頁回頂部（scroll anchoring 會拉回，延遲再捲一次）
  if (action === 'bag-show-all') { state.ui = state.ui || {}; state.ui.bagShowAll = !state.ui.bagShowAll; refreshRelatedModal(); const mb = document.getElementById('modalBody'); if (mb && !state.ui.bagShowAll) mb.scrollTop = 0; return; } // v1181
  if (action === 'bag-subtab') { state.ui = state.ui || {}; state.ui.bagTab = btn.dataset.tab; const wrap = btn.closest('.bag-sections'); if (wrap) { wrap.dataset.bagTab = btn.dataset.tab; wrap.querySelectorAll('[data-action="bag-subtab"]').forEach(b => b.classList.toggle('active', b === btn)); } const modalBody = btn.closest('#modalBody'); if (modalBody) modalBody.scrollTop = 0; scrollPageTop(); return; } // v1181 背包子分頁回頂
  if (action === 'reset-expedition') { resetWorldExpedition('手動重置'); return afterChange(); }
  if (action === 'claim-world-quest') return claimWorldQuest(id);
  if (action === 'open-zone-picker') { const cur=currentZone(); const sug=suggestedZone(); openModal(`<h2>選擇探索區域</h2><div class="zone-picker">${WORLD_ZONES.map(z=>{const un=zoneUnlocked(z);return `<button class="zone-picker-item" data-action="pick-zone" data-zone="${z.id}" ${un?'':'disabled'}>${z.id===cur.id?'▶ ':''}${sug&&z.id===sug.id?'建議｜':''}${z.name} · ${z.level}${un?` · EXP 一般 +${worldExpGain(z,false)}／首領 +${worldExpGain(z,true)}`:` · ${zoneLockReasonText(z)}`}</button>`;}).join('')}</div><div class="unit-actions"><button data-close>關閉</button></div>`); return; }
  if (action === 'dismiss-zone-hint') { state.stats.zoneHintDismissedDay = state.day; return afterChange(); }
  if (action === 'pick-zone') { selectWorldZone(btn.dataset.zone); closeModal(); return afterChange(); }
  if (action === 'world-retreat') {
    const w = state.world || {};
    if (!w.active && w.mode === 'idle') { const recalled=state.roster.filter(h=>h.assignment==='world'); if (recalled.length) w.lastSquadUids = recalled.map(h=>h.uid); recalled.forEach(h=>{h.assignment='idle';}); addLog(recalled.length?`已召回遠征隊 ${recalled.length} 人回營地待命，今晚可入夜。`:'小隊還在營地待命，沒有需要撤退的戰鬥。'); openModal(`<h2>已召回遠征隊</h2><p class="muted">${recalled.length?`已召回遠征隊 ${recalled.length} 人回營地待命。`:'目前沒有遠征隊在野外，小隊都在營地。'}今晚可以照常入夜守城。</p><div class="unit-actions"><button data-close>知道了</button></div>`); setTimeout(()=>{ const b=document.getElementById('modalBackdrop'); if(b && !b.classList.contains('hidden') && /召回遠征隊|撤退回城/.test(b.innerText||'')) closeModal(); }, 2500); return afterChange(); }
    // 實玩：野外巡邏（roam）會一直自動接戰，但畫面上沒有任何「結束遠征」的入口，
    // 玩家只能卡在「還不能入夜：野外巡邏中」——這條是硬卡死，補一個撤退回城。
    // v1193 撤退結算：寫入本場戰報紀錄（原本不寫 lastLoot，戰報面板永遠停在上一場）
    if ((w.enemies||[]).length) w.lastLoot = { win:false, day:state.day, at:Date.now(), zoneId:w.zoneId, zoneName:w.zone||'野外', zoneLevel:w.zoneLevel||'', target:'野外遭遇戰（主動撤退）', staminaCost:Number(w.staminaPaid)||15, homeSupport:Math.round((w.homeSupport||0)*100), enemyCount:w.enemies.length, injured:(w.defenders||[]).filter(d=>d.dead).length, report:w.combatReport||emptyCombatReport(), members:(w.defenders||[]).map(d=>{const h=heroById(d.uid);return{name:d.name,level:h?.level||1,exp:h?.exp||0,threshold:h?expNextThreshold(h):20,dead:Boolean(d.dead)};}) };
    w.mode = 'idle';
    w.active = false;
    const recalledWorldCount = state.roster.filter(h => h.assignment === 'world').length;
    if (recalledWorldCount) w.lastSquadUids = state.roster.filter(h => h.assignment === 'world').map(h => h.uid); // v1175 保留編制
    state.roster.forEach(h => { if (h.assignment === 'world') h.assignment = 'idle'; }); // v1172 撤退真的召回，入夜不再警告遠征在外
    w.enemies = [];
    w.defenders = w.defenders || [];
    w.targetEid = null;
    w.cooldown = 0;
    w.staminaPaid = 0; w.battleId = state.uid++; // v1187 撤退作廢舊戰鬥快照，iframe 殘訊不拉回戰鬥
    const recalledCount = recalledWorldCount;
    w.report = `已召回遠征隊 ${recalledCount} 人回營地待命（${w.zone || '野外'}）：今晚可以照常守城，戰利品與經驗保留。`;
    autoChainArmed = false;
    addLog(`已召回遠征隊 ${recalledCount} 人回營地待命，今晚可以照常守城。`);
    afterChange();
    openModal(`<h2>已召回遠征隊</h2><p class="muted">已召回遠征隊 ${recalledCount} 人回營地待命，野外戰鬥已結束，戰利品與經驗保留。今晚可以照常入夜守城。</p><div class="unit-actions"><button data-close>知道了</button></div>`); setTimeout(()=>{ const b=document.getElementById('modalBackdrop'); if(b && !b.classList.contains('hidden') && /召回遠征隊/.test(b.innerText||'')) closeModal(); }, 2500);
    return;
  }
  if (action === 'restore-squad') { const uids = state.world.lastSquadUids || []; let n=0; uids.forEach(uid => { const h = heroById(uid); if (h && !h.injured && h.assignment !== 'world') { assignHero(uid, 'world'); n++; } }); addLog(n ? `已依原編制恢復遠征隊 ${n} 人，可直接探索。` : '原編制成員目前無法出發（受傷或已在隊）。'); return afterChange(); }
  if (action === 'world-engage') { const eid = Number(btn.dataset.eid); beginWorldCombat(eid); const iframe = document.getElementById('roBattleIframe'); try { iframe?.contentWindow?.postMessage({ type: 'ro:forceEngage', eid }, '*'); } catch (e) {} return; } // v1193
  if (action === 'world-start') { autoChainArmed = true; return startWorldSkirmish(true); } // v1193 手動探索也要接戰（原本 false 停在 roam、看門狗永不啟動）
  if (action === 'world-boss') { autoChainArmed = false; if (!defenders().length) { addLog('首領戰需要家園掩護：先在名單派 1 人「駐守防守」，再回來挑戰首領。'); openRosterModal(); return; } return startWorldSkirmish(true, true); } // v1193 首領戰同上直接接戰
  if (action === 'occupy-outpost') return assignOutpost(currentZone().id, id);
  if (action === 'upgrade-outpost') return upgradeOutpost(btn.dataset.zone);
  if (action === 'inspect-map-node') return openMapNodeModal(btn.dataset.zone, Number(btn.dataset.index));
  if (action === 'world-skill') return castWorldSkill(id);
  if (action === 'auto-hunt') { return; } // v1183 開關已拿掉，自動打怪預設開
  if (action === 'promote-hero') return promoteHero(id);
  if (action === 'awaken-star-rune') return awakenStarRune(id); // v1185
  if (action === 'choose-branch') return chooseBranch(btn.dataset.hero, btn.dataset.id);
  if (action === 'bag-filter-equip') {
    state.ui.bagEquipFilter = ['all', 'equipped', 'locked', 'loose'].includes(btn.dataset.filter) ? btn.dataset.filter : 'all';
    afterChange();
    refreshRelatedModal();
    return;
  }
  if (action === 'bag-filter-card') {
    state.ui.bagCardFilter = ['all', 'bound', 'loose'].includes(btn.dataset.filter) ? btn.dataset.filter : 'all';
    afterChange();
    refreshRelatedModal();
    return;
  }
  if (action === 'market-buy') return buyListing(id);
  if (action === 'warehouse-expand') return buyWarehouseExpansion(); // v1221 倉庫擴充花金幣買
  if (action === 'sell-equipment') return sellEquipment(id);
  if (action === 'sell-card') return sellCard(id);
  if (action === 'buy-stamina') return buyStamina();
  if (action === 'craft-batch') return craftBatch(id, 5);
  if (action === 'sell-loose-cards') return sellLooseCards(true);
  if (action === 'sell-loose-cards-confirm') return sellLooseCards(false);
  if (action === 'start-morning') return finalizeMorning();
  if (action === 'remind-always') {
    state.settings.staminaReminder = true;
    state.staminaReminderSnoozed = false;
    closeModal();
    return afterChange();
  }
  if (action === 'remind-snooze-next') {
    state.settings.staminaReminder = true;
    state.staminaReminderSnoozed = true;
    closeModal();
    return afterChange();
  }
  if (action === 'extend-siege') {
    state.prepareLeft = Math.min(30, state.prepareLeft + 10);
    closeModal();
    return afterChange();
  }
  if (action === 'world-auto-party') {
    // v703：原本這裡會直接把人派出去，玩家完全不用想帶誰。
    // 改成開「出征名單」：顧問排序，但帶誰、抽不抽城牆的人，玩家自己按。
    return openWorldPartyAdvisor();
  }
  if (action === 'party-draft-toggle') {
    const uid = Number(btn.dataset.hero);
    if (partyDraft.includes(uid)) partyDraft = partyDraft.filter(id => id !== uid);
    else if (partyDraft.length < worldCompanionCap() + 1) partyDraft = partyDraft.concat(uid);
    return renderWorldPartyAdvisor();
  }
  if (action === 'party-draft-auto') {
    partyDraft = topPartyCandidateUids(worldCompanionCap() + 1);
    return renderWorldPartyAdvisor();
  }
  if (action === 'party-draft-cancel') { pendingSkirmish = null; closeModal(); return afterChange(); }
  if (action === 'party-draft-skip') {
    state.partyPromptSkipped = true; closeModal(); saveState();
    if (pendingSkirmish) { const resume = pendingSkirmish; pendingSkirmish = null; return startWorldSkirmish(true, resume.isBoss); }
    return afterChange();
  }
  if (action === 'party-draft-confirm') {
    const picked = state.roster.filter(h => partyDraft.includes(h.uid));
    if (!picked.length) { addLog('出征名單是空的：至少帶 1 人。'); return afterChange(); }
    const wallLeftNow = defenders().length;
    const wallAfterNow = Math.max(0, wallLeftNow - picked.filter(h => h.assignment === 'defense').length);
    if (wallLeftNow > 0 && wallAfterNow === 0) {
      addLog('這樣出征會讓城牆一個守軍都不剩：今晚一定被攻破。先少帶一位，或先補守軍再出發。');
      return afterChange();
    }
    state.roster.filter(h => h.assignment === 'world' && !partyDraft.includes(h.uid)).forEach(h => { h.assignment = 'idle'; });
    picked.forEach(h => assignHero(h.uid, 'world'));
    const failed = picked.filter(h => h.assignment !== 'world');
    if (failed.length) { visibleNotice('出發失敗', `${failed.map(h=>h.name).join('、')} 無法加入遠征隊（隨隊上限 ${worldCompanionCap()} 名同伴，目前${protagonistStageLabel(protagonistStage())}）。請減少人數或先重置遠征隊再重新編制。`); return afterChange(); }
    closeModal();
    addLog(`出征：${picked.map(h => `${h.name}（${combatPower(h)}）`).join('、')}｜小隊總戰力 ${picked.reduce((a, h) => a + combatPower(h), 0)}｜守軍剩 ${defenders().length} 人。`);
    afterChange();
    if (pendingSkirmish) {
      const resume = pendingSkirmish;
      pendingSkirmish = null;
      return startWorldSkirmish(true, resume.isBoss);
    }
    return;
  }
  if (action === 'auto-frontline' || action === 'suggest-frontline') {
    // v703：站位是搭配的核心之一（嘲諷坦擋誰、治療站哪），不該一鍵代按。
    // 只標記建議，實際站位仍要玩家自己按同伴卡的「前排城門」。
    const wall = defenders();
    if (!wall.length) { addLog('城牆上沒有守軍：先派人「駐守防守」。'); return afterChange(); }
    const frontNow = wall.filter(h => h.position === 'front');
    const pick = (h) => {
      const st = heroStats(h);
      const prof = heroSkillProfile(h);
      return ((st.hp || 0) + (st.def || 0) * 4) * (prof === 'shield' ? 1.45 : 1);
    };
    const front = [...wall].sort((a, b) => pick(b) - pick(a)).slice(0, Math.min(2, wall.length));
    state.ui.frontPlan = front.map(h => h.uid);
    const reason = front.map(h => `${h.name}（${heroSkillProfile(h) === 'shield' ? '有盾／嘲諷技' : '血防最高'} ${combatPower(h)}）`).join('、');
    if (!frontNow.length) {
      addLog(`🛡️ 建議前排：${reason}。顧問不代你按——請到同伴卡把這兩人改「前排城門」，其餘留後排。`);
    } else {
      addLog(`🛡️ 目前前排：${frontNow.map(h => h.name).join('、')}。顧問建議（${reason}）— 要換位自己按同伴卡的「前排城門」。`);
    }
    return afterChange();
  }
  if (action === 'auto-gear-defense') {
    // v703：不再自動換。開顧問，讓玩家一件一件挑（會拆套裝的建議標紅）。
    return openGearAdvisor('defense');
  }
  if (action === 'recall-and-defend') {
    // v864：一鍵「召回遠征隊 → 自動排守軍」，給「城牆 0 人、全部人在大世界」這個最常見的死角。
    const away = worldDefenders();
    // v876：野外巡邏（roam）不是戰鬥，卻把「召回並守城」擋掉，玩家只能先去大世界頁按撤退。
    // 這裡對 roam 直接結束巡邏再召回；真的在打（combat）才要求先撤退。
    if (state.world.mode === 'roam' && !state.world.active) {
      state.world.mode = 'idle'; state.world.active = false; state.world.enemies = []; state.world.targetEid = null;
      addLog('🏃 小隊已結束野外巡邏，開始召回。');
    }
    if (state.world.mode !== 'idle') { addLog('遠征隊正在戰鬥中：先按「撤退回城」再入夜。'); return afterChange(); }
    away.forEach(h => { h.assignment = 'idle'; });
    if (away.length) addLog(`🏃 已召回 ${away.length} 名遠征同伴：${away.map(h => h.name).join('、')}。`);
    // v1154 實玩：從「守軍 0 人」彈窗按這顆，排好守軍後舊彈窗還留著寫「0 人」，
    // 再按一次也只是重排、永遠進不了夜晚。比照 auto-defenders-night：關窗並直接入夜。
    const fromNoDefender = document.getElementById('modalBackdrop')?.innerText?.includes('守軍 0 人');
    autoFillDefenders();
    closeModal(); // v1170 召回後一律關彈窗，不用再點知道了
    if (fromNoDefender && defenders().length) return startNight();
    return afterChange();
  }
  if (action === 'recall-expedition') {
    const away = worldDefenders();
    if (!away.length) { addLog('目前沒有遠征隊在外，城牆就是全部的人。'); return afterChange(); }
    if (state.world.mode === 'roam' && !state.world.active) {
      state.world.mode = 'idle'; state.world.active = false; state.world.enemies = []; state.world.targetEid = null;
      addLog('🏃 小隊已結束野外巡邏，開始召回。');
    }
    if (state.world.mode !== 'idle') { addLog('遠征隊正在戰鬥中：先按「撤退回城」再入夜。'); return afterChange(); }
    away.forEach(h => assignHero(h.uid, 'defense'));
    addLog(`🏃 召回遠征隊：${away.map(h => h.name).join('、')} 已改回駐守防守，今晚守軍戰力 ${defensePower()}。`);
    return afterChange();
  }
  if (action === 'auto-gear') {
    return openGearAdvisor('world');
  }
  if (action === 'advisor-swap') {
    const res = applyAdvisorSwap(Number(btn.dataset.hero), Number(btn.dataset.eq));
    if (!res) return afterChange();
    addLog(`🧠 換裝：${res.hero.name} 的${slotName(res.eq.slot)}換成 ${eqShortName(res.eq)}（戰力 ${res.delta >= 0 ? '+' : ''}${res.delta}）。`);
    afterChange();
    return openGearAdvisor(gearAdvisorScope);
  }
  if (action === 'advisor-all') {
    const targets = gearAdvisorTargets(gearAdvisorScope);
    const before = targets.reduce((a, h) => a + combatPower(h), 0);
    let swaps = 0;
    // 一位一位重算再換：不能拿「開面板當下」的計畫硬套，否則同一件菁英武器會在
    // 8 個人身上彈來彈去，最後每個人都沒武器（實測 979 → 921 就是這樣掉的）。
    targets.forEach(hero => {
      for (let guard = 0; guard < 12; guard += 1) {
        const plan = gearAdvisorPlan(hero);
        if (!plan.length) break;
        if (!applyAdvisorSwap(hero.uid, plan[0].to.uid)) break;
        swaps += 1;
      }
    });
    const after = targets.reduce((a, h) => a + combatPower(h), 0);
    addLog(`🧠 全部採納：換了 ${swaps} 件，${targets.map(h => h.name).join('、')} 總戰力 ${before} → ${after}`
      + `${after < before ? '（變弱了：顧問算不到套裝共鳴，這就是為什麼要自己挑）' : ''}。`);
    closeModal();
    return afterChange();
  }
  if (action === 'advisor-socket') {
    const res = socketBattleCards(gearAdvisorTargets(gearAdvisorScope));
    addLog(res.sockets
      ? `🔮 鑲卡：空槽補了 ${res.sockets} 張戰鬥卡，${gearAdvisorScope === 'defense' ? '守軍' : '遠征隊'}戰力 ${res.before} → ${res.after}。`
      : '🔮 鑲卡：沒有空槽或沒有適合的戰鬥卡。');
    afterChange();
    return openGearAdvisor(gearAdvisorScope);
  }
  if (action === 'world-power-party') {
    // 實玩 D140：終盤一鍵組隊永遠優先塞治療，Lv.26 的祭司（96 戰力）擠掉 Lv.38 的守衛（187 戰力），
    // 整隊少 91 戰力，連兩場都在 11/12 被首領收掉。給玩家一顆「戰力優先」自己選。
    const hurt = state.roster.filter(h => h.injured);
    if (hurt.length) {
      hurt.forEach(h => { h.injured = false; });
      addLog(`🩹 先休養 ${hurt.length} 名傷兵（免費）：${hurt.map(h => h.name).join('、')} 已恢復。`);
    }
    const zone = currentZone();
    const wallCount = defenders().length;
    const keepOnWall = Math.min(zone.requiresCleared ? 2 : 4, wallCount);
    const pool = state.roster.filter(h => !h.injured && h.assignment !== 'world');
    const already = worldDefenders();
    const ordered = [...pool].sort((a, b) => combatPower(b) - combatPower(a));
    const squad = [];
    let wallLeft = wallCount;
    let sum = already.reduce((acc, h) => acc + combatPower(h), 0);
    const needMore = Math.max(0, 4 - already.length);
    for (const h of ordered) {
      if (squad.length >= needMore) break;
      const fromWall = h.assignment === 'defense';
      if (fromWall && wallLeft - 1 < keepOnWall) continue;
      squad.push(h); sum += combatPower(h);
      if (fromWall) wallLeft -= 1;
    }
    squad.forEach(h => assignHero(h.uid, 'world'));
    const joined = squad.length ? squad.map(h => `${h.name}（${combatPower(h)}）`).join('、') : '沒有更適合的人可補';
    const leftTip = wallLeft < wallCount ? ` 城牆剩 ${wallLeft} 人守城。` : '';
    addLog(`⚔️ 戰力優先：${joined}｜全隊 ${already.length + squad.length} 人・總戰力 ${sum}｜${zone.name}（${zone.level}）預估敵方 ${zoneThreatEstimate()}。${leftTip}`);
    return afterChange();
  }
  // v737：原本提示叫玩家按「召回遠征隊」，但那個 action 是把人改回「駐守防守」，
  // 跟「找人去生產」是反方向（召回後 idle 還是 0，派工鈕永遠不出現）。
  if (action === 'draft-defender-to-production') {
    // v876：守軍佔滿、遠征 0 人時，「派人上班」沒有任何入口（實玩第 2–7 天都是這樣）。
    // 這裡從守軍抽戰力最低的非主角去補第一座缺工生產建築，並在 log 講清楚代價。
    const status = productionStatus();
    const slots = status.idle.map(row => row.id);
    if (!slots.length) { addLog('生產建築現在都有人上班，不用抽人。'); return afterChange(); }
    const protoUid = state.hero?.uid ?? state.roster[0]?.uid;
    const crew = state.roster
      .filter(h => !h.injured && h.assignment === 'defense' && h.uid !== protoUid)
      .sort((a, b) => combatPower(a) - combatPower(b));
    const floor = Math.max(3, Math.ceil(fieldCap() * 0.6));
    if (crew.length + 1 <= floor) { addLog(`守軍剩 ${crew.length + 1} 人，已到守城下限（${floor} 人）：再抽人夜戰會守不住，先招募同伴（名冊上限 ${rosterCap()}）或升級兵營。`); return afterChange(); }
    const pick = crew[0];
    const slot = slots[0];
    const before = state.roster.filter(h => h.assignment === 'defense').length;
    assignHero(pick.uid, slot, slot);
    const after = state.roster.filter(h => h.assignment === 'defense').length;
    addLog(`⚒️ 把守軍的 ${pick.name}（戰力 ${Math.round(combatPower(pick))}）調去 ${BUILDINGS[slot]?.name || '生產'} 上班：守軍 ${before} → ${after} 人，那一晚的防守戰力會少一截。`);
    return afterChange();
  }
  if (action === 'recall-for-production') {
    const away = worldDefenders();
    if (!away.length) { addLog('目前沒有遠征隊可以召回。'); return afterChange(); }
    if (state.world.mode === 'roam' && !state.world.active) {
      state.world.mode = 'idle'; state.world.active = false; state.world.enemies = []; state.world.targetEid = null;
      addLog('🏃 小隊已結束野外巡邏，開始召回。');
    }
    if (state.world.mode !== 'idle') { addLog('遠征隊正在戰鬥中：先按「撤退回城」再調去生產。'); return afterChange(); }
    away.forEach(h => assignHero(h.uid, 'idle'));
    addLog(`🏭 遠征隊 ${away.map(h => h.name).join('、')} 已回城待命：現在可以派去生產，或按「一鍵派待命同伴上班」。`);
    return afterChange();
  }
  if (action === 'assign-idle-workers') {
    const status = productionStatus();
    const slots = status.idle.map(row => row.id);
    // 派工順序：家園人手（農夫、伐木者、礦工、鍛造師、藥劑師）優先——他們才有生產加成，
    // 戰鬥型同伴上去只吃 base×0.15，等於白白浪費一個能打的人。主角永遠最後。
    const protoUid = state.hero?.uid ?? state.roster[0]?.uid;
    const pool = state.roster
      .filter(h => !h.injured && h.assignment === 'idle')
      .sort((a, b) => (Number(a.uid === protoUid) - Number(b.uid === protoUid))
        || (Number(!isHomeSupportJob(a.job)) - Number(!isHomeSupportJob(b.job)))
        || (Number((heroStats(a).heal || 0) > 0) - Number((heroStats(b).heal || 0) > 0))
        || (a.level - b.level));
    // 已經上班但派錯人的（戰鬥型在生產、名冊裡又有閒置家園人手）→ 換成人手。
    // 玩家實測：一鍵派班之後 黎明誓盾・艾蕾雅（坦）站在石礦場、石彈牧童站在鐵礦坑，
    // 產量只有基礎值，戰鬥力還被綁在家園。這段必須放在「還有沒有空位」的判斷之前，
    // 否則所有建築都有人時就整段跳過，按幾次都換不掉。
    let swapped = 0;
    const idlePool = () => state.roster.filter(h => !h.injured && h.assignment === 'idle' && !h.isPlayer);
    productionStatus().list.forEach(row => {
      const hero = row.hero;
      if (!hero || hero.isPlayer) return;
      const currentScore = productionFitScore(hero, row.id);
      if (currentScore >= 2) return;
      const candidates = idlePool()
        .map(h => ({ h, score: productionFitScore(h, row.id) }))
        .filter(entry => entry.score > currentScore)
        .sort((a, b) => b.score - a.score || a.h.level - b.h.level);
      const best = candidates[0];
      if (!best) return;
      assignHero(best.h.uid, row.id, row.id);
      assignHero(hero.uid, 'idle');
      swapped += 1;
    });
    if (!slots.length) {
      addLog(swapped ? `已把 ${swapped} 位不對口的人換成對口的同伴。` : '所有生產建築都有人上班了。');
      return afterChange();
    }
    const idleNow = state.roster.filter(h => !h.injured && h.assignment === 'idle');
    if (!idleNow.length) {
      addLog(swapped ? `已把 ${swapped} 位派錯的戰鬥型同伴換成家園人手；沒有其他閒置同伴可以補空位。` : '沒有閒置同伴可以派工：先把遠征隊召回，或把守城後排調成待命。');
      return afterChange();
    }
    // assignHero 的第三個參數才是「綁進建築」：只傳 assignment 不會寫 building.worker，
    // 一致性修正下一輪就把這個指派清掉（第一版就是這樣派了等於沒派）。
    // 每個空位都挑「最對口」的人：農夫→農田、伐木者→伐木場、礦工→礦場、鍛造師→工藝坊。
    const remaining = idleNow.slice();
    const chosen = [];
    slots.forEach(buildingId => {
      if (!remaining.length) return;
      remaining.sort((a, b) => (productionFitScore(b, buildingId) - productionFitScore(a, buildingId))
        || (Number(a.uid === protoUid) - Number(b.uid === protoUid))
        || (a.level - b.level));
      const pick = remaining.shift();
      chosen.push(pick);
      assignHero(pick.uid, buildingId, buildingId);
    });
    const assigned = chosen.length;
    const combatUsed = chosen.filter(h => !isHomeSupportJob(h.job) && !h.isPlayer).length;
    addLog(`已派 ${assigned} 位閒置同伴去生產（${slots.slice(0, assigned).map(id => BUILDINGS[id].name).join('、')}）`
      + `${combatUsed ? `；其中 ${combatUsed} 位不是生產職，產量只有基礎值，家園人手夠了可以換掉` : ''}`
      + `${swapped ? `；另外把 ${swapped} 位不對口的人換成對口的同伴` : ''}。`);
    return afterChange();
  }
  if (action === 'assign-hero') {
    const uid = btn.dataset.uid || id;
    const target = btn.dataset.assignment || 'defense';
    assignHero(uid, target);
    return afterChange();
  }
  // v730：高強度夜戰裡「沒有治療」已經不是提醒、是真的會全滅（D145 實測：無補師承傷 2916 全滅、
  // 帶補師 32 秒過）。紅字寫在預估列玩家照樣會直接按入夜，所以升級成入夜前的二次確認。
  if (action === 'start-night') {
    if (state.phase === 'day' && state.world.mode !== 'idle') { visibleNotice('還不能入夜', `遠征隊狀態：${state.world.mode}。先按「撤退回城」或「重置遠征隊」再入夜。`); return afterChange(); }
    if (state.phase === 'day' && state.world.mode === 'idle') {
      // 只看 defensePower()<=0 不夠：箭塔／城牆會給戰力，所以「守軍 0 人」時防禦力仍然 > 0，
      // 按下入夜會直接開一場沒有人上場的仗，然後瞬間判撤退（實測第 3 晚 6 秒、0 次攻擊）。
      if (defenders().length === 0) autoFillDefenders(); if (defenders().length === 0 || defensePower() <= 0) { openNoDefenderModal(); } // v917 主角/同伴自動駐守
      else if (needsHealerConfirm()) { openHealerConfirm(); }
      else {
        state.siegeStandby = false;
        state.prepareLeft = 0;
        // 入夜會切換整個畫面（守城 iframe），先把還在畫面上的家園／背包彈窗收掉。
        if (activeModal) closeModal();
        startNight();
      }
    }
    return afterChange();
  }
  if (action === 'start-night-force') {
    state.siegeStandby = false;
    state.prepareLeft = 0;
    closeModal();
    startNight();
    return afterChange();
  }
  if (action === 'start-night-get-healer') {
    const preview = defenseReadinessPreview();
    closeModal();
    return openHealerPickList(preview);
  }
  if (action === 'preview-job') return openRecruitJobPreview(id);
  if (action === 'preview-event-boss') return openEventBossPreview(id);
  if (action === 'start-event-boss') { closeModal(); return startEventBossBattle(id); }
  if (action === 'preview-zone-boss') return openZoneBossPreview(id);
  if (action === 'admin-login') {
    const account = prompt('管理員帳號（本機除錯測試）', 'admin');
    if (account === null) return;
    const password = prompt('管理員密碼（本機除錯測試；示範密碼 prism2026）', '');
    if (password === null) return;
    if (account.trim() === 'admin' && password === 'prism2026') {
      state.admin = true;
      addLog('已啟用本機除錯管理員模式；此模式不代表雲端帳號或真實後端權限。');
      closeModal();
      return afterChange();
    }
    addLog('管理員登入失敗：帳號或密碼錯誤。');
    render();
    return;
  }
  if (action !== 'admin-login' && action.startsWith('admin-') && !state.admin) {
    addLog('請先在系統選單以本機除錯管理員身份登入。');
    return;
  }
  if (action === 'admin-fill') {
    const cap = resourceCap();
    Object.keys(state.resources).forEach(key => { state.resources[key] = key === 'coin' ? 9999 : cap; });
    state.stamina = 100;
    addLog('管理員測試：資源與體力已補滿。');
    closeModal();
    return afterChange();
  }
  if (action === 'admin-heal') {
    state.roster.forEach(hero => { hero.injured = false; });
    addLog('管理員測試：全員傷勢已清除。');
    closeModal();
    return afterChange();
  }
  if (action === 'admin-unlock') {
    state.day = Math.max(state.day, WORLD_ZONES.length);
    WORLD_ZONES.slice(0, 8).forEach(zone => { state.stats.clearedZones[zone.id] = true; });
    addLog('管理員測試：已套用區域解鎖條件供測試。');
    closeModal();
    return afterChange();
  }
  if (action === 'admin-logout') {
    state.admin = false;
    addLog('已退出本機除錯管理員模式。');
    closeModal();
    return afterChange();
  }
  if (action === 'admin-level-down') {
    const hero = heroById(state.selectedHero) || state.roster[0];
    if (!hero) { addLog('管理員測試：目前沒有可調整的同伴。'); return afterChange(); }
    state.selectedHero = hero.uid;
    if (hero.level <= 1) { addLog('該同伴已在 Lv.1，無法再調降。'); return afterChange(); }
    const input = prompt(`將 ${hero.name} 調降到幾級？（1–${hero.level - 1}）`, String(Math.max(1, hero.level - 1)));
    if (input === null) return;
    const target = Math.floor(Number(input));
    if (!Number.isInteger(target) || target < 1 || target >= hero.level) {
      addLog('等級調降只能選擇目前等級以下的整數。');
      closeModal();
      return afterChange();
    }
    hero.level = target;
    hero.exp = 0;
    addLog(`管理員測試：${hero.name} 已調降到 Lv.${hero.level}，EXP 歸零。`);
    closeModal();
    return afterChange();
  }
  if (action === 'admin-free-job') return openAdminJobChoice();
  if (action === 'admin-choose-job') {
    const hero = heroById(Number(btn.dataset.hero));
    const job = JOBS.find(j => j.id === id);
    if (!hero || !job || !PROTAGONIST_BRANCHES.includes(job.id)) { addLog('無效的自由轉職選擇。'); return afterChange(); }
    state.selectedHero = hero.uid;
    hero.job = job.id;
    refreshJobBase(hero);
    hero.icon = hero.jobBase.icon || hero.icon;
    hero.attackType = hero.jobBase.attackType || hero.attackType;
    hero.branch = job.id;
    hero.advanceStage = Math.max(hero.advanceStage || 1, 1);
    hero.rarityMult = RARITIES[hero.rarity]?.mult || hero.rarityMult || 1;
    if (hero.isPlayer) hero.type = 'protagonist';
    closeModal();
    addLog(`管理員測試：${hero.name} 自由轉職為${hero.jobBase.name}；未消耗結晶或金幣。`);
    return afterChange();
  }
  if (action === 'system-menu') {
    const cloudStatus = typeof window !== 'undefined' && window.cloudSave?.status ? window.cloudSave.status() : { configured: false, status: 'unknown' };
    const cloudPanel = `
      <div class="admin-panel">
        <div class="admin-badge">雲端存檔</div>
        <p class="system-sub">存檔碼至少 4 字｜換裝置同步</p><details class="system-desc"><summary>說明</summary><p class="muted">自設一組存檔碼，換裝置輸入同一組即可同步。碼只送雜湊。</p></details>
        <input id="cloudCode" placeholder="自設存檔碼" value="${(localStorage.getItem(('prism-cloud-code' + slotSuffix(SAVE_SLOT))) || '').replace(/"/g, '&quot;')}" style="width:100%;box-sizing:border-box" />
        <button data-action="cloud-upload">上傳雲端存檔</button>
        <button data-action="cloud-restore">從雲端還原</button><button data-action="leaderboard-submit">送出排行榜成績</button><button data-action="export-balance">匯出平衡數據</button>
        <p id="cloud-status" class="muted">${cloudStatusLabel(cloudStatus)}</p>
      </div>`;
    const adminPanel = state.admin ? `
      <div class="admin-panel">
        <div class="admin-badge">🛠️ 本機除錯管理員</div>
        <button data-action="admin-fill">補滿資源與體力</button>
        <button data-action="admin-heal">治療全員</button>
        <button data-action="admin-unlock">解鎖區域測試</button>
        <button data-action="admin-level-down">調降選中同伴等級</button>
        <button data-action="admin-free-job">自由轉職（除錯）</button>
        <button data-action="admin-logout">退出管理員</button>
      </div>` : `
      <div class="admin-panel">
        <button data-action="admin-login">管理員登入（本機除錯）</button>
        <details class="system-desc"><summary>說明</summary><p class="muted">僅供本機原型測試；不會建立雲端帳號、後端權限或伺服器存檔。</p></details>
      </div>`;
    const soundLabel = state.settings.soundMuted ? '背景音樂與音效：靜音' : '背景音樂與音效：開啟';
    return openModal(`<h2>系統</h2><div class="system-menu-list"><button data-action="save">手動存檔</button><button data-action="title-volume">${soundLabel}</button><button data-action="update-app">一鍵更新</button><button data-action="export-save">匯出存檔</button><button data-action="import-save">匯入存檔</button><button data-action="open-daily-archive">每日存檔備份</button><button data-action="toggle-daily-download">每日自動下載存檔檔：${state.ui?.dailyAutoDownload === false ? '關' : '開'}</button><button data-action="reset" class="danger">重開存檔</button></div>${cloudPanel}${adminPanel}<div class="unit-actions"><button data-close>關閉</button></div>`);
  }
  if (action === 'restore-snapshot') {
    const snap = daySnapshotInfo();
    if (!snap || !snap.day) { addLog('目前沒有可回溯的存檔快照。'); render(); return; }
    try {
      localStorage.setItem(SAVE_KEY, snap.raw);
      localStorage.setItem(SAVE_BACKUP_KEY, snap.raw);
      addLog(`已回溯到第 ${snap.day} 天的存檔快照，重新載入中…`);
      if (typeof location !== 'undefined') location.href = location.pathname + location.search;
    } catch (e) {
      addLog('回溯存檔失敗，請確認瀏覽器儲存空間。');
      render();
    }
    return;
  }
  if (action === 'claim-daily-gift') { claimDailyGift(); return; }
  if (action === 'swap-in-reserve') { swapInBestReserve(); return; }
  if (action === 'repair-wall') {
    craft('repair-kit');
    return;
  }
  if (action === 'boss-night-force') {
    // 擋人是為了避免玩家「不知道自己只有 4 個人就上牆」，不是要沒收選擇權。
    state.bossNightOverride = state.day;
    addLog(`注意：今晚照你的意思硬打：城牆 ${defenders().length} 人對上重壓波。倒下的人明天要休養，城牆可能會被打穿。`);
    return afterChange();
  }
  if (action === 'heal-and-redefend') {
    // 實機：第 18 晚撤退後全員受傷 → 隔天守軍 0/1 人、預估「3 隻怪對上 1 名守軍」，
    // 玩家要自己開名單、按全部休養、再一个个重新駐守，沒做完就等於白白送一晚。
    // 這裡把「休養 → 重新編回守軍」合成一鍵，仍然要玩家自己按，不代打也不改戰力。
    const injured = state.roster.filter(hero => hero.injured);
    injured.forEach(hero => { hero.injured = false; hero.assignment = 'idle'; });
    // 只按戰力取前 3 人會把治療職擠掉（實機拿到進階藥劑師之後，她戰力最低，
    // 一鍵整隊反而讓守軍繼續「沒有治療」）。改成 2 名最高戰力 + 1 名治療職。
    const healthy = state.roster.filter(hero => !hero.injured);
    const healers = healthy.filter(hero => heroSkillProfile(hero) === 'heal')
      .sort((a, b) => combatPower(b) - combatPower(a));
    // 原本固定只編 4 人：名額 6 時按「全部休養並重新駐守」只帶 4 個上場，
    // 剩下 2 個閒在家（實機 D55：6 個名額卻只派 2 人，因為傷兵剛好都是主力）。
    const limit = Math.min(fieldCap(), healthy.length);
    const squad = [];
    if (healers.length) squad.push(healers[0]);
    // v1362：先取 idle（含剛治好）者，避免 world 主力佔 squad 名額卻不被拉回、只編 2 人。
    healthy.filter(hero => !squad.includes(hero) && hero.assignment === 'idle')
      .sort((a, b) => ((b.assignment === 'idle') - (a.assignment === 'idle')) || combatPower(b) - combatPower(a))
      .forEach(hero => { if (squad.length < limit) squad.push(hero); });
    // 已經在做生產／遠征／駐守採集點的人不動，只有 idle 的才拉回守城。
    // v744：但「守軍完全沒有治療」時是例外 —— 實測 day146 全員受傷後按這顆，
    // 編出 7 人守軍但治療 0（治療職當時在遠征隊），等於白編一次。
    // 治療職若在遠征隊、而守軍一個治療都沒有，就直接把人調回來（只動這一個）。
    let rearmed = 0;
    let pulledFromWorld = null;
    const defendersHaveHealer = defenders().some(hero => heroSkillProfile(hero) === 'heal');
    // v879：實玩第 11 天「守軍 0 人」按這顆，結果只補到 2 人（其他健康的人都在生產線上），
    // 當晚照樣被打穿。守軍 0 人是危機，除了遠征隊，生產線的人也要拉回來守城。
    const crisis = defenders().length === 0;
    let pulledFromWork = 0;
    squad.forEach(hero => {
      const isHealer = heroSkillProfile(hero) === 'heal';
      if (hero.assignment === 'idle') { hero.assignment = 'defense'; hero.prevAssignment = null; rearmed += 1; return; }
      if (crisis && !isHealer && hero.assignment !== 'world' && hero.assignment !== 'defense' && rearmed < limit) {
        hero.assignment = 'defense';
        rearmed += 1; pulledFromWork += 1;
        return;
      }
      if (isHealer && hero.assignment === 'world' && !defendersHaveHealer && !pulledFromWorld) {
        pulledFromWorld = hero;
        assignHero(hero.uid, 'defense');
        rearmed += 1;
      }
    });
    const pullNote = pulledFromWorld ? `；並把治療職 ${pulledFromWorld.name} 從遠征隊調回守軍` : '';
    const workNote = pulledFromWork ? `（其中 ${pulledFromWork} 位是從生產線臨時拉回來守城的，生產今晚會停）` : '';
    addLog(injured.length
      ? `休養完成：${injured.map(hero => hero.name).join('、')} 已恢復（免費）；${rearmed} 人重新進守軍（共 ${defenders().length} 人守城）${workNote}${pullNote}。`
      : `沒有受傷的同伴；已把 ${rearmed} 名空閒同伴編進守軍（共 ${defenders().length} 人守城）${workNote}${pullNote}。`);
    // 這顆按鈕會改掉「守軍幾人／受傷幾人」，舊彈窗留在畫面上就是錯的數字（實玩看到「0 人」但其實已 8 人）。
    closeModal();
    afterChange();
    refreshRelatedModal();
    return;
  }
  if (action === 'rest-all') {
    const injured = state.roster.filter(hero => hero.injured);
    if (!injured.length) { addLog('目前沒有受傷的同伴。'); render(); return; }
    injured.forEach(hero => { hero.injured = false; hero.assignment = 'idle'; restorePrevAssignment(hero); });
    addLog(`全部休養完成：${injured.map(hero => hero.name).join('、')} 已恢復（免費），記得重新指派駐守或生產。`);
    afterChange();
    refreshRelatedModal();
    return;
  }
  if (action === 'rest') {
    const hero = heroById(id);
    // 食物見底時，受傷角色原本只能花 10 食物治療，休息又沒有用 → 直接卡死。休息改為免費休養。
    if (hero && hero.injured) {
      hero.injured = false;
      hero.assignment = 'idle'; restorePrevAssignment(hero);
      addLog(`休養完成：${hero.name} 已恢復（免費休息，不消耗食物），可以重新指派。`);
      afterChange();
      refreshRelatedModal();
      return;
    }
    return assignHero(id, 'idle');
  }
  if (action === 'position') {
    const hero = heroById(id);
    if (!hero || (hero.assignment !== 'defense' && hero.assignment !== 'world')) return;
    if (POSITIONS[btn.dataset.position]) {
      hero.position = btn.dataset.position;
      addLog(`${hero.name} 站位改為${POSITIONS[hero.position].name}${hero.assignment === 'world' ? '（遠征）' : ''}。`);
    }
    // 只 afterChange() 的話名單卡片還是顯示舊的「後排」，玩家會以為沒生效又點一次。
    afterChange();
    refreshRelatedModal();
    return;
  }
  if (action === 'heal') return healHero(id);
  if (action === 'to-reserve') return moveHeroToReserve(id);
  if (action === 'detail-hero') {
    state.selectedHero = Number(id);
    const h = heroById(id);
    if (!h) return;
    // 同伴詳情原本沒登記在 activeModal，按完「晉升」彈窗內容不會刷新：
    // 實機四轉成功、日誌也寫了，視窗裡的「職業」還停在舊階段，玩家以為轉職失敗。
    activeModal = { view: 'hero', id: h.uid };
    return openModal(heroDetailModalHtml(h));
  }
  if (action === 'equip') { state.selectedHero = state.selectedHero || state.roster[0]?.uid; return equipItem(id); }
  if (action === 'socket-ui') {
    const eq = equipById(id);
    const cards = state.socketCards.filter(c => !c.boundEquip && c.slot === eq.slot);
    openModal(`<h2>${eq.name} 鑲嵌孔</h2><p class="muted">相容卡片：${slotName(eq.slot)}</p><div class="card-row">${cards.length ? cards.map(c => `<div class="item-card"><strong>${c.name}</strong><p class="muted">${c.desc}</p><button data-action="insert-socket" data-card="${c.uid}" data-id="${eq.uid}">鑲入</button></div>`).join('') : '<p class="muted">目前沒有相容的空卡。</p>'}</div><div class="unit-actions"><button data-close>關閉</button></div>`);
    activeModal = { view: 'socket', id: eq.uid };
    return;
  }
  if (action === 'insert-socket') return insertSocket(btn.dataset.card, id);
  if (action === 'remove-card') return removeSocketCard(id);
  if (action === 'punch-socket') return punchSocket(id);
  if (action === 'place-building') {
    if (!id) return openPlaceModal(btn.dataset.plot);
    const placed = setHomePlot(id, btn.dataset.plot);
    if (!placed) return;
    // 新建／重新配置的城牆就是一堵新牆，不該繼承上一段戰損（實機看到 42/120）。
    if (id === 'wall') state.defense.wall.hp = state.defense.wall.maxHp;
    closeModal();
    const name = HOME_BUILDING_DEFS.find(d => d.id === id)?.name || '建設';
    addLog(`已將 ${name}配置到 ${plotLabel(btn.dataset.plot)}。${placed.displaced ? `（原本的 ${placed.displaced} 被移回未放置，建材不退還）` : ''}`);
    return afterChange();
  }
  if (action === 'move-building') return openMoveBuildingModal(id);
  if (action === 'building-detail') return openBuildingModal(id);
  if (action === 'open-roster') return openRosterModal();
  if (action === 'swap-reserve-best') return swapBestReserve();
  if (action === 'repair-assignment') return repairAssignmentIntegrity();
  if (action === 'recall-reserve') {
    if (id) return recallReserveHero(id);
    if (combatRosterCount() >= rosterCap()) { addLog(`名冊已滿（${rosterCapText()}）：先在同伴詳情按「移至候補」騰出位子，或升級兵營（名冊每級 +2 格）。`); render(); return; }
    const recalled = recallReserve(true);
    if (!recalled.length) addLog('候補名單目前是空的。');
    refreshRelatedModal();
    render();
    return;
  }
  if (action === 'open-bag') return openBagModal();
  // v734：背包有 70+ 張卡沒鑲、數十件散裝沒穿，但入口只有「開背包」。
  // 玩家點進去看到全部混在一起，不知道要幹嘛。這兩個 action 直接把篩選切到「未鑲卡／未穿」。
  if (action === 'open-bag-loose-cards') {
    state.ui.bagCardFilter = 'loose';
    return openBagModal();
  }
  if (action === 'open-bag-loose-equip') {
    state.ui.bagEquipFilter = 'loose';
    return openBagModal();
  }
  if (action === 'inspect-equip') return inspectEquipment(id);
  if (action === 'inspect-card') return inspectCard(id);
  if (action === 'upgrade-building') return upgradeBuilding(id);
  if (action === 'repair-building') return repairBuilding(id);
  if (action === 'claim-layout-reward') return claimLayoutReward();
  if (action === 'upgrade-defense') return upgradeDefense(id);
  if (action === 'upgrade-all-buildings') return upgradeAllBuildings();
  if (action === 'place-production-set') return placeProductionSet();
  if (action === 'upgrade-facility') return upgradeFacility(id);
  if (action === 'refine-equipment') return refineEquipment(id);
  if (action === 'coin-refine-equipment') return coinRefineEquipment(id); // v1217
  if (action === 'craft-godmetal') return craftGodmetal(); // v1218 神色金屬合成
  if (action === 'affection-gift') return giveAffectionGift(id); // v1217
  if (action === 'reforge-equipment') return reforgeEquipment(id);
  if (action === 'reforge-set') return reforgeSetPiece(id, btn.dataset.dir);
  if (action === 'coin-reforge-set') return coinReforgeSetPiece(id, btn.dataset.dir); // v1217
  if (action === 'toggle-reforge-lock') return toggleReforgeLock(id, btn.dataset.key); // v1218 鎖能力勾選
  if (action === 'upgrade-equipment') return upgradeEquipment(id);
  if (action === 'decompose-loose-gear') return decomposeLooseGear();
  if (action === 'decompose-equipment') return decomposeEquipment(id);
  if (action === 'lock-equipment') return toggleEquipmentLock(id);
  if (action === 'lock-card') return toggleCardLock(id);
  if (action === 'upgrade-card') return upgradeSocketCard(id);
  if (action === 'claim-milestone') return claimMilestone(id);
  if (action === 'restore-daily') return restoreDailySave(btn.dataset.day);
  if (action === 'toggle-daily-download') {
    state.ui.dailyAutoDownload = state.ui.dailyAutoDownload === false;
    addLog(`每日自動下載存檔：${state.ui.dailyAutoDownload === false ? '已關閉' : '已開啟（跨日時會下載 prism-save-dayN.json）'}。`);
    afterChange();
    return;
  }
  if (action === 'open-daily-archive') return openDailyArchive();
  // 首頁「看任務面板」：把兩個 <details> 打開並捲到任務區，否則玩家得自己在家園裡找。
  if (action === 'open-milestones') {
    state.ui.homeCraftOpen = false;
    state.ui.homeQuestOpen = true;
    state.page = 'home';
    closeModal();
    render();
    saveState();
    document.querySelector('.home-quest')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    return;
  }
  if (action === 'craft') return craft(id);
  if (action === 'craft-style') { state.ui.craftStyle = btn.dataset.dir; addLog(`鍛造詞條流派切換為「${AFFIX_STYLES[state.ui.craftStyle].name}」。`); return afterChange(); }
  if (btn.dataset.tab) { state.selectedTab = btn.dataset.tab; document.querySelectorAll('.tabs button').forEach(b => b.classList.toggle('active', b === btn)); afterChange(); scrollPageTop(); return; } // v1181 切頁回頂
  if (action && !['world-zone', 'assign-outpost', 'bag-owner', 'assign-building'].includes(action)) { // v1169 select 操作走 change，不可誤報尚未接線
    addLog(`操作「${action}」尚未接線或目前版本不支援；已記錄此原型問題。`);
    render();
  }
});

const menuButtonSelector = '#titleMenu button, #selectScreen button';

function menuButtonFromEvent(ev) {
  const target = ev.target && typeof ev.target.closest === 'function' ? ev.target : document.activeElement;
  return target && typeof target.closest === 'function' ? target.closest(menuButtonSelector) : null;
}

document.addEventListener('pointerover', (ev) => {
  const btn = menuButtonFromEvent(ev);
  if (!btn || btn.disabled || btn.dataset.menuHover === '1') return;
  btn.dataset.menuHover = '1';
  menuSound('hover');
});

document.addEventListener('pointerout', (ev) => {
  const btn = menuButtonFromEvent(ev);
  if (btn && !btn.contains(ev.relatedTarget)) delete btn.dataset.menuHover;
});

document.addEventListener('pointerdown', (ev) => {
  const btn = menuButtonFromEvent(ev);
  if (!btn || btn.disabled) return;
  menuSound('confirm');
});

document.addEventListener('keydown', (ev) => {
  const btn = menuButtonFromEvent(ev);
  if (!btn || btn.disabled || (ev.key !== 'ArrowDown' && ev.key !== 'ArrowUp')) return;
  ev.preventDefault();
  const group = btn.closest('#titleMenu, #selectScreen');
  const items = [...group.querySelectorAll('button:enabled')];
  const index = items.indexOf(btn);
  const next = items[(index + (ev.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length];
  if (next) {
    next.focus();
    menuSound('hover');
  }
});

document.addEventListener('change', (ev) => {
  const select = ev.target.closest('select[data-action]');
  if (!select) return;
  if (select.dataset.action === 'assign-building') {
    const heroId = select.value;
    const buildingId = select.dataset.building;
    if (heroId) assignHero(heroId, buildingId, buildingId);
    else {
      const b = state.buildings[buildingId];
      const hero = heroById(b.worker);
      if (hero) hero.assignment = 'idle';
      b.worker = null;
      afterChange();
    }
    openBuildingModal(buildingId);
    return;
  }
  if (select.dataset.action === 'assign-outpost') {
    assignOutpost(select.dataset.zone, select.value);
    return;
  }
  if (select.dataset.action === 'world-zone') {
    selectWorldZone(select.value);
  }
  if (select.dataset.action === 'bag-owner') {
    if (select.value) state.selectedHero = Number(select.value);
    saveState();
    openBagModal();
  }
});

document.querySelectorAll('.tabs button').forEach(btn => btn.addEventListener('click', () => {
  state.selectedTab = btn.dataset.tab;
  document.querySelectorAll('.tabs button').forEach(b => b.classList.toggle('active', b === btn));
  afterChange();
}));

let productionTickCounter = 0;
writeTabHeartbeat();
if (typeof document!=='undefined' && document.addEventListener) { document.addEventListener('pointerdown', ()=>{ lastInteractAt=Date.now(); }, true); document.addEventListener('keydown', ()=>{ lastInteractAt=Date.now(); }, true); }
if (typeof window!=='undefined' && window.addEventListener) window.addEventListener('pagehide', () => { try{ saveState(); }catch(e){} try{ localStorage.removeItem(TAB_HEARTBEAT_KEY+'-'+TAB_ID); }catch(e){} }); // v1172 關閉前落盤＋心跳立即失效，另一分頁不用等逾時
setInterval(() => {
  writeTabHeartbeat();
  if (pendingStaleSync) { const raw=localStorage.getItem(SAVE_KEY); const parsed=parseSaveRaw(raw); pendingStaleSync=false;
    if (parsed && Number(parsed.day)>0) { try{ localStorage.setItem(SAVE_OTHER_TAB_KEY, JSON.stringify(state)); }catch(e){} state=normalizeState(parsed); lastWrittenStamp=parsed.saveStamp||null; staleTabBlocked=false; otherTabNoticeShown=false; localOpsWhileStale=0; addLog('✅ 已同步另一分頁的最新存檔並恢復自動儲存（本分頁舊狀態已備份可回溯）。'); render(); } }
  else if (staleTabBlocked && !otherTabAlive()) { const raw=localStorage.getItem(SAVE_KEY); const parsed=parseSaveRaw(raw);
    if (localOpsWhileStale>0) { // v1171 本分頁有未落盤操作：備份磁碟檔後以本分頁狀態落盤，絕不載入舊檔回滾
      try{ if(raw) localStorage.setItem(SAVE_OTHER_TAB_KEY, raw); }catch(e){}
      adoptCurrentSaveForRestore(); localOpsWhileStale=0; saveState();
      addLog('✅ 另一分頁已關閉，已保留本分頁進度並恢復自動儲存（對方存檔已備份可回溯）。'); render();
    } else if (parsed && Number(parsed.day)>0) { state=normalizeState(parsed); lastWrittenStamp=parsed.saveStamp||null; staleTabBlocked=false; otherTabNoticeShown=false; addLog('✅ 另一分頁已關閉，已載入最新存檔並恢復自動儲存。'); render(); } }
  if (++productionTickCounter % 10 === 0) productionTick(); // v1088 生產每10秒一輪，避免資源秒滿、上班秒升級
  defenseRoTick();
  tickWorldCooldown();
}, 1000);
if (typeof document!=='undefined' && document.addEventListener) document.addEventListener('visibilitychange', () => { if (!document.hidden) battleWatchdog(); }); // v1171 頁面恢復立即判定逾時
if (typeof window!=='undefined' && window.addEventListener) window.addEventListener('focus', () => battleWatchdog());
if (typeof window!=='undefined' && window.addEventListener) window.addEventListener('pageshow', () => battleWatchdog());

function openJobPreview() {
  if (typeof location === 'undefined') return;
  const params = new URLSearchParams(location.search);
  const jobId = params.get('preview') || params.get('job');
  const job = JOBS.find(j => j.id === jobId);
  if (!job) return;

  const hero = makeCharacter(job.id, 'rare', state);
  const stats = heroStats(hero);
  const skillText = hero.jobBase.skill ? `${hero.jobBase.skill.name}：${hero.jobBase.skill.desc}` : '無主動技能';
  const REFERENCE_IMAGES = {
    smith: '../assets/characters/smith-reference.webp',
    blacksmith: '../assets/characters/blacksmith/blacksmith-stage1.webp',
    advblacksmith: '../assets/characters/blacksmith/blacksmith-stage2.webp',
    seniorblacksmith: '../assets/characters/blacksmith/blacksmith-stage3.webp',
    legendblacksmith: '../assets/characters/blacksmith/blacksmith-stage4.webp'
  };
  const pendingProtagonistArt = [];
  const referenceImage = REFERENCE_IMAGES[job.id] || job.reference || null;
  const artPending = !referenceImage && pendingProtagonistArt.includes(job.id);
  openModal(`
    <div class="preview-hero-card">
      <div class="preview-avatar">${avatarHtml(hero.job, hero.rarity)}</div>
      <div>
        <h2 class="rarity-${hero.rarity}">${hero.name}</h2>
        <p>職業：${job.type === 'final' ? '最終職業' : job.type === 'hero' ? '戰鬥英雄' : '生產 NPC'} · 稀有度：${RARITIES[hero.rarity].name}</p>
        <p>技能：${skillText}</p>
        ${hero.jobBase.story ? `<p class="muted">進階脈絡：${(hero.jobBase.chain || [hero.jobBase.first, hero.name]).join(' → ')}；${hero.jobBase.story}</p>` : ''}
        <div class="detail-grid">
          <span>血量</span><b>${stats.hp}</b>
          <span>攻擊</span><b>${stats.atk}</b>
          <span>防禦</span><b>${stats.def}</b>
          <span>治療</span><b>${stats.heal}</b>
          <span>暴擊</span><b>${stats.crit}%</b>
          <span>閃避</span><b>${stats.dodge}%</b>
          <span>暴擊傷害</span><b>${stats.critDmg}%</b>
          <span>命中</span><b>${stats.hit}%</b>
        </div>
        ${referenceImage ? `<img class="preview-ref" src="${referenceImage}" alt="${job.name}美術參考圖" loading="lazy" decoding="async"/>` : artPending ? '<p class="muted">舊美術圖已清除；新完整設定圖尚未提供，目前只保留職業鏈與數值。</p>' : ''}
        <p class="muted">這是預覽模式：角色只在本次畫面顯示，不會寫入存檔。</p>
        <div class="unit-actions"><button data-close>關閉預覽</button></div>
      </div>
    </div>`);
}

bootState();
render();
if (!(typeof location !== 'undefined' && /[?&]e2e/.test(location.search))) openTitleMenu(); // v904：開機先進主菜單（E2E 直入）
openJobPreview();
// 只在新檔（未完成開場）問名字：舊存檔若名字為空是過去讀檔失敗留下的殘檔，補問會擋住既有流程。
if (!state.introDone && (typeof location !== 'undefined' && /[?&]e2e/.test(location.search))) openIntroName();
try { if (sessionStorage.getItem('prism-new-slot')) { sessionStorage.removeItem('prism-new-slot'); closeTitleMenu(); openIntroName(true); } } catch (e) {} // v1168 新槽直接取名
startWorldVisualLoop();
if (state.pendingWorldStart) {
  state.pendingWorldStart = false;
  startWorldSkirmish();
}

function battleInProgress() {
  if (!state) return false;
  // 夜戰與大世界戰鬥共用 RO iframe，任何一邊還在打都不該被版本更新打斷。
  if (state.phase === 'night') return true;
  if (state.world && state.world.mode && state.world.mode !== 'idle') return true;
  if (state.battle && (state.battle.active || state.battle.mode === 'combat')) return true;
  return false;
}

const isSecureForPwa =
  typeof location !== 'undefined' &&
  (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1');

if (
  typeof navigator !== 'undefined' &&
  typeof location !== 'undefined' &&
  'serviceWorker' in navigator &&
  isSecureForPwa
) {
  // 以前只要新 SW 接手就無條件 reload：首次註冊與戰鬥中都會把玩家踢回開場，
  // 也讓瀏覽器 E2E 中途掉訊息（__roMessages 被清空 → 等不到傷害而 timeout）。
  const swHadController = Boolean(navigator.serviceWorker.controller);
  const swTestMode = new URLSearchParams(location.search).get('e2ePublic') === '1';
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (swTestMode) return;
    // 首次安裝接手控制權不用重載，頁面本來就是最新的。
    if (!swHadController) return;
    // 戰鬥進行中先不重載，等這一輪結束後玩家自己刷新，避免斷線感。
    if (battleInProgress()) return;
    // v1255 跨版更新：新 SW 接手且非戰鬥中就自動重載一次拿新版，
    // 用 sessionStorage 擋重複重載；戰鬥中仍不中斷，下次開啟生效。
    try {
      const reloadKey = 'prism-sw-reloaded-' + APP_VERSION;
      if (sessionStorage.getItem(reloadKey)) return;
      sessionStorage.setItem(reloadKey, '1');
    } catch(e){}
    location.reload();
    return;
  });
  window.addEventListener('load', () => {
    // v1255：sw.js 帶版號且 updateViaCache none，避免瀏覽器 HTTP 快取
    // 餵舊 sw.js 導致跨版一直停在舊版；註冊後主動 update() 立刻查新版。
    navigator.serviceWorker.register('./sw.js?v=1368', { updateViaCache: 'none' })
      .then(reg => reg.update())
      .catch(err => console.warn('Service worker registration failed:', err));
  });
}

if (
  typeof location !== 'undefined' &&
  ['127.0.0.1', 'localhost', '[::1]'].includes(location.hostname) &&
  new URLSearchParams(location.search).get('e2ePublic') === '1' &&
  typeof globalThis !== 'undefined'
) {
  globalThis.__e2ePublicFlow = {
    get state() { return state; },
    APP_VERSION,
    rosterCap,
    fieldCap,
    normalizeState,
    loadState,
    archiveSlotBonus,
    rosterCapText,
    combatRosterCount,
    homeSupportCount,
    expNextThreshold,
    confirmIntroName,
    setHomePlot,
    homeLayoutInfo,
    squadComboInfo,
    SKILL_COMBOS,
    comboCatalogHtml,
    bossMechanicsHtml,
    SET_SKILLS,
    heroAffixStyleInfo,
    bossMechanicForZone,
    repairBuilding,
    claimLayoutReward,
    assignHero,
    productionTick,
    claimMilestone,
    equipItem,
    insertSocket,
    materialSourcePreview,
    zoneRecommendationPreview,
    defenseReadinessPreview,
    currentZone,
    zoneUnlocked,
    zoneLockReasonText,
    finalBossGateState,
    finalBossGateProgression,
    bossAdvancementCrystalExpected,
    FINAL_BOSS_REQUIRED_STAGE,
    FINAL_BOSS_REQUIRED_LEVEL,
    BOSS_ADVANCEMENT_CRYSTAL_CHANCE,
    BOSS_GENERAL_CRYSTAL_FALLBACK_CHANCE,
    promotionState,
    worldDefenders,
    defenders,
    worldCompanions,
    worldCompanionCap,
    rosterCap,
    heroStats,
    heroAffection,
    heroAffectionTier,
    affectionInfoText,
    gainAffection,
    heroSkill,
    heroSkillProfile,
    defenderTaunting,
    defenderRole,
    combatPower,
    activeSetBonuses,
    equippedSetSummary,
    setSkillOf,
    SET_SKILLS,
    EQUIP_SETS,
    EQUIPMENT_POOL,
    LOOT_POOL,
    gearAdvisorPlan,
    gearAdvisorRows,
    gearAdvisorTargets,
    openGearAdvisor,
    socketBattleCards,
    startWorldSkirmish,
    settleWorld,
    settleNight,
    finalizeMorning,
    tickWorldCooldown,
    promoteHero,
    chooseBranch,
    refineEquipment,
    coinRefineEquipment,
    coinRefineCost,
    craftGodmetal,
    godmetalRefineNeed,
    godmetalSynthCost,
    refineCostFor,
    refineEquipment,
    coinReforgeSetPiece,
    coinReforgeCost,
    toggleReforgeLock,
    reforgeLocksFor,
    subStatLockKeys,
    ensureMarket,
    giveAffectionGift,
    affectionGiftState,
    affectionGiftCost,
    renderMarket,
    buyListing,
    buildingUpgradeCost,
    resourceCap,
    resourceCapBase,
    warehouseExpansions,
    warehouseExpansionCost,
    buyWarehouseExpansion,
    defenseUpgradeCost,
    facilityUpgradeCost,
    upgradeSocketCard,
    healHero,
    worldExpeditionPreview,
    growthGapPreview,
    squadLoadoutPreview,
    recoveryReadinessPreview,
    checkMainEnding,
    finalBossDefeatCount,
    selectWorldZone,
    recruit,
    craft,
    upgradeEquipment,
    upgradeDefense,
    upgradeFacility,
    assignOutpost,
    upgradeOutpost,
    outpostState,
    outpostUpgradeState,
    availableRecruitJobs,
    recruitJobWeight,
    offlinePreview,
    MILESTONES,
    RECIPES,
    WORLD_ZONES,
    FINAL_ZONE_IDS,
    BOSS_PROFILES,
    EQUIP_QUALITY,
    PROTAGONIST_BRANCHES,
    RESOURCE_LABELS
  };
}

// v938 怪物預覽入口（?preview=monsters，不影響正式玩法）
if (typeof location !== 'undefined' && new URLSearchParams(location.search).get('preview') === 'monsters') {
  window.addEventListener('load', () => {
    const names = [['frost-yeti','霜原雪怪'],['bog-wisp','沼靈鬼火'],['mud-lizard','軟泥蜥蜴'],['cave-crawler','洞窟蛛獸']];
    const d = document.createElement('div');
    d.id = 'monsterPreview';
    d.style.cssText = 'position:fixed;inset:0;background:#1a2b1a;z-index:99999;display:flex;gap:20px;align-items:center;justify-content:center;color:#fff;font-size:20px;flex-wrap:wrap';
    d.innerHTML = names.map(([n,t]) => `<div style="text-align:center"><div class="preview-frame" style="width:192px;height:192px;background-image:url(../assets/sprites/${n}-sprite-sheet.webp);background-size:400% 600%"></div>${t}</div>`).join(''); let frame=0; setInterval(()=>{frame=(frame+1)%24; const col=frame%4,row=Math.floor(frame/4); d.querySelectorAll('.preview-frame').forEach(el=>{el.style.backgroundPosition=`${col*33.333}% ${row*20}%`;});},180);
    document.body.appendChild(d);
  });
}

// v1214 彼岸Lv115/好感度2階/抽卡第二段/守城趨勢盤點：彼岸野外10敵Lv.135-145總血6033
// 對Lv.115弱注入含治療隊（heal88/總血3082）約30秒敗、首領女帝Lv.145 HP21680總血29624
// 約25秒敗，仍終局門檻；好感度真檔28點到2階30點需2點，野外勝一場即升；抽卡第二段
// 再300抽扣18000金、名冊15人總星62不變（12人滿星）、重複轉碎片受倉庫上限120封頂；
// 第51-55晚敵總血4372-4590（首領夜2463）趨勢持平，注入弱駐守敗不代表真檔。

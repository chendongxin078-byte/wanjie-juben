'use strict';
/* ============================================================
   万界剧本 · 单文件整合包 v1.0
   跑法: npm i ws  ->  node server.js  ->  http://localhost:3000
   ============================================================ */
const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const WebSocket = require('ws');

const PORT = process.env.PORT || 3000;
const DATA = path.join(__dirname, 'data.json');
const USERSF = path.join(__dirname, 'users.json');
const WORLD = 2400, MID = 1200, MATCH = 360, TICK = 50, MAXENT = 40, VIEW = 900;

/* ---------------- 120 系统 ---------------- */
const RAW = `
万界签到|签|1|sign|sign|签到定身1.5秒|万界夺签|neardeath:3|可在敌人身上签到偷属性
墓地签到|签|2|devour|devour|沾染因果|尸祖|death:2|签到自己尸体转鬼道
龙脉签到|签|1|growth|shield|坐标公开|灵脉认主|time:150|占灵脉持续变强
打卡上班|签|3|sign|sign|迟到扣光|劳模道尊|time:180|签到不再定身
绝境签到|签|3|lowhp|sign|平时白板|绝境无量|neardeath:5|残血奖励无上限
敌营签到|签|2|stealth|sign|被发现即危|敌营常驻|kill:5|签到即隐身
婚礼签到|签|2|share|heal|全场仇恨|抢亲夺运|taunted:3|夺对方气运
天劫签到|签|0|sign|meteor|九死一生|掌天罚|hurt:3000|雷劫为你所用
万魂签到|签|3|none|sign|必须先输|讨回全部|death:1|复仇夺回全部损失
空气签到|签|4|loading|charge|只出垃圾|签到概念|loot:12|可签到万物
吞噬系统|吞|1|devour|devour|因果暴涨|饕餮|kill:10|吞噬敌方系统
吸星系统|吞|2|lifesteal|devour|可能反噬|吸星大法|kill:6|吸取境界
食气系统|吞|2|appraise|heal|不能正常用药|万物化修为|loot:15|丹药法宝直接吃
夺运系统|吞|1|luck|reveal|气运负值遭天罚|气运黑洞|kill:8|掠夺气运
词条掠夺|吞|1|devour|blink|自己掉词条|词条共鸣|kill:7|抢敌方词条
血肉重塑|吞|2|growth|berserk|越来越不像人|万相之躯|hurt:4000|尸骸改造肉身
吞界系统|吞|0|devour|meteor|全服公敌|开辟私域|kill:12|吞噬秘境
噬魂系统|吞|2|ghost|summon|人格污染|多意识并行|possess:2|吞魂得技能
吸血系统|吞|2|lifesteal|heal|无法被治疗|血祖|kill:6|伤害转治疗
啃老系统|吞|3|share|shield|师门反目|魔道解锁|taunted:4|吞师门资源
时间回溯|时|0|revive|time|消耗记忆|重生者|death:1|跨局保留记忆
预知系统|时|1|predict|time|神魂耗损|天道剧本|time:150|看完整剧本
读档系统|时|1|revive|shield|存档可被毁|多重存档|neardeath:4|多重存档
慢放系统|时|2|predict|time|寿命流逝|时停|kill:5|局部时停
加速系统|时|2|growth|berserk|结束虚弱|闭关秒成|time:150|自身倍速
轮回系统|时|1|reborn|revive|仇人认得你|九世累积|death:2|九世累积
因果剪|时|2|ghost|reveal|因果变异|免疫追杀|kill:6|剪断仇恨
命格改写|时|0|none|charge|随机失忆|我命由我|shuang:800|改写命格
昨日之我|时|1|minion|summon|他可能不听话|万个我|time:160|召唤过去自己
剧本窥视|时|1|predict|reveal|改剧情遭反噬|改写命运|kill:6|窥视剧本
立Flag|逼|1|face|flag|失败全场嘲讽|言出法随|kill:6|宣言即规则
装逼值|逼|2|face|berserk|被沉默即废|无形装逼|shuang:600|越浮夸越强
扮猪吃虎|逼|2|stealth|blink|不能先手|马甲万千|lowkill:3|显示成废物
打脸系统|逼|1|face|execute|没人嘲讽白板|当众处刑|taunted:5|对嘲讽者增伤
报菜名|逼|3|growth|meteor|念名不能动|一念万法|time:170|技能名越长越强
跪求系统|逼|4|none|berserk|满值前极弱|一朝爆发|taunted:8|屈辱爆发
三招系统|逼|2|firsthit|blink|超招重伤|一招系统|kill:5|三招内解决
台词王|逼|3|face|flag|重复失效|名句成真|shuang:500|名台词成真
天骄认证|逼|1|execute|berserk|打弱者无收益|屠榜者|kill:7|打赢高位翻倍
龙王归来|逼|0|share|summon|被揭穿砍属性|真龙身份|neardeath:3|十万旧部归位
路人甲|六|2|stealth|blink|无围观收益|扫地僧|lowkill:2|不被锁定
苟道系统|六|2|turtle|shield|主动攻击清层|万年老龟|time:200|存活越久越强
装死系统|六|3|revive|stealth|识破遭处决|骗过天道|death:2|假死骗全场
借刀系统|六|2|predict|reveal|自己受反噬|幕后黑手|kill:4|让两人互恨
下毒系统|六|2|trap|meteor|因果增加|万毒之祖|kill:6|毒杀全场
埋雷系统|六|2|trap|shield|自己也会踩|雷域|kill:6|隐形陷阱
摸尸系统|六|3|appraise|devour|声望下降|摸金校尉|loot:18|拾荒翻倍
偷天系统|六|1|luck|blink|失败全服公示|偷技能|kill:6|偷绑定法宝
影子系统|六|2|stealth|summon|圣地烧你|影分身|kill:5|附身影子
举报天道|六|3|predict|execute|被举报者仇视|天道执法者|kill:5|举报违规
弹幕护体|弹|2|barrage|shield|无人围观白板|弹幕引雷|shuang:600|弹幕变护盾
直播系统|弹|1|barrage|meteor|坐标公开|顶流|shuang:700|打赏变资源
喝彩系统|弹|2|barrage|heal|冷场掉血|返场复活|neardeath:4|喝彩回血
黑红系统|弹|2|face|berserk|声望负面|洗白爆发|taunted:6|被骂也变强
名场面|弹|1|barrage|revive|需要真高光|传说缔造|lowkill:3|高光无敌帧
榜一大哥|弹|2|share|shield|金主可撤资|众筹飞升|shuang:650|打赏变强
剧透系统|弹|3|predict|reveal|自己也暴露|舆论审判|kill:5|播报动向
解说系统|弹|3|share|flag|说话不能攻击|嘴强王者|time:150|解说增益
热搜系统|弹|1|luck|meteor|同时被悬赏|永垂不朽|kill:7|上热搜得气运
剪辑师|弹|4|none|charge|战斗内弱|造神抽成|loot:20|高光收益高
退婚系统|血|3|none|berserk|开局极弱|明日高攀不起|taunted:6|开启复仇线
赘婿系统|血|3|share|summon|受岳父控制|龙王殿开启|taunted:7|入赘豪门
白月光|血|2|share|heal|她死你掉境界|双修飞升|time:160|共享属性
替身系统|血|2|ghost|blink|真身出现剥夺|我即是他|possess:1|继承身份
闪婚系统|血|3|share|revive|命运绑定共死|豪门夫妇|neardeath:3|随机结道侣
萌宝系统|血|2|minion|summon|孩子被绑虚弱|亲子觉醒|kill:5|护崽爆发
绝症系统|血|3|lowhp|berserk|活不久|向死而生|neardeath:5|寿命倒计时
复仇系统|血|2|face|execute|不复仇不能晋升|血债血偿|lowkill:3|指定宿敌
舔狗系统|血|4|none|heal|被背叛爆发|舔到最后|taunted:9|讨好得反馈
认亲系统|血|3|luck|reveal|需证据链|真少爷归来|loot:15|隐藏血脉
夺舍系统|舍|1|ghost|blink|目标需濒死|夺舍无限制|possess:2|魂体抢肉身
借尸还魂|舍|2|ghost|revive|继承债务|尸祖|death:2|夺尸复活
换命系统|舍|2|swap|swap|双方都残|交换境界|lowkill:2|交换血量
分身系统|舍|1|minion|summon|分身死掉魂|万千化身|kill:6|造分身
马甲系统|舍|2|stealth|reveal|共享通缉|马甲帝国|kill:5|第二身份
皮囊系统|舍|2|ghost|stealth|熟人识破|无面|possess:1|伪装别人
寄生系统|舍|3|lifesteal|devour|被发现驱逐|共生成道|hurt:3500|潜伏吸取
投胎系统|舍|2|reborn|charge|前世资产封存|九世童身|death:3|快速转世
器灵系统|舍|3|turtle|meteor|失去肉身|本命道兵|death:2|附身法宝
魂穿系统|舍|1|ghost|berserk|原主反抗|双魂双系统|possess:2|穿到废物身上
鉴宝系统|宝|2|appraise|reveal|耗神魂|捡漏王|loot:16|看破品质
点石成金|宝|1|appraise|charge|限次数|万物升华|loot:14|垃圾升档
摆摊系统|宝|3|luck|shield|摊位可被抢|万宝商会|loot:20|挂机卖货
拍卖系统|宝|2|luck|reveal|需声望|操盘手|shuang:600|拍卖抽成
破产系统|宝|4|none|charge|开局负债|富可敌国|loot:22|还债解额度
契约系统|宝|2|reflect|flag|你也受约束|天道公证|kill:5|违约受罚
高利贷|宝|3|share|devour|坏账反噬|气运银行|kill:6|借气运收息
捡破烂|宝|4|appraise|summon|背包爆满|废品大王|loot:25|废品合成
赌石系统|宝|3|loading|charge|大概率血亏|一刀暴富|loot:12|原石可赌
走私系统|宝|2|luck|blink|被查抄全没|跨界商盟|loot:15|跨位面倒卖
开宗系统|宗|1|minion|summon|弟子会背叛|万仙来朝|kill:6|招弟子
收徒系统|宗|2|share|shield|徒弟可欺师|桃李满天下|time:160|收徒抽成
师尊系统|宗|1|predict|revive|师尊安排劫难|师尊竟是我|neardeath:4|师尊罩你
掌门令|宗|2|growth|meteor|需要防守|一界之主|time:170|占领灵脉
宗门贡献|宗|3|growth|shield|被宗门剥削|叛出宗门|loot:16|任务换资源
家族系统|宗|2|reborn|summon|家族拖累|千古世家|death:2|血脉传承
军团系统|宗|1|minion|meteor|自身战力减半|兵仙|kill:7|指挥军队
卧底系统|宗|2|stealth|reveal|双重忠诚|双面掌门|kill:5|加入敌方
起义系统|宗|3|face|berserk|失败全宗追杀|改朝换代|taunted:5|煽动造反
联盟系统|宗|2|share|flag|盟友可背刺|天下共主|shuang:600|结盟共享
天道之子|禁|0|growth|meteor|全服悬赏|天道即我|kill:12|开局满天赋
混沌体|禁|0|turtle|berserk|无法治疗|混沌开天|hurt:5000|无视克制
系统商城|禁|0|luck|charge|只能装逼赚爽值|万界商城|shuang:900|爽值买一切
无敌一秒|禁|0|revive|shield|冷却受伤翻倍|常驻无敌|neardeath:5|每秒无敌
一击必杀|禁|0|firsthit|blink|后续攻击大降|每次都第一次|kill:8|首击必秒
复制系统|禁|1|predict|blink|复制时定身|万法归一|kill:6|复制技能
反伤系统|禁|1|reflect|shield|自己不能攻击|荆棘道尊|hurt:6000|反弹伤害
献祭系统|禁|1|lowhp|devour|真掉境界|献祭众生|death:2|献祭换爆发
弑神系统|禁|0|execute|execute|天道锁定|新神|kill:10|杀神夺权
满级系统|禁|0|growth|charge|系统会夺舍你|弑系统|shuang:800|系统直接满级
废物系统|废|4|none|berserk|零加成|废到极致即是道|taunted:10|只说你是废物
加载中|废|4|loading|charge|前期白板|加载完成|time:120|一直99%
错版系统|废|4|reflect|swap|玩法反直觉|逆转乾坤|neardeath:4|效果全反
盗版系统|废|4|fake|meteor|不稳定|夺正版权柄|kill:5|随机失灵
客服系统|废|4|none|shield|很慢|给别人封号|time:180|提工单等回复
欠费系统|废|4|loading|charge|需要充值|续费万年|loot:18|系统停用
老年机系统|废|4|firsthit|meteor|次数稀缺|一击定乾坤|kill:4|一天一次
假系统|废|4|fake|charge|被骗|反杀夺真系统|loot:14|给假奖励
共享系统|废|4|share|devour|效果摊薄|独占系统|kill:6|与千人共用
无名系统|废|4|none|charge|完全未知|自己写效果|shuang:700|无描述
`.trim();

const TIERS = ['天妒王炸', '上上签', '中签', '下下签', '狗屎开局'];
const EVO_PASSIVE = { 签: 'devour', 吞: 'lifesteal', 时: 'revive', 逼: 'face', 六: 'stealth', 弹: 'barrage', 血: 'lowhp', 舍: 'ghost', 宝: 'luck', 宗: 'minion', 禁: 'firsthit', 废: 'lowhp' };

const SYSTEMS = RAW.split('\n').map((l, i) => {
  const a = l.split('|');
  const c = a[7].split(':');
  return { id: i + 1, name: a[0], school: a[1], tier: +a[2], tierName: TIERS[+a[2]], passive: a[3], ult: a[4], cost: a[5], evoName: a[6], cond: { k: c[0], v: +c[1] }, evoDesc: a[8], evoPassive: EVO_PASSIVE[a[1]] || 'growth' };
});
const sysById = id => SYSTEMS.find(s => s.id === id) || SYSTEMS[0];
function rollSystem() {
  const r = Math.random() * 100;
  const tier = r < 1 ? 0 : r < 12 ? 1 : r < 52 ? 2 : r < 88 ? 3 : 4;
  const pool = SYSTEMS.filter(s => s.tier === tier);
  return pool[(Math.random() * pool.length) | 0];
}

/* ---------------- 工具 ---------------- */
const rnd = (a, b) => a + Math.random() * (b - a);
const ri = (a, b) => Math.floor(rnd(a, b + 1));
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const dst = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const now = () => Date.now();
const REALMS = ['淬体', '练气', '筑基', '金丹', '元婴', '化神', '炼虚', '合体', '大乘', '渡劫', '真仙', '金仙', '仙王', '仙帝', '道祖', '界主', '破界者', '星河境', '宇宙境', '诸天境', '万界境', '概念境', '叙事境'];
const PRE = ['太初', '归墟', '无量', '诸天', '混沌', '鸿蒙', '纪元', '万界'];
const CORE = ['道主', '帝君', '界皇', '执笔人', '吞噬者', '清算人'];
function realm(lv) {
  const i = Math.floor((lv - 1) / 9), l = ((lv - 1) % 9) + 1;
  if (i < REALMS.length) return REALMS[i] + l + '层';
  const k = i - REALMS.length;
  return PRE[k % PRE.length] + CORE[((k / PRE.length) | 0) % CORE.length] + l + '重';
}
const SN = ['林', '叶', '萧', '楚', '苏', '秦', '洛', '顾', '沈', '陆', '姜', '白', '夜', '君'];
const NM = ['凡', '辰', '炎', '玄', '尘', '渊', '寒', '雪', '倾城', '无道', '长风', '惊鸿', '狗蛋', '霸天'];
const botName = () => SN[ri(0, SN.length - 1)] + NM[ri(0, NM.length - 1)];
const TAUNTS = ['废物也配进秘境？', '你这系统，狗都摇头。', '跪下，我留你全尸。', '当初退婚，今日后悔了吗？', '天骄榜上，没有你的名字。', '你不过是我证道的一块砖。', '三分钟后，你会哭着求我。', '不好意思，我开局王炸。'];

/* ---------------- 存档 ---------------- */
const profiles = new Map();
function load() { try { for (const p of JSON.parse(fs.readFileSync(DATA, 'utf8')).profiles || []) profiles.set(p.uid, p); } catch (e) {} }
function save() { try { fs.writeFileSync(DATA, JSON.stringify({ profiles: [...profiles.values()] })); } catch (e) {} }
load(); setInterval(save, 15000);
process.on('SIGINT', () => { save(); saveUsers(); process.exit(); });

/* ---------------- 账号（注册/登录，密码 scrypt 哈希，存 users.json） ---------------- */
const users = new Map(); // username -> { username, uid, salt, hash, createdAt }
function loadUsers() { try { for (const u of JSON.parse(fs.readFileSync(USERSF, 'utf8')).users || []) users.set(u.username, u); } catch (e) {} }
function saveUsers() { try { fs.writeFileSync(USERSF, JSON.stringify({ users: [...users.values()] })); } catch (e) {} }
loadUsers();
const UNAME_RE = /^[A-Za-z0-9_一-龥]{3,16}$/;
function hashPw(pw, salt) { return crypto.scryptSync(String(pw), salt, 64); }
function checkPw(pw, u) { const h = hashPw(pw, u.salt); const exp = Buffer.from(u.hash, 'hex'); return h.length === exp.length && crypto.timingSafeEqual(h, exp); }
function usernameOfUid(uid) { for (const u of users.values()) if (u.uid === uid) return u.username; return null; }

function newProfile(uid, name) {
  return { uid, name: name || '路人甲' + ri(100, 999), systemId: null, perm: 0, exp: 0, stones: 300, luck: 0, fame: 0, matches: 0, wins: 0, kills: 0, deaths: 0, poss: 0, debt: 0, lastSeen: now(), lastSign: '', chronicle: [], enemies: {} };
}
const need = p => Math.floor(300 * Math.pow(1.55, p.perm));
function pub(p) {
  return { name: p.name, perm: p.perm, realm: realm(p.perm + 1), exp: p.exp, need: need(p), stones: p.stones, luck: p.luck, fame: p.fame, matches: p.matches, wins: p.wins, kills: p.kills, deaths: p.deaths, poss: p.poss, chronicle: p.chronicle.slice(-14) };
}
function attachProfile(ws, prof) {
  ws.uid = prof.uid; clients.add(ws);
  const dt = Math.min((now() - prof.lastSeen) / 1000, 8 * 3600);
  const gain = Math.floor(dt * (1 + prof.perm * 0.5));
  prof.exp += gain; prof.lastSeen = now();
  send(ws, 'welcome', { uid: prof.uid, profile: pub(prof), offline: gain, system: prof.systemId ? sysById(prof.systemId) : null, count: SYSTEMS.length, account: usernameOfUid(prof.uid) });
}

/* ---------------- 网络 ---------------- */
const clients = new Set();
let eid = 1, lid = 1;
function send(ws, type, d) { if (ws && ws.readyState === 1) ws.send(JSON.stringify(Object.assign({ type }, d || {}))); }
function bcast(type, d) { const m = JSON.stringify(Object.assign({ type }, d || {})); for (const ws of clients) if (ws.readyState === 1) ws.send(m); }

/* ---------------- 房间 ---------------- */
class Room {
  constructor() { this.reset(true); }
  reset(first) {
    this.ents = new Map(); this.loot = []; this.orbs = []; this.bullets = []; this.traps = [];
    this.t = 0; this.act = 1; this.phase = 'run'; this.settleT = 0; this.feed = [];
    this.zone = { x: MID, y: MID, r: 1180 };
    for (const ws of clients) if (ws.inMatch && profiles.has(ws.uid)) this.addPlayer(ws);
    this.fillBots(); this.dropLoot(70); this.spawnBoss();
    if (!first) this.banner('新一集开启：废物入秘境，众人皆可欺', 'act');
    else this.banner('第一幕：废物入秘境，众人皆可欺', 'act');
  }
  banner(text, type) { bcast('banner', { text, type: type || 'normal' }); this.log(text); }
  log(s) { this.feed.push(s); if (this.feed.length > 40) this.feed.shift(); }
  humans() { let n = 0; for (const e of this.ents.values()) if (e.kind === 'p') n++; return n; }
  fillBots() { const n = Math.max(0, MAXENT - this.humans()); for (let i = 0; i < n; i++) this.addBot(); }

  base(kind, name, sys, lv) {
    const a = rnd(0, 6.283), r = rnd(300, 1050);
    const e = {
      id: eid++, kind, name, sys, lv, exp: 0, x: clamp(MID + Math.cos(a) * r, 60, WORLD - 60), y: clamp(MID + Math.sin(a) * r, 60, WORLD - 60),
      vx: 0, vy: 0, r: 19, hp: 100, mhp: 100, atk: 10, spd: 225, en: 60, shuang: 0, kills: 0, deaths: 0, stacks: 0,
      dead: false, ghost: false, ghostT: 0, ghostMode: false, evolved: false, p2: null, shield: 0, buffs: {}, first: {},
      taunters: {}, tauntCount: 0, nearCount: 0, lowKills: 0, hurt: 0, lootN: 0, possN: 0, revUsed: false,
      inv: 0, dashT: 0, atkCd: 0, ultCd: 0, dashCd: 0, chan: 0, stealth: false, turt: 0, minT: 20,
      stones: 0, luck: 0, wanted: false, story: [], duel: null, input: null, ws: null, prof: null, ai: null, life: 0
    };
    this.calc(e); e.hp = e.mhp; return e;
  }
  calc(e) {
    const tm = [1.25, 1.12, 1, 0.9, 0.8][e.sys.tier] || 1;
    const em = e.evolved ? 1.5 : 1, sm = 1 + e.stacks * 0.03;
    e.mhp = Math.floor((120 + e.lv * 35) * tm * em * sm);
    e.atk = Math.floor((10 + e.lv * 4) * tm * em * sm);
    e.spd = 225 + Math.min(e.lv * 2, 80);
    if (e.ghostMode) { e.mhp = (e.mhp * 0.65) | 0; e.atk = (e.atk * 1.35) | 0; e.spd += 50; }
    e.hp = clamp(e.hp, 0, e.mhp);
  }
  addPlayer(ws) {
    const p = profiles.get(ws.uid), sys = sysById(p.systemId);
    const e = this.base('p', p.name, sys, clamp(1 + p.perm, 1, 20));
    e.ws = ws; e.prof = p; e.stones = Math.floor(p.stones * 0.2); e.luck = p.luck;
    e.input = { mx: 0, my: 0, ax: 1, ay: 0, atk: false, ult: false, dash: false };
    if (p.debt > 0) { e.shuang += 120; e.stacks += p.debt; p.debt = 0; this.calc(e); e.hp = e.mhp; this.log('气运债兑现：' + p.name + ' 开局获得机缘'); }
    if (sys.tier === 0) { e.wanted = true; this.banner('天妒王炸降生：' + p.name + '【' + sys.name + '】，击杀可夺系统！', 'wangzha'); }
    this.ents.set(e.id, e); ws.pid = e.id; ws.inMatch = true;
    send(ws, 'matchStart', { id: e.id, system: sys, world: WORLD });
    return e;
  }
  addBot() {
    const e = this.base('bot', botName(), rollSystem(), ri(1, 5));
    e.ai = { wander: { x: rnd(200, WORLD - 200), y: rnd(200, WORLD - 200) }, taunt: rnd(6, 30), skill: rnd(3, 10) };
    this.ents.set(e.id, e); return e;
  }
  spawnBoss() {
    const b = this.base('boss', ['秘境妖王', '上古残魂', '天骄傀儡'][this.act - 1] || '万界妖主', { name: '妖王', tier: 2, passive: 'none', ult: 'meteor', school: '妖' }, this.act * 8);
    b.x = MID + rnd(-150, 150); b.y = MID + rnd(-150, 150); b.r = 44;
    b.mhp = b.hp = 2200 + this.act * 1600; b.atk = 24 + this.act * 12; b.spd = 85;
    this.ents.set(b.id, b); this.banner('秘境Boss出现：' + b.name, 'boss');
  }
  dropLoot(n) {
    for (let i = 0; i < n; i++) {
      const r = Math.random();
      const q = r < 0.07 ? 5 : r < 0.2 ? 4 : r < 0.42 ? 3 : r < 0.72 ? 2 : 1;
      this.loot.push({ id: lid++, x: rnd(120, WORLD - 120), y: rnd(120, WORLD - 120), q });
    }
  }
  near(e, range) {
    const out = [];
    for (const t of this.ents.values()) {
      if (t.id === e.id || t.dead || (t.ghost && !t.ghostMode)) continue;
      if (t.kind === 'minion' && t.owner === e.id) continue;
      if (e.kind === 'minion' && t.id === e.owner) continue;
      if (dst(e, t) <= range) out.push(t);
    }
    return out.sort((a, b) => dst(e, a) - dst(e, b));
  }
  addExp(e, v) {
    if (e.kind === 'boss') return;
    e.exp += v; let nd = 80 + e.lv * 45;
    while (e.exp >= nd) {
      e.exp -= nd; e.lv++; this.calc(e); e.hp = Math.min(e.mhp, e.hp + e.mhp * 0.25); nd = 80 + e.lv * 45;
      if (e.kind === 'p') { this.log(e.name + ' 突破至 ' + realm(e.lv)); send(e.ws, 'fx', { k: 'level', x: e.x, y: e.y }); }
    }
  }
  has(e, p) { return e.sys.passive === p || e.p2 === p; }
  damage(src, tgt, amt, tag) {
    if (!tgt || tgt.dead || tgt.inv > 0 || (tgt.ghost && !tgt.ghostMode)) return;
    let d = amt;
    if (src) {
      const hr = src.hp / src.mhp;
      if (this.has(src, 'lowhp')) d *= 1 + (1 - hr) * 1.4;
      if (this.has(src, 'face') && src.taunters[tgt.id]) d *= 1.8;
      if (this.has(src, 'execute') && tgt.hp / tgt.mhp < 0.35) d *= 1.8;
      if (this.has(src, 'firsthit') && !src.first[tgt.id]) { src.first[tgt.id] = 1; d *= 3; }
      if (this.has(src, 'stealth') && src.stealth) { d *= 2.2; src.stealth = false; }
      if (src.buffs.berserk) d *= 1.7;
      if (src.buffs.venge && src.buffs.venge[tgt.id]) d *= 1.4;
      if (src.sys.tier === 0) d *= 1.15;
    }
    if (tgt.shield > 0) { const a = Math.min(tgt.shield, d); tgt.shield -= a; d -= a; }
    if (tgt.buffs.turtle) d *= 0.55;
    d = Math.max(1, Math.floor(d));
    tgt.hp -= d; tgt.hurt += d;
    if (src && src.kind !== 'boss') {
      if (this.has(src, 'lifesteal')) src.hp = Math.min(src.mhp, src.hp + d * 0.25);
      src.shuang += Math.floor(d * 0.03);
    }
    if (this.has(tgt, 'reflect') && src && src.kind !== 'boss') { src.hp -= d * 0.2; if (src.hp <= 0) this.kill(tgt, src); }
    if (tgt.kind !== 'boss' && tgt.hp / tgt.mhp < 0.2) { tgt.nearCount++; }
    this.evoCheck(tgt);
    if (tgt.hp <= 0) this.kill(src, tgt);
    if (src && src.ws) send(src.ws, 'hit', { x: tgt.x, y: tgt.y, d });
    if (tgt.ws) send(tgt.ws, 'hurt', { d });
  }
  kill(killer, v) {
    if (v.dead) return;
    if (v.kind === 'boss') {
      v.dead = true; this.ents.delete(v.id);
      this.banner((killer ? killer.name : '某人') + ' 斩杀 ' + v.name + '，仙帝遗宝出世！', 'boss');
      for (let i = 0; i < 8; i++) this.loot.push({ id: lid++, x: v.x + rnd(-110, 110), y: v.y + rnd(-110, 110), q: 5 });
      if (killer) { this.addExp(killer, 600); killer.shuang += 200; }
      return;
    }
    if (this.has(v, 'revive') && !v.revUsed) {
      v.revUsed = true; v.hp = v.mhp * 0.4; v.inv = 1.5;
      this.banner(v.name + ' 触发【' + v.sys.name + '】，死亡回溯！', 'revive'); return;
    }
    v.dead = true; v.ghost = true; v.ghostT = this.has(v, 'ghost') ? 45 : 30; v.hp = 0; v.deaths++;
    v.exp = Math.floor(v.exp * (this.has(v, 'reborn') ? 0.8 : 0.5));
    v.lv = Math.max(1, v.lv - 1); this.calc(v);
    const drop = Math.floor(v.stones * 0.5); v.stones -= drop;
    for (let i = 0; i < Math.min(6, 1 + ((drop / 50) | 0)); i++)
      this.orbs.push({ id: lid++, x: v.x + rnd(-60, 60), y: v.y + rnd(-60, 60), v: ((drop / 5) | 0) + 20 });
    if (killer && killer.kind !== 'boss') {
      killer.kills++; killer.shuang += 100; this.addExp(killer, 120 + v.lv * 30);
      if (this.has(killer, 'devour')) { killer.stacks++; this.calc(killer); }
      if (killer.hp / killer.mhp < 0.25) { killer.lowKills++; killer.shuang += 150; killer.story.push('残血反杀' + v.name); this.banner(killer.name + ' 残血反杀 ' + v.name + '！', 'lowkill'); }
      if (killer.taunters[v.id]) { killer.shuang += 180; killer.story.push('当众打脸' + v.name); this.banner(killer.name + ' 打脸成功：刚才嘲讽我的人，现在跪了！', 'face'); delete killer.taunters[v.id]; }
      if (killer.kills % 5 === 0) this.banner(killer.name + ' 已连斩 ' + killer.kills + ' 人，全场侧目！', 'streak');
      if (v.prof && killer.prof) v.prof.enemies[killer.prof.uid] = (v.prof.enemies[killer.prof.uid] || 0) + 1;
    }
    if (v.ws) send(v.ws, 'dead', { killer: killer ? killer.name : '天道' });
    if (v.kind === 'bot' || v.kind === 'minion') setTimeout(() => { this.ents.delete(v.id); if (this.phase === 'run' && v.kind === 'bot') this.addBot(); }, 4000);
    this.evoCheck(killer); this.evoCheck(v);
  }
  evoCheck(e) {
    if (!e || e.kind === 'boss' || e.evolved || !e.sys.cond) return;
    const c = e.sys.cond;
    const map = { kill: e.kills, lowkill: e.lowKills, taunted: e.tauntCount, time: this.t, loot: e.lootN, death: e.deaths, possess: e.possN, neardeath: e.nearCount, hurt: e.hurt, shuang: e.shuang };
    if ((map[c.k] || 0) >= c.v) {
      e.evolved = true; e.p2 = e.sys.evoPassive; this.calc(e);
      e.hp = Math.min(e.mhp, e.hp + e.mhp * 0.5); e.shuang += 300; e.inv = 1.2;
      e.story.push('觉醒' + e.sys.evoName);
      this.banner(e.name + '【' + e.sys.name + '】觉醒进化：' + e.sys.evoName + '！', 'evolve');
      if (e.ws) send(e.ws, 'evolve', { name: e.sys.evoName });
    }
  }
  shoot(e) {
    if (e.atkCd > 0 || e.dead || e.chan > 0) return;
    e.atkCd = 0.42; e.stealth = false;
    let ax = e.input ? e.input.ax : 1, ay = e.input ? e.input.ay : 0;
    if (!e.input) { const t = this.near(e, 620)[0]; if (t) { const d = dst(e, t) || 1; ax = (t.x - e.x) / d; ay = (t.y - e.y) / d; } }
    const l = Math.hypot(ax, ay) || 1; ax /= l; ay /= l;
    this.bullets.push({ id: lid++, o: e.id, x: e.x + ax * 24, y: e.y + ay * 24, vx: ax * 660, vy: ay * 660, d: e.atk, life: 0.9 });
    if (this.has(e, 'trap') && Math.random() < 0.25) this.traps.push({ id: lid++, o: e.id, x: e.x, y: e.y, life: 12, d: e.atk * 1.5 });
  }
  dash(e) {
    if (e.dashCd > 0 || e.dead) return;
    e.dashCd = 2.4; e.dashT = 0.18; e.inv = 0.25;
    let mx = e.input ? e.input.mx : 0, my = e.input ? e.input.my : 0;
    if (Math.hypot(mx, my) < 0.1) { mx = e.input ? e.input.ax : 1; my = e.input ? e.input.ay : 0; }
    const l = Math.hypot(mx, my) || 1; e.vx = mx / l * 760; e.vy = my / l * 760;
  }
  minion(o) {
    const m = this.base('minion', o.name + '的分身', o.sys, Math.max(1, o.lv - 2));
    m.owner = o.id; m.x = o.x + rnd(-45, 45); m.y = o.y + rnd(-45, 45); m.r = 13;
    m.mhp = Math.floor(o.mhp * 0.35); m.hp = m.mhp; m.atk = Math.floor(o.atk * 0.5); m.life = 25;
    this.ents.set(m.id, m);
  }
  ult(e) {
    if (e.dead || e.ultCd > 0 || e.en < 50) return;
    e.en -= 50; e.ultCd = e.evolved ? 5 : 9;
    const near = this.near(e, 420), u = e.sys.ult;
    if (u === 'sign') { e.chan = 1.2; const n = near.length; setTimeout(() => { if (!e.dead) { this.addExp(e, 150 + n * 100); e.shuang += 80 + n * 40; e.hp = Math.min(e.mhp, e.hp + e.mhp * 0.2); this.log(e.name + ' 绝境签到，奖励翻倍'); } }, 1200); }
    else if (u === 'devour') { for (const t of near) { this.damage(e, t, e.atk * 1.8); e.hp = Math.min(e.mhp, e.hp + e.mhp * 0.08); } }
    else if (u === 'time') { for (const t of near) t.buffs.slow = 3; e.inv = 0.8; }
    else if (u === 'flag') { e.buffs.flag = 8; e.shuang += 50; this.log(e.name + ' 立Flag：三招之内，必斩一人！'); }
    else if (u === 'summon') { this.minion(e); this.minion(e); }
    else if (u === 'blink') { const t = near[0]; if (t) { e.x = t.x + rnd(-40, 40); e.y = t.y + rnd(-40, 40); this.damage(e, t, e.atk * 3); e.inv = 0.4; } }
    else if (u === 'heal') { e.hp = Math.min(e.mhp, e.hp + e.mhp * 0.45); e.shield += 80; }
    else if (u === 'shield') { e.shield += 200 + e.lv * 20; e.buffs.turtle = 4; }
    else if (u === 'meteor') { for (const t of near) this.damage(e, t, e.atk * 2.5, 'meteor'); this.banner(e.name + ' 引动天雷！', 'meteor'); }
    else if (u === 'execute') { for (const t of near) this.damage(e, t, e.atk * (t.hp / t.mhp < 0.45 ? 4 : 1.2), 'execute'); }
    else if (u === 'stealth') { e.stealth = true; e.buffs.speed = 4; }
    else if (u === 'reveal') { for (const t of near) this.damage(e, t, e.atk * 0.8); e.shuang += 60; }
    else if (u === 'berserk') { e.buffs.berserk = 6; e.hp = Math.min(e.mhp, e.hp + e.mhp * 0.15); }
    else if (u === 'swap') { const t = near[0]; if (t) { const a = e.hp / e.mhp, b = t.hp / t.mhp; e.hp = clamp(b * e.mhp, 1, e.mhp); t.hp = clamp(a * t.mhp, 1, t.mhp); this.log(e.name + ' 与 ' + t.name + ' 换命！'); } }
    else if (u === 'charge') { e.en = 100; this.addExp(e, 220); }
    if (e.ws) send(e.ws, 'fx', { k: 'ult', x: e.x, y: e.y });
  }
  taunt(e) {
    if (e.dead || (e.lastChat && now() - e.lastChat < 1500)) return;
    e.lastChat = now(); e.shuang += 20; e.luck += 1;
    const txt = TAUNTS[ri(0, TAUNTS.length - 1)];
    for (const t of this.near(e, 520)) {
      if (t.kind === 'boss') continue;
      t.taunters[e.id] = 1; t.tauntCount++;
      t.buffs.venge = t.buffs.venge || {}; t.buffs.venge[e.id] = 8;
      this.evoCheck(t);
    }
    bcast('chat', { from: e.name, text: txt, kind: 'taunt' });
  }
  pickup(e) {
    for (let i = this.loot.length - 1; i >= 0; i--) {
      const l = this.loot[i];
      if (dst(e, l) < 44) {
        this.loot.splice(i, 1); e.lootN++;
        let q = l.q;
        if (this.has(e, 'appraise') || this.has(e, 'luck')) q = Math.min(5, q + 1);
        if (this.has(e, 'fake')) { if (Math.random() < 0.5) { this.log(e.name + ' 打开假奖励：破碗一个'); continue; } q = 5; }
        this.addExp(e, 40 * q); e.stones += 20 * q; e.shuang += q * 15;
        if (q >= 4) { e.buffs.artifact = 20; e.atk += q * 2; }
        if (e.ws) send(e.ws, 'loot', { q, exp: 40 * q });
        this.evoCheck(e);
      }
    }
    for (let i = this.orbs.length - 1; i >= 0; i--) {
      const o = this.orbs[i];
      if (dst(e, o) < 50) { this.orbs.splice(i, 1); e.stones += o.v; this.addExp(e, 20); }
    }
  }
  startPossess(g, t) {
    if (!g.ghost || g.duel || !t || t.dead || t.kind === 'boss') return;
    const lim = this.has(g, 'ghost') ? 0.65 : 0.35;
    if (t.hp / t.mhp > lim || dst(g, t) > 140) return;
    g.duel = { tgt: t.id, t: 3, my: 0, their: 0, rate: 3 + t.lv * 0.3 };
    if (t.ws) send(t.ws, 'defend', { from: g.name });
    if (g.ws) send(g.ws, 'duel', { target: t.name });
  }
  endPossess(g) {
    const d = g.duel; g.duel = null;
    const t = this.ents.get(d.tgt);
    if (!t || t.dead) return;
    if (d.my > d.their) {
      const oldName = t.name, lv = t.lv, x = t.x, y = t.y, st = t.stones;
      g.ghost = false; g.dead = false; g.ghostT = 0; g.x = x; g.y = y;
      g.lv = Math.max(g.lv, lv); g.name = (g.prof ? g.prof.name : g.name) + '·夺舍' + oldName;
      g.possN++; g.shuang += 350; g.stones += st; g.stacks += (t.stacks / 2) | 0;
      this.calc(g); g.hp = g.mhp * 0.65; g.inv = 1; g.story.push('夺舍' + oldName);
      t.hp = 0; this.kill(g, t);
      this.banner('【' + g.name + '】夺舍成功！从今天起，' + oldName + ' 的身体归你了！', 'possess');
      if (g.ws) send(g.ws, 'possWin', { name: oldName });
      this.evoCheck(g);
    } else {
      g.ghostT = Math.min(g.ghostT, 5);
      if (g.ws) send(g.ws, 'possLose', {});
    }
  }
  respawn(e, mode) {
    if (!e.ghost) return;
    e.ghost = false; e.dead = false; e.ghostT = 0; e.duel = null;
    if (mode === 'ghost') { e.ghostMode = true; e.lv = Math.max(1, e.lv - 1); }
    else { e.lv = Math.max(1, e.lv - 2); e.stones = Math.floor(e.stones * 0.7); }
    const a = rnd(0, 6.283);
    e.x = clamp(this.zone.x + Math.cos(a) * (this.zone.r - 120), 60, WORLD - 60);
    e.y = clamp(this.zone.y + Math.sin(a) * (this.zone.r - 120), 60, WORLD - 60);
    this.calc(e); e.hp = e.mhp; e.inv = 2; e.shuang += 50;
    if (e.prof) { e.prof.deaths++; e.prof.debt = (e.prof.debt || 0) + 1; }
    this.log(e.name + (mode === 'ghost' ? ' 转修鬼道归来' : ' 地府投胎归来'));
  }
  bot(e, dt) {
    if (e.kind === 'boss') {
      const t = this.near(e, 700)[0];
      if (t) { const d = dst(e, t) || 1; e.vx = (t.x - e.x) / d * e.spd; e.vy = (t.y - e.y) / d * e.spd; if (d < 120 && e.atkCd <= 0) { e.atkCd = 1.2; this.damage(e, t, e.atk * 1.5); } }
      return;
    }
    if (e.ghost) {
      const ts = [...this.ents.values()].filter(t => !t.dead && !t.ghost && t.kind !== 'boss' && t.hp / t.mhp < 0.4).sort((a, b) => dst(e, a) - dst(e, b));
      const t = ts[0];
      if (t) { const d = dst(e, t) || 1; e.vx = (t.x - e.x) / d * e.spd; e.vy = (t.y - e.y) / d * e.spd; if (d < 120 && !e.duel && Math.random() < 0.03) this.startPossess(e, t); }
      return;
    }
    if (!e.ai) e.ai = { wander: { x: MID, y: MID }, taunt: 20, skill: 6 };
    e.ai.taunt -= dt; e.ai.skill -= dt;
    if (e.ai.taunt <= 0) { e.ai.taunt = rnd(15, 45); if (Math.random() < 0.4) this.taunt(e); }
    const es = this.near(e, 640);
    const t = es.find(x => x.hp / x.mhp < 0.3) || es[0];
    let mx = 0, my = 0;
    if (e.hp / e.mhp < 0.25 && t) { mx = e.x - t.x; my = e.y - t.y; }
    else if (t) {
      mx = t.x - e.x; my = t.y - e.y;
      if (dst(e, t) < 520) this.shoot(e);
      if (e.ai.skill <= 0 && dst(e, t) < 400) { e.ai.skill = rnd(5, 12); this.ult(e); }
    } else {
      let best = null, bd = 1e9;
      for (const l of this.loot) { const d = dst(e, l); if (d < bd) { bd = d; best = l; } }
      if (best && bd < 800) { mx = best.x - e.x; my = best.y - e.y; }
      else {
        if (dst(e, e.ai.wander) < 80) e.ai.wander = { x: rnd(this.zone.x - this.zone.r, this.zone.x + this.zone.r), y: rnd(this.zone.y - this.zone.r, this.zone.y + this.zone.r) };
        mx = e.ai.wander.x - e.x; my = e.ai.wander.y - e.y;
      }
    }
    const l = Math.hypot(mx, my) || 1; e.vx = mx / l * e.spd; e.vy = my / l * e.spd;
  }
  update(dt) {
    if (this.phase === 'settle') { this.settleT -= dt; if (this.settleT <= 0) this.reset(); return; }
    this.t += dt;
    const act = this.t < 120 ? 1 : this.t < 240 ? 2 : 3;
    if (act !== this.act) {
      this.act = act; this.zone.r = [1180, 820, 480][act - 1];
      this.dropLoot(25); this.spawnBoss();
      this.banner(['第一幕：废物入秘境，众人皆可欺', '第二幕：天骄汇聚，机缘只有一份', '第三幕：天命决赛，今日必出仙帝'][act - 1], 'act');
    }
    if (this.t >= MATCH) { this.settle(); return; }
    for (const e of [...this.ents.values()]) {
      if (e.duel) { e.duel.t -= dt; if (e.kind !== 'p') e.duel.their += e.duel.rate * dt; if (e.duel.t <= 0) this.endPossess(e); continue; }
      if (e.kind === 'boss') { this.bot(e, dt); e.x += e.vx * dt; e.y += e.vy * dt; e.atkCd -= dt; continue; }
      if (e.ghost) {
        e.ghostT -= dt;
        if (e.kind === 'p' && e.input) { e.x += e.input.mx * e.spd * 1.2 * dt; e.y += e.input.my * e.spd * 1.2 * dt; }
        else { this.bot(e, dt); e.x += e.vx * dt; e.y += e.vy * dt; }
        e.x = clamp(e.x, 40, WORLD - 40); e.y = clamp(e.y, 40, WORLD - 40);
        if (e.ghostT <= 0) this.respawn(e, 'rebirth');
        continue;
      }
      if (e.dead) continue;
      if (e.kind === 'p') {
        const i = e.input, slow = e.buffs.slow ? 0.45 : 1, sp = e.buffs.speed ? 1.4 : 1;
        if (e.dashT > 0) e.dashT -= dt; else { e.vx = i.mx * e.spd * slow * sp; e.vy = i.my * e.spd * slow * sp; }
        if (i.atk) this.shoot(e);
        if (i.ult) { this.ult(e); i.ult = false; }
        if (i.dash) { this.dash(e); i.dash = false; }
      } else this.bot(e, dt);
      e.x = clamp(e.x + e.vx * dt, 40, WORLD - 40);
      e.y = clamp(e.y + e.vy * dt, 40, WORLD - 40);
      if (dst(e, this.zone) > this.zone.r) this.damage(null, e, 12 + this.act * 8, 'zone');
      e.atkCd -= dt; e.ultCd -= dt; e.dashCd -= dt; e.inv -= dt; e.chan -= dt;
      e.en = clamp(e.en + 10 * dt, 0, 100);
      for (const k in e.buffs) { if (typeof e.buffs[k] === 'number') { e.buffs[k] -= dt; if (e.buffs[k] <= 0) delete e.buffs[k]; } }
      if (this.has(e, 'growth') && Math.random() < dt * 0.5) this.addExp(e, 5);
      if (this.has(e, 'turtle')) { e.turt += dt; if (e.turt > 3) { e.shield += 6; e.turt = 0; } }
      if (this.has(e, 'barrage')) e.shield += dt * 4;
      if (this.has(e, 'share')) e.shield += this.near(e, 500).length * dt * 2;
      if (this.has(e, 'minion')) { e.minT -= dt; if (e.minT <= 0) { e.minT = 25; this.minion(e); } }
      if (this.has(e, 'loading') && this.t > 120 && !e.evolved) {
        e.evolved = true; e.p2 = 'lowhp'; this.calc(e); e.hp = e.mhp; e.story.push('系统加载完成');
        this.banner(e.name + ' 系统加载完成！补偿：万年修为！', 'evolve');
        if (e.ws) send(e.ws, 'evolve', { name: '加载完成' });
      }
      if (e.kind === 'minion') { e.life -= dt; if (e.life <= 0) this.ents.delete(e.id); }
      this.pickup(e); this.evoCheck(e);
    }
    for (let i = this.bullets.length - 1; i >= 0; i--) {
      const b = this.bullets[i]; b.life -= dt; b.x += b.vx * dt; b.y += b.vy * dt;
      if (b.life <= 0) { this.bullets.splice(i, 1); continue; }
      const o = this.ents.get(b.o); if (!o) { this.bullets.splice(i, 1); continue; }
      for (const t of this.ents.values()) {
        if (t.id === b.o || t.dead || (t.ghost && !t.ghostMode)) continue;
        if (t.kind === 'minion' && t.owner === b.o) continue;
        if (o.kind === 'minion' && t.id === o.owner) continue;
        if (dst(b, t) < t.r + 6) { this.damage(o, t, b.d); this.bullets.splice(i, 1); break; }
      }
    }
    for (let i = this.traps.length - 1; i >= 0; i--) {
      const tr = this.traps[i]; tr.life -= dt;
      if (tr.life <= 0) { this.traps.splice(i, 1); continue; }
      const o = this.ents.get(tr.o); if (!o) continue;
      for (const t of this.ents.values()) {
        if (t.id === tr.o || t.dead || t.kind === 'boss') continue;
        if (dst(t, tr) < 50) { this.damage(o, t, tr.d, 'trap'); this.traps.splice(i, 1); break; }
      }
    }
    if (Math.random() < dt * 0.35) this.dropLoot(1);
  }
  settle() {
    this.phase = 'settle'; this.settleT = 20;
    const ps = [...this.ents.values()].filter(e => e.kind === 'p').sort((a, b) => b.shuang - a.shuang);
    const board = ps.map(e => ({ name: e.name, shuang: e.shuang, kills: e.kills, poss: e.possN, evolved: e.evolved, sys: e.sys.name }));
    ps.forEach((e, idx) => {
      const p = e.prof; if (!p) return;
      p.matches++; p.kills += e.kills; p.poss += e.possN; p.stones += e.stones;
      const gain = Math.floor(e.shuang * 0.8 + e.kills * 50);
      p.exp += gain; p.fame += Math.floor(e.shuang * 0.2); p.luck += Math.floor(e.lootN / 5);
      if (idx === 0) p.wins++;
      const ch = [];
      ch.push(e.sys.tier >= 3 ? '第一回：' + e.sys.name + '被判狗屎，众人皆笑' : '第一回：' + e.name + '携' + e.sys.name + '入东荒');
      e.story.slice(0, 4).forEach((s, i) => ch.push('第' + (i + 2) + '回：' + s));
      if (e.story.length === 0) ch.push('第二回：秘境拾荒，苟全性命');
      ch.push('终回：爽值' + e.shuang + '，击杀' + e.kills + '，夺舍' + e.possN);
      p.chronicle.push.apply(p.chronicle, ch.slice(0, 3));
      if (p.chronicle.length > 60) p.chronicle = p.chronicle.slice(-60);
      send(e.ws, 'settle', { rank: idx + 1, board, story: ch, stones: e.stones, gain });
    });
    save();
    this.banner('本集终结，万界剧本已生成，20秒后开启下一集', 'settle');
  }
  snap(ws) {
    const e = this.ents.get(ws.pid); if (!e) return null;
    const ents = [];
    for (const t of this.ents.values()) {
      if (t.id !== e.id && dst(e, t) > VIEW) continue;
      ents.push({ id: t.id, k: t.kind, n: t.name, x: t.x | 0, y: t.y | 0, r: t.r, hp: Math.max(0, t.hp | 0), mhp: t.mhp, lv: t.lv, rm: realm(t.lv), s: t.sys.name, tr: t.sys.tier, dead: t.dead, gh: t.ghost, ev: t.evolved, sh: t.shield | 0, w: t.wanted });
    }
    const top = [...this.ents.values()].filter(t => t.kind === 'p' || t.kind === 'bot').sort((a, b) => b.shuang - a.shuang).slice(0, 8).map(t => ({ n: t.name, s: t.shuang, k: t.kills }));
    return {
      t: this.t, left: Math.max(0, MATCH - this.t), act: this.act, zone: this.zone, world: WORLD,
      alive: [...this.ents.values()].filter(t => !t.dead && t.kind !== 'boss').length,
      you: { id: e.id, x: e.x, y: e.y, hp: e.hp, mhp: e.mhp, en: e.en, shuang: e.shuang, lv: e.lv, rm: realm(e.lv), kills: e.kills, stones: e.stones, ghost: e.ghost, ghostT: e.ghostT, ev: e.evolved, ultCd: Math.max(0, e.ultCd), sys: e.sys, duel: e.duel ? { t: e.duel.t, my: e.duel.my, their: e.duel.their } : null },
      ents, loot: this.loot.filter(l => dst(e, l) < VIEW), orbs: this.orbs.filter(o => dst(e, o) < VIEW),
      bullets: this.bullets.filter(b => dst(e, b) < VIEW).map(b => ({ x: b.x, y: b.y })),
      top, feed: this.feed.slice(-7)
    };
  }
}
const room = new Room();
setInterval(() => {
  room.update(TICK / 1000);
  for (const ws of clients) if (ws.inMatch && ws.pid) { const s = room.snap(ws); if (s) send(ws, 'state', s); }
}, TICK);

/* ---------------- 消息 ---------------- */
function handle(ws, m) {
  const p = ws.uid ? profiles.get(ws.uid) : null;
  switch (m.type) {
    case 'hello': {
      let prof = m.uid && profiles.get(m.uid);
      if (!prof) { const id = crypto.randomBytes(10).toString('hex'); prof = newProfile(id, m.name); profiles.set(id, prof); }
      if (m.name) prof.name = String(m.name).slice(0, 12);
      attachProfile(ws, prof);
      break;
    }
    case 'register': {
      if (ws.inMatch) { send(ws, 'authErr', { msg: '对局中不能操作账号' }); break; }
      const un = String(m.username || '').trim();
      const pw = String(m.password || '');
      if (!UNAME_RE.test(un)) { send(ws, 'authErr', { msg: '用户名需 3-16 位（字母/数字/下划线/中文）' }); break; }
      if (pw.length < 6) { send(ws, 'authErr', { msg: '密码至少 6 位' }); break; }
      if (users.has(un)) { send(ws, 'authErr', { msg: '用户名已被注册' }); break; }
      if (!p) { send(ws, 'authErr', { msg: '请先进入游戏再绑定账号' }); break; }
      const bound = usernameOfUid(p.uid);
      if (bound) { send(ws, 'authErr', { msg: '当前号已绑定账号：' + bound }); break; }
      const salt = crypto.randomBytes(16).toString('hex');
      users.set(un, { username: un, uid: p.uid, salt, hash: hashPw(pw, salt).toString('hex'), createdAt: new Date().toISOString() });
      saveUsers();
      attachProfile(ws, p);
      send(ws, 'authOk', { username: un, msg: '注册成功，当前号已绑定' });
      break;
    }
    case 'login': {
      if (ws.inMatch) { send(ws, 'authErr', { msg: '对局中不能切换账号' }); break; }
      const un = String(m.username || '').trim();
      const pw = String(m.password || '');
      const u = users.get(un);
      if (!u) { hashPw(pw, '00000000000000000000000000000000'); send(ws, 'authErr', { msg: '账号或密码不对' }); break; }
      if (!checkPw(pw, u)) { send(ws, 'authErr', { msg: '账号或密码不对' }); break; }
      const prof = profiles.get(u.uid);
      if (!prof) { send(ws, 'authErr', { msg: '账号或密码不对' }); break; }
      attachProfile(ws, prof);
      send(ws, 'authOk', { username: un, msg: '登录成功' });
      break;
    }
    case 'roll': {
      if (!p) return;
      if (p.systemId && !m.force) { send(ws, 'rolled', { system: sysById(p.systemId) }); return; }
      const s = rollSystem(); p.systemId = s.id; save();
      send(ws, 'rolled', { system: s }); send(ws, 'profile', { profile: pub(p) });
      break;
    }
    case 'cave': {
      if (!p) return;
      if (m.a === 'train' && p.stones >= 100) { p.stones -= 100; p.exp += 200 + p.perm * 80; }
      if (m.a === 'break' && p.exp >= need(p)) {
        p.exp -= need(p); p.perm++;
        room.banner(p.name + ' 于私域突破至 ' + realm(p.perm + 1) + '！', 'break');
      }
      if (m.a === 'sign') { const d = new Date().toDateString(); if (p.lastSign !== d) { p.lastSign = d; p.stones += 300; p.luck += 3; p.exp += 150; } }
      send(ws, 'profile', { profile: pub(p) });
      break;
    }
    case 'enter': {
      if (!p) return;
      if (!p.systemId) p.systemId = rollSystem().id;
      if (ws.inMatch) return;
      if (room.phase === 'settle') room.reset();
      room.addPlayer(ws); room.fillBots();
      break;
    }
    case 'leave': {
      const e = room.ents.get(ws.pid);
      if (e && e.prof) { e.prof.stones += e.stones; e.prof.exp += Math.floor(e.shuang * 0.3); }
      if (ws.pid) room.ents.delete(ws.pid);
      ws.inMatch = false; ws.pid = null; room.fillBots();
      send(ws, 'left', { profile: p ? pub(p) : null });
      break;
    }
    case 'input': {
      const e = room.ents.get(ws.pid); if (!e || !e.input) return;
      e.input.mx = clamp(+m.mx || 0, -1, 1); e.input.my = clamp(+m.my || 0, -1, 1);
      e.input.ax = clamp(+m.ax || 0, -1, 1); e.input.ay = clamp(+m.ay || 0, -1, 1);
      e.input.atk = !!m.atk; if (m.ult) e.input.ult = true; if (m.dash) e.input.dash = true;
      break;
    }
    case 'taunt': { const e = room.ents.get(ws.pid); if (e) room.taunt(e); break; }
    case 'possess': { const e = room.ents.get(ws.pid); if (e && e.ghost) room.startPossess(e, room.ents.get(m.target)); break; }
    case 'tap': {
      const e = room.ents.get(ws.pid); if (!e) return;
      if (e.duel) e.duel.my += 1;
      for (const t of room.ents.values()) if (t.duel && t.duel.tgt === e.id) t.duel.their += 1;
      break;
    }
    case 'respawn': { const e = room.ents.get(ws.pid); if (e) room.respawn(e, m.mode); break; }
    case 'burn': { const e = room.ents.get(ws.pid); if (e && e.shuang >= 200) { e.shuang -= 200; room.addExp(e, 200 + e.lv * 50); room.log(e.name + ' 燃烧爽值，临时突破！'); } break; }
    case 'chat': {
      const text = String(m.text || '').slice(0, 30); if (!text) return;
      const e = room.ents.get(ws.pid);
      if (e && e.ghost) {
        const a = [...room.ents.values()].filter(t => !t.dead && t.kind !== 'boss').sort((x, y) => y.shuang - x.shuang)[0];
        if (a) { a.shield += 20; a.shuang += 10; }
      }
      bcast('chat', { from: e ? e.name : '围观群众', text, kind: 'dm' });
      break;
    }
  }
}

/* ---------------- HTTP + WS ---------------- */
const server = http.createServer((req, res) => {
  const u = req.url.split('?')[0];
  if (u === '/' || u === '/index.html') { res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }); return res.end(CLIENT); }
  if (u === '/health') { res.writeHead(200); return res.end('ok'); }
  res.writeHead(404); res.end('404');
});
const wss = new WebSocket.Server({ server });
wss.on('connection', ws => {
  ws.uid = null; ws.pid = null; ws.inMatch = false;
  ws.on('message', r => { let m; try { m = JSON.parse(r); } catch (e) { return; } handle(ws, m); });
  ws.on('close', () => {
    if (ws.pid) { const e = room.ents.get(ws.pid); if (e && e.prof) { e.prof.stones += e.stones; } room.ents.delete(ws.pid); room.fillBots(); }
    if (ws.uid && profiles.has(ws.uid)) profiles.get(ws.uid).lastSeen = now();
    clients.delete(ws);
  });
});
server.listen(PORT, () => {
  const os = require('os'); const ifs = os.networkInterfaces();
  console.log('====================================');
  console.log(' 万界剧本 已启动  系统数: ' + SYSTEMS.length);
  console.log(' 电脑: http://localhost:' + PORT);
  for (const k in ifs) for (const a of ifs[k]) if (a.family === 'IPv4' && !a.internal) console.log(' 手机: http://' + a.address + ':' + PORT);
  console.log('====================================');
});

/* ============================================================
   客户端（内嵌，无需 public 目录）
   ============================================================ */
const CLIENT = `<!DOCTYPE html><html lang="zh-CN"><head>
<meta charset="utf-8"/>
<meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no,viewport-fit=cover"/>
<title>万界剧本 · 开局一个系统</title>
<style>
*{box-sizing:border-box;-webkit-tap-highlight-color:transparent}
html,body{margin:0;height:100%;overflow:hidden;background:#05060c;color:#e8e8f0;font-family:system-ui,-apple-system,"PingFang SC","Microsoft YaHei",sans-serif;touch-action:none}
#c{position:fixed;inset:0;width:100vw;height:100vh;display:block;background:radial-gradient(circle at center,#101425,#05060c 80%)}
.hide{display:none!important}
.scr{position:fixed;inset:0;display:none;align-items:center;justify-content:center;background:rgba(3,4,10,.9);z-index:50;padding:14px;overflow:auto}
.scr.on{display:flex}
.pnl{width:min(560px,94vw);max-height:92vh;overflow:auto;background:linear-gradient(160deg,#151a2e,#0b0e1a);border:1px solid #2c3554;border-radius:16px;padding:20px;box-shadow:0 0 60px rgba(80,120,255,.25)}
.pnl.dark{background:linear-gradient(160deg,#1a0f1f,#0b0e1a);border-color:#542c4a}
h1{margin:0 0 6px;font-size:32px;background:linear-gradient(90deg,#ffd76a,#ff6a9f,#6ad1ff);-webkit-background-clip:text;color:transparent}
h2{margin-top:0}
.sub{color:#9aa3c0;font-size:13px}
.tip{font-size:12px;color:#7e88a8;line-height:1.7}
input{width:100%;padding:12px;margin:8px 0;border-radius:10px;border:1px solid #333c60;background:#0b0f1e;color:#fff;font-size:16px}
button{border:none;border-radius:10px;padding:12px 14px;font-size:15px;color:#fff;background:#2a3358;cursor:pointer}
button.p{background:linear-gradient(90deg,#ff5f8f,#ff9d5f);font-weight:bold}
button.g{background:transparent;border:1px solid #4a5680}
button.m{padding:6px 10px;font-size:12px}
button.huge{width:100%;padding:24px;font-size:28px}
.row{display:flex;gap:8px;flex-wrap:wrap;margin:10px 0}
.row button{flex:1;min-width:110px}
.card{margin:10px 0;padding:12px;border-radius:12px;background:#0d1122;border:1px solid #394368;line-height:1.7;font-size:14px}
.t0{border-color:#ffd76a;box-shadow:0 0 24px rgba(255,215,106,.4)}.t1{border-color:#ff7ab8}.t2{border-color:#6ad1ff}.t3{border-color:#8f9bbd}.t4{border-color:#6f7a55}
.info{font-size:14px;line-height:1.8;color:#c6cde6}
.chr{margin-top:10px;font-size:13px;line-height:1.9;color:#ffd76a;max-height:170px;overflow:auto}
#hud{position:fixed;inset:0;pointer-events:none;z-index:20}
#top{position:absolute;top:6px;left:6px;right:6px;display:flex;gap:10px;align-items:center;font-size:13px;background:rgba(5,7,16,.6);padding:6px 10px;border-radius:10px;pointer-events:auto}
#lb{position:absolute;top:50px;left:6px;width:186px;background:rgba(5,7,16,.6);padding:8px;border-radius:10px;font-size:12px;pointer-events:auto}
#rb{position:absolute;top:50px;right:6px;width:170px;background:rgba(5,7,16,.6);padding:8px;border-radius:10px;font-size:11px}
.bar{position:relative;height:14px;background:#222a44;border-radius:7px;overflow:hidden;margin:4px 0}
.bar>div{height:100%;width:100%;background:linear-gradient(90deg,#ff4d6d,#ff9d5f)}
.bar.en>div{background:linear-gradient(90deg,#4dc3ff,#7a5fff)}
.bar.rd>div{background:#ff4d6d}
.bar span{position:absolute;inset:0;text-align:center;font-size:10px;line-height:14px}
.rt{color:#ffd76a;margin-bottom:4px}
#feed{margin-top:8px;color:#9aa3c0;line-height:1.5}
#ctl{position:absolute;left:0;right:0;bottom:0;height:200px;pointer-events:none}
#stk{position:absolute;left:22px;bottom:22px;width:128px;height:128px;border-radius:50%;background:rgba(255,255,255,.06);border:1px solid rgba(255,255,255,.15);pointer-events:auto}
#sti{position:absolute;left:39px;top:39px;width:50px;height:50px;border-radius:50%;background:rgba(255,255,255,.25)}
#btns{position:absolute;right:16px;bottom:16px;width:190px;height:170px;pointer-events:auto}
.cb{position:absolute;border-radius:50%;width:64px;height:64px;font-size:13px;background:rgba(40,50,90,.85);border:1px solid rgba(255,255,255,.2)}
.cb.atk{right:0;bottom:28px;width:86px;height:86px;background:rgba(255,80,110,.85)}
.cb.ult{right:92px;bottom:62px;background:rgba(255,160,60,.9)}
#bDash{right:84px;bottom:0}
#bTaunt{right:154px;bottom:24px;width:52px;height:52px;font-size:11px}
#chat{position:absolute;left:6px;bottom:168px;width:210px;display:flex;gap:4px;pointer-events:auto}
#chat input{margin:0;padding:8px;font-size:12px}
#chat button{padding:8px}
#ban{position:fixed;top:20%;left:0;right:0;text-align:center;pointer-events:none;z-index:60}
.bi{display:inline-block;margin:4px auto;padding:10px 20px;border-radius:12px;font-size:17px;font-weight:bold;background:rgba(0,0,0,.72);border:1px solid #ffd76a;color:#ffd76a;animation:pp 3.6s forwards}
.bi.evolve,.bi.possess,.bi.wangzha{font-size:21px;color:#ff6a9f;border-color:#ff6a9f;box-shadow:0 0 40px rgba(255,106,159,.6)}
@keyframes pp{0%{transform:scale(.6);opacity:0}12%{transform:scale(1.08);opacity:1}80%{opacity:1}100%{opacity:0;transform:translateY(-20px)}}
#dm{position:fixed;inset:0;pointer-events:none;z-index:40;overflow:hidden}
.d{position:absolute;white-space:nowrap;font-size:15px;color:#fff;text-shadow:0 0 6px #000;animation:fl 7s linear forwards}
.d.taunt{color:#ff6a9f;font-weight:bold}
@keyframes fl{from{transform:translateX(100vw)}to{transform:translateX(-120%)}}
#tst{position:fixed;bottom:42%;left:0;right:0;text-align:center;pointer-events:none;z-index:60}
.ti{display:inline-block;padding:8px 18px;background:rgba(0,0,0,.72);border-radius:10px;color:#6ad1ff;animation:pp 2s forwards}
#pt{display:flex;flex-direction:column;gap:6px;margin:10px 0}
#pt button{text-align:left;background:#3a1f3a}
@media(max-width:720px){#rb{width:126px;font-size:10px}#lb{width:148px}#chat{width:158px}.bi{font-size:14px}}
</style></head><body>
<canvas id="c"></canvas><div id="dm"></div><div id="ban"></div><div id="tst"></div>

<section id="sLogin" class="scr on"><div class="pnl">
<h1>万界剧本</h1><p class="sub">开局一个系统 · 手机电脑同服乱斗 · 120种系统</p>
<input id="nm" maxlength="12" placeholder="输入道号，例如：林凡"/>
<button id="bLogin" class="p" style="width:100%">投胎入界</button>
<div id="acctBox" style="margin-top:14px;border-top:1px solid #4a3a5a;padding-top:10px">
<div class="sub">账号（可选：绑定后换设备也能用账号密码找回存档）</div>
<div id="acctState" class="sub" style="color:#6ad1ff">游客（未绑定账号）</div>
<input id="au" maxlength="16" placeholder="用户名（3-16位）"/>
<input id="ap" type="password" maxlength="64" placeholder="密码（至少6位）"/>
<div class="row"><button id="bAcctLogin" class="p">登录</button><button id="bAcctReg" class="g">注册并绑定当前号</button></div>
<button id="bAcctOut" class="g hide" style="width:100%;margin-top:6px">退出登录</button>
</div>
<div id="rollBox" class="hide"><div class="sub" style="margin-top:12px">天道已为你绑定系统：</div><div id="rollRes"></div>
<button id="bEnter" class="p" style="width:100%">进入万界乱斗</button>
<button id="bCave" class="g" style="width:100%;margin-top:8px">先回私域成长</button></div>
<p class="tip">电脑：WASD移动 / 鼠标瞄准 / 左键攻击 / Q大招 / 空格闪避 / T嘲讽 / E夺舍 / B燃烧爽值<br/>手机：左摇杆移动，右侧按钮攻击、大招、闪避</p>
</div></section>

<section id="sCave" class="scr"><div class="pnl">
<h2>本命洞天 · 私域</h2><div id="ci" class="info"></div>
<div class="row"><button id="bSign" class="p">今日签到</button><button id="bTrain" class="p">闭关修炼</button><button id="bBreak" class="p">突破境界</button></div>
<div class="row"><button id="bCaveEnter" class="p">进入乱斗</button><button id="bReroll" class="g">重抽系统</button></div>
<div id="cs"></div><div id="cc" class="chr"></div>
</div></section>

<section id="hud" class="hide">
<div id="top"><span id="act">第一幕</span><span id="tm">06:00</span><span id="al">存活40</span><button id="bLeave" class="m">回私域</button></div>
<div id="lb"><div id="pn"></div><div id="rm"></div><div class="bar"><div id="hpf"></div><span id="hpt"></span></div><div class="bar en"><div id="enf"></div></div><div id="sv"></div><div id="sy" style="margin:4px 0"></div><button id="bBurn" class="m">燃烧爽值突破(B)</button></div>
<div id="rb"><div class="rt">天骄榜</div><div id="rk"></div><div id="feed"></div></div>
<div id="ctl"><div id="stk"><div id="sti"></div></div><div id="btns">
<button id="bTaunt" class="cb">嘲讽</button><button id="bDash" class="cb">闪避</button><button id="bUlt" class="cb ult">大招</button><button id="bAtk" class="cb atk">攻击</button>
</div></div>
<div id="chat"><input id="cin" maxlength="30" placeholder="发弹幕，给主角护盾"/><button id="bChat">发</button></div>
</section>

<section id="sDead" class="scr"><div class="pnl dark">
<h2>你已陨落</h2><p id="di" class="sub"></p><p class="sub">魂游状态：靠近残血目标，夺舍重生！</p>
<div id="pt"></div><div class="row"><button id="bReb" class="p">地府投胎</button><button id="bGho" class="g">转修鬼道</button></div>
</div></section>

<section id="sDuel" class="scr"><div class="pnl dark">
<h2 id="dt">意志对抗</h2><p class="sub">疯狂点击，抢夺肉身！</p>
<div><span class="sub">你</span><div class="bar"><div id="dmy"></div></div></div>
<div><span class="sub">对方</span><div class="bar rd"><div id="dth"></div></div></div>
<button id="bTap" class="p huge">夺！</button>
</div></section>

<section id="sSet" class="scr"><div class="pnl">
<h2>本集终</h2><div id="sr" class="info"></div><h3>你的章回爽文</h3><div id="ss" class="chr"></div><div id="sw" class="info"></div>
<button id="bNext" class="p" style="width:100%">追更下一集</button><button id="bSetCave" class="g" style="width:100%;margin-top:8px">回私域消化战果</button>
</div></section>

<script>
var cv=document.getElementById('c'),cx=cv.getContext('2d');
var ws=null,uid=localStorage.getItem('wj_uid'),myName=localStorage.getItem('wj_name')||'';
var acct=localStorage.getItem('wj_username')||null;
function updAcct(){var el=$('acctState');if(!el)return;if(acct){el.textContent='已登录：'+acct;$('bAcctOut').classList.remove('hide');$('au').value=acct}else{el.textContent='游客（未绑定账号）';$('bAcctOut').classList.add('hide')}}
var S=null,prof=null,sys=null,inMatch=false,cam={x:1200,y:1200,z:1},mouse={x:0,y:0,down:false,on:false},keys={},inp={atk:false,ult:false,dash:false},sv={x:0,y:0},parts=[];
function $(i){return document.getElementById(i)}
function show(i){var a=document.querySelectorAll('.scr');for(var k=0;k<a.length;k++)a[k].classList.remove('on');if(i)$(i).classList.add('on')}
function toast(t){var d=document.createElement('div');d.className='ti';d.textContent=t;$('tst').appendChild(d);setTimeout(function(){d.remove()},2000)}
function ban(m){var d=document.createElement('div');d.className='bi '+(m.type||'');d.textContent=m.text;$('ban').appendChild(d);setTimeout(function(){d.remove()},3600)}
function dm(f,t,k){var d=document.createElement('div');d.className='d '+(k||'');d.textContent=f+'：'+t;d.style.top=(8+Math.random()*62)+'%';$('dm').appendChild(d);setTimeout(function(){d.remove()},7000)}
function rz(){cv.width=innerWidth*devicePixelRatio;cv.height=innerHeight*devicePixelRatio;cx.setTransform(devicePixelRatio,0,0,devicePixelRatio,0,0)}
addEventListener('resize',rz);rz();
function send(o){if(ws&&ws.readyState===1)ws.send(JSON.stringify(o))}
function conn(){var pr=location.protocol==='https:'?'wss':'ws';ws=new WebSocket(pr+'://'+location.host);
ws.onopen=function(){send({type:'hello',uid:uid,name:myName})};
ws.onmessage=function(e){hd(JSON.parse(e.data))};
ws.onclose=function(){toast('连接断开，3秒后重连');setTimeout(conn,3000)}}
function card(s){if(!s)return '';return '<div class="card t'+s.tier+'"><b>【'+s.name+'】</b> '+s.tierName+'<br/>流派：'+s.school+' 大招：'+s.ult+'<br/>代价：'+s.cost+'<br/>隐藏进化：<b>'+s.evoName+'</b><br/><span style="color:#9aa3c0">'+s.evoDesc+'</span></div>'}
function cave(){if(!prof)return;
$('ci').innerHTML='道号：<b>'+prof.name+'</b><br/>私域境界：'+prof.realm+'<br/>修为：'+prof.exp+' / '+prof.need+'<br/>灵石：'+prof.stones+' 气运：'+prof.luck+'<br/>战绩：'+prof.matches+'局 '+prof.wins+'胜 击杀'+prof.kills+' 夺舍'+prof.poss;
$('cs').innerHTML=card(sys);
$('cc').innerHTML=(prof.chronicle||[]).map(function(c){return '《'+c+'》'}).join('<br/>')}
function hd(m){switch(m.type){
case 'welcome':uid=m.uid;localStorage.setItem('wj_uid',uid);prof=m.profile;sys=m.system;myName=prof.name;$('nm').value=myName;
if(m.account){acct=m.account;localStorage.setItem('wj_username',acct)}updAcct();
if(m.offline>0)toast('离线修行获得修为 '+m.offline);
if(sys){$('rollBox').classList.remove('hide');$('rollRes').innerHTML=card(sys)}show('sLogin');break;
case 'rolled':sys=m.system;$('rollBox').classList.remove('hide');$('rollRes').innerHTML=card(sys);ban({text:'绑定系统：'+sys.name+' · '+sys.tierName,type:sys.tier===0?'wangzha':'normal'});break;
case 'profile':prof=m.profile;cave();break;
case 'authOk':acct=m.username;localStorage.setItem('wj_username',acct);updAcct();toast(m.msg||'成功');break;
case 'authErr':toast(m.msg||'操作失败');break;
case 'matchStart':inMatch=true;sys=m.system;$('hud').classList.remove('hide');show(null);break;
case 'state':S=m;hud();break;
case 'banner':ban(m);break;
case 'chat':dm(m.from,m.text,m.kind);break;
case 'hit':pt(m.x,m.y,'#ffcf6a',6);break;
case 'hurt':if(S)pt(S.you.x,S.you.y,'#ff4d6d',8);break;
case 'loot':toast('拾取宝物 品质'+m.q+' 修为+'+m.exp);break;
case 'evolve':ban({text:'系统觉醒：'+m.name+'！',type:'evolve'});break;
case 'fx':if(S)pt(m.x,m.y,m.k==='level'?'#6ad1ff':'#ff9d5f',m.k==='level'?26:36);break;
case 'dead':$('di').textContent='你被 '+m.killer+' 击杀，掉落灵石与宝物，境界受损。';$('sDead').classList.add('on');break;
case 'duel':$('dt').textContent='夺舍 '+m.target;$('sDuel').classList.add('on');break;
case 'defend':$('dt').textContent=m.from+' 正在夺舍你！';$('sDuel').classList.add('on');break;
case 'possWin':$('sDuel').classList.remove('on');$('sDead').classList.remove('on');ban({text:'夺舍成功！你接管了 '+m.name+' 的身体',type:'possess'});break;
case 'possLose':$('sDuel').classList.remove('on');toast('夺舍失败，魂力受损');break;
case 'settle':inMatch=false;$('hud').classList.add('hide');$('sDead').classList.remove('on');$('sDuel').classList.remove('on');
$('sr').innerHTML='你的排名：第 '+m.rank+' 名<br/>'+m.board.slice(0,8).map(function(b,i){return (i+1)+'. '+b.n+' 爽值'+b.s+' 击杀'+b.k+(b.evolved?' [已觉醒]':'')}).join('<br/>');
$('ss').innerHTML=m.story.map(function(c){return '《'+c+'》'}).join('<br/>');
$('sw').innerHTML='获得灵石 '+m.stones+'，私域修为 '+m.gain;show('sSet');break;
case 'left':inMatch=false;$('hud').classList.add('hide');if(m.profile)prof=m.profile;cave();show('sCave');break}}
function hud(){if(!S)return;var y=S.you;
$('act').textContent=['第一幕','第二幕','第三幕'][S.act-1];
$('tm').textContent=('0'+Math.floor(S.left/60)).slice(-2)+':'+('0'+Math.floor(S.left%60)).slice(-2);
$('al').textContent='存活 '+S.alive;
$('pn').textContent=prof?prof.name:'';
$('rm').textContent=y.rm+' 击杀'+y.kills;
$('hpf').style.width=Math.max(0,y.hp/y.mhp*100)+'%';
$('hpt').textContent=Math.max(0,Math.floor(y.hp))+'/'+y.mhp;
$('enf').style.width=y.en+'%';
$('sv').textContent='爽值 '+y.shuang+' 灵石'+y.stones;
$('sy').innerHTML=y.sys.name+(y.ev?' · 已觉醒':'')+'<br/>大招CD '+y.ultCd.toFixed(1);
$('rk').innerHTML=S.top.map(function(t,i){return (i+1)+'. '+t.n+' '+t.s}).join('<br/>');
$('feed').innerHTML=S.feed.join('<br/>');
if(y.ghost&&!y.duel){$('sDead').classList.add('on');pts()}else $('sDead').classList.remove('on');
if(y.duel){$('sDuel').classList.add('on');var tt=Math.max(1,y.duel.my+y.duel.their);$('dmy').style.width=(y.duel.my/tt*100)+'%';$('dth').style.width=(y.duel.their/tt*100)+'%'}else $('sDuel').classList.remove('on')}
function pts(){if(!S)return;var me=S.you;
var ts=S.ents.filter(function(e){return e.id!==me.id&&!e.dead&&!e.gh&&e.k!=='boss'&&e.hp/e.mhp<0.45&&Math.hypot(e.x-me.x,e.y-me.y)<300}).slice(0,5);
$('pt').innerHTML='';
if(!ts.length){$('pt').innerHTML='<div class="sub">附近没有残血目标，用摇杆移动寻找机会</div>';return}
ts.forEach(function(t){var b=document.createElement('button');b.textContent='夺舍 '+t.n+'（'+Math.floor(t.hp/t.mhp*100)+'%血）';b.onclick=function(){send({type:'possess',target:t.id})};$('pt').appendChild(b)})}
function pt(x,y,c,n){for(var i=0;i<n;i++)parts.push({x:x,y:y,vx:(Math.random()-.5)*260,vy:(Math.random()-.5)*260,l:.5+Math.random()*.4,c:c})}
function tc(t){return ['#ffd76a','#ff7ab8','#6ad1ff','#8f9bbd','#7f8f5f'][t]||'#fff'}
function near(){if(!S)return null;var me=S.you,b=null,bd=1e9;for(var i=0;i<S.ents.length;i++){var e=S.ents[i];if(e.id===me.id||e.dead||e.gh)continue;var d=Math.hypot(e.x-me.x,e.y-me.y);if(d<bd){bd=d;b=e}}return b}
function loop(){var w=innerWidth,h=innerHeight;cx.clearRect(0,0,w,h);
if(S&&inMatch){var me=S.you;cam.x+=(me.x-cam.x)*.12;cam.y+=(me.y-cam.y)*.12;cam.z=w<720?.72:.95;
cx.save();cx.translate(w/2,h/2);cx.scale(cam.z,cam.z);cx.translate(-cam.x,-cam.y);
cx.fillStyle='#080b16';cx.fillRect(0,0,S.world,S.world);
cx.strokeStyle='rgba(80,110,200,.08)';cx.lineWidth=1;
for(var i=0;i<=S.world;i+=160){cx.beginPath();cx.moveTo(i,0);cx.lineTo(i,S.world);cx.stroke();cx.beginPath();cx.moveTo(0,i);cx.lineTo(S.world,i);cx.stroke()}
cx.strokeStyle='rgba(120,160,255,.25)';cx.lineWidth=4;cx.strokeRect(0,0,S.world,S.world);
var z=S.zone;cx.save();cx.beginPath();cx.rect(0,0,S.world,S.world);cx.arc(z.x,z.y,z.r,0,6.283,true);cx.fillStyle='rgba(120,20,40,.25)';cx.fill('evenodd');cx.beginPath();cx.arc(z.x,z.y,z.r,0,6.283);cx.strokeStyle='#ff4d6d';cx.lineWidth=3;cx.stroke();cx.restore();
var cols=['#7f8f9f','#6ad1ff','#b06aff','#ff9d5f','#ffd76a'];
for(var i=0;i<S.loot.length;i++){var l=S.loot[i];cx.save();cx.translate(l.x,l.y);cx.rotate(performance.now()/600);cx.fillStyle=cols[l.q-1];cx.shadowColor=cols[l.q-1];cx.shadowBlur=l.q*5;cx.fillRect(-9,-9,18,18);cx.restore()}
cx.fillStyle='#6affd1';for(var i=0;i<S.orbs.length;i++){var o=S.orbs[i];cx.beginPath();cx.arc(o.x,o.y,6,0,6.283);cx.fill()}
cx.fillStyle='#ffcf6a';cx.shadowColor='#ff9d5f';cx.shadowBlur=10;
for(var i=0;i<S.bullets.length;i++){var b=S.bullets[i];cx.beginPath();cx.arc(b.x,b.y,5,0,6.283);cx.fill()}cx.shadowBlur=0;
for(var i=0;i<S.ents.length;i++){var e=S.ents[i];if(e.dead&&!e.gh)continue;var isMe=e.id===me.id;
cx.save();cx.translate(e.x,e.y);if(e.gh)cx.globalAlpha=.45;
var col=e.k==='boss'?'#ff4d6d':tc(e.tr);
if(e.ev){cx.beginPath();cx.arc(0,0,e.r+12,0,6.283);cx.strokeStyle='#ff6a9f';cx.lineWidth=2;cx.stroke()}
if(e.w){cx.beginPath();cx.arc(0,0,e.r+20,0,6.283);cx.strokeStyle='#ffd76a';cx.setLineDash([6,6]);cx.stroke();cx.setLineDash([])}
cx.beginPath();cx.arc(0,0,e.r,0,6.283);cx.fillStyle=isMe?'#fff':col;cx.shadowColor=col;cx.shadowBlur=isMe?24:12;cx.fill();cx.shadowBlur=0;
if(e.sh>0){cx.beginPath();cx.arc(0,0,e.r+6,0,6.283);cx.strokeStyle='#6ad1ff';cx.stroke()}
cx.fillStyle='#fff';cx.font='12px sans-serif';cx.textAlign='center';cx.fillText(e.n,0,-e.r-22);
cx.fillStyle='#9aa3c0';cx.font='10px sans-serif';cx.fillText(e.rm+' · '+e.s,0,-e.r-8);
cx.fillStyle='#222';cx.fillRect(-23,e.r+6,46,5);cx.fillStyle=e.hp/e.mhp<.3?'#ff4d6d':'#4dff88';cx.fillRect(-23,e.r+6,46*Math.max(0,e.hp/e.mhp),5);
cx.restore()}
for(var i=parts.length-1;i>=0;i--){var p=parts[i];p.l-=.016;p.x+=p.vx*.016;p.y+=p.vy*.016;if(p.l<=0){parts.splice(i,1);continue}cx.globalAlpha=Math.max(0,p.l);cx.fillStyle=p.c;cx.fillRect(p.x,p.y,3,3);cx.globalAlpha=1}
cx.restore()}
requestAnimationFrame(loop)}
requestAnimationFrame(loop);
setInterval(function(){if(!inMatch)return;
var mx=0,my=0;
if(keys['w']||keys['arrowup'])my-=1;if(keys['s']||keys['arrowdown'])my+=1;
if(keys['a']||keys['arrowleft'])mx-=1;if(keys['d']||keys['arrowright'])mx+=1;
mx+=sv.x;my+=sv.y;var l=Math.hypot(mx,my);if(l>1){mx/=l;my/=l}
var ax=1,ay=0;
if(S){var me=S.you;
if(mouse.on){var wx=cam.x+(mouse.x-innerWidth/2)/cam.z,wy=cam.y+(mouse.y-innerHeight/2)/cam.z,d=Math.hypot(wx-me.x,wy-me.y)||1;ax=(wx-me.x)/d;ay=(wy-me.y)/d}
else{var t=near();if(t){var d2=Math.hypot(t.x-me.x,t.y-me.y)||1;ax=(t.x-me.x)/d2;ay=(t.y-me.y)/d2}else if(l>.1){ax=mx;ay=my}}}
send({type:'input',mx:mx,my:my,ax:ax,ay:ay,atk:inp.atk||mouse.down,ult:inp.ult,dash:inp.dash});
inp.ult=false;inp.dash=false},50);
addEventListener('keydown',function(e){var k=e.key.toLowerCase();keys[k]=true;
if(k==='q')inp.ult=true;
if(k===' '){inp.dash=true;e.preventDefault()}
if(k==='t')send({type:'taunt'});
if(k==='b')send({type:'burn'});
if(k==='e'&&S&&S.you.ghost){var t=near();if(t)send({type:'possess',target:t.id})}});
addEventListener('keyup',function(e){keys[e.key.toLowerCase()]=false});
cv.addEventListener('mousemove',function(e){mouse.x=e.clientX;mouse.y=e.clientY;mouse.on=true});
cv.addEventListener('mousedown',function(){mouse.down=true});
addEventListener('mouseup',function(){mouse.down=false});
var stk=$('stk'),sti=$('stk');
function sm(e){var r=stk.getBoundingClientRect(),cx2=r.left+r.width/2,cy2=r.top+r.height/2,t=e.touches[0];
var dx=t.clientX-cx2,dy=t.clientY-cy2,mx2=r.width/2-20,d=Math.hypot(dx,dy);
if(d>mx2){dx=dx/d*mx2;dy=dy/d*mx2}
sti.style.left=(39+dx)+'px';sti.style.top=(39+dy)+'px';sv.x=dx/mx2;sv.y=dy/mx2}
stk.addEventListener('touchstart',function(e){sm(e);e.preventDefault()},{passive:false});
stk.addEventListener('touchmove',function(e){sm(e);e.preventDefault()},{passive:false});
stk.addEventListener('touchend',function(e){sv={x:0,y:0};sti.style.left='39px';sti.style.top='39px';e.preventDefault()},{passive:false});
function hold(id,k){var el=$(id);
el.addEventListener('touchstart',function(e){inp[k]=true;e.preventDefault()},{passive:false});
el.addEventListener('touchend',function(e){inp[k]=false;e.preventDefault()},{passive:false});
el.addEventListener('mousedown',function(){inp[k]=true});
el.addEventListener('mouseup',function(){inp[k]=false});
el.addEventListener('mouseleave',function(){inp[k]=false})}
hold('bAtk','atk');
$('bUlt').addEventListener('touchstart',function(e){inp.ult=true;e.preventDefault()},{passive:false});
$('bUlt').addEventListener('click',function(){inp.ult=true});
$('bDash').addEventListener('touchstart',function(e){inp.dash=true;e.preventDefault()},{passive:false});
$('bDash').addEventListener('click',function(){inp.dash=true});
$('bTaunt').onclick=function(){send({type:'taunt'})};
$('bBurn').onclick=function(){send({type:'burn'})};
$('bLogin').onclick=function(){myName=$('nm').value.trim()||('路人甲'+Math.floor(Math.random()*999));localStorage.setItem('wj_name',myName);
if(ws&&ws.readyState===1){send({type:'hello',uid:uid,name:myName});setTimeout(function(){send({type:'roll'})},250)}else{conn();setTimeout(function(){send({type:'roll'})},900)}};
$('bAcctLogin').onclick=function(){if(!ws||ws.readyState!==1){toast('连接中，稍候再试');return}var u=$('au').value.trim(),p=$('ap').value;if(!u||!p){toast('先填用户名和密码');return}send({type:'login',username:u,password:p});$('ap').value=''};
$('bAcctReg').onclick=function(){if(!ws||ws.readyState!==1){toast('连接中，稍候再试');return}var u=$('au').value.trim(),p=$('ap').value;if(!u||!p){toast('先填用户名和密码');return}send({type:'register',username:u,password:p});$('ap').value=''};
$('bAcctOut').onclick=function(){acct=null;localStorage.removeItem('wj_username');localStorage.removeItem('wj_uid');updAcct();toast('已退出登录，下次打开为游客；用账号登录可找回存档')};
updAcct();
$('bEnter').onclick=function(){send({type:'enter'})};
$('bCave').onclick=function(){cave();show('sCave')};
$('bCaveEnter').onclick=function(){send({type:'enter'})};
$('bReroll').onclick=function(){send({type:'roll',force:true})};
$('bSign').onclick=function(){send({type:'cave',a:'sign'})};
$('bTrain').onclick=function(){send({type:'cave',a:'train'})};
$('bBreak').onclick=function(){send({type:'cave',a:'break'})};
$('bLeave').onclick=function(){send({type:'leave'})};
$('bReb').onclick=function(){send({type:'respawn',mode:'rebirth'});$('sDead').classList.remove('on')};
$('bGho').onclick=function(){send({type:'respawn',mode:'ghost'});$('sDead').classList.remove('on')};
$('bTap').onclick=function(){send({type:'tap'})};
$('bNext').onclick=function(){show(null);send({type:'enter'})};
$('bSetCave').onclick=function(){send({type:'leave'})};
$('bChat').onclick=function(){var t=$('cin').value.trim();if(!t)return;send({type:'chat',text:t});$('cin').value=''};
$('cin').addEventListener('keydown',function(e){if(e.key==='Enter')$('bChat').click();e.stopPropagation()});
conn();
</script></body></html>`;
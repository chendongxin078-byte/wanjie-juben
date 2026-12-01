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
const WORLD = 2400, MID = 1200, MATCH = 360, TICK = 50, MAXENT = 40, MAXTOTAL = 60, VIEW = 900;
const DIRCYCLE = +(process.env.WJ_DIR_CYCLE || 90); // 导演情绪循环总时长(秒),三段均分
const NARR = { 1: ['他攥紧了拳头', '众人等着看笑话', '这口气，他记下了', '莫欺少年穷'], 2: ['然而——', '转机，往往就在下一刻', '他悄悄握紧了那件宝物'], 3: ['三十年河东，三十年河西', '现在，轮到他们后悔了', '他一步步走回那人面前']};
const LOSER_LINES = ['不可能……我怎么会输给你！', '你……你给我等着！', '是我看走了眼……', '今日之辱，来日必报！'];
const SHOUT_FACE = ['【全服】{k} 当众打脸 {v}，围观群众直呼活该！', '【全服】{v} 刚才还嘲讽 {k}，现在跪了！全场沸腾！'];
const SHOUT_LOW = ['【全服】{k} 残血反杀 {v}，众人倒吸凉气！', '【全服】命悬一线！{k} 残血带走 {v}，这波是绝境逢生！'];
const SHOUT_REV = ['【全服】深藏不露！{k} 以低档系统反杀 {v}，全场傻眼！', '【全服】扮猪吃老虎！{k} 一直在装，{v} 成了笑话！'];
const SHOUT_EVO = ['【全服】废物 {k} 觉醒了！全场傻眼！', '【全服】{k} 的狗屎系统进化了！这剧本谁写的？'];
const ELXN = { py: '培元丹', xs: '洗髓丹', jj: '境界丹'};
const OMENS = {
thunder: { name: '天雷滚滚', dur: 30, short: '天雷！', shout: '【异象】天雷滚滚！天劫将至，全图戒备——被劈中算你倒霉！'},
bloodmoon: { name: '血月当空', dur: 45, short: '血月！', shout: '【异象】血月当空！全图杀气暴涨（伤害+15%），杀戮开始！'},
tide: { name: '灵气潮汐', dur: 40, short: '灵气潮汐！', shout: '【异象】灵气潮汐！全图灵气点暴增，抢到就是赚到！'},
chestrain: { name: '宝箱雨', dur: 32, short: '宝箱雨！', shout: '【异象】天降宝箱雨！秘境开始撒钱了，手快有手慢无！'},
demon: { name: '妖气冲天', dur: 40, short: '妖气冲天！', shout: '【异象】妖气冲天！强化妖王提前降临，谁敢一战？'},
chosen: { name: '大道共鸣', dur: 30, short: '天选！', shout: '【异象】大道共鸣！一位天选之人已被大道选中，光柱加身！'}
};
function pick(a) { return a[ri(0, a.length - 1)]; }
const GUESTS = [
  { kind: 'merchant', name: '云游商人', line: '走过路过不要错过，我这可都是好东西！（80 灵石随机货）' },
  { kind: 'fortune', name: '算命先生', line: '观你印堂发亮，今日必有说法，来免费重抽一签？' },
  { kind: 'elder', name: '讨酒老者', line: '小友，请老夫喝一口酒（30 灵石），老夫从不白喝。' },
  { kind: 'beast', name: '迷路小兽', line: '呜……（它蹭了蹭你的裤腿，肚子咕咕叫，喂它要 20 灵石）' }
];
const GUEST_RATE = +(process.env.WJ_GUEST_RATE || 0.4);
const ENC_RATE = +(process.env.WJ_ENC_RATE || 0.25);
const FIELD_MS = +(process.env.WJ_FIELD_MS || 4 * 3600 * 1000);
function rollGuest() { const g = GUESTS[ri(0, GUESTS.length - 1)]; return { kind: g.kind, name: g.name, line: g.line }; }
const FORTUNES = [
  { key: 'face', label: '上上签 · 宜打脸', desc: '今日打脸爽值 +10%', w: 20 },
  { key: 'gou', label: '上签 · 宜苟', desc: '今日复活等待 -10%', w: 30 },
  { key: 'mid', label: '中签 · 平平无奇', desc: '今日无事发生，也是福', w: 30 },
  { key: 'down', label: '下签 · 忌浪', desc: '今日大招耗能 +5，悠着点', w: 20 }
];
function drawFortune() { let tot = 0; for (const f of FORTUNES) tot += f.w; let r = Math.random() * tot; for (const f of FORTUNES) { r -= f.w; if (r <= 0) return { key: f.key, label: f.label, desc: f.desc, date: new Date().toDateString() }; } const l = FORTUNES[FORTUNES.length - 1]; return { key: l.key, label: l.label, desc: l.desc, date: new Date().toDateString() }; }
function fortKey(p) { return (p && p.fortune && p.fortune.date === new Date().toDateString()) ? p.fortune.key : null; }
const ENCS = [
  { id: 'bag', title: '洞口储物袋', text: '洞口躺着一个鼓鼓的储物袋，主人不知去向。', options: ['开！', '不开，稳一手'] },
  { id: 'knock', title: '雷雨夜敲门', text: '雷雨夜，有人敲你的洞府门，声音沙哑：行行好……', options: ['开门', '装睡'] },
  { id: 'demon', title: '心魔低语', text: '闭关入定，心魔在耳边说：放弃吧，你不行的。', options: ['镇压心魔', '跟它聊聊'] },
  { id: 'field', title: '灵田被偷', text: '灵田里的灵草少了一茬，脚印还没干。', options: ['设伏抓贼', '算了，放过'] },
  { id: 'friend', title: '旧友借钱', text: '旧友来信：江湖救急，借 100 灵石周转。', options: ['借！', '不借'] },
  { id: 'stove', title: '路边丹炉', text: '路边一座没人要的丹炉，炉口还冒着热气。', options: ['开炉看看', '绕行'] },
  { id: 'auction', title: '神秘拍卖', text: '黑市拍卖最后一件拍品，起价 150 灵石，没人出价。', options: ['拍下！', '放弃'] },
  { id: 'realm', title: '心魔幻境', text: '眼前浮现幻境：另一个你站在巅峰，朝你招手。', options: ['闯进去', '退出来'] },
  { id: 'beast', title: '灵兽认主', text: '一只小灵兽蹲在门口看你，肚子咕咕叫。', options: ['喂它（30灵石）', '赶走'] },
  { id: 'pit', title: '陨石坑', text: '昨夜陨石砸出的大坑，坑底有微光。', options: ['下坑', '绕行'] }
];
function maybeEnc(p, ws, force) { if (p.pendingEnc) return; if (force || Math.random() < ENC_RATE) { const e = ENCS[ri(0, ENCS.length - 1)]; p.pendingEnc = e.id; if (p.dex) p.dex.enc++; send(ws, 'enc', { id: e.id, title: e.title, text: e.text, options: e.options }); } }

function tpl(s, k, v) { return s.split('{k}').join(k).split('{v}').join(v || '');}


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

/* ---------------- 装备 / 药品 / 仙丹(数据表) ----------------
   装备:3 槽(武器 wp=攻击% / 法袍 rb=生命% / 宝物 tr=移速%),4 品质(凡/灵/宝/仙)
   药品:对局内消耗(hp 回血丹 / en 回气丹 / rage 狂暴丹),不入档案
   仙丹:跨局成长(py 培元 / xs 洗髓 / jj 境界),入档案保存 */
const EQ_SLOTS = ['wp', 'rb', 'tr'];
const EQ_STAT = { wp: 'atk', rb: 'hp', tr: 'spd' };
const EQ_BASE = { atk: [0.05, 0.10, 0.18, 0.30], hp: [0.06, 0.12, 0.20, 0.32], spd: [0.03, 0.06, 0.10, 0.16] };
const EQ_NAMES = {
  wp: ['青锋剑', '诛仙剑', '裂空刀', '斩龙刀', '星辰杖', '引雷杖', '流云扇', '焚天扇', '镇岳鼎', '混沌鼎'],
  rb: ['流云袍', '玄龟袍', '凤凰羽衣', '太虚道袍', '金缕玉衣'],
  tr: ['乾坤袋', '聚宝盆', '东皇钟', '山河印', '混沌珠']
};
let iidSeq = 1;
/* ---- 装备生成器:器型×品质6档×词条池12×特效池7,种子可复现,组合上万 ---- */
const WP_TYPES = ['jian', 'dao', 'qiang', 'zhang', 'shan', 'ding', 'gong', 'chui'];
const WP_CN = { jian: '剑', dao: '刀', qiang: '枪', zhang: '杖', shan: '扇', ding: '鼎', gong: '弓', chui: '锤' };
const RB_CN = ['袍', '甲', '衣', '裙'];
const TR_CN = ['铃', '镜', '珠', '印'];
const AFFIX_POOL = {
  atk: { main: [0.04, 0.08] }, hp: { main: [0.05, 0.09] }, spd: { main: [0.03, 0.06] },
  crit: { main: [0.03, 0.08] }, cdmg: { main: [0.08, 0.20] }, vamp: { main: [0.02, 0.06] },
  enreg: { main: [1, 3], flat: 1 }, shuang: { main: [0.05, 0.12] }, ultcd: { main: [0.4, 1.2], flat: 1 },
  def: { main: [0.03, 0.08] }, thorn: { main: [0.05, 0.12] }, exp: { main: [0.05, 0.12] }
};
const AFF_KEYS = Object.keys(AFFIX_POOL);
const FX_POOL = {
  splash: '溅射：攻击命中时溅射周围敌人 40% 伤害',
  killheal: '噬生：击杀后回复 15% 生命',
  firetrail: '火径：移动时灼烧身旁敌人',
  faceup: '打脸专精：对嘲讽过你的敌人伤害 +50%',
  enburst: '回元：释放大招后回复 30 能量',
  swift: '疾风：疾跑冷却减半',
  greed: '贪婪：击杀掉落灵石 +50%'
};
const FX_KEYS = Object.keys(FX_POOL);
const Q_PRE = { 1: ['粗制', '旧', '寻常'], 2: ['精铁', '清风', '流云'], 3: ['裂空', '饮血', '疾风', '寒霜'], 4: ['诛仙', '焚天', '镇岳', '玄冥'], 5: ['碎星', '弑神', '开天', '鸿蒙'], 6: ['混沌', '太初', '无极', '造化'] };
function mulberry(seed) { let a = seed >>> 0; return function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
function genItem(slot, q, seed) {
  slot = slot || EQ_SLOTS[ri(0, 2)];
  q = clamp(q || rollEqQ(), 1, 6);
  seed = seed || (Date.now() * 1000 + (iidSeq++ % 100000));
  const R = mulberry(seed);
  const rp = (a, b) => a + R() * (b - a);
  const pickR = arr => arr[Math.floor(R() * arr.length)];
  let type, typeName;
  if (slot === 'wp') { type = pickR(WP_TYPES); typeName = WP_CN[type]; }
  else if (slot === 'rb') { type = 'pao'; typeName = pickR(RB_CN); }
  else { type = 'bao'; typeName = pickR(TR_CN); }
  const mainPool = slot === 'wp' ? ['atk', 'hp', 'spd', 'crit', 'cdmg', 'vamp'] : slot === 'rb' ? ['hp', 'def', 'spd', 'thorn'] : ['enreg', 'shuang', 'exp', 'ultcd', 'atk'];
  const qm = 1 + (q - 1) * 0.55;
  const affixes = [];
  const used = new Set();
  const addAff = (k, scale) => { if (used.has(k)) return; used.add(k); const def = AFFIX_POOL[k]; const v = rp(def.main[0], def.main[1]) * qm * scale; affixes.push({ k, v: def.flat ? Math.round(v * 10) / 10 : Math.round(v * 1000) / 1000 }); };
  addAff(pickR(mainPool), 1);
  const subN = [0, 0, 1, 2, 3, 4][q - 1] + (q >= 2 && R() < 0.4 ? 1 : 0);
  for (let i = 0; i < subN; i++) addAff(pickR(AFF_KEYS), 0.55);
  let fx = null;
  const fxChance = [0, 0, 0, 0.08, 0.25, 0.6][q - 1];
  if (R() < fxChance) { const fk = pickR(FX_KEYS); fx = { k: fk, label: FX_POOL[fk] }; }
  let pre = pickR(Q_PRE[q]);
  if (fx && fx.k === 'killheal') pre = '饮血';
  if (fx && fx.k === 'firetrail') pre = '焚天';
  if (fx && fx.k === 'splash') pre = '裂天';
  return { iid: seed, seed, slot, type, q, name: pre + typeName, affixes, fx };
}
function rollEq(q, slot) { return genItem(slot, q); }
function rollEqQ(bias) { const W = [[46, 28, 15, 7, 3, 1], [36, 30, 19, 9, 4, 2], [24, 29, 23, 13, 7, 4]][bias || 0]; const r = Math.random() * 100; let acc = 0; for (let i = 0; i < 6; i++) { acc += W[i]; if (r < acc) return i + 1; } return 6; }
function migrateItem(it) {
  if (!it || it.affixes) return it;
  const seed = it.iid || (Date.now() * 1000 + (iidSeq++ % 100000));
  const type = it.slot === 'wp' ? (Object.keys(WP_CN).find(t => (it.name || '').includes(WP_CN[t])) || 'jian') : it.slot === 'rb' ? 'pao' : 'bao';
  return { iid: seed, seed, slot: it.slot, type, q: clamp(it.q || 1, 1, 6), name: it.name || '旧装备', affixes: it.stat ? [{ k: it.stat, v: it.pct || 0.05 }] : [{ k: 'atk', v: 0.05 }], fx: null };
}

const MEDS = ['hp', 'en', 'rage'];
const ELXS = ['py', 'xs', 'jj'];
const BAG_MAX = 12, XS_MAX = 20;
function eqPcts(p) {
  const out = { atk: 0, hp: 0, spd: 0, crit: 0, cdmg: 0, vamp: 0, enreg: 0, shuang: 0, ultcd: 0, def: 0, thorn: 0, exp: 0, fx: [] };
  if (p && p.eqWear) for (const s of EQ_SLOTS) { const it = p.eqWear[s]; if (!it) continue; const mig = migrateItem(it); for (const a of (mig.affixes || [])) if (out[a.k] !== undefined) out[a.k] += a.v; if (mig.fx) out.fx.push(mig.fx.k); }
  out.crit = Math.min(out.crit, 0.6); out.def = Math.min(out.def, 0.4); out.ultcd = Math.min(out.ultcd, 3);
  return out;
}
function fxMap(agg) { const m = {}; for (const f of (agg.fx || [])) m[f] = 1; return m; }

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
function load() { try { for (const p of JSON.parse(fs.readFileSync(DATA, 'utf8')).profiles || []) profiles.set(p.uid, ensureProfile(p)); } catch (e) {} }
let saveDirty = false;
function save() { saveDirty = true; }
function flushSave() { if (!saveDirty) return; saveDirty = false; try { fs.writeFileSync(DATA, JSON.stringify({ profiles: [...profiles.values()] })); } catch (e) {} }
load(); setInterval(flushSave, 3000);
process.on('SIGINT', () => { saveDirty = true; flushSave(); saveUsers(); process.exit(); });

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
  return { uid, name: name || '路人甲' + ri(100, 999), systemId: null, perm: 0, exp: 0, stones: 300, luck: 0, fame: 0, matches: 0, wins: 0, kills: 0, deaths: 0, poss: 0, debt: 0, lastSeen: now(), lastSign: '', chronicle: [], enemies: {}, eqBag: [], eqWear: { wp: null, rb: null, tr: null }, elix: { py: 0, xs: 0, jj: 0 }, xsUsed: 0, bonusAtk: 0, bonusHp: 0, signStreak: 0, lastMatch: null, quest: null };
}
const need = p => Math.floor(300 + p.perm * 260 + p.perm * p.perm * 5); // 公式化递增:到大罗(135级)累计约7.2e5修为,到本位面之巅(207级)累计约2.2e6,配合闭关/结算/离线收益量级可达
function pub(p) {
  return { name: p.name, perm: p.perm, realm: realm(p.perm + 1), exp: p.exp, need: need(p), stones: p.stones, luck: p.luck, fame: p.fame, matches: p.matches, wins: p.wins, kills: p.kills, deaths: p.deaths, poss: p.poss, signStreak: p.signStreak || 0, fortune: (p.fortune && p.fortune.date === new Date().toDateString()) ? { key: p.fortune.key, label: p.fortune.label, desc: p.fortune.desc } : null, guest: p.pendingGuest || null, fac: p.fac || { hut: 1, furn: 1, field: 1 }, dex: { sys: Object.keys((p.dex && p.dex.sys) || {}).length, wp: (p.dex && p.dex.wp) || 0, enc: (p.dex && p.dex.enc) || 0 }, layer: layerOf(p), layerName: LAYER_NAMES[layerOf(p)], plane: p.plane || 0, ascCount: p.ascCount || 0, planeName: planeName(p.plane || 0), duel: { w: p.duelW || 0, l: p.duelL || 0, streak: p.duelStreak || 0 }, field: p.field ? { ready: Date.now() >= p.field.readyAt, left: Math.max(0, Math.ceil((p.field.readyAt - Date.now()) / 1000)) } : null, chronicle: p.chronicle.slice(-14) };
}
/* 老存档兼容:缺失的新字段一律补默认,读进来不报错 */
function ensureProfile(p) {
  if (!p) return p;
  if (!Array.isArray(p.eqBag)) p.eqBag = [];
  if (!p.eqWear || typeof p.eqWear !== 'object') p.eqWear = { wp: null, rb: null, tr: null };
    for (const s of EQ_SLOTS) if (!(s in p.eqWear)) p.eqWear[s] = null;
  for (const s of EQ_SLOTS) if (p.eqWear[s]) p.eqWear[s] = migrateItem(p.eqWear[s]);
  if (Array.isArray(p.eqBag)) p.eqBag = p.eqBag.map(migrateItem);
  if (!p.elix || typeof p.elix !== 'object') p.elix = { py: 0, xs: 0, jj: 0 };
  for (const k of ELXS) if (typeof p.elix[k] !== 'number') p.elix[k] = 0;
  if (typeof p.xsUsed !== 'number') p.xsUsed = 0;
  if (typeof p.signStreak !== 'number') p.signStreak = 0;
    if (p.lastMatch === undefined) p.lastMatch = null;
    if (p.quest === undefined) p.quest = null;
  if (p.pendingGuest === undefined) p.pendingGuest = null;
  if (p.fortune === undefined) p.fortune = null;
  if (p.field === undefined) p.field = null;
  if (p.pendingEnc === undefined) p.pendingEnc = null;
    if (p.nextBuff === undefined) p.nextBuff = null;
      if (typeof p.mats !== 'number') p.mats = 0;
    if (typeof p.plane !== 'number') p.plane = 0;
  if (typeof p.duelW !== 'number') p.duelW = 0;
  if (typeof p.duelL !== 'number') p.duelL = 0;
  if (typeof p.duelStreak !== 'number') p.duelStreak = 0;
  if (typeof p.ascCount !== 'number') p.ascCount = 0;
  if (!p.fac || typeof p.fac !== 'object') p.fac = { hut: 1, furn: 1, field: 1 };
  if (!p.dex || typeof p.dex !== 'object') p.dex = { sys: {}, wp: 0, enc: 0 };
  if (!p.dex.sys) p.dex.sys = {};
  if (p.systemId) p.dex.sys[p.systemId] = 1;
  if (typeof p.zha !== 'number') p.zha = 0;
  if (!p.medBag || typeof p.medBag !== 'object') p.medBag = { hp: 0, rage: 0 };
  if (typeof p.bonusAtk !== 'number') p.bonusAtk = 0;
  if (typeof p.bonusHp !== 'number') p.bonusHp = 0;
  return p;
}
/* 背包快照下发:装备背包/穿戴 + 仙丹 + 当前对局药品数 */
function sendInv(ws, p) {
  if (!p) return;
  ensureProfile(p);
  const e = ws && ws.pid ? (ws.room || room).ents.get(ws.pid) : null;
  send(ws, 'inv', { bag: p.eqBag, wear: p.eqWear, elix: p.elix, mats: p.mats || 0, zha: p.zha || 0, medBag: p.medBag || { hp: 0, rage: 0 }, xsUsed: p.xsUsed, meds: e ? e.meds : { hp: 0, en: 0, rage: 0 } });
}
/* 穿戴变化后同步到对局实体(保持当前生命比例,不白嫖回复) */
function syncEq(ws, p) {
  const e = ws && ws.pid ? (ws.room || room).ents.get(ws.pid) : null;
  if (!e) return;
  const f = e.mhp ? e.hp / e.mhp : 1;
    const agg315 = eqPcts(p); e.eq = agg315; e.fxSet = fxMap(agg315); room.calc(e); e.hp = clamp(Math.round(f * e.mhp), 0, e.mhp);
}
function attachProfile(ws, prof) {
  ws.uid = prof.uid; clients.add(ws);
  const dt = Math.min((now() - prof.lastSeen) / 1000, 8 * 3600);
  const gain = Math.floor(dt * (1 + prof.perm * 0.5));
    prof.exp += gain; prof.lastSeen = now();
  if (prof.pendingGuest === undefined) prof.pendingGuest = null;
  if (prof.fortune === undefined) prof.fortune = null;
  if (prof.field === undefined) prof.field = null;
  if (prof.pendingEnc === undefined) prof.pendingEnc = null;
  if (prof.nextBuff === undefined) prof.nextBuff = null;
  if (!prof.pendingGuest && Math.random() < GUEST_RATE) prof.pendingGuest = rollGuest();
  if (!prof.fortune || prof.fortune.date !== new Date().toDateString()) prof.fortune = drawFortune();
  send(ws, 'welcome', { uid: prof.uid, profile: pub(prof), offline: gain, offlineH: Math.round(dt / 360) / 10, system: prof.systemId ? sysById(prof.systemId) : null, count: SYSTEMS.length, account: usernameOfUid(prof.uid) });
  sendInv(ws, prof);
}

/* ---------------- 网络 ---------------- */
const clients = new Set();
let eid = 1, lid = 1;
function send(ws, type, d) { if (ws && ws.readyState === 1) ws.send(JSON.stringify(Object.assign({ type }, d || {}))); }
function bcast(type, d) { const m = JSON.stringify(Object.assign({ type }, d || {})); for (const ws of clients) if (ws.readyState === 1) ws.send(m); }
const SHOUT_CD = {};
function shout(lv, text, who, short, style) {
  if (who && who.kind !== 'p') return false; // 全服只报玩家狗血,bot 事件只进局内 feed
const t = now();
if (who) { const k = who.prof? who.prof.uid: ('n:' + who.name); if (t - (SHOUT_CD[k] || 0) < 20000) return false; SHOUT_CD[k] = t;}
for (const ws of clients) if (ws.readyState === 1) send(ws, 'shout', { lv, text, short: short || '', style: style || 'default' });
return true;
}


/* ---------------- 房间 ---------------- */
class Room {
  constructor() { this.reset(true); }
  reset(first) {
        this.ents = new Map(); this.loot = []; this.orbs = []; this.bullets = []; this.traps = []; this.evs = []; this.omen = null; this.omenAt = 0; this.evAt = 0; this.pendingAoe = [];
    this.t = 0; this.act = 1; this.phase = 'run'; this.settleT = 0; this.feed = [];
    this.banAt = 0; this.banEvoAt = 0; this.banSame = null; this.topAt = 0; this.topCache = []; this.feedCache = [];
    this.zone = { x: MID, y: MID, r: 1180 };
    for (const ws of clients) if (ws.inMatch && profiles.has(ws.uid)) this.addPlayer(ws);
    this.fillBots(); this.dropLoot(70); this.spawnBoss();
    if (!first) this.banner('新一集开启：废物入秘境，众人皆可欺', 'act');
    else this.banner('第一幕：废物入秘境，众人皆可欺', 'act');
  }
  banner(text, type) {
    type = type || 'normal';
    this.log(text);
    const t = now();
    if (this.banSame && this.banSame.text === text && t - this.banSame.at < 5000) return;
    if (type === 'evolve' && t - (this.banEvoAt || 0) < 2500) return;
    if (type !== 'act' && type !== 'settle' && t - (this.banAt || 0) < 350) return;
    this.banAt = t; if (type === 'evolve') this.banEvoAt = t; this.banSame = { text, at: t };
    const m = JSON.stringify({ type: 'banner', text, kind: type });
    for (const ws of clients) if (ws.inMatch && ws.readyState === 1) ws.send(m);
  }
  log(s) { this.feed.push(s); if (this.feed.length > 40) this.feed.shift(); }
  humans() { let n = 0; for (const e of this.ents.values()) if (e.kind === 'p') n++; return n; }
    fillBots() {
    // 双世界分工:秘境真人优先。AI补位公式:目标本体数 = min(12, max(8, 真人数));即1真人补7、8真人补0、9-12真人补到12、>12真人不再补
    let humans = 0, cur = 0;
    for (const e of this.ents.values()) { if (e.kind === 'p') humans++; if (e.kind === 'p' || e.kind === 'bot') cur++; }
    const target = Math.min(12, Math.max(8, humans));
    const n = Math.max(0, target - cur);
    for (let i = 0; i < n; i++) if (!this.addBot()) break;
  }

  base(kind, name, sys, lv) {
    const a = rnd(0, 6.283), r = rnd(300, 1050);
    const e = {
      id: eid++, kind, name, sys, lv, exp: 0, x: clamp(MID + Math.cos(a) * r, 60, WORLD - 60), y: clamp(MID + Math.sin(a) * r, 60, WORLD - 60),
      vx: 0, vy: 0, r: 19, hp: 100, mhp: 100, atk: 10, spd: 225, en: 60, shuang: 0, kills: 0, deaths: 0, stacks: 0,
      dead: false, ghost: false, ghostT: 0, ghostMode: false, evolved: false, p2: null, shield: 0, buffs: {}, first: {},
      taunters: {}, tauntCount: 0, nearCount: 0, lowKills: 0, hurt: 0, lootN: 0, possN: 0, faceN: 0, qN: 0, omenN: 0, killedBy: '', revUsed: false,
      inv: 0, dashT: 0, atkCd: 0, ultCd: 0, dashCd: 0, chan: 0, stealth: false, turt: 0, minT: 20,
      stones: 0, luck: 0, wanted: false, story: [], duel: null, input: null, ws: null, prof: null, ai: null, life: 0,
      eq: { atk: 0, hp: 0, spd: 0, crit: 0, cdmg: 0, vamp: 0, enreg: 0, shuang: 0, ultcd: 0, def: 0, thorn: 0, exp: 0 }, fxSet: {}, meds: { hp: 0, en: 0, rage: 0 }, bonusAtk: 0, bonusHp: 0, fullTipAt: 0, skin: ''
    };
    this.calc(e); e.hp = e.mhp; return e;
  }
  calc(e) {
    const tm = [1.25, 1.12, 1, 0.9, 0.8][e.sys.tier] || 1;
    const em = e.evolved ? 1.5 : 1, sm = 1 + e.stacks * 0.03;
    e.mhp = Math.floor((120 + e.lv * 35) * tm * em * sm * (1 + (e.eq ? e.eq.hp : 0))) + (e.bonusHp || 0);
    e.atk = Math.floor((10 + e.lv * 4) * tm * em * sm * (1 + (e.eq ? e.eq.atk : 0))) + (e.bonusAtk || 0);
    e.spd = (225 + Math.min(e.lv * 2, 80)) * (1 + (e.eq ? e.eq.spd : 0));
    if (e.ghostMode) { e.mhp = (e.mhp * 0.65) | 0; e.atk = (e.atk * 1.35) | 0; e.spd += 50; }
    e.hp = clamp(e.hp, 0, e.mhp);
  }
  addPlayer(ws) {
    const p = profiles.get(ws.uid), sys = sysById(p.systemId);
    const e = this.base('p', p.name, sys, clamp(1 + p.perm, 1, 20));
    e.ws = ws; e.prof = p; e.stones = Math.floor(p.stones * 0.2); e.luck = p.luck;
    e.input = { mx: 0, my: 0, ax: 1, ay: 0, atk: false, ult: false, dash: false };
    if (this.ents.size >= MAXTOTAL) { for (const t of this.ents.values()) if (t.kind === 'minion') { this.ents.delete(t.id); break; } }
    if (this.ents.size >= MAXTOTAL) { for (const t of this.ents.values()) if (t.kind === 'bot') { this.ents.delete(t.id); break; } }
    ensureProfile(p);
            const agg411 = eqPcts(p); e.eq = agg411; e.fxSet = fxMap(agg411); e.bonusAtk = p.bonusAtk || 0;
    if (p.medBag) { e.meds.hp += p.medBag.hp || 0; e.meds.rage += p.medBag.rage || 0; p.medBag = { hp: 0, rage: 0 }; } e.bonusHp = p.bonusHp || 0; this.calc(e); e.hp = e.mhp;
    if (p.debt > 0) { e.shuang += 120; e.stacks += p.debt; p.debt = 0; this.calc(e); e.hp = e.mhp; this.log('气运债兑现：' + p.name + ' 开局获得机缘'); }
    if (p.nextBuff) { if (p.nextBuff === 'atk') e.atk += 4; else if (p.nextBuff === 'hp') { e.mhp += 40; e.hp += 40; } else if (p.nextBuff === 'shuang') e.shuang += 100; p.nextBuff = null; }
    if (sys.tier === 0) { e.wanted = true; this.banner('天妒王炸降生：' + p.name + '【' + sys.name + '】，击杀可夺系统！', 'wangzha'); }
    this.ents.set(e.id, e); ws.pid = e.id; ws.inMatch = true;
     this.dirSpawnOpp(e); // 黄金3秒:任何时段进局,附近必有压制者+嘲讽事件
    send(ws, 'matchStart', { id: e.id, system: sys, world: WORLD });
    return e;
  }
  addBot() {
    if (this.ents.size >= MAXTOTAL) return null;
    const e = this.base('bot', botName(), rollSystem(), ri(1, 5));
    e.ai = { wander: { x: rnd(200, WORLD - 200), y: rnd(200, WORLD - 200) }, taunt: rnd(6, 30), skill: rnd(3, 10) };
    this.ents.set(e.id, e); return e;
  }
  spawnBoss() {
    if (this.ents.size >= MAXTOTAL) return;
    const b = this.base('boss', ['秘境妖王', '上古残魂', '天骄傀儡'][this.act - 1] || '万界妖主', { name: '妖王', tier: 2, passive: 'none', ult: 'meteor', school: '妖' }, this.act * 8);
    b.x = MID + rnd(-150, 150); b.y = MID + rnd(-150, 150); b.r = 44;
    b.mhp = b.hp = 2200 + this.act * 1600; b.atk = 24 + this.act * 12; b.spd = 85;
    this.ents.set(b.id, b); this.banner('秘境Boss出现：' + b.name, 'boss');
  }
  dropLoot(n) {
    for (let i = 0; i < n; i++) {
      const r = Math.random();
      const q = r < 0.07 ? 5 : r < 0.2 ? 4 : r < 0.42 ? 3 : r < 0.72 ? 2 : 1;
      this.loot.push({ id: lid++, x: rnd(120, WORLD - 120), y: rnd(120, WORLD - 120), q, kind: 'chest' });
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
        e.exp += Math.round(v * (1 + (e.eq && e.eq.exp || 0))); let nd = 80 + e.lv * 45;
    while (e.exp >= nd) {
      e.exp -= nd; e.lv++; this.calc(e); e.hp = Math.min(e.mhp, e.hp + e.mhp * 0.25); nd = 80 + e.lv * 45;
      if (e.kind === 'p') { this.log(e.name + ' 突破至 ' + realm(e.lv)); send(e.ws, 'fx', { k: 'level', x: e.x, y: e.y }); }
    }
  }
  has(e, p) { return e.sys.passive === p || e.p2 === p; }
   damage(src, tgt, amt, tag) {
 if (this.omen && this.omen.type === 'bloodmoon') amt *= 1.15; // 血月异象:全图伤害+15%(氛围buff,报告注明)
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
            if (src.buffs.rage) d *= 1.3;
      if (src.buffs.curse) d *= 0.8; // 诅咒:攻击-20%
      if (src.buffs.venge && src.buffs.venge[tgt.id]) d *= 1.4;
            if (src.sys.tier === 0) d *= 1.15;
      if (src.eq && src.eq.crit && Math.random() < src.eq.crit) d *= 1.8 + (src.eq.cdmg || 0);
      if (src.fxSet && src.fxSet.faceup && src.taunters[tgt.id]) d *= 1.5;
    }
    if (tgt.eq && tgt.eq.def) d *= 1 - tgt.eq.def;
    if (tgt.shield > 0) { const a = Math.min(tgt.shield, d); tgt.shield -= a; d -= a; }
    if (tgt.buffs.turtle) d *= 0.55;
    d = Math.max(1, Math.floor(d));
        tgt.hp -= d; tgt.hurt += d;
    if (src && tgt.hp > -9999) {
      if (src.eq && src.eq.vamp && src.hp > 0) src.hp = Math.min(src.mhp, src.hp + d * src.eq.vamp);
      if (tgt.eq && tgt.eq.thorn && src.hp > 0 && !src.dead) { src.hp -= Math.floor(d * tgt.eq.thorn); if (src.hp <= 0) this.kill(tgt, src); }
      if (src.fxSet && src.fxSet.splash && tag !== 'splash' && tag !== 'trail') for (const o of this.near(tgt, 130)) if (o !== tgt && o !== src && !o.dead) this.damage(src, o, d * 0.4, 'splash');
    }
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
if (v.kind === 'beast' || v.kind === 'cicada') {
v.dead = true; this.ents.delete(v.id);
if (v.kind === 'beast') { this.loot.push({ id: lid++, x: v.x, y: v.y, kind: 'med', med: MEDS[ri(0, 2)]}); this.orbs.push({ id: lid++, x: v.x, y: v.y, v: 40}); if (killer) { killer.shuang += 30; this.addExp(killer, 40);}}
else if (killer) { killer.shuang += 200; killer.stones += 150; if (killer.prof) killer.prof.stones += 200; shout(2, '【全服】金蝉被 ' + killer.name + ' 一把抓住！大奖到手，众人眼红！', killer, '金蝉！'); if (killer.ws) send(killer.ws, 'tip', { msg: '抓住金蝉！灵石+200 已入私域'});}
return;
}
    if (v.kind === 'boss') {
      v.dead = true; this.ents.delete(v.id);
      this.banner((killer? killer.name: '某人') + ' 斩杀 ' + v.name + '，仙帝遗宝出世！', 'boss');
 if (killer) shout(2, '【全服】' + killer.name + ' 斩杀 ' + v.name + '，仙帝遗宝出世，全场眼红！', killer, '屠龙！');
      for (let i = 0; i < 8; i++) this.loot.push({ id: lid++, x: v.x + rnd(-110, 110), y: v.y + rnd(-110, 110), q: 5, kind: 'chest' });
      this.loot.push({ id: lid++, x: v.x + rnd(-60, 60), y: v.y + rnd(-60, 60), kind: 'eq', item: rollEq(ri(3, 4)) });
      for (let i = 0; i < 2; i++) this.loot.push({ id: lid++, x: v.x + rnd(-90, 90), y: v.y + rnd(-90, 90), kind: 'elx', elx: ELXS[ri(0, 2)] });
      this.loot.push({ id: lid++, x: v.x + rnd(-90, 90), y: v.y + rnd(-90, 90), kind: 'med', med: MEDS[ri(0, 2)] });
      if (killer) { this.addExp(killer, 600); killer.shuang += 200; }
      return;
    }
    if (this.has(v, 'revive') && !v.revUsed) {
      v.revUsed = true; v.hp = v.mhp * 0.4; v.inv = 1.5;
      this.banner(v.name + ' 触发【' + v.sys.name + '】，死亡回溯！', 'revive'); return;
    }
     v.dead = true; v.ghost = true; v.ghostT = (this.has(v, 'ghost') ? 45 : 30) * (v.prof && fortKey(v.prof) === 'gou' ? 0.9 : 1); v.hp = 0; v.deaths++; if (killer) v.killedBy = killer.name;
    v.exp = Math.floor(v.exp * (this.has(v, 'reborn') ? 0.8 : 0.5));
    v.lv = Math.max(1, v.lv - 1); this.calc(v);
    const drop = Math.floor(v.stones * 0.5); v.stones -= drop;
    for (let i = 0; i < Math.min(6, 1 + ((drop / 50) | 0)); i++)
      this.orbs.push({ id: lid++, x: v.x + rnd(-60, 60), y: v.y + rnd(-60, 60), v: Math.round((((drop / 5) | 0) + 20) * (killer && killer.fxSet && killer.fxSet.greed ? 1.5 : 1)) });
    if (v.kind === 'bot' || v.kind === 'p') {
            const inRuins = this.evs.some(w => w.kind === 'ruins' && dst(v, w) < w.r);
      if (inRuins && Math.random() < 0.5) this.loot.push({ id: lid++, x: v.x + rnd(-30, 30), y: v.y + rnd(-30, 30), kind: 'mat', });
      if (v.duelMark && killer && v.duelMark.by === killer.id) { killer.shuang += killer.shuang > 0 ? 100 : 100; killer.shuang += 100; shout(2, '【全服】天降对手决出胜负：' + killer.name + ' 斩落 ' + v.name + '，爽值翻倍！', killer, '天降对手！'); delete v.duelMark; }
      const dr = Math.random(); if (dr < 0.12) this.loot.push({ id: lid++, x: v.x + rnd(-40, 40), y: v.y + rnd(-40, 40), kind: 'eq', item: rollEq(rollEqQ(this.layer)) });
      else if (dr < 0.30) this.loot.push({ id: lid++, x: v.x + rnd(-40, 40), y: v.y + rnd(-40, 40), kind: 'med', med: MEDS[ri(0, 2)] });
            else if (dr < 0.36) this.loot.push({ id: lid++, x: v.x + rnd(-40, 40), y: v.y + rnd(-40, 40), kind: 'elx', elx: ELXS[ri(0, 2)] });
      else if (dr < 0.44) this.loot.push({ id: lid++, x: v.x + rnd(-40, 40), y: v.y + rnd(-40, 40), kind: 'mat' });
    }
    if (killer && killer.kind !== 'boss') {
             killer.kills++; killer.shuang += Math.round(100 * (1 + (killer.eq && killer.eq.shuang || 0))); this.addExp(killer, 120 + v.lv * 30);
      if (killer.ws) send(killer.ws, 'kill', { x: v.x, y: v.y });
      if (killer.fxSet && killer.fxSet.killheal) killer.hp = Math.min(killer.mhp, killer.hp + killer.mhp * 0.15);
if (this.has(killer, 'devour')) { killer.stacks++; this.calc(killer);}
if (killer.prof && killer.prof.quest && killer.prof.quest.type === 'kill') killer.qN++;
if (this.omen && this.omen.type === 'bloodmoon') killer.omenN++;
const hpR = killer.hp / killer.mhp;
if (hpR < 0.25) { killer.lowKills++; killer.shuang += 150; killer.story.push('残血反杀' + v.name); this.banner(killer.name + ' 残血反杀 ' + v.name + '！', 'lowkill');}
if (hpR < 0.15 && hpR > 0) shout(2, tpl(pick(SHOUT_LOW), killer.name, v.name), killer, '反杀！');
if (hpR < 0.05 && hpR > 0 && killer.kills >= 3) shout(3, '【全服】' + killer.name + ' 命悬一线连斩群雄，极限反杀！这还是人吗？', killer, '极限反杀！');
if (killer.taunters[v.id]) { killer.faceN++; if (killer.prof && killer.prof.quest && killer.prof.quest.type === 'face') killer.qN++; killer.shuang += Math.round((180 + (killer.prof && fortKey(killer.prof) === 'face' ? 18 : 0)) * (1 + (killer.eq && killer.eq.shuang || 0))); killer.story.push('当众打脸' + v.name); this.banner(killer.name + ' 打脸成功：刚才嘲讽我的人，现在跪了！', 'face'); delete killer.taunters[v.id]; if (killer.ws) send(killer.ws, 'fx', { k: 'hl', hl: 'face', x: v.x, y: v.y}); if (v.kind === 'bot') bcast('chat', { from: v.name, text: pick(LOSER_LINES), kind: 'cry'}); shout(2, tpl(pick(SHOUT_FACE), killer.name, v.name) + (v.kind === 'p' ? '（真人）' : '（AI陪练）'), killer, '打脸！');}
if (killer.kills % 5 === 0) this.banner(killer.name + ' 已连斩 ' + killer.kills + ' 人，全场侧目！', 'streak');
if (killer.kills % 5 === 0 && killer.ws) send(killer.ws, 'fx', { k: 'hl', hl: 'streak', x: killer.x, y: killer.y});
if (killer.kills % 10 === 0) shout(3, '【全服】' + killer.name + ' 已连斩 ' + killer.kills + ' 人！全场起立！', killer, '连斩！');
else if (killer.kills % 5 === 0) shout(2, '【全服】' + killer.name + ' 连斩 ' + killer.kills + ' 人，势不可挡！', killer, '连斩！');
if (killer.hp > 0 && killer.hp < killer.mhp * 0.3 && killer.ws) send(killer.ws, 'fx', { k: 'hl', hl: 'comeback', x: killer.x, y: killer.y});
if (killer.sys.tier >= 3 && v.sys.tier <= 1) { shout(3, tpl(pick(SHOUT_REV), killer.name, v.name), killer, '深藏不露！'); if (killer.ws) send(killer.ws, 'fx', { k: 'hl', hl: 'reversal', x: v.x, y: v.y});}
else if (v.sys.tier === 0) shout(2, '【全服】王炸陨落！' + v.name + ' 的【' + v.sys.name + '】被 ' + killer.name + ' 斩于马下！', killer, '王炸陨落！');
      if (v.prof && killer.prof) v.prof.enemies[killer.prof.uid] = (v.prof.enemies[killer.prof.uid] || 0) + 1;
    }
        if (v.ws) send(v.ws, 'dead', { killer: killer ? killer.name : '天道', curse: v.curseFrom ? 1 : 0 });
    if (v.kind === 'bot' || v.kind === 'minion') setTimeout(() => { this.ents.delete(v.id); if (this.phase === 'run' && v.kind === 'bot') this.fillBots(); }, 4000);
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
      if (e.ws && e.sys.evoName) send(e.ws, 'evolve', { name: e.sys.evoName });
      if (e.ws) send(e.ws, 'fx', { k: 'hl', hl: 'evolve', x: e.x, y: e.y});
 if (e.sys.tier >= 3) shout(3, tpl(pick(SHOUT_EVO), e.name, ''), e, '觉醒！');
    }
  }
  shoot(e) {
    if (e.atkCd > 0 || e.dead || e.chan > 0) return;
    e.atkCd = 0.42; e.stealth = false;
        let ax = e.input ? e.input.ax : 1, ay = e.input ? e.input.ay : 0;
    e.lastAtkAt = now();
    if (e.kind === 'p') { const cands = this.near(e, 620).filter(t => t.kind !== 'beast' && t.kind !== 'cicada'); if (cands.length) { cands.sort((a, b) => (a.hp / a.mhp) - (b.hp / b.mhp)); const t = cands[0]; const dd = dst(e, t) || 1; ax = (t.x - e.x) / dd; ay = (t.y - e.y) / dd; } } // 王者式自动索敌:优先残血
    if (!e.input) { const t = this.near(e, 620)[0]; if (t) { const d = dst(e, t) || 1; ax = (t.x - e.x) / d; ay = (t.y - e.y) / d; } }
    const l = Math.hypot(ax, ay) || 1; ax /= l; ay /= l;
    this.bullets.push({ id: lid++, o: e.id, x: e.x + ax * 24, y: e.y + ay * 24, vx: ax * 660, vy: ay * 660, d: e.atk, life: 0.9 });
    if (this.has(e, 'trap') && Math.random() < 0.25) this.traps.push({ id: lid++, o: e.id, x: e.x, y: e.y, life: 12, d: e.atk * 1.5 });
  }
  dash(e) {
    if (e.dashCd > 0 || e.dead) return;
        e.dashCd = (e.fxSet && e.fxSet.swift) ? 1.2 : 2.4; e.dashT = 0.18; e.inv = 0.25;
    let mx = e.input ? e.input.mx : 0, my = e.input ? e.input.my : 0;
    if (Math.hypot(mx, my) < 0.1) { mx = e.input ? e.input.ax : 1; my = e.input ? e.input.ay : 0; }
    const l = Math.hypot(mx, my) || 1; e.vx = mx / l * 760; e.vy = my / l * 760;
  }
  minion(o) {
    if (this.ents.size >= MAXTOTAL) return;
    let rn = o.name; while (rn.endsWith('的分身')) rn = rn.slice(0, -3);
    const m = this.base('minion', rn + '的分身', o.sys, Math.max(1, o.lv - 2));
    m.owner = o.id; m.x = o.x + rnd(-45, 45); m.y = o.y + rnd(-45, 45); m.r = 13;
    m.mhp = Math.floor(o.mhp * 0.35); m.hp = m.mhp; m.atk = Math.floor(o.atk * 0.5); m.life = 25;
    this.ents.set(m.id, m);
  }
  ult(e) {
    if (e.dead || e.ultCd > 0 || e.en < 50) return;
        e.en -= (e.prof && fortKey(e.prof) === 'down' ? 55 : 50); e.ultCd = Math.max(1, (e.evolved ? 5 : 9) - (e.eq && e.eq.ultcd || 0)); // 运势:忌浪 大招耗能+5;词条:大招冷却-
    const near = this.near(e, 420), u = e.sys.ult;
    if (u === 'sign') { e.chan = 1.2; const n = near.length; setTimeout(() => { if (!e.dead) { this.addExp(e, 150 + n * 100); e.shuang += 80 + n * 40; e.hp = Math.min(e.mhp, e.hp + e.mhp * 0.2); this.log(e.name + ' 绝境签到，奖励翻倍'); } }, 1200); }
    else if (u === 'devour') { for (const t of near) { this.damage(e, t, e.atk * 1.8); e.hp = Math.min(e.mhp, e.hp + e.mhp * 0.08); } }
    else if (u === 'time') { for (const t of near) t.buffs.slow = 3; e.inv = 0.8; }
    else if (u === 'flag') { e.buffs.flag = 8; e.shuang += 50; this.log(e.name + ' 立Flag：三招之内，必斩一人！'); }
    else if (u === 'summon') { if (e.kind === 'minion') { e.buffs.berserk = 5; } else { this.minion(e); this.minion(e); } }
    else if (u === 'blink') { const t = near[0]; if (t) { e.x = t.x + rnd(-40, 40); e.y = t.y + rnd(-40, 40); this.damage(e, t, e.atk * 3); e.inv = 0.4; } }
    else if (u === 'heal') { e.hp = Math.min(e.mhp, e.hp + e.mhp * 0.45); e.shield += 80; }
    else if (u === 'shield') { e.shield += 200 + e.lv * 20; e.buffs.turtle = 4; }
        else if (u === 'meteor') { this.pendingAoe.push({ x: e.x, y: e.y, r: 230, at: now() + 500, src: e.id, mult: 2.5 }); for (const t of this.near(e, 950)) if (t.ws) send(t.ws, 'fx', { k: 'tele', x: e.x, y: e.y, r: 230 }); if (e.ws) send(e.ws, 'fx', { k: 'tele', x: e.x, y: e.y, r: 230 }); this.banner(e.name + ' 引动天雷——红圈预警，快躲！', 'meteor'); }
    else if (u === 'execute') { for (const t of near) this.damage(e, t, e.atk * (t.hp / t.mhp < 0.45 ? 4 : 1.2), 'execute'); }
    else if (u === 'stealth') { e.stealth = true; e.buffs.speed = 4; }
    else if (u === 'reveal') { for (const t of near) this.damage(e, t, e.atk * 0.8); e.shuang += 60; }
    else if (u === 'berserk') { e.buffs.berserk = 6; e.hp = Math.min(e.mhp, e.hp + e.mhp * 0.15); }
    else if (u === 'swap') { const t = near[0]; if (t) { const a = e.hp / e.mhp, b = t.hp / t.mhp; e.hp = clamp(b * e.mhp, 1, e.mhp); t.hp = clamp(a * t.mhp, 1, t.mhp); this.log(e.name + ' 与 ' + t.name + ' 换命！'); } }
    else if (u === 'charge') { e.en = 100; this.addExp(e, 220); }
        if (e.fxSet && e.fxSet.enburst) e.en = Math.min(100, e.en + 30);
    if (e.ws) send(e.ws, 'fx', { k: 'ult', x: e.x, y: e.y, u: e.sys.ult });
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
      if (dst(e, l) >= 44) continue;
            if (l.kind === 'eq' || l.kind === 'med' || l.kind === 'elx' || l.kind === 'mat') {
        if (e.kind !== 'p' || !e.prof) continue;
        if (l.kind === 'eq') {
          if (e.prof.eqBag.length >= BAG_MAX) {
            if (e.ws && now() - (e.fullTipAt || 0) > 4000) { e.fullTipAt = now(); send(e.ws, 'tip', { msg: '背包已满（' + BAG_MAX + '件），先穿戴或清理再拾取' }); }
            continue;
          }
                    this.loot.splice(i, 1); e.lootN++;
          e.prof.eqBag.push(l.item); if (l.item.slot === 'wp' && e.prof.dex) e.prof.dex.wp++; save(); sendInv(e.ws, e.prof);
          if (e.ws) send(e.ws, 'loot', { kind: 'eq', name: l.item.name, q: l.item.q });
        } else if (l.kind === 'med') {
          this.loot.splice(i, 1); e.lootN++; e.meds[l.med]++;
          if (e.ws) { send(e.ws, 'loot', { kind: 'med', med: l.med }); sendInv(e.ws, e.prof); }
                } else if (l.kind === 'mat') {
          this.loot.splice(i, 1); e.lootN++; e.prof.mats = (e.prof.mats || 0) + 1; save(); sendInv(e.ws, e.prof);
          if (e.ws) send(e.ws, 'loot', { kind: 'mat' });
        } else {
          this.loot.splice(i, 1); e.lootN++; e.prof.elix[l.elx]++; save(); sendInv(e.ws, e.prof);
          if (e.ws) send(e.ws, 'loot', { kind: 'elx', elx: l.elx });
        }
        this.evoCheck(e);
        continue;
      }
      this.loot.splice(i, 1); e.lootN++;
      let q = l.q;
      if (this.has(e, 'appraise') || this.has(e, 'luck')) q = Math.min(5, q + 1);
      if (this.has(e, 'fake')) { if (Math.random() < 0.5) { this.log(e.name + ' 打开假奖励：破碗一个'); continue; } q = 5; }
      this.addExp(e, 40 * q); e.stones += 20 * q; e.shuang += q * 15;
      if (q >= 4) { e.buffs.artifact = 20; e.atk += q * 2; }
      if (e.ws) send(e.ws, 'loot', { q, exp: 40 * q });
      if (e.kind === 'p' && e.prof && q >= 5 && Math.random() < 0.15) { const ek = ELXS[ri(0, 2)]; e.prof.elix[ek]++; save(); sendInv(e.ws, e.prof); if (e.ws) send(e.ws, 'loot', { kind: 'elx', elx: ek }); }
      this.evoCheck(e);
    }
    for (let i = this.orbs.length - 1; i >= 0; i--) {
      const o = this.orbs[i];
      if (dst(e, o) < 50) { this.orbs.splice(i, 1); e.stones += o.v; this.addExp(e, 20); if (this.omen && this.omen.type === 'tide') e.omenN++;}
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
       if (g.ws) send(g.ws, 'possWin', { name: oldName});
if (g.ws) send(g.ws, 'fx', { k: 'hl', hl: 'possess', x: g.x, y: g.y});
      if (t.prof && g.prof) {
        ensureProfile(g.prof); ensureProfile(t.prof);
        const all = [...(t.prof.eqBag || [])];
        for (const s of EQ_SLOTS) if (t.prof.eqWear[s]) { all.push(t.prof.eqWear[s]); t.prof.eqWear[s] = null; }
        t.prof.eqBag = [];
        for (const it of all) { if (g.prof.eqBag.length < BAG_MAX) g.prof.eqBag.push(it); else this.loot.push({ id: lid++, x: g.x + rnd(-50, 50), y: g.y + rnd(-50, 50), kind: 'eq', item: it }); }
        if (g.ws) sendInv(g.ws, g.prof);
        if (t.ws) sendInv(t.ws, t.prof);
      }
      if (!g.evolved && g.sys.cond) { const fields = { kill: 'kills', lowkill: 'lowKills', taunted: 'tauntCount', loot: 'lootN', possess: 'possN', neardeath: 'nearCount', hurt: 'hurt', shuang: 'shuang' }; const f = fields[g.sys.cond.k]; if (f && t[f]) g[f] = (g[f] || 0) + Math.floor(t[f] / 2); }
      t.curseFrom = g.id;
      if (g.prof && g.prof.quest && g.prof.quest.type === 'poss') g.qN++;
shout(t.sys.tier === 0? 3: 2, t.sys.tier === 0? '【全服】王炸宿主被夺舍！' + g.name + ' 鸠占鹊巢，全场傻眼！': '【全服】' + g.name + ' 夺舍成功，鸠占鹊巢！' + oldName + ' 已成往事。', g, '夺舍！');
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
     this.dirTick(); this.omenTick(); this.evTick();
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
            e.en = clamp(e.en + (10 + (e.eq && e.eq.enreg || 0)) * dt, 0, 100);
      if (e.fxSet && e.fxSet.firetrail) { const moved = Math.hypot(e.x - (e.lx === undefined ? e.x : e.lx), e.y - (e.ly === undefined ? e.y : e.ly)) > 3; e.lx = e.x; e.ly = e.y; if (moved && now() - (e.trailAt || 0) > 450) { e.trailAt = now(); for (const o of this.near(e, 80)) if (o !== e && !o.dead) this.damage(e, o, e.atk * 0.25, 'trail'); } }
      for (const k in e.buffs) { if (typeof e.buffs[k] === 'number') { e.buffs[k] -= dt; if (e.buffs[k] <= 0) delete e.buffs[k]; } }
      if (this.has(e, 'growth') && Math.random() < dt * 0.5) this.addExp(e, 5);
      if (this.has(e, 'turtle')) { e.turt += dt; if (e.turt > 3) { e.shield += 6; e.turt = 0; } }
      if (this.has(e, 'barrage')) e.shield += dt * 4;
      if (this.has(e, 'share')) e.shield += this.near(e, 500).length * dt * 2;
      if (e.kind !== 'minion' && this.has(e, 'minion')) { e.minT -= dt; if (e.minT <= 0) { e.minT = 25; this.minion(e); } }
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
      ensureProfile(p);
      const prevLM = p.lastMatch || null; p.lastMatch = { sv: e.shuang, kills: e.kills, rank: idx + 1 };
      p.matches++; p.kills += e.kills; p.poss += e.possN; p.stones += e.stones;
      const gain = Math.floor(e.shuang * 0.8 + e.kills * 50);
      p.exp += gain; p.fame += Math.floor(e.shuang * 0.2); p.luck += Math.floor(e.lootN / 5);
      if (idx === 0) { p.wins++; p.elix.jj++; p.elix.py++; }
      else if (idx === 1) { p.elix.py++; }
      else if (idx === 2 && Math.random() < 0.5) { p.elix.py++; }
       const cm = { kill: e.kills, lowkill: e.lowKills, taunted: e.tauntCount, time: this.t, loot: e.lootN, death: e.deaths, possess: e.possN, neardeath: e.nearCount, hurt: e.hurt, shuang: e.shuang};
const ec = e.sys.cond; const evoLeft = (!e.evolved && ec)? Math.max(0, ec.v - (cm[ec.k] || 0)): 0;
let nemRank = 0; if (e.killedBy) { const bi = board.findIndex(b => b.name === e.killedBy); nemRank = bi >= 0? bi + 1: 0;}
const hooks = { nemesis: e.killedBy || '', nemRank, evoLeft, evoKey: ec? ec.k: '', tier4: e.sys.tier === 4 &&!e.evolved};
let questDone = '';
if (p.quest && (e.qN || 0) >= p.quest.need) { p.stones += 150; questDone = p.quest.label;}
if (e.faceN >= 1) p.quest = { type: 'face', need: 3, label: '打脸 3 人'};
else if (e.possN >= 1) p.quest = { type: 'poss', need: 1, label: '再夺舍 1 人'};
else if (e.kills >= 3) p.quest = { type: 'kill', need: 5, label: '击杀 5 人'};
else p.quest = { type: 'kill', need: 3, label: '击杀 3 人'};
const ch = [];
      ch.push(e.sys.tier >= 3 ? '第一回：' + e.sys.name + '被判狗屎，众人皆笑' : '第一回：' + e.name + '携' + e.sys.name + '入东荒');
      e.story.slice(0, 4).forEach((s, i) => ch.push('第' + (i + 2) + '回：' + s));
      if (e.story.length === 0) ch.push('第二回：秘境拾荒，苟全性命');
      ch.push('终回：爽值' + e.shuang + '，击杀' + e.kills + '，夺舍' + e.possN);
      p.chronicle.push.apply(p.chronicle, ch.slice(0, 3));
      if (p.chronicle.length > 60) p.chronicle = p.chronicle.slice(-60);
      send(e.ws, 'settle', { rank: idx + 1, board, story: ch, stones: e.stones, gain, prev: prevLM, hooks, questDone, nextQuest: p.quest.label, haul: { stones: gain, exp: gain, kills: e.kills, shuang: e.shuang, lootN: e.lootN } });
    });
    save();
    this.banner('本集终结，万界剧本已生成，20秒后开启下一集', 'settle');
  }
   /* ---- 天降异象:全图氛围级事件,同时只存在一种,全局冷却默认120秒 ---- */
startOmen(type) {
if (this.omen) return false;
const def = OMENS[type]; if (!def) return false;
this.omen = { type, until: now() + def.dur * 1000, strikes: [], tickAt: 0};
for (const e of this.ents.values()) e.omenN = 0;
if (type === 'tide') for (let i = 0; i < 24; i++) this.orbs.push({ id: lid++, x: rnd(150, WORLD - 150), y: rnd(150, WORLD - 150), v: ri(30, 80)});
if (type === 'demon') { this.spawnBoss(); const bs = [...this.ents.values()].filter(t => t.kind === 'boss'); const b = bs[bs.length - 1]; if (b) { b.mhp = Math.floor(b.mhp * 1.5); b.hp = b.mhp; b.atk = Math.floor(b.atk * 1.3);}}
if (type === 'chosen') { const ps = [...this.ents.values()].filter(t => (t.kind === 'p' || t.kind === 'bot') &&!t.dead); if (ps.length) { const c = ps[ri(0, ps.length - 1)]; c.buffs.chosen = def.dur; this.omen.chosenId = c.id;}}
if (type === 'chestrain') this.omen.left = 12;
shout(3, def.shout, null, def.short);
this.log('异象降临：' + def.name);
return true;
}
endOmen() {
const o = this.omen; if (!o) return; this.omen = null; this.omenAt = now();
let best = null;
for (const e of this.ents.values()) if ((e.omenN || 0) > 0 && (!best || e.omenN > best.omenN)) best = e;
if (best) { best.shuang += 150; if (best.prof) best.prof.exp += 100; shout(2, '【异象】' + OMENS[o.type].name + ' 落幕：' + best.name + ' 夺得头筹（' + best.omenN + '），奖励到账！', best, '头筹！');}
if (o.chosenId) { const c = this.ents.get(o.chosenId); if (c) delete c.buffs.chosen;}
}
omenTick() {
const t = now();
if (this.omen && t > this.omen.until) this.endOmen();
if (!this.omen) { const cd = +(process.env.WJ_OMEN_CD || 120); if (this.phase === 'run' && this.t > 15 && t - (this.omenAt || 0) > cd * 1000 && [...this.ents.values()].some(e => e.kind === 'p')) { const keys = Object.keys(OMENS); if (this.startOmen(keys[ri(0, keys.length - 1)])) return;}}
const o = this.omen; if (!o) return;
if (o.type === 'thunder' && t - (o.tickAt || 0) > 2000) { o.tickAt = t; const ps = [...this.ents.values()].filter(e =>!e.dead && e.kind!== 'boss'); for (let i = 0; i < 3 && ps.length; i++) { const v = ps[ri(0, ps.length - 1)]; o.strikes.push({ x: v.x + rnd(-70, 70), y: v.y + rnd(-70, 70), at: t + 1000});}}
if (o.kind === 'leyline' && t - (o.tickAt || 0) > 1000) { o.tickAt = t; for (const e of this.ents.values()) if (!e.dead && dst(e, o) < o.r) { this.addExp(e, 12); e.shuang += 6; o.contrib[e.id] = (o.contrib[e.id] || 0) + 1; } }
if (o.kind === 'leyline' && t >= o.until && !o.done) { o.done = 1; let best = null, bv = 0; for (const k in o.contrib) if (o.contrib[k] > bv) { bv = o.contrib[k]; best = this.ents.get(+k); } if (best && best.prof) { best.prof.mats = (best.prof.mats || 0) + 3; if (best.ws) { send(best.ws, 'tip', { msg: '灵脉夺魁！丹材 +3 已入洞府' }); sendInv(best.ws, best.prof); } } }
if (o.kind === 'duel' && t >= o.until) { const B = this.ents.get(o.tgtId); if (B) delete B.duelMark; }
if (o.type === 'chestrain' && t - (o.tickAt || 0) > 2500 && (o.left || 0) > 0) { o.tickAt = t; o.left--; this.dropLoot(2);}
if (o.type === 'chosen' && t - (o.tickAt || 0) > 1000) { o.tickAt = t; const c = this.ents.get(o.chosenId); if (c &&!c.dead) { this.addExp(c, 15); c.shuang += 3;}}
if (o.strikes) for (let i = o.strikes.length - 1; i >= 0; i--) { const s = o.strikes[i]; if (t >= s.at) { o.strikes.splice(i, 1); for (const e of this.ents.values()) if (!e.dead && dst(e, s) < 95) { e.hp -= 30; if (e.hp <= 0) this.kill(null, e);}}}
}
/* ---- 突发事件池:局内局部实体事件,同时在场<=2,导演每30-45秒抽一个 ---- */
spawnEv(kind) {
const t = now(); const id = lid++;
const px = rnd(300, WORLD - 300), py = rnd(300, WORLD - 300);
if (kind === 'beasts') { for (let i = 0; i < 5; i++) { const b = this.base('beast', '灵兽', { name: '灵兽', tier: 3, passive: 'none', ult: 'none', school: '妖'}, 3); b.x = px + i * 46; b.y = py + rnd(-30, 30); b.r = 15; b.spd = 150; b.hp = b.mhp = 90; b.ai = { vx: 150, vy: rnd(-24, 24), beast: 1}; this.ents.set(b.id, b);} this.evs.push({ id, kind, x: px, y: py, until: t + 20000, gx: px});}
else if (kind === 'cicada') { const c = this.base('cicada', '金蝉', { name: '金蝉', tier: 0, passive: 'none', ult: 'none', school: '宝'}, 1); c.x = px; c.y = py; c.r = 13; c.spd = 430; c.hp = c.mhp = 60; c.ai = { vx: 1, vy: 0, cicada: 1, turnAt: 0}; this.ents.set(c.id, c); this.evs.push({ id, kind, x: px, y: py, until: t + 30000, entId: c.id});}
else if (kind === 'meteor') this.evs.push({ id, kind, x: px, y: py, until: t + 12000, strikes: [], tickAt: 0});
else if (kind === 'merchant') this.evs.push({ id, kind, x: px, y: py, until: t + 30000});
else if (kind === 'spring') this.evs.push({ id, kind, x: px, y: py, until: t + 25000});
else if (kind === 'swords') this.evs.push({ id, kind, x: px, y: py, until: t + 15000, tickAt: 0});
else if (kind === 'mirror') { this.evs.push({ id, kind, x: px, y: py, until: t + 12000, r: 240 }); this.banner('照妖镜升空！镜光范围内草丛隐身失效', 'ev'); }
else if (kind === 'ruins') { this.evs.push({ id, kind, x: px, y: py, until: t + 25000, r: 200 }); this.banner('古修士洞府残迹现世！残迹内击杀掉率大增', 'ev'); }
else if (kind === 'leyline') { this.evs.push({ id, kind, x: 1200, y: 1200, until: t + 20000, r: 130, contrib: {}, tickAt: 0 }); this.banner('灵脉喷发！中央灵脉点开启，站圈夺脉', 'ev'); }
else if (kind === 'duel') { const ps = [...this.ents.values()].filter(e => !e.dead && (e.kind === 'p' || e.kind === 'bot')); if (ps.length >= 2) { const A = ps[ri(0, ps.length - 1)]; let B = ps[ri(0, ps.length - 1)]; if (B === A) B = ps[(ps.indexOf(A) + 1) % ps.length]; B.duelMark = { by: A.id, until: t + 40000 }; this.evs.push({ id, kind, x: B.x, y: B.y, until: t + 40000, tgtId: B.id, byId: A.id }); this.banner('天降对手！' + A.name + ' 被天道点名挑战 ' + B.name + '，40 秒内决胜负', 'ev'); if (A.ws) send(A.ws, 'tip', { msg: '天道点名：去击杀 ' + B.name + '，赢了爽值翻倍！' }); } }
else if (kind === 'elder') this.evs.push({ id, kind, x: px, y: py, until: t + 30000, done: false});
this.log('突发事件：' + kind);
}
evTick() {
    const tt0 = now();
    for (let i = this.pendingAoe.length - 1; i >= 0; i--) { const a = this.pendingAoe[i]; if (tt0 >= a.at) { this.pendingAoe.splice(i, 1); const src = this.ents.get(a.src); for (const o of [...this.ents.values()]) if (!o.dead && o.id !== a.src && dst(o, a) < a.r) this.damage(src, o, (src ? src.atk : 20) * a.mult, 'meteor'); } }
const t = now();
const cd = +(process.env.WJ_EV_CD || 35);
if (this.phase === 'run' && this.evs.length < 2 && t - (this.evAt || 0) > cd * 1000 && [...this.ents.values()].some(e => e.kind === 'p')) { this.evAt = t; const kinds = ['beasts', 'meteor', 'merchant', 'spring', 'swords', 'elder', 'cicada', 'ruins', 'duel', 'leyline', 'mirror']; this.spawnEv(kinds[ri(0, kinds.length - 1)]);}
for (let i = this.evs.length - 1; i >= 0; i--) {
const ev = this.evs[i];
if (t > ev.until) { if (ev.kind === 'cicada' && ev.entId) this.ents.delete(ev.entId); if (ev.kind === 'beasts') for (const e of [...this.ents.values()]) if (e.kind === 'beast') this.ents.delete(e.id); this.evs.splice(i, 1); continue;}
if (ev.kind === 'spring') { for (const e of this.ents.values()) if (!e.dead && e.kind!== 'beast' && e.kind!== 'cicada' && dst(e, ev) < 95) e.hp = Math.min(e.mhp, e.hp + e.mhp * 0.004);}
else if (ev.kind === 'swords' && t - (ev.tickAt || 0) > 1200) { ev.tickAt = t; for (const e of this.ents.values()) if (!e.dead && e.kind!== 'beast' && dst(e, ev) < 220) { e.hp -= 12; if (e.hp <= 0) this.kill(null, e);}}
else if (ev.kind === 'meteor') { if (t - (ev.tickAt || 0) > 1500) { ev.tickAt = t; const ps = [...this.ents.values()].filter(e =>!e.dead && (e.kind === 'p' || e.kind === 'bot')); if (ps.length) { const v = ps[ri(0, ps.length - 1)]; ev.strikes.push({ x: v.x + rnd(-60, 60), y: v.y + rnd(-60, 60), at: t + 1000});}} for (let j = ev.strikes.length - 1; j >= 0; j--) { const s = ev.strikes[j]; if (t >= s.at) { ev.strikes.splice(j, 1); for (const e of this.ents.values()) if (!e.dead && dst(e, s) < 100) { e.hp -= 35; if (e.hp <= 0) this.kill(null, e);} this.loot.push({ id: lid++, x: s.x, y: s.y, q: ri(2, 3), kind: 'chest'});}}}
else if (ev.kind === 'elder' &&!ev.done) { for (const e of this.ents.values()) { if (e.kind === 'p' &&!e.dead && dst(e, ev) < 52) { ev.done = true; ev.until = t + 1500; if (Math.random() < 0.5) { this.addExp(e, 150); e.shuang += 80; if (e.ws) send(e.ws, 'tip', { msg: '机缘老者传功！修为大涨'}); shout(2, '【全服】机缘老者为 ' + e.name + ' 传功，全场羡慕！', e, '传功！');} else { e.hp = Math.max(1, e.hp - e.mhp * 0.25); if (e.ws) send(e.ws, 'tip', { msg: '走火入魔！老者坑了你一把'}); shout(2, '【全服】' + e.name + ' 被机缘老者坑了，走火入魔，围观群众笑出声！', e, '被坑！');} break;}}}
else if (ev.kind === 'cicada' && ev.entId) { const c = this.ents.get(ev.entId); if (c) { ev.x = c.x; ev.y = c.y; for (const e of this.ents.values()) if (e.kind === 'p' &&!e.dead && dst(e, c) < 34) { this.kill(e, c); break;}}}
else if (ev.kind === 'beasts') { ev.x = ev.gx + (20000 - (ev.until - t)) / 1000 * 150;}
}
for (const e of this.ents.values()) {
if (e.kind === 'beast' && e.ai) { e.x += e.ai.vx * 0.05; e.y += e.ai.vy * 0.05; for (const p of this.ents.values()) if (p.kind === 'p' &&!p.dead && dst(e, p) < 34) { p.hp -= 1.2; if (p.hp <= 0) this.kill(e, p);}}
if (e.kind === 'cicada' && e.ai) { if (t > (e.ai.turnAt || 0)) { e.ai.turnAt = t + 700; const a = rnd(0, 6.283); e.ai.vx = Math.cos(a); e.ai.vy = Math.sin(a);} e.x = clamp(e.x + e.ai.vx * e.spd * 0.05, 40, WORLD - 40); e.y = clamp(e.y + e.ai.vy * e.spd * 0.05, 40, WORLD - 40);}
}
}
 /* ---- 导演:90秒情绪循环(憋屈→机缘→打脸),只调刷怪/掉落/走位权重,不改战斗数值 ---- */
  dirSpawnOpp(pe) {
    if (!pe.prof) return;
    if (!this.opp) this.opp = {};
    const old = this.ents.get(this.opp[pe.prof.uid]); if (old && !old.dead) return;
        let b = this.addBot();
    if (!b) { for (const o of this.ents.values()) if (o.kind === 'bot' && !o.dead && !Object.values(this.opp).includes(o.id)) { b = o; break; } }
    if (!b) return;
    const a = rnd(0, 6.283); b.x = clamp(pe.x + Math.cos(a) * 380, 60, WORLD - 60); b.y = clamp(pe.y + Math.sin(a) * 380, 60, WORLD - 60);
    b.lv = clamp(pe.lv + 2, 2, 20); const strong = SYSTEMS.filter(s => s.tier <= 1); b.sys = strong[ri(0, strong.length - 1)];
    this.calc(b); b.hp = b.mhp;
    this.opp[pe.prof.uid] = b.id;
    this.taunt(b);
    if (pe.ws) send(pe.ws, 'tip', { msg: '导演：' + b.name + ' 当众盯上你了，记住这张脸！' });
  }
  dirStage(stg) {
    const ps = [...this.ents.values()].filter(e => e.kind === 'p' && !e.dead && e.prof);
    if (stg === 1) { for (const p of ps) this.dirSpawnOpp(p); }
    else if (stg === 2) {
      for (const p of ps) {
        const a1 = rnd(0, 6.283), a2 = rnd(0, 6.283);
        this.loot.push({ id: lid++, x: clamp(p.x + Math.cos(a1) * rnd(300, 420), 40, WORLD - 40), y: clamp(p.y + Math.sin(a1) * rnd(300, 420), 40, WORLD - 40), q: ri(3, 4), kind: 'chest' });
        this.loot.push({ id: lid++, x: clamp(p.x + Math.cos(a2) * 260, 40, WORLD - 40), y: clamp(p.y + Math.sin(a2) * 260, 40, WORLD - 40), q: ri(2, 3), kind: 'eq', item: rollEq(ri(2, 3)) });
      }
      this.log('导演：机缘段,宝箱与装备已送到玩家附近');
    } else if (stg === 3) {
      for (const p of ps) {
        let brought = 0;
        for (const id of Object.keys(p.taunters)) { const t = this.ents.get(+id); if (t && !t.dead && t.kind !== 'p') { const a = rnd(0, 6.283); t.x = clamp(p.x + Math.cos(a) * rnd(480, 620), 60, WORLD - 60); t.y = clamp(p.y + Math.sin(a) * rnd(480, 620), 60, WORLD - 60); brought++; } }
        if (!brought) { const nb = this.addBot(); if (nb) { const a = rnd(0, 6.283); nb.x = clamp(p.x + Math.cos(a) * 520, 60, WORLD - 60); nb.y = clamp(p.y + Math.sin(a) * 520, 60, WORLD - 60); p.taunters[nb.id] = 1; brought = 1; } }
        if (brought && p.ws) send(p.ws, 'tip', { msg: '导演：嘲讽过你的人就在附近——打脸时刻！' });
      }
       if (this.dirCyc % 2 === 1) this.banner('导演预警：秘境深处有巨物正在苏醒……', 'boss');
 this.log('导演：打脸段,嘲讽者已被带回玩家附近');
    }
  }
  dirTick() {
    if (this.phase === 'settle') return;
    const SL = DIRCYCLE / 3, cyc = Math.floor(this.t / DIRCYCLE), stg = Math.floor((this.t % DIRCYCLE) / SL) + 1;
     if (cyc!== this.dirCyc || stg!== this.dirStg) { this.dirCyc = cyc; this.dirStg = stg; this.dirStage(stg);}
const nw = now();
if (nw - (this.narrAt || 0) > 12000 && this.dirStg) { this.narrAt = nw; const pool = NARR[this.dirStg] || NARR[2]; const txt = pool[ri(0, pool.length - 1)]; for (const ws of clients) if (ws.inMatch) send(ws, 'narration', { text: txt});}
}
  snap(ws) {
    const e = this.ents.get(ws.pid); if (!e) return null;
    const ents = [];
    for (const t of this.ents.values()) {
      if (t.id !== e.id && dst(e, t) > VIEW) continue;
            if (t !== e && t.kind !== 'boss' && inBush(t) && now() - (t.lastAtkAt || 0) > 800 && !this.evs.some(w => w.kind === 'mirror' && dst(t, w) < 250)) { /* 草丛隐身中,不下发 */ } else ents.push({ id: t.id, k: t.kind, n: t.name, x: t.x | 0, y: t.y | 0, r: t.r, hp: Math.max(0, t.hp | 0), mhp: t.mhp, lv: t.lv, rm: realm(t.lv), s: t.sys.name, tr: t.sys.tier, sc: t.sys.school || '', dead: t.dead, gh: t.ghost, ev: t.evolved, sh: t.shield | 0, w: t.wanted, ch: t.buffs.chosen ? 1 : 0, skin: t.skin || '', wpn: t.prof && t.prof.eqWear && t.prof.eqWear.wp ? { n: t.prof.eqWear.wp.name, q: t.prof.eqWear.wp.q } : null });
    }
    if (now() - (this.topAt || 0) > 500) {
      this.topAt = now();
      this.topCache = [...this.ents.values()].filter(t => t.kind === 'p' || t.kind === 'bot').sort((a, b) => b.shuang - a.shuang).slice(0, 8).map(t => ({ n: t.name, s: t.shuang, k: t.kills }));
      this.feedCache = this.feed.slice(-7);
    }
    const top = this.topCache || [];
    return {
      t: this.t, left: Math.max(0, MATCH - this.t), act: this.act, zone: this.zone, world: WORLD,
      alive: [...this.ents.values()].filter(t => !t.dead && (t.kind === 'p' || t.kind === 'bot')).length,
            bushes: BUSHES, you: { id: e.id, x: e.x, y: e.y, hp: e.hp, mhp: e.mhp, en: e.en, shuang: e.shuang, lv: e.lv, rm: realm(e.lv), kills: e.kills, stones: e.stones, meds: e.meds, ghost: e.ghost, ghostT: e.ghostT, ev: e.evolved, ultCd: Math.max(0, e.ultCd), dashCd: Math.max(0, e.dashCd), sys: e.sys, duel: e.duel? { t: e.duel.t, my: e.duel.my, their: e.duel.their}: null, quest: e.prof && e.prof.quest? { label: e.prof.quest.label, need: e.prof.quest.need, done: Math.min(e.qN || 0, e.prof.quest.need)}: null},
      ents, loot: this.loot.filter(l => dst(e, l) < VIEW), orbs: this.orbs.filter(o => dst(e, o) < VIEW),
      bullets: this.bullets.filter(b => dst(e, b) < VIEW).map(b => ({ x: b.x, y: b.y })),
       omen: this.omen? { type: this.omen.type, left: Math.max(0, Math.ceil((this.omen.until - now()) / 1000)), strikes: (this.omen.strikes || []).filter(s => dst(e, s) < VIEW).map(s => ({ x: Math.round(s.x), y: Math.round(s.y)}))}: null,
 evs: this.evs.map(w => ({ id: w.id, kind: w.kind, x: Math.round(w.x), y: Math.round(w.y), left: Math.max(0, Math.ceil((w.until - now()) / 1000)), strikes: w.strikes? w.strikes.map(s => ({ x: Math.round(s.x), y: Math.round(s.y)})): undefined})),
 top, feed: this.feedCache || []
    };
  }
}

/* ================= 私域个人小世界(洞府):复用战斗数值,单人实例 ================= */
const CAVE_PT_MS = +(process.env.WJ_CAVE_PT_MS || 600000); // 机遇点刷新间隔(默认10分钟,单人节奏)
const caveWorlds = new Map();
let caveIdSeq = 1;
class CaveWorld {
  constructor(p, ws) {
    this.p = p; this.ws = ws; this.W = 1200;
        this.hut = { x: 600, y: 600, r: 110 + ((p.fac && p.fac.hut) || 1) * 20 };
    this.fieldPos = { x: 505, y: 715 }; this.furnPos = { x: 705, y: 505 }; this.springPos = { x: 770, y: 745, r: 60 };
        if (!p.systemId) p.systemId = rollSystem().id;
    const t = room.base('p', p.name, sysById(p.systemId), p.perm + 1);
    t.eq = eqPcts(p); t.bonusAtk = p.bonusAtk || 0; t.bonusHp = p.bonusHp || 0;
    room.calc(t);
    this.me = { id: 'me', kind: 'p', name: p.name, x: 600, y: 690, hp: t.mhp, mhp: t.mhp, atk: t.atk, spd: t.spd, en: 100, atkCd: 0, dead: false };
    this.beasts = new Map(); this.loot = []; this.pts = [];
    this.input = { mx: 0, my: 0, atk: false, ax: 1, ay: 0 };
    this.ptT = now() - CAVE_PT_MS + 3000; this.dun = null; this.frame = 0; this.touchCd = 0;
    for (let i = 0; i < 2; i++) this.spawnBeast();
  }
  spawnBeast(x, y, elite) {
    const perm = this.p.perm || 0;
    const b = { id: 'cb' + (caveIdSeq++), kind: 'beast', name: elite ? '洞府精英兽' : '灵兽', x: x !== undefined ? x : (Math.random() < 0.5 ? ri(60, 200) : ri(1000, 1140)), y: y !== undefined ? y : ri(80, 1120), hp: 0, mhp: Math.round((60 + perm * 40) * (elite ? 4 : 1) * (1 - (((this.p.fac && this.p.fac.hut) || 1) - 1) * 0.08)), atk: 4 + perm, elite: !!elite, wt: rnd(0, 6.28), wtT: 0, touchAt: 0 };
    b.hp = b.mhp;
    this.beasts.set(b.id, b);
    return b;
  }
  spawnPt() {
    const types = ['herb', 'stele', 'wounded', 'dungeon'];
    const t = types[ri(0, 3)];
    this.pts.push({ id: 'pt' + (caveIdSeq++), type: t, x: ri(180, 1020), y: ri(180, 1020) });
  }
  update(dt) {
    const p = this.p, me = this.me, inp = this.input;
    const inHut = dst(me, this.hut) < this.hut.r;
    // 移动(小副本期间限制在隔离区)
    const B = this.dun ? { x0: 3300, y0: 300, x1: 3900, y1: 900 } : { x0: 30, y0: 30, x1: 1170, y1: 1170 };
    if (!me.dead) {
      const sp = me.spd * (inp.dash ? 1.6 : 1);
      me.x = clamp(me.x + inp.mx * sp * dt, B.x0, B.x1);
      me.y = clamp(me.y + inp.my * sp * dt, B.y0, B.y1);
    }
    // 灵泉回血
    if (dst(me, this.springPos) < this.springPos.r) me.hp = Math.min(me.mhp, me.hp + me.mhp * 0.02 * dt * 20 * 0.05);
    // 攻击:打最近的怪
    me.atkCd -= dt;
    if (inp.atk && me.atkCd <= 0 && !me.dead) {
      me.atkCd = 0.45;
      let best = null, bd = 150;
      for (const b of this.beasts.values()) { const d = dst(me, b); if (d < bd) { bd = d; best = b; } }
      if (best) {
        best.hp -= me.atk;
        if (this.ws) send(this.ws, 'cfx', { k: 'hit', x: best.x, y: best.y, dmg: me.atk });
        if (best.hp <= 0) this.killBeast(best);
      }
    }
    // 野怪:游荡/屋外小追,不进小屋安全区
    for (const b of this.beasts.values()) {
      b.wtT -= dt;
      if (b.wtT <= 0) { b.wtT = rnd(1.5, 3.5); b.wt = rnd(0, 6.28); }
      let vx = Math.cos(b.wt) * 40, vy = Math.sin(b.wt) * 40;
      const dp = dst(b, me);
      if (!inHut && !me.dead && dp < 240 && !this.dun) { vx = (me.x - b.x) / (dp || 1) * 70; vy = (me.y - b.y) / (dp || 1) * 70; }
      let nx = b.x + vx * dt, ny = b.y + vy * dt;
      if (dst({ x: nx, y: ny }, this.hut) > this.hut.r + 10 || this.dun) { b.x = clamp(nx, 40, this.dun ? 3880 : 1160); b.y = clamp(ny, 40, this.dun ? 880 : 1160); }
      if (!inHut && !me.dead && dp < 34 && now() - b.touchAt > 600) { b.touchAt = now(); me.hp -= b.atk; if (me.hp <= 0) { me.hp = me.mhp * 0.5; me.x = this.hut.x; me.y = this.hut.y + 90; if (this.ws) send(this.ws, 'tip', { msg: '被灵兽撞回洞府养伤（私域不死人）' }); } }
    }
    if (!this.dun && this.beasts.size < 4 && Math.random() < dt * 0.08) this.spawnBeast();
    // 机遇点
    if (!this.dun && this.pts.length < 2 && now() - this.ptT > CAVE_PT_MS) { this.ptT = now(); this.spawnPt(); }
    for (let i = this.pts.length - 1; i >= 0; i--) {
      const pt = this.pts[i];
      if (dst(me, pt) < 40) { this.pts.splice(i, 1); this.triggerPt(pt); }
    }
    // 掉落拾取
    for (let i = this.loot.length - 1; i >= 0; i--) {
      const l = this.loot[i];
      if (dst(me, l) < 42) {
        this.loot.splice(i, 1);
        if (l.kind === 'mat') { p.mats = (p.mats || 0) + (l.n || 1); if (this.ws) send(this.ws, 'tip', { msg: '丹材 +' + (l.n || 1) }); }
        else if (l.kind === 'stone') { p.stones += l.n || 20; if (this.ws) send(this.ws, 'tip', { msg: '灵石 +' + (l.n || 20) }); }
        else if (l.kind === 'elx') { p.elix[l.elx]++; if (this.ws) send(this.ws, 'tip', { msg: '仙丹 +1' }); }
        else if (l.kind === 'chest') { p.mats = (p.mats || 0) + 3; p.elix.py++; if (this.ws) send(this.ws, 'tip', { msg: '地洞宝箱：丹材+3、培元丹+1！' }); }
        save(); if (this.ws) { sendInv(this.ws, p); send(this.ws, 'profile', { profile: pub(p) }); }
        if (l.kind === 'chest' && this.dun) this.exitDun();
      }
    }
    // 小副本计时
    if (this.dun) { this.dun.t -= dt; if (this.dun.t <= 0) { if (this.ws) send(this.ws, 'tip', { msg: '地洞塌陷，被传回洞府' }); this.exitDun(); } }
    // 状态帧(约10Hz足够单人)
    if (++this.frame % 2 === 0 && this.ws) {
      send(this.ws, 'caveState', {
        you: { x: Math.round(me.x), y: Math.round(me.y), hp: Math.ceil(me.hp), mhp: me.mhp, en: Math.round(me.en), atk: me.atk, name: me.name },
        beasts: [...this.beasts.values()].map(b => ({ id: b.id, x: Math.round(b.x), y: Math.round(b.y), hp: Math.ceil(b.hp), mhp: b.mhp, elite: b.elite ? 1 : 0, name: b.name })),
        loot: this.loot, pts: this.pts,
        hut: this.hut, field: this.fieldPos, furn: this.furnPos, spring: this.springPos,
                guest: p.pendingGuest ? { x: 655, y: 600 } : null, fac: p.fac || { hut: 1, furn: 1, field: 1 },
        dunT: this.dun ? Math.ceil(this.dun.t) : 0, inDun: this.dun ? 1 : 0
      });
    }
  }
    killBeast(b) {
    this.beasts.delete(b.id);
    this.streak = (this.streak || 0) + 1;
    if (this.streak >= 2 && this.ws) send(this.ws, 'cfx', { k: 'streak', n: this.streak, x: this.me.x, y: this.me.y });
    const r = Math.random();
    if (b.elite) this.loot.push({ id: 'cl' + (caveIdSeq++), kind: 'chest', x: b.x, y: b.y });
    else if (r < 0.55) this.loot.push({ id: 'cl' + (caveIdSeq++), kind: 'mat', n: ri(1, 2), x: b.x, y: b.y });
    else if (r < 0.85) this.loot.push({ id: 'cl' + (caveIdSeq++), kind: 'stone', n: ri(15, 35), x: b.x, y: b.y });
    else this.loot.push({ id: 'cl' + (caveIdSeq++), kind: 'mat', n: 1, x: b.x, y: b.y });
    if (this.ws) send(this.ws, 'cfx', { k: 'die', x: b.x, y: b.y });
    if (!this.dun) setTimeout(() => { if (caveWorlds.get(this.p.uid) === this) this.spawnBeast(); }, 4000);
  }
  triggerPt(pt) {
    const p = this.p;
    if (pt.type === 'herb') { p.mats = (p.mats || 0) + 2; if (this.ws) send(this.ws, 'tip', { msg: '灵草丛：丹材 +2' }); }
    else if (pt.type === 'stele') { p.exp += 120; if (this.ws) send(this.ws, 'tip', { msg: '参悟残破石碑：修为 +120' + (Math.random() < 0.2 ? '，碑上八字：「苟住，能赢。」' : '') }); }
    else if (pt.type === 'wounded') { if (this.ws) maybeEnc(p, this.ws, true); }
    else if (pt.type === 'dungeon') { this.enterDun(); }
    save(); if (this.ws) { sendInv(this.ws, p); send(this.ws, 'profile', { profile: pub(p) }); }
  }
  enterDun() {
    // 小副本=同图隔离区(东侧 3300-3900),一只精英怪+宝箱,60秒
    this.dun = { t: 60 };
    this.me.x = 3400; this.me.y = 600;
    this.spawnBeast(3680, 600, true);
    if (this.ws) send(this.ws, 'tip', { msg: '踏入地洞！60 秒内击杀精英兽夺宝箱' });
  }
  exitDun() {
    this.dun = null;
    for (const b of [...this.beasts.values()]) if (b.x > 3000) this.beasts.delete(b.id);
    this.loot = this.loot.filter(l => l.x < 3000);
    this.me.x = this.hut.x; this.me.y = this.hut.y + 90;
  }
}


/* ================= 约战擂台:1v1独立小图,彩头托管,观战 ================= */
const arenas = new Map();
const duelInvites = new Map();
let arenaSeq = 1;
function wsByUid(uid) { for (const ws of clients) if (ws.uid === uid) return ws; return null; }
class Arena {
  constructor(pa, pb, stake, bo3) {
    this.code = 'A' + (arenaSeq++);
    this.A = pa; this.B = pb; this.stake = stake; this.bo3 = !!bo3;
    this.wins = { a: 0, b: 0 }; this.round = 1; this.over = false; this.watchers = new Set(); this.t = 0;
    this.spawn();
  }
  mkFighter(p, x) {
        if (!p.systemId) p.systemId = rollSystem().id;
    const agg = eqPcts(p);
    const t = room.base('p', p.name, sysById(p.systemId), p.perm + 1);
    t.eq = agg; t.bonusAtk = p.bonusAtk || 0; t.bonusHp = p.bonusHp || 0;
    room.calc(t);
    return { id: p.uid, kind: 'p', name: p.name, prof: p, x, y: 400, hp: t.mhp, mhp: t.mhp, atk: t.atk, spd: t.spd, eq: agg, fxSet: fxMap(agg), atkCd: 0, input: { mx: 0, my: 0, atk: false }, ws: wsByUid(p.uid) };
  }
  spawn() { this.fa = this.mkFighter(this.A, 250); this.fb = this.mkFighter(this.B, 550); }
  allWs() { const s = new Set(this.watchers); if (this.fa.ws) s.add(this.fa.ws); if (this.fb.ws) s.add(this.fb.ws); return [...s]; }
  snapF(f) { return { name: f.name, x: Math.round(f.x), y: Math.round(f.y), hp: Math.ceil(f.hp), mhp: f.mhp }; }
  update(dt) {
    if (this.over) return;
    for (const [f, o] of [[this.fa, this.fb], [this.fb, this.fa]]) {
      const inp = f.input;
      f.x = clamp(f.x + inp.mx * f.spd * dt, 120, 680); f.y = clamp(f.y + inp.my * f.spd * dt, 120, 680);
      f.atkCd -= dt;
      if (inp.atk && f.atkCd <= 0 && dst(f, o) < 130) {
        f.atkCd = 0.45;
        let d = f.atk;
        if (f.eq.crit && Math.random() < f.eq.crit) d *= 1.8 + (f.eq.cdmg || 0);
        if (o.eq.def) d *= 1 - o.eq.def;
        o.hp -= d;
        if (f.eq.vamp) f.hp = Math.min(f.mhp, f.hp + d * f.eq.vamp);
        if (o.hp <= 0) { this.roundEnd(f); return; }
      }
    }
    this.t += dt;
    if (this.t > 0.1) { this.t = 0; const fr = { code: this.code, round: this.round, wins: this.wins, stake: this.stake, fighters: [this.snapF(this.fa), this.snapF(this.fb)], watchers: this.watchers.size }; for (const ws of this.allWs()) send(ws, 'arenaState', fr); }
  }
  roundEnd(w) {
    if (w === this.fa) this.wins.a++; else this.wins.b++;
    const needW = this.bo3 ? 2 : 1;
    if (this.wins.a >= needW || this.wins.b >= needW) { this.matchEnd(this.wins.a > this.wins.b ? this.fa : this.fb); return; }
    this.round++;
    for (const ws of this.allWs()) send(ws, 'tip', { msg: w.name + ' 拿下一局！进入第 ' + this.round + ' 局' });
    this.spawn();
  }
  matchEnd(wf) {
    if (this.over) return;
    this.over = true;
    const wp = wf.prof, lp = (wf === this.fa ? this.fb : this.fa).prof;
    wp.stones += this.stake * 2; // 彩头托管:双方各押 stake,赢家全得(上限500/人,防刷)
    wp.duelW = (wp.duelW || 0) + 1; wp.duelStreak = (wp.duelStreak || 0) + 1;
    lp.duelL = (lp.duelL || 0) + 1; lp.duelStreak = 0;
    if (wp.duelStreak >= 3) shout(2, '【全服】' + wp.name + ' 擂台 ' + wp.duelStreak + ' 连胜！谁敢一战？', null, '擂台连胜！');
        for (const ws of this.allWs()) { send(ws, 'arenaEnd', { winner: wf.name, stake: this.stake, code: this.code }); ws.inArena = null; }
    for (const f of [this.fa, this.fb]) if (f.ws) { send(f.ws, 'profile', { profile: pub(f.prof) }); sendInv(f.ws, f.prof); }
    save();
    arenas.delete(this.code);
  }
}
function startArena(pa, pb, stake, bo3) {
  const ar = new Arena(pa, pb, stake, bo3);
  arenas.set(ar.code, ar);
  for (const f of [ar.fa, ar.fb]) if (f.ws) { f.ws.inArena = ar; send(f.ws, 'arenaOn', { code: ar.code, foe: f === ar.fa ? pb.name : pa.name, stake, bo3: ar.bo3 }); }
  return ar;
}

/* ---- 灵草丛(王者草丛):圈内停手0.8秒后对圈外隐身,攻击现形;照妖镜事件可破 ---- */
const BUSHES = [{ x: 500, y: 500, r: 150 }, { x: 1900, y: 600, r: 150 }, { x: 600, y: 1900, r: 150 }, { x: 1850, y: 1850, r: 150 }, { x: 1200, y: 1150, r: 120 }];
function inBush(e) { return BUSHES.some(b => dst(e, b) < b.r); }
const room = new Room();
/* ---- 秘境分层:按大境界3层。分界(perm为小层数,每9层一个大境界):
   低阶 perm 0-26(淬体/练气/筑基) · 中阶 perm 27-44(金丹/元婴) · 高阶 perm 45+(化神以上);飞升者(plane>0)恒入高阶层 ---- */
const LAYER_NAMES = ['低阶秘境（淬体-筑基）', '中阶秘境（金丹-元婴）', '高阶秘境（化神以上）'];
const PLANE_PRE = ['九霄', '混沌', '太虚', '鸿蒙', '星渊', '玄黄'];
const PLANE_CORE = ['雷泽', '云海', '剑域', '龙渊', '凤阙', '星宫'];
const PLANE_SUF = ['天域', '界', '天', '大陆'];
function planeName(plane) { if (!plane) return '初始位面·东荒'; return PLANE_PRE[plane % 6] + '·' + PLANE_CORE[(plane * 2 + 1) % 6] + '·' + PLANE_SUF[plane % 4]; }
function layerOf(p) { if (!p) return 0; if ((p.plane || 0) > 0) return 2; return p.perm < 27 ? 0 : p.perm < 45 ? 1 : 2; }
room.layer = 0;
const roomMid = new Room(); roomMid.layer = 1;
const roomHigh = new Room(); roomHigh.layer = 2;
const roomList = [room, roomMid, roomHigh];
setInterval(() => {
  room.update(TICK / 1000); roomMid.update(TICK / 1000); roomHigh.update(TICK / 1000);
    for (const w of caveWorlds.values()) { try { w.update(TICK / 1000); } catch (e) { console.error('cave err', e); } }
  for (const ar of arenas.values()) { try { ar.update(TICK / 1000); } catch (e) { console.error('arena err', e); } }
  for (const ws of clients) if (ws.inMatch && ws.pid) { const s = (ws.room || room).snap(ws); if (s) send(ws, 'state', s); }
}, TICK);

/* ---------------- 消息 ---------------- */
function handle(ws, m) {
  const room = ws.room || roomList[0]; // 分层路由影子变量(handleInner 内的 room.* 按本连接所在层)
  try { handleInner(ws, m); } catch (err) { console.error('handle error', m && m.type, err && err.message); }
}
function handleInner(ws, m) {
  const room = ws.room || roomList[0]; // 分层路由:本连接所在秘境层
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
       if (p.systemId &&!m.force) { send(ws, 'rolled', { system: sysById(p.systemId)}); return;}
if (p.systemId && m.force) { if (p.stones < 100) { send(ws, 'tip', { msg: '灵石不足：重抽系统需要 100 灵石（当前 ' + p.stones + '）'}); return;} p.stones -= 100;}
const s = rollSystem(); p.systemId = s.id; save();
      send(ws, 'rolled', { system: s }); send(ws, 'profile', { profile: pub(p) });
      break;
    }
    case 'cave': {
      if (!p) return;
      if (m.a === 'train' && p.stones >= 100) { p.stones -= 100; p.exp += 200 + p.perm * 80; }
            if (m.a === 'break') {
        ensureProfile(p);
        const nd = need(p); let cost = -1, pill = false;
        if (p.exp >= nd) cost = nd;
        else if (p.elix.jj > 0 && p.exp >= Math.floor(nd * 0.6)) { cost = Math.floor(nd * 0.6); pill = true; }
                if (p.perm >= 207) { send(ws, 'tip', { msg: '已至本位面之巅（第207层），请飞升前往新位面！' }); }
        else if (cost >= 0) {
          const isBig = ((p.perm + 1) % 3 === 0);
          if (!isBig) {
            p.exp -= cost; p.perm++;
            if (pill) { p.elix.jj--; send(ws, 'tip', { msg: '境界丹抵扣四成修为，突破成功！' }); sendInv(ws, p); }
            room.banner(p.name + ' 于私域突破至 ' + realm(p.perm + 1) + '！', 'break');
          } else {
            // 天劫:每逢三大境界必渡劫。基础成功率65%,境界丹护体+20%,灵石护体+10%(耗100),封顶95%
            let shield = 0;
            if (pill) { p.elix.jj--; shield += 0.2; sendInv(ws, p); }
            if (p.stones >= 100) { p.stones -= 100; shield += 0.1; }
            let rate = Math.min(0.95, 0.65 + shield);
            const envR = +(process.env.WJ_TRIB_RATE || -1); if (envR >= 0) rate = envR;
            if (Math.random() < rate) {
              p.exp -= cost; p.perm++;
              send(ws, 'trib', { ok: true });
              send(ws, 'tip', { msg: '天劫已渡！突破成功！' });
              shout(2, '【全服】' + p.name + ' 渡劫成功！雷云散去，一步登天！', null, '渡劫成功！');
            } else {
              // 失败惩罚封顶:修为扣20%需求量,perm>=2时跌一层,系统与账号无损
              const loss = Math.min(p.exp, Math.floor(nd * 0.2));
              p.exp -= loss;
              let dropped = false;
              if (p.perm >= 2) { p.perm -= 1; dropped = true; }
              send(ws, 'trib', { ok: false });
              send(ws, 'tip', { msg: '渡劫失败！修为 -' + loss + (dropped ? '，境界跌落一层' : '') + '（系统与账号无损）' });
              shout(2, '【全服】' + p.name + ' 渡劫失败，被雷劈回原形！围观群众倒吸凉气', null, '渡劫失败！');
            }
          }
        }
      }
            if (m.a === 'sign') { const d = new Date().toDateString(); if (p.lastSign !== d) { const yd = new Date(Date.now() - 86400000).toDateString(); p.signStreak = (p.lastSign === yd) ? (p.signStreak || 0) + 1 : 1; p.lastSign = d; p.stones += 300; p.luck += 3; p.exp += 150; } }
      if (m.a === 'plant') { ensureProfile(p); if (p.field) send(ws, 'tip', { msg: '灵田已经种上了' }); else if (p.stones < 50) send(ws, 'tip', { msg: '灵石不足（播种需要 50）' }); else { p.stones -= 50; p.field = { plantAt: now(), readyAt: now() + Math.round(FIELD_MS / ((p.fac && p.fac.field) || 1)) }; send(ws, 'tip', { msg: '播下灵草种子，4 小时后成熟' }); } }
      if (m.a === 'harvest') { ensureProfile(p); if (!p.field) send(ws, 'tip', { msg: '灵田是空的' }); else if (now() < p.field.readyAt) send(ws, 'tip', { msg: '还没成熟，再等等' }); else { p.field = null; const r = Math.random(); if (r < 0.4) { const kx = ELXS[ri(0, 2)]; p.elix[kx]++; sendInv(ws, p); send(ws, 'tip', { msg: '收获！炼成一颗【' + ELXN[kx] + '】' }); } else if (r < 0.7) { p.exp += 120; send(ws, 'tip', { msg: '收获灵草，修为 +120' }); } else { const g = ri(80, 150); p.stones += g; send(ws, 'tip', { msg: '收获灵草卖了 ' + g + ' 灵石' }); } } }
                        if (m.a === 'ascend') {
        ensureProfile(p);
        if (p.perm < 207) { send(ws, 'tip', { msg: '修为未至本位面之巅（207层），还不能飞升' }); }
        else {
          let shield = 0;
          if (p.elix.jj > 0) { p.elix.jj--; shield += 0.2; sendInv(ws, p); }
          if (p.stones >= 100) { p.stones -= 100; shield += 0.1; }
          let rate = Math.min(0.95, 0.5 + shield); // 飞升基础成功率50%(超级天劫,高于普通天劫65%口径中的基础值更低、规格更高)
          const envR = +(process.env.WJ_TRIB_RATE || -1); if (envR >= 0) rate = envR;
          if (Math.random() < rate) {
            // 战力压缩(圣经原案):Power_new = 0.35 × Power_old^0.8,以207级为旧战力标尺换算底蕴,落到已有 bonusAtk/bonusHp 永久字段
            const heritage = Math.floor(0.35 * Math.pow(207, 0.8));
            p.plane = (p.plane || 0) + 1; p.ascCount = (p.ascCount || 0) + 1;
            p.bonusAtk += Math.round(heritage * 0.4); p.bonusHp += heritage * 4;
            p.perm = 0; p.exp = 0;
            send(ws, 'trib', { ok: true, asc: true });
            send(ws, 'tip', { msg: '飞升成功！底蕴加成：攻击+' + Math.round(heritage * 0.4) + '、生命+' + heritage * 4 });
            shout(3, '【全服】' + p.name + ' 飞升成功！登临第 ' + p.plane + ' 重天——' + planeName(p.plane) + '！万界震动！', null, '飞升！');
          } else {
            const loss = Math.min(p.exp, Math.floor(need(p) * 0.2));
            p.exp -= loss; if (p.perm >= 2) p.perm -= 1; // 惩罚同天劫封顶口径:不毁号、不掉系统
            send(ws, 'trib', { ok: false, asc: true });
            send(ws, 'tip', { msg: '飞升失败！被超级天劫劈回，修为 -' + loss + '，境界跌一层（账号无损）' });
            shout(2, '【全服】' + p.name + ' 飞升失败，被超级天劫劈回原形！', null, '飞升失败！');
          }
          send(ws, 'profile', { profile: pub(p) }); save();
        }
      }
      if (m.a === 'upgrade') { ensureProfile(p); const w = m.what; if (w === 'hut' || w === 'furn' || w === 'field') { const lv = p.fac[w] || 1; const cost = 200 * lv; if (lv >= 5) send(ws, 'tip', { msg: '已满级（5级）' }); else if (p.stones < cost) send(ws, 'tip', { msg: '灵石不足（升级需要 ' + cost + '）' }); else { p.stones -= cost; p.fac[w] = lv + 1; send(ws, 'tip', { msg: ({ hut: '洞府小屋', furn: '丹炉', field: '灵田' })[w] + ' 升到 ' + (lv + 1) + ' 级！' }); } send(ws, 'profile', { profile: pub(p) }); save(); } }
      if (m.a === 'sellzha') { ensureProfile(p); if ((p.zha || 0) > 0) { const g = p.zha * 15; p.stones += g; send(ws, 'tip', { msg: '丹渣卖了 ' + g + ' 灵石' }); p.zha = 0; sendInv(ws, p); } else send(ws, 'tip', { msg: '没有丹渣可卖' }); }
      if (m.a === 'sign' || m.a === 'train' || m.a === 'break') maybeEnc(p, ws);
      send(ws, 'profile', { profile: pub(p) });
      break;
    }
        case 'enterCave': {
      if (!p) return;
      let w = caveWorlds.get(ws.uid);
      if (!w) { w = new CaveWorld(p, ws); caveWorlds.set(ws.uid, w); }
      w.ws = ws; ws.inCave = true;
      send(ws, 'caveOn', {});
      break;
    }
    case 'leaveCave': { ws.inCave = false; break; }
    case 'caveAct': {
      const w = caveWorlds.get(ws.uid);
      if (!w || !p) return; ensureProfile(p);
      if (m.what === 'field') {
        if (!p.field) { if (p.stones < 50) { send(ws, 'tip', { msg: '灵石不足 50，种不了灵草' }); break; } p.stones -= 50; p.field = { readyAt: Date.now() + Math.round(FIELD_MS / ((p.fac && p.fac.field) || 1)) }; send(ws, 'tip', { msg: '灵田已播种，成熟后回来收获' }); }
        else if (Date.now() >= p.field.readyAt) { const r = Math.random(); p.field = null; if (r < 0.4) { p.elix[ELXS[ri(0, 2)]]++; send(ws, 'tip', { msg: '灵田收获：炼成一颗仙丹！' }); } else if (r < 0.7) { p.mats = (p.mats || 0) + 3; send(ws, 'tip', { msg: '灵田收获：丹材 +3' }); } else { const g = ri(80, 150); p.stones += g; send(ws, 'tip', { msg: '灵田收获：灵草卖了 ' + g + ' 灵石' }); } }
        else send(ws, 'tip', { msg: '灵草还没长好' });
        send(ws, 'profile', { profile: pub(p) }); sendInv(ws, p); save();
      }
      break;
    }
            case 'duelReq': {
      if (!p) return;
      const stake = clamp(Math.floor(+m.stake || 0), 0, 500);
      if (p.stones < stake) { send(ws, 'tip', { msg: '灵石不足，押不了这个彩头' }); break; }
            let tws = null;
      for (const c of clients) { if (c === ws || !c.uid) continue; const cp2 = profiles.get(c.uid); if (cp2 && cp2.name === String(m.target || '')) { tws = c; break; } }
      if (!tws) { send(ws, 'tip', { msg: '对手不在线（按私域显示名点名）' }); break; }
      const code = 'D' + (arenaSeq++);
      duelInvites.set(code, { from: p.uid, to: tws.uid, stake, bo3: !!m.bo3, open: false, at: now() });
      setTimeout(() => { if (duelInvites.has(code)) { duelInvites.delete(code); send(ws, 'tip', { msg: '约战邀请已过期' }); } }, 30000);
      send(tws, 'duelInvite', { code, from: p.name, stake, bo3: !!m.bo3 });
      send(ws, 'tip', { msg: '已向 ' + tws.profile.name + ' 发出约战邀请（30 秒内有效）' });
      break;
    }
    case 'duelOpen': {
      if (!p) return;
      const stake = clamp(Math.floor(+m.stake || 0), 0, 500);
      if (p.stones < stake) { send(ws, 'tip', { msg: '灵石不足，押不了这个彩头' }); break; }
      const code = 'D' + (arenaSeq++);
      duelInvites.set(code, { from: p.uid, to: null, stake, bo3: !!m.bo3, open: true, at: now() });
      send(ws, 'duelOpen', { code, stake });
      send(ws, 'tip', { msg: '公开约战房已开，房号 ' + code + '，把房号告诉对手来应战' });
      break;
    }
    case 'duelResp': {
      if (!p) return;
      const inv = duelInvites.get(m.code);
      if (!inv) { send(ws, 'tip', { msg: '邀请不存在或已过期' }); break; }
      if (inv.to && inv.to !== p.uid) { send(ws, 'tip', { msg: '这份邀请不是给你的' }); break; }
      if (inv.from === p.uid) { send(ws, 'tip', { msg: '不能跟自己打' }); break; }
      duelInvites.delete(m.code);
      const cp = profiles.get(inv.from);
      if (!m.ok) { const cws = wsByUid(inv.from); if (cws) send(cws, 'tip', { msg: p.name + ' 拒绝了你的约战' }); break; }
      if (!cp) break;
      if (cp.stones < inv.stake || p.stones < inv.stake) { send(ws, 'tip', { msg: '有一方灵石不足，彩头作废，本场无彩头开打' }); inv.stake = 0; }
      cp.stones -= inv.stake; p.stones -= inv.stake; save();
      startArena(cp, p, inv.stake, inv.bo3);
      break;
    }
    case 'duelWatch': {
      const ar = arenas.get(m.code);
      if (!ar) { send(ws, 'tip', { msg: '擂台不存在或已结束' }); break; }
      ar.watchers.add(ws); ws.watchArena = ar;
      send(ws, 'arenaOn', { code: ar.code, watch: 1, stake: ar.stake });
      send(ws, 'tip', { msg: '已入观战席（只能看和发弹幕，不能参战）' });
      break;
    }
    case 'enter': {
      if (!p) return;
      if (!p.systemId) p.systemId = rollSystem().id;
      if (ws.inMatch) return;
      let L = layerOf(p);
      if (m.challenge && L < 2) L = L + 1; // 越阶挑战:二次确认后手动选高一层;低层对高境界无入口(防炸鱼,不做压制系数)
      ws.room = roomList[L]; ws.layer = L;
      const R = ws.room;
      if (R.phase === 'settle') R.reset();
      R.addPlayer(ws); R.fillBots();
      send(ws, 'layer', { layer: L, name: LAYER_NAMES[L], humans: [...R.ents.values()].filter(e => e.kind === 'p').length });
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
      if (ws.inArena) { const ar = ws.inArena; const f = ar.fa.ws === ws ? ar.fa : ar.fb.ws === ws ? ar.fb : null; if (f) { f.input.mx = clamp(+m.mx || 0, -1, 1); f.input.my = clamp(+m.my || 0, -1, 1); f.input.atk = !!m.atk; } break; }
      if (ws.inCave) { const w = caveWorlds.get(ws.uid); if (w) { w.input.mx = clamp(+m.mx || 0, -1, 1); w.input.my = clamp(+m.my || 0, -1, 1); w.input.atk = !!m.atk; w.input.dash = !!m.dash; if (m.ax !== undefined) { w.input.ax = +m.ax || 0; w.input.ay = +m.ay || 0; } } break; }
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
             case 'fuse': {
      if (!p) return; ensureProfile(p);
      const ia = p.eqBag.findIndex(x => x.iid === m.a), ib = p.eqBag.findIndex(x => x.iid === m.b);
      if (ia < 0 || ib < 0 || ia === ib) { send(ws, 'tip', { msg: '熔炼需要选择背包里的两件装备' }); break; }
      const A = p.eqBag[ia], B = p.eqBag[ib];
      if (A.slot !== 'wp' || B.slot !== 'wp') { send(ws, 'tip', { msg: '熔炉只收武器' }); break; }
      if (p.stones < 60) { send(ws, 'tip', { msg: '灵石不足（熔炼需要 60）' }); break; }
      p.stones -= 60;
      p.eqBag = p.eqBag.filter(x => x.iid !== m.a && x.iid !== m.b);
      let q = Math.max(A.q, B.q); if (Math.random() < 0.12) q = Math.min(6, q + 1);
      const base = genItem('wp', q);
      const pool = [...(A.affixes || []), ...(B.affixes || [])];
      const seen = new Set(); const affs = [];
      while (affs.length < base.affixes.length && pool.length) { const cand = pool.splice(ri(0, pool.length - 1), 1)[0]; if (seen.has(cand.k)) continue; seen.add(cand.k); affs.push({ k: cand.k, v: cand.v }); }
      if (affs.length) { const mi = ri(0, affs.length - 1); const def = AFFIX_POOL[affs[mi].k]; affs[mi] = { k: affs[mi].k, v: def && def.flat ? Math.round(affs[mi].v * 1.3 * 10) / 10 : Math.round(affs[mi].v * 1.3 * 1000) / 1000 }; }
      base.affixes = affs.length ? affs : base.affixes;
      if ((A.fx || B.fx) && Math.random() < 0.5) base.fx = (A.fx || B.fx);
      p.eqBag.push(base);
      send(ws, 'fused', { item: base }); sendInv(ws, p); send(ws, 'profile', { profile: pub(p) }); save();
      break;
    }
    case 'fuseAll': {
      if (!p) return; ensureProfile(p);
      let pairs = 0;
      for (;;) {
        const lows = p.eqBag.filter(x => x.slot === 'wp' && x.q <= 2);
        if (lows.length < 2 || p.stones < 30) break;
        const A = lows[0], B = lows[1];
        p.stones -= 30;
        p.eqBag = p.eqBag.filter(x => x.iid !== A.iid && x.iid !== B.iid);
        let q = Math.max(A.q, B.q); if (Math.random() < 0.12) q = Math.min(6, q + 1);
        p.eqBag.push(genItem('wp', q));
        pairs++;
      }
      send(ws, 'tip', { msg: pairs ? ('一键熔炼完成 ' + pairs + ' 组') : '没有可熔炼的低品武器（需背包里至少 2 把凡/灵品武器且灵石≥30）' });
      sendInv(ws, p); send(ws, 'profile', { profile: pub(p) }); save();
      break;
    }
    case 'alchemy': {
      if (!p) return; ensureProfile(p);
      const REC = { py: { mats: 3, rate: 0.7, name: '培元丹' }, xs: { mats: 5, rate: 0.7, name: '洗髓丹' }, hp: { mats: 2, rate: 0.75, name: '回血丹' }, rage: { mats: 3, rate: 0.75, name: '狂暴丹' } };
      const rc = REC[m.recipe];
      if (!rc) break;
      if ((p.mats || 0) < rc.mats) { send(ws, 'tip', { msg: '丹材不足（需要 ' + rc.mats + '，当前 ' + (p.mats || 0) + '）' }); break; }
      p.mats -= rc.mats;
            const ok = Math.random() < Math.min(0.95, rc.rate + (((p.fac && p.fac.furn) || 1) - 1) * 0.05); // 丹炉等级+5%/级
      let boom = false;
      if (ok) {
        if (m.recipe === 'py') p.elix.py++;
        else if (m.recipe === 'xs') p.elix.xs++;
        else if (m.recipe === 'hp') p.medBag.hp++;
        else if (m.recipe === 'rage') p.medBag.rage++;
        send(ws, 'tip', { msg: '炼丹成功！【' + rc.name + '】+1' });
      } else {
        p.zha = (p.zha || 0) + 1;
        if (Math.random() < 0.05) { boom = true; p.exp = Math.max(0, p.exp - 30); shout(2, '【全服】' + p.name + ' 炼丹炸炉了！脸都熏黑了，围观群众笑出声', null, '炸炉！'); }
        send(ws, 'tip', { msg: '炼丹失败，得到丹渣 +1' + (boom ? '，还炸炉了！修为 -30' : '') });
      }
      send(ws, 'alc', { ok, recipe: m.recipe, boom }); sendInv(ws, p); send(ws, 'profile', { profile: pub(p) }); save();
      break;
    }
    case 'curse': {
      const e = room.ents.get(ws.pid);
      if (e && e.curseFrom && !e.curseUsed) { const t = room.ents.get(e.curseFrom); e.curseUsed = 1; if (t) { t.buffs.curse = 20; if (t.ws) send(t.ws, 'tip', { msg: '你被 ' + e.name + ' 的魂魄诅咒了！20 秒内攻击 -20%' }); send(ws, 'tip', { msg: '诅咒已下：对方 20 秒攻击 -20%' }); } }
      break;
    }
    case 'guest': {
      if (!p || !p.pendingGuest) return;
      const g = p.pendingGuest; p.pendingGuest = null; ensureProfile(p);
      if (g.kind === 'merchant') {
        if (p.stones >= 80) { p.stones -= 80;
          if (Math.random() < 0.6) { const it = rollEq(ri(2, 4)); if (p.eqBag.length < BAG_MAX) { p.eqBag.push(it); sendInv(ws, p); send(ws, 'tip', { msg: '云游商人卖给你一件【' + it.name + '】' }); } else { p.stones += 80; send(ws, 'tip', { msg: '背包满了，商人摇头离去（灵石退回）' }); } }
          else { const kx = ELXS[ri(0, 2)]; p.elix[kx]++; sendInv(ws, p); send(ws, 'tip', { msg: '云游商人卖给你一颗【' + ELXN[kx] + '】' }); }
        } else send(ws, 'tip', { msg: '灵石不足（需要 80），商人转身离去' });
      }
      else if (g.kind === 'fortune') { p.fortune = drawFortune(); send(ws, 'tip', { msg: '算命先生为你重抽一签：' + p.fortune.label + '（' + p.fortune.desc + '）' }); }
      else if (g.kind === 'elder') {
        if (p.stones >= 30) { p.stones -= 30; const r = Math.random();
          if (r < 0.4) { const kx = ELXS[ri(0, 2)]; p.elix[kx]++; sendInv(ws, p); send(ws, 'tip', { msg: '老者喝美了，回赠一颗【' + ELXN[kx] + '】' }); }
          else if (r < 0.7) { const bk = ri(50, 120); p.stones += bk; send(ws, 'tip', { msg: '老者回赠 ' + bk + ' 灵石' }); }
          else { p.exp += 100; send(ws, 'tip', { msg: '老者指点迷津，修为 +100' }); }
        } else send(ws, 'tip', { msg: '灵石不足请老者喝酒（需要 30）' });
      }
      else if (g.kind === 'beast') {
        if (p.stones >= 20) { p.stones -= 20; const kx = ELXS[ri(0, 2)]; p.elix[kx]++; sendInv(ws, p); send(ws, 'tip', { msg: '小兽吃饱了，叼来一颗【' + ELXN[kx] + '】谢你' }); }
        else send(ws, 'tip', { msg: '灵石不足喂小兽（需要 20）' });
      }
      send(ws, 'profile', { profile: pub(p) }); save();
      break;
    }
    case 'encPick': {
      if (!p || !p.pendingEnc) return;
      const id = p.pendingEnc; p.pendingEnc = null; ensureProfile(p);
      const i = m.i | 0; const R = Math.random;
      const say = t => send(ws, 'tip', { msg: t });
      if (id === 'bag') { if (i === 0) { if (R() < 0.5) { p.stones += 120; say('储物袋里有 120 灵石！赚了'); } else { p.stones = Math.max(0, p.stones - 60); say('主人追来了！赔了 60 灵石才脱身'); } } else { p.exp += 30; say('你把储物袋挂回原处，修为 +30（心境稳了）'); } }
      else if (id === 'knock') { if (i === 0) { p.stones = Math.max(0, p.stones - 20); p.elix.py++; sendInv(ws, p); say('是位讨酒老者，喝完回赠一颗培元丹'); } else { p.exp += 10; say('你装睡到天亮，修为 +10'); } }
      else if (id === 'demon') { if (i === 0) { p.exp = Math.max(0, p.exp - 50); p.nextBuff = 'atk'; say('心魔被镇压！代价修为 -50，但下一局攻击 +4'); } else if (R() < 0.5) { p.exp += 150; say('你和心魔聊成了朋友，它送你修为 +150'); } else { p.exp = Math.max(0, p.exp - 80); say('心魔翻脸，修为 -80'); } }
      else if (id === 'field') { if (i === 0) { if (R() < 0.5) { p.stones += 100; say('抓到偷草贼！追回 100 灵石'); } else say('你蹲了一夜，贼没来，腿麻了'); } else { p.luck += 2; say('你放过了偷草的小兽，气运 +2'); } }
      else if (id === 'friend') { if (i === 0) { if (p.stones < 100) say('你囊中羞涩，旧友叹气离去'); else { p.stones -= 100; if (R() < 0.5) { p.stones += 150; say('旧友守信，还了 150 灵石'); } else say('旧友失联了……100 灵石打了水漂'); } } else { p.exp += 20; say('你婉拒了旧友，修为 +20（心无旁骛）'); } }
      else if (id === 'stove') { if (i === 0) { const kx = ELXS[ri(0, 2)]; p.elix[kx]++; sendInv(ws, p); say('炉里有一颗【' + ELXN[kx] + '】！'); } else { p.exp += 30; say('你绕开丹炉，修为 +30'); } }
      else if (id === 'auction') { if (i === 0) { if (p.stones < 150) say('灵石不足，拍品被别人拿走'); else if (p.eqBag.length >= BAG_MAX) say('背包满了，拍下也拿不走，只好放弃'); else { p.stones -= 150; const it = rollEq(ri(3, 4)); p.eqBag.push(it); sendInv(ws, p); say('拍下【' + it.name + '】！全场就你出价'); } } else say('你忍住没出手，钱包保住了'); }
      else if (id === 'realm') { if (i === 0) { p.nextBuff = 'shuang'; say('你闯入幻境又走出来，下一局开局爽值 +100'); } else { p.exp += 40; say('你退出幻境，修为 +40'); } }
      else if (id === 'beast') { if (i === 0) { if (p.stones >= 30) { p.stones -= 30; p.elix.xs++; sendInv(ws, p); say('小兽认你为主，回赠一颗洗髓丹'); } else say('灵石不足，小兽失望地走了'); } else { p.stones += 15; say('你把小兽的毛卖了 15 灵石（它瞪了你一眼）'); } }
      else if (id === 'pit') { if (i === 0) { if (R() < 0.5) { if (p.eqBag.length < BAG_MAX) { const it = rollEq(ri(2, 3)); p.eqBag.push(it); sendInv(ws, p); say('坑底有一件【' + it.name + '】！'); } else say('坑底有宝贝，可惜背包满了'); } else { p.exp = Math.max(0, p.exp - 40); say('坑壁塌了，你灰头土脸爬出来，修为 -40'); } } else say('你绕开陨石坑，无事发生'); }
      send(ws, 'profile', { profile: pub(p) }); save();
      break;
    }
    case 'evbuy': { const e = room.ents.get(ws.pid); if (!e || e.dead) break; const mv = room.evs.find(w => w.kind === 'merchant' && dst(e, w) < 90); if (!mv) { send(ws, 'tip', { msg: '附近没有神秘商人'}); break;} if (e.stones < 100) { send(ws, 'tip', { msg: '灵石不足（交易需要 100）'}); break;} e.stones -= 100; if (Math.random() < 0.6) { const it = rollEq(ri(2, 4)); if (p) { ensureProfile(p); if (p.eqBag.length < BAG_MAX) { p.eqBag.push(it); sendInv(ws, p);} else room.loot.push({ id: lid++, x: e.x + 30, y: e.y, kind: 'eq', item: it});} send(ws, 'tip', { msg: '商人掏出一件塞给你！'});} else { const kx = ELXS[ri(0, 2)]; if (p) { ensureProfile(p); p.elix[kx]++; sendInv(ws, p);} send(ws, 'tip', { msg: '商人塞给你一颗！'});} save(); break;}
 case 'equip': {
      if (!p) return;
      ensureProfile(p);
      const iid = +m.iid;
      if (!iid) { send(ws, 'tip', { msg: '装备不存在' }); break; }
      const idx = p.eqBag.findIndex(x => x.iid === iid);
      if (idx < 0) { send(ws, 'tip', { msg: '背包里没有这件装备' }); break; }
      const it = p.eqBag[idx]; p.eqBag.splice(idx, 1);
      const old = p.eqWear[it.slot]; if (old) p.eqBag.push(old);
      p.eqWear[it.slot] = it; save(); syncEq(ws, p); sendInv(ws, p);
      send(ws, 'tip', { msg: '已穿戴：' + it.name });
      break;
    }
    case 'unequip': {
      if (!p) return;
      ensureProfile(p);
      const slot = String(m.slot || '');
      const it = p.eqWear[slot];
      if (!it) break;
      if (p.eqBag.length >= BAG_MAX) { send(ws, 'tip', { msg: '背包已满，无法卸下' }); break; }
      p.eqWear[slot] = null; p.eqBag.push(it); save(); syncEq(ws, p); sendInv(ws, p);
      break;
    }
    case 'useMed': {
      const e = room.ents.get(ws.pid); if (!e || e.dead || e.ghost) return;
      const k = String(m.med || '');
      if (!MEDS.includes(k) || !e.meds || !(e.meds[k] > 0)) return;
      e.meds[k]--;
      if (k === 'hp') e.hp = Math.min(e.mhp, e.hp + e.mhp * 0.4);
      else if (k === 'en') e.en = 100;
      else if (k === 'rage') e.buffs.rage = 15;
      if (e.ws) { send(e.ws, 'fx', { k: 'heal', x: e.x, y: e.y }); sendInv(e.ws, p); }
      break;
    }
    case 'useElixir': {
      if (!p) return;
      ensureProfile(p);
      const k = String(m.elx || '');
      if (!ELXS.includes(k) || !(p.elix[k] > 0)) { send(ws, 'tip', { msg: '没有这种仙丹' }); break; }
      if (k === 'py') { p.elix.py--; p.exp += 200; send(ws, 'tip', { msg: '服用培元丹，修为+200' }); }
      else if (k === 'xs') {
        if (p.xsUsed >= XS_MAX) { send(ws, 'tip', { msg: '洗髓丹已达服用上限（' + XS_MAX + '颗）' }); break; }
        p.elix.xs--; p.xsUsed++; p.bonusAtk += 2; p.bonusHp += 20;
        const e2 = room.ents.get(ws.pid);
        if (e2) { e2.bonusAtk = p.bonusAtk; e2.bonusHp = p.bonusHp; const f = e2.hp / e2.mhp; room.calc(e2); e2.hp = Math.max(1, Math.round(f * e2.mhp)); }
        send(ws, 'tip', { msg: '服用洗髓丹：基础攻击+2、基础生命+20（' + p.xsUsed + '/' + XS_MAX + '）' });
      } else { send(ws, 'tip', { msg: '境界丹在私域突破时自动抵扣四成修为' }); break; }
      save(); send(ws, 'profile', { profile: pub(p) }); sendInv(ws, p);
      break;
    }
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
            if (ws.inArena && !ws.inArena.over) { const ar = ws.inArena; ar.matchEnd(ar.fa.ws === ws ? ar.fb : ar.fa); }
    if (ws.watchArena) ws.watchArena.watchers.delete(ws);
    if (ws.pid) { const R = ws.room || room; const e = R.ents.get(ws.pid); if (e && e.prof) { e.prof.stones += e.stones; } R.ents.delete(ws.pid); R.fillBots(); }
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
<title>三谦 · 万界系统</title>
<style>
*{box-sizing:border-box;-webkit-tap-highlight-color:transparent}
html,body{margin:0;height:100%;overflow:hidden;background:#070512;color:#ece9f7;font-family:system-ui,-apple-system,"PingFang SC","Microsoft YaHei",sans-serif;touch-action:none}
#c{position:fixed;inset:0;width:100vw;height:100vh;display:block;background:radial-gradient(circle at center,#17102e,#070512 80%)}
.hide{display:none!important}
.scr{position:fixed;inset:0;display:none;align-items:center;justify-content:center;background:rgba(4,3,12,.88);z-index:50;padding:14px;overflow:auto}
.scr.on{display:flex}
.pnl{width:min(560px,94vw);max-height:92vh;overflow:auto;background:linear-gradient(165deg,rgba(38,28,68,.92),rgba(13,10,26,.94));border:1px solid rgba(255,215,106,.45);border-radius:18px;padding:20px;box-shadow:0 0 60px rgba(140,90,255,.28),inset 0 0 40px rgba(255,215,106,.05);backdrop-filter:blur(8px);-webkit-backdrop-filter:blur(8px)}
.pnl.dark{background:linear-gradient(165deg,rgba(52,18,40,.94),rgba(13,8,20,.96));border-color:rgba(255,106,159,.5)}
h1{margin:0 0 6px;font-size:36px;letter-spacing:4px;background:linear-gradient(90deg,#ffe9a3,#ffd76a 30%,#ff6a9f 65%,#8a6aff);-webkit-background-clip:text;background-clip:text;color:transparent;text-shadow:0 0 34px rgba(255,215,106,.35);filter:drop-shadow(0 0 14px rgba(255,180,80,.45))}
h2{margin-top:0;color:#ffe9a3;letter-spacing:2px;text-shadow:0 0 12px rgba(255,215,106,.35)}
h3{color:#ffd76a}
.sub{color:#a79fd0;font-size:13px}
.tip{font-size:12px;color:#8b84b5;line-height:1.7}
input{width:100%;padding:12px;margin:8px 0;border-radius:10px;border:1px solid #4a3f78;background:rgba(10,8,24,.85);color:#fff;font-size:16px;outline:none}
input:focus{border-color:#ffd76a;box-shadow:0 0 10px rgba(255,215,106,.35)}
button{border:none;border-radius:12px;padding:12px 14px;font-size:15px;color:#fff;background:#332a5c;cursor:pointer;transition:transform .06s,filter .15s;box-shadow:0 2px 10px rgba(0,0,0,.35)}
button:active{transform:scale(.96)}
button:hover{filter:brightness(1.15)}
button.p{background:linear-gradient(90deg,#ff5f8f,#b45cff 55%,#ff9d5f);font-weight:bold;box-shadow:0 4px 18px rgba(255,95,160,.4)}
button.g{background:rgba(20,16,40,.6);border:1px solid #6a5aa8}
button.m{padding:6px 10px;font-size:12px;border-radius:9px}
button.huge{width:100%;padding:24px;font-size:28px}
.row{display:flex;gap:8px;flex-wrap:wrap;margin:10px 0}
.row button{flex:1;min-width:110px}
.mrow{display:flex;gap:6px;flex-wrap:wrap;margin:6px 0}
.mrow button{flex:1}
.card{margin:10px 0;padding:12px;border-radius:14px;background:rgba(10,9,26,.78);border:1px solid #4a3f78;line-height:1.7;font-size:14px;backdrop-filter:blur(4px)}
.t0{border-color:#ffd76a;box-shadow:0 0 26px rgba(255,215,106,.55)}
.t1{border-color:#ff7ab8;box-shadow:0 0 16px rgba(255,122,184,.35)}
.t2{border-color:#6ad1ff;box-shadow:0 0 12px rgba(106,209,255,.25)}
.t3{border-color:#8f9bbd}
.t4{border-color:#ff9db0;box-shadow:0 0 14px rgba(255,120,150,.3)}
.skl{margin-top:8px;border-top:1px dashed rgba(255,215,106,.35);padding-top:8px}
.skrow{margin:5px 0;line-height:1.55}
.skt{color:#ffd76a;font-weight:bold;margin-right:6px}
.skd{color:#c9c2ea;font-size:13px}
.info{font-size:14px;line-height:1.8;color:#d5cff2}
.chr{margin-top:10px;font-size:13px;line-height:1.9;color:#ffd76a;max-height:170px;overflow:auto}
.chap{margin:6px 0;padding:8px 12px;border:1px solid rgba(255,215,106,.4);border-radius:10px;background:linear-gradient(120deg,rgba(60,44,14,.5),rgba(20,16,40,.6));color:#ffe9a3}
.eqitem{display:flex;align-items:center;gap:10px;margin:6px 0;padding:8px 10px;border-radius:12px;background:rgba(12,10,28,.75);border:1px solid #3d3468}
.eqitem.q1{border-color:#cfd4e6}.eqitem.q2{border-color:#4dff88}.eqitem.q3{border-color:#4dc3ff}.eqitem.q4{border-color:#ffd76a;box-shadow:0 0 12px rgba(255,215,106,.35)}
.eqitem.dim{opacity:.55}
.eqic{flex:0 0 auto;width:36px;height:36px;border-radius:9px;display:flex;align-items:center;justify-content:center;font-size:16px;font-weight:bold;background:rgba(255,255,255,.07);border:1px solid rgba(255,255,255,.25);color:#ffe9a3}
.eqinf{flex:1;line-height:1.45;font-size:13px}
#hud{position:fixed;inset:0;pointer-events:none;z-index:20}
#top{position:absolute;top:6px;left:6px;right:6px;display:flex;gap:10px;align-items:center;font-size:13px;background:rgba(8,6,20,.62);padding:6px 10px;border-radius:12px;border:1px solid rgba(255,215,106,.25);pointer-events:auto;backdrop-filter:blur(6px)}
#lb{position:absolute;top:52px;left:6px;width:196px;background:rgba(8,6,20,.62);padding:8px;border-radius:12px;border:1px solid rgba(140,110,255,.3);font-size:12px;pointer-events:auto;backdrop-filter:blur(6px)}
#rb{position:absolute;top:52px;right:6px;width:176px;background:rgba(8,6,20,.62);padding:8px;border-radius:12px;border:1px solid rgba(140,110,255,.3);font-size:11px;backdrop-filter:blur(6px)}
.bar{position:relative;height:15px;background:#1c1836;border-radius:8px;overflow:hidden;margin:4px 0;border:1px solid rgba(255,255,255,.12)}
.bar>div{height:100%;width:100%;background:linear-gradient(90deg,#ff4d6d,#ff9d5f);transition:width .18s}
.bar::after{content:'';position:absolute;left:0;right:0;top:0;height:45%;background:linear-gradient(180deg,rgba(255,255,255,.35),transparent);pointer-events:none}
.bar.en>div{background:linear-gradient(90deg,#4dc3ff,#8a6aff)}
.bar.rd>div{background:#ff4d6d}
.bar span{position:absolute;inset:0;text-align:center;font-size:10px;line-height:15px;text-shadow:0 1px 2px #000;z-index:2}
.rt{color:#ffd76a;margin-bottom:4px;font-weight:bold;letter-spacing:1px}
.bdg{display:inline-block;padding:2px 9px;border-radius:20px;background:rgba(255,255,255,.09);border:1px solid rgba(255,255,255,.22);font-size:12px;margin:2px 2px 2px 0}
.bdg.gold{background:rgba(255,190,60,.16);border-color:rgba(255,215,106,.6);color:#ffd76a;font-weight:bold}
.bdg.pulse{animation:bdgp .45s}
@keyframes bdgp{0%{transform:scale(1)}40%{transform:scale(1.22)}100%{transform:scale(1)}}
.rk1{color:#ffd76a;font-weight:bold}.rk2{color:#e8ecff;font-weight:bold}.rk3{color:#ffb27a;font-weight:bold}
#feed{margin-top:8px;color:#a79fd0;line-height:1.5}
#ctl{position:absolute;left:0;right:0;bottom:0;height:200px;pointer-events:none}
#stk{position:absolute;left:22px;bottom:22px;width:128px;height:128px;border-radius:50%;background:rgba(255,255,255,.06);border:1px solid rgba(255,215,106,.3);pointer-events:auto}
#sti{position:absolute;left:39px;top:39px;width:50px;height:50px;border-radius:50%;background:rgba(255,215,106,.35);border:1px solid rgba(255,215,106,.6)}
#btns{position:absolute;right:16px;bottom:16px;width:190px;height:170px;pointer-events:auto}
.cb{position:absolute;border-radius:50%;width:64px;height:64px;font-size:13px;background:rgba(46,36,92,.88);border:1px solid rgba(255,255,255,.25)}
.cb.atk{right:0;bottom:28px;width:86px;height:86px;background:rgba(255,80,110,.88);box-shadow:0 0 18px rgba(255,80,110,.5)}
.cb.ult{right:92px;bottom:62px;background:rgba(255,160,60,.92);box-shadow:0 0 14px rgba(255,160,60,.5)}
#bDash{right:84px;bottom:0}
#bTaunt{right:154px;bottom:24px;width:52px;height:52px;font-size:11px}
#chat{position:absolute;left:6px;bottom:168px;width:210px;display:flex;gap:4px;pointer-events:auto}
#chat input{margin:0;padding:8px;font-size:12px}
#chat button{padding:8px}
#ban{position:fixed;top:20%;left:0;right:0;text-align:center;pointer-events:none;z-index:60}
.bi{display:inline-block;margin:4px auto;padding:10px 22px;border-radius:12px;font-size:17px;font-weight:bold;background:linear-gradient(120deg,rgba(30,20,60,.88),rgba(10,8,24,.88));border:1px solid #ffd76a;color:#ffd76a;box-shadow:0 6px 30px rgba(0,0,0,.5);animation:banIn .3s ease-out,pp 3.6s forwards}
.bi.evolve,.bi.possess,.bi.wangzha{font-size:21px;color:#ff8fc0;border-color:#ff6a9f;box-shadow:0 0 44px rgba(255,106,159,.65)}
.bi.boss{color:#ff7a6a;border-color:#ff4d6d}
.bi.act,.bi.settle{color:#a3e8ff;border-color:#6ad1ff}
@keyframes banIn{from{transform:translateY(-16px) scale(.85);opacity:0}to{transform:translateY(0) scale(1);opacity:1}}
@keyframes pp{0%{opacity:0}10%{opacity:1}80%{opacity:1}100%{opacity:0;transform:translateY(-20px)}}
#dm{position:fixed;inset:0;pointer-events:none;z-index:40;overflow:hidden}
.d{position:absolute;white-space:nowrap;font-size:15px;color:#fff;text-shadow:0 0 6px #000;animation:fl 7s linear forwards}
.d.taunt{color:#ff6a9f;font-weight:bold}
@keyframes fl{from{transform:translateX(100vw)}to{transform:translateX(-120%)}}
#tst{position:fixed;bottom:42%;left:0;right:0;text-align:center;pointer-events:none;z-index:60}
.ti{display:inline-block;padding:8px 18px;background:rgba(8,6,20,.8);border:1px solid rgba(106,209,255,.5);border-radius:10px;color:#6ad1ff;animation:pp 2s forwards}
#pt{display:flex;flex-direction:column;gap:6px;margin:10px 0}
#pt button{text-align:left;background:#3a1f3a}
#vig{position:fixed;inset:0;pointer-events:none;z-index:30;opacity:0;background:radial-gradient(ellipse at center,transparent 52%,rgba(255,26,48,.5) 100%);transition:opacity .25s}
#vig.on{opacity:1;animation:vigp 1.1s ease-in-out infinite}
@keyframes vigp{0%,100%{opacity:.5}50%{opacity:1}}
#bigtxt{position:fixed;top:16%;right:8%;z-index:61;pointer-events:none;font-size:44px;font-weight:bold;letter-spacing:10px;color:#ffd76a;writing-mode:vertical-rl;text-shadow:0 0 26px rgba(255,180,60,.8),0 0 6px #ff6a9f;opacity:0}
#bigtxt.on{animation:bigt 1.6s ease-out forwards}
@keyframes bigt{0%{opacity:0;transform:scale(1.6)}18%{opacity:1;transform:scale(1)}75%{opacity:1}100%{opacity:0;transform:translateY(-14px)}}
@media(max-width:720px){#rb{width:128px;font-size:10px}#lb{width:158px}#chat{width:158px}.bi{font-size:14px}h1{font-size:28px}#bigtxt{font-size:34px}}

/* 抽卡仪式/高光/进度条 */
@keyframes flipIn{from{transform:rotateY(88deg) scale(.92);opacity:0}to{transform:rotateY(0) scale(1);opacity:1}}
.card.flip{animation:flipIn .55s ease both;transform-origin:center}
@keyframes glowPulse{0%,100%{box-shadow:0 0 18px rgba(255,215,106,.35)}50%{box-shadow:0 0 46px rgba(255,215,106,.95)}}
.card.t0glow{animation:flipIn .55s ease both,glowPulse 1.1s ease .55s 2}
#flash{position:fixed;inset:0;pointer-events:none;opacity:0;z-index:55}
#flash.on{animation:flashA .5s ease-out}
@keyframes flashA{0%{opacity:0}25%{opacity:1}100%{opacity:0}}
.prog{height:10px;background:#14102a;border:1px solid #2c2350;border-radius:6px;overflow:hidden;margin:5px 0}
.prog>div{height:100%;background:linear-gradient(90deg,#b06aff,#ffd76a);border-radius:6px;transition:width .4s}
.offbar{background:linear-gradient(90deg,rgba(255,215,106,.25),rgba(255,215,106,.08));border:1px solid rgba(255,215,106,.5);color:#ffe9a3;border-radius:9px;padding:6px 10px;margin-bottom:8px;font-weight:bold}
#rk .me{display:inline-block;background:rgba(255,215,106,.22);border-radius:6px;padding:0 5px;color:#ffe9a3;font-weight:bold}
.grow{margin-top:10px;text-align:left}
.mystery{color:#ff9ecb;font-style:italic}

/* 狗血特效/全服通报/异象氛围/突发事件 */
#narr{position:fixed;left:50%;bottom:12%;transform:translateX(-50%);z-index:58;font-size:19px;letter-spacing:3px;color:#ffe9a3;text-shadow:0 2px 12px #000,0 0 22px rgba(255,180,60,.5);opacity:0;transition:opacity .5s;pointer-events:none;font-weight:bold;white-space:nowrap}
#narr.on{opacity:1}
#glob{position:fixed;top:8px;left:50%;transform:translateX(-50%);z-index:59;background:rgba(10,6,24,.85);border:1px solid rgba(255,215,106,.55);color:#ffe9a3;border-radius:999px;padding:4px 14px;font-size:12px;opacity:0;transition:opacity .4s;pointer-events:none;max-width:92vw;text-align:center}
#glob.on{opacity:1}
#omenfx{position:fixed;inset:0;pointer-events:none;z-index:40;opacity:0;transition:opacity .8s}
#omenfx.on{opacity:1}
#omenfx.bloodmoon{background:radial-gradient(circle,transparent 55%,rgba(200,10,40,.42))}
#omenfx.thunder{background:radial-gradient(circle,transparent 60%,rgba(140,160,255,.25))}
#omenfx.tide{background:radial-gradient(circle,transparent 60%,rgba(60,255,200,.20))}
#omenfx.chestrain{background:radial-gradient(circle,transparent 60%,rgba(255,200,60,.25))}
#omenfx.demon{background:radial-gradient(circle,transparent 55%,rgba(160,40,220,.30))}
#omenfx.chosen{background:radial-gradient(circle,transparent 60%,rgba(255,215,106,.28))}
#c.grey{filter:grayscale(.92) brightness(.75)}
#c.inv{filter:invert(.85) hue-rotate(180deg)}
#c{transition:filter .25s}
.petal{position:fixed;top:-24px;width:15px;height:11px;background:radial-gradient(circle at 35% 35%,#ffd3e8,#ff6a9f);border-radius:70% 4px 70% 4px;z-index:57;pointer-events:none;animation:petalFall linear forwards}
@keyframes petalFall{to{transform:translateY(108vh) rotate(560deg)}}
.dmk{position:fixed;top:-30px;z-index:57;pointer-events:none;font-weight:bold;font-size:15px;color:#ff5f6a;text-shadow:0 0 8px rgba(255,60,80,.8);animation:dmkFall linear forwards;writing-mode:vertical-rl}
.dmk.gold{color:#ffd76a;text-shadow:0 0 8px rgba(255,190,60,.9)}
@keyframes dmkFall{to{transform:translateY(110vh)}}
.bi.shout{background:linear-gradient(90deg,rgba(255,46,136,.92),rgba(255,170,40,.92));border:1px solid #ffe9a3;font-size:16px;color:#fff}
#bigtxt{font-size:56px;text-shadow:0 0 34px rgba(255,180,60,.95),0 0 8px #ff6a9f,2px 2px 0 #7a1030,-2px -2px 0 #7a1030}
#bigtxt.on{animation:slamA 1.2s ease both}
@keyframes slamA{0%{transform:scale(2.7);opacity:0}16%{transform:scale(1);opacity:1}78%{opacity:1}100%{transform:translateY(-34px) scale(.97);opacity:0}}

/* 美术定调:更鲜艳热闹(红金大字报) */
#ban .bi{background:linear-gradient(90deg,rgba(214,16,44,.94),rgba(255,94,40,.94));color:#ffe9a3;border:1px solid #ffd76a;box-shadow:0 0 22px rgba(255,120,40,.55);font-weight:bold}
button.p,.p{background:linear-gradient(135deg,#ff3d2e,#ff9d2e);border:1px solid #ffd76a;color:#fff8e6;box-shadow:0 4px 18px rgba(255,90,40,.45)}
h1{text-shadow:0 0 34px rgba(255,190,60,.95),0 2px 0 #7a1030,0 0 90px rgba(255,80,40,.6)}
h2{color:#ffd76a;text-shadow:0 0 16px rgba(255,190,60,.7)}
.card.t0{animation:glowPulse 1.05s ease-in-out infinite alternate}
#sv .bdg,#lb .bdg{box-shadow:0 0 12px rgba(255,190,60,.35)}
.eqitem.q5{border-color:#ff4d4d;box-shadow:0 0 12px rgba(255,77,77,.4)}
.eqitem.q6{border-color:#e26aff;box-shadow:0 0 14px rgba(226,106,255,.55)}
#furnFx{height:0;overflow:hidden;background:radial-gradient(circle,rgba(255,140,40,.85),transparent 70%);border-radius:10px;transition:height .3s}
#furnFx.on{height:44px}
#alcbar{height:8px;background:#14102a;border:1px solid #2c2350;border-radius:5px;overflow:hidden;margin:6px 0}
#alcbar>div{height:100%;width:0;background:linear-gradient(90deg,#ff9d2e,#ff3d2e)}
#alcbar.go>div{animation:fireUp .9s ease forwards}
@keyframes fireUp{from{width:4%}to{width:100%}}
.tribfx{position:fixed;inset:0;z-index:80;display:flex;align-items:center;justify-content:center;font-size:52px;font-weight:bold;letter-spacing:12px;pointer-events:none;animation:tribA 1.6s ease forwards}
.tribfx.ok{color:#ffd76a;text-shadow:0 0 60px rgba(255,200,60,.95);background:radial-gradient(circle,rgba(255,220,120,.25),rgba(60,40,120,.35))}
.tribfx.bad{color:#c9d2ea;text-shadow:0 0 60px rgba(140,160,255,.9);background:radial-gradient(circle,rgba(80,90,160,.3),rgba(10,8,30,.55))}
@keyframes tribA{0%{opacity:0}12%{opacity:1}80%{opacity:1}100%{opacity:0}}
#caveBar{position:fixed;top:calc(8px + env(safe-area-inset-top));left:50%;transform:translateX(-50%);z-index:35;display:flex;gap:6px;align-items:center;background:rgba(16,12,36,.85);border:1px solid #4a3a8a;border-radius:12px;padding:6px 8px}
#caveBar.hide{display:none}
#bAtk{width:78px!important;height:78px;border-radius:50%!important;right:16px;bottom:16px;font-size:17px}
#bUlt{width:62px;height:62px;border-radius:50%!important;right:106px;bottom:58px}
#bDash{width:56px;height:56px;border-radius:50%!important;right:26px;bottom:106px}

/* 横屏支持:安全区 + 竖屏旋转提示 + 洞府/擂台只显示操作区 */
#top{top:calc(6px + env(safe-area-inset-top));left:calc(6px + env(safe-area-inset-left));right:calc(6px + env(safe-area-inset-right))}
#lb{top:calc(52px + env(safe-area-inset-top));left:calc(6px + env(safe-area-inset-left))}
#rb{top:calc(52px + env(safe-area-inset-top));right:calc(6px + env(safe-area-inset-right))}
#stk{left:calc(22px + env(safe-area-inset-left));bottom:calc(22px + env(safe-area-inset-bottom))}
#btns{right:calc(16px + env(safe-area-inset-right));bottom:calc(16px + env(safe-area-inset-bottom))}
#chat{left:calc(6px + env(safe-area-inset-left));bottom:calc(168px + env(safe-area-inset-bottom))}
#hud.ctlonly #top,#hud.ctlonly #lb,#hud.ctlonly #rb,#hud.ctlonly #chat{display:none}
#rotTip{position:fixed;top:calc(54px + env(safe-area-inset-top));left:50%;transform:translateX(-50%);z-index:45;background:rgba(24,12,48,.82);border:1px solid rgba(255,215,106,.55);color:#ffe9a3;border-radius:999px;padding:5px 16px;font-size:12px;letter-spacing:1px;pointer-events:none;display:none;white-space:nowrap;box-shadow:0 4px 18px rgba(0,0,0,.45)}
#rotTip.on{display:block}
@media(orientation:landscape) and (max-height:620px){
#lb{width:172px;font-size:11px;max-height:calc(100vh - 130px);overflow:hidden}
#rb{width:150px;font-size:10px;max-height:calc(100vh - 130px);overflow:hidden}
#feed{display:none}
#chat{display:none}
#narr{bottom:22%}
#ban{top:12%}
}
</style></head><body>
<canvas id="c"></canvas><div id="dm"></div><div id="ban"></div><div id="tst"></div><div id="vig"></div><div id="caveBar" class="hide"><button class="m" id="cbSign">签到</button><button class="m" id="cbTrain">闭关</button><button class="m" id="cbBreak">突破</button><button class="m" id="cbAct" style="display:none"></button><button class="m" id="cbLeave">回私域菜单</button><span id="cbInfo" class="sub"></span></div><div id="bigtxt"></div><div id="flash"></div><div id="narr"></div><div id="glob"></div><div id="omenfx"></div><div id="rotTip">旋转手机 · 横屏打斗更爽</div>
<section id="sEnc" class="scr"><div class="pnl"><h2 id="encTitle">奇遇</h2><div id="encBody" class="sub"></div><div id="encOpts"></div></div></section>

<section id="sLogin" class="scr on"><div class="pnl">
<h1>三谦 · 万界系统</h1><p class="sub">开局一个系统 · 手机电脑同服乱斗 · 120种系统</p>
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
<div class="row"><button id="bEnterCave" class="p">进入洞府小世界</button></div><div class="row"><button id="bSign" class="p">今日签到</button><button id="bTrain" class="p">闭关修炼</button><button id="bBreak" class="p">突破境界</button><button id="bAscend" class="g">飞升（207层）</button><button id="bReroll2" class="g">重抽系统</button><button id="bPlant" class="g">灵田播种(50)</button><button id="bHarvest" class="g">收获灵田</button></div>
<div class="row"><button id="bCaveEnter" class="p">进入乱斗</button><button id="bReroll" class="g">重抽系统</button></div>
<div class="sub" style="margin:4px 0">私域是你的主养成场：修炼变强，去秘境抢奇缘。</div><div id="duelRow" class="card t4" style="margin:8px 0"><b>约战擂台</b> <span class="sub" id="duelRec"></span><div class="mrow"><input id="duTarget" placeholder="对手名字（在线）" style="width:130px"/><input id="duStake" type="number" value="0" min="0" max="500" style="width:70px"/><button class="m" id="bDuelReq">点名约战</button><button class="m" id="bDuelOpen">开公开房</button><input id="duCode" placeholder="房号" style="width:70px"/><button class="m" id="bDuelJoin">应战/观战</button></div><div class="sub">彩头上限 500 灵石，服务端托管，赢家全得。观战输房号点「应战/观战」先进观战席。</div></div><div id="facRow"></div><div id="guest"></div><div id="alc"></div><div id="cs"></div><div id="caveInv"></div><div id="cc" class="chr"></div>
</div></section>

<section id="hud" class="hide">
<div id="top"><span id="act">第一幕</span><span id="tm">06:00</span><span id="al">存活40</span><button id="bLeave" class="m">回私域</button><button id="bMute" class="m">音效：开</button></div>
<div id="lb"><div id="pn"></div><div id="rm"></div><div class="bar"><div id="hpf"></div><span id="hpt"></span></div><div class="bar en"><div id="enf"></div></div><div id="sv"></div><div id="sy" style="margin:4px 0"></div><button id="bBurn" class="m">燃烧爽值突破(B)</button>
<div class="mrow"><button id="bMedHp" class="m">回血丹 ×0</button><button id="bMedEn" class="m">回气丹 ×0</button><button id="bMedRage" class="m">狂暴丹 ×0</button></div>
<div class="mrow"><button id="bBag" class="m">背包</button><button id="bSkill" class="m">技能</button></div><div id="quest" class="sub" style="margin-top:4px;color:#ffe9a3"></div></div>
<div id="rb"><div class="rt">天骄榜</div><div id="rk"></div><div id="feed"></div></div>
<div id="ctl"><div id="stk"><div id="sti"></div></div><div id="btns">
<button id="bTaunt" class="cb">嘲讽</button><button id="bDash" class="cb">闪避</button><button id="bUlt" class="cb ult">大招</button><button id="bAtk" class="cb atk">攻击</button>
</div></div>
<div id="chat"><input id="cin" maxlength="30" placeholder="发弹幕，给主角护盾"/><button id="bChat">发</button></div>
</section>

<section id="sDead" class="scr"><div class="pnl dark">
<h2>你已陨落</h2><p id="di" class="sub"></p><p class="sub">魂游状态：靠近残血目标，夺舍重生！</p>
<div id="pt"></div><div class="row"><button id="bReb" class="p">地府投胎</button><button id="bGho" class="g">转修鬼道</button><button id="bCurse" class="g hide">诅咒夺舍者！</button></div>
</div></section>

<section id="sDuel" class="scr"><div class="pnl dark">
<h2 id="dt">意志对抗</h2><p class="sub">疯狂点击，抢夺肉身！</p>
<div><span class="sub">你</span><div class="bar"><div id="dmy"></div></div></div>
<div><span class="sub">对方</span><div class="bar rd"><div id="dth"></div></div></div>
<button id="bTap" class="p huge">夺！</button>
</div></section>

<section id="sSet" class="scr"><div class="pnl">
<h2>本集终</h2><div id="sr" class="info"></div><h3>你的章回爽文</h3><div id="ss" class="chr"></div><div id="sw" class="info"></div>
<button id="bNext" class="p" style="width:100%">再来一局（保留当前系统）</button><button id="bAgain2" class="p" style="width:100%;margin-top:8px;background:linear-gradient(135deg,#8a2be2,#ff2e88)">再来一局 · 重抽新系统</button><button id="bSetCave" class="g" style="width:100%;margin-top:8px">回私域消化战果</button>
</div></section>

<section id="sBag" class="scr"><div class="pnl">
<h2>背包</h2><div id="furnFx"></div><div id="bagList"></div><div class="mrow"><button id="bFuse" class="p">熔炼所选两件武器（60灵石）</button><button id="bFuseAll" class="g">一键熔炼低品</button></div><div id="fuseSel" class="sub">熔炼：点背包武器上的「选」挑两件</div>
<button class="g" style="width:100%;margin-top:10px" onclick="document.getElementById('sBag').classList.remove('on')">关闭</button>
</div></section>

<section id="sSkill" class="scr"><div class="pnl">
<h2>我的系统技能</h2><div id="skillBody"></div>
<button class="g" style="width:100%;margin-top:10px" onclick="document.getElementById('sSkill').classList.remove('on')">关闭</button>
</div></section>

<script>
var cv=document.getElementById('c'),cx=cv.getContext('2d');
var ws=null,uid=localStorage.getItem('wj_uid'),myName=localStorage.getItem('wj_name')||'';
var acct=localStorage.getItem('wj_username')||null;
var S=null,prof=null,sys=null,INV=null,inMatch=false,cam={x:1200,y:1200,z:1},mouse={x:0,y:0,down:false,on:false},keys={},inp={atk:false,ult:false,dash:false},sv={x:0,y:0},parts=[],floats=[],rings=[],pillars=[],ghosts=[],views={};
var lastAim={x:1,y:0},lastMove={x:0,y:0},dispSv=null,shakeT=0,shakeMag=0,bgC=null,bgAct=0;
function $(i){return document.getElementById(i)}
function show(i){var a=document.querySelectorAll('.scr');for(var k=0;k<a.length;k++)a[k].classList.remove('on');if(i)$(i).classList.add('on')}
function updAcct(){var st=$('acctState');if(!st)return;var logged=!!acct;
st.textContent=logged?('已登录：'+acct):'游客（未绑定账号）';st.style.color=logged?'#7dff9a':'#6ad1ff';
$('au').classList.toggle('hide',logged);$('ap').classList.toggle('hide',logged);
$('bAcctLogin').classList.toggle('hide',logged);$('bAcctReg').classList.toggle('hide',logged);
$('bAcctOut').classList.toggle('hide',!logged);
if(logged){$('ap').value='';$('au').value=acct}}
function toast(t){var d=document.createElement('div');d.className='ti';d.textContent=t;$('tst').appendChild(d);setTimeout(function(){d.remove()},2000)}
var banSeen={};
function ban(m){if(!m||!m.text)return;var n=Date.now();if(banSeen[m.text]&&n-banSeen[m.text]<3000)return;banSeen[m.text]=n;
var box=$('ban');if(box.children.length>=3)return;
var d=document.createElement('div');d.className='bi '+(m.type||'')+(m.style&&m.style!=='default'?' sty-'+m.style:'');d.textContent=m.text;box.appendChild(d);setTimeout(function(){d.remove()},3600);if(m.type==='face')dmkRain(['卧槽！','活该！','打脸现场！','哈哈哈'],true)}
var bigQ=[],bigBusy=false;
function bigText(t){if(bigQ.length<3)bigQ.push(t);pumpBig()}
function pumpBig(){if(bigBusy||!bigQ.length)return;bigBusy=true;var b=$('bigtxt');b.textContent=bigQ.shift();b.classList.remove('on');void b.offsetWidth;b.classList.add('on');setTimeout(function(){b.classList.remove('on');bigBusy=false;pumpBig()},1200)}
function shake(mag){shakeT=performance.now()+140;shakeMag=mag}
function dm(f,t,k){var d=document.createElement('div');d.className='d '+(k||'');d.textContent=f+'：'+t;d.style.top=(8+Math.random()*62)+'%';$('dm').appendChild(d);setTimeout(function(){d.remove()},7000)}
function rz(){var d=Math.min(2,window.devicePixelRatio||1);cv.width=Math.round(innerWidth*d);cv.height=Math.round(innerHeight*d);cx.setTransform(d,0,0,d,0,0)}
addEventListener('resize',rz);addEventListener('orientationchange',function(){rz();setTimeout(rz,260)});rz();
/* 进游戏自动横屏:借点击手势全屏+锁横屏;不支持的设备(iOS Safari)静默降级为旋转提示条 */
function goLand(){try{
if(!('ontouchstart' in window))return;
if(Math.min(screen.width||9999,screen.height||9999)>860)return;
var lock=function(){try{if(window.screen&&screen.orientation&&screen.orientation.lock){var q=screen.orientation.lock('landscape');if(q&&q.catch)q.catch(function(){})}}catch(e){}};
var el=document.documentElement,p=null;
if(el.requestFullscreen)p=el.requestFullscreen();
else if(el.webkitRequestFullscreen)p=el.webkitRequestFullscreen();
if(p&&p.then)p.then(lock).catch(function(){lock()});
else lock();
}catch(e){}}
function exitLand(){try{if(window.screen&&screen.orientation&&screen.orientation.unlock)screen.orientation.unlock()}catch(e){}
try{if(document.fullscreenElement&&document.exitFullscreen){var p=document.exitFullscreen();if(p&&p.catch)p.catch(function(){})}}catch(e){}}
/* ---------------- 音效(WebAudio 合成,无素材) ---------------- */
var AC=null,muted=false,noiseBuf=null,sfxLast={};var OFF={exp:0,h:0};
function au(){if(!AC){try{AC=new (window.AudioContext||window.webkitAudioContext)()}catch(e){AC=null}}if(AC&&AC.state==='suspended')AC.resume();return AC}
function tone(f0,f1,dur,type,vol,delay){if(muted||!au())return;var t=AC.currentTime+(delay||0);var o=AC.createOscillator(),g=AC.createGain();o.type=type||'sine';o.frequency.setValueAtTime(f0,t);o.frequency.exponentialRampToValueAtTime(Math.max(30,f1),t+dur);g.gain.setValueAtTime(vol||0.07,t);g.gain.exponentialRampToValueAtTime(0.001,t+dur);o.connect(g);g.connect(AC.destination);o.start(t);o.stop(t+dur+0.03)}
function noiseS(dur,vol,f0,f1){if(muted||!au())return;if(!noiseBuf){noiseBuf=AC.createBuffer(1,AC.sampleRate*0.5,AC.sampleRate);var dd=noiseBuf.getChannelData(0);for(var i=0;i<dd.length;i++)dd[i]=Math.random()*2-1}
var s=AC.createBufferSource();s.buffer=noiseBuf;var f=AC.createBiquadFilter();f.type='bandpass';var t=AC.currentTime;f.frequency.setValueAtTime(f0,t);f.frequency.exponentialRampToValueAtTime(Math.max(40,f1),t+dur);var g=AC.createGain();g.gain.setValueAtTime(vol,t);g.gain.exponentialRampToValueAtTime(0.001,t+dur);s.connect(f);f.connect(g);g.connect(AC.destination);s.start();s.stop(t+dur+0.03)}
function sfx(n){if(muted)return;var t=Date.now(),gap=n==='whoosh'?260:n==='thock'?90:110;if(sfxLast[n]&&t-sfxLast[n]<gap)return;sfxLast[n]=t;
if(n==='click')tone(660,520,0.06,'square',0.035);
else if(n==='whoosh')noiseS(0.16,0.09,1800,300);
else if(n==='thock')tone(180,70,0.09,'sine',0.13);
else if(n==='chime'){tone(880,880,0.12,'sine',0.07);tone(1318,1318,0.22,'sine',0.06,0.07)}
else if(n==='ding')tone(1560,1500,0.15,'sine',0.05);
else if(n==='boom'){noiseS(0.4,0.15,420,60);tone(120,40,0.4,'sine',0.13)}
else if(n==='heal')tone(520,880,0.18,'sine',0.05)}
addEventListener('pointerdown',function(){au()});
document.addEventListener('click',function(e){if(e.target&&e.target.tagName==='BUTTON')sfx('click')});
/* ---------------- 技能中文词典(按服务端真实实现) ---------------- */
var PASSIVE_CN={
sign:{n:'签到',d:'签到流核心：大招签到时周围敌人越多，修为与爽值奖励越丰厚'},
devour:{n:'吞噬',d:'击杀敌人叠加吞噬层数，每层生命与攻击+3%'},
growth:{n:'成长',d:'战斗中持续自动获得修为，越拖越强'},
lowhp:{n:'绝境',d:'血量越低伤害越高，残血时最高+140%'},
stealth:{n:'潜行',d:'隐身后下一次攻击伤害+120%，出手即现形'},
share:{n:'共济',d:'身边人数越多护盾涨得越快，每秒按附近人数回复护盾'},
luck:{n:'气运',d:'拾取宝物品质+1档，机缘更佳'},
appraise:{n:'鉴宝',d:'拾取宝物品质+1档'},
predict:{n:'预知',d:'预知天机、料敌先机，该系统以大招见长'},
revive:{n:'回溯',d:'首次死亡不死，原地复活并恢复40%生命（每局一次）'},
reborn:{n:'轮回',d:'死亡后保留80%修为（普通为50%），重生更快成型'},
ghost:{n:'魂体',d:'死后魂游45秒（普通30秒），可夺舍血量65%以下的目标（普通35%）'},
minion:{n:'分身',d:'每25秒自动召唤一个分身协助作战'},
face:{n:'打脸',d:'攻击嘲讽过你的人，伤害+80%'},
firsthit:{n:'首击',d:'对每个敌人的第一次攻击伤害×3'},
trap:{n:'埋雷',d:'攻击时25%概率在脚下埋雷，敌人踩中受伤'},
turtle:{n:'龟息',d:'每3秒积攒6点护盾'},
barrage:{n:'弹幕护体',d:'围观弹幕化作护盾，每秒+4护盾'},
reflect:{n:'反伤',d:'受到的伤害20%反弹给攻击者'},
swap:{n:'换命',d:'换命流核心：以大招与最近敌人交换双方生命百分比'},
fake:{n:'真假难辨',d:'拾取宝物五五开：要么是破碗，要么直接极品品质'},
loading:{n:'加载中',d:'前期白板，对局进行到120秒时系统加载完成，直接觉醒进化'},
lifesteal:{n:'吸血',d:'造成伤害的25%转化为自身生命'},
execute:{n:'处刑',d:'攻击残血敌人（生命低于35%）伤害+80%'},
none:{n:'无被动',d:'没有被动加成，全靠大招与操作'}};
var ULT_CN={
sign:{n:'绝境签到',d:'吟唱1.2秒，按周围敌人数获得大量修为与爽值，并回复20%生命'},
devour:{n:'吞噬爆发',d:'对周围敌人造成180%攻击伤害，每命中一个回复8%生命'},
time:{n:'时停领域',d:'使周围敌人减速3秒，自身无敌0.8秒'},
flag:{n:'立Flag',d:'当众立下三招斩人Flag，爽值+50，气势拉满'},
summon:{n:'万千化身',d:'召唤2个分身协助作战，分身存在25秒'},
blink:{n:'闪烁突袭',d:'瞬移到最近敌人身边，造成300%攻击伤害并短暂无敌'},
heal:{n:'回春',d:'回复45%生命，并获得80点护盾'},
shield:{n:'玄武护体',d:'获得大量护盾（200+等级×20），并进入龟息减伤4秒'},
meteor:{n:'引动天雷',d:'对周围敌人造成250%攻击的范围天雷伤害'},
execute:{n:'当众处刑',d:'对周围敌人造成伤害，残血（低于45%）目标承受400%攻击'},
stealth:{n:'隐身遁形',d:'进入隐身并加速4秒，下一次攻击伤害大增'},
reveal:{n:'天眼通',d:'对周围敌人造成80%攻击伤害，爽值+60'},
berserk:{n:'狂暴',d:'进入狂暴6秒（伤害+70%），并回复15%生命'},
swap:{n:'换命',d:'与最近敌人交换双方生命百分比'},
charge:{n:'蓄力爆发',d:'能量直接回满，并获得220修为'},
revive:{n:'回溯重生',d:'与复活被动联动的保命大招，绝境翻盘'}};
function pc(c){return PASSIVE_CN[c]||{n:c,d:''}}
function uc(c){return ULT_CN[c]||{n:c,d:''}}
function condText(c){if(!c)return '';var v=c.v;switch(c.k){
case 'kill':return '累计击杀 '+v+' 名敌人';case 'lowkill':return '残血反杀 '+v+' 次';
case 'taunted':return '被嘲讽 '+v+' 次';case 'time':return '对局进行到 '+v+' 秒';
case 'loot':return '拾取宝物 '+v+' 件';case 'death':return '死亡 '+v+' 次';
case 'possess':return '夺舍成功 '+v+' 次';case 'neardeath':return '濒临死亡 '+v+' 次';
case 'hurt':return '累计承受 '+v+' 点伤害';case 'shuang':return '爽值达到 '+v;}return c.k+' '+v}
function skillHTML(s){if(!s)return '';var p=pc(s.passive),u=uc(s.ult),ep=pc(s.evoPassive);
return '<div class="skl"><div class="skrow"><span class="skt">'+p.n+'</span><span class="skd">'+p.d+'</span></div>'
+'<div class="skrow"><span class="skt">'+u.n+'</span><span class="skd">'+u.d+'（耗能50 · CD 9秒，觉醒后5秒）</span></div>'
+(s.tier===4?'<div class="skrow"><span class="skt">？？？</span><span class="skd mystery">此物不简单……机缘未至，不可说</span></div></div>':'<div class="skrow"><span class="skt">'+s.evoName+'</span><span class="skd">条件：'+condText(s.cond)+'；进化被动：'+ep.d+'</span></div></div>')}
function card(s){if(!s)return '';return '<div class="card t'+s.tier+'"><b></b> '+s.tierName+'<br/>流派：'+s.school+' · 代价：'+s.cost+skillHTML(s)+'<div class="skd" style="margin-top:4px">'+s.evoDesc+'</div></div>'}
/* ---------------- 道具渲染 ---------------- */
var SLOT_CN={wp:'武器',rb:'法袍',tr:'宝物'},STAT_CN={atk:'攻击',hp:'生命',spd:'移速'},QN=['凡品','灵品','宝品','仙品','神品','混沌'],QCLR=['#e8e8f0','#4dff88','#4dc3ff','#ffd76a','#ff4d4d','#e26aff'];
var AFF_CN={atk:'攻击',hp:'生命',spd:'移速',crit:'暴击率',cdmg:'暴伤',vamp:'吸血',enreg:'回气',shuang:'爽值',ultcd:'大招冷却',def:'减伤',thorn:'反伤',exp:'修为'};
function affTxt(a){if(a.k==='enreg')return '回气 +'+a.v+'/秒';if(a.k==='ultcd')return '大招冷却 -'+a.v+'秒';return (AFF_CN[a.k]||a.k)+' +'+Math.round(a.v*100)+'%'}
function affSum(it){var s={};if(it.affixes)it.affixes.forEach(function(a){s[a.k]=(s[a.k]||0)+a.v});else if(it.stat)s[it.stat]=it.pct||0;return s}
var MED_CN={hp:'回血丹',en:'回气丹',rage:'狂暴丹'},MED_D={hp:'回复40%生命',en:'能量直接回满',rage:'15秒内攻击+30%'};
var ELX_CN={py:'培元丹',xs:'洗髓丹',jj:'境界丹'},ELX_D={py:'服用后修为+200',xs:'永久基础攻击+2、生命+20（上限20颗）',jj:'私域突破时自动抵扣四成所需修为'};
function wpnType(n){if(!n)return 'jian';if(n.indexOf('剑')>=0)return 'jian';if(n.indexOf('刀')>=0)return 'dao';if(n.indexOf('枪')>=0)return 'qiang';if(n.indexOf('杖')>=0)return 'zhang';if(n.indexOf('扇')>=0)return 'shan';if(n.indexOf('鼎')>=0)return 'ding';if(n.indexOf('弓')>=0)return 'gong';if(n.indexOf('锤')>=0)return 'chui';return 'jian'}
var WPNG={jian:'剑',dao:'刀',qiang:'枪',zhang:'杖',shan:'扇',ding:'鼎',gong:'弓',chui:'锤'};
var ICONS={"jian": "<svg fill=\\"#e8e8f0\\" xmlns=\\"http://www.w3.org/2000/svg\\" viewBox=\\"0 0 512 512\\"><path d=\\"M0 0h512v512H0z\\"/><path fill=\\"#fff\\" d=\\"M491.844 22.533l-83.42 14.865L196.572 249.25c3.262 4.815 5.37 10.72 5.37 16.932 0 5.863-1.71 11.35-4.643 15.996-5.065-1.606-10.448-2.477-16.027-2.477-15.724 0-29.904 6.89-39.69 17.796l-9.112-9.113 17.237-17.237c-4.515-5.772-8.907-11.645-13.19-17.6l-19.443 19.44-13.215-13.215 21.828-21.827c-4.403-6.59-8.67-13.278-12.792-20.068l-40.802 40.803 58.314 58.314c-1.613 5.075-2.49 10.47-2.49 16.063 0 7.666 1.65 14.96 4.592 21.564l-72.14 72.14-14.56-14.56L21.013 437l14.558 14.56-8.607 8.608 27.246 27.246 8.606-8.61 14.56 14.56 24.798-24.8-14.557-14.556 72.158-72.16c6.586 2.922 13.858 4.562 21.498 4.562 5.593 0 10.988-.877 16.063-2.49l58.363 58.363L296.5 401.48c-6.797-4.127-13.486-8.395-20.068-12.793l-21.83 21.83L241.39 397.3l19.442-19.44c-5.962-4.29-11.835-8.683-17.603-13.194l-17.238 17.238-9.16-9.16c10.905-9.785 17.795-23.965 17.795-39.69 0-5.346-.806-10.51-2.285-15.39 4.703-3.04 10.288-4.817 16.265-4.816 6.21 0 11.776 1.77 16.52 4.955L476.98 105.95l14.864-83.417zm-66.227 53.012l13.215 13.215-191.684 191.68-13.214-13.213L425.617 75.545zM181.273 298.39c19.257 0 34.665 15.41 34.665 34.665 0 19.256-15.408 34.666-34.665 34.666-19.256 0-34.666-15.41-34.666-34.665s15.41-34.666 34.666-34.666z\\"/></svg>", "dao": "<svg fill=\\"#e8e8f0\\" xmlns=\\"http://www.w3.org/2000/svg\\" viewBox=\\"0 0 512 512\\"><path d=\\"M0 0h512v512H0z\\"/><path fill=\\"#fff\\" d=\\"M482.403 42.826c-10.537-8.76-24.84-4.167-43.264 11.643-76.1 65.307-202.78 179.14-282.432 269.103l21.07 21.07c82.21-87.285 203.37-205.524 304.625-301.817zm-338.477 293.42l-17.17 17.028 22.302 22.303c5.313-5.817 10.787-11.75 16.41-17.79zm-56.796.03l-12.728 12.728 79.196 79.196 12.728-12.728zm2.942 54.185l-60.475 60.475c.372 11.49 10.708 22.336 22.628 22.627l60.474-60.474-8.137-8.136c2.657 4.264 2.84 8.705.457 11.097-3.124 3.123-9.554 1.758-14.363-3.05 4.808 4.808 6.174 11.24 3.05 14.363-3.125 3.124-9.555 1.76-14.364-3.05 4.81 4.81 6.174 11.24 3.05 14.363-3.124 3.125-9.555 1.76-14.363-3.05 4.808 4.81 6.173 11.24 3.05 14.364-3.125 3.124-9.556 1.76-14.364-3.05 4.808 4.81 6.174 11.24 3.05 14.364-3.125 3.124-9.555 1.76-14.364-3.05-4.808-4.808-6.173-11.24-3.05-14.363 3.125-3.123 9.556-1.758 14.364 3.05-4.808-4.808-6.173-11.238-3.05-14.362 3.125-3.125 9.555-1.76 14.364 3.05-4.81-4.81-6.174-11.24-3.05-14.364 3.125-3.124 9.555-1.76 14.363 3.05-4.808-4.81-6.173-11.24-3.05-14.364 3.125-3.124 9.556-1.76 14.364 3.05-4.808-4.81-6.173-11.24-3.05-14.364 2.39-2.383 6.828-2.202 11.09.45z\\"/></svg>", "qiang": "<svg fill=\\"#e8e8f0\\" xmlns=\\"http://www.w3.org/2000/svg\\" viewBox=\\"0 0 512 512\\"><path d=\\"M0 0h512v512H0z\\"/><path fill=\\"#fff\\" d=\\"M286.902 26.102l32.344 66.677 175.3-51.64zm-14.435 11.484l-20.68 47.81 19.86 67.42 43.472 29.08c-.916-8.018-1.956-17.097-3.118-27.02-1.375-11.736-2.797-23.634-3.967-32.884-.585-4.625-1.108-8.594-1.523-11.508-.25-1.746-.57-3.376-.713-4.183zm227.162 20.82l-175.03 51.56c.39 2.816.802 5.893 1.293 9.768 1.182 9.354 2.61 21.283 3.988 33.047 1.323 11.293 2.573 22.202 3.544 30.734zM225.25 96.36c-6.24.025-13.473.972-20.428 3.02-11.938 3.518-22.76 10.203-27.66 15.81l13.1 44.476c2.87 11.482 2.604 10.575 2.87 11.482 2.818 9.697 6.008 22.917 8.913 36.233 2.86 13.107 5.446 26.318 7.22 36.552-13.247 9.09-24.188 23.53-26.744 38.123.69 5.675 1.35 11.72 2.006 17.922h30.673v3.634c-9.414 2.836-19.547 7.026-29.11 11.52.913 9.088 1.844 18.49 2.823 28.048l26.287.71v1.38c-9.125 3-17.414 6.747-24.935 10.707 2.117 19.663 4.532 39.527 7.668 57.978.634 3.734 1.31 7.38 2.005 10.977h15.263v3.644c-4.406 1.325-8.954 2.92-13.55 4.74 3.035 14.105 6.587 26.78 10.76 36.87 5.163 12.488 11.142 20.07 16.792 23.388 5.82-3.26 11.65-10.323 16.813-22.328 2.033-4.728 3.926-10.103 5.69-16.01-6.104-3.028-12.2-5.475-17.487-6.53v-.577h19.48c2.62-9.95 4.923-21.155 6.923-33.305 1.375-8.353 2.614-17.154 3.75-26.297-8.626-4.698-17.73-8.72-24.926-9.625-1.62 20.566-3.478 40.367-5.275 57.89-.163-45.778-.49-128.767-5.73-171.644l.718-10.312c-.437-3.55-1.145-8.11-2.062-13.436-1.834-10.648-4.504-24.285-7.463-37.853-2.683-12.3-5.59-24.478-8.362-34.4 4.334-.454 8.886-1.308 13.33-2.618 11.94-3.517 22.76-10.2 27.66-15.81L236.64 97.672c-2.99-.86-6.915-1.33-11.388-1.313zm-64.04 28.378l-11.007 3.242 23.973 40.776zm-28.802 8.485l-12.9 3.798 24.03 40.878 12.897-3.8zm-30.64 9.142l12.966 44.018 11.006-3.242zm-17.3 4.98L18 166.924v47.954l79.47-23.41zm157.483 86.643c-.412.002-.814.022-1.223.03 1.646 8.285 2.425 18.16 2.887 29.61.697 17.265.347 37.753-.62 59.405-.814 18.193-2.077 37.166-3.534 55.674h26.076c1.538-13.55 2.874-27.78 4.103-42.377-10.106-1.324-20.122-1.633-26.58.727l27.33-9.99c1.933-24.034 3.634-48.887 5.45-73.48-.03-4.927-1.356-7.864-3.6-10.444-2.273-2.612-5.852-4.834-10.472-6.413-4.618-1.578-10.173-2.406-15.696-2.658-1.38-.063-2.76-.09-4.12-.084zm-26.75 211.17v2.03l-.207-.022c.067-.628.14-1.37.207-2.008z\\"/></svg>", "zhang": "<svg fill=\\"#e8e8f0\\" xmlns=\\"http://www.w3.org/2000/svg\\" viewBox=\\"0 0 512 512\\"><path d=\\"M0 0h512v512H0z\\"/><path fill=\\"#fff\\" d=\\"M335.656 19.53c-24.51.093-48.993 5.235-71.062 15.626-22.46 10.577-43.112 34.202-58.375 62.563-15.264 28.36-25.182 61.262-27.69 88.75-7.487 82.112-51.926 155.352-159.78 252.56l-.188 21.44C89.216 403.443 139.915 346.632 176.313 290l.063.03c-9.293 32.473-22.623 63.18-43.594 87.97-31.47 35.584-69.222 71.1-114.468 106.53l-.062 8.25 25 .064h.47l1.28-1.156c24.405-16.498 48.607-31.488 72.594-41.5l.187.187-46.436 42.5 28.937.063c48.372-41.685 94.714-90.58 129.626-137 33.587-44.658 56.02-87.312 60.688-116.844-1.268-2.32-2.552-4.628-3.656-7.094-18.833-42.06-4.273-96.424 40.218-116.063 32.73-14.45 74.854-3.165 90.438 31.344.15.333.324.634.47.97 13.302 24.062 6.175 49.48-9.345 61.97-7.866 6.328-18.442 9.528-28.75 6.56-10.31-2.966-19.043-11.772-24.5-25.124l17.28-7.062c3.992 9.764 8.667 13.15 12.375 14.22 3.708 1.066 7.767.148 11.875-3.158 8.216-6.61 14.282-21.91 4.406-39.03l-.28-.47-.22-.5c-10.7-24.82-41.96-33.333-66.22-22.625-34.063 15.037-45.594 58.052-30.686 91.345 20.527 45.846 77.97 61.177 122.375 40.875 60.157-27.5 80.13-103.328 53.094-161.813-24.737-53.503-81.41-82.484-138.908-83.843-1.633-.04-3.272-.07-4.906-.063zm-25.75 26.72c3.238.035 6.363.348 9.406.906 10.343 1.898 19.946 6.753 29.032 13.25-30.623-5.437-58.324 4.612-80.78 24.782-22.44 20.152-39.16 50.59-45.783 84.718-4.655-11.358-7.166-21.462-6.686-31.72.296-6.343 1.715-12.956 4.78-20.217 9.094-18.016 21.032-33.946 35.22-46.69 7.824-7.026 16.39-13.07 25.53-17.905 10.932-5.212 20.522-7.22 29.282-7.125zm122.938 62.313c22.583 13.167 34.365 41.86 32.937 70.656-.564 11.395-3.466 22.975-8.905 33.624-12.48 18.937-35.53 25.51-49.97 20.875l-.092-.25c27.943-10.365 39.18-32.377 40.312-55.19.124-2.5.115-4.994-.03-7.468 1.447-13.31-.412-28.793-5.47-43.437-2.244-6.496-5.15-12.89-8.844-18.72l.064-.093zm-135.563 1.312c-20.97 19.342-29.406 35.252-33.25 51.25-3.848 16.023-2.788 32.84-2.905 52.875-.14 23.79-2.56 51.542-18.438 85.688-.005.012-.025.018-.03.03-21.095 26.753-45.276 52.25-68.907 67.376l-.063-.03c64.195-71.545 68.527-114.792 68.75-153.19.112-19.197-1.253-37.594 3.438-57.124.57-2.37 1.233-4.742 2-7.125h.03c8.098-17.036 16.572-26.058 25.47-31.563 7.18-4.44 15.035-6.697 23.906-8.187z\\"/></svg>", "shan": "<svg fill=\\"#e8e8f0\\" xmlns=\\"http://www.w3.org/2000/svg\\" viewBox=\\"0 0 512 512\\"><path d=\\"M0 0h512v512H0z\\"/><path fill=\\"#fff\\" d=\\"M392.121 381.388l-32.913-33.36c23.148-24.21 41.168-51.51 54.043-80.538l55.004 22.431 6.352-15.575-55.005-22.433c10.655-28.528 16.532-58.432 17.624-88.483l56.15.378.113-16.82-56.15-.378c-.744-32.325-7.013-64.556-18.835-95.163l36.752-15.46-6.523-15.504L269.6 95.829a127.212 127.212 0 0 1 6.513 15.511 128.442 128.442 0 0 1 6.739 34.348c.057.989.092 1.979.126 2.968.015.44.037.881.048 1.322.023.982.026 1.965.027 2.947.001.442.008.885.004 1.327-.008.975-.035 1.95-.066 2.924-.014.457-.025.913-.044 1.37-.04.936-.094 1.873-.154 2.808-.704 11.001-2.807 21.925-6.328 32.478-.24.72-.5 1.436-.754 2.154-.221.625-.437 1.25-.668 1.872-.297.797-.61 1.59-.922 2.382-.21.532-.415 1.065-.632 1.595-.356.867-.73 1.73-1.106 2.59-.188.432-.373.863-.566 1.293-.402.893-.817 1.781-1.24 2.667a127.196 127.196 0 0 1-20.435 30.49c-.693.769-1.389 1.536-2.103 2.292a129.7 129.7 0 0 1-3.024 3.095 129.666 129.666 0 0 1-3.135 2.982c-.765.704-1.542 1.389-2.32 2.071a127.196 127.196 0 0 1-30.763 20.023c-.891.41-1.785.814-2.684 1.204-.432.187-.866.367-1.3.549-.865.364-1.732.726-2.605 1.07-.532.21-1.068.408-1.603.61-.796.303-1.593.605-2.394.89-.625.223-1.253.43-1.88.643-.722.245-1.44.494-2.165.725a128.514 128.514 0 0 1-32.56 5.89c-.936.047-1.873.09-2.81.117-.457.013-.913.017-1.37.025-.975.018-1.95.032-2.925.027-.442-.002-.885-.015-1.327-.022-.982-.015-1.964-.03-2.946-.068-.44-.016-.88-.044-1.321-.065-.99-.048-1.979-.096-2.967-.166a128.442 128.442 0 0 1-34.254-7.2 127.218 127.218 0 0 1-15.421-6.722L18.51 444.948l15.415 6.73 15.953-36.54c30.445 12.233 62.588 18.936 94.9 20.116l-.377 56.15 16.82.113.378-56.15c30.063-.687 60.043-6.16 88.713-16.43l21.69 55.303 15.659-6.142-21.689-55.302c29.2-12.482 56.74-30.133 81.26-52.953l32.913 33.36zM233.2 232.287a113.305 113.305 0 0 0 5.767-6.131l-49.109-49.775 64.787 26.421A110.492 110.492 0 0 0 261 187.23l-62.295-25.406 67.273.453c.46-5.595.498-11.219.113-16.82l-69.967-.471 64.498-27.13a110.462 110.462 0 0 0-6.531-15.502l-67.808 28.522c10.696 15.023 9.242 36.178-4.28 49.52-13.524 13.342-34.697 14.511-49.574 3.613l-29.433 67.418c4.995 2.655 10.149 4.9 15.413 6.74l27.996-64.128-.472 69.968c5.596.46 11.22.498 16.82.113l.454-67.272 24.564 62.631a110.494 110.494 0 0 0 15.658-6.145l-25.547-65.137 49.11 49.774a113.307 113.307 0 0 0 6.207-5.683zm-63.012-63.867c8.522-8.407 8.613-21.876.205-30.398-8.407-8.521-21.876-8.612-30.398-.205-8.521 8.408-8.612 21.877-.204 30.398 8.407 8.522 21.876 8.613 30.397.205z\\"/></svg>", "ding": "<svg fill=\\"#e8e8f0\\" xmlns=\\"http://www.w3.org/2000/svg\\" viewBox=\\"0 0 512 512\\"><path d=\\"M0 0h512v512H0z\\"/><path fill=\\"#fff\\" d=\\"M259.063 25.094c-56.045 0-106.836 9.775-144.438 26.125-18.8 8.174-34.34 17.96-45.594 29.53-11.254 11.57-18.28 25.338-18.28 40.188 0 9.936 3.17 19.388 8.625 28.03-10.218 21.883-15.844 45.794-15.844 70.782 0 103.158 95.757 187.844 215.532 187.844 119.776 0 215.563-84.686 215.563-187.844 0-24.99-5.653-48.897-15.875-70.78 5.454-8.644 8.625-18.096 8.625-28.032 0-14.85-7.026-28.617-18.28-40.188-11.256-11.57-26.825-21.356-45.626-29.53-37.603-16.35-88.363-26.126-144.408-26.126zm0 18.687c53.848 0 102.554 9.6 136.968 24.564 17.208 7.482 30.775 16.306 39.658 25.437 8.882 9.133 13 18.115 13 27.157 0 9.043-4.118 18.057-13 27.188-8.883 9.13-22.45 17.956-39.657 25.438-34.413 14.963-83.12 24.562-136.967 24.562-53.85 0-102.555-9.6-136.97-24.563-17.206-7.48-30.804-16.306-39.687-25.437-8.882-9.13-12.97-18.145-12.97-27.188 0-9.042 4.088-18.024 12.97-27.156 8.883-9.13 22.48-17.954 39.688-25.436 34.414-14.964 83.12-24.563 136.97-24.563zm-7.782 17.282c-80.57 0-146 26.008-146 57.844 0 31.836 65.43 57.81 146 57.813 40.04 0 76.404-6.613 102.782-16.94-21.316 3.34-45.064 5.845-70.656 5.845-86.066 0-155.937-21.656-155.937-47.906s69.868-47.282 155.936-47.282c20.43 0 39.926.725 57.813 2.906-24.816-7.704-55.957-12.28-89.94-12.28zM87.657 360.5c-9.916 19.897-14.758 36.638-15.78 49.03-1.23 14.906 2.752 22.238 6.655 24.626 3.905 2.388 11.497 2.48 23.376-5.75 9.25-6.41 20.16-17.73 31.375-34.406-16.778-9.432-32.1-20.71-45.624-33.5zm342.75.063c-13.532 12.782-28.872 24.043-45.656 33.468 11.21 16.666 22.13 27.97 31.375 34.376 11.88 8.23 19.472 8.138 23.375 5.75 3.903-2.388 7.886-9.72 6.656-24.625-1.022-12.38-5.855-29.098-15.75-48.967zm-199.25 64.25c1.36 21.275 5.296 37.554 10.344 48.468 6.272 13.56 13.26 17.82 17.72 17.908 4.457.088 11.14-3.683 17.374-16.907 5.133-10.89 9.165-27.52 10.437-49.467-9.175.965-18.51 1.468-27.967 1.468-9.437 0-18.75-.506-27.907-1.467z\\"/></svg>", "gong": "<svg fill=\\"#e8e8f0\\" xmlns=\\"http://www.w3.org/2000/svg\\" viewBox=\\"0 0 512 512\\"><path d=\\"M0 0h512v512H0z\\"/><path fill=\\"#fff\\" d=\\"M331.734 20.443a4.421 4.421 0 0 0-1.802.327c-27.736 11.543-47.295 57.495-29.899 76.671 33.52 38.946 72.835 55.573 90.147 128.434 2.607 20.15 1.218 40.094 0 60.25-17.312 72.861-56.627 89.488-90.147 128.434-17.396 19.176 2.163 65.128 29.899 76.671 9.038 3.762 28.025-26.165 21.752-25.209-16.34 2.491-37.8-20.941-28.387-28.93 38.47-32.65 105.49-100.055 100.277-135.552-2.211-15.057-9.35-30.36-15.574-45.539 6.225-15.18 13.363-30.482 15.574-45.54 5.214-35.496-61.806-102.901-100.277-135.552-9.412-7.988 12.047-31.42 28.387-28.93 5.881.897-10.44-25.35-19.95-25.535zM152 24.23l-21.441 53.602L152 99.273l21.441-21.441zm-9 91.497v296.546l9-9 9 9V115.727l-2.637 2.636-6.363 6.364zm160 9.847v260.824l18-17.53V143.104zM152 428.727l-23 23v38.546l23-23 23 23v-38.546z\\"/></svg>", "chui": "<svg fill=\\"#e8e8f0\\" xmlns=\\"http://www.w3.org/2000/svg\\" viewBox=\\"0 0 512 512\\"><path d=\\"M0 0h512v512H0z\\"/><path fill=\\"#fff\\" d=\\"M307.3 84.2l-88.8 59.7 156.6 94.9 88.1-60.1zM215 163l11.5 53.1 12.5 7.5 18.6-13.3c6.8-4.9 14.6-6.8 22.2-6.6.9 0 1.8.1 2.7.1zm259.3 29.9l-88.7 60.5 14.9 59.3 89.2-58.9zm-196.4 28.7c-3.6.1-6.9 1.2-9.9 3.3L23.55 400c-.81.6-1.69 2.1-1.08 6.1.61 4.1 3.09 9.4 6.96 13.6 3.86 4.2 8.84 7.2 14.63 7.9 5.79.7 12.8-.6 21.62-6.7L305.3 252.5v-.1c4.5-3.1 4.8-5 4.2-8.5-.6-3.5-3.6-8.7-8.4-13-4.8-4.2-11.3-7.6-17.3-8.8-1.5-.3-2.9-.5-4.3-.5h-1.6zm44 6.1c2.6 4 4.5 8.4 5.3 13.2 1.6 9.2-2.4 19.9-11.5 26.2v.1l-1.7 1.2 66.9 40-13.3-53.1z\\"/></svg>", "med_hp": "<svg fill=\\"#e8e8f0\\" xmlns=\\"http://www.w3.org/2000/svg\\" viewBox=\\"0 0 512 512\\"><path d=\\"M0 0h512v512H0z\\"/><path fill=\\"#fff\\" d=\\"M192 17.65l16 34h96l16-34zm-9 53v51.95h32v22.2c-19.3-9-42.6-8.2-55-8.2-50.5 0-82.1 21.9-99.5 48-17.4 26.1-21.5 55.5-21.5 73 0 52.5 38.6 94.4 83.3 131C167 425.1 219 457.3 249.6 488l6.4 6.3 6.4-6.3c30.6-30.7 82.6-62.9 127.3-99.4 44.7-36.6 83.3-78.5 83.3-131 0-17.5-4.1-46.9-21.5-73s-49-48-99.5-48c-12.4 0-35.7-.8-55 8.2v-22.2h32V70.65zm18 18h110v15.95H201zm32 33.95h46v60.7l15.4-15.3c11.7-11.8 41.6-13.4 57.6-13.4 45.5 0 69.9 18.1 84.5 40 14.6 21.9 18.5 48.5 18.5 63 0 43.5-33.4 81.7-76.7 117-40.7 33.4-89 63.5-122.3 94.7-33.3-31.2-81.6-61.3-122.3-94.7-43.3-35.3-76.7-73.5-76.7-117 0-14.5 3.9-41.1 18.5-63s39-40 84.5-40c16 0 45.9 1.6 57.6 13.4l15.4 15.3zm-41 71c-64 0-80 48-80 80 0 64 80 96 144 144 64-48 144-80 144-144 0-32-16-80-80-80-32 0-48 0-64 48-16-48-32-48-64-48zm125.7 14.6c3.6-.1 5.9.3 5.8.6-16.5 7.3-33.9 24.4-44.6 41.7 0 0-3.2-17.7 9.9-31.9 7.4-8.1 21.1-10.3 28.9-10.4zM192 209.6c-24 21.5-41.3 58.2-47.2 90.4 0 0-19.5-23.7-7.7-53.4 9.8-24.5 50.1-36.5 54.9-37z\\"/></svg>", "med_en": "<svg fill=\\"#e8e8f0\\" xmlns=\\"http://www.w3.org/2000/svg\\" viewBox=\\"0 0 512 512\\"><path d=\\"M0 0h512v512H0z\\"/><path fill=\\"#fff\\" d=\\"M409.248 29.684c3.828 12.413 9.872 22.882 19.256 31.27 10.446 9.34 25.473 16.427 47.517 19.835-8.642-26.622-29.204-43.506-66.772-51.106zm-14.38 13.21c-2.17 7.77-3.924 16.89-6.038 24.815 2.105 13.02 10.736 23.494 20.97 30.718 5.298 3.74 10.93 6.518 15.74 8.176 4.367 1.506 7.928 1.833 9.284 1.798 10.123-4.084 19.774-8.003 27.32-11.963-19.234-4.405-34.26-11.893-45.638-22.067-9.954-8.9-16.9-19.664-21.637-31.48zM359.087 66.98c1.425 19.454 7.056 35.45 18.18 47.17 12.518 13.19 32.85 22.053 65.656 23.135-.76-2.868-1.82-5.89-3.23-9.06-.303-.682-.633-1.37-.965-2.057l-.79.11c-5.922.82-11.746-.41-18.265-2.66-6.52-2.247-13.513-5.733-20.25-10.487-13.235-9.34-25.767-23.95-28.567-43.506-4.077-1.236-8.03-2.127-11.77-2.645zm-17.99.57c-5.79 1.495-10.09 4.375-12.754 8.302-4.722 6.955-4.81 17.894 1.217 31.45 6.024 13.554 18.04 28.607 34.45 40.827 16.41 12.22 33.933 19.162 48.136 20.67 14.204 1.51 24.04-2.167 28.762-9.122.896-1.32 1.622-2.784 2.174-4.38-36.37-1.108-62.263-11.254-78.873-28.755-14.836-15.63-21.543-36.268-23.114-58.99zm-112.367 40.42c-2.578.033-5.56.327-8.615.944-6.11 1.234-12.59 3.6-17.375 6.252-4.785 2.65-7.348 6.072-7.267 5.844l-.008.023-.01.026c-14.557 40.605-22.74 81.154-26.424 119.723.542-.242 1.075-.49 1.618-.73 15.643-6.942 32.042-13.412 48.895-18.987 4.993-36.947 12.116-72.98 17.67-110.75-.047-.224-.078-.57-.164-.668-.142-.156-.71-.64-2.142-1.06-1.433-.42-3.603-.648-6.18-.615zm27.684 11.63c-.792-.003-1.59.005-2.387.01-5.035 33.06-11.004 64.28-15.562 95.648 28.016-7.912 56.962-12.99 85.558-13.307 13.124-.146 26.172.726 39.024 2.766-.228-11.615-.755-23.75-1.584-36.415-2.54-1.658-5.067-3.41-7.568-5.274-14.78-11.005-26.613-23.993-34.71-37.487-18.547-2.153-37.928-5.467-59.02-5.897-1.244-.025-2.494-.04-3.75-.044zm-86.105 20.386c-16.768 8.332-34.632 19.79-53.812 35.375-48.44 39.358-67.29 89.586-68.45 136.283 7.318-5.54 16.118-11.827 26.325-18.603 20.598-13.675 46.584-29.165 75.834-43.457 2.675-35.187 8.91-72.17 20.102-109.598zm209.79 38.518c.546 10.29.91 20.28 1.056 29.924 4.237 1.074 8.445 2.28 12.62 3.648-1.557-10.684-2.98-20.677-3.868-29.697-3.254-1.11-6.53-2.41-9.808-3.874zm-50.864 41.637c-1.795-.017-3.594-.01-5.396.013-49.042.673-100.334 16.134-145.89 36.35-36.446 16.173-69.07 35.233-93.622 51.533-12.276 8.15-22.54 15.613-30.22 21.636-7.452 5.845-12.548 10.57-14.018 12.217-4.238 6.17-7.326 26.743-4.412 41.902 1.473 7.667 4.37 13.902 6.703 16.36 2.055 2.162 2.33 2.648 5.266 1.3 149.357-153.41 299.423-134.323 367.02-134.576.004-.17-.09-.05.006-.48.437-1.952.406-6.08-.447-10.51-.854-4.432-2.404-9.233-4.125-13.097-1.432-3.213-3.003-5.448-3.733-6.385-24.053-11.125-50.198-16.023-77.13-16.265zm29.772 64.052c-36.22.19-79.797 3.29-127.686 18.88.005 37.683 4.587 77.873 17.182 123.456 11.903-2.708 22.84-6.48 32.822-11.395-1.527-2.203-2.997-4.336-4.283-6.235-1.376-2.03-2.566-3.82-3.508-5.295-.942-1.475-1.398-1.8-2.38-4.257l16.712-6.686c-.315-.79-.302-.782-.11-.424.19.358.557 1.068.95 1.684.787 1.232 1.913 2.928 3.236 4.88 1.456 2.15 3.17 4.632 4.97 7.223 7.838-5.41 14.96-11.716 21.376-18.962 11.918-13.463 21.59-30.53 28.872-51.583l-11.77-2.277 3.42-17.672 13.555 2.624c2.72-10.468 4.934-21.78 6.64-33.96zm18.297.11c-1.76 13.298-4.115 25.725-7.073 37.308l12.125 2.346-3.42 17.67-13.806-2.67c-8.043 24.044-19.125 43.952-33.364 60.034-7.39 8.346-15.574 15.56-24.516 21.72 4.183 5.897 7.668 10.782 7.668 10.782l-14.63 10.488s-3.926-5.503-8.542-12.017c-11.684 5.995-24.44 10.53-38.203 13.738 2.102 6.75 4.38 13.617 6.84 20.61 35.275-9.565 69.29-27.967 97.933-53.252 36.618-32.324 44.638-79.417 43.202-126.274-7.524-.14-15.59-.348-24.213-.485zM213.52 309.398c-14.842 5.707-30.04 12.67-45.514 21.163.44 6.155.974 12.196 1.596 18.106 6.714 63.8 24.172 113.214 35.207 130.86.405.22.858.477 1.547.734 1.758.655 4.275 1.378 7.143 1.99 5.735 1.224 12.928 2.02 19.21 1.85 6.284-.17 11.603-1.674 13.202-2.766.8-.546.69-.58.715-.672.026-.09.234-.792-.525-2.85l-.004-.013-.006-.015c-23.465-64.19-31.912-118.596-32.572-168.387zm-62.77 31.225c-26.05 16.06-52.765 36.623-79.75 62.912 6.44 10.74 13.832 19.65 21.664 26.063l.154.125.15.132c25.377 22.736 55.29 35.62 86.716 40.108-2.678-6.23-5.332-13.262-7.9-21.026-8.723-.56-17.685-1.407-26.88-2.53l2.18-17.868c6.55.8 12.936 1.447 19.17 1.956-6.127-22.523-11.352-49.515-14.555-79.947-.345-3.27-.658-6.584-.95-9.927z\\"/></svg>", "med_rage": "<svg fill=\\"#e8e8f0\\" xmlns=\\"http://www.w3.org/2000/svg\\" viewBox=\\"0 0 512 512\\"><path d=\\"M0 0h512v512H0z\\"/><path fill=\\"#fff\\" d=\\"m381.7 27-14.5 20.4 49.5 35.1 14.5-20.3L381.7 27zm-57.4 12.3L310.2 60l111.3 76.2 14.1-20.7-111.3-76.2zM317 92.7l-69.9 82.8c-10.3-2.1-20.9-3.2-31.8-3.2-86.8 0-157.25 70.5-157.25 157.3C58.05 416 128.5 487 215.3 487s157.3-71 157.3-157.4c0-37.8-13.4-72.5-35.6-99.6l51.4-86.9L317 92.7zm7.4 39 29.5 19.5-46.5 78c26.1 23.9 42.5 58.2 42.5 96.4 0 72-58.5 130.4-130.6 130.4-72 0-130.55-58.4-130.55-130.4 0-72.1 58.55-130.6 130.55-130.6 22.6 0 43.9 5.8 62.5 15.9l42.6-79.2zm-31.5 180.5c-47.3-.7-126.2 58.3-178.3 13.5.1 57.7 47 104.3 104.7 104.3 56.1 0 102-44 104.6-99.5-7-13.2-17.8-18.1-31-18.3zm-11.5 23.3c5.1-.1 9.7 1.5 12.7 5 6.9 7.9 3.2 22.4-8.3 32.4-11.4 10-26.3 11.7-33.2 3.8-6.9-7.9-3.2-22.4 8.2-32.4 6.5-5.6 14-8.6 20.6-8.8zm-56.5 49.1c1.2 0 2.4.1 3.7.3 9.9 1.5 17.2 8.2 16.2 15.1-1 7-9.8 11-19.8 10-9.9-2-17.2-8-16.2-15.3.9-6 7.7-10.1 16.1-10.1z\\"/></svg>", "elx": "<svg fill=\\"#e8e8f0\\" xmlns=\\"http://www.w3.org/2000/svg\\" viewBox=\\"0 0 512 512\\"><path d=\\"M0 0h512v512H0z\\"/><path fill=\\"#fff\\" d=\\"M211.1 33c-25.9 0-49.4 2.68-65.7 6.76-8.2 2.04-14.6 4.51-18.2 6.65-1.3.78-1.7 1.18-2.1 1.59.4.41.8.81 2.1 1.59 3.6 2.14 10 4.61 18.2 6.65 16.3 4.08 39.8 6.76 65.7 6.76 25.9 0 49.4-2.68 65.7-6.76 8.2-2.04 14.6-4.51 18.2-6.65 1.3-.78 1.7-1.18 2.1-1.59-.4-.41-.8-.81-2.1-1.59-3.6-2.14-10-4.61-18.2-6.65C260.5 35.68 237 33 211.1 33zm-87 35.13v40.07c6.5 3.3 15 6.6 21.3 8.2 16.3 4.1 39.8 6.8 65.7 6.8 25.9 0 49.4-2.7 65.7-6.8 12-2.9 13.4-3.2 21.3-8.2V68.13c-4.9 2.16-10.5 3.97-16.9 5.57-18.5 4.61-43 7.3-70.1 7.3-27.1 0-51.6-2.69-70.1-7.3-6.4-1.6-12-3.41-16.9-5.57zm8.6 63.47c-8.3 2.9-16.5 8.1-23.2 14.8C98.88 156.9 92.1 171 92.1 184v64c0 5 2.2 9.3 7.86 14.2 5.64 4.8 14.74 9.5 25.94 13.3 22.6 7.5 53.9 11.5 85.2 11.5 31.2 0 62.6-4 85.2-11.5 11.2-3.8 20.3-8.5 25.9-13.3 5.7-4.9 7.9-9.2 7.9-14.2v-64c0-13-6.8-27.1-17.4-37.6-6.7-6.7-14.8-11.9-23.2-14.8-2.6.8-5.4 1.6-8.3 2.3-18.5 4.6-43 7.3-70.1 7.3-27.1 0-51.6-2.7-70.1-7.3-2.9-.7-5.7-1.5-8.3-2.3zM92.1 278.9V344c0 5 2.2 9.3 7.86 14.2 5.64 4.8 14.74 9.5 25.94 13.3 22.6 7.5 53.9 11.5 85.2 11.5 31.2 0 62.6-4 85.2-11.5 11.2-3.8 20.3-8.5 25.9-13.3 5.7-4.9 7.9-9.2 7.9-14.2v-65.1c-7.8 5.6-17.3 10-28.2 13.6-25.4 8.5-58.1 12.5-90.8 12.5-32.8 0-65.4-4-90.8-12.5-10.9-3.6-20.45-8-28.2-13.6zm0 96V440c0 5 2.2 9.3 7.86 14.2 5.64 4.8 14.74 9.5 25.94 13.3 22.6 7.5 53.9 11.5 85.2 11.5 17.5 0 35.2-1.3 51.2-3.7-3.2-4.5-5.2-9.6-5.2-15.4 0-11.8 8.3-21.1 18.7-26.9 6.3-3.6 13.8-6.1 22-7.6 2.2-8.9 9.4-16 17.9-20.8 4.3-2.4 9.2-4.4 14.4-5.9v-23.8c-7.8 5.6-17.3 10-28.2 13.6-25.4 8.5-58.1 12.5-90.8 12.5-32.8 0-65.4-4-90.8-12.5-10.9-3.6-20.45-8-28.2-13.6zM354 413.6c-11.9 0-22.6 2.8-29.5 6.7-2.3 1.3-4 2.6-5.4 3.8 12.6.7 24.2 3.8 33.3 8.9 6.2 3.5 11.7 8.2 15 13.9 3-7.5 9.4-13.6 17-17.8 2-1.1 4.1-2.1 6.3-3.1-1.5-1.8-3.8-3.8-7.2-5.7-6.9-3.9-17.6-6.7-29.5-6.7zm68.7 24.5c-11.9 0-22.6 2.8-29.5 6.7-7 3.9-9.5 8.1-9.5 11.2 0 3.1 2.5 7.3 9.5 11.2 6.9 3.9 17.6 6.7 29.5 6.7 11.9 0 22.6-2.8 29.5-6.7 7-3.9 9.5-8.1 9.5-11.2 0-3.1-2.5-7.3-9.5-11.2-6.9-3.9-17.6-6.7-29.5-6.7zM314.1 442c-11.9 0-22.6 2.8-29.5 6.7-7 3.9-9.5 8.1-9.5 11.2 0 3.1 2.5 7.3 9.5 11.2 6.9 3.9 17.6 6.7 29.5 6.7 11.9 0 22.6-2.8 29.5-6.7 7-3.9 9.5-8.1 9.5-11.2 0-3.1-2.5-7.3-9.5-11.2-6.9-3.9-17.6-6.7-29.5-6.7z\\"/></svg>", "mat": "<svg fill=\\"#e8e8f0\\" xmlns=\\"http://www.w3.org/2000/svg\\" viewBox=\\"0 0 512 512\\"><path d=\\"M0 0h512v512H0z\\"/><path fill=\\"#fff\\" d=\\"M478 23.74c-11.3.28-23.5 1.47-34.9 3.67-16 3.08-30.4 8.33-37.9 13.88-.7 2.21-.9 5.24-.8 7.29 0 2.1.3 4.38.7 6.68 13.3-9.91 29.6-15.59 46.1-20.96-14.3 10.07-26.6 20.65-38.2 31.49 8.1 3.57 17.7 3.62 23.9-.77h.1c13.4-9.64 31.3-25.76 41-41.25zm-297.9 3.59c-2.7 0-5.6.3-8.6.97-2 9.79-.8 18.7 2.9 25.79-9-3.54-19.8-2.95-30.8 6.26 6.7 22.83 26.9 33 47.7 22.69.6 9.44.9 18.96.9 28.46-6.5-7.1-17.2-13.55-28.3-13.25-7.8.3-15.9 3.85-23 12.85 11.2 21 33 26.8 51.2 12.6-.2 10.3-.7 20.6-1.5 31-6.1-8.4-17-16.4-29.1-16.3-5.4.1-11 1.8-16.6 5.8 16 4.5 30.6 10.9 43.7 19.5 4.9 3.1 7.4 7.9 8.8 12.6 1.3 4.7 1.6 9.6 1.5 14.6-.4 10.2-2.8 20.9-6.4 30l-1.3 3-2.9 1.5c-2 1.1-4.3 2.2-6.5 3.3-2.1 12.8-4.4 25.7-6.9 38.7-14.8-18-29.7-24.6-44.4-24.7-37.59-.4-74.36 41.2-108.68 41.9 46.47 3.3 118.78-44.1 143.98 11.6 18.7 13.9 37.9 25.2 57.5 33.8 1.6-9.4 4.2-19.3 7.8-28.1 2.3-5.6 4.9-10.8 8.2-15.2 3.3-4.4 7.3-8.4 13.4-9.9 1.7-.5 3.5-.9 5.2-1.3-5.4-10.5-4.7-24.6 1.7-36.4 6.5-12.1 18.3-20.5 30.4-21.4 12.4-18.9 25.4-37.3 39.1-55.4 10.6 22.5 34 26.6 53.3 10.9-4.9-18.1-18-23.8-30.5-23.5-5.6.1-11.1 1.5-15.8 3.5 19.7-25.5 40.8-50 63.4-73.76-8.2-3.62-8.8-6.35-10.9-14.61-23 23.99-44.5 48.97-64.6 74.67-.5 15.9-9.5 30.2-24.7 33.2h-.2C289.4 186.3 280 200 271 214c2.3-14.9 4.6-30.2 7.4-45.4-7-4.4-12.6-11.8-15.7-20.4-9.5 30.5-16.3 62.9-25.1 90.9-1.2-.2-2.5-.3-3.7-.3-15.8-.1-29.7 13.6-33.3 23.9 12.1 10.4 25.4 12.4 36.3 7.6-4.1 7.3-8.3 14.7-12.3 22.1-3.6-1.6-7.3-2.4-10.8-2.4-11.4-.1-21.8 7.1-28.1 14.9 6.9-32.8 13.1-65.6 17.6-98.3 18.4 9.3 37.5 1.1 46-19.6-7.2-7.5-14.8-10.5-22-10.6-7.9-.1-15.4 3.4-21.3 8.1 1.3-11.3 2.3-22.6 3-33.9 18.8 18.5 43.1 13.5 55.1-9.1-7.1-9-15.2-12.5-23-12.8-13.6-.4-26.4 9.3-31.9 18.1.6-10.7 1-21.3 1-31.9 20.5 9.6 40.2-.6 46.8-23.2-7.2-6.03-14.3-8.36-20.8-8.26-10.8.16-20.2 6.95-26.2 14.71-.2-7.05-.6-14.1-1.1-21.13 23.4 7.71 42.3-6.26 44.5-30.81-19.8-10.93-35-.74-42.9 11.84-1.8-14.09-11-30.7-30.4-30.72zm178 13.92c-36.8 5.82-59.7 28.28-75.7 58l2.4-.6c5.3-1 10.4-.5 15 1.2 12.2-23.81 30.2-44.39 58.3-58.6zM490.2 105c-47.4 67.9-110.8 96.8-173.1 128.2 5.3 10.5 4.6 24.3-1.7 36v.1c65.8-40.8 132.8-79.5 174.8-164.3zm-89.7 4.4c-15.8-.2-29.7 13.7-33.3 23.9 20.9 18 45.3 10.9 55.3-13.3-7.2-7.5-14.8-10.5-22-10.6zm-111 6.8c-.4.1-.8.1-1.2.2-6.3 1.2-12 10.1-9.7 21.9 2.3 11.8 11 18 17.2 16.7 6.3-1.2 12-10.1 9.7-21.9-2.2-11.1-9.8-17.2-16-16.9zM84.98 154.4c-1.49 0-3.08.1-4.59.1 9.39 25.3 19.49 46.9 40.81 59.9h.1c14.2 9 31.2 6.5 45.9.9l-42.4-35.1 52.9 28c1.5-8.9 6.7-20.8 1.3-29.3h-.1v-.1c-24.5-15.9-55.3-24.1-93.92-24.4zm206.92 81.3c-5.5.2-12.2 4-16.5 11.9-5.7 10.6-2.9 20.9 2.7 23.9 8.6 3.7 18.2-5 21.4-10.8 5.7-10.6 2.9-20.8-2.7-23.9-1.4-.8-3.1-1.1-4.9-1.1zm-3.1 54.3c-1.5 0-3.1 0-4.6.1-9.2.4-18.2 1.8-27 4.1h-.1c.1 0-1.5.7-3.4 3.3-1.9 2.6-4.1 6.5-5.9 11.2-2.7 6.5-4.8 14.3-6.2 21.6l64-10.1-51.9 20.6c5.4 8 6.9 11.3 8.2 17.2 8.3 5.3 17.1 7.7 28.2 5 27.6-6.5 49.3-29 72-55.5-26-11.9-50.2-17.7-73.3-17.5zm-137.2 17.9l-9 22.9c32.7 14.4 60.6 31.1 87.3 47.9l12.5-22.6c-31.9-9.8-62-26.3-90.8-48.2zm-12.6 41c-20.9 27.3-46.01 51-74.71 64.9l7.88 16.2c33.33-16.2 60.93-43.1 83.53-73.2-5.4-2.7-11-5.4-16.7-7.9zm20.3 9.7c-23.6 42.1-46.3 72.1-70.35 116.1l15.85 8.6c23.4-42.9 46-73 70.5-116.3-5.2-2.8-10.6-5.6-16-8.4zm26.2 14.2c-24.6 37.7-42.2 68.5-59.6 108.3l16.4 7.2c17.1-39 34.2-68.8 58.6-106.4-5.1-3.1-10.2-6.2-15.4-9.1zm23 13.7c-15.4 26-17.1 57-19.8 80.6l17.8 2.1c2.9-24.2 5.1-52.2 17.3-73.1z\\"/></svg>"};
function iconFor(it){if(it.slot==='wp')return ICONS[it.type||wpnType(it.name)]||WPNG[wpnType(it.name)];return it.slot==='rb'?'袍':'宝'}
var FUSESEL=[];
function pickFuse(iid){var i=FUSESEL.indexOf(iid);if(i>=0)FUSESEL.splice(i,1);else{if(FUSESEL.length>=2)FUSESEL.shift();FUSESEL.push(iid)}var el=$('fuseSel');if(el)el.textContent='已选熔炼材料：'+FUSESEL.length+'/2';renderInv()}
function eqRow(it,worn){var affs=(it.affixes||[]).map(affTxt).join(' · ');if(!affs&&it.stat)affs=STAT_CN[it.stat]+' +'+Math.round(it.pct*100)+'%';
var cmp='';if(!worn&&INV&&INV.wear[it.slot]){var a=affSum(it),b=affSum(INV.wear[it.slot]);var parts=[];['atk','hp','spd'].forEach(function(k){var d=Math.round(((a[k]||0)-(b[k]||0))*100);if(d!==0)parts.push('<span style="color:'+(d>0?'#4dff88':'#ff5f6a')+'">'+AFF_CN[k]+' '+(d>0?'+':'')+d+'% '+(d>0?'↑':'↓')+'</span>')});if(parts.length)cmp='<br/><span class="sub">换上对比：'+parts.join(' ')+'</span>'}
return '<div class="eqitem q'+it.q+'"><span class="eqic">'+iconFor(it)+'</span><div class="eqinf"><b style="color:'+QCLR[it.q-1]+'">'+it.name+'</b> <span class="sub">'+QN[it.q-1]+' · '+SLOT_CN[it.slot]+'</span><br/><span class="sub">'+affs+'</span>'+(it.fx?'<br/><span style="color:#ffd76a;font-weight:bold">特效 · '+it.fx.label+'</span>':'')+cmp+'</div>'+(worn?'<button class="m" onclick="unEq(\\''+it.slot+'\\')">卸下</button>':'<button class="m" onclick="wearEq('+it.iid+')">穿戴</button>'+(it.slot==='wp'?'<button class="m" onclick="pickFuse('+it.iid+')">选</button>':''))+'</div>'}
function eqSection(){var h='<div class="rt">已穿戴</div>';['wp','rb','tr'].forEach(function(s){var it=INV.wear[s];h+=it?eqRow(it,true):'<div class="eqitem dim"><span class="eqic">空</span><div class="eqinf"><span class="sub">'+SLOT_CN[s]+'：未穿戴</span></div></div>'});
h+='<div class="rt" style="margin-top:8px">背包装备（'+INV.bag.length+'/12）</div>';
if(!INV.bag.length)h+='<div class="sub">背包空空，去对局里击杀敌人掉落拾取吧</div>';
INV.bag.forEach(function(it){h+=eqRow(it,false)});return h}
function renderInv(){if(!INV)return;
var h=eqSection()+'<div class="rt" style="margin-top:8px">药品（对局内使用）</div>';
['hp','en','rage'].forEach(function(k){h+='<div class="eqitem"><span class="eqic">'+(ICONS['med_'+k]||'药')+'</span><div class="eqinf"><b>'+MED_CN[k]+'</b> ×'+(INV.meds[k]||0)+'<br/><span class="sub">'+MED_D[k]+'</span></div>'+((INV.meds[k]||0)>0?'<button class="m" onclick="useMed(\\''+k+'\\')">使用</button>':'')+'</div>'});
$('bagList').innerHTML=h;
var c=eqSection()+'<div class="rt" style="margin-top:8px">仙丹（跨局保留）</div>';
['py','xs','jj'].forEach(function(k){c+='<div class="eqitem"><span class="eqic" style="color:#c07aff">丹</span><div class="eqinf"><b>'+ELX_CN[k]+'</b> ×'+(INV.elix[k]||0)+(k==='xs'?'（已服 '+INV.xsUsed+'/20）':'')+'<br/><span class="sub">'+ELX_D[k]+'</span></div>'+(k!=='jj'&&(INV.elix[k]||0)>0?'<button class="m" onclick="useElx(\\''+k+'\\')">服用</button>':'')+'</div>'});
$('caveInv').innerHTML=c}
function wearEq(iid){send({type:'equip',iid:iid})}
function unEq(s){send({type:'unequip',slot:s})}
function useElx(k){send({type:'useElixir',elx:k})}
function useMed(k){send({type:'useMed',med:k})}
/* ---------------- 连接与消息 ---------------- */
function send(o){if(ws&&ws.readyState===1)ws.send(JSON.stringify(o))}
function conn(){var pr=location.protocol==='https:'?'wss':'ws';ws=new WebSocket(pr+'://'+location.host);
ws.onopen=function(){send({type:'hello',uid:uid,name:myName})};
ws.onmessage=function(e){hd(JSON.parse(e.data))};
ws.onclose=function(){toast('连接断开，3秒后重连');setTimeout(conn,3000)}}
function guestAct(){send({type:'guest'})}
function alcDo(r){var b=$('alcbar');if(b){b.classList.remove('go');void b.offsetWidth;b.classList.add('go')}send({type:'alchemy',recipe:r})}
function tribFx(ok){var d=document.createElement('div');d.className='tribfx '+(ok?'ok':'bad');d.textContent=ok?'渡劫成功！':'渡劫失败！';document.body.appendChild(d);setTimeout(function(){d.remove()},1600);if(!ok)shake(9);sfx(ok?'chime':'boom')}
function encPick(i){send({type:'encPick',i:i});$('sEnc').classList.remove('on')}
function facHTML(prof){if(!prof||!prof.fac)return '';var FN={hut:'洞府小屋',furn:'丹炉',field:'灵田'};var s='<div class="card t2" style="margin:8px 0"><b>洞府建设</b> ';for(var k in FN)s+='<span class="sub">'+FN[k]+' '+prof.fac[k]+'级</span> <button class="m" onclick="upFac(\\''+k+'\\')">升级('+(200*prof.fac[k])+'灵石)</button> ';if(prof.dex)s+='<br/><span class="sub">图鉴：系统 '+prof.dex.sys+'/120 · 武器收集 '+prof.dex.wp+' · 奇遇 '+prof.dex.enc+'</span>';return s+'</div>'}
function upFac(w){send({type:'cave',a:'upgrade',what:w})}
function cave(){if(!prof)return;
var need=prof.need||1;var pct=Math.min(100,Math.round(prof.exp/need*100));
$('ci').innerHTML=(OFF.exp>0?'<div class="offbar">闭关 '+OFF.h+' 小时，修为 +'+OFF.exp+'（已到账）</div>':'')+(prof.fortune?'<div class="sub" style="color:#ffe9a3">今日运势：'+prof.fortune.label+' · '+prof.fortune.desc+'</div>':'')+'道号：<b>'+prof.name+'</b><br/>私域境界：'+prof.realm+'<br/>修为：'+prof.exp+' / '+need+'<div class="prog"><div style="width:'+pct+'%"></div></div><div class="sub">距离下一境界还差 '+Math.max(0,need-prof.exp)+' 修为'+(prof.signStreak?' · 已连签 '+prof.signStreak+' 天':'')+'</div>灵石：'+prof.stones+' 气运：'+prof.luck+'<br/>战绩：'+prof.matches+'局 '+prof.wins+'胜 击杀'+prof.kills+' 夺舍'+prof.poss+(prof.field?'<br/>灵田：'+(prof.field.ready?'<b style="color:#4dff88">已成熟，可收获！</b>':'生长中，还剩 '+Math.max(1,Math.ceil(prof.field.left/60))+' 分钟'):'<br/>灵田：空');
var fr=$('facRow');if(fr)fr.innerHTML=facHTML(prof);
var dr=$('duelRec');if(dr&&prof.duel)dr.textContent='战绩 '+prof.duel.w+'胜 '+prof.duel.l+'负 · 连胜 '+prof.duel.streak;
$('alc').innerHTML='<div class="card t3" style="margin:8px 0"><b>丹炉</b> <span class="sub">丹材 ×'+(INV?INV.mats||0:0)+' · 丹渣 ×'+(INV?INV.zha||0:0)+'</span><div id="alcbar"><div></div></div><div class="mrow"><button class="m" onclick="alcDo(\\'py\\')">培元丹(3材)</button><button class="m" onclick="alcDo(\\'xs\\')">洗髓丹(5材)</button><button class="m" onclick="alcDo(\\'hp\\')">回血丹(2材)</button><button class="m" onclick="alcDo(\\'rage\\')">狂暴丹(3材)</button><button class="m" onclick="send({type:\\'cave\\',a:\\'sellzha\\'})">卖丹渣</button></div></div>';
$('guest').innerHTML=prof.guest?('<div class="card t2" style="margin:8px 0"><b>访客 · '+prof.guest.name+'</b><br/><span class="sub">“'+prof.guest.line+'”</span><br/><button class="p" style="margin-top:6px" onclick="guestAct()">与 TA 互动</button></div>'):'';
$('cs').innerHTML=card(sys);
$('cc').innerHTML=(prof.chronicle||[]).map(function(c){return '《'+c+'》'}).join('<br/>');
renderInv()}
function hooksHTML(m){var h=m.hooks||{};var s='<div class="grow" style="margin:0 0 8px">';if(h.nemesis)s+='<div class="sub" style="color:#ff9ecb">仇人 '+h.nemesis+(h.nemRank?' 还在第 '+h.nemRank+' 名':'')+'——下局亲手超他！</div>';if(h.evoLeft>0)s+='<div class="sub" style="color:#ffe9a3">进化就差一点：还差 '+h.evoLeft+'</div>';if(h.tier4)s+='<div class="sub mystery">你的狗屎系统似乎动了一下……</div>';if(m.questDone)s+='<div class="sub" style="color:#4dff88">目标达成：'+m.questDone+'（奖励 150 灵石）</div>';if(m.nextQuest)s+='<div class="sub">下局目标：'+m.nextQuest+'</div>';if(m.haul)s+='<div class="sub" style="color:#ffd76a">此行收获已入洞府：灵石 +'+m.haul.stones+' · 修为 +'+m.haul.exp+' · 拾取 '+m.haul.lootN+' 次</div>';return s+'</div>'}
function growthHTML(m){var me=(m.board||[])[m.rank-1]||{shuang:0,kills:0};var pv=m.prev||null;var mx=1,mk=1;(m.board||[]).forEach(function(b){if(b.shuang>mx)mx=b.shuang;if(b.kills>mk)mk=b.kills});
function row(label,v,p,max){var d=p===null?'首局':(v-p>=0?'+'+(v-p):String(v-p));return '<div class="sub">'+label+'：'+v+'（上局 '+(p===null?'—':p)+'，'+d+'）</div><div class="prog"><div style="width:'+Math.min(100,Math.round(v/max*100))+'%"></div></div>'}
return '<div class="grow"><div class="sub" style="color:#ffe9a3;font-weight:bold">本局成长 · 第 '+m.rank+' 名'+(pv?'（上局第 '+pv.rank+' 名）':'')+'</div>'+row('爽值',me.shuang,pv?pv.sv:null,mx)+row('击杀',me.kills,pv?pv.kills:null,mk)+'</div>'}
function hd(m){switch(m.type){
case 'caveOn':enterCaveWorld();break;
case 'caveState':CST=m;break;
case 'cfx':if(m.k==='hit'){floatTxt(m.x,m.y,'-'+m.dmg,'#fff');sfx('thock')}else if(m.k==='streak'){floatTxt(m.x,m.y-40,'连斩 ×'+m.n+'！','#ffd76a');sfx('chime')}else{pt(m.x,m.y,'#ffa94d',12);sfx('chime')}break;
case 'duelInvite':if(confirm('【约战】'+m.from+' 向你发起擂台挑战！彩头 '+m.stake+' 灵石'+(m.bo3?'，三局两胜':'，一局定胜负')+'。接受？'))send({type:'duelResp',code:m.code,ok:1});else send({type:'duelResp',code:m.code,ok:0});break;
case 'duelOpen':toast('公开房号：'+m.code);$('duCode').value=m.code;break;
case 'arenaOn':inArenaW=true;inMatch=false;inCaveW=false;show(null);var hd3=$('hud');hd3.classList.remove('hide');hd3.classList.add('ctlonly');hd3.style.display='';toast(m.watch?'观战中：'+m.code:'擂台开打！对手 '+m.foe);startLoop();break;
case 'arenaState':AST=m;break;
case 'arenaEnd':exitLand();inArenaW=false;AST=null;$('hud').classList.remove('ctlonly');$('hud').style.display='';bigText(m.winner===myName?'擂台胜！':'擂台落幕');toast('擂台结束：胜者 '+m.winner+'（彩头 '+m.stake+' 灵石）');show('sCave');refreshCave();break;
case 'layer':toast('进入 '+m.name+'（真人 '+m.humans+'）');LAYERNAME=m.name;break;
case 'welcome':uid=m.uid;localStorage.setItem('wj_uid',uid);prof=m.profile;sys=m.system;myName=prof.name;$('nm').value=myName;
if(m.account){acct=m.account;localStorage.setItem('wj_username',acct)}updAcct();
OFF={exp:m.offline||0,h:m.offlineH||0};if(m.offline>0)toast('离线修行获得修为 '+m.offline);
if(sys){$('rollBox').classList.remove('hide');$('rollRes').innerHTML=card(sys)}show('sLogin');break;
case 'rolled':sys=m.system;$('rollBox').classList.remove('hide');$('rollRes').innerHTML=card(sys);var rcd=$('rollRes').querySelector('.card');if(rcd){rcd.classList.add('flip');if(sys.tier===0)rcd.classList.add('t0glow')}if(sys.tier===0){bigText('王炸降临');sfx('chime')}else if(sys.tier===4){setTimeout(function(){toast('？？？：此物不简单……')},650)}ban({text:'绑定系统：'+sys.name+' · '+sys.tierName,type:sys.tier===0?'wangzha':'normal'});break;
case 'profile':prof=m.profile;if($('sCave').classList.contains('on'))cave();break;
case 'inv':INV={bag:m.bag||[],wear:m.wear||{wp:null,rb:null,tr:null},elix:m.elix||{py:0,xs:0,jj:0},xsUsed:m.xsUsed||0,meds:m.meds||{hp:0,en:0,rage:0}};renderInv();break;
case 'tip':toast(m.msg||'');break;
case 'authOk':acct=m.username;localStorage.setItem('wj_username',acct);$('ap').value='';updAcct();toast(m.msg||'成功');break;
case 'authErr':toast(m.msg||'操作失败');break;
case 'matchStart':inMatch=true;sys=m.system;views={};floats=[];rings=[];pillars=[];ghosts=[];$('hud').classList.remove('hide');show(null);break;
case 'state':S=m;updViews();hud();if(!m.you.ghost&&m.you.hp>0)cv.classList.remove('grey');break;
case 'banner':ban({text:m.text,type:m.kind||'normal'});break;
case 'shout':if(inMatch){ban({text:m.text,type:'shout',style:m.style});if(m.lv>=3){var fl3=$('flash');fl3.style.background='radial-gradient(circle,rgba(255,180,60,.5),transparent 70%)';fl3.classList.remove('on');void fl3.offsetWidth;fl3.classList.add('on');if(m.short)bigText(m.short);sfx('boom')}}else{globLine(m.text)}break;
case 'narration':narrShow(m.text);break;
case 'fused':toast('熔炼成功！新武器【'+m.item.name+'】出炉');bigText('出炉！');sfx('chime');break;
case 'alc':if(m.boom){shake(8);sfx('boom')}else if(m.ok)sfx('chime');break;
case 'trib':tribFx(m.ok);break;
case 'enc':$('encTitle').textContent='奇遇 · '+m.title;$('encBody').textContent=m.text;$('encOpts').innerHTML=m.options.map(function(o,i){return '<button class="p" style="width:100%;margin-top:8px" onclick="encPick('+i+')">'+o+'</button>'}).join('');$('sEnc').classList.add('on');break;
case 'chat':dm(m.from,m.text,m.kind);if(m.kind==='taunt'&&m.from!==myName)dmkRain(['就这？','废物！','哈哈哈','跪下吧']);break;
case 'hit':pt(m.x,m.y,'#ffcf6a',6);floatTxt(m.x,m.y-16,'-'+m.d,m.d>=50?'#ffd76a':'#ffffff',m.d>=50);hitFx(m.x,m.y);sfx('thock');break;
case 'kill':hitStop();pt(m.x,m.y,'#ffd76a',26);pt(m.x,m.y,'#ff6a9f',14);floatTxt(m.x,m.y-30,'+爽值','#ffd76a',true);sfx('chime');break;
case 'hurt':if(S){pt(S.you.x,S.you.y,'#ff4d6d',8);if(m.d>=35)shake(4)}break;
case 'loot':sfx('ding');if(m.kind==='eq')toast('拾取装备：'+m.name);else if(m.kind==='med')toast('拾取药品：'+MED_CN[m.med]);else if(m.kind==='elx')toast('拾取仙丹：'+ELX_CN[m.elx]);else toast('拾取宝物 品质'+m.q+' 修为+'+m.exp);break;
case 'evolve':if(!m.name)break;ban({text:'系统觉醒：'+m.name+'！',type:'evolve'});if(sys&&sys.tier===4){petals();bigText('觉醒！')}else{bigText('觉醒！');if(S)pillars.push({x:S.you.x,y:S.you.y,at:performance.now()})}sfx('chime');break;
case 'fx':if(m.k==='tele'){teles.push({x:m.x,y:m.y,r:m.r||230,at:performance.now()+500});sfx('whoosh')}else fxDo(m);break;
case 'dead':$('di').textContent='你被 '+m.killer+' 击杀，掉落灵石与宝物，境界受损。';$('sDead').classList.add('on');cv.classList.add('grey');bigText('我不甘心！');$('bCurse').classList.toggle('hide',!m.curse);break;
case 'duel':$('dt').textContent='夺舍 '+m.target;$('sDuel').classList.add('on');break;
case 'defend':$('dt').textContent=m.from+' 正在夺舍你！';$('sDuel').classList.add('on');break;
case 'possWin':$('sDuel').classList.remove('on');$('sDead').classList.remove('on');ban({text:'夺舍成功！你接管了 '+m.name+' 的身体',type:'possess'});cv.classList.add('inv');setTimeout(function(){cv.classList.remove('inv')},340);var fl2=$('flash');fl2.style.background='radial-gradient(circle,rgba(160,80,255,.5),transparent 70%)';fl2.classList.remove('on');void fl2.offsetWidth;fl2.classList.add('on');bigText('鸠占鹊巢！');break;
case 'possLose':$('sDuel').classList.remove('on');toast('夺舍失败，魂力受损');break;
case 'settle':exitLand();inMatch=false;$('hud').classList.add('hide');$('sDead').classList.remove('on');$('sDuel').classList.remove('on');$('vig').classList.remove('on');
$('sr').innerHTML=hooksHTML(m)+'你的排名：第 '+m.rank+' 名<br/>'+m.board.slice(0,8).map(function(b,i){return (i+1)+'. '+b.name+' 爽值'+b.shuang+' 击杀'+b.kills+(b.evolved?' [已觉醒]':'')}).join('<br/>');
$('ss').innerHTML=m.story.map(function(c){return '<div class="chap">《'+c+'》</div>'}).join('');
$('sw').innerHTML='获得灵石 '+m.stones+'，私域修为 '+m.gain+growthHTML(m);$('bNext').textContent=(m.hooks&&m.hooks.nemesis)?('再来一局：亲手打脸 '+m.hooks.nemesis):'再来一局（保留当前系统）';show('sSet');break;
case 'left':exitLand();inMatch=false;$('hud').classList.add('hide');$('vig').classList.remove('on');if(m.profile)prof=m.profile;cave();show('sCave');break}}
var ULTC={meteor:'#ff7a3c',summon:'#4dffc3',devour:'#b06aff',heal:'#4dff88',shield:'#6ad1ff',berserk:'#ff4d6d',blink:'#a3e8ff',time:'#8a6aff',sign:'#ffd76a',flag:'#ffd76a',execute:'#ff4d6d',stealth:'#9aa3c0',reveal:'#6ad1ff',swap:'#ff6af2',charge:'#ffe9a3',revive:'#4dff88'};
var narrTimer=null,globTimer=null,dmkAt=0;
function narrShow(t){var n=$('narr');n.textContent='—— '+t+' ——';n.classList.add('on');clearTimeout(narrTimer);narrTimer=setTimeout(function(){n.classList.remove('on')},3600)}
function globLine(t){var g=$('glob');g.textContent=t;g.classList.add('on');clearTimeout(globTimer);globTimer=setTimeout(function(){g.classList.remove('on')},5200)}
function dmkRain(words,gold){var t=Date.now();if(t-dmkAt<4000)return;dmkAt=t;for(var i=0;i<4;i++){var d=document.createElement('div');d.className='dmk'+(gold?' gold':'');d.textContent=words[i%words.length];d.style.left=(Math.random()<0.5?Math.random()*12:88+Math.random()*10)+'vw';d.style.animationDuration=(1.6+Math.random()*0.9)+'s';document.body.appendChild(d);(function(el){setTimeout(function(){el.remove()},2700)})(d)}}
function petals(){if(document.querySelectorAll('.petal').length>18)return;for(var i=0;i<14;i++){var d=document.createElement('div');d.className='petal';d.style.left=(Math.random()*96)+'vw';d.style.animationDuration=(2+Math.random()*1.4)+'s';d.style.animationDelay=(Math.random()*0.5)+'s';document.body.appendChild(d);(function(el){setTimeout(function(){el.remove()},4200)})(d)}}
function confetti(){if(!S)return;var cols=['#ffd76a','#ff6a9f','#4dffc3','#fff6c9'];for(var i=0;i<8;i++)pt(S.you.x+(Math.random()*220-110),S.you.y+(Math.random()*220-110),cols[i%4],22)}
var hitStopUntil=0;
function hitStop(){hitStopUntil=performance.now()+55}
function hlFx(m){hitStop();var MAP={face:['打脸！','#ffd76a'],comeback:['绝境反杀！','#ff4d6d'],streak:['连斩全场！','#ff9d5f'],possess:['夺舍成功！','#c07aff'],evolve:['觉醒！','#ffd76a'],reversal:['深藏不露！','#4dffc3']};var t=MAP[m.hl]||['高光时刻！','#ffd76a'];bigText(t[0]);var fl=$('flash');fl.classList.remove('on');void fl.offsetWidth;fl.classList.add('on');if(m.x!==undefined)pt(m.x,m.y,t[1],34);sfx(m.hl==='face'||m.hl==='streak'?'chime':'boom');if(m.hl==='face')confetti();shake(5)}
function fxDo(m){if(m.k==='hl'){hlFx(m);return}
if(m.k==='level'){bigText('突破！');pt(m.x,m.y,'#6ad1ff',26);pillars.push({x:m.x,y:m.y,at:performance.now()});sfx('chime')}
else if(m.k==='heal'){pt(m.x,m.y,'#4dff88',14);sfx('heal')}
else if(m.k==='ult'){var c=ULTC[m.u]||'#ff9d5f';pt(m.x,m.y,c,30);rings.push({x:m.x,y:m.y,c:c,at:performance.now()});if(S&&Math.hypot(m.x-S.you.x,m.y-S.you.y)<90){sfx('boom');shake(5)}}
else if(m.x!==undefined)pt(m.x,m.y,'#ff9d5f',30)}
function pt(x,y,c,n){for(var i=0;i<n;i++){if(parts.length>=500)parts.splice(0,parts.length-499);parts.push({x:x,y:y,vx:(Math.random()-.5)*260,vy:(Math.random()-.5)*260,l:.5+Math.random()*.4,c:c})}}
function floatTxt(x,y,txt,c,big){if(floats.length>=40)floats.shift();floats.push({x:x,y:y,txt:txt,c:c,big:!!big,at:performance.now()})}
function hitFx(x,y){var best=null,bd=3600;for(var id in views){var v=views[id];var d=(v.tx-x)*(v.tx-x)+(v.ty-y)*(v.ty-y);if(d<bd){bd=d;best=v}}
if(best){best.flash=performance.now();best.jx=(Math.random()-.5)*7;best.jy=(Math.random()-.5)*7}}
function updViews(){if(!S)return;var seen={},nowMs=performance.now();
for(var i=0;i<S.ents.length;i++){var e=S.ents[i];seen[e.id]=1;var v=views[e.id];
if(!v){v=views[e.id]={x:e.x,y:e.y,tx:e.x,ty:e.y,ang:0,tang:0,flash:0,jx:0,jy:0,swing:0,ev:!!e.ev,e:e,lg:0}}
var dx=e.x-v.tx,dy=e.y-v.ty;v.tx=e.x;v.ty=e.y;
if(dx*dx+dy*dy>4)v.tang=Math.atan2(dy,dx);
if(e.id===S.you.id)v.tang=Math.atan2(lastAim.y,lastAim.x);
if(e.ev&&!v.ev&&v.e){pillars.push({x:e.x,y:e.y,at:nowMs});if(e.id===S.you.id)bigText('觉醒！')}
v.ev=!!e.ev;v.e=e}
for(var id in views)if(!seen[id])delete views[id]}
function hud(){if(S&&S.you){var bu=$('bUlt'),bd=$('bDash');if(bu)bu.textContent=S.you.ultCd>0?('大招 '+S.you.ultCd.toFixed(1)):(S.you.en>=50?'大招':'大招'+Math.floor(S.you.en)+'%');if(bd)bd.textContent=S.you.dashCd>0?('闪避 '+S.you.dashCd.toFixed(1)):'闪避'}if(!S)return;var y=S.you;
$('act').textContent=['第一幕','第二幕','第三幕'][S.act-1];
$('tm').textContent=('0'+Math.floor(S.left/60)).slice(-2)+':'+('0'+Math.floor(S.left%60)).slice(-2);
$('al').textContent='存活 '+S.alive;
$('pn').textContent=prof?prof.name:'';
$('rm').textContent=y.rm+' 击杀'+y.kills;
$('hpf').style.width=Math.max(0,y.hp/y.mhp*100)+'%';
$('hpt').textContent=Math.max(0,Math.floor(y.hp))+'/'+y.mhp;
$('enf').style.width=y.en+'%';
if(dispSv===null)dispSv=y.shuang;var df=y.shuang-dispSv;
if(df>0){dispSv+=Math.max(1,Math.round(df*0.3));if(dispSv>y.shuang)dispSv=y.shuang}else dispSv=y.shuang;
$('sv').innerHTML='<span class="bdg gold'+(df>=50?' pulse':'')+'">爽值 '+dispSv+'</span><span class="bdg">灵石 '+y.stones+'</span>';
$('sy').innerHTML=y.sys.name+(y.ev?' · 已觉醒':'')+'<br/>大招CD '+y.ultCd.toFixed(1);
$('rk').innerHTML=S.top.map(function(t,i){var cl=(i===0?'rk1':i===1?'rk2':i===2?'rk3':'')+(t.n===myName?' me':'');return '<span class="'+cl+'">'+(i+1)+'. '+t.n+' '+t.s+'</span>'}).join('<br/>');
$('quest').innerHTML=(y.quest?('目标：'+y.quest.label+'（'+y.quest.done+'/'+y.quest.need+'）'):'')+(prof&&prof.fortune?'<br/>运势：'+prof.fortune.label:'');
$('feed').innerHTML=S.feed.join('<br/>');
var md=y.meds||{hp:0,en:0,rage:0};
$('bMedHp').textContent='回血丹 ×'+md.hp;$('bMedEn').textContent='回气丹 ×'+md.en;$('bMedRage').textContent='狂暴丹 ×'+md.rage;
if(INV)INV.meds=md;
$('vig').classList.toggle('on',!y.ghost&&y.hp/y.mhp<0.3);
if(y.ghost&&!y.duel){$('sDead').classList.add('on');pts()}else $('sDead').classList.remove('on');
if(y.duel){$('sDuel').classList.add('on');var tt=Math.max(1,y.duel.my+y.duel.their);$('dmy').style.width=(y.duel.my/tt*100)+'%';$('dth').style.width=(y.duel.their/tt*100)+'%'}else $('sDuel').classList.remove('on')}
function pts(){if(!S)return;var me=S.you;
var ts=S.ents.filter(function(e){return e.id!==me.id&&!e.dead&&!e.gh&&e.k!=='boss'&&e.hp/e.mhp<0.45&&Math.hypot(e.x-me.x,e.y-me.y)<300}).slice(0,5);
$('pt').innerHTML='';
if(!ts.length){$('pt').innerHTML='<div class="sub">附近没有残血目标，用摇杆移动寻找机会</div>';return}
ts.forEach(function(t){var b=document.createElement('button');b.textContent='夺舍 '+t.n+'（'+Math.floor(t.hp/t.mhp*100)+'%血）';b.onclick=function(){send({type:'possess',target:t.id})};$('pt').appendChild(b)})}
function near(){if(!S)return null;var me=S.you,b=null,bd=1e9;for(var i=0;i<S.ents.length;i++){var e=S.ents[i];if(e.id===me.id||e.dead||e.gh)continue;var d=Math.hypot(e.x-me.x,e.y-me.y);if(d<bd){bd=d;b=e}}return b}
/* ---------------- 绘制模块(建模) ---------------- */
var SCHOOL_CLR={'签':'#ffd76a','吞':'#b06aff','时':'#6ad1ff','逼':'#ff5f6a','六':'#9aa3c0','弹':'#ff9d5f','血':'#ff4d6d','舍':'#4dffc3','宝':'#7dff6a','宗':'#f2f2f2','禁':'#ff6af2','废':'#8f9bbd','妖':'#ff4d6d'};
function rr(x,y,w,h,r){cx.beginPath();cx.moveTo(x+r,y);cx.arcTo(x+w,y,x+w,y+h,r);cx.arcTo(x+w,y+h,x,y+h,r);cx.arcTo(x,y+h,x,y,r);cx.arcTo(x,y,x+w,y,r);cx.closePath()}
function makeBg(act){bgC=document.createElement('canvas');bgC.width=2400;bgC.height=2400;var b=bgC.getContext('2d');
var tint=['#0b1626','#150b2a','#260b12'][act-1]||'#0b1626';
var g=b.createRadialGradient(1200,1200,200,1200,1200,1750);g.addColorStop(0,tint);g.addColorStop(1,'#04040a');b.fillStyle=g;b.fillRect(0,0,2400,2400);
b.strokeStyle='rgba(110,140,220,.07)';b.lineWidth=1;
for(var i=0;i<=2400;i+=160){b.beginPath();b.moveTo(i,0);b.lineTo(i,2400);b.stroke();b.beginPath();b.moveTo(0,i);b.lineTo(2400,i);b.stroke()}
for(var j=0;j<430;j++){var r=Math.random()*2.1+0.5;b.fillStyle='rgba(255,232,170,'+(0.08+Math.random()*0.22)+')';b.beginPath();b.arc(Math.random()*2400,Math.random()*2400,r,0,6.283);b.fill()}
for(var k=0;k<50;k++){b.fillStyle='rgba(140,220,255,'+(0.04+Math.random()*0.1)+')';b.beginPath();b.arc(Math.random()*2400,Math.random()*2400,Math.random()*3+1.4,0,6.283);b.fill()}
bgAct=act}
function weaponShape(t){cx.lineCap='round';
if(t==='dao'){cx.beginPath();cx.moveTo(0,0);cx.quadraticCurveTo(16,-6,27,-2);cx.lineTo(27,3);cx.quadraticCurveTo(15,4,2,4);cx.closePath();cx.fillStyle='#dfe6ff';cx.fill();cx.fillStyle='#8a6a2f';cx.fillRect(-6,-1.5,6,3)}
else if(t==='zhang'){cx.strokeStyle='#7a5230';cx.lineWidth=3;cx.beginPath();cx.moveTo(-7,0);cx.lineTo(24,0);cx.stroke();cx.beginPath();cx.arc(28,0,5.5,0,6.283);cx.fillStyle='#ffd76a';cx.fill()}
else if(t==='shan'){cx.fillStyle='#ffb27a';for(var i=-2;i<=2;i++){cx.save();cx.rotate(i*0.22);cx.beginPath();cx.moveTo(0,0);cx.lineTo(25,-4.5);cx.lineTo(25,4.5);cx.closePath();cx.globalAlpha*=0.85;cx.fill();cx.restore()}cx.fillStyle='#8a6a2f';cx.fillRect(-5,-1.5,6,3)}
else if(t==='ding'){cx.fillStyle='#c9a44a';cx.beginPath();cx.arc(11,0,8.5,0,6.283);cx.fill();cx.fillRect(3,-12,4,5);cx.fillRect(15,-12,4,5);cx.fillRect(5,7,3,5);cx.fillRect(14,7,3,5)}
else if(t==='qiang'){cx.strokeStyle='#8a6a2f';cx.lineWidth=3;cx.beginPath();cx.moveTo(-8,0);cx.lineTo(22,0);cx.stroke();cx.beginPath();cx.moveTo(22,-4);cx.lineTo(34,0);cx.lineTo(22,4);cx.closePath();cx.fillStyle='#e8ecff';cx.fill()}
else if(t==='gong'){cx.strokeStyle='#a35b2b';cx.lineWidth=3;cx.beginPath();cx.arc(6,0,17,-1.2,1.2);cx.stroke();cx.strokeStyle='#e8e8f0';cx.lineWidth=1;var gx=6+17*Math.cos(1.2),gy=17*Math.sin(1.2);cx.beginPath();cx.moveTo(gx,-gy);cx.lineTo(gx,gy);cx.stroke();cx.beginPath();cx.moveTo(-4,0);cx.lineTo(20,0);cx.strokeStyle='#ffd76a';cx.lineWidth=2;cx.stroke()}
else if(t==='chui'){cx.fillStyle='#8a6a2f';cx.fillRect(-6,-2,14,4);cx.fillStyle='#9aa3c0';rr(6,-10,17,20,4);cx.fill();cx.fillStyle='#c9d2ea';rr(6,-10,17,6,3);cx.fill()}
else{cx.beginPath();cx.moveTo(2,-2.5);cx.lineTo(26,-1);cx.lineTo(29,0);cx.lineTo(26,1);cx.lineTo(2,2.5);cx.closePath();cx.fillStyle='#e8ecff';cx.fill();cx.fillStyle='#ffd76a';cx.fillRect(-1,-4.5,3,9);cx.fillStyle='#8a6a2f';cx.fillRect(-7,-1.5,6,3)}}
function drawWeapon(v,ang){var e=v.e;var w=e.wpn;var type=w?wpnType(w.n):'jian';var q=w?w.q:1;
if(e.k==='boss'){type='dao';q=Math.max(q,4)}
var nowMs=performance.now();var sw=(v.swing&&nowMs-v.swing<200)?Math.sin((nowMs-v.swing)/200*Math.PI)*-0.95:0;
cx.save();cx.translate(Math.cos(ang)*e.r*1.02,Math.sin(ang)*e.r*1.02);cx.rotate(ang+sw);cx.scale(1.22,1.22);
if(e.skin==='gold'){cx.shadowColor='#ffd76a';cx.shadowBlur=18}
else if(q>=2){cx.shadowColor=QCLR[q-1];cx.shadowBlur=q>=5?24:(q>=4?17:11)}
if(q>=4){cx.globalAlpha=0.20;cx.save();cx.rotate(-0.24);weaponShape(type);cx.restore();cx.globalAlpha=0.42;cx.save();cx.rotate(-0.12);weaponShape(type);cx.restore();cx.globalAlpha=1}
weaponShape(type);cx.restore()}
function drawDrop(l){var nowMs=performance.now();var kind=l.kind||'chest';
cx.save();cx.translate(l.x,l.y);
if(kind!=='chest'){var col=kind==='eq'?(l.item&&l.item.q?QCLR[l.item.q-1]:'#ffd76a'):kind==='med'?'#4dff88':kind==='mat'?'#ffa94d':'#c07aff';
var pu=0.5+0.22*Math.sin(nowMs/240+l.id);
var g=cx.createLinearGradient(0,-118,0,0);g.addColorStop(0,'rgba(0,0,0,0)');g.addColorStop(1,col);cx.globalAlpha=pu*0.55;cx.fillStyle=g;cx.fillRect(-7,-118,14,118);cx.globalAlpha=1;
cx.translate(0,Math.sin(nowMs/300+l.id)*3);cx.shadowColor=col;cx.shadowBlur=14;
if(kind==='eq'){cx.strokeStyle=col;cx.lineWidth=3;cx.beginPath();cx.moveTo(0,-14);cx.lineTo(0,7);cx.moveTo(-6,1);cx.lineTo(6,1);cx.stroke();cx.beginPath();cx.arc(0,12,3,0,6.283);cx.stroke()}
else if(kind==='med'){cx.fillStyle='#ffffff';rr(-9,-6,18,12,6);cx.fill();cx.fillStyle='#ff4d6d';rr(0,-6,9,12,4);cx.fill()}
else if(kind==='mat'){cx.strokeStyle=col;cx.lineWidth=2.5;cx.beginPath();cx.moveTo(0,10);cx.quadraticCurveTo(-2,-4,-9,-10);cx.moveTo(0,10);cx.quadraticCurveTo(2,-4,9,-10);cx.moveTo(0,10);cx.lineTo(0,-12);cx.stroke()}
else{cx.fillStyle=col;rr(-6,-3,12,15,3);cx.fill();cx.fillRect(-2.5,-8,5,5);cx.fillStyle='#8a5a2b';cx.fillRect(-2.5,-11,5,3)}
}else{var cols=['#7f8f9f','#6ad1ff','#b06aff','#ff9d5f','#ffd76a'];cx.rotate(nowMs/600);cx.fillStyle=cols[l.q-1];cx.shadowColor=cols[l.q-1];cx.shadowBlur=l.q*5;cx.fillRect(-9,-9,18,18)}
cx.restore()}
var EVCLR={beasts:'#ffb27a',meteor:'#ff5f6a',merchant:'#ffd76a',spring:'#4dffc3',swords:'#a3e8ff',elder:'#ffe9a3',cicada:'#ffd76a'};
function drawEv(ev){var nowMs=performance.now();cx.save();cx.translate(ev.x,ev.y);
if(ev.kind==='ruins'||ev.kind==='leyline'){cx.strokeStyle=ev.kind==='ruins'?'#ffd76a':'#4dc3ff';cx.lineWidth=3;cx.beginPath();cx.arc(0,0,ev.r||150,0,6.283);cx.stroke();cx.fillStyle=ev.kind==='ruins'?'rgba(255,215,106,.10)':'rgba(77,195,255,.12)';cx.fill();cx.fillStyle='#fff';cx.font='bold 13px sans-serif';cx.textAlign='center';cx.fillText(ev.kind==='ruins'?'古修士残迹·高掉率':'灵脉喷发·站圈夺脉',0,-(ev.r||150)-8)}
if(ev.kind==='spring'){for(var i=0;i<3;i++){cx.beginPath();cx.arc(0,0,20+((nowMs/700+i*0.33)%1)*70,0,6.283);cx.strokeStyle='rgba(77,255,195,.5)';cx.lineWidth=2;cx.stroke()}cx.fillStyle='rgba(77,255,195,.16)';cx.beginPath();cx.arc(0,0,95,0,6.283);cx.fill()}
else if(ev.kind==='swords'){cx.beginPath();cx.arc(0,0,220,0,6.283);cx.strokeStyle='rgba(163,232,255,.6)';cx.setLineDash([8,8]);cx.lineWidth=2;cx.stroke();cx.setLineDash([]);cx.strokeStyle='#dfe6ff';cx.lineWidth=3;for(var i=0;i<6;i++){var ox=((i*67)%200)-100,oy=-160+((nowMs/3+i*53)%190);cx.beginPath();cx.moveTo(ox,oy);cx.lineTo(ox,oy+26);cx.stroke()}}
else if(ev.kind==='merchant'||ev.kind==='elder'){cx.fillStyle=ev.kind==='merchant'?'#8a6aff':'#e8e0c8';cx.beginPath();cx.moveTo(0,-16);cx.quadraticCurveTo(15,-14,12,14);cx.lineTo(-12,14);cx.quadraticCurveTo(-15,-14,0,-16);cx.fill();cx.beginPath();cx.arc(0,-22,8,0,6.283);cx.fillStyle='#f2c9a0';cx.fill();if(ev.kind==='elder'){cx.fillStyle='#ffffff';cx.fillRect(-2,-16,4,14)}else{cx.strokeStyle='#ffd76a';cx.lineWidth=3;cx.beginPath();cx.moveTo(14,12);cx.lineTo(14,-34);cx.stroke();cx.fillStyle='#ff2e88';cx.fillRect(14,-34,20,13);cx.fillStyle='#ffffff';cx.font='bold 10px sans-serif';cx.textAlign='center';cx.fillText('商',24,-24)}cx.font='bold 11px sans-serif';cx.textAlign='center';cx.fillStyle='#ffe9a3';cx.fillText(ev.kind==='merchant'?'神秘商人（走近按E交易）':'机缘老者',0,32)}
else if(ev.kind==='meteor'&&ev.strikes){for(var i=0;i<ev.strikes.length;i++){var sk=ev.strikes[i];cx.beginPath();cx.arc(sk.x-ev.x,sk.y-ev.y,100,0,6.283);cx.strokeStyle='rgba(255,80,80,.9)';cx.lineWidth=2;cx.stroke()}}
cx.restore()}
function drawBeast(v){var el=v.elite||(v.e&&v.e.elite);var seed=0;var ids=''+(v.id!=null?v.id:(v.e&&v.e.id!=null?v.e.id:0));for(var ci=0;ci<ids.length;ci++)seed+=ids.charCodeAt(ci);var vr=seed%3;var nowB=performance.now();
cx.save();cx.translate(v.x,v.y);var sc=el?1.55:1.12;cx.scale(sc,sc);
cx.fillStyle='rgba(0,0,0,.32)';cx.beginPath();cx.ellipse(0,10,19,6,0,0,6.283);cx.fill();
var body=vr===0?'#e08a2e':vr===1?'#4dc3ff':'#5fc94d',dark=vr===0?'#8a5a2b':vr===1?'#1f5f8a':'#2c6a24';
cx.strokeStyle=dark;cx.lineWidth=2.4;cx.beginPath();cx.moveTo(-14,2);cx.quadraticCurveTo(-24,-4-Math.sin(nowB/170)*2,-27,-11);cx.stroke();
cx.fillStyle=body;cx.beginPath();cx.ellipse(0,0,19,12.5,0,0,6.283);cx.fill();
if(vr===0){cx.strokeStyle='rgba(90,50,10,.65)';cx.lineWidth=3;for(var st=-1;st<=1;st++){cx.beginPath();cx.moveTo(st*7,-11);cx.lineTo(st*7+2,10);cx.stroke()}}
else if(vr===2){cx.fillStyle='rgba(255,255,255,.28)';cx.beginPath();cx.ellipse(-3,2,10,6,0.3,0,6.283);cx.fill();cx.strokeStyle='#e8f5d8';cx.lineWidth=2;cx.beginPath();cx.moveTo(15,5);cx.quadraticCurveTo(21,9,23,4);cx.stroke()}
cx.fillStyle=body;cx.beginPath();cx.arc(16,-4,9,0,6.283);cx.fill();
cx.fillStyle=dark;if(vr===1){cx.beginPath();cx.moveTo(11,-11);cx.lineTo(13,-20);cx.lineTo(17,-12);cx.closePath();cx.fill();cx.beginPath();cx.moveTo(18,-12);cx.lineTo(22,-19);cx.lineTo(23,-10);cx.closePath();cx.fill()}
else{cx.beginPath();cx.moveTo(10,-10);cx.lineTo(6,-18);cx.lineTo(14,-13);cx.closePath();cx.fill();cx.beginPath();cx.moveTo(19,-11);cx.lineTo(21,-18);cx.lineTo(24,-10);cx.closePath();cx.fill()}
if(el){cx.strokeStyle='#ffd76a';cx.lineWidth=2;cx.beginPath();cx.moveTo(9,-12);cx.quadraticCurveTo(2,-22,-6,-18);cx.stroke();cx.beginPath();cx.moveTo(21,-12);cx.quadraticCurveTo(24,-22,30,-17);cx.stroke()}
cx.fillStyle=el?'#ff2e3e':'#1c1030';cx.shadowColor=el?'#ff2e3e':'transparent';cx.shadowBlur=el?8:0;cx.beginPath();cx.arc(19,-5,2.1,0,6.283);cx.fill();cx.shadowBlur=0;
cx.strokeStyle=dark;cx.lineWidth=2;for(var i=-1;i<=1;i++){cx.beginPath();cx.moveTo(i*9,9);cx.lineTo(i*9,16);cx.stroke()}
if(el){cx.save();cx.rotate(nowB/900);cx.strokeStyle='rgba(255,60,60,.75)';cx.setLineDash([8,6]);cx.lineWidth=2;cx.beginPath();cx.arc(0,0,30,0,6.283);cx.stroke();cx.restore()}
cx.fillStyle=el?'#ffd76a':'#ffffff';cx.font='bold 9px sans-serif';cx.textAlign='center';cx.fillText(el?'精英灵兽':'灵兽',0,-27);cx.restore()}
function drawCicada(v){var nowMs=performance.now();cx.save();cx.translate(v.x,v.y);cx.shadowColor='#ffd76a';cx.shadowBlur=16;cx.fillStyle='#ffd76a';cx.beginPath();cx.ellipse(0,0,10,7,0,0,6.283);cx.fill();cx.globalAlpha=0.55+0.3*Math.sin(nowMs/60);cx.fillStyle='#fff6c9';cx.beginPath();cx.ellipse(-9,-7,9,4,-0.6,0,6.283);cx.fill();cx.beginPath();cx.ellipse(9,-7,9,4,0.6,0,6.283);cx.fill();cx.restore()}
function drawEnt(v){var e=v.e;if(e.k==='beast'){drawBeast(v);return}if(e.k==='cicada'){drawCicada(v);return}var isMe=S&&S.you&&e.id===S.you.id;var nowMs=performance.now();
cx.save();cx.translate(v.x+(v.pox||0)+(v.jx||0),v.y+(v.poy||0)+(v.jy||0));
if(e.gh)cx.globalAlpha=0.45;
var boss=e.k==='boss';
var R=e.r*(boss?1.06:1.2);if(e.k==='minion'){cx.globalAlpha*=0.62;cx.scale(0.85,0.85)}
var col=e.skin==='gold'?'#ffd76a':(SCHOOL_CLR[e.sc]||'#8f9bbd');
cx.fillStyle='rgba(0,0,0,.35)';cx.beginPath();cx.ellipse(0,R*0.98,R*0.98,R*0.36,0,0,6.283);cx.fill();
if(boss){cx.save();cx.globalAlpha=0.5+0.18*Math.sin(nowMs/300);cx.strokeStyle='#ff2e3e';cx.lineWidth=3;cx.setLineDash([14,9]);cx.rotate(nowMs/1500);cx.beginPath();cx.arc(0,0,R+12,0,6.283);cx.stroke();cx.restore()}
var ringsN=Math.min(5,1+Math.floor((e.lv||1)/45));
for(var ri2=0;ri2<ringsN;ri2++){cx.save();cx.globalAlpha*=0.34+Math.min(0.4,(e.lv||1)*0.012)-ri2*0.05;cx.rotate((ri2%2?-1:1)*nowMs/(2600-ri2*320));cx.beginPath();cx.arc(0,0,R+7+ri2*6,0,6.283);cx.strokeStyle=(ri2===ringsN-1&&ringsN>=4)?'#ffd76a':col;cx.setLineDash([10,7]);cx.lineWidth=2;cx.stroke();cx.restore()}
if(e.ev){cx.beginPath();cx.arc(0,0,R+11+Math.sin(nowMs/160)*2,0,6.283);cx.strokeStyle='rgba(255,106,159,.65)';cx.lineWidth=2.5;cx.stroke()}
if(e.ch){cx.save();cx.globalAlpha=0.5+0.2*Math.sin(nowMs/200);var pg2=cx.createLinearGradient(0,-200,0,0);pg2.addColorStop(0,'rgba(255,215,106,0)');pg2.addColorStop(1,'rgba(255,215,106,.85)');cx.fillStyle=pg2;cx.fillRect(-10,-200,20,200);cx.restore()}
if(e.w){cx.save();cx.rotate(nowMs/1100);cx.strokeStyle='#ffd76a';cx.lineWidth=2.5;cx.setLineDash([7,5]);cx.beginPath();cx.arc(0,0,R+16,0,6.283);cx.stroke();cx.setLineDash([]);cx.fillStyle='#ffd76a';for(var di2=0;di2<4;di2++){var da=di2*1.571;cx.save();cx.translate(Math.cos(da)*(R+16),Math.sin(da)*(R+16));cx.rotate(da+0.785);cx.fillRect(-3.4,-3.4,6.8,6.8);cx.restore()}cx.restore();
cx.save();cx.globalAlpha=0.55;cx.strokeStyle='rgba(255,215,106,.8)';cx.lineWidth=1.5;cx.beginPath();cx.arc(0,0,R+23,0,6.283);cx.stroke();cx.restore()}
var flash=v.flash&&nowMs-v.flash<110;
var g=cx.createLinearGradient(0,-R,0,R);g.addColorStop(0,flash?'#ffffff':col);g.addColorStop(0.72,flash?'#ffffff':'#241a3e');g.addColorStop(1,flash?'#ffffff':'#14102a');
cx.beginPath();cx.moveTo(0,-R);cx.quadraticCurveTo(R,-R*0.2,R*0.85,R);cx.lineTo(-R*0.85,R);cx.quadraticCurveTo(-R,-R*0.2,0,-R);cx.closePath();
cx.fillStyle=g;cx.shadowColor=col;cx.shadowBlur=isMe?24:(boss?20:12);cx.fill();cx.shadowBlur=0;
cx.lineWidth=2.2;cx.strokeStyle=boss?'#ff4d4d':(e.tr===0?'#ffd76a':(isMe?'#ffffff':'rgba(255,233,163,.85)'));cx.stroke();
cx.strokeStyle='rgba(255,215,106,.9)';cx.lineWidth=2;cx.beginPath();cx.moveTo(-R*0.8,R*0.52);cx.lineTo(R*0.8,R*0.52);cx.stroke();
cx.fillStyle=col;cx.beginPath();cx.arc(-R*0.62,-R*0.52,3.2,0,6.283);cx.fill();cx.beginPath();cx.arc(R*0.62,-R*0.52,3.2,0,6.283);cx.fill();
if(boss){cx.strokeStyle='#ffd76a';cx.lineWidth=3.4;cx.lineCap='round';cx.beginPath();cx.moveTo(-R*0.66,-R*0.7);cx.quadraticCurveTo(-R*1.24,-R*1.42,-R*0.26,-R*1.34);cx.stroke();cx.beginPath();cx.moveTo(R*0.66,-R*0.7);cx.quadraticCurveTo(R*1.24,-R*1.42,R*0.26,-R*1.34);cx.stroke();
cx.fillStyle='#ffd76a';for(var ci3=-1;ci3<=1;ci3++){cx.beginPath();cx.moveTo(ci3*R*0.3-4,-R*1.02);cx.lineTo(ci3*R*0.3,-R*1.3);cx.lineTo(ci3*R*0.3+4,-R*1.02);cx.closePath();cx.fill()}}
cx.beginPath();cx.arc(0,-R*0.28,R*0.44,0,6.283);cx.fillStyle=flash?'#ffffff':'#f2c9a0';cx.fill();
cx.beginPath();cx.arc(0,-R*0.46,R*0.44,Math.PI,6.283);cx.fillStyle=flash?'#ffffff':'#241a30';cx.fill();
cx.beginPath();cx.arc(Math.cos(v.ang)*R*0.2,-R*0.28+Math.sin(v.ang)*R*0.2,2.4,0,6.283);cx.fillStyle='#241a30';cx.fill();
drawWeapon(v,v.ang);
if(e.sh>0){cx.beginPath();cx.arc(0,0,R+5,0,6.283);cx.strokeStyle='rgba(106,209,255,.85)';cx.lineWidth=1.6;cx.stroke()}
cx.font='bold 12px sans-serif';cx.textAlign='center';var wdt=cx.measureText(e.n).width+14;
var plaqueH=boss?21:16,plaqueY=-R-(boss?52:40);
cx.fillStyle=boss?'rgba(60,6,16,.78)':'rgba(5,4,14,.62)';rr(-wdt/2,plaqueY,wdt,plaqueH,5);cx.fill();
if(boss||e.tr===0){cx.strokeStyle=boss?'#ff4d4d':'#ffd76a';cx.lineWidth=1.4;rr(-wdt/2,plaqueY,wdt,plaqueH,5);cx.stroke()}
if(boss){cx.fillStyle='#ff5f6a';cx.font='bold 9px sans-serif';cx.fillText('秘 境 妖 王',0,plaqueY-5);cx.font='bold 12px sans-serif'}
cx.fillStyle=isMe?'#ffe9a3':(boss?'#ffd76a':'#ffffff');cx.fillText(e.n,0,plaqueY+plaqueH-4);
cx.fillStyle='#a79fd0';cx.font='10px sans-serif';cx.fillText(e.rm+' · '+e.s,0,-R-13);
var bw=boss?76:48,bx=-bw/2;
cx.fillStyle='rgba(0,0,0,.55)';cx.fillRect(bx,R+8,bw,7);
if(boss){cx.strokeStyle='rgba(255,215,106,.7)';cx.lineWidth=1;cx.strokeRect(bx,R+8,bw,7)}
cx.fillStyle=e.hp/e.mhp<0.3?'#ff4d6d':'#4dff88';cx.fillRect(bx+1,R+9,(bw-2)*Math.max(0,e.hp/e.mhp),5);cx.fillStyle='rgba(0,0,0,.65)';for(var tk=1;tk<5;tk++)cx.fillRect(bx+bw*tk/5,R+9,1,5);
cx.restore()}
function angDiff(a,b){var d=a-b;while(d>Math.PI)d-=6.283;while(d<-Math.PI)d+=6.283;return d}

var LAYERNAME='';
var AST=null, inArenaW=false;
var teles=[];
var CST=null, inCaveW=false;
function startLoop(){/* 主循环 loop() 页面加载即常驻,无需重复启动 */}
function enterCaveWorld(){inCaveW=true;inMatch=false;show(null);$('caveBar').classList.remove('hide');var hd2=$('hud');hd2.classList.remove('hide');hd2.classList.add('ctlonly');hd2.style.display='';startLoop()}
$('bEnterCave').onclick=function(){goLand();send({type:'enterCave'})};
$('bDuelReq').onclick=function(){var t=$('duTarget').value.trim();if(!t){toast('先填对手名字');return}goLand();send({type:'duelReq',target:t,stake:+$('duStake').value||0})};
$('bDuelOpen').onclick=function(){goLand();send({type:'duelOpen',stake:+$('duStake').value||0})};
$('bDuelJoin').onclick=function(){var c=$('duCode').value.trim();if(!c)return;goLand();send({type:'duelResp',code:c,ok:1});setTimeout(function(){if(!inArenaW)send({type:'duelWatch',code:c})},600)};
$('cbLeave').onclick=function(){exitLand();send({type:'leaveCave'});inCaveW=false;CST=null;$('caveBar').classList.add('hide');$('hud').classList.remove('ctlonly');$('hud').style.display='';show('sCave');refreshCave()};
$('cbSign').onclick=function(){send({type:'cave',a:'sign'})};
$('cbTrain').onclick=function(){send({type:'cave',a:'train'})};
$('cbBreak').onclick=function(){send({type:'cave',a:'break'})};
$('cbAct').onclick=function(){var a=$('cbAct').dataset.a;if(!a)return;if(a==='furn'){show('sCave')}else if(a==='guest'){send({type:'guest'})}else send({type:'caveAct',what:a})};
function caveNearAct(){
  if(!CST)return null;
  var y=CST.you;
  if(CST.guest&&Math.hypot(y.x-CST.guest.x,y.y-CST.guest.y)<80)return{a:'guest',t:'与访客对话'};
  if(Math.hypot(y.x-CST.furn.x,y.y-CST.furn.y)<80)return{a:'furn',t:'去丹炉炼丹'};
  if(Math.hypot(y.x-CST.field.x,y.y-CST.field.y)<80)return{a:'field',t:'灵田（播种/收获）'};
  return null;
}
var caveCamX=0,caveCamY=0;
function clamp(v,a,b){return v<a?a:v>b?b:v}
function drawFx(){var nowMs=performance.now();cx.save();cx.translate(-caveCamX,-caveCamY);
for(var i=floats.length-1;i>=0;i--){var f=floats[i];var fa=(nowMs-f.at)/900;if(fa>=1){floats.splice(i,1);continue}cx.globalAlpha=1-fa;cx.fillStyle=f.c;cx.font=(f.big?'bold 19px':'13px')+' sans-serif';cx.textAlign='center';cx.fillText(f.txt,f.x,f.y-fa*44);cx.globalAlpha=1}
for(var i=parts.length-1;i>=0;i--){var p=parts[i];p.l-=0.016;p.x+=p.vx*0.016;p.y+=p.vy*0.016;if(p.l<=0){parts.splice(i,1);continue}cx.globalAlpha=Math.max(0,p.l);cx.fillStyle=p.c;cx.fillRect(p.x,p.y,3,3);cx.globalAlpha=1}
cx.restore()}
function drawCaveWorld(){
  var W=innerWidth,H=innerHeight;cx.fillStyle='#0d0a24';cx.fillRect(0,0,W,H);
  var y=CST.you;var camX=clamp(y.x-W/2,0,Math.max(0,(CST.inDun?3900:1200)-W)),camY=clamp(y.y-H/2,0,Math.max(0,1200-H));caveCamX=camX;caveCamY=camY;
  if(CST.inDun)camY=clamp(y.y-H/2,300,900-H);
  cx.save();cx.translate(-camX,-camY);
  // 地面
  cx.fillStyle=CST.inDun?'#1c1030':'#12251c';cx.fillRect(camX,camY,W,H);
  cx.fillStyle='rgba(120,255,190,.10)';
  for(var i=0;i<40;i++){var gx=((i*173)%1200)+(CST.inDun?3300:0),gy=(i*291)%1200;cx.fillRect(gx,gy,3,3)}
  // 洞府小屋与安全区
  if(!CST.inDun){cx.strokeStyle='rgba(255,215,106,.5)';cx.beginPath();cx.arc(CST.hut.x,CST.hut.y,CST.hut.r,0,7);cx.stroke();
  cx.fillStyle='#3a2a55';rr(CST.hut.x-46,CST.hut.y-30,92,64,8);cx.fill();cx.fillStyle='#ffd76a';cx.beginPath();cx.moveTo(CST.hut.x-56,CST.hut.y-30);cx.lineTo(CST.hut.x,CST.hut.y-62);cx.lineTo(CST.hut.x+56,CST.hut.y-30);cx.closePath();cx.fill();
  cx.fillStyle='#ffe9a8';cx.font='bold 13px sans-serif';cx.textAlign='center';cx.fillText('洞府·安全区',CST.hut.x,CST.hut.y+58);
  // 灵田/丹炉/灵泉
  cx.fillStyle='#2c5a34';rr(CST.field.x-34,CST.field.y-24,68,48,6);cx.fill();cx.strokeStyle='#7be495';cx.strokeRect(CST.field.x-34,CST.field.y-24,68,48);cx.fillStyle='#b8ffd0';cx.fillText('灵田',CST.field.x,CST.field.y+4);
  cx.fillStyle='#5a3a1e';cx.beginPath();cx.arc(CST.furn.x,CST.furn.y,20,0,7);cx.fill();cx.fillStyle='#ff9d2e';cx.beginPath();cx.arc(CST.furn.x,CST.furn.y,9+Math.sin(Date.now()/150)*2,0,7);cx.fill();cx.fillStyle='#ffd0a0';cx.fillText('丹炉',CST.furn.x,CST.furn.y+36);
  cx.fillStyle='rgba(90,200,255,.35)';cx.beginPath();cx.arc(CST.spring.x,CST.spring.y,CST.spring.r,0,7);cx.fill();cx.fillStyle='#cfeeff';cx.fillText('灵泉',CST.spring.x,CST.spring.y+4);
  if(CST.guest){cx.fillStyle='#e26aff';cx.beginPath();cx.arc(CST.guest.x,CST.guest.y,14,0,7);cx.fill();cx.fillStyle='#fff';cx.fillText('访客',CST.guest.x,CST.guest.y-22)}}
  // 机遇点
  CST.pts.forEach(function(pt){var cols={herb:'#4dff88',stele:'#ffd76a',wounded:'#ff8fa3',dungeon:'#e26aff'};var names={herb:'灵草丛',stele:'残破石碑',wounded:'受伤的路人',dungeon:'地洞入口'};cx.fillStyle=cols[pt.type]||'#fff';cx.beginPath();cx.arc(pt.x,pt.y,13+Math.sin(Date.now()/200)*2,0,7);cx.fill();cx.fillStyle='#fff';cx.fillText(names[pt.type]||'机遇',pt.x,pt.y-22)});
  // 掉落
  CST.loot.forEach(function(l){drawDrop(l)});
  // 野怪
  CST.beasts.forEach(function(b){drawBeast({x:b.x,y:b.y,elite:b.elite,id:b.id});cx.fillStyle=b.elite?'#ffd76a':'#fff';cx.font='bold 11px sans-serif';cx.textAlign='center';cx.fillText((b.elite?'精英·':'')+b.name,b.x,b.y-(b.elite?48:40));cx.fillStyle='#311';rr(b.x-20,b.y-(b.elite?40:33),40,5,2);cx.fill();cx.fillStyle='#ff5f6a';rr(b.x-20,b.y-(b.elite?40:33),40*Math.max(0,b.hp/b.mhp),5,2);cx.fill()});
  // 玩家
  var me={x:y.x,y:y.y,ang:Math.atan2(lastAim.y,lastAim.x),flash:0,swing:0,pox:0,poy:0,jx:0,jy:0,e:{id:'caveme',k:'p',n:y.name,hp:y.hp,mhp:y.mhp,lv:prof?prof.perm+1:1,r:20,sc:'宗',rm:prof?prof.realm:'',s:sys?sys.name:'',tr:3,sh:0,wpn:null}};
  drawEnt(me);
  cx.restore();
  drawFx();
  // HUD 血条
  cx.fillStyle='rgba(10,8,26,.75)';rr(14,44,230,36,8);cx.fill();
  cx.fillStyle='#ff5f6a';rr(20,50,218*Math.max(0,y.hp/y.mhp),10,5);cx.fill();
  cx.fillStyle='#fff';cx.font='12px sans-serif';cx.textAlign='left';cx.fillText('洞府 HP '+y.hp+'/'+y.mhp+(CST.dunT?' · 地洞剩 '+CST.dunT+'s':''),20,74);
  var na=caveNearAct();var btn=$('cbAct');
  if(na){btn.style.display='';btn.textContent=na.t;btn.dataset.a=na.a}else btn.style.display='none';
}

function drawArena(){
  var W=innerWidth,H=innerHeight;cx.fillStyle='#160b26';cx.fillRect(0,0,W,H);
  var sc=Math.min(W,H)/860,cxp=W/2,cyp=H/2;
  cx.save();cx.translate(cxp-400*sc,cyp-400*sc);cx.scale(sc,sc);
  // 观战席氛围+圆形擂台+围栏
  cx.fillStyle='#241038';cx.fillRect(0,0,800,800);
  cx.strokeStyle='rgba(255,157,46,.35)';for(var r2=330;r2<390;r2+=20){cx.beginPath();cx.arc(400,400,r2,0,7);cx.stroke()}
  cx.fillStyle='#2e1a4d';cx.beginPath();cx.arc(400,400,300,0,7);cx.fill();
  cx.strokeStyle='#ffd76a';cx.lineWidth=4;cx.beginPath();cx.arc(400,400,300,0,7);cx.stroke();
  cx.strokeStyle='rgba(255,215,106,.5)';cx.lineWidth=2;cx.beginPath();cx.arc(400,400,272,0,7);cx.stroke();
  cx.fillStyle='#ffe9a8';cx.font='bold 20px sans-serif';cx.textAlign='center';cx.fillText('约 战 擂 台',400,415);
  AST.fighters.forEach(function(f,i){var e={x:f.x,y:f.y,ang:i?Math.PI:0,flash:0,swing:0,pox:0,poy:0,jx:0,jy:0,e:{id:'duel'+i,k:'p',n:f.name,hp:f.hp,mhp:f.mhp,lv:1,r:20,sc:i?'逼':'签',rm:'约战擂台',s:i?'挑战者':'守擂者',tr:i?3:0,sh:0,wpn:null}};drawEnt(e)});
  cx.restore();
  cx.fillStyle='rgba(10,8,26,.8)';rr(14,44,300,40,8);cx.fill();cx.fillStyle='#ffd76a';cx.font='bold 14px sans-serif';cx.textAlign='left';
  cx.fillText('第'+AST.round+'局 · 比分 '+AST.wins.a+' : '+AST.wins.b+' · 彩头 '+AST.stake+' · 观战 '+AST.watchers,22,68);
}
function loop(){var w=innerWidth,h=innerHeight;cx.clearRect(0,0,w,h);
var rtEl=$('rotTip');if(rtEl){var rtOn=(h>w)&&(inMatch||inCaveW||inArenaW)&&('ontouchstart' in window);var rtc=rtOn?'on':'';if(rtEl.className!==rtc)rtEl.className=rtc}
if(inArenaW&&AST){drawArena();requestAnimationFrame(loop);return}
if(inCaveW&&CST){drawCaveWorld();requestAnimationFrame(loop);return}
if(S&&inMatch){var me=S.you;cam.x+=(me.x-cam.x)*.12;cam.y+=(me.y-cam.y)*.12;cam.z=(w>h&&h<620)?Math.max(0.85,Math.min(1.15,w/1000)):(w<720?0.72:0.95);
var nowMs=performance.now();
if(!bgC||bgAct!==S.act)makeBg(S.act);
cx.save();
var shx=0,shy=0;if(shakeT>nowMs){var sm=shakeMag*Math.max(0,(shakeT-nowMs)/140);shx=(Math.random()-.5)*2*sm;shy=(Math.random()-.5)*2*sm}
cx.translate(w/2+shx,h/2+shy);cx.scale(cam.z,cam.z);cx.translate(-cam.x,-cam.y);
cx.drawImage(bgC,0,0);
var z=S.zone;cx.save();cx.beginPath();cx.rect(0,0,S.world,S.world);cx.arc(z.x,z.y,z.r,0,6.283,true);cx.fillStyle='rgba(140,16,44,.28)';cx.fill('evenodd');
cx.beginPath();cx.arc(z.x,z.y,z.r,0,6.283);cx.strokeStyle='#ff4d6d';cx.lineWidth=3;cx.shadowColor='#ff4d6d';cx.shadowBlur=16;cx.stroke();cx.restore();
if(S.bushes)S.bushes.forEach(function(b){cx.fillStyle='rgba(46,160,80,.30)';cx.beginPath();cx.arc(b.x,b.y,b.r,0,7);cx.fill();cx.fillStyle='rgba(90,220,130,.5)';for(var gi=0;gi<7;gi++){var ga=gi*0.9+((b.x+b.y)%3);cx.beginPath();cx.arc(b.x+Math.cos(ga)*b.r*0.55,b.y+Math.sin(ga)*b.r*0.55,15,0,7);cx.fill()}});
for(var ti=teles.length-1;ti>=0;ti--){var te=teles[ti];cx.strokeStyle='rgba(255,60,40,.85)';cx.lineWidth=3;cx.beginPath();cx.arc(te.x,te.y,te.r,0,7);cx.stroke();cx.fillStyle='rgba(255,60,40,.14)';cx.fill();cx.strokeStyle='rgba(255,200,60,.9)';cx.beginPath();cx.arc(te.x,te.y,te.r*Math.max(0,(te.at-performance.now())/500),0,7);cx.stroke();if(performance.now()>te.at){teles.splice(ti,1);burst(te.x,te.y,'#ff9d2e',14)}}
for(var i=0;i<S.loot.length;i++)drawDrop(S.loot[i]);
if(S.evs)for(var i=0;i<S.evs.length;i++)drawEv(S.evs[i]);
if(S.omen&&S.omen.strikes)for(var i=0;i<S.omen.strikes.length;i++){var sk=S.omen.strikes[i];cx.beginPath();cx.arc(sk.x,sk.y,95,0,6.283);cx.strokeStyle='rgba(255,80,80,.85)';cx.lineWidth=2;cx.stroke();cx.beginPath();cx.arc(sk.x,sk.y,95*((nowMs%500)/500),0,6.283);cx.strokeStyle='rgba(255,200,80,.5)';cx.stroke()}
cx.fillStyle='#6affd1';cx.shadowColor='#6affd1';cx.shadowBlur=8;
for(var i=0;i<S.orbs.length;i++){var o=S.orbs[i];cx.beginPath();cx.arc(o.x,o.y,6,0,6.283);cx.fill()}cx.shadowBlur=0;
for(var i=rings.length-1;i>=0;i--){var rg=rings[i];var age=(nowMs-rg.at)/500;if(age>=1){rings.splice(i,1);continue}cx.beginPath();cx.arc(rg.x,rg.y,10+age*120,0,6.283);cx.strokeStyle=rg.c;cx.globalAlpha=1-age;cx.lineWidth=3;cx.stroke();cx.globalAlpha=1}
for(var i=pillars.length-1;i>=0;i--){var pl=pillars[i];var age2=(nowMs-pl.at)/800;if(age2>=1){pillars.splice(i,1);continue}var pg=cx.createLinearGradient(0,pl.y-280,0,pl.y);pg.addColorStop(0,'rgba(255,215,106,0)');pg.addColorStop(1,'rgba(255,215,106,'+(0.75*(1-age2))+')');cx.fillStyle=pg;cx.fillRect(pl.x-13,pl.y-280,26,280);cx.beginPath();cx.arc(pl.x,pl.y,26*(1-age2)+8,0,6.283);cx.strokeStyle='rgba(255,215,106,'+(1-age2)+')';cx.lineWidth=2;cx.stroke()}
cx.fillStyle='#ffcf6a';cx.shadowColor='#ff9d5f';cx.shadowBlur=10;
for(var i=0;i<S.bullets.length;i++){var b=S.bullets[i];cx.beginPath();cx.arc(b.x,b.y,5,0,6.283);cx.fill();
for(var id2 in views){var vv=views[id2];if(vv.e&&!vv.e.dead&&(!vv.swing||nowMs-vv.swing>320)&&Math.hypot(b.x-vv.tx,b.y-vv.ty)<52)vv.swing=nowMs}}
cx.shadowBlur=0;
for(var i=ghosts.length-1;i>=0;i--){var gh=ghosts[i];var ga=(nowMs-gh.at)/220;if(ga>=1){ghosts.splice(i,1);continue}cx.save();cx.translate(gh.x,gh.y);cx.globalAlpha=0.3*(1-ga);cx.beginPath();cx.arc(0,0,17,0,6.283);cx.fillStyle=SCHOOL_CLR[gh.sc]||'#8f9bbd';cx.fill();cx.restore()}
for(var id in views){var v=views[id];if(!v.e)continue;
var spd=Math.hypot(v.tx-v.x,v.ty-v.y);
v.x+=(v.tx-v.x)*0.35;v.y+=(v.ty-v.y)*0.35;v.ang+=angDiff(v.tang,v.ang)*0.3;
if(v.jx)v.jx*=0.78;if(v.jy)v.jy*=0.78;
v.pox=v.e.id===me.id?lastMove.x*7:0;v.poy=v.e.id===me.id?lastMove.y*7:0;
if(spd>16&&nowMs-(v.lg||0)>50&&ghosts.length<50){v.lg=nowMs;ghosts.push({x:v.x,y:v.y,sc:v.e.sc,at:nowMs})}
if(v.e.dead&&!v.e.gh)continue;
drawEnt(v)}
for(var i=floats.length-1;i>=0;i--){var f=floats[i];var fa=(nowMs-f.at)/900;if(fa>=1){floats.splice(i,1);continue}cx.globalAlpha=1-fa;cx.fillStyle=f.c;cx.font=(f.big?'bold 19px':'13px')+' sans-serif';cx.textAlign='center';cx.fillText(f.txt,f.x,f.y-fa*44);cx.globalAlpha=1}
for(var i=parts.length-1;i>=0;i--){var p=parts[i];p.l-=0.016;p.x+=p.vx*0.016;p.y+=p.vy*0.016;if(p.l<=0){parts.splice(i,1);continue}cx.globalAlpha=Math.max(0,p.l);cx.fillStyle=p.c;cx.fillRect(p.x,p.y,3,3);cx.globalAlpha=1}
cx.restore();
if(S.evs)for(var i=0;i<S.evs.length;i++){var ev2=S.evs[i];var sx2=(ev2.x-cam.x)*cam.z+w/2,sy2=(ev2.y-cam.y)*cam.z+h/2;if(sx2<-20||sx2>w+20||sy2<-20||sy2>h+20){var ang2=Math.atan2(sy2-h/2,sx2-w/2);var ex2=w/2+Math.cos(ang2)*(Math.min(w,h)/2-36),ey2=h/2+Math.sin(ang2)*(Math.min(w,h)/2-36);cx.save();cx.translate(ex2,ey2);cx.rotate(ang2);cx.fillStyle=EVCLR[ev2.kind]||'#ffd76a';cx.beginPath();cx.moveTo(12,0);cx.lineTo(-8,-7);cx.lineTo(-8,7);cx.closePath();cx.fill();cx.restore()}}
var ofx=$('omenfx');var oc=S.omen?('on '+S.omen.type):'';if(ofx.className!==oc)ofx.className=oc}
requestAnimationFrame(loop)}
requestAnimationFrame(loop);
/* ---------------- 输入 ---------------- */
setInterval(function(){if(!inMatch&&!inCaveW&&!inArenaW)return;
var mx=0,my=0;
if(keys['w']||keys['arrowup'])my-=1;if(keys['s']||keys['arrowdown'])my+=1;
if(keys['a']||keys['arrowleft'])mx-=1;if(keys['d']||keys['arrowright'])mx+=1;
mx+=sv.x;my+=sv.y;var l=Math.hypot(mx,my);if(l>1){mx/=l;my/=l}
lastMove={x:mx,y:my};
var ax=lastAim.x,ay=lastAim.y;
if(inMatch&&S){var me=S.you;
if(mouse.on){var wx=cam.x+(mouse.x-innerWidth/2)/cam.z,wy=cam.y+(mouse.y-innerHeight/2)/cam.z,d=Math.hypot(wx-me.x,wy-me.y)||1;ax=(wx-me.x)/d;ay=(wy-me.y)/d}
else{var t=near();if(t){var d2=Math.hypot(t.x-me.x,t.y-me.y)||1;ax=(t.x-me.x)/d2;ay=(t.y-me.y)/d2}else if(l>0.1){ax=mx;ay=my}}}
lastAim={x:ax,y:ay};
if((inp.atk||mouse.down)&&inMatch&&S&&!S.you.ghost){sfx('whoosh');var mv=views[S.you.id];if(mv)mv.swing=performance.now()}
send({type:'input',mx:mx,my:my,ax:ax,ay:ay,atk:inp.atk||mouse.down,ult:inp.ult,dash:inp.dash});
inp.ult=false;inp.dash=false},50);
addEventListener('keydown',function(e){var k=e.key.toLowerCase();keys[k]=true;
if(k==='q')inp.ult=true;
if(k===' '){inp.dash=true;e.preventDefault()}
if(k==='t')send({type:'taunt'});
if(k==='b')send({type:'burn'});
if(k==='1')useMed('hp');if(k==='2')useMed('en');if(k==='3')useMed('rage');
if(k==='e'&&S){if(S.you.ghost){var t=near();if(t)send({type:'possess',target:t.id})}else if(S.evs&&S.evs.some(function(v3){return v3.kind==='merchant'&&Math.hypot(v3.x-S.you.x,v3.y-S.you.y)<90}))send({type:'evbuy'})}});
addEventListener('keyup',function(e){keys[e.key.toLowerCase()]=false});
cv.addEventListener('mousemove',function(e){mouse.x=e.clientX;mouse.y=e.clientY;mouse.on=true});
cv.addEventListener('mousedown',function(){mouse.down=true});
addEventListener('mouseup',function(){mouse.down=false});
var stk=$('stk'),sti=$('sti');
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
$('bMedHp').onclick=function(){useMed('hp')};
$('bMedEn').onclick=function(){useMed('en')};
$('bMedRage').onclick=function(){useMed('rage')};
$('bBag').onclick=function(){renderInv();$('sBag').classList.add('on')};
$('bSkill').onclick=function(){var s2=sys||(S?S.you.sys:null);$('skillBody').innerHTML=s2?card(s2):'<div class="sub">暂无系统</div>';$('sSkill').classList.add('on')};
$('bMute').onclick=function(){muted=!muted;$('bMute').textContent=muted?'音效：关':'音效：开';if(!muted)sfx('click')};
$('bLogin').onclick=function(){myName=$('nm').value.trim()||('路人甲'+Math.floor(Math.random()*999));localStorage.setItem('wj_name',myName);
if(ws&&ws.readyState===1){send({type:'hello',uid:uid,name:myName});setTimeout(function(){send({type:'roll'})},250)}else{conn();setTimeout(function(){send({type:'roll'})},900)}};
$('bAcctLogin').onclick=function(){if(!ws||ws.readyState!==1){toast('连接中，稍候再试');return}var u=$('au').value.trim(),p=$('ap').value;if(!u||!p){toast('先填用户名和密码');return}send({type:'login',username:u,password:p});$('ap').value=''};
$('bAcctReg').onclick=function(){if(!ws||ws.readyState!==1){toast('连接中，稍候再试');return}var u=$('au').value.trim(),p=$('ap').value;if(!u||!p){toast('先填用户名和密码');return}send({type:'register',username:u,password:p});$('ap').value=''};
$('bAcctOut').onclick=function(){acct=null;localStorage.removeItem('wj_username');localStorage.removeItem('wj_uid');$('ap').value='';updAcct();toast('已退出登录，下次打开为游客；用账号登录可找回存档')};
updAcct();
$('bEnter').onclick=function(){goLand();send({type:'enter'})};
function askChallenge(){if(!PROF)return;if((PROF.layer||0)>=2){toast('已是最高层');return}if(confirm('越阶挑战：进入高一层秘境，对手境界更高、掉落更好。\\n危险警告：你会被高境界对手压制，确定？'))send({type:'enter',challenge:1})}
$('bCave').onclick=function(){cave();show('sCave')};
$('bCaveEnter').onclick=function(){goLand();send({type:'enter'})};
function askReroll(){var cur=sys?sys.name:'（未绑定）';if(!confirm('当前系统：'+cur+'\\n重抽将永久替换，新系统随机，消耗 100 灵石。\\n确定重抽？'))return false;send({type:'roll',force:true});return true}
$('bReroll').onclick=function(){askReroll()};
$('bReroll2').onclick=function(){if(askReroll())setTimeout(function(){if(prof)cave()},600)};
$('bPlant').onclick=function(){send({type:'cave',a:'plant'})};
$('bFuse').onclick=function(){if(FUSESEL.length<2){toast('先点两件武器的「选」');return}$('furnFx').className='on';setTimeout(function(){$('furnFx').className=''},1000);send({type:'fuse',a:FUSESEL[0],b:FUSESEL[1]});FUSESEL=[]};
$('bFuseAll').onclick=function(){$('furnFx').className='on';setTimeout(function(){$('furnFx').className=''},1000);send({type:'fuseAll'})};
$('bHarvest').onclick=function(){send({type:'cave',a:'harvest'})};
$('bSign').onclick=function(){send({type:'cave',a:'sign'})};
$('bTrain').onclick=function(){send({type:'cave',a:'train'})};
$('bAscend').onclick=function(){if(confirm('飞升=超级天劫：成功登临新位面、境界重置并获得底蕴加成；失败跌一层。确定飞升？'))send({type:'cave',a:'ascend'})};
$('bBreak').onclick=function(){send({type:'cave',a:'break'})};
$('bLeave').onclick=function(){send({type:'leave'})};
$('bReb').onclick=function(){send({type:'respawn',mode:'rebirth'});$('sDead').classList.remove('on')};
$('bCurse').onclick=function(){send({type:'curse'});$('bCurse').classList.add('hide')};
$('bGho').onclick=function(){send({type:'respawn',mode:'ghost'});$('sDead').classList.remove('on')};
$('bTap').onclick=function(){send({type:'tap'})};
$('bNext').onclick=function(){goLand();show(null);send({type:'enter'})};
$('bAgain2').onclick=function(){if(!askReroll())return;goLand();setTimeout(function(){show(null);send({type:'enter'})},700)};
$('bSetCave').onclick=function(){send({type:'leave'})};
$('bChat').onclick=function(){var t=$('cin').value.trim();if(!t)return;send({type:'chat',text:t});$('cin').value=''};
$('cin').addEventListener('keydown',function(e){if(e.key==='Enter')$('bChat').click();e.stopPropagation()});
conn();
</script><div class="sub" style="text-align:center;padding:10px">Icons: game-icons.net (CC BY 3.0)</div></body></html>`;
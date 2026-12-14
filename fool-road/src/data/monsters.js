// 怪物图鉴（战斗系统数据）——诡秘之主世界观，跨八章递增难度。
// 每只怪物含：属性（生命/攻击/防御）、技能（见 skills.js）、掉落与金币奖励。
// 答题战斗：玩家答对用「知识」攻击怪物，答错受反噬。

export const monsters = [
  // ========== 第一章 · 廷根（序列 9） ==========
  {
    id: 'clockwork_golem',
    name: '发条傀儡',
    title: '地下工厂的失控造物',
    desc: '齿轮咬合间喷吐着蒸汽，关节锈死却仍不知疲倦地挥舞铁臂。',
    chapter: 'chapter1', region: '廷根', seq: 9,
    hp: 60, atk: 8, def: 2,
    skills: ['steam_vent', 'gear_slash'],
    drops: [{ name: '星水晶', qty: 1, chance: 0.5 }, { name: '发条零件', qty: 1, chance: 0.3 }],
    coins: 30
  },
  {
    id: 'fog_ghoul',
    name: '雾中食尸鬼',
    title: '浓雾里徘徊的腐食者',
    desc: '它蹲在煤气灯照不到的阴影里，干瘪的喉咙发出咯吱咯吱的声响。',
    chapter: 'chapter1', region: '廷根', seq: 9,
    hp: 55, atk: 9, def: 1,
    skills: ['gear_slash'],
    drops: [{ name: '夜香草汁液', qty: 1, chance: 0.4 }, { name: '毒堇汁', qty: 1, chance: 0.3 }],
    coins: 25
  },
  {
    id: 'mad_diviner',
    name: '失控的占卜家',
    title: '窥见命运而崩溃的可怜人',
    desc: '他不停用指甲在地上划着无人能懂的符号，眼球浑浊，嘴角淌着涎水。',
    chapter: 'chapter1', region: '廷根', seq: 9,
    hp: 70, atk: 10, def: 2,
    skills: ['mind_lash'],
    drops: [{ name: '纯水', qty: 2, chance: 0.5 }, { name: '拉瓦章鱼血液', qty: 1, chance: 0.3 }],
    coins: 35
  },
  {
    id: 'traitor_keeper',
    name: '值夜者叛徒',
    title: '背弃誓约的守夜人',
    desc: '曾经的值夜者，如今眼窝深陷，握着符文匕首的手在微微发抖。',
    chapter: 'chapter1', region: '廷根', seq: 9,
    hp: 85, atk: 12, def: 3,
    skills: ['gear_slash', 'steam_vent'],
    drops: [{ name: '龙血草粉末', qty: 1, chance: 0.4 }, { name: '金薄荷叶', qty: 1, chance: 0.4 }],
    coins: 40
  },

  // ========== 第二章 · 贝克兰德（序列 8） ==========
  {
    id: 'vampire_spawn',
    name: '血族子嗣',
    title: '夜幕下的初拥者',
    desc: '苍白的皮肤、猩红的瞳孔，它优雅地行礼，獠牙却已经对准了你的脖颈。',
    chapter: 'chapter2', region: '贝克兰德', seq: 8,
    hp: 100, atk: 14, def: 4,
    skills: ['blood_thirst'],
    drops: [{ name: '血髓晶', qty: 1, chance: 0.5 }, { name: '银子弹', qty: 2, chance: 0.3 }],
    coins: 50
  },
  {
    id: 'spirit_hound',
    name: '灵界猎犬',
    title: '穿梭于现实与灵界的恶犬',
    desc: '它的身体时隐时现，喉咙里滚动的低吼像是从另一个世界传来。',
    chapter: 'chapter2', region: '贝克兰德', seq: 8,
    hp: 90, atk: 13, def: 3,
    skills: ['gear_slash', 'blood_thirst'],
    drops: [{ name: '灵界之尘', qty: 1, chance: 0.4 }],
    coins: 45
  },
  {
    id: 'gang_assassin',
    name: '黑帮刺客',
    title: '收钱办事的刽子手',
    desc: '他藏在斗篷里，匕首在指间翻转，脚步轻得几乎听不见。',
    chapter: 'chapter2', region: '贝克兰德', seq: 8,
    hp: 110, atk: 16, def: 4,
    skills: ['gear_slash'],
    drops: [{ name: '金币袋', qty: 1, chance: 0.6 }],
    coins: 60
  },
  {
    id: 'mad_believer',
    name: '发疯的信徒',
    title: '向未知神祇祈祷的狂热者',
    desc: '他跪在血迹斑斑的祭坛前，一边磕头一边念诵着亵渎的祷词。',
    chapter: 'chapter2', region: '贝克兰德', seq: 8,
    hp: 120, atk: 15, def: 5,
    skills: ['mind_lash', 'curse'],
    drops: [{ name: '亵渎圣徽', qty: 1, chance: 0.4 }],
    coins: 55
  },

  // ========== 第三章 · 苏尼亚海（序列 7） ==========
  {
    id: 'deep_spawn',
    name: '深海眷族',
    title: '海底裂隙中爬出的异形',
    desc: '湿滑的触手从甲板边缘探出，带着海腥味与深渊的寒意。',
    chapter: 'chapter3', region: '苏尼亚海', seq: 7,
    hp: 150, atk: 18, def: 6,
    skills: ['deep_grasp', 'tidal_wave'],
    drops: [{ name: '深海珍珠', qty: 1, chance: 0.5 }],
    coins: 70
  },
  {
    id: 'storm_raven',
    name: '风暴巨鸦',
    title: '雷暴中的掠食者',
    desc: '翼展遮天蔽日，每一次振翅都卷起带电的狂风。',
    chapter: 'chapter3', region: '苏尼亚海', seq: 7,
    hp: 130, atk: 20, def: 5,
    skills: ['tidal_wave', 'steam_vent'],
    drops: [{ name: '雷羽', qty: 1, chance: 0.4 }],
    coins: 65
  },
  {
    id: 'siren',
    name: '海妖',
    title: '用歌声诱杀水手的魅影',
    desc: '她的歌声甜美得不像话，礁石上散落着累累白骨。',
    chapter: 'chapter3', region: '苏尼亚海', seq: 7,
    hp: 140, atk: 19, def: 5,
    skills: ['mind_lash', 'illusion'],
    drops: [{ name: '海妖之泪', qty: 1, chance: 0.5 }],
    coins: 75
  },
  {
    id: 'pirate_captain',
    name: '海盗船长',
    title: '苏尼亚海上的亡命之徒',
    desc: '独眼、木腿、缺了半只耳朵，他咧嘴笑时露出满口金牙。',
    chapter: 'chapter3', region: '苏尼亚海', seq: 7,
    hp: 180, atk: 22, def: 7,
    skills: ['war_cry', 'gear_slash'],
    drops: [{ name: '藏宝图残片', qty: 1, chance: 0.6 }],
    coins: 90
  },

  // ========== 第四章 · 因蒂斯（序列 6） ==========
  {
    id: 'demon_claw',
    name: '恶魔爪牙',
    title: '从契约中召来的低阶恶魔',
    desc: '它的皮肤上流淌着熔岩般的纹路，呼出的气息带着硫磺味。',
    chapter: 'chapter4', region: '因蒂斯', seq: 6,
    hp: 200, atk: 26, def: 8,
    skills: ['inferno', 'blood_thirst'],
    drops: [{ name: '恶魔之角', qty: 1, chance: 0.5 }],
    coins: 100
  },
  {
    id: 'pyromancer',
    name: '纵火法师',
    title: '沉迷火焰的失控非凡者',
    desc: '他浑身是烧伤的疤痕，却望着火苗痴痴地笑。',
    chapter: 'chapter4', region: '因蒂斯', seq: 6,
    hp: 180, atk: 28, def: 6,
    skills: ['inferno', 'steam_vent'],
    drops: [{ name: '火种结晶', qty: 1, chance: 0.4 }],
    coins: 95
  },
  {
    id: 'illusionist',
    name: '幻术师',
    title: '玩弄感知的欺诈者',
    desc: '你分不清哪个是真人，哪个是幻影，也许都不是。',
    chapter: 'chapter4', region: '因蒂斯', seq: 6,
    hp: 170, atk: 24, def: 5,
    skills: ['illusion', 'mind_lash'],
    drops: [{ name: '幻影尘埃', qty: 1, chance: 0.5 }],
    coins: 90
  },
  {
    id: 'shadow_assassin',
    name: '阴影刺客',
    title: '潜伏在黑暗中的死神',
    desc: '只有在你放松警惕的瞬间，匕首才会从影子里刺出。',
    chapter: 'chapter4', region: '因蒂斯', seq: 6,
    hp: 190, atk: 30, def: 6,
    skills: ['gear_slash', 'blood_thirst'],
    drops: [{ name: '影刃碎片', qty: 1, chance: 0.4 }],
    coins: 105
  },

  // ========== 第五章 · 弗萨克（序列 5） ==========
  {
    id: 'frost_giant',
    name: '霜巨人',
    title: '北方冰原的古老霸主',
    desc: '它呼出的白气瞬间成冰，每一步都让大地震颤。',
    chapter: 'chapter5', region: '弗萨克', seq: 5,
    hp: 260, atk: 34, def: 12,
    skills: ['frost_bite', 'war_cry'],
    drops: [{ name: '霜巨人之心', qty: 1, chance: 0.5 }],
    coins: 140
  },
  {
    id: 'berserker',
    name: '狂战士',
    title: '失去理智的战斗机器',
    desc: '他浑身浴血，分不清是敌人的还是自己的，只知道挥舞巨斧。',
    chapter: 'chapter5', region: '弗萨克', seq: 5,
    hp: 280, atk: 36, def: 10,
    skills: ['war_cry', 'gear_slash'],
    drops: [{ name: '碎裂的战斧', qty: 1, chance: 0.4 }],
    coins: 150
  },
  {
    id: 'frost_wolf',
    name: '冰原巨狼',
    title: '群狼之首',
    desc: '它的皮毛如雪，利齿间滴落的涎水瞬间冻成冰珠。',
    chapter: 'chapter5', region: '弗萨克', seq: 5,
    hp: 220, atk: 32, def: 8,
    skills: ['frost_bite', 'blood_thirst'],
    drops: [{ name: '冰狼獠牙', qty: 1, chance: 0.5 }],
    coins: 120
  },
  {
    id: 'war_bishop',
    name: '战争主教',
    title: '以神之名发动战争的人',
    desc: '他身着战袍，手持权杖，脸上却写满了狂热。',
    chapter: 'chapter5', region: '弗萨克', seq: 5,
    hp: 300, atk: 38, def: 13,
    skills: ['war_cry', 'mind_lash'],
    drops: [{ name: '战争圣徽', qty: 1, chance: 0.5 }],
    coins: 160
  },

  // ========== 第六章 · 费内波特（序列 4） ==========
  {
    id: 'earth_golem',
    name: '大地傀儡',
    title: '群山之心孕育的守护者',
    desc: '岩石构成的身躯上长满青苔，它已经守护了这里千年。',
    chapter: 'chapter6', region: '费内波特', seq: 4,
    hp: 360, atk: 42, def: 18,
    skills: ['earth_shatter', 'gear_slash'],
    drops: [{ name: '大地之核', qty: 1, chance: 0.5 }],
    coins: 190
  },
  {
    id: 'curse_shaman',
    name: '诅咒萨满',
    title: '操纵疫病与诅咒的巫者',
    desc: '他戴着白骨面具，手中的骨杖缠绕着不祥的黑气。',
    chapter: 'chapter6', region: '费内波特', seq: 4,
    hp: 320, atk: 40, def: 10,
    skills: ['curse', 'mind_lash'],
    drops: [{ name: '诅咒骨符', qty: 1, chance: 0.4 }],
    coins: 180
  },
  {
    id: 'plague_walker',
    name: '瘟疫行者',
    title: '传播死亡的行走灾厄',
    desc: '所过之处草木枯萎，空气里弥漫着腐臭。',
    chapter: 'chapter6', region: '费内波特', seq: 4,
    hp: 340, atk: 38, def: 12,
    skills: ['curse', 'poison_bite'],
    drops: [{ name: '疫病脓液', qty: 1, chance: 0.4 }],
    coins: 185
  },
  {
    id: 'golden_guard',
    name: '黄金守卫',
    title: '上古王陵的不朽卫兵',
    desc: '鎏金的铠甲覆盖全身，空洞的眼窝里亮着两点幽火。',
    chapter: 'chapter6', region: '费内波特', seq: 4,
    hp: 400, atk: 44, def: 20,
    skills: ['earth_shatter', 'war_cry'],
    drops: [{ name: '黄金圣物', qty: 1, chance: 0.6 }],
    coins: 200
  },

  // ========== 第七章 · 神弃之地（序列 3） ==========
  {
    id: 'void_watcher',
    name: '虚空凝视者',
    title: '来自虚空深处的观察者',
    desc: '它没有嘴，只有一只永远睁着的巨大独眼，注视着一切。',
    chapter: 'chapter7', region: '神弃之地', seq: 3,
    hp: 460, atk: 52, def: 16,
    skills: ['void_gaze', 'mind_lash'],
    drops: [{ name: '虚空之眼', qty: 1, chance: 0.5 }],
    coins: 240
  },
  {
    id: 'star_worm',
    name: '星界蠕虫',
    title: '穿梭于星海之间的巨兽',
    desc: '它的身躯上点缀着星尘，吞噬着一路经过的陨石。',
    chapter: 'chapter7', region: '神弃之地', seq: 3,
    hp: 500, atk: 50, def: 18,
    skills: ['starfall', 'deep_grasp'],
    drops: [{ name: '星尘', qty: 2, chance: 0.5 }],
    coins: 250
  },
  {
    id: 'forsaken_priest',
    name: '神弃祭司',
    title: '被神遗弃的绝望信徒',
    desc: '他的祷词早已无人回应，只剩下怨毒与疯狂。',
    chapter: 'chapter7', region: '神弃之地', seq: 3,
    hp: 440, atk: 54, def: 14,
    skills: ['curse', 'void_gaze'],
    drops: [{ name: '神弃之泪', qty: 1, chance: 0.4 }],
    coins: 235
  },
  {
    id: 'fallen_angel',
    name: '堕落天使',
    title: '折断羽翼的昔日荣光',
    desc: '黑色的羽毛缓缓飘落，他的剑上还残留着圣光与鲜血。',
    chapter: 'chapter7', region: '神弃之地', seq: 3,
    hp: 520, atk: 58, def: 20,
    skills: ['starfall', 'void_gaze'],
    drops: [{ name: '堕落羽翼', qty: 1, chance: 0.5 }],
    coins: 280
  },

  // ========== 第八章 · 星界（序列 2~0） ==========
  {
    id: 'fate_weaver',
    name: '命运编织者',
    title: '操弄命运丝线的存在',
    desc: '无数丝线从它的指尖延伸出去，牵动着万物的轨迹。',
    chapter: 'chapter8', region: '星界', seq: 2,
    hp: 620, atk: 66, def: 22,
    skills: ['fate_sever', 'void_gaze'],
    drops: [{ name: '命运之线', qty: 1, chance: 0.6 }],
    coins: 320
  },
  {
    id: 'apocalypse_avatar',
    name: '终焉化身',
    title: '末日概念的具现',
    desc: '它的存在本身就在撕裂现实，凡人甚至无法直视。',
    chapter: 'chapter8', region: '星界', seq: 0,
    hp: 800, atk: 80, def: 25,
    skills: ['apocalypse', 'fate_sever'],
    drops: [{ name: '终焉碎片', qty: 1, chance: 0.7 }],
    coins: 500
  }
]

// 按 id 查找
export function monsterById(id) {
  return monsters.find((m) => m.id === id) || null
}

// 按章节筛选
export function monstersByChapter(chapterId) {
  return monsters.filter((m) => m.chapter === chapterId)
}

// 按序列区间筛选（用于爬塔难度）
export function monstersUpToSeq(maxSeq) {
  return monsters.filter((m) => m.seq >= maxSeq)
}

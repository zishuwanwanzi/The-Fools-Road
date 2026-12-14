// 技能与状态效果定义（战斗系统）
// 状态效果：怪物/玩家身上的持续性 buff/debuff，每回合结算。
// 怪物技能：怪物在战斗中释放的技能，附带伤害倍率与状态效果。

// 状态效果定义
export const STATUS_EFFECTS = {
  burn: { name: '灼烧', perTurn: 3, turns: 2 },
  poison: { name: '中毒', perTurn: 2, turns: 3 },
  bleed: { name: '流血', perTurn: 2, turns: 2 },
  stun: { name: '眩晕', perTurn: 0, turns: 1 },
  weaken: { name: '虚弱', atkReduce: 0.3, turns: 2 },
  shield: { name: '护盾', blockAmount: 10, turns: 2 }
}

// 怪物技能定义：name 技能名、atkMult 伤害倍率、effect 附带状态（可选）、selfBuff 自身增益（可选）
export const MONSTER_SKILLS = {
  // 第一章 · 廷根
  steam_vent: { name: '蒸汽喷射', atkMult: 1.2, effect: 'burn', desc: '喷吐高温蒸汽，灼烧目标' },
  gear_slash: { name: '齿轮切割', atkMult: 1.0, desc: '旋转的齿轮撕开空气' },
  // 第二章 · 贝克兰德
  mind_lash: { name: '心灵鞭笞', atkMult: 1.0, effect: 'weaken', desc: '精神冲击使目标虚弱' },
  blood_thirst: { name: '嗜血', atkMult: 0.8, selfHeal: 5, desc: '撕咬目标并汲取生命' },
  // 第三章 · 苏尼亚海
  tidal_wave: { name: '潮汐冲击', atkMult: 1.3, desc: '掀起海浪猛击目标' },
  deep_grasp: { name: '深海缠绕', atkMult: 0.9, effect: 'stun', desc: '触手缠绕使目标眩晕' },
  // 第四章 · 因蒂斯
  inferno: { name: '烈焰', atkMult: 1.4, effect: 'burn', desc: '召唤不灭之火' },
  illusion: { name: '幻象', atkMult: 0.7, effect: 'stun', desc: '制造幻象迷惑目标' },
  // 第五章 · 弗萨克
  frost_bite: { name: '霜噬', atkMult: 1.1, effect: 'bleed', desc: '寒气冻结并撕裂伤口' },
  war_cry: { name: '战吼', atkMult: 1.0, selfBuff: 0.4, desc: '咆哮提升自身攻击' },
  // 第六章 · 费内波特
  earth_shatter: { name: '裂地', atkMult: 1.5, desc: '大地崩裂，重创目标' },
  curse: { name: '诅咒', atkMult: 0.8, effect: 'poison', desc: '施加持续侵蚀的诅咒' },
  // 第七章 · 神弃之地
  void_gaze: { name: '虚空凝视', atkMult: 1.6, effect: 'weaken', desc: '凝视剥夺目标的力气' },
  starfall: { name: '星坠', atkMult: 1.8, desc: '召唤星辰坠落' },
  // 第八章 · 星界
  fate_sever: { name: '命运之断', atkMult: 2.0, effect: 'bleed', desc: '斩断命运的丝线' },
  apocalypse: { name: '终焉', atkMult: 2.5, desc: '带来末日的审判' }
}

// 玩家可用的答题能力（答题战斗：答对即攻击）
export const ANSWER_ACTIONS = {
  correct: { name: '知识冲击', atkMult: 1.0, desc: '答对题目，用知识造成伤害' },
  combo: { name: '连击', atkMult: 1.2, desc: '连续答对，伤害提升' }
}

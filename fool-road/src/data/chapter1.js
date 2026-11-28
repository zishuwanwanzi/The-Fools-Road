import c1 from '../assets/chapter1/第一章-雨夜石板路.png'
import c2 from '../assets/chapter1/第一章-廷根街道.png'
import c3 from '../assets/chapter1/第一章-街边蒸汽机.png'
import c4 from '../assets/chapter1/第一章-占卜家俱乐部.png'
import c5 from '../assets/chapter1/第一章-占卜师.png'
import c6 from '../assets/chapter1/第一章-案发现场.png'
import c7 from '../assets/chapter1/第一章-值夜者.png'
import c8 from '../assets/chapter1/第一章-黑荆棘安保公司.png'
import c9 from '../assets/chapter1/第一章-魔药室.png'

// 剧情行类型：narration 旁白 / speech 对话（带 speaker）/ emphasis 强调 / quiz 出题（quiz: 题号）
// img 为 null 的场景用「渐变 + 场景名」占位（第一章场景图待补）
export const chapter1Scenes = [
  {
    id: 1,
    title: '雨夜醒来',
    img: c1,
    lines: [
      { type: 'narration', text: '你是在一阵彻骨的寒冷中醒来的。' },
      { type: 'narration', text: '冰凉的雨丝打在脸上，你躺在一段陌生的石板路上，身下是积水的坑洼。' },
      { type: 'narration', text: '你挣扎着坐起身，环顾四周——' },
      { type: 'emphasis', text: '浓雾。浓得化不开的雾。' },
      { type: 'narration', text: '雾里，几盏煤气灯晕出昏黄的光，远处的钟楼敲响沉闷的报时。蒸汽从不知何处喷涌而出，与雾气搅成一团。' },
      { type: 'narration', text: '这是哪里？' },
      { type: 'narration', text: '你的头隐隐作痛。记忆像被什么撕碎过，只剩下一些模糊的残片——' },
      { type: 'narration', text: '你记得自己研究过数学，写过代码，记得那些公式、定理、算法……' },
      { type: 'narration', text: '但你不记得自己是谁，也不记得自己是怎么来到这里的。' },
      { type: 'narration', text: '你只知道一件事：' },
      { type: 'emphasis', text: '你掌握着知识。' },
      { type: 'emphasis', text: '而在这个陌生的世界里，这或许是唯一可靠的东西。' }
    ]
  },
  {
    id: 2,
    title: '蒸汽与迷雾',
    img: c2,
    lines: [
      { type: 'narration', text: '你扶着墙站起来，沿着街道慢慢走。' },
      { type: 'narration', text: '这里的一切都透着古怪。' },
      { type: 'narration', text: '没有电灯，没有汽车，没有网络。街道两旁是低矮的砖房，窗子里透出煤气灯的光。一辆马车碾过积水，车夫裹着大衣，在雾里若隐若现。' },
      { type: 'narration', text: '远处，一座巨大的工厂轮廓矗立在夜色中，烟囱喷吐着浓烟，机械的轰鸣隔着几条街都能听见。' },
      { type: 'narration', text: '你在一台街边的蒸汽机前停下脚步。', img: c3 },
      { type: 'narration', text: '那是一个庞然大物，黄铜与钢铁铸成，活塞有节奏地往复，带动着不知名的机械运转。齿轮咬合，蒸汽喷涌。' },
      { type: 'narration', text: '你看着它，脑海中那些关于机械、关于底层原理的知识，突然清晰地浮现出来。' },
      { type: 'emphasis', text: '——这个东西，你好像能看懂它是怎么运作的。' },
      { type: 'quiz', quiz: 'q1' },
      { type: 'narration', text: '你看懂了它的原理。或者说，你的知识帮你「看懂」了它。' },
      { type: 'emphasis', text: '在这个世界，你的知识，似乎有着某种特殊的用处。' }
    ]
  },
  {
    id: 3,
    title: '占卜家俱乐部',
    img: c4,
    portrait: c5,
    lines: [
      { type: 'narration', text: '「占卜家俱乐部」。' },
      { type: 'narration', text: '招牌上写着这几个字，字迹已经斑驳。门缝里透出暖黄色的光。' },
      { type: 'narration', text: '你推门走了进去。' },
      { type: 'narration', text: '店里很安静，空气里有淡淡的香料味。柜台后坐着一个戴眼镜的中年人，正在翻看一本发黄的书。听见门响，他抬起头，目光在你身上停留了一瞬。' },
      { type: 'speech', speaker: '占卜师', text: '「避雨的？」他问，语气平淡，「这鬼天气……坐吧。」' },
      { type: 'narration', text: '你在他对面坐下。他给你倒了一杯热茶，然后继续低头看书，似乎并不打算多问。' },
      { type: 'narration', text: '你注意到，那本书的封面上，画着一些你从未见过的符号。' },
      { type: 'speech', speaker: '你', text: '「先生，」你斟酌着开口，「这里是……什么地方？」' },
      { type: 'narration', text: '他抬起头，透过镜片打量你，好一会儿，才缓缓道：' },
      { type: 'speech', speaker: '占卜师', text: '「你不知道？」' },
      { type: 'speech', speaker: '占卜师', text: '「廷根市。鲁恩王国。北境的一个小城市。」他顿了顿，语气里带上了一丝玩味，「看你这样子，倒不像是本地人。」' },
      { type: 'narration', text: '你沉默着，不知该如何回答。' },
      { type: 'narration', text: '他忽然笑了笑，合上书，身子微微前倾：' },
      { type: 'speech', speaker: '占卜师', text: '「年轻人，我问你一个问题——你觉得，这世上，有没有人能够……超越常人？」' },
      { type: 'narration', text: '他告诉你，在这个世界的暗处，存在着一群被称为「非凡者」的人。' },
      { type: 'narration', text: '他们沿着一条条「途径」，从序列 9 一步步向上晋升，最终，成为接近神明的存在。' },
      { type: 'speech', speaker: '占卜师', text: '「每条途径，从序列 9 到序列 0，一共十个序列。」他伸出一根手指，「序列 9 最低，序列 0……是真神。」' },
      { type: 'speech', speaker: '占卜师', text: '「服食魔药，就能晋升。」他观察着你的反应，「当然，前提是——你得先理解，什么是序列。」' },
      { type: 'narration', text: '你看着他，脑海中那些关于「层次」「等级」「复杂度」的知识，忽然与他的话重叠在了一起。' },
      { type: 'quiz', quiz: 'q2' },
      { type: 'speech', speaker: '占卜师', text: '「有点意思。」占卜师笑了，似乎对你的回答感到意外，「你比我想象的，要聪明得多。」' },
      { type: 'narration', text: '他顿了顿，语气忽然变得严肃：' },
      { type: 'speech', speaker: '占卜师', text: '「不过，魔药不是糖水。喝下去容易，消化却难。」' },
      { type: 'speech', speaker: '占卜师', text: '「每一份魔药，都对应着一个『身份』。你要扮演好这个身份，才能真正消化它——否则，残余的魔药会侵蚀你的精神，让你……」' },
      { type: 'narration', text: '他没有说下去，只是用手指，轻轻点了点自己的太阳穴。' },
      { type: 'speech', speaker: '占卜师', text: '「这就是『扮演法』。」他说，「懂了吗？」' },
      { type: 'quiz', quiz: 'q3' },
      { type: 'speech', speaker: '占卜师', text: '「很好。」他满意地点点头，「你通过了我的测试。」' },
      { type: 'speech', speaker: '占卜师', text: '「年轻人，如果你愿意——这个世界的门，我可以为你打开一条缝。」' }
    ]
  },
  {
    id: 4,
    title: '第一个案件',
    img: c6,
    lines: [
      { type: 'narration', text: '就在占卜师要再说什么的时候，街角突然传来一声凄厉的尖叫。' },
      { type: 'speech', speaker: '路人', text: '「死人了——！」' },
      { type: 'narration', text: '你和占卜师同时冲出门。' },
      { type: 'narration', text: '巷子深处，一具尸体倒在血泊中。死者是个中年人，衣着体面，双眼圆睁，脸上凝固着极度的惊恐。' },
      { type: 'narration', text: '几个巡警很快赶到，围着尸体束手无策。' },
      { type: 'speech', speaker: '警官', text: '「又是这样……」领头的警官喃喃道，「这个月第三起了，都是这样，莫名其妙地死了，脸上还都带着这种表情……」' },
      { type: 'narration', text: '你蹲下身，仔细观察尸体。' },
      { type: 'speech', speaker: '占卜师', text: '占卜师站在你身后，低声道：「看出什么了吗？」' },
      { type: 'narration', text: '你盯着尸体，脑海中那些关于计算、关于推理的知识，开始运转。' },
      { type: 'quiz', quiz: 'q4' },
      { type: 'narration', text: '你报出了一个时间。警官愣住了，转头看向你：「你怎么知道？」' },
      { type: 'narration', text: '你还没来得及回答，巷子口又传来一阵骚动——两个声称是「目击者」的人被带了过来。' },
      { type: 'narration', text: '一个说，他在案发前看到死者独自走进巷子，身后空无一人。' },
      { type: 'narration', text: '另一个却信誓旦旦，说死者是追着什么人跑进去的，还听见了激烈的争吵。' },
      { type: 'emphasis', text: '两人的证词，完全矛盾。' },
      { type: 'quiz', quiz: 'q5' },
      { type: 'narration', text: '你指出了证词中的破绽。警官看你的眼神，从怀疑变成了惊讶。' },
      { type: 'narration', text: '占卜师则在一旁，若有所思地摩挲着下巴。' },
      { type: 'narration', text: '最后，你把这些零散的线索——死者的行动、证人的证词、现场留下的痕迹——在脑海中一点点拼合，试图还原案发的整个过程。' },
      { type: 'quiz', quiz: 'q6' },
      { type: 'speech', speaker: '占卜师', text: '「原来如此。」占卜师轻声说，看向你的目光里，多了几分真正的兴趣。' }
    ]
  },
  {
    id: 5,
    title: '值夜者现身',
    img: c7,
    lines: [
      { type: 'narration', text: '就在巡警们准备收队时，街道尽头走来一群人。' },
      { type: 'narration', text: '他们穿着黑色的风衣，脚步沉稳，脸上没有多余的表情。为首的是个身材高瘦的男人，目光扫过现场，最后落在你身上。' },
      { type: 'speech', speaker: '值夜者', text: '「都让开。」他淡淡地说，巡警们立刻退到一旁。' },
      { type: 'speech', speaker: '占卜师', text: '占卜师凑到你耳边，低声道：「值夜者。」' },
      { type: 'speech', speaker: '占卜师', text: '「官方非凡者。」他的声音压得更低，「专门处理……这种事的。别乱说话。」' },
      { type: 'narration', text: '高瘦男人走到尸体旁，只看了一眼，便皱起眉。' },
      { type: 'speech', speaker: '值夜者', text: '「又是『失控』。」他说，「带走吧。」' },
      { type: 'narration', text: '他直起身，目光却突然转向你：' },
      { type: 'speech', speaker: '值夜者', text: '「刚才的分析，是你做的？」' },
      { type: 'narration', text: '你沉默了一瞬，点了点头。' },
      { type: 'narration', text: '他打量着你，眼神锐利得像一把刀：' },
      { type: 'speech', speaker: '值夜者', text: '「你是什么人？」' }
    ]
  },
  {
    id: 6,
    title: '黑荆棘安保公司',
    img: c8,
    lines: [
      { type: 'narration', text: '你没有回答值夜者的问题——因为你自己也不知道答案。' },
      { type: 'narration', text: '但值夜者们并没有为难你。相反，他们似乎对你的「能力」产生了浓厚的兴趣。' },
      { type: 'speech', speaker: '邓恩队长', text: '高瘦男人——他让你叫他「邓恩队长」——把你带到了他们的据点，一栋挂着「黑荆棘安保公司」招牌的普通小楼。' },
      { type: 'speech', speaker: '邓恩队长', text: '「你能看见别人看不见的东西。」邓恩队长说，「这很罕见。」' },
      { type: 'speech', speaker: '邓恩队长', text: '「这个世界，远比你看到的危险。」他注视着你，「但如果你愿意加入我们，我可以给你一个机会——」' },
      { type: 'narration', text: '他推开一扇门，门后是一个摆满瓶瓶罐罐的房间。', img: c9 },
      { type: 'speech', speaker: '邓恩队长', text: '「选一条途径吧。」他说，「喝下魔药，成为非凡者。」' },
      { type: 'speech', speaker: '邓恩队长', text: '「从此，你就再也回不去了。」' },
      { type: 'narration', text: '你看着那些颜色各异的魔药，脑海中浮现出占卜师说过的话——序列、途径、晋升。' },
      { type: 'narration', text: '摆在你面前的选择，是八条途径，八个方向。' },
      { type: 'emphasis', text: '而你，必须做出决定。' },
      { type: 'narration', text: '你选定了自己的途径。' },
      { type: 'speech', speaker: '邓恩队长', text: '邓恩队长将那瓶魔药递到你手中，却没有让你立刻饮下。' },
      { type: 'speech', speaker: '邓恩队长', text: '「魔药不能就这样喝下去。你需要在源堡的仪式室里，完成你的第一场晋升仪式，才能真正消化它。」' },
      { type: 'narration', text: '你握紧药瓶，点了点头。' },
      { type: 'speech', speaker: '邓恩队长', text: '邓恩队长看着你，脸上第一次露出了淡淡的、几乎看不见的笑容。' },
      { type: 'speech', speaker: '邓恩队长', text: '「欢迎加入值夜者。」' },
      { type: 'emphasis', text: '「欢迎来到——非凡的世界。」' },
      { type: 'emphasis', text: '——前往源堡「仪式室」，完成序列 9 → 8 的晋升仪式。' }
    ]
  }
]

// 题目集（严格对应《第一章题目集.md》7 个出题点；learn=学习模式，fun=娱乐模式）
// 题型：choice 单选 / fill 数值填空 / order 排序 / multi 多步（steps 为若干 choice）
export const chapter1Quizzes = {
  q1: {
    learn: {
      type: 'choice',
      subject: '组成原理',
      question: '蒸汽机把蒸汽能量经活塞、齿轮一级级转化为机械运动；计算机执行指令也需「逐步转化」。CPU 执行一条机器指令的基本流程是？',
      options: [
        { key: 'A', text: '取指 → 译码 → 执行' },
        { key: 'B', text: '编译 → 链接 → 运行' },
        { key: 'C', text: '输入 → 存储 → 输出' },
        { key: 'D', text: '读取 → 写入 → 计算' }
      ],
      answer: 'A',
      score: 10,
      explain: '指令周期 = 取指 → 译码 → 执行，如同蒸汽机「进气 → 推活塞 → 输出动力」。B 是编译流程；C 是体系框架；D 仅描述存取。'
    },
    fun: {
      type: 'choice',
      subject: '机关破解',
      question: '蒸汽机剖面图上，齿轮、活塞、阀门三处零件错位。要让蒸汽重新运转，正确的启动顺序是？',
      options: [
        { key: 'A', text: '咬合齿轮 → 推动活塞 → 开启阀门' },
        { key: 'B', text: '开启阀门 → 咬合齿轮 → 推动活塞' },
        { key: 'C', text: '推动活塞 → 开启阀门 → 咬合齿轮' },
        { key: 'D', text: '三处同时启动' }
      ],
      answer: 'A',
      score: 10,
      explain: '先齿轮传动、再活塞做功、最后阀门释放蒸汽。顺序颠倒会导致蒸汽倒灌。'
    }
  },
  q2: {
    learn: {
      type: 'choice',
      subject: '数据结构',
      question: '「序列越高，力量越强，也越难触及。」下列复杂度中，随 n 增大增长最快的是？',
      options: [
        { key: 'A', text: 'O(log n)' },
        { key: 'B', text: 'O(n)' },
        { key: 'C', text: 'O(n²)' },
        { key: 'D', text: 'O(2ⁿ)' }
      ],
      answer: 'D',
      score: 10,
      explain: '指数 O(2ⁿ) 增速最快。排序：log n < n < n² < 2ⁿ。'
    },
    fun: {
      type: 'choice',
      subject: '时序还原',
      question: '刻着序列符号的卡牌被打乱。从低到高（序列 9 → 0，0 为最高）排列，正确的顺序是？',
      options: [
        { key: 'A', text: '9 → 8 → 7 → … → 1 → 0' },
        { key: 'B', text: '0 → 1 → 2 → … → 9' },
        { key: 'C', text: '9 → 0 → 1 → 2 → … → 8' },
        { key: 'D', text: '5 → 6 → 7 → 8 → 9 → 0 → 4 → …' }
      ],
      answer: 'A',
      score: 10,
      explain: '序列由低到高：9 最低，0（真神）最高，依次递减排到 0。'
    }
  },
  q3: {
    learn: {
      type: 'choice',
      subject: '概念辨析',
      question: '占卜师口中「扮演法」的本质是？',
      options: [
        { key: 'A', text: '通过符合身份的行为，促进魔药消化' },
        { key: 'B', text: '一种伪装术，用来欺骗敌人' },
        { key: 'C', text: '单纯的心理安慰，并无实际作用' },
        { key: 'D', text: '直接提升战斗力的捷径' }
      ],
      answer: 'A',
      score: 10,
      explain: '扮演法核心 = 「以行为消化魔药」，越贴合身份、消化越快、失控风险越低。B 混淆扮演与伪装；C 否定机制；D 偏离「消化」目的。'
    },
    fun: {
      type: 'choice',
      subject: '情境选择',
      question: '占卜师抛来一个情境——「若你刚饮下『占卜家』魔药，遇一位求占卜的妇人，你当如何？」',
      options: [
        { key: '甲', text: '亮明非凡者身份，请她离开' },
        { key: '乙', text: '扮演占卜家，为她占卜' },
        { key: '丙', text: '拒绝，说自己不会占卜' }
      ],
      answer: '乙',
      score: 10,
      explain: '选乙——用符合身份的行为消化魔药，正是「扮演法」的真谛。'
    }
  },
  q4: {
    learn: {
      type: 'fill',
      subject: '简单计算',
      question: '死者体温已降至 31℃，正常体温 37℃，雨夜中每小时约降 1.5℃。死亡大约发生在几小时前？（输入整数）',
      answer: '4',
      score: 20,
      explain: '(37 − 31) ÷ 1.5 = 4 小时。常见误答：把温差 6℃ 直接当结果，或用乘法。'
    },
    fun: {
      type: 'choice',
      subject: '机关破解',
      question: '现场线索——「尸体已冷却约三小时、尸斑初现、当前凌晨四点」。拨动铜钟指针，正确的死亡时间约是？',
      options: [
        { key: 'A', text: '凌晨一点' },
        { key: 'B', text: '凌晨两点' },
        { key: 'C', text: '凌晨三点' },
        { key: 'D', text: '凌晨四点' }
      ],
      answer: 'A',
      score: 20,
      explain: '当前凌晨四点，向前推三小时，约凌晨一点死亡。'
    }
  },
  q5: {
    learn: {
      type: 'choice',
      subject: '概率论',
      question: '雨夜浓雾中，单个目击者有 20% 概率看错。甲乙两人独立作证且证词相反，两人「同时」都看错的概率是？',
      options: [
        { key: 'A', text: '4%' },
        { key: 'B', text: '10%' },
        { key: 'C', text: '20%' },
        { key: 'D', text: '40%' }
      ],
      answer: 'A',
      score: 20,
      explain: '0.2 × 0.2 = 4%。两独立证词同时错的概率极低，故矛盾证词「必有一方接近真相或另有隐情」——贝叶斯「信念更新」的入口。'
    },
    fun: {
      type: 'choice',
      subject: '线索推理',
      question: '两份证词并列——甲：「死者独自走进巷子，身后空无一人。」乙：「死者追着某人冲进去，还听见激烈争吵。」证词的矛盾点在哪？',
      options: [
        { key: 'A', text: '「独自走进」与「追着某人」' },
        { key: 'B', text: '「身后空无一人」与「激烈争吵」无关' },
        { key: 'C', text: '两人都没有说清时间' },
        { key: 'D', text: '证词本身没有矛盾' }
      ],
      answer: 'A',
      score: 20,
      explain: '核心矛盾在「独自」vs「追着某人」——同一时刻死者不可能既独自又追人。'
    }
  },
  q6: {
    learn: {
      type: 'order',
      subject: '拓扑序',
      question: '将线索按案发先后顺序排列（依次点击）：',
      options: [
        { key: 'a', text: '死者进入巷子' },
        { key: 'b', text: '争吵声响起' },
        { key: 'c', text: '死者倒地' },
        { key: 'd', text: '凶手逃离' },
        { key: 'e', text: '巡警赶到' }
      ],
      answer: ['a', 'b', 'c', 'd', 'e'],
      score: 20,
      explain: '事件有严格先后依赖（拓扑序）：进巷 → 争吵 → 倒地 → 逃离 → 巡警赶到。「前驱必先于后继」。'
    },
    fun: {
      type: 'order',
      subject: '时序还原',
      question: '线索碎片散乱堆放，将事件按先后顺序还原（依次点击）：',
      options: [
        { key: 'a', text: '死者进入巷子' },
        { key: 'b', text: '争吵声响起' },
        { key: 'c', text: '死者倒地' },
        { key: 'd', text: '凶手逃离' },
        { key: 'e', text: '巡警赶到' }
      ],
      answer: ['a', 'b', 'c', 'd', 'e'],
      score: 20,
      explain: '顺序正确，碎片拼成光带，还原真相。'
    }
  },
  q7: {
    learn: {
      type: 'multi',
      subject: '序列 9 晋升考核',
      question: '用你的途径能力解决：在「有序」列表（n 个元素）中查找目标。',
      score: 100,
      steps: [
        {
          type: 'choice',
          question: '第 1 步（策略）：高效查找应选用？',
          options: [
            { key: 'A', text: '线性查找' },
            { key: 'B', text: '二分查找' },
            { key: 'C', text: '随机猜' },
            { key: 'D', text: '取出重排' }
          ],
          answer: 'B',
          explain: '二分查找每次折半，排除一半元素。'
        },
        {
          type: 'choice',
          question: '第 2 步（计算）：n = 1000 时，二分查找最多约比较几次？',
          options: [
            { key: 'A', text: '10 次' },
            { key: 'B', text: '100 次' },
            { key: 'C', text: '500 次' },
            { key: 'D', text: '1000 次' }
          ],
          answer: 'A',
          explain: '⌈log₂1000⌉ = 10 次。'
        },
        {
          type: 'choice',
          question: '第 3 步（本质）：二分查找的时间复杂度是？',
          options: [
            { key: 'A', text: 'O(n)' },
            { key: 'B', text: 'O(log n)' },
            { key: 'C', text: 'O(n log n)' },
            { key: 'D', text: 'O(n²)' }
          ],
          answer: 'B',
          explain: '每次折半，复杂度为对数级 O(log n)。'
        }
      ],
      explain: '三步递进：策略（二分）→ 计算（⌈log₂1000⌉=10）→ 本质（O(log n)）。'
    },
    fun: {
      type: 'multi',
      subject: '晋升仪式',
      question: '祭坛上摆着蜡烛、空魔药瓶、三种材料、一段密语。按正确顺序完成晋升仪式：',
      score: 100,
      steps: [
        {
          type: 'choice',
          question: '第 1 步：首先应？',
          options: [
            { key: 'A', text: '点燃蜡烛' },
            { key: 'B', text: '直接念诵密语' },
            { key: 'C', text: '饮下空瓶中的残液' },
            { key: 'D', text: '打乱材料' }
          ],
          answer: 'A',
          explain: '先点燃蜡烛，点亮祭坛。'
        },
        {
          type: 'choice',
          question: '第 2 步：接下来应？',
          options: [
            { key: 'A', text: '依序投入三种材料配制魔药' },
            { key: 'B', text: '直接念诵密语' },
            { key: 'C', text: '吹灭蜡烛' },
            { key: 'D', text: '随便抓一把材料投入' }
          ],
          answer: 'A',
          explain: '依序投入三种材料，配制成魔药。'
        },
        {
          type: 'choice',
          question: '第 3 步：最后应？',
          options: [
            { key: 'A', text: '念诵密语' },
            { key: 'B', text: '再点燃一支蜡烛' },
            { key: 'C', text: '倒掉魔药' },
            { key: 'D', text: '离开祭坛' }
          ],
          answer: 'A',
          explain: '念诵密语，魔药成型，饮下晋升。'
        }
      ],
      explain: '三步正确顺序：点燃蜡烛 → 投入材料配制魔药 → 念诵密语。'
    }
  }
}

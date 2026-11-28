// 第二章·入局（序列 8→7 ｜ 贝克兰德 ｜ 数据结构 + 数理统计）
// 剧情依据《章节细分/第二章·入局.md》；题目依据《题目要求说明.md》2-1~2-6 与《娱乐模式关卡问题集.md》
import d1 from '../assets/chapter2/第二章D1蒸汽火车车厢.png'
import d2 from '../assets/chapter2/第二章D2贝克兰德全景-华贵版.png'
import d3 from '../assets/chapter2/第二章D3东区贫民窟.png'
import d4 from '../assets/chapter2/第二章D4工厂流水线.png'
import d5 from '../assets/chapter2/第二章D5破败巷子.png'
import d6 from '../assets/chapter2/第二章D6地下工厂.png'
import d7 from '../assets/chapter2/第二章D7源堡塔罗会.png'
import d8 from '../assets/chapter2/第二章D8历史之镜.png'
import d9 from '../assets/chapter2/第二章D9大雾霾.png'

export const chapter2Scenes = [
  {
    id: 1,
    title: '前往贝克兰德',
    img: d1,
    lines: [
      { type: 'narration', text: '你坐在蒸汽火车的车窗旁，看着窗外的田野飞速后退。' },
      { type: 'narration', text: '这是你加入值夜者后的第三周。廷根的案子了结后，邓恩队长告诉你，有一个任务需要前往首都——贝克兰德。' },
      { type: 'speech', speaker: '邓恩队长', text: '「那不是个好地方。」他在临行前说，「越是繁华的地方，藏得越深的东西就越多。」' },
      { type: 'speech', speaker: '邓恩队长', text: '「记住，多看，少说。」' },
      { type: 'narration', text: '你点点头。但心里，却隐隐有些期待。那个诡秘世界真正的中心，会是什么样子？' },
      { type: 'narration', text: '火车驶过一座高架桥，远处，一座巨大城市的轮廓在雾气中逐渐显现。无数烟囱朝天耸立，喷吐着浓烟。', img: d2 },
      { type: 'emphasis', text: '贝克兰德，到了。' }
    ]
  },
  {
    id: 2,
    title: '东区见闻',
    img: d3,
    lines: [
      { type: 'narration', text: '你的任务，从东区开始。这里和你想象中的首都完全不同。' },
      { type: 'narration', text: '低矮的贫民窟挤作一团，工厂的烟囱几乎遮蔽了天空，空气中弥漫着煤灰与铁锈的气味。' },
      { type: 'narration', text: '你路过一座工厂，透过半开的门，看到一条巨大的流水线。工人们机械地重复着同一个动作，零件在他们手中流转，被送到下一道工序。', img: d4 },
      { type: 'narration', text: '你盯着那条流水线，脑海中突然浮现出某种结构——那些零件，先进先出，有序流转，像极了某种你熟悉的数据组织方式。' },
      { type: 'quiz', quiz: 'q1' },
      { type: 'narration', text: '你猛然意识到，你的知识，连这个世界里最普通的工厂流水线，都能看透它的本质。' }
    ]
  },
  {
    id: 3,
    title: '失踪案',
    img: d5,
    lines: [
      { type: 'narration', text: '你的任务，是调查东区近来的异常——人口失踪。' },
      { type: 'narration', text: '据值夜者掌握的情报，近三个月，东区有大量贫民离奇失踪。他们大多是无家可归者、失业工人，消失得悄无声息，连警方都不愿过问。' },
      { type: 'speech', speaker: '老妇人', text: '一个满脸皱纹的老妇人告诉你，她的儿子上个月去工厂上工，就再也没回来。' },
      { type: 'speech', speaker: '瘸腿工人', text: '一个瘸腿的工人压低声音说，失踪的人，大多是被「招工」的人带走的，说是有好差事，去了就再也没信。' },
      { type: 'narration', text: '你把这些零散的信息，在脑海中一一整理。失踪者的数量、分布、共同点……这些看似杂乱的数据，背后是否藏着规律？' },
      { type: 'quiz', quiz: 'q2' },
      { type: 'narration', text: '你从这些看似随机的失踪数据里，摸到了一条隐约的线索——所有失踪者，几乎都曾在同一片工厂区上工。' }
    ]
  },
  {
    id: 4,
    title: '工厂的阴影',
    img: d6,
    lines: [
      { type: 'narration', text: '你决定潜入那片工厂区，一探究竟。' },
      { type: 'narration', text: '夜色里，工厂像一头沉默的巨兽。你沿着外墙摸索，避开了巡夜的人，从一扇破窗翻了进去。' },
      { type: 'narration', text: '空无一人的车间里，流水线在昏暗的灯光下缓缓运转。一些奇怪的机器正自行工作着，某种你无法理解的力量，正驱动着它们。' },
      { type: 'narration', text: '你发现，这些机器的运作方式，似乎遵循着某种结构上的规律——如果你能理清它们之间的联系，也许就能找到工厂的秘密。' },
      { type: 'quiz', quiz: 'q3' },
      { type: 'narration', text: '你拼出了机器的结构图。顺着这张图，你找到了工厂的地下入口。入口深处，传来低低的、令人头皮发麻的吟诵声。' }
    ]
  },
  {
    id: 5,
    title: '塔罗会初会',
    img: d7,
    lines: [
      { type: 'narration', text: '你终究没有贸然深入地下。你退了出来，把这个发现上报给了值夜者。' },
      { type: 'narration', text: '当晚，你入睡后，一阵熟悉的灰雾再次将你包裹。你睁开眼，发现自己又来到了那座灰雾之上的古堡。' },
      { type: 'narration', text: '但这一次，长桌大厅里，不只是愚者一个人。长桌两侧的高背椅上，坐着几个模糊的身影，笼罩在灰雾中。' },
      { type: 'speech', speaker: '愚者', text: '「坐。」愚者坐在主位上，声音依旧低沉。' },
      { type: 'speech', speaker: '陌生身影', text: '「新人？」其中一人开口，「你就是愚者先生说的……那位？」' },
      { type: 'speech', speaker: '愚者', text: '愚者没有回答，只是淡淡地说：「从今往后，这里就是你的塔罗会。在座的每一位，都是你的同伴。」' },
      { type: 'narration', text: '你环顾四周，意识到自己正式踏入了某个更大的圈子——而这里的每个人，似乎都掌握着，你所不知道的秘密。' },
      { type: 'quiz', quiz: 'q4' }
    ]
  },
  {
    id: 6,
    title: '历史回响 · 大雾霾',
    img: d8,
    lines: [
      { type: 'narration', text: '聚会散去后，愚者单独留下了你。他带你来到一面巨大的、光可鉴人的镜子前。' },
      { type: 'speech', speaker: '愚者', text: '「你想知道，东区的地下藏着什么吗？」他问，「有些真相，不在现在，而在过去。」' },
      { type: 'narration', text: '愚者抬手，指尖触碰镜面。镜面泛起涟漪，灰雾翻涌。你被一股力量吸入镜中，坠入了一片浓得化不开的雾。' },
      { type: 'emphasis', text: '这是——贝克兰德大雾霾。', img: d9 },
      { type: 'narration', text: '你看到整座城市被一场人造的、致命的浓雾吞没，看到东区的贫民窟在雾中变成死域。' },
      { type: 'narration', text: '你站在历史的洪流中，意识到自己必须「重演」这段历史，才能看清真相。而这段历史的因果，层层嵌套，环环相扣——一步错，步步错。' },
      { type: 'quiz', quiz: 'q5' },
      { type: 'narration', text: '浓雾散去的那一刻，你看到了那个被掩埋的真相——东区的地下，有人在用失踪的贫民，进行着一场疯狂的献祭。而那场大雾霾，正是这场献祭的预演。' }
    ]
  },
  {
    id: 7,
    title: '晋升',
    img: d7,
    lines: [
      { type: 'narration', text: '你从历史回响中醒来，浑身已被冷汗浸透。' },
      { type: 'speech', speaker: '愚者', text: '「你已经看见了。」愚者看着你，声音平静，「这，只是这个世界黑暗的冰山一角。」' },
      { type: 'speech', speaker: '愚者', text: '「要继续走下去吗？」' },
      { type: 'narration', text: '你沉默了很久，然后，点了点头。' },
      { type: 'narration', text: '灰雾再次涌来。这一次，你感到体内的魔药开始躁动——那是晋升的契机。' },
      { type: 'speech', speaker: '愚者', text: '「但真正的晋升，需要一场仪式。」愚者说，「去源堡的仪式室，完成它。」' },
      { type: 'emphasis', text: '——前往源堡「仪式室」，完成序列 8 → 7 的晋升仪式。' },
      { type: 'emphasis', text: '而那座名为贝克兰德的城市，它的黑暗，才刚刚向你，掀开了一角。' }
    ]
  }
]

// 题目集（learn=学习模式，fun=娱乐模式）
export const chapter2Quizzes = {
  q1: {
    learn: {
      type: 'choice',
      subject: '数据结构',
      question: '流水线上的零件「先进先出」地流转，后进的零件排在后。这对应哪种数据结构？',
      options: [
        { key: 'A', text: '队列（FIFO）' },
        { key: 'B', text: '栈（LIFO）' },
        { key: 'C', text: '哈希表' },
        { key: 'D', text: '堆' }
      ],
      answer: 'A',
      score: 10,
      explain: '队列是「先进先出（FIFO）」，像流水线按到达顺序处理；栈是「后进先出（LIFO）」，像叠盘子先取最上面。'
    },
    fun: {
      type: 'choice',
      subject: '机关破解',
      question: '传送带上 A、B、C 三个零件依次进入。要让流水线不卡死，正确的出线顺序是？',
      options: [
        { key: 'A', text: 'A → B → C' },
        { key: 'B', text: 'C → B → A' },
        { key: 'C', text: 'B → A → C' },
        { key: 'D', text: '任意顺序皆可' }
      ],
      answer: 'A',
      score: 10,
      explain: '先进先出，原顺序 A → B → C 离开；顺序乱则卡死。'
    }
  },
  q2: {
    learn: {
      type: 'choice',
      subject: '数理统计',
      question: '要判断「东区失踪者是否集中于某片工厂区」，最合理的做法是？',
      options: [
        { key: 'A', text: '收集失踪者信息，比较其分布与整体人口的差异（统计推断）' },
        { key: 'B', text: '只看某一个失踪者的经历就下结论' },
        { key: 'C', text: '凭直觉猜测，不依赖数据' },
        { key: 'D', text: '直接忽略数据，认定纯属巧合' }
      ],
      answer: 'A',
      score: 20,
      explain: '从样本（失踪者）推断总体（东区人口）的规律，需要抽样与统计推断，而不是以偏概全。'
    },
    fun: {
      type: 'choice',
      subject: '线索推理',
      question: '线索墙上散落着失踪者的标签：「无家可归者」「失业工人」「曾于东区工厂上工」……他们的共同点指向哪里？',
      options: [
        { key: 'A', text: '都曾在同一片工厂区上工' },
        { key: 'B', text: '都是富裕商人' },
        { key: 'C', text: '都是外地游客' },
        { key: 'D', text: '都是值夜者' }
      ],
      answer: 'A',
      score: 20,
      explain: '交集标签是「曾于同一片工厂区上工」，线索共同指向工厂区。'
    }
  },
  q3: {
    learn: {
      type: 'order',
      subject: '数据结构',
      question: '按「整体到局部」的层次结构，排列工厂机器的组成（依次点击）：',
      options: [
        { key: 'a', text: '整座工厂' },
        { key: 'b', text: '地下车间' },
        { key: 'c', text: '流水线' },
        { key: 'd', text: '单个齿轮' }
      ],
      answer: ['a', 'b', 'c', 'd'],
      score: 20,
      explain: '这是层次结构（树）：工厂 → 车间 → 流水线 → 齿轮，逐层细化。'
    },
    fun: {
      type: 'order',
      subject: '机关破解',
      question: '断裂的管道与齿轮散落一地，按能量流动的方向拼接结构图（依次点击）：',
      options: [
        { key: 'a', text: '能量入口' },
        { key: 'b', text: '主传动轴' },
        { key: 'c', text: '齿轮组' },
        { key: 'd', text: '地下入口' }
      ],
      answer: ['a', 'b', 'c', 'd'],
      score: 20,
      explain: '能量从入口经传动轴、齿轮组，最终流向地下入口，结构连通。'
    }
  },
  q4: {
    learn: {
      type: 'choice',
      subject: '概念辨析',
      question: '关于「塔罗会」的运行机制，下列说法正确的是？',
      options: [
        { key: 'A', text: '成员以塔罗牌名作为代号，彼此隐藏真实身份' },
        { key: 'B', text: '必须在现实世界面对面聚会' },
        { key: 'C', text: '只有序列 0 的真神才能加入' },
        { key: 'D', text: '聚会地点对所有人公开' }
      ],
      answer: 'A',
      score: 10,
      explain: '塔罗会在灰雾之上的源堡召开，成员以塔罗牌代号相称，以隐藏身份、降低暴露风险。'
    },
    fun: {
      type: 'choice',
      subject: '符号对应',
      question: '长桌旁的高背椅刻着不同塔罗图案，你手中是一张「愚者」牌。你应坐向哪个席位？',
      options: [
        { key: 'A', text: '主位的愚者之座' },
        { key: 'B', text: '刻着正义的席位' },
        { key: 'C', text: '刻着倒吊人的席位' },
        { key: 'D', text: '刻着太阳的席位' }
      ],
      answer: 'A',
      score: 10,
      explain: '手中的牌与席位图案对应，「愚者」牌对应愚者之座。'
    }
  },
  q5: {
    learn: {
      type: 'multi',
      subject: '历史回响 · 递归 / 动态规划',
      question: '重演大雾霾的历史，走通层层嵌套的因果分支。',
      score: 300,
      steps: [
        {
          type: 'choice',
          question: '第 1 步（策略）：历史因果层层嵌套、环环相扣，最适合用什么方法走通？',
          options: [
            { key: 'A', text: '递归 / 动态规划：把大问题分解为重叠的子问题，逐步求最优' },
            { key: 'B', text: '暴力枚举所有可能，且不做任何记忆' },
            { key: 'C', text: '只凭最后一刻的直觉随机决定' },
            { key: 'D', text: '忽略因果，只看最终结果' }
          ],
          answer: 'A',
          explain: '递归把问题分解为子问题；动态规划再用「记忆化」避免重复计算，适合有重叠子结构的因果链。'
        },
        {
          type: 'choice',
          question: '第 2 步（计算）：4 个关键节点，每个节点有 3 种选择，完整路径共有多少条？',
          options: [
            { key: 'A', text: '12 条' },
            { key: 'B', text: '64 条' },
            { key: 'C', text: '81 条' },
            { key: 'D', text: '4 条' }
          ],
          answer: 'C',
          explain: '3^4 = 81 条完整路径，枚举会爆炸，所以需要动态规划剪枝。'
        },
        {
          type: 'choice',
          question: '第 3 步（本质）：动态规划相比朴素递归的关键优化是？',
          options: [
            { key: 'A', text: '记忆化：存储已求子问题的结果，避免重复计算' },
            { key: 'B', text: '随机化：随机选择分支' },
            { key: 'C', text: '缩小问题：把大问题直接丢弃' },
            { key: 'D', text: '改变答案：用近似值代替精确值' }
          ],
          answer: 'A',
          explain: '记忆化（Memoization）是 DP 的核心：把子问题结果存起来，重复遇到时直接取用。'
        }
      ],
      explain: '三步递进：策略（递归/DP）→ 计算（3^4=81 条路径）→ 本质（记忆化避免重复计算）。'
    },
    fun: {
      type: 'multi',
      subject: '历史回响 · 大雾霾',
      question: '坠入大雾霾历史，在 4 个关键节点做出正确选择，走通因果链。',
      score: 300,
      steps: [
        {
          type: 'choice',
          question: '节点一：面对即将泄漏毒雾的工厂，你应？',
          options: [
            { key: 'A', text: '关闭工厂阀门' },
            { key: 'B', text: '视而不见离开' },
            { key: 'C', text: '打开更多阀门' }
          ],
          answer: 'A',
          explain: '关闭阀门，阻止毒雾进一步扩散。'
        },
        {
          type: 'choice',
          question: '节点二：浓雾逼近东区贫民窟，你应？',
          options: [
            { key: 'A', text: '疏散东区居民' },
            { key: 'B', text: '封锁消息不管' },
            { key: 'C', text: '躲进地下室' }
          ],
          answer: 'A',
          explain: '疏散东区，减少伤亡。'
        },
        {
          type: 'choice',
          question: '节点三：雾的深处似有源头，你应？',
          options: [
            { key: 'A', text: '追查浓雾源头' },
            { key: 'B', text: '原地等待' },
            { key: 'C', text: '逃离城市' }
          ],
          answer: 'A',
          explain: '追查源头，逼近真相。'
        },
        {
          type: 'choice',
          question: '节点四：雾中出现冷漠注视的身影，你应？',
          options: [
            { key: 'A', text: '直面幕后身影' },
            { key: 'B', text: '跪地求饶' },
            { key: 'C', text: '转身逃走' }
          ],
          answer: 'A',
          explain: '直面幕后身影，还原「献祭预演」的真相。'
        }
      ],
      explain: '四节点全对，历史还原，真相揭晓：大雾霾是献祭的预演。'
    }
  },
  q6: {
    learn: {
      type: 'multi',
      subject: '序列 8 晋升考核',
      question: '晋升序列 8 的考核：综合运用本章所学（数据结构 + 数理统计）。',
      score: 500,
      steps: [
        {
          type: 'choice',
          question: '第 1 步（结构）：值夜者任务按「先来先处理」排队分派，应使用？',
          options: [
            { key: 'A', text: '队列（FIFO）' },
            { key: 'B', text: '栈（LIFO）' },
            { key: 'C', text: '随机存取' },
            { key: 'D', text: '无序集合' }
          ],
          answer: 'A',
          explain: '「先来先处理」即先进先出，用队列。'
        },
        {
          type: 'choice',
          question: '第 2 步（统计）：观测 5 个异常灵性读数 2、4、6、8、10，均值是？',
          options: [
            { key: 'A', text: '5' },
            { key: 'B', text: '6' },
            { key: 'C', text: '7' },
            { key: 'D', text: '8' }
          ],
          answer: 'B',
          explain: '(2+4+6+8+10) ÷ 5 = 30 ÷ 5 = 6。'
        },
        {
          type: 'choice',
          question: '第 3 步（本质）：晋升考核要你「同时运用数据结构与统计」的根本原因是？',
          options: [
            { key: 'A', text: '非凡世界的信息天然结构化，又充满不确定性' },
            { key: 'B', text: '两者毫无关联，只是考核形式' },
            { key: 'C', text: '只需死记结论即可通过' },
            { key: 'D', text: '非凡能力不依赖任何知识' }
          ],
          answer: 'A',
          explain: '结构（数据结构）刻画秩序，统计（数理统计）应对不确定性——这正是洞察诡秘世界的方法。'
        }
      ],
      explain: '三步递进：结构（队列）→ 统计（均值）→ 本质（结构 + 不确定性）。'
    },
    fun: {
      type: 'multi',
      subject: '塔罗晋升仪式',
      question: '在塔罗会见证下完成序列 8 → 7 的晋升仪式。',
      score: 500,
      steps: [
        {
          type: 'choice',
          question: '第 1 步：祭坛上摆着座椅、献礼、魔药。首先应？',
          options: [
            { key: 'A', text: '入座对应席位' },
            { key: 'B', text: '直接饮下魔药' },
            { key: 'C', text: '打翻献礼' }
          ],
          answer: 'A',
          explain: '先入座对应席位，仪式方有归属。'
        },
        {
          type: 'choice',
          question: '第 2 步：接下来应？',
          options: [
            { key: 'A', text: '呈上献礼' },
            { key: 'B', text: '离开席位' },
            { key: 'C', text: '倒掉魔药' }
          ],
          answer: 'A',
          explain: '呈上献礼，完成仪式的第二步。'
        },
        {
          type: 'choice',
          question: '第 3 步：最后应？',
          options: [
            { key: 'A', text: '饮下魔药' },
            { key: 'B', text: '吹灭所有蜡烛' },
            { key: 'C', text: '毁掉祭坛' }
          ],
          answer: 'A',
          explain: '饮下魔药，晋升成功。'
        }
      ],
      explain: '正确顺序：入座对应席位 → 呈上献礼 → 饮下魔药。'
    }
  }
}

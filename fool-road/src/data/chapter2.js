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
      subject: '数据结构 · 循环队列',
      question: '流水线上的零件「先进先出」地流转。若用容量为 8 的循环队列 Q[0..7] 缓存零件，当前 front = 5、rear = 2（rear 指向下一个空位），队列中现有几个零件？',
      options: [
        { key: 'A', text: '5 个' },
        { key: 'B', text: '3 个' },
        { key: 'C', text: '6 个' },
        { key: 'D', text: '8 个' }
      ],
      answer: 'A',
      score: 10,
      explain: '循环队列元素个数 = (rear − front + 容量) mod 容量 = (2 − 5 + 8) mod 8 = 5。直接算 rear − front 会得到负数，必须加上容量再取模。'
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
      subject: '数理统计 · 置信区间',
      question: '从失踪名册中随机抽取 100 人，其中 62 人曾在同一片工厂区上工。取 z = 1.96，该比例的 95% 置信区间最接近？',
      options: [
        { key: 'A', text: '52.5% ~ 71.5%' },
        { key: 'B', text: '57.0% ~ 67.0%' },
        { key: 'C', text: '60.0% ~ 64.0%' },
        { key: 'D', text: '43.9% ~ 80.1%' }
      ],
      answer: 'A',
      score: 20,
      explain: 'p̂ = 0.62，标准误 = √(0.62×0.38/100) ≈ 0.0485，1.96×0.0485 ≈ 0.095，区间 = 0.62 ± 0.095，即 [52.5%, 71.5%]。B 漏乘了 z，C 把区间凭空压缩，D 相当于样本量只有约 28 人。'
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
      subject: '数据结构 · 层序遍历',
      question: '工厂结构是一棵以「整座工厂」为根的树：工厂的孩子是车间甲、车间乙；车间甲的孩子是流水线 1、流水线 2；车间乙的孩子是流水线 3。按层序遍历（同一层从左到右）访问，顺序是（依次点击）：',
      options: [
        { key: 'a', text: '流水线 2' },
        { key: 'b', text: '整座工厂' },
        { key: 'c', text: '流水线 3' },
        { key: 'd', text: '车间乙' },
        { key: 'e', text: '流水线 1' },
        { key: 'f', text: '车间甲' }
      ],
      answer: ['b', 'f', 'd', 'e', 'a', 'c'],
      score: 20,
      explain: '层序遍历按层访问：第 0 层「整座工厂」；第 1 层「车间甲、车间乙」；第 2 层「流水线 1、流水线 2、流水线 3」。层序遍历用队列实现，正好对应「先进先出」。'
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
      subject: '数据结构 · 树',
      question: '愚者与塔罗会成员是「一对多」的从属关系，成员之间没有直接联系。表示这种关系最合适的数据结构是？',
      options: [
        { key: 'A', text: '树（一对多的层次结构）' },
        { key: 'B', text: '图（任意多对多关系）' },
        { key: 'C', text: '队列（线性先进先出）' },
        { key: 'D', text: '栈（线性后进先出）' }
      ],
      answer: 'A',
      score: 10,
      explain: '一个根节点对应多个子节点、子节点之间无连接，且不存在环，正是树的结构。若成员彼此也有联系，才需要用图；队列与栈只描述线性次序。'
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
      question: '重演大雾霾的历史：因果分支层层嵌套、大量重叠，须求出代价最小的重演路径。',
      score: 300,
      steps: [
        {
          type: 'choice',
          question: '第 1 步（策略）：历史因果存在大量重叠子分支，要计算「最小代价路径」，应采用哪种方法？',
          options: [
            { key: 'A', text: '动态规划：利用最优子结构与重叠子问题，逐层求最优' },
            { key: 'B', text: '暴力枚举所有分支，且不记忆任何中间结果' },
            { key: 'C', text: '贪心：每一步只选眼前代价最小的分支' },
            { key: 'D', text: '随机抽取一条分支当作答案' }
          ],
          answer: 'A',
          explain: '最优子结构保证「全局最优由子问题最优构成」，重叠子问题又允许复用结果，这正是动态规划适用条件。暴力枚举会指数爆炸，贪心不保证全局最优。'
        },
        {
          type: 'choice',
          question: '第 2 步（计算）：从起点 A 到终点 D 有两条路。A→B 代价 3、B→D 代价 6；A→C 代价 5、C→D 代价 2。最小总代价是？',
          options: [
            { key: 'A', text: '7' },
            { key: 'B', text: '8' },
            { key: 'C', text: '9' },
            { key: 'D', text: '11' }
          ],
          answer: 'A',
          explain: 'dp[D] = min(dp[B] + 6, dp[C] + 2) = min(3 + 6, 5 + 2) = min(9, 7) = 7。若只看 A→B 更短就贪心选 B，会误得 9。'
        },
        {
          type: 'choice',
          question: '第 3 步（本质）：动态规划能避开指数级枚举，根本原因是？',
          options: [
            { key: 'A', text: '重叠子问题被记忆化，每个子问题只求解一次' },
            { key: 'B', text: '因为问题规模一定很小' },
            { key: 'C', text: '因为贪心策略总是最优' },
            { key: 'D', text: '因为可以随机采样代替精确计算' }
          ],
          answer: 'A',
          explain: '记忆化把已求子问题的结果存起来，重复遇到直接取用，从而把指数级枚举降为多项式级。'
        }
      ],
      explain: '策略（DP 适用条件）→ 计算（dp 取最小）→ 本质（记忆化消除重复子问题）。'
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
      subject: '序列 8 晋升考核 · 综合',
      question: '晋升序列 8 的考核：综合运用本章所学（数据结构 + 数理统计）。',
      score: 500,
      steps: [
        {
          type: 'choice',
          question: '第 1 步（数据结构）：值夜者的档案按编号有序存放，共 1024 份。用二分查找定位一份档案，最多需要比较几次？',
          options: [
            { key: 'A', text: '10 次' },
            { key: 'B', text: '11 次' },
            { key: 'C', text: '512 次' },
            { key: 'D', text: '1024 次' }
          ],
          answer: 'A',
          explain: '二分查找每次折半，最多 ⌈log₂1024⌉ = 10 次。'
        },
        {
          type: 'choice',
          question: '第 2 步（统计）：总体标准差为 12，抽取容量 36 的样本，样本均值的标准误是？',
          options: [
            { key: 'A', text: '2' },
            { key: 'B', text: '3' },
            { key: 'C', text: '12' },
            { key: 'D', text: '0.33' }
          ],
          answer: 'A',
          explain: '标准误 = σ / √n = 12 / √36 = 12 / 6 = 2。'
        },
        {
          type: 'choice',
          question: '第 3 步（本质）：样本量从 36 增大到 144，样本均值的标准误变为原来的？',
          options: [
            { key: 'A', text: '1/2' },
            { key: 'B', text: '1/4' },
            { key: 'C', text: '2 倍' },
            { key: 'D', text: '不变' }
          ],
          answer: 'A',
          explain: '标准误与 √n 成反比：√(36/144) = 1/2。样本量翻 4 倍，精度只提高 1 倍，这是统计推断的基本代价。'
        }
      ],
      explain: '结构（二分 ⌈log₂1024⌉）→ 统计（标准误 σ/√n）→ 本质（标准误随 √n 缩小）。'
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

// 第七章·终局前夜（序列 3→1 ｜ 神弃之地 ｜ 跨学科综合）
// 剧情依据《章节细分/第七章·终局前夜.md》；题目依据《第七章开发文档.md》7-1~7-5 与《第七章娱乐题目生成文档.md》
import j1 from '../assets/chapter7/第七章J1神弃之地.png'
import j2 from '../assets/chapter7/第七章J2白银城.png'
import j3 from '../assets/chapter7/第七章J3图书馆.png'
import j4 from '../assets/chapter7/第七章J4神弃之地历史.png'
import j5 from '../assets/chapter7/第七章J5深渊.png'
import j6 from '../assets/chapter7/第七章J6源质之地.png'
import d8 from '../assets/chapter2/第二章D8历史之镜.png'

export const chapter7Scenes = [
  {
    id: 1, title: '被遗弃之地', img: j1,
    lines: [
      { type: 'narration', text: '你追着那幅壁画的指引，一路向南，穿过荒原与废墟，来到了一片没有光的地方。' },
      { type: 'emphasis', text: '这里是神弃之地。' },
      { type: 'narration', text: '传说中，被神明遗弃的诅咒之地。' },
      { type: 'narration', text: '这里永远没有阳光。浓重的黑暗像实质一般压在头顶，连火把的光，都只能照出短短几尺的距离。' },
      { type: 'narration', text: '空气冰冷，寂静得可怕。只有你自己的脚步声，在黑暗中空洞地回响。' },
      { type: 'narration', text: '你不知道前方有什么。' },
      { type: 'narration', text: '但你隐隐感到，那个关于世界危机的终极答案，就藏在这片黑暗的最深处。' }
    ]
  },
  {
    id: 2, title: '白银城', img: j2,
    lines: [
      { type: 'narration', text: '不知走了多久，你终于在黑暗的尽头，看到了一丝光。' },
      { type: 'narration', text: '那是一座城。' },
      { type: 'emphasis', text: '一座在永恒黑暗中，倔强地亮着灯的城市——白银城。' },
      { type: 'narration', text: '你走进城门，看到的是一张张疲惫却坚毅的面孔。这里的人，世世代代生活在黑暗中，却从未放弃。' },
      { type: 'speech', speaker: '老人', text: '「欢迎你，远方的旅人。在这片被遗弃的土地上，能见到活人，是件稀罕事。」' },
      { type: 'narration', text: '他带你在城中行走。你注意到，整座城的布局，都围绕着光——每一盏灯，都经过精心的摆放，让光明覆盖尽可能多的角落。' },
      { type: 'speech', speaker: '老人', text: '「光，是我们的一切。在黑暗中，你必须理解『光』是什么，才能真正活下去。」' },
      { type: 'narration', text: '你抬头，看着那束在黑暗中倔强燃烧的光。' },
      { type: 'narration', text: '脑海中，某种关于「极限」「不变量」的感悟，忽然变得清晰。' },
      { type: 'quiz', quiz: 'q1' },
      { type: 'narration', text: '你似乎明白了什么。' },
      { type: 'narration', text: '黑暗再深，光依然是光。就像某些东西，无论世界如何变化，它的本质，始终不变。' }
    ]
  },
  {
    id: 3, title: '图书馆', img: j3,
    lines: [
      { type: 'narration', text: '老人把你带到了白银城的图书馆。' },
      { type: 'narration', text: '这是一座古老而庄严的建筑，里面收藏着这座城市千百年来积累的所有知识。' },
      { type: 'speech', speaker: '老人', text: '「这里，藏着关于这片土地的真相。但那些知识，散落在不同的典籍里，彼此之间，似乎毫无关联。」' },
      { type: 'speech', speaker: '老人', text: '「有人说，只有真正理解它们之间联系的人，才能看懂。」' },
      { type: 'narration', text: '你坐在烛火下，翻开一本本泛黄的书卷。' },
      { type: 'narration', text: '历史、天文、数学、机械、神秘学……这些看似毫不相干的领域，在你脑海中，开始浮现出某种隐秘的联系。' },
      { type: 'narration', text: '你发现，它们都在用不同的语言，描述着同一个东西。' },
      { type: 'quiz', quiz: 'q2' },
      { type: 'narration', text: '你拼出了那个隐藏在所有知识背后的、统一的真相。' },
      { type: 'emphasis', text: '——这个世界的一切，无论是光、是黑暗、是生命，还是你脑中的那些知识，都源自同一个源头。' }
    ]
  },
  {
    id: 4, title: '历史回响 · 神弃之地', img: d8,
    lines: [
      { type: 'narration', text: '深夜，你再次被灰雾带到了源堡。' },
      { type: 'narration', text: '愚者站在历史之镜前，身影在灰雾中若隐若现。' },
      { type: 'speech', speaker: '愚者', text: '「你想知道，神弃之地，为何被遗弃吗？」' },
      { type: 'speech', speaker: '愚者', text: '「答案，在很久很久以前。」' },
      { type: 'narration', text: '镜面泛起涟漪。' },
      { type: 'narration', text: '你坠入其中，回到了远古。', img: j4 },
      { type: 'narration', text: '你看到了一场惊心动魄的大战——诸神与某种不可名状的存在，在这片土地上激战。天空裂开，大地崩碎，光明被剥离。' },
      { type: 'narration', text: '你看到，这片土地，正是在那场战争中，失去了它的「光」。' },
      { type: 'narration', text: '而这场远古的大战，正是壁画上描绘的那次——外神的第一次降临。' },
      { type: 'narration', text: '你必须从这些被时间扭曲的、混乱的历史片段中，还原出真相。' },
      { type: 'quiz', quiz: 'q3' },
      { type: 'narration', text: '你还原了那段被扭曲的历史。' },
      { type: 'narration', text: '神弃之地，不是被「神」遗弃的。' },
      { type: 'emphasis', text: '它是被外神的降临，永久地夺走了光。' }
    ]
  },
  {
    id: 5, title: '深渊', img: j5,
    lines: [
      { type: 'narration', text: '带着真相，你继续深入。' },
      { type: 'narration', text: '在神弃之地的最深处，你发现了一条深渊。' },
      { type: 'narration', text: '它向下延伸，深不见底，仿佛通向世界的尽头。' },
      { type: 'narration', text: '你站在深渊边缘，向下望去。' },
      { type: 'narration', text: '那黑暗，仿佛在凝视着你。' },
      { type: 'narration', text: '你意识到，这深渊，就像你曾经研究过的那些不可解的问题——你越是想穷尽它，它就越是深不见底。' },
      { type: 'narration', text: '但你知道，有些东西，不是靠「算到底」能解决的。' },
      { type: 'narration', text: '它需要的是，理解。' },
      { type: 'quiz', quiz: 'q4' },
      { type: 'narration', text: '你理解了深渊的本质。' },
      { type: 'narration', text: '它不是一个「可以走到底」的地方。它本身，就是一种「无穷」。' },
      { type: 'narration', text: '而理解了这一点，你反而，不再恐惧它。' }
    ]
  },
  {
    id: 6, title: '终极真相', img: j6,
    lines: [
      { type: 'narration', text: '你终于来到了深渊之底。' },
      { type: 'narration', text: '这里，是神弃之地的核心，是那场远古大战的中心，也是——源质之地。' },
      { type: 'narration', text: '在这里，你看到了真相的全貌：' },
      { type: 'narration', text: '外神，是一种超越世界规则的存在。它们降临，是为了吞噬这个世界的「源质」——一切力量的根源。' },
      { type: 'narration', text: '远古时代，诸神曾拼尽全力，将它们封印。' },
      { type: 'narration', text: '但封印，正在松动。' },
      { type: 'narration', text: '而这一次，没有了远古的诸神。' },
      { type: 'narration', text: '唯一的希望，是一个能理解世界本质的人——一个能跨越所有学科的边界，看透统一真相的人。' },
      { type: 'emphasis', text: '你，就是那个人。' },
      { type: 'narration', text: '可要真正对抗外神，你必须走到序列的尽头——' },
      { type: 'emphasis', text: '成为神明。' }
    ]
  },
  {
    id: 7, title: '前夜', img: j6,
    lines: [
      { type: 'narration', text: '愚者的身影，不知何时，出现在你身后。' },
      { type: 'speech', speaker: '愚者', text: '「你看到了。这就是真相。」' },
      { type: 'speech', speaker: '愚者', text: '「封印在松动，外神即将归来。留给这个世界的时间，不多了。」' },
      { type: 'narration', text: '他看向你，灰雾中的面容依旧模糊，但声音里，第一次带上了一丝沉重：' },
      { type: 'speech', speaker: '愚者', text: '「想要拯救世界，你必须在末日来临前，走到序列的尽头。」' },
      { type: 'speech', speaker: '愚者', text: '「而这一步，只能靠你自己。」' },
      { type: 'narration', text: '你闭上眼，感到体内的力量，正在向着更高的层次攀升。' },
      { type: 'narration', text: '序列 2，序列 1——天使的领域。' },
      { type: 'emphasis', text: '末日的前夜，已经降临。' },
      { type: 'narration', text: '天使的领域近在咫尺，却需要一场仪式来完成最后的跨越。' },
      { type: 'emphasis', text: '——前往源堡「仪式室」，完成序列 3 → 1 的晋升仪式。' },
      { type: 'narration', text: '而远方的天际，一道漆黑的裂缝，正缓缓地、不可阻挡地，裂开。' }
    ]
  }
]

export const chapter7Quizzes = {
  q1: {
    learn: {
      type: 'choice', subject: '本质辨析 · 极限/特征值',
      question: '在无光的黑暗中，光依然是光——无论环境如何变化，其本质不变。下列哪项最接近「矩阵特征值」的含义？',
      options: [
        { key: 'A', text: '矩阵在某个方向上只被伸缩、方向不变的伸缩因子' },
        { key: 'B', text: '矩阵的行数' },
        { key: 'C', text: '矩阵中最大的元素' },
        { key: 'D', text: '矩阵的行列式' }
      ],
      answer: 'A', score: 20,
      explain: '特征值刻画线性变换在特征向量方向上不变的伸缩因子，是「不变量」的核心。'
    },
    fun: {
      type: 'choice', subject: '机关破解',
      question: '白银城每盏灯都需让光照覆盖最多角落。下列哪种摆放，能让光照覆盖最大化？',
      options: [
        { key: 'A', text: '让每盏灯的光圈彼此错开、覆盖到不同的黑暗角落' },
        { key: 'B', text: '把所有灯堆在同一个角落' },
        { key: 'C', text: '只点亮一盏灯' },
        { key: 'D', text: '让所有灯光圈完全重叠' }
      ],
      answer: 'A', score: 50,
      explain: '灯盏错开、覆盖互补，光明覆盖范围最大。老人颔首。'
    }
  },
  q2: {
    learn: {
      type: 'order', subject: '跨学科统一',
      question: '多部典籍用不同语言描述同一源头。请按「从表象现象到统一本质」的认知顺序排列这些学科。',
      options: [
        { key: 'A', text: '历史：记录世界发生了什么' },
        { key: 'B', text: '天文：观察天体的运行' },
        { key: 'C', text: '数学：抽象出背后的规律' },
        { key: 'D', text: '神秘学：指向万物同源的真相' }
      ],
      answer: ['A', 'B', 'C', 'D'], score: 30,
      explain: '历史记录现象 → 天文观察运行 → 数学抽象规律 → 神秘学指向同源真相。'
    },
    fun: {
      type: 'choice', subject: '符号对应',
      question: '各典籍的符号都指向同一概念。下列哪组符号的对应，能拼出「万物同源」的真相？',
      options: [
        { key: 'A', text: '把各典籍中指向「源头」的符号一一对应相连' },
        { key: 'B', text: '把各典籍中互不相关的符号随意相连' },
        { key: 'C', text: '只连线历史典籍里的符号' },
        { key: 'D', text: '把同一典籍内的符号相连' }
      ],
      answer: 'A', score: 50,
      explain: '不同典籍中指向「源头」的符号对应连线，统一真相显现——万物同源。'
    }
  },
  q3: {
    learn: {
      type: 'multi', subject: '还原型 · 回溯算法/拓扑排序',
      question: '历史片段被时间扭曲、顺序错乱，需还原真相。请完成三步推导。',
      score: 300,
      steps: [
        {
          type: 'choice',
          question: '第 1 步：历史片段顺序错乱，要还原先后关系，最适合的方法是？',
          options: [
            { key: 'A', text: '拓扑排序（按依赖关系排序）' },
            { key: 'B', text: '随机排列' },
            { key: 'C', text: '打乱顺序' }
          ],
          answer: 'A', explain: '拓扑排序用于按依赖关系还原事件的先后顺序。'
        },
        {
          type: 'choice',
          question: '第 2 步：还原过程中遇到死路，应如何处理？',
          options: [
            { key: 'A', text: '回溯到上一步，尝试其他分支' },
            { key: 'B', text: '继续向前硬走' },
            { key: 'C', text: '直接放弃' }
          ],
          answer: 'A', explain: '回溯算法在遇到死路时回退并尝试其他可能。'
        },
        {
          type: 'choice',
          question: '第 3 步：还原出的真相是？',
          options: [
            { key: 'A', text: '神弃之地是被外神降临永久夺走了光' },
            { key: 'B', text: '神弃之地是被神明遗弃' },
            { key: 'C', text: '神弃之地本就没有光' }
          ],
          answer: 'A', explain: '真相：外神降临，永久夺走了这片土地的光。'
        }
      ],
      explain: '拓扑排序 → 回溯 → 真相：外神降临夺走了光。'
    },
    fun: {
      type: 'order', subject: '时序还原',
      question: '远古大战的历史片段被时间扭曲、顺序错乱。请还原正确顺序。',
      options: [
        { key: 'B', text: '诸神与外神激战' },
        { key: 'A', text: '外神第一次降临，天空裂开' },
        { key: 'D', text: '光明被剥离，土地永久失去光' },
        { key: 'C', text: '诸神勉强封印外神' }
      ],
      answer: ['A', 'B', 'C', 'D'], score: 300,
      explain: '外神降临 → 诸神激战 → 封印外神 → 光明被夺，神弃之地失去光。'
    }
  },
  q4: {
    learn: {
      type: 'fill', subject: '本质理解 · 递归/NP',
      question: '汉诺塔问题：把 n 个圆盘从 A 柱移到 C 柱，最少需要 2ⁿ − 1 步。当 n = 3 时，最少需要多少步？（填数字）',
      answer: '7', score: 50,
      explain: '2³ − 1 = 7。递归问题的代价随规模指数增长，正如深渊无穷无尽。'
    },
    fun: {
      type: 'choice', subject: '机关破解',
      question: '你在深渊中不断下探，却永无尽头。此刻，正确的做法是？',
      options: [
        { key: 'A', text: '停止无谓的下探，理解深渊即「无穷」的本质' },
        { key: 'B', text: '继续向下，直到走到尽头' },
        { key: 'C', text: '跳下深渊' },
        { key: 'D', text: '沿原路返回并放弃' }
      ],
      answer: 'A', score: 50,
      explain: '理解「无穷」本质，恐惧消散。深渊不需要被穷尽，而需要被理解。'
    }
  },
  q5: {
    learn: {
      type: 'multi', subject: '序列 2/1 晋升考核 · 综合证明',
      question: '晋升天使的考核：综合本章本质洞察（不变量 + 跨学科统一 + 无穷/不可解）。',
      score: 500,
      steps: [
        {
          type: 'choice',
          question: '第 1 步（不变量）：在纷繁变化中寻找不变本质，最应抓住的是？',
          options: [
            { key: 'A', text: '特征值与不变量（变化中不变的东西）' },
            { key: 'B', text: '随机噪声' },
            { key: 'C', text: '表面现象' }
          ],
          answer: 'A', explain: '变化中不变的「不变量」才是本质所在。'
        },
        {
          type: 'choice',
          question: '第 2 步（跨学科统一）：不同领域的知识指向同一真相，应如何理解？',
          options: [
            { key: 'A', text: '它们是同一本质的不同表述' },
            { key: 'B', text: '它们彼此无关' },
            { key: 'C', text: '只能相信其中一种' }
          ],
          answer: 'A', explain: '跨学科统一：不同语言描述同一本质。'
        },
        {
          type: 'choice',
          question: '第 3 步（无穷/不可解）：面对「深渊」般的不可解问题，正确的态度是？',
          options: [
            { key: 'A', text: '理解其本质，而非穷尽计算' },
            { key: 'B', text: '无限计算下去' },
            { key: 'C', text: '放弃' }
          ],
          answer: 'A', explain: '理解本质优于穷尽计算，这是对「无穷」的洞察。'
        }
      ],
      explain: '不变量 → 统一本质 → 理解无穷，跨学科综合证明。'
    },
    fun: {
      type: 'multi', subject: '天使晋升仪式',
      question: '源质之地，多重符阵、灰雾、魔药三要素。按正确顺序完成三步仪式。',
      score: 500,
      steps: [
        {
          type: 'choice', question: '第 1 步：应先？',
          options: [
            { key: 'A', text: '依次点亮多重符阵' },
            { key: 'B', text: '饮下魔药' },
            { key: 'C', text: '引灰雾入体' }
          ],
          answer: 'A', explain: '先点亮符阵，仪式方能启动。'
        },
        {
          type: 'choice', question: '第 2 步：接下来应？',
          options: [
            { key: 'A', text: '引灰雾入体' },
            { key: 'B', text: '熄灭符阵' },
            { key: 'C', text: '倒掉魔药' }
          ],
          answer: 'A', explain: '点亮符阵后引灰雾入体。'
        },
        {
          type: 'choice', question: '第 3 步：最后应？',
          options: [
            { key: 'A', text: '饮下魔药' },
            { key: 'B', text: '离开源质之地' },
            { key: 'C', text: '散去灰雾' }
          ],
          answer: 'A', explain: '饮下魔药，踏入天使领域。'
        }
      ],
      explain: '正确顺序：点亮符阵 → 引灰雾入体 → 饮下魔药。'
    }
  }
}

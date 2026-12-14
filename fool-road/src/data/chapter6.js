// 第六章·登神（序列 4→3 ｜ 费内波特 + 南大陆 ｜ 数理统计 + 概率 + 图论）
// 剧情依据《章节细分/第六章·登神.md》；题目依据《第六章开发文档.md》6-1~6-5 与《第六章娱乐题目生成文档.md》
import i1 from '../assets/chapter6/第六章I1费内波特首都.png'
import i2 from '../assets/chapter6/第六章I2商品交易所.png'
import i3 from '../assets/chapter6/第六章I3保险社.png'
import i4 from '../assets/chapter6/第六章I4海关码头.png'
import i5 from '../assets/chapter6/第六章I5南大陆殖民港.png'
import i6 from '../assets/chapter6/第六章I6雨林.png'
import i7 from '../assets/chapter6/第六章I7古代遗迹.png'

export const chapter6Scenes = [
  {
    id: 1, title: '黄金与交易', img: i1,
    lines: [
      { type: 'narration', text: '战争的风暴席卷北方，你却在风暴来临前，南下来到了费内波特王国。' },
      { type: 'narration', text: '这里远离硝烟，是大陆上最富庶的贸易之国。黄金、丝绸、香料、奴隶……无数财富在这里汇集、流转、增殖。' },
      { type: 'narration', text: '但你的情报显示：费内波特的财富，正以一种不正常的速度流向某个方向。' },
      { type: 'narration', text: '那些本该用于贸易的黄金，被源源不断地抽走，汇入一个你追查已久的目标——那个与「外神」有关的秘密组织。' },
      { type: 'emphasis', text: '你走进首都的大市场，决定从最基础的地方查起：钱。' }
    ]
  },
  {
    id: 2, title: '交易所', img: i2,
    lines: [
      { type: 'narration', text: '交易所里人声鼎沸，报价声此起彼伏。大宗商品的价格在屏幕上跳动，商人们红着眼，买进卖出。' },
      { type: 'narration', text: '你混在人群中，观察着这场金钱的游戏。' },
      { type: 'narration', text: '很快，你注意到一些不寻常的交易——某些商品的定价，明显偏离了它的真实价值。有人在用极低的价格收购，再用极高的价格卖出，套取暴利。' },
      { type: 'narration', text: '而这套暴利，正源源不断地流向同一个方向。' },
      { type: 'narration', text: '你盯着那些跳动的数字，脑海中浮现出关于期望与价值的知识。' },
      { type: 'quiz', quiz: 'q1' },
      { type: 'narration', text: '你算出了那些商品背后被隐藏的真实价值。' },
      { type: 'narration', text: '顺着这笔黑钱，你追到了下一个目标——保险社。' }
    ]
  },
  {
    id: 3, title: '保险与风险', img: i3,
    lines: [
      { type: 'narration', text: '这是一间不起眼的商号，却掌控着整座城市的海运保险。' },
      { type: 'narration', text: '船主们在这里投保，为每一次出海缴纳保费。一旦船只遇难，保险社赔付。' },
      { type: 'narration', text: '但最近，保险社的「保费」变得极不合理——有的船保费高得离谱，有的却低得反常。' },
      { type: 'narration', text: '你翻看着那些保险单据，脑海中浮现出关于风险与分布的知识。保费的定价，本应基于风险的概率与损失的大小。' },
      { type: 'narration', text: '而这里，似乎有人故意算错了账。' },
      { type: 'quiz', quiz: 'q2' },
      { type: 'narration', text: '你算出了正确的风险定价。' },
      { type: 'narration', text: '那些被「算错」的保费，恰好掩盖了一件事——某些船只，被「故意」送进了最危险的海域。' },
      { type: 'emphasis', text: '而那些失踪的船只，和失踪的货物，正是流向那个秘密组织的祭品。' }
    ]
  },
  {
    id: 4, title: '海关', img: i4,
    lines: [
      { type: 'narration', text: '你顺着货物线索，来到了海关。' },
      { type: 'narration', text: '这里每天有数以万计的货物进出。海关的检查官们，只能抽查其中的一小部分。' },
      { type: 'narration', text: '你发现，那个秘密组织正是利用了这一点——他们把违禁品混在普通货物里，赌海关不会抽到。' },
      { type: 'narration', text: '你站在码头上，看着堆积如山的货箱，脑海中浮现出关于抽样的知识。' },
      { type: 'narration', text: '要如何抽样，才能最大概率地，揪出那些藏起来的违禁品？' },
      { type: 'quiz', quiz: 'q3' },
      { type: 'narration', text: '你设计了一套更合理的抽样方案。' },
      { type: 'narration', text: '很快，海关在一个不起眼的货箱里，查获了那些「货物」——那是一批来自北方的、沾着血与硝烟的武器。' },
      { type: 'narration', text: '它们的目的地，不是某个战场。' },
      { type: 'emphasis', text: '而是——南大陆。' }
    ]
  },
  {
    id: 5, title: '南大陆', img: i5,
    lines: [
      { type: 'narration', text: '你跟着那批武器的踪迹，横渡重洋，来到了南大陆。' },
      { type: 'narration', text: '这是一片陌生而蛮荒的土地。殖民者的港口建在海岸边，再往里，就是无边无际的雨林。' },
      { type: 'narration', text: '你的线索，断在了雨林深处。' },
      { type: 'narration', text: '没有人愿意深入那片丛林——那里有猛兽、有毒瘴、有原住民的诅咒，还有那些殖民者至今没能活着回来的地方。' },
      { type: 'narration', text: '但你没有选择。' },
      { type: 'narration', text: '你整理好行装，一头扎进了那片绿色的海洋。', img: i6 },
      { type: 'narration', text: '雨林里没有路。你只能在藤蔓与巨树之间，自己开辟方向。每走一步，都要判断：哪条路能通向目的地，哪条路是死路。' },
      { type: 'quiz', quiz: 'q4' },
      { type: 'narration', text: '你在雨林中找到了一条隐秘的路径。' },
      { type: 'narration', text: '顺着它，你来到了一座掩埋在丛林深处的古代遗迹。' }
    ]
  },
  {
    id: 6, title: '遗迹与真相', img: i7,
    lines: [
      { type: 'narration', text: '这座遗迹，比殖民者的历史古老得多。' },
      { type: 'narration', text: '巨大的石柱、残缺的壁画、某种早已失传的文明痕迹……你举着火把，一步步深入其中。' },
      { type: 'narration', text: '在遗迹的最深处，你看到了一幅壁画。' },
      { type: 'narration', text: '壁画上，描绘着一个惊人的场景——天空裂开，某种不可名状的存在，降临人间。' },
      { type: 'narration', text: '而在壁画的角落里，你看到了一个熟悉的符号。' },
      { type: 'emphasis', text: '那是你在这个世界，第一次见到——来自你原来世界的文字。' },
      { type: 'narration', text: '你站在那里，浑身冰凉。' },
      { type: 'narration', text: '原来，外神的入侵，早在远古，就已经发生过一次。' },
      { type: 'narration', text: '而这个世界的文明，曾经因此，毁灭过一次。' },
      { type: 'emphasis', text: '如今，历史正在重演。' }
    ]
  },
  {
    id: 7, title: '登神', img: i7,
    lines: [
      { type: 'narration', text: '你站在壁画前，久久无言。' },
      { type: 'narration', text: '体内的魔药，在这一刻，疯狂地躁动起来。' },
      { type: 'narration', text: '序列 4，半神。这是从凡人到神明的门槛，是无数非凡者终其一生也无法跨越的鸿沟。' },
      { type: 'narration', text: '而此刻，这道门槛，就横在你面前。' },
      { type: 'narration', text: '壁画上，那不可名状的存在，仿佛正透过时光凝视着你。' },
      { type: 'narration', text: '你深吸一口气，闭上眼。' },
      { type: 'emphasis', text: '要么，跨过去。要么，被黑暗吞没。' },
      { type: 'narration', text: '半神的门槛，需要一场正式的仪式才能真正跨越。' },
      { type: 'emphasis', text: '——前往源堡「仪式室」，完成序列 4 → 3 的晋升仪式。' },
      { type: 'narration', text: '但你的心头却隐隐不安——成为半神，或许意味着要失去什么。' },
      { type: 'narration', text: '壁画上那行来自你原来世界的文字，此刻清晰地浮现在你眼前：' },
      { type: 'speech', speaker: '壁画', text: '「当天空再次裂开，无人能幸免。」' }
    ]
  }
]

export const chapter6Quizzes = {
  q1: {
    learn: {
      type: 'choice', subject: '数理统计 · 期望与估价',
      question: '交易所里某封印物估价：0.6 的概率值 120 镑、0.3 的概率值 60 镑、0.1 的概率值 0 镑。它的期望价值是多少镑？',
      options: [
        { key: 'A', text: '90 镑' },
        { key: 'B', text: '72 镑' },
        { key: 'C', text: '100 镑' },
        { key: 'D', text: '60 镑' }
      ],
      answer: 'A', score: 20,
      explain: 'E = 0.6×120 + 0.3×60 + 0.1×0 = 72 + 18 = 90 镑。72 只算了最可能的那一项，漏掉了其余概率分支。'
    },
    fun: {
      type: 'choice', subject: '线索推理',
      question: '交易所报价牌上多件商品价格跳动，其中一件被极低价收购、极高价卖出。哪件商品的定价偏离了真实价值？',
      options: [
        { key: 'A', text: '定价与真实价值一致的那件' },
        { key: 'B', text: '被低买高卖、套取暴利的那件' },
        { key: 'C', text: '无人问津的那件' },
        { key: 'D', text: '价格平稳的那件' }
      ],
      answer: 'B', score: 20,
      explain: '低买高卖、偏离真实价值的商品，暴利正流向秘密组织。'
    }
  },
  q2: {
    learn: {
      type: 'fill', subject: '概率论 · 方差/分布',
      question: '某封印物的价格 X 取 1、2、3 镑，对应概率 0.2、0.5、0.3。它的方差是多少？（填小数）',
      answer: '0.49', score: 50,
      explain: 'E(X) = 1×0.2 + 2×0.5 + 3×0.3 = 2.1；E(X²) = 1×0.2 + 4×0.5 + 9×0.3 = 4.9；D(X) = 4.9 − 2.1² = 0.49。'
    },
    fun: {
      type: 'fill', subject: '机关破解',
      question: '海运保险：某航线船只遇难概率为 5%，一旦遇难损失 1000 金。按「风险概率 × 损失」计算，应收取的保费是多少金？（填数字）',
      answer: '50', score: 50,
      explain: '保费 = 5% × 1000 = 50 金。'
    }
  },
  q3: {
    learn: {
      type: 'choice', subject: '数理统计 · 抽样检验',
      question: '一批货物的真实次品率为 5%。随机抽检 20 件，至少发现 1 件次品的概率最接近？',
      options: [
        { key: 'A', text: '64%' },
        { key: 'B', text: '36%' },
        { key: 'C', text: '5%' },
        { key: 'D', text: '95%' }
      ],
      answer: 'A', score: 20,
      explain: '对立事件：20 件全合格的概率 0.95²⁰ ≈ 0.358，故至少 1 件次品 ≈ 1 − 0.358 = 64.2%。36% 恰好是「一件都没抽到」的概率，不要混淆。'
    },
    fun: {
      type: 'choice', subject: '情境选择',
      question: '海关码头货箱堆积如山，只能抽检一小部分。哪一箱最可能藏有违禁品（北方武器）？',
      options: [
        { key: 'A', text: '报关单上目的地模糊、重量异常的那箱' },
        { key: 'B', text: '贴着正常农产品标签的那箱' },
        { key: 'C', text: '已经开箱检查过的空箱' },
        { key: 'D', text: '最外面的空箱' }
      ],
      answer: 'A', score: 20,
      explain: '目的地模糊、重量异常的货箱最可疑，抽中后查出北方武器。'
    }
  },
  q4: {
    learn: {
      type: 'order', subject: '图论 · 遍历/最短路',
      question: '雨林中有 S（殖民港）、A、B、C、D（遗迹）五个节点，边权为耗时：S—A 2、S—B 5、A—B 1、A—C 7、B—C 3、B—D 8、C—D 2。用 Dijkstra 算法，各节点被「最终确定」的先后顺序是（依次点击）：',
      options: [
        { key: 'a', text: '节点 C' },
        { key: 'b', text: '节点 S' },
        { key: 'c', text: '节点 D' },
        { key: 'd', text: '节点 A' },
        { key: 'e', text: '节点 B' }
      ],
      answer: ['b', 'd', 'e', 'a', 'c'], score: 50,
      explain: '松弛后距离：S=0，A=2，B=min(5, 2+1)=3，C=min(2+7, 3+3)=6，D=min(3+8, 6+2)=8。Dijkstra 按距离从小到大最终确定：S → A → B → C → D。'
    },
    fun: {
      type: 'order', subject: '路径规划',
      question: '雨林无路可循，请按正确的探索顺序走出迷宫、抵达古代遗迹。',
      options: [
        { key: 'C', text: '沿隐秘路径前行' },
        { key: 'A', text: '从殖民港进入雨林' },
        { key: 'D', text: '抵达古代遗迹' },
        { key: 'B', text: '避开死路继续探索' }
      ],
      answer: ['A', 'B', 'C', 'D'], score: 30,
      explain: '进入雨林 → 避开死路 → 沿隐秘路径 → 抵达古代遗迹。'
    }
  },
  q5: {
    learn: {
      type: 'multi', subject: '序列 4 半神晋升 · 综合',
      question: '晋升序列 4 半神的考核：综合运用本章所学（数理统计 + 概率 + 图论）。',
      score: 500,
      steps: [
        {
          type: 'choice',
          question: '第 1 步（期望）：若 X 以 0.4、0.6 的概率取 10 与 20，E(X) 等于？',
          options: [
            { key: 'A', text: '16' },
            { key: 'B', text: '15' },
            { key: 'C', text: '20' },
            { key: 'D', text: '14' }
          ],
          answer: 'A', explain: 'E(X) = 0.4×10 + 0.6×20 = 4 + 12 = 16。'
        },
        {
          type: 'choice',
          question: '第 2 步（方差）：同一 X，D(X) 等于？',
          options: [
            { key: 'A', text: '24' },
            { key: 'B', text: '16' },
            { key: 'C', text: '20' },
            { key: 'D', text: '36' }
          ],
          answer: 'A', explain: 'E(X²) = 0.4×100 + 0.6×400 = 280，D(X) = 280 − 16² = 24。'
        },
        {
          type: 'choice',
          question: '第 3 步（图论）：下列哪种图不能直接使用 Dijkstra 算法？',
          options: [
            { key: 'A', text: '含负权边的图' },
            { key: 'B', text: '有环图' },
            { key: 'C', text: '无向图' },
            { key: 'D', text: '稠密图' }
          ],
          answer: 'A', explain: 'Dijkstra 依赖「已确定节点的距离不会再变小」，负权边会破坏这一前提，应改用 Bellman-Ford 等算法。'
        }
      ],
      explain: '期望（加权平均）→ 方差（E(X²) − E(X)²）→ 最短路（非负权前提）。'
    },
    fun: {
      type: 'multi', subject: '半神晋升仪式',
      question: '遗迹深处有壁画、符阵、魔药。按正确顺序完成三步仪式。',
      score: 500,
      steps: [
        {
          type: 'choice', question: '第 1 步：应先？',
          options: [
            { key: 'A', text: '解读壁画线索' },
            { key: 'B', text: '饮下魔药' },
            { key: 'C', text: '点亮符阵' }
          ],
          answer: 'A', explain: '先解读壁画线索，仪式方能启动。'
        },
        {
          type: 'choice', question: '第 2 步：接下来应？',
          options: [
            { key: 'A', text: '点亮符阵' },
            { key: 'B', text: '擦掉壁画' },
            { key: 'C', text: '倒掉魔药' }
          ],
          answer: 'A', explain: '解读壁画后点亮符阵。'
        },
        {
          type: 'choice', question: '第 3 步：最后应？',
          options: [
            { key: 'A', text: '饮下魔药' },
            { key: 'B', text: '离开遗迹' },
            { key: 'C', text: '熄灭符阵' }
          ],
          answer: 'A', explain: '饮下魔药，半神晋升成功。'
        }
      ],
      explain: '正确顺序：解读壁画 → 点亮符阵 → 饮下魔药。'
    }
  }
}

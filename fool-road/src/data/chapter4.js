// 第四章·归返（序列 6→5 ｜ 因蒂斯 ｜ 组成原理 + 算法 + 傅里叶）
// 剧情依据《章节细分/第四章·归返.md》；题目依据《第四章开发文档.md》4-1~4-5 与《第四章娱乐题目生成文档.md》
import f1 from '../assets/chapter4/第四章F1特里尔.png'
import f2 from '../assets/chapter4/第四章F2蒸汽机总厂.png'
import f3 from '../assets/chapter4/第四章F3电报局.png'
import f4 from '../assets/chapter4/第四章F4罗塞尔纪念柱.png'
import f5 from '../assets/chapter4/第四章F5大歌剧院.png'
import f6 from '../assets/chapter4/第四章F6地下实验室.png'

export const chapter4Scenes = [
  {
    id: 1,
    title: '抵达因蒂斯',
    img: f1,
    lines: [
      { type: 'narration', text: '离开苏尼亚海后，你循着海上追查到的线索，一路向西，来到了因蒂斯共和国。' },
      { type: 'narration', text: '这是与鲁恩截然不同的国度。' },
      { type: 'narration', text: '如果说鲁恩是保守的旧贵族，那么因蒂斯就是一个狂热的新世界。街道上，巨大的蒸汽机车呼啸而过；工厂的烟囱比鲁恩的更高、更密；空气中弥漫着机油与煤烟的气味，还有某种躁动不安的气息。' },
      { type: 'emphasis', text: '这里，是工业革命的心脏。' },
      { type: 'narration', text: '而你追查的那条线索——那些从海上秘密运往内陆的「货物」，最终都指向了这里。' },
      { type: 'emphasis', text: '首都特里尔，正等着你。' }
    ]
  },
  {
    id: 2,
    title: '工业的轰鸣',
    img: f2,
    lines: [
      { type: 'narration', text: '你来到工业区，站在一座巨大的蒸汽机总厂前。' },
      { type: 'narration', text: '这是你见过的最庞大的人造物。无数齿轮咬合，连杆往复，活塞轰鸣，蒸汽从上百个阀门中喷涌而出，整座工厂像一头钢铁巨兽，在蒸汽中吞吐。' },
      { type: 'narration', text: '你走进去，立刻被那股工业的伟力所震撼。' },
      { type: 'narration', text: '但很快，你的目光被更细微的东西吸引——那些精密运转的机械结构。' },
      { type: 'narration', text: '它们层层嵌套，环环相扣，每一个零件都在精确的位置上，完成着精确的动作。整条流水线，就像一部被精密编排的乐章。' },
      { type: 'narration', text: '你盯着它，脑海中那些关于底层原理的知识，开始与眼前的机械一一对应。' },
      { type: 'quiz', quiz: 'q1' },
      { type: 'narration', text: '你看懂了这台机器的灵魂。' },
      { type: 'narration', text: '但就在此时，你注意到一个细节——这座工厂的某些机器，正以一种不自然的方式运转着。它们超出了蒸汽机应有的效率，仿佛有某种不属于机械的力量，在暗中驱动。' }
    ]
  },
  {
    id: 3,
    title: '电报与密文',
    img: f3,
    lines: [
      { type: 'narration', text: '你潜入工厂深处，找到了一间不起眼的电报局。' },
      { type: 'narration', text: '这里日夜不停地收发着电报。长长的纸带上，打满了密密麻麻的点和划。' },
      { type: 'narration', text: '你截获了一份刚刚送出的电报。' },
      { type: 'narration', text: '那上面不是普通的商业往来，而是一串加密的密文。' },
      { type: 'narration', text: '你看着那些点与划，脑海中浮现出编码与解码的知识——摩尔斯码、进制、编码规则……这些在现代计算机里再熟悉不过的东西，此刻竟成了破译阴谋的关键。' },
      { type: 'quiz', quiz: 'q2' },
      { type: 'narration', text: '你破译了密文。' },
      { type: 'narration', text: '电文的内容让你浑身发冷——那些从海上运来的「货物」，是人。而他们被送进这座工厂，进行着某种你无法想象的「加工」。' },
      { type: 'emphasis', text: '工业革命的繁荣之下，藏着一条吃人的流水线。' }
    ]
  },
  {
    id: 4,
    title: '罗塞尔的遗产',
    img: f4,
    lines: [
      { type: 'narration', text: '为了追查这条线索，你开始调查这座城市真正的掌控者——罗塞尔大帝的遗产。' },
      { type: 'narration', text: '罗塞尔·古斯塔夫，因蒂斯历史上最传奇的皇帝。据说，正是他一手推动了工业革命，带来了蒸汽机、铁路、电报……以及一套全新的社会秩序。' },
      { type: 'narration', text: '但你在调查中发现了一个惊人的秘密——' },
      { type: 'narration', text: '罗塞尔留下的那些「发明」、那些「知识」，有很多，根本不属于这个时代。' },
      { type: 'narration', text: '就像……它们来自另一个世界。' },
      { type: 'narration', text: '你站在罗塞尔纪念柱前，看着这位传奇皇帝的雕像，心中涌起一种奇异的感觉。' },
      { type: 'narration', text: '他，会不会也是一个穿越者？' },
      { type: 'narration', text: '如果是，那么他留下的遗产，究竟是馈赠，还是……陷阱？' },
      { type: 'quiz', quiz: 'q3' },
      { type: 'narration', text: '你梳理出了罗塞尔遗产的脉络。' },
      { type: 'narration', text: '这条线索，把你引向了他生前最后的、也是最隐秘的遗产——一座位于城市地下的实验室。' }
    ]
  },
  {
    id: 5,
    title: '歌剧院之声',
    img: f5,
    lines: [
      { type: 'narration', text: '在进入地下实验室之前，你得到了一条意外线索：罗塞尔生前，曾频繁出入这座城市的大歌剧院。' },
      { type: 'narration', text: '你来到歌剧院，在空无一人的大厅里，听着一场无人演奏的音乐。' },
      { type: 'narration', text: '那是一段诡异的旋律，从舞台深处幽幽传来，在穹顶下回荡。' },
      { type: 'narration', text: '你闭上眼，仔细聆听。' },
      { type: 'narration', text: '那段旋律，似乎由无数不同的声音叠加而成——高音、低音、泛音……它们彼此交织，构成一个复杂的整体。' },
      { type: 'narration', text: '而你脑海中，那些关于级数、关于频率、关于谐波分解的知识，忽然找到了用武之地。' },
      { type: 'quiz', quiz: 'q4' },
      { type: 'narration', text: '你从旋律中解析出了隐藏的信息。' },
      { type: 'narration', text: '那是一串坐标——罗塞尔地下实验室的真正入口。' }
    ]
  },
  {
    id: 6,
    title: '地下实验室',
    img: f6,
    lines: [
      { type: 'narration', text: '你按照坐标，找到了那个隐藏在地下的实验室。' },
      { type: 'narration', text: '这里已经废弃了很久，但那些精密的仪器、密布的管线、成堆的手稿，依然诉说着它曾经的辉煌。' },
      { type: 'narration', text: '你在手稿中，看到了罗塞尔大帝的亲笔——' },
      { type: 'speech', speaker: '罗塞尔手稿', text: '「我从另一个世界而来，带着不属于这里的力量。」' },
      { type: 'speech', speaker: '罗塞尔手稿', text: '「我原以为，知识能改变这个世界。」' },
      { type: 'speech', speaker: '罗塞尔手稿', text: '「但我错了。知识，同样能毁灭它。」' },
      { type: 'narration', text: '你放下手稿，心中翻涌着复杂的情绪。' },
      { type: 'narration', text: '罗塞尔，和你一样，是个穿越者。' },
      { type: 'narration', text: '他试图用知识改造世界，最终却陷入了疯狂。' },
      { type: 'narration', text: '而你，会不会走上和他相同的路？' },
      { type: 'narration', text: '你压下魔药的躁动——晋升的仪式，尚未完成。' },
      { type: 'emphasis', text: '——前往源堡「仪式室」，完成序列 6 → 5 的晋升仪式。' },
      { type: 'narration', text: '但罗塞尔手稿上最后那句话，却像一根刺，深深扎进了你的心里：' },
      { type: 'speech', speaker: '罗塞尔手稿', text: '「不要重蹈我的覆辙。」' }
    ]
  }
]

// 题目集（learn=学习模式，fun=娱乐模式）
export const chapter4Quizzes = {
  q1: {
    learn: {
      type: 'choice',
      subject: '组成原理 · 流水线',
      question: '总厂的传送带分 5 道工序，每道工序耗时 1 个时间单位。按流水线方式加工 100 个零件，从第一个零件进入到最后一个完成，共需多少个时间单位？',
      options: [
        { key: 'A', text: '104' },
        { key: 'B', text: '100' },
        { key: 'C', text: '105' },
        { key: 'D', text: '500' }
      ],
      answer: 'A',
      score: 20,
      explain: '流水线总时间 = 装满流水线的 k 拍 + 之后每拍产出一个，共 k + (n − 1) = 5 + 99 = 104。若逐件串行加工则需 5×100 = 500。'
    },
    fun: {
      type: 'choice',
      subject: '线索推理',
      question: '总厂内多台蒸汽机轰鸣，其中一台效率远超正常。哪一台才是「被暗中力量驱动」的异常机器？',
      options: [
        { key: 'A', text: '转速平稳、蒸汽量正常的那台' },
        { key: 'B', text: '蒸汽量远超负荷、转速异常狂飙的那台' },
        { key: 'C', text: '已经停转的那台' },
        { key: 'D', text: '与普通机器无异的那台' }
      ],
      answer: 'B',
      score: 20,
      explain: '效率远超正常、蒸汽异常的那台，背后有非机械的力量在驱动。'
    }
  },
  q2: {
    learn: {
      type: 'choice',
      subject: '组成原理 · 编码',
      question: '截获的电报只用点（·）和划（−）两种符号，码长限定为 1 到 4 位。这种编码最多能表示多少个不同码字？',
      options: [
        { key: 'A', text: '30 个' },
        { key: 'B', text: '16 个' },
        { key: 'C', text: '32 个' },
        { key: 'D', text: '8 个' }
      ],
      answer: 'A',
      score: 20,
      explain: '长度为 i 的码字有 2ⁱ 个，故总数 = 2 + 4 + 8 + 16 = 30。32 是 5 位码字的总数（2⁵），不能把「最多 4 位」当成「恰好 4 位」。'
    },
    fun: {
      type: 'choice',
      subject: '密码破解',
      question: '对照摩尔斯码表译出密文后，你发现那些从海上运来的「货物」其实是？',
      options: [
        { key: 'A', text: '普通的粮食' },
        { key: 'B', text: '人' },
        { key: 'C', text: '矿石' },
        { key: 'D', text: '香料' }
      ],
      answer: 'B',
      score: 20,
      explain: '电文揭示——「货物」是人，他们被送进工厂做某种「加工」。'
    }
  },
  q3: {
    learn: {
      type: 'order',
      subject: '算法 · 贪心',
      question: '装船时按「单位重量价值从高到低」挑选货物（价值密度贪心）。四箱货物：甲 重 4 值 6、乙 重 2 值 5、丙 重 5 值 15、丁 重 1 值 2。依次点击挑选顺序：',
      options: [
        { key: 'A', text: '甲（重 4 · 值 6）' },
        { key: 'B', text: '乙（重 2 · 值 5）' },
        { key: 'C', text: '丙（重 5 · 值 15）' },
        { key: 'D', text: '丁（重 1 · 值 2）' }
      ],
      answer: ['C', 'B', 'D', 'A'],
      score: 20,
      explain: '单位价值：丙 3 > 乙 2.5 > 丁 2 > 甲 1.5。注意价值密度贪心只给出流程顺序，并不保证 0-1 背包最优（前一题已见反例）。'
    },
    fun: {
      type: 'order',
      subject: '时序还原',
      question: '罗塞尔遗产的线索卡顺序错乱，请按时间与逻辑脉络还原，梳理出遗产指向的终点。',
      options: [
        { key: 'C', text: '秘密电报网' },
        { key: 'A', text: '蒸汽机问世' },
        { key: 'D', text: '地下实验室' },
        { key: 'B', text: '铁路贯通' }
      ],
      answer: ['A', 'B', 'C', 'D'],
      score: 30,
      explain: '蒸汽机 → 铁路 → 电报 → 地下实验室，脉络最终指向地下实验室。'
    }
  },
  q4: {
    learn: {
      type: 'fill',
      subject: '高等数学 · 傅里叶',
      question: '歌剧院旋律的基频为 50 Hz，某段诡异和声混入了它的第 5 次谐波。该谐波的频率是多少 Hz？（填数字）',
      answer: '250',
      score: 50,
      explain: '第 n 次谐波频率 = n × 基频 = 5 × 50 = 250 Hz。若填 50 或 5，是把「谐波次数」误当频率。'
    },
    fun: {
      type: 'choice',
      subject: '机关破解',
      question: '你从歌剧院旋律的多声部谐波中，解析出了一串隐藏信息。它最可能指向？',
      options: [
        { key: 'A', text: '罗塞尔地下实验室的真正入口坐标' },
        { key: 'B', text: '一张普通演出节目单' },
        { key: 'C', text: '无关的广告' },
        { key: 'D', text: '一段错误的乱码' }
      ],
      answer: 'A',
      score: 50,
      explain: '隐藏坐标指向罗塞尔地下实验室的真正入口。'
    }
  },
  q5: {
    learn: {
      type: 'multi',
      subject: '序列 6 晋升考核 · 综合',
      question: '晋升序列 6 的考核：综合运用本章所学（组成原理 + 编码/算法 + 傅里叶）。',
      score: 500,
      steps: [
        {
          type: 'choice',
          question: '第 1 步（组成原理）：5 段流水线、每段 1 拍，连续执行 20 条指令，共需多少拍？',
          options: [
            { key: 'A', text: '24 拍' },
            { key: 'B', text: '25 拍' },
            { key: 'C', text: '20 拍' },
            { key: 'D', text: '100 拍' }
          ],
          answer: 'A',
          explain: '总拍数 = k + (n − 1) = 5 + 19 = 24。'
        },
        {
          type: 'choice',
          question: '第 2 步（编码）：8 位补码能表示的最小整数是？',
          options: [
            { key: 'A', text: '−128' },
            { key: 'B', text: '−127' },
            { key: 'C', text: '0' },
            { key: 'D', text: '−255' }
          ],
          answer: 'A',
          explain: '8 位补码范围为 −2⁷ ~ 2⁷ − 1，即 −128 ~ 127。−255 是一字节「原码全 1」的误读。'
        },
        {
          type: 'choice',
          question: '第 3 步（傅里叶）：某信号最高频率为 300 Hz，按采样定理，最低采样频率应为？',
          options: [
            { key: 'A', text: '600 Hz' },
            { key: 'B', text: '300 Hz' },
            { key: 'C', text: '150 Hz' },
            { key: 'D', text: '1200 Hz' }
          ],
          answer: 'A',
          explain: '采样频率须大于信号最高频率的 2 倍（奈奎斯特速率），即至少 600 Hz，否则频谱混叠。'
        }
      ],
      explain: '流水线（k + n − 1）→ 补码范围 → 采样定理（2f_max）。'
    },
    fun: {
      type: 'multi',
      subject: '地下晋升仪式',
      question: '在罗塞尔的地下实验室里，按正确顺序完成三步仪式。',
      score: 500,
      steps: [
        {
          type: 'choice',
          question: '第 1 步：实验室里有仪器、齿轮阵、魔药三件关键。应先？',
          options: [
            { key: 'A', text: '点亮仪器' },
            { key: 'B', text: '饮下魔药' },
            { key: 'C', text: '对齐齿轮阵' }
          ],
          answer: 'A',
          explain: '先点亮仪器，仪式方能启动。'
        },
        {
          type: 'choice',
          question: '第 2 步：接下来应？',
          options: [
            { key: 'A', text: '对齐齿轮阵' },
            { key: 'B', text: '熄灭仪器' },
            { key: 'C', text: '倒掉魔药' }
          ],
          answer: 'A',
          explain: '点亮仪器后对齐齿轮阵。'
        },
        {
          type: 'choice',
          question: '第 3 步：最后应？',
          options: [
            { key: 'A', text: '饮下魔药' },
            { key: 'B', text: '离开实验室' },
            { key: 'C', text: '拆掉仪器' }
          ],
          answer: 'A',
          explain: '饮下魔药，晋升成功。'
        }
      ],
      explain: '正确顺序：点亮仪器 → 对齐齿轮阵 → 饮下魔药。'
    }
  }
}

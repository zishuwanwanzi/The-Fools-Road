// 第八章·愚者（终章 ｜ 序列 1→0 ｜ 星界 ｜ 跨学科综合 + 本质统一）
// 剧情依据《章节细分/第八章·愚者.md》；题目依据《第八章开发文档.md》8-1~8-6 与《第八章娱乐题目生成文档.md》
// 多结局：第五节「抉择」分流 —— A 愚者 / B 守望 / C 隐线（隐藏，需前七章全通）
import k1 from '../assets/chapter8/第八章K1星界.png'
import k2 from '../assets/chapter8/第八章K2源质.png'
import k3 from '../assets/chapter8/第八章K3愚者传承.png'
import k4 from '../assets/chapter8/第八章K4终局决战.png'
import k5 from '../assets/chapter8/第八章K5结局A愚者.png'
import k6 from '../assets/chapter8/第八章K6结局B守望.png'
import k7 from '../assets/chapter8/第八章K7结局C隐线.png'

export const chapter8Scenes = [
  {
    id: 1, title: '星界之门', img: k1,
    lines: [
      { type: 'narration', text: '天使阶的力量在你体内轰鸣，你将那扇尘封已久的星界之门，缓缓推开。' },
      { type: 'narration', text: '门后，是一个你从未见过的世界。' },
      { type: 'narration', text: '这里没有方向，没有边界。你漂浮在一片星海之中，四周是流淌的光、蜷曲的线、以及某种……不属于任何维度的存在。' },
      { type: 'narration', text: '这里是星界。现实与更高维度的交界，是序列 0——真神——才能踏足的领域。' },
      { type: 'narration', text: '而你要走的路，还有最后一步。' },
      { type: 'narration', text: '你稳住身形，试图在这片没有参照的空间里，找到「方向」。' },
      { type: 'narration', text: '可什么是「方向」？在这里，你曾经熟知的每一个概念，都在被重新定义——上下、前后、远近……它们不再是绝对的，而是相对的、可变换的。' },
      { type: 'narration', text: '你闭上眼，脑海中那些关于空间、变换、维度的知识，开始重新运转。' },
      { type: 'narration', text: '要在这片星界中立足，你必须先理解——空间本身，究竟是什么。' },
      { type: 'quiz', quiz: 'q1' },
      { type: 'narration', text: '你睁开了眼。这一刻，你不再是这片空间里的漂浮者——你成为了能读懂它的人。' },
      { type: 'narration', text: '星海在你脚下，铺成了一条路。' },
      { type: 'narration', text: '路的尽头，有什么在等待着你。' }
    ]
  },
  {
    id: 2, title: '源质', img: k2,
    lines: [
      { type: 'narration', text: '你沿着那条路，走到了星海的中央。' },
      { type: 'narration', text: '那里，悬浮着一团流转的光。它不刺眼，却让四周的一切都黯然失色。它仿佛同时包含着所有的颜色，又仿佛什么颜色都不是。' },
      { type: 'narration', text: '你注视着它，一种奇异的感觉涌上心头——你曾经学过的、所有的知识，在这一刻，都开始朝它汇聚。' },
      { type: 'narration', text: '数据结构，是它组织万物的骨架；算法，是它运转的规律；操作系统，是它调度资源的方式；组成原理，是它最底层的机制。' },
      { type: 'narration', text: '高等数学描述它的连续与极限，线性代数刻画它的变换与维度，概率论计算它的可能与风险，数理统计从它的表象中，推断出它的本质。' },
      { type: 'narration', text: '你终于明白了——这些学科，从来都不是孤立的。' },
      { type: 'narration', text: '它们只是同一件事物，在不同角度下的不同语言。' },
      { type: 'narration', text: '而那件事物，此刻就悬浮在你面前。' },
      { type: 'emphasis', text: '它就是源质。世界一切力量的根源。外神所要吞噬的，正是它。' },
      { type: 'quiz', quiz: 'q2' },
      { type: 'narration', text: '你拼出了那个统一的真相。' },
      { type: 'narration', text: '八门学科，八种语言，指向同一个本质。而能同时听懂这八种语言的人，才能看穿外神，也才能守护这个世界。' },
      { type: 'emphasis', text: '这，就是你被选中的原因。' }
    ]
  },
  {
    id: 3, title: '愚者的传承', img: k3,
    lines: [
      { type: 'narration', text: '灰雾，不知何时，再次弥漫开来。' },
      { type: 'speech', speaker: '愚者', text: '「你看到了。」' },
      { type: 'narration', text: '愚者的声音，从你身后传来。' },
      { type: 'narration', text: '你转身。他依旧坐在那张高背椅上，身影笼罩在灰雾之中。但这一次，他离你，比任何时候都近。' },
      { type: 'speech', speaker: '愚者', text: '「源质。世界的心脏。外神降临，为的是吞噬它。远古的诸神，曾为守护它而陨落。」' },
      { type: 'speech', speaker: '愚者', text: '「而现在，封印将破。这一次，没有诸神了。」' },
      { type: 'narration', text: '你看着他，终于问出了那个埋藏已久的问题：' },
      { type: 'speech', speaker: '你', text: '「为什么……是我？」' },
      { type: 'narration', text: '灰雾中，那张模糊的面容，似乎微微一动。' },
      { type: 'speech', speaker: '愚者', text: '「因为你在那个浮躁的时代里，选择了坚守。超级 AI 让所有人放弃思考，只有你，还在一行行写代码，亲手推演每一个步骤。」' },
      { type: 'speech', speaker: '愚者', text: '「外神是超越理解的。要对抗它，不能靠蛮力，不能靠神迹——只能靠理解。」' },
      { type: 'speech', speaker: '愚者', text: '「理解世界的底层，理解知识的本质。这是凡人，唯一能触及神明的路径。」' },
      { type: 'narration', text: '他顿了顿，声音里，第一次带上了一丝你听不懂的情绪：' },
      { type: 'speech', speaker: '愚者', text: '「而我，就是上一个走完这条路的人。」' },
      { type: 'narration', text: '你怔住了。' },
      { type: 'speech', speaker: '愚者', text: '「上一个坚守者。上一个，被选中的——愚者。」' },
      { type: 'narration', text: '他抬起手，指向那团源质：' },
      { type: 'speech', speaker: '愚者', text: '「我守住了世界，却也被困在了这里。因为有些代价，一旦付出，就再也无法回头。」' },
      { type: 'speech', speaker: '愚者', text: '「这就是我要告诉你的最后一件事——」' },
      { type: 'emphasis', text: '「知识，是你唯一的依靠，也是你最大的危险。」' },
      { type: 'narration', text: '他凝视着你，灰雾中的目光，仿佛穿透了时空：' },
      { type: 'speech', speaker: '愚者', text: '「现在，选择吧。」' },
      { type: 'quiz', quiz: 'q3' },
      { type: 'narration', text: '你理解了。' },
      { type: 'narration', text: '愚者的位格，就像你曾经研究过的那些自指结构——一个指向自身的结构，一层套着一层，永无止境，却也因此在顶点处，抵达了某种「圆满」。' },
      { type: 'narration', text: '而你要继承的，正是这个位格。' },
      { type: 'speech', speaker: '愚者', text: '「很好。」' },
      { type: 'narration', text: '灰雾翻涌，将你与那团源质，一同包裹。' }
    ]
  },
  {
    id: 4, title: '终局决战', img: k4,
    lines: [
      { type: 'narration', text: '就在灰雾将你包裹的瞬间，整片星界，剧烈地震颤起来。' },
      { type: 'narration', text: '那道你曾在神弃之地深处见到的漆黑裂缝，此刻，在星界的天穹之上，缓缓张开。' },
      { type: 'narration', text: '一只、两只……无数只无法形容的存在，从裂缝中，探了出来。' },
      { type: 'emphasis', text: '外神。它们来了。' },
      { type: 'narration', text: '没有形状，没有声音，只有一种足以碾碎一切理解的压迫感。它们的目标只有一个——你身后的源质。' },
      { type: 'narration', text: '你感到自己在颤抖。那是来自本能的、深入骨髓的恐惧。' },
      { type: 'narration', text: '但你也感到，体内那股力量，正在以从未有过的速度，疯狂攀升。' },
      { type: 'speech', speaker: '愚者', text: '「去吧。用你的知识，去对抗它们。不是用力量——是用理解。」' },
      { type: 'narration', text: '你深吸一口气，转过身，面对着那片足以让神明陨落的黑暗。' },
      { type: 'narration', text: '你的脑海中，八门学科的知识，第一次，真正地融为了一体。' },
      { type: 'narration', text: '你不是在计算，也不是在推导。你是在看穿。' },
      { type: 'narration', text: '看穿它们的结构，看穿它们的规律，看穿它们的本质——然后，找到那个唯一的、正确的破解之法。' },
      { type: 'quiz', quiz: 'q4' },
      { type: 'narration', text: '你做到了。' },
      { type: 'narration', text: '那片足以吞噬世界的黑暗，在你面前，第一次，退缩了。' },
      { type: 'narration', text: '不是因为力量，而是因为——它被你「看穿」了。' },
      { type: 'emphasis', text: '一个能理解世界本质的人，对「不可理解」的外神而言，是唯一的天敌。' }
    ]
  },
  {
    id: 5, title: '抉择', img: k2,
    lines: [
      { type: 'narration', text: '外神，退去了。' },
      { type: 'narration', text: '但它们没有消失。它们只是被暂时逼退。只要封印一天不修复，它们就还会卷土重来。' },
      { type: 'narration', text: '而修复封印的唯一方法，你很清楚——' },
      { type: 'emphasis', text: '成为神明。成为新的愚者。' },
      { type: 'narration', text: '可你也清楚，愚者曾告诉你的那句话意味着什么：' },
      { type: 'speech', speaker: '愚者', text: '「知识，是你唯一的依靠，也是你最大的危险。」' },
      { type: 'narration', text: '登上序列 0，成为真神，继承愚者之位——你将获得守护世界的力量，但你也将失去一部分人性。' },
      { type: 'narration', text: '那团源质，就在你面前，静静地流转，等待着你。' },
      { type: 'narration', text: '成为神，还是，继续做人？' },
      { type: 'emphasis', text: '这是你，最后的抉择。' },
      { type: 'ending' }
    ]
  },
  {
    id: '6A', title: '愚者 · 继承之路', img: k5,
    lines: [
      { type: 'narration', text: '你选择了登临。' },
      { type: 'narration', text: '灰雾将你吞没，源质与你融为一体。' },
      { type: 'narration', text: '那一瞬间，你看见了所有——世界的过去、现在、未来；所有的知识，所有的真相，都在你眼前展开。' },
      { type: 'narration', text: '你成为了新的愚者。' },
      { type: 'narration', text: '你守住了世界，代价是，你永远地、成为了灰雾之上的一部分。' },
      { type: 'quiz', quiz: 'q6' },
      { type: 'narration', text: '你端坐在那张高背椅上。' },
      { type: 'narration', text: '很久以后，一个年轻的、迷茫的身影，穿过灰雾，念诵着那段密语走来。' },
      { type: 'narration', text: '你终于明白了愚者当年的心情。' },
      { type: 'speech', speaker: '你', text: '「你念诵了我的密语。」' },
      { type: 'narration', text: '你听见自己的声音，低沉，平静，穿透灰雾：' },
      { type: 'emphasis', text: '「人类因狂妄，招来了外神；而你，因坚守，来到了这里。」' }
    ]
  },
  {
    id: '6B', title: '愚者 · 守望之路', img: k6,
    lines: [
      { type: 'narration', text: '你没有登上那一步。' },
      { type: 'narration', text: '你选择用另一种方式，修复封印——以凡人之躯，燃尽自己的知识与生命。' },
      { type: 'narration', text: '世界得救了。而你，回到了灰雾之下的人间。' },
      { type: 'narration', text: '你不再是神。你只是一个，依然记得如何一行行写代码、亲手推演每一个步骤的普通人。' },
      { type: 'narration', text: '但那，已经足够了。' },
      { type: 'emphasis', text: '因为真正的力量，从来不是神性，而是——在浮躁的时代里，依然选择理解世界的，那份坚守。' }
    ]
  },
  {
    id: '6C', title: '愚者 · 隐线', img: k7,
    lines: [
      { type: 'narration', text: '命运，在这一刻，显露出它隐藏的另一条路。' },
      { type: 'narration', text: '你既没有选择登临，也没有选择守望。' },
      { type: 'narration', text: '你选择揭开灰雾最深处的秘密——那被历史掩埋的、关于「愚者」位格最初的真相。' },
      { type: 'narration', text: '你发现，愚者并非一人。' },
      { type: 'narration', text: '它是一份传承，一条永远向前的路，一个由无数坚守者共同守护的「火种」。' },
      { type: 'narration', text: '而你，接过了这枚火种。' },
      { type: 'narration', text: '世界没有神明，也不需要神明。' },
      { type: 'emphasis', text: '因为坚守本身，就是照亮漫漫长夜的光。' }
    ]
  }
]

export const chapter8Quizzes = {
  q1: {
    learn: {
      type: 'choice', subject: '线性代数 · 旋转 / 特征值',
      question: '平面上的旋转变换 R 把每个向量旋转 90°。关于 R 的特征值，下列说法正确的是？',
      options: [
        { key: 'A', text: '没有实特征值——没有任何实方向在旋转后保持方向不变' },
        { key: 'B', text: '特征值为 1 和 −1' },
        { key: 'C', text: '特征值为 0 和 1' },
        { key: 'D', text: '特征值为 90' }
      ],
      answer: 'A', score: 20,
      explain: '旋转 90° 的矩阵特征值为 ±i，在实数域内没有特征向量。任何非零实向量转过 90° 都会指向新方向，正对应「星界中上下前后皆为相对」。'
    },
    fun: {
      type: 'choice', subject: '星界的坐标',
      question: '星界无上下前后，星辰如沙流淌。要找到通往星海中央的路，正确的做法是？',
      options: [
        { key: 'A', text: '变换参照系，找到让星辰连成路径的坐标变换' },
        { key: 'B', text: '凭感觉随机乱走' },
        { key: 'C', text: '认定「上」就是上，坚持一个方向' },
        { key: 'D', text: '原地不动等待' }
      ],
      answer: 'A', score: 50,
      explain: '变换参照系后，星辰铺成一条通往星海中央的路。'
    }
  },
  q2: {
    learn: {
      type: 'order', subject: '跨学科 · 信息与编码',
      question: '同一份「信息」，有四层描述。请按「从物理载体到抽象本质」排序（依次点击）：',
      options: [
        { key: 'A', text: '信息熵：平均不确定度的度量' },
        { key: 'B', text: '电压高低：物理层的电平' },
        { key: 'C', text: '数据结构：信息的组织方式' },
        { key: 'D', text: '二进制位：0 与 1 的编码' }
      ],
      answer: ['B', 'D', 'C', 'A'], score: 50,
      explain: '电压（物理载体）→ 比特（编码）→ 数据结构（组织）→ 信息熵（本质度量），同一份信息在不同抽象层的语言。'
    },
    fun: {
      type: 'choice', subject: '源质的八种语言',
      question: '源质周围环绕八门学科的符号。要拼出统一真相，应如何对应？',
      options: [
        { key: 'A', text: '让每门学科的符号，对应到源质相应的特性上' },
        { key: 'B', text: '把符号随意堆在一起' },
        { key: 'C', text: '只保留其中一门学科' },
        { key: 'D', text: '打乱所有符号' }
      ],
      answer: 'A', score: 50,
      explain: '八门学科对应源质八种特性，一一对应后，统一真相显现。'
    }
  },
  q3: {
    learn: {
      type: 'choice', subject: '算法 · 自指/不可判定',
      question: '愚者的位格是「指向自身」的结构。计算理论中，与「自指导致不可判定」直接相关的问题是？',
      options: [
        { key: 'A', text: '停机问题：无法判定任意程序是否终止' },
        { key: 'B', text: '排序问题：如何把数组排成升序' },
        { key: 'C', text: '最短路问题：如何求两点间最短路径' },
        { key: 'D', text: '矩阵乘法：如何计算两个矩阵的乘积' }
      ],
      answer: 'A', score: 20,
      explain: '图灵用自指构造（假设存在判定器，再让它判定自身）证明停机问题不可判定。排序、最短路、矩阵乘法都有确定算法，属于可计算问题。'
    },
    fun: {
      type: 'choice', subject: '愚者的自指',
      question: '面对无限套叠的镜像机关，正确的破解方式是？',
      options: [
        { key: 'A', text: '识破「自指」的本质——它并非无限，而是指向自身的圆满' },
        { key: 'B', text: '一层层无穷地往里走' },
        { key: 'C', text: '敲碎所有镜子' },
        { key: 'D', text: '转身离开' }
      ],
      answer: 'A', score: 50,
      explain: '识破自指本质，机关解开。愚者颔首：「很好。」'
    }
  },
  q4: {
    learn: {
      type: 'multi', subject: '图论 · 概率 · Boss 战',
      question: '外神以「不可理解」的机制逼近，需综合运用所学看穿它。',
      score: 200,
      steps: [
        {
          type: 'choice',
          question: '第 1 步（结构）：外神的触须构成一棵树。要一举切断所有触须之间的联系，应摧毁？',
          options: [
            { key: 'A', text: '割点——移除后使网络分裂的关键节点' },
            { key: 'B', text: '任意一片叶子触须' },
            { key: 'C', text: '最长的那条触须' },
            { key: 'D', text: '最细的那条触须' }
          ],
          answer: 'A', explain: '割点是移除后使连通分量增加的节点；在树中，摧毁核心割点能让整张触须网络解体，砍叶子则徒劳。'
        },
        {
          type: 'choice',
          question: '第 2 步（概率）：外神每次攻击独立命中你的概率为 0.5。连续三次攻击，至少命中一次的概率是？',
          options: [
            { key: 'A', text: '87.5%' },
            { key: 'B', text: '50%' },
            { key: 'C', text: '12.5%' },
            { key: 'D', text: '150%' }
          ],
          answer: 'A', explain: '对立事件：三次全不中 = 0.5³ = 12.5%，故至少中一次 = 1 − 0.125 = 87.5%。'
        },
        {
          type: 'choice',
          question: '第 3 步（本质）：外神的力量源于「不可判定」。能真正击退它的是？',
          options: [
            { key: 'A', text: '证明其机制自指矛盾、不可判定，令其失去立足点' },
            { key: 'B', text: '用更强的火力硬拼' },
            { key: 'C', text: '召集更多人手' },
            { key: 'D', text: '向神明祈祷' }
          ],
          answer: 'A', explain: '停机问题的不可判定性本身就是一种「结构真相」：看穿自指矛盾，比穷尽蛮力更接近本质。'
        }
      ],
      explain: '割点（结构）→ 对立事件（概率）→ 不可判定（本质），看穿而非蛮力。'
    },
    fun: {
      type: 'multi', subject: '终局决战 · 综合解谜',
      question: '外神机制分三层，综合运用此前所有解谜技巧逐一破解。',
      score: 200,
      steps: [
        {
          type: 'choice',
          question: '第 1 层（结构）：外神以无数触须逼近，应？',
          options: [
            { key: 'A', text: '看穿其结构，找到触须背后的核心' },
            { key: 'B', text: '砍断所有触须' },
            { key: 'C', text: '躲避' }
          ],
          answer: 'A', explain: '看穿结构，直取核心。'
        },
        {
          type: 'choice',
          question: '第 2 层（规律）：外神攻击有节奏，应？',
          options: [
            { key: 'A', text: '识破节奏规律，在破绽处出手' },
            { key: 'B', text: '持续硬拼' },
            { key: 'C', text: '后撤' }
          ],
          answer: 'A', explain: '识破规律，抓住破绽。'
        },
        {
          type: 'choice',
          question: '第 3 层（本质）：破解外神的最终方法是？',
          options: [
            { key: 'A', text: '用理解看穿本质，令其退缩' },
            { key: 'B', text: '用蛮力消灭' },
            { key: 'C', text: '祈求神明' }
          ],
          answer: 'A', explain: '看穿本质，外神第一次退缩了。'
        }
      ],
      explain: '看穿结构 → 识破规律 → 看穿本质，外神退缩。'
    }
  },
  q6: {
    learn: {
      type: 'multi', subject: '终极考核 · 信息与自指',
      question: '晋升真神、继承愚者之位的终极考核。',
      score: 500,
      steps: [
        {
          type: 'choice',
          question: '第 1 步（信息）：8 种状态等概率出现，其信息熵是多少比特？',
          options: [
            { key: 'A', text: '3' },
            { key: 'B', text: '8' },
            { key: 'C', text: '2' },
            { key: 'D', text: '4' }
          ],
          answer: 'A', explain: '等概率 n 种状态的信息熵为 log₂n，log₂8 = 3 比特。'
        },
        {
          type: 'choice',
          question: '第 2 步（代数）：若矩阵 A 可逆且满足 A² = A，则 A 只能是？',
          options: [
            { key: 'A', text: '单位矩阵 I' },
            { key: 'B', text: '零矩阵' },
            { key: 'C', text: '任意对角矩阵' },
            { key: 'D', text: '任意旋转矩阵' }
          ],
          answer: 'A', explain: 'A² = A ⇒ A(A − I) = 0；A 可逆时两边左乘 A⁻¹，得 A − I = 0，即 A = I。零矩阵不可逆，故排除。'
        },
        {
          type: 'choice',
          question: '第 3 步（本质）：继承愚者之位，意味着理解「理解本身」。这在计算理论中对应？',
          options: [
            { key: 'A', text: '自指与不可判定（如停机问题）' },
            { key: 'B', text: '冒泡排序' },
            { key: 'C', text: '哈希查表' },
            { key: 'D', text: '随机采样' }
          ],
          answer: 'A', explain: '「理解理解本身」是典型的自指结构；哥德尔与图灵都证明，足够强的自指系统必然存在不可判定的命题或问题。'
        }
      ],
      explain: '信息熵（log₂n）→ 幂等可逆矩阵（只能是 I）→ 自指与不可判定。'
    },
    fun: {
      type: 'multi', subject: '愚者仪式',
      question: '终极愚者仪式三要素，按正确顺序执行。',
      score: 500,
      steps: [
        {
          type: 'choice', question: '第 1 步：应先？',
          options: [
            { key: 'A', text: '继承灰雾' },
            { key: 'B', text: '融入源质' },
            { key: 'C', text: '登临序列 0' }
          ],
          answer: 'A', explain: '先继承灰雾。'
        },
        {
          type: 'choice', question: '第 2 步：接下来应？',
          options: [
            { key: 'A', text: '融入源质' },
            { key: 'B', text: '散去灰雾' },
            { key: 'C', text: '离开星界' }
          ],
          answer: 'A', explain: '继承灰雾后融入源质。'
        },
        {
          type: 'choice', question: '第 3 步：最后应？',
          options: [
            { key: 'A', text: '登临序列 0' },
            { key: 'B', text: '返回人间' },
            { key: 'C', text: '封印源质' }
          ],
          answer: 'A', explain: '登临序列 0，成为新的愚者。'
        }
      ],
      explain: '正确顺序：继承灰雾 → 融入源质 → 登临序列 0。'
    }
  }
}

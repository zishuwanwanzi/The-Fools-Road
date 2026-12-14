// 第五章·对峙（序列 5→4 ｜ 弗萨克 ｜ 操作系统（深挖））
// 剧情依据《章节细分/第五章·对峙.md》；题目依据正文 4 出题点 + 《第五章娱乐题目生成文档.md》
import h1 from '../assets/chapter5/第五章H1弗萨克边境.png'
import h2 from '../assets/chapter5/第五章H2参谋部沙盘.png'
import h3 from '../assets/chapter5/第五章H3军令中枢.png'
import h4 from '../assets/chapter5/第五章H4军械库.png'
import h5 from '../assets/chapter5/第五章H5战神神殿.png'
import h6 from '../assets/chapter5/第五章H6战神神殿外风雪.png'

export const chapter5Scenes = [
  {
    id: 1, title: '北境铁幕', img: h1,
    lines: [
      { type: 'narration', text: '你一路北上，穿过荒原与雪原，来到了弗萨克帝国。' },
      { type: 'emphasis', text: '这是北境最强大的军事帝国。' },
      { type: 'narration', text: '还没进入帝都，你就能感受到那股铁与血的气息——边境线上，成建制的军队列队而行；运兵车碾过冻土；每隔一段，就有一座高耸的瞭望塔，塔尖的灯火在风雪中明灭。' },
      { type: 'narration', text: '你的情报显示：弗萨克正在大规模集结军队。' },
      { type: 'emphasis', text: '而这一切，都指向一个方向——战争。' },
      { type: 'narration', text: '一场足以席卷整片大陆的战争，正在酝酿。' }
    ]
  },
  {
    id: 2, title: '参谋部', img: h2,
    lines: [
      { type: 'narration', text: '你潜入帝都，混进了一座军事参谋部。' },
      { type: 'narration', text: '大厅里，巨大的沙盘占据中央，上面插满了代表军队的旗帜。参谋们围在沙盘旁，激烈地争论着作战方案。' },
      { type: 'narration', text: '你隐在阴影里，观察着他们的部署。' },
      { type: 'narration', text: '军队的调动、兵力的分配、进攻的顺序……这些复杂的军事决策，在你眼中，逐渐显现出某种结构——谁先谁后，谁进谁退，谁与谁协同。' },
      { type: 'narration', text: '这不正是一个关于调度的问题吗？' },
      { type: 'quiz', quiz: 'q1' },
      { type: 'narration', text: '你读懂了这份调度方案。' },
      { type: 'narration', text: '但你也发现了一个致命的异常——这套调度，似乎刻意在某些节点上制造混乱。仿佛有一只无形的手，正把这场战争，推向不可控的深渊。' }
    ]
  },
  {
    id: 3, title: '军令之下', img: h3,
    lines: [
      { type: 'narration', text: '你顺着异常继续追查，来到了军令的传递中枢。' },
      { type: 'narration', text: '这里是整个帝国军队的「神经」——无数军令从这里发出，经由电报、信使、烽火，传向四面八方。' },
      { type: 'narration', text: '但你发现，军令的传递，出现了混乱。' },
      { type: 'narration', text: '有些命令被重复下达，有些命令相互矛盾，有些命令则在传递途中「丢失」或「错位」。前线的将军们，收到的往往是自相矛盾的指令。' },
      { type: 'narration', text: '你盯着那些军令的流转，脑海中浮现出一个概念——当多个进程争抢同一资源、彼此等待时，就会陷入死锁。' },
      { type: 'narration', text: '而这套军令系统，正处在崩溃的边缘。' },
      { type: 'quiz', quiz: 'q2' },
      { type: 'narration', text: '你理清了军令混乱的根源。' },
      { type: 'narration', text: '有人在利用军令系统的漏洞，故意制造「死锁」——让整个帝国军队，在自我内耗中，走向战争。' }
    ]
  },
  {
    id: 4, title: '军械库', img: h4,
    lines: [
      { type: 'narration', text: '你追踪那条线索，来到了军械库。' },
      { type: 'narration', text: '这是一座巨大的军火仓库，堆满了枪械、炮弹、火药和蒸汽武器。补给官们忙得焦头烂额——战争在即，物资却迟迟无法合理分配。' },
      { type: 'narration', text: '前线催粮草，炮营催弹药，骑兵催战马……每一个部门都在争抢有限的资源，而补给官们，已经焦头烂额。' },
      { type: 'narration', text: '你看着眼前混乱的物资调配，脑海中浮现出资源分配的难题——如何在有限的资源下，让每个部门都能「活下来」。' },
      { type: 'quiz', quiz: 'q3' },
      { type: 'narration', text: '你给出了最优的分配方案。' },
      { type: 'narration', text: '补给官们如释重负。但你的眉头，却越皱越紧——因为你在军械库的深处，看到了某种不该出现在这里的东西。' },
      { type: 'narration', text: '那是一种你从未见过的、散发着不祥气息的「武器」。' },
      { type: 'narration', text: '它不属于任何蒸汽机械。' },
      { type: 'emphasis', text: '它，来自外神。' }
    ]
  },
  {
    id: 5, title: '对峙', img: h5,
    lines: [
      { type: 'narration', text: '你终于找到了那个幕后之人。' },
      { type: 'narration', text: '战神神殿的大殿里，一个身披黑袍的身影，正背对着你，对着战神的神像低语。' },
      { type: 'speech', speaker: '黑袍人', text: '「你来了。」' },
      { type: 'narration', text: '他没有回头，声音沙哑而平静。' },
      { type: 'speech', speaker: '黑袍人', text: '「我知道你会来。」' },
      { type: 'speech', speaker: '你', text: '「是你，在推动这场战争？」' },
      { type: 'narration', text: '他缓缓转身。他的脸隐在兜帽的阴影里，你看不清，却能感觉到那股不属于人类的气息。' },
      { type: 'speech', speaker: '黑袍人', text: '「战争？不。我只是在『清理』。」' },
      { type: 'speech', speaker: '黑袍人', text: '「这个世界已经腐朽了。人类狂妄、堕落、自以为是——」' },
      { type: 'narration', text: '他顿了顿。' },
      { type: 'speech', speaker: '黑袍人', text: '「就像你来的那个世界一样。」' },
      { type: 'narration', text: '你浑身一震。' },
      { type: 'speech', speaker: '黑袍人', text: '「外神的降临，是必然的。」' },
      { type: 'narration', text: '他抬起手。' },
      { type: 'speech', speaker: '黑袍人', text: '「而我，只是在加速那个必然。」' },
      { type: 'narration', text: '他朝你走了一步，无形的压迫感如潮水般涌来。' },
      { type: 'speech', speaker: '黑袍人', text: '「年轻人，你阻止不了。战争，只是开始。」' }
    ]
  },
  {
    id: 6, title: '晋升', img: h6,
    lines: [
      { type: 'narration', text: '你终究没能留住那个黑袍人。' },
      { type: 'narration', text: '但他最后的话，却像一盆冰水，浇在你心头——外神的降临，是必然的。' },
      { type: 'narration', text: '而这场战争，只是那个「必然」的前奏。' },
      { type: 'narration', text: '你站在神殿外的风雪中，任凭寒风撕扯衣袍。' },
      { type: 'narration', text: '体内的魔药，再次躁动起来。这一次，比以往任何一次都更强烈。' },
      { type: 'narration', text: '你知道，是时候了。' },
      { type: 'emphasis', text: '有些东西，你无法逃避。有些对峙，才刚刚开始。' },
      { type: 'narration', text: '魔药在体内翻涌，却差最后一步——仪式。' },
      { type: 'emphasis', text: '——前往源堡「仪式室」，完成序列 5 → 4 的晋升仪式。' },
      { type: 'narration', text: '远处，军队的号角声划破天际。' },
      { type: 'emphasis', text: '战争的阴云，已经压在了整片大陆的上空。' }
    ]
  }
]

// 题目集（learn=学习模式，fun=娱乐模式）
export const chapter5Quizzes = {
  q1: {
    learn: {
      type: 'choice', subject: '操作系统 · 进程调度',
      question: '参谋部的四份军令同时到达，执行时间分别为 8、4、2、6 个时辰。按短作业优先（SJF）调度，平均等待时间是多少个时辰？',
      options: [
        { key: 'A', text: '5' },
        { key: 'B', text: '6' },
        { key: 'C', text: '7' },
        { key: 'D', text: '8' }
      ],
      answer: 'A', score: 20,
      explain: 'SJF 按 2、4、6、8 执行，等待时间分别为 0、2、6、12，平均 = 20/4 = 5。若按到达顺序（8 在前）则平均等待会更大。'
    },
    fun: {
      type: 'order', subject: '沙盘调度',
      question: '军事沙盘上军队调动指令错乱，请排出「谁先谁后」的正确调度顺序。',
      options: [
        { key: 'B', text: '前锋部队推进' },
        { key: 'A', text: '侦察兵勘察地形' },
        { key: 'D', text: '主力军合围' },
        { key: 'C', text: '炮兵火力掩护' }
      ],
      answer: ['A', 'B', 'C', 'D'], score: 20,
      explain: '侦察 → 前锋推进 → 炮兵掩护 → 主力合围，调度理顺后异常之处随之显现。'
    }
  },
  q2: {
    learn: {
      type: 'choice', subject: '操作系统 · 死锁避免',
      question: '下列做法中，属于死锁「避免」而非「预防」的是？',
      options: [
        { key: 'A', text: '每次分配前用银行家算法判断系统是否仍处于安全状态' },
        { key: 'B', text: '破坏互斥条件，让资源可共享' },
        { key: 'C', text: '规定所有进程按资源编号递增顺序申请' },
        { key: 'D', text: '要求进程一次性申请全部所需资源' }
      ],
      answer: 'A', score: 20,
      explain: '预防是破坏死锁四个必要条件之一（B 破坏互斥、C 破坏循环等待、D 破坏请求并保持）；避免不破坏条件，而是在每次分配时动态判断是否会进入不安全状态。'
    },
    fun: {
      type: 'choice', subject: '解除死锁',
      question: '三道军令形成循环，军队陷入死锁。要解除死锁，最有效的是？',
      options: [
        { key: 'A', text: '打破其中一环，让某一命令先行执行' },
        { key: 'B', text: '让所有命令继续等待' },
        { key: 'C', text: '再增加一条命令' },
        { key: 'D', text: '什么都不做' }
      ],
      answer: 'A', score: 20,
      explain: '破除循环等待的一环，死锁即可解除，军令恢复流转。'
    }
  },
  q3: {
    learn: {
      type: 'fill', subject: '操作系统 · 资源分配',
      question: '军械库有 12 台设备，每个作战单位最多需要 3 台。为保证系统一定不会死锁，最多允许多少个单位同时申请设备？（填数字）',
      answer: '5', score: 50,
      explain: '最坏情况下每个单位先占 k−1=2 台：n 个单位占 2n 台。若 n=6，12 台被占满且各单位都还差 1 台，可能死锁；n=5 时只占 10 台，剩 2 台，至少有一个单位能补满 3 台并释放全部资源。故最多 5 个。'
    },
    fun: {
      type: 'fill', subject: '资源分配',
      question: '军械库共 12 份物资：前线需至少 5 份粮草、炮营需至少 4 份弹药、骑兵需至少 2 份战马。让三部门都达标，最少共需多少份物资？（填数字）',
      answer: '11', score: 50,
      explain: '5 + 4 + 2 = 11，满足最低需求且不超支。'
    }
  },
  q4: {
    learn: {
      type: 'multi', subject: '序列 5 晋升考核 · 综合',
      question: '晋升序列 5 的考核：综合运用本章所学（进程调度 + 同步/死锁 + 资源分配）。',
      score: 500,
      steps: [
        {
          type: 'choice',
          question: '第 1 步（进程调度）：三个作业同时到达，运行时间分别为 6、3、9。按 SJF 调度，平均等待时间是？',
          options: [
            { key: 'A', text: '4' },
            { key: 'B', text: '5' },
            { key: 'C', text: '6' },
            { key: 'D', text: '9' }
          ],
          answer: 'A', explain: '按 3、6、9 执行，等待时间 0、3、9，平均 = 12/3 = 4。'
        },
        {
          type: 'choice',
          question: '第 2 步（进程同步）：死锁四个必要条件中，「进程已占有资源，又申请新资源」对应？',
          options: [
            { key: 'A', text: '请求并保持' },
            { key: 'B', text: '互斥' },
            { key: 'C', text: '不可剥夺' },
            { key: 'D', text: '循环等待' }
          ],
          answer: 'A', explain: '已持有且继续申请，即「请求并保持」；四个条件同时成立才可能死锁。'
        },
        {
          type: 'choice',
          question: '第 3 步（资源分配）：银行家算法在每次分配前判断系统是否处于？',
          options: [
            { key: 'A', text: '安全状态' },
            { key: 'B', text: '中断状态' },
            { key: 'C', text: '就绪状态' },
            { key: 'D', text: '死锁状态' }
          ],
          answer: 'A', explain: '若存在一个安全序列，分配后系统仍能按序完成全部进程，才允许分配；否则等待。'
        }
      ],
      explain: '调度（SJF 平均等待）→ 条件（请求并保持）→ 分配（安全状态判断）。'
    },
    fun: {
      type: 'multi', subject: '风雪晋升仪式',
      question: '风雪中的祭坛有篝火、符阵、魔药。按正确顺序完成三步仪式。',
      score: 500,
      steps: [
        {
          type: 'choice', question: '第 1 步：应先？',
          options: [
            { key: 'A', text: '燃起篝火' },
            { key: 'B', text: '饮下魔药' },
            { key: 'C', text: '绕行符阵' }
          ],
          answer: 'A', explain: '先燃起篝火，仪式方能启动。'
        },
        {
          type: 'choice', question: '第 2 步：接下来应？',
          options: [
            { key: 'A', text: '绕行符阵' },
            { key: 'B', text: '熄灭篝火' },
            { key: 'C', text: '倒掉魔药' }
          ],
          answer: 'A', explain: '燃起篝火后绕行符阵。'
        },
        {
          type: 'choice', question: '第 3 步：最后应？',
          options: [
            { key: 'A', text: '饮下魔药' },
            { key: 'B', text: '离开祭坛' },
            { key: 'C', text: '拆掉符阵' }
          ],
          answer: 'A', explain: '饮下魔药，晋升成功。'
        }
      ],
      explain: '正确顺序：燃起篝火 → 绕行符阵 → 饮下魔药。'
    }
  }
}

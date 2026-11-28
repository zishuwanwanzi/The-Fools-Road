// 第三章·越界（序列 7→6 ｜ 苏尼亚海 ｜ 图论 + 概率 + 调度）
// 剧情依据《章节细分/第三章·越界.md》；题目依据《第三章开发文档.md》3-1~3-5 与《第三章娱乐题目生成文档.md》
import e1 from '../assets/chapter3/第三章E1值夜者据点.png'
import e2 from '../assets/chapter3/第三章E2海图.png'
import e3 from '../assets/chapter3/第三章E3班西港码头.png'
import e4 from '../assets/chapter3/第三章E4拜亚姆海神庙.png'
import e5 from '../assets/chapter3/第三章E5风暴海面与海盗船.png'
import e6 from '../assets/chapter3/第三章E6班西港惊魂.png'
import e7 from '../assets/chapter3/第三章E7海上朝阳.png'
import d8 from '../assets/chapter2/第二章D8历史之镜.png' // 复用第二章历史之镜

export const chapter3Scenes = [
  {
    id: 1,
    title: '出海的命令',
    img: e1,
    lines: [
      { type: 'narration', text: '距离你晋升序列 8，已经过去了一个月。' },
      { type: 'narration', text: '东区地下那场献祭的调查，最终指向了一个令人不安的事实——真正的幕后黑手，在事发前就已经离开了贝克兰德。' },
      { type: 'emphasis', text: '他们逃往了海上。' },
      { type: 'narration', text: '邓恩队长把一份卷宗推到你面前。' },
      { type: 'speech', speaker: '邓恩队长', text: '「罗思德群岛，班西港，拜亚姆。」他指着海图上的几个点，「最近半年，海上频繁出现异常。」' },
      { type: 'speech', speaker: '邓恩队长', text: '「失踪的船只，诡异的‘神谕’，还有那些突然发了疯的海员……」' },
      { type: 'speech', speaker: '邓恩队长', text: '「海上，比陆地更危险。但有些真相，只有海上才能找到。」' },
      { type: 'speech', speaker: '邓恩队长', text: '「你，愿意去吗？」' },
      { type: 'narration', text: '你看着那张海图，点了点头。' }
    ]
  },
  {
    id: 2,
    title: '班西港',
    img: e3, // 先到码头
    lines: [
      { type: 'narration', text: '数日后，你站在了班西港的码头上。' },
      { type: 'narration', text: '这是一座建在海边的港口城市，到处是粗粝的绳索、湿滑的木板，和形形色色的海员。货船、渔船、走私船挤满了港湾，桅杆像一片光秃秃的森林。' },
      { type: 'narration', text: '空气中混杂着鱼腥味、煤烟味，和某种更危险的气息。' },
      { type: 'narration', text: '你在码头找到了一间海员酒馆，点了一杯劣酒，竖起耳朵。' },
      { type: 'narration', text: '断断续续的谈话飘进你耳中——关于「海神」、关于「消失的船」、关于某片「不该靠近的海域」。' },
      { type: 'narration', text: '你掏出一张海图，铺在桌上。', img: e2 }, // 海图特写
      { type: 'narration', text: '那些传闻里提到的地点，散落在海图各处。你盯着它们，脑海中开始勾勒这些地点之间的联系——哪条航线最近，哪条最危险，哪里是必经之路。' },
      { type: 'quiz', quiz: 'q1' },
      { type: 'narration', text: '你圈出了几个关键的航线节点。' },
      { type: 'narration', text: '直觉告诉你，答案就藏在这片海域的某处。' }
    ]
  },
  {
    id: 3,
    title: '海神信仰',
    img: e4,
    lines: [
      { type: 'narration', text: '你乘船来到拜亚姆——一座信仰着「海神」的海上城市。' },
      { type: 'narration', text: '这里的人，几乎人人都挂着某种海神护符。海神庙前香火缭绕，信众跪拜，口中念念有词。' },
      { type: 'narration', text: '但最近，这座城的「神」似乎不太对劲。' },
      { type: 'narration', text: '有人说，海神的「神谕」开始变得混乱，时而灵验，时而荒诞；有人说，听了神谕出海的人，十有八九有去无回；还有人低声说——海神，是不是疯了？' },
      { type: 'narration', text: '你站在海神庙前，观察着那些前来求神谕的信众。' },
      { type: 'narration', text: '他们虔诚地投下「圣签」，然后战战兢兢地等待结果。' },
      { type: 'narration', text: '你看着那套求签的过程，脑海中浮现出某种熟悉的东西——这不正是一个关于随机与概率的问题吗？' },
      { type: 'quiz', quiz: 'q2' },
      { type: 'narration', text: '你看穿了那套「神谕」背后的把戏。' },
      { type: 'emphasis', text: '所谓海神的旨意，不过是某种被操纵的随机。而那个躲在暗处操纵这一切的人，正在把整座城市，推向疯狂。' }
    ]
  },
  {
    id: 4,
    title: '风暴与海盗',
    img: e5,
    lines: [
      { type: 'narration', text: '离开拜亚姆后，你的船驶入了更危险的海域。' },
      { type: 'emphasis', text: '风暴说来就来。' },
      { type: 'narration', text: '船在巨浪中颠簸，海水泼上甲板，水手们嘶吼着收帆、转舵。你抓住缆绳，稳住身形。' },
      { type: 'narration', text: '就在此时，瞭望台上的水手发出了惊恐的喊声——' },
      { type: 'speech', speaker: '水手', text: '「海盗——！海盗船，左舷！」' },
      { type: 'narration', text: '一艘黑色船影破浪而来，船头撞角狰狞，桅杆上挂着一面血色的旗帜。' },
      { type: 'emphasis', text: '战斗，一触即发。' },
      { type: 'narration', text: '而更棘手的是——你的船，弹药和补给已经不够了。' },
      { type: 'narration', text: '你必须在最短的时间内，做出最合理的分配：哪些弹药留给炮击，哪些物资保证返航，哪些人员分配到最关键的岗位上。' },
      { type: 'quiz', quiz: 'q3' },
      { type: 'narration', text: '你做出了最优的分配。' },
      { type: 'narration', text: '炮声响起，海面被火光映红。' }
    ]
  },
  {
    id: 5,
    title: '历史回响 · 班西港惊魂',
    img: d8,
    lines: [
      { type: 'narration', text: '击退海盗后，你在船舱里睡去，再次坠入了灰雾。' },
      { type: 'narration', text: '愚者站在历史之镜前，等你。' },
      { type: 'speech', speaker: '愚者', text: '「你查到了‘海神’。」他说，「但有些真相，藏在班西港的过去。」' },
      { type: 'speech', speaker: '愚者', text: '「班西港，曾经不是现在这个样子。」' },
      { type: 'narration', text: '镜面泛起涟漪。你坠入其中。' },
      { type: 'narration', text: '这一次，你回到了很多年前的班西港。', img: e6 }, // 坠入历史 → 班西港惊魂
      { type: 'narration', text: '你看到了一场惊魂之夜——某种可怕的东西，从海底爬上了岸。你看到人们四散奔逃，看到港口燃起大火，看到一些身影在混乱中，被拖入了深海。' },
      { type: 'narration', text: '而你，必须从这些混乱的、碎片化的历史画面中，推断出真相。' },
      { type: 'narration', text: '线索散落在各个画面里，彼此矛盾，真假难辨。你需要像拼图一样，把它们一一对应、验证、串联。' },
      { type: 'quiz', quiz: 'q4' },
      { type: 'narration', text: '你拼出了真相。' },
      { type: 'emphasis', text: '「海神」，从来都不是神。' },
      { type: 'narration', text: '那是某种沉睡在海中的古老存在。而拜亚姆的信仰，正是它苏醒的温床。' }
    ]
  },
  {
    id: 6,
    title: '晋升',
    img: e7,
    lines: [
      { type: 'narration', text: '真相让所有人都沉默了。' },
      { type: 'narration', text: '那个沉睡在海中的存在，一旦彻底苏醒，整片苏尼亚海，都将成为它的猎场。' },
      { type: 'narration', text: '而你的任务，才刚刚开始。' },
      { type: 'narration', text: '你站在船头，望着平静下来的海面。海风拂过，你感到体内的魔药，再次躁动起来。' },
      { type: 'emphasis', text: '——那是晋升的征兆。' },
      { type: 'narration', text: '你闭上眼，任由那股力量在体内翻涌、沉淀。' },
      { type: 'emphasis', text: '海上没有退路。但你已经，越过了那道界。' },
      { type: 'narration', text: '体内的魔药再次翻涌——它需要一个仪式，才能真正完成晋升。' },
      { type: 'emphasis', text: '——前往源堡「仪式室」，完成序列 7 → 6 的晋升仪式。' },
      { type: 'narration', text: '海面上，朝阳初升，金光洒满波涛。' },
      { type: 'narration', text: '而那片深不见底的海，正静静地，等待着你继续深入。' }
    ]
  }
]

// 题目集（learn=学习模式，fun=娱乐模式）
export const chapter3Quizzes = {
  q1: {
    learn: {
      type: 'choice',
      subject: '图论',
      question: '班西港到拜亚姆有多条航线。要找出「航程最短」的路线，本质上是解决图论中的什么问题？',
      options: [
        { key: 'A', text: '最短路径问题（如 Dijkstra 算法）' },
        { key: 'B', text: '排序问题' },
        { key: 'C', text: '二分查找' },
        { key: 'D', text: '哈希冲突处理' }
      ],
      answer: 'A',
      score: 20,
      explain: '求两点间最短航线即「最短路」问题，经典算法是 Dijkstra / Bellman-Ford，与排序、查找无关。'
    },
    fun: {
      type: 'choice',
      subject: '路径规划',
      question: '海图上，班西港到拜亚姆有三条航线：东线 12 里、中线 8 里、西线 10 里。要选最短航线，应走哪条？',
      options: [
        { key: 'A', text: '东线 12 里' },
        { key: 'B', text: '中线 8 里' },
        { key: 'C', text: '西线 10 里' },
        { key: 'D', text: '三条都一样' }
      ],
      answer: 'B',
      score: 20,
      explain: '8 里最短，选中线即可。'
    }
  },
  q2: {
    learn: {
      type: 'choice',
      subject: '概率论',
      question: '海神庙的圣签看似随机。若「凶」签占全部签的 1/3，且每次抽取放回、相互独立，连续抽三次都抽到「凶」的概率是多少？',
      options: [
        { key: 'A', text: '1/3' },
        { key: 'B', text: '1/9' },
        { key: 'C', text: '1/27' },
        { key: 'D', text: '1/6' }
      ],
      answer: 'C',
      score: 20,
      explain: '三次独立事件相乘：(1/3)³ = 1/27。'
    },
    fun: {
      type: 'choice',
      subject: '机关破解',
      question: '你观察圣签吐出的序列：吉、吉、凶、吉、吉、凶、吉、吉、__。按「逢三必凶」的隐藏周期，下一个应是？',
      options: [
        { key: 'A', text: '吉' },
        { key: 'B', text: '凶' },
        { key: 'C', text: '随机' },
        { key: 'D', text: '大吉' }
      ],
      answer: 'B',
      score: 20,
      explain: '周期为「吉、吉、凶」，每第 3 次必出凶，故下一个是凶。'
    }
  },
  q3: {
    learn: {
      type: 'fill',
      subject: '资源调度',
      question: '船上有 24 发弹药，需均匀分给「炮击」「返航」「损管」三个岗位。每个岗位应分到多少发？（填数字）',
      answer: '8',
      score: 20,
      explain: '24 ÷ 3 = 8，均匀分配每岗 8 发。'
    },
    fun: {
      type: 'fill',
      subject: '资源分配',
      question: '海盗来袭！船上有 12 名水手，需均匀分到「炮击」「瞭望」「损管」三个岗位。每个岗位应派几人？（填数字）',
      answer: '4',
      score: 20,
      explain: '12 ÷ 3 = 4，每岗 4 人。'
    }
  },
  q4: {
    learn: {
      type: 'multi',
      subject: '历史回响 · 图遍历 / 贝叶斯',
      question: '班西港的历史碎片彼此矛盾、真假难辨，逐步推导真相。',
      score: 300,
      steps: [
        {
          type: 'choice',
          question: '第 1 步（策略）：面对彼此矛盾、真假难辨的历史碎片，最合适的做法是？',
          options: [
            { key: 'A', text: '遍历所有碎片并交叉验证，不断修正对真相的估计' },
            { key: 'B', text: '只信第一眼看到的碎片' },
            { key: 'C', text: '忽略矛盾，直接猜一个' },
            { key: 'D', text: '随机挑一个当真相' }
          ],
          answer: 'A',
          explain: '从矛盾信息中逼近真相，需要遍历（图遍历）并反复用证据修正判断。'
        },
        {
          type: 'choice',
          question: '第 2 步（结构）：把「历史碎片」看作图的节点、碎片间的关联看作边，要还原真相链，应？',
          options: [
            { key: 'A', text: '从已知节点出发，沿关联边遍历，逐步补全因果链' },
            { key: 'B', text: '只看孤立节点' },
            { key: 'C', text: '删除所有边' },
            { key: 'D', text: '只看终点节点' }
          ],
          answer: 'A',
          explain: '真相链即图中连通的因果路径，需沿边遍历补全。'
        },
        {
          type: 'choice',
          question: '第 3 步（本质）：贝叶斯推理的核心思想是？',
          options: [
            { key: 'A', text: '用新的证据不断更新原有判断（后验概率）' },
            { key: 'B', text: '先验结论永不改变' },
            { key: 'C', text: '证据越多越不相信' },
            { key: 'D', text: '只信先验，无视证据' }
          ],
          answer: 'A',
          explain: '贝叶斯用证据更新先验得到后验，正是从矛盾历史中逼近真相的方法。'
        }
      ],
      explain: '三步递进：策略（遍历+交叉验证）→ 结构（图遍历因果链）→ 本质（贝叶斯更新）。'
    },
    fun: {
      type: 'multi',
      subject: '历史回响 · 班西港惊魂',
      question: '坠入班西港惊魂之夜，从历史碎片中拼出真相。',
      score: 300,
      steps: [
        {
          type: 'choice',
          question: '节点一：港口燃起大火，人们四散奔逃。这说明？',
          options: [
            { key: 'A', text: '有可怕的东西上岸，引发了骚乱' },
            { key: 'B', text: '只是一场普通火灾' },
            { key: 'C', text: '风平浪静无事发生' }
          ],
          answer: 'A',
          explain: '大火与奔逃指向「可怕的东西上岸」。'
        },
        {
          type: 'choice',
          question: '节点二：海面异象，某些身影被拖入深海。这说明？',
          options: [
            { key: 'A', text: '海底存在某种力量，在拖人入海' },
            { key: 'B', text: '只是海市蜃楼' },
            { key: 'C', text: '全是幻觉' }
          ],
          answer: 'A',
          explain: '拖入深海的异象，指向海底存在某种力量。'
        },
        {
          type: 'choice',
          question: '节点三：信众高呼「海神」、拜亚姆香火缭绕。这暗示？',
          options: [
            { key: 'A', text: '所谓「海神」与海中的东西有关' },
            { key: 'B', text: '海神是普通国王' },
            { key: 'C', text: '与信仰毫无关系' }
          ],
          answer: 'A',
          explain: '信仰与海中存在挂钩，拜亚姆正是其温床。'
        },
        {
          type: 'choice',
          question: '节点四（结论）：班西港的「海神」其实是？',
          options: [
            { key: 'A', text: '沉睡在海中的古老存在' },
            { key: 'B', text: '真正的神明' },
            { key: 'C', text: '值夜者' }
          ],
          answer: 'A',
          explain: '四步串联：「海神」不是神，而是沉睡在海中的古老存在。'
        }
      ],
      explain: '四节点全对：上岸骚乱 → 拖人入海 → 信仰温床 → 海神是海中古老存在。'
    }
  },
  q5: {
    learn: {
      type: 'multi',
      subject: '序列 7 晋升考核 · 综合',
      question: '晋升序列 7 的考核：综合运用本章所学（图论 + 概率 + 调度）。',
      score: 500,
      steps: [
        {
          type: 'choice',
          question: '第 1 步（图论）：规划一条覆盖整片苏尼亚海、每片海域只经过一次的巡逻航线，这属于？',
          options: [
            { key: 'A', text: '图的遍历（欧拉/哈密顿路径问题）' },
            { key: 'B', text: '排序问题' },
            { key: 'C', text: '查找问题' },
            { key: 'D', text: '哈希问题' }
          ],
          answer: 'A',
          explain: '「每片海域只经过一次」的路径规划即图的遍历问题。'
        },
        {
          type: 'choice',
          question: '第 2 步（概率）：风暴出现的海域随机分布。若 5 片海域中有 2 片「风暴区」，随机选中一片恰是风暴区的概率是？',
          options: [
            { key: 'A', text: '2/5' },
            { key: 'B', text: '1/5' },
            { key: 'C', text: '1/2' },
            { key: 'D', text: '3/5' }
          ],
          answer: 'A',
          explain: '5 片中 2 片风暴区，概率 = 2/5。'
        },
        {
          type: 'choice',
          question: '第 3 步（调度）：风暴将临时，最重要的调度原则是？',
          options: [
            { key: 'A', text: '资源有限下，优先保障最关键岗位并做最优分配' },
            { key: 'B', text: '平均浪费资源' },
            { key: 'C', text: '随意分配' },
            { key: 'D', text: '先顾次要岗位' }
          ],
          answer: 'A',
          explain: '资源调度核心：有限资源下优先保障关键岗位、求最优分配。'
        }
      ],
      explain: '三步递进：图论（图遍历）→ 概率（2/5）→ 调度（最优分配），三科综合。'
    },
    fun: {
      type: 'multi',
      subject: '海上晋升仪式',
      question: '在船头祭坛完成序列 7 → 6 的晋升仪式。',
      score: 500,
      steps: [
        {
          type: 'choice',
          question: '第 1 步：船头祭坛前，海风正盛。你应？',
          options: [
            { key: 'A', text: '迎风而立' },
            { key: 'B', text: '先饮魔药' },
            { key: 'C', text: '洒下灰雾' }
          ],
          answer: 'A',
          explain: '先迎风而立，仪式方有归属。'
        },
        {
          type: 'choice',
          question: '第 2 步：接下来应？',
          options: [
            { key: 'A', text: '洒下灰雾' },
            { key: 'B', text: '背对海风' },
            { key: 'C', text: '倒掉魔药' }
          ],
          answer: 'A',
          explain: '迎风之后洒下灰雾，完成第二步。'
        },
        {
          type: 'choice',
          question: '第 3 步：最后应？',
          options: [
            { key: 'A', text: '饮下魔药' },
            { key: 'B', text: '熄灭所有蜡烛' },
            { key: 'C', text: '离开船头' }
          ],
          answer: 'A',
          explain: '饮下魔药，晋升成功。'
        }
      ],
      explain: '正确顺序：迎风而立 → 洒下灰雾 → 饮下魔药。'
    }
  }
}

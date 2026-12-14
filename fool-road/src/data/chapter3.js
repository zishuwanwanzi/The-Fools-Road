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
      subject: '图论 · 最短路',
      question: '海图上有 A、B、C、D、E 五个港口，航程为：A—C 2 里，A—B 4 里，C—B 1 里，C—D 8 里，B—D 5 里，D—E 3 里。按 Dijkstra 算法，从 A 到 E 的最短航程是？',
      options: [
        { key: 'A', text: '11 里' },
        { key: 'B', text: '12 里' },
        { key: 'C', text: '13 里' },
        { key: 'D', text: '10 里' }
      ],
      answer: 'A',
      score: 20,
      explain: '依次确定：C = 2，B = min(4, 2+1) = 3，D = min(3+5, 2+8) = 8，E = 8+3 = 11。若走 A→B→D→E 则为 4+5+3 = 12，多 1 里。'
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
      subject: '概率论 · 贝叶斯',
      question: '海神谕有两种来源：真神谕（概率 0.2，必为「凶」）与随机签筒（概率 0.8，出「凶」的概率 1/3）。已知抽到一支「凶」签，它出自真神谕的概率是？',
      options: [
        { key: 'A', text: '3/7（≈42.9%）' },
        { key: 'B', text: '1/5（20%）' },
        { key: 'C', text: '1/3（≈33.3%）' },
        { key: 'D', text: '1/2（50%）' }
      ],
      answer: 'A',
      score: 20,
      explain: '贝叶斯公式：P(真 | 凶) = 0.2 / (0.2 + 0.8×1/3) = 0.2 / 0.4667 = 3/7 ≈ 42.9%。B 把先验直接当后验，C、D 忽略了「凶」这一证据对两类来源的不同权重。'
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
      subject: '算法 · 0-1 背包',
      question: '返航前要从补给点挑走封存箱，船载重上限为 10。四只箱子的重量/价值为：甲 4/6、乙 5/9、丙 6/11、丁 1/2，每只至多装一次。能带走的最大总价值是多少？（填数字）',
      answer: '17',
      score: 50,
      explain: '0-1 背包求最优：甲+乙+丁（4+5+1=10）价值 6+9+2=17，甲+丙（4+6=10）价值 6+11=17，均为最优。若按单位价值贪心先拿丁再拿丙，只得 13，说明贪心不保证最优。'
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
      question: '班西港的历史碎片彼此矛盾、真假难辨，须逐步推导真相。',
      score: 300,
      steps: [
        {
          type: 'choice',
          question: '第 1 步（结构）：把碎片看作节点、相互印证的关系看作边。要判断两段碎片是否属于同一条真相链，应？',
          options: [
            { key: 'A', text: '从一段出发做 BFS / DFS，判断两者是否连通' },
            { key: 'B', text: '比较两段文字的字数是否接近' },
            { key: 'C', text: '只按碎片被发现的先后排序' },
            { key: 'D', text: '删掉所有边后逐个孤立观察' }
          ],
          answer: 'A',
          explain: '「是否属于同一条因果链」等价于图中两节点是否连通，用 BFS / DFS 遍历即可判定。'
        },
        {
          type: 'choice',
          question: '第 2 步（贝叶斯）：先验认为某船长为凶手的概率为 1/100；若他是凶手，现场留下该痕迹的概率 0.9；若他无辜，留下同样痕迹的概率 0.1。发现痕迹后，他为凶手的后验概率最接近？',
          options: [
            { key: 'A', text: '8.3%' },
            { key: 'B', text: '50%' },
            { key: 'C', text: '90%' },
            { key: 'D', text: '1%' }
          ],
          answer: 'A',
          explain: '后验 = 0.01×0.9 / (0.01×0.9 + 0.99×0.1) = 0.009 / 0.108 ≈ 8.3%。痕迹虽强，但先验极低、无辜者基数极大，后验仍不高——这正是贝叶斯要防的「以证据代替基数」。'
        },
        {
          type: 'choice',
          question: '第 3 步（本质）：图遍历与贝叶斯为何能共同还原历史？',
          options: [
            { key: 'A', text: '遍历补全「谁与谁相关」的结构，贝叶斯更新「有多可信」的程度' },
            { key: 'B', text: '两者都只能给出猜测，无法逼近真相' },
            { key: 'C', text: '遍历能保证真相唯一，因而无需概率' },
            { key: 'D', text: '贝叶斯不需要先验，所以与结构无关' }
          ],
          answer: 'A',
          explain: '结构（图的连通性）回答「有没有关系」，贝叶斯回答「关系有多可信」，二者互补才能从矛盾碎片中逼近真相。'
        }
      ],
      explain: '结构（连通性判定）→ 证据（贝叶斯后验）→ 本质（结构 + 可信度）。'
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
          question: '第 1 步（图论）：Dijkstra 算法每轮从未确定的节点中选出并永久标记的是？',
          options: [
            { key: 'A', text: '当前距离最小的节点' },
            { key: 'B', text: '当前距离最大的节点' },
            { key: 'C', text: '编号最小的节点' },
            { key: 'D', text: '任意一个未访问节点' }
          ],
          answer: 'A',
          explain: 'Dijkstra 基于贪心：每轮确定当前距离最小的节点，再松弛其邻边；边权非负是该策略正确的前提。'
        },
        {
          type: 'choice',
          question: '第 2 步（概率）：三片海域独立出现风暴的概率均为 0.2，至少一片出现风暴的概率是？',
          options: [
            { key: 'A', text: '48.8%' },
            { key: 'B', text: '60%' },
            { key: 'C', text: '51.2%' },
            { key: 'D', text: '20%' }
          ],
          answer: 'A',
          explain: '用对立事件：1 − 0.8³ = 1 − 0.512 = 0.488 = 48.8%。51.2% 是「三片都不出现」的概率，二者互为补。'
        },
        {
          type: 'choice',
          question: '第 3 步（调度）：一批任务在同一岗位上按「最短处理时间优先」调度（无到达间隔、不可抢占），其平均完成时间？',
          options: [
            { key: 'A', text: '达到最小' },
            { key: 'B', text: '达到最大' },
            { key: 'C', text: '与调度顺序无关' },
            { key: 'D', text: '无法比较' }
          ],
          answer: 'A',
          explain: '交换论证可证：短任务先行能使总完成时间最小，故平均完成时间也最小——这正是 SJF 的最优性。'
        }
      ],
      explain: '图论（Dijkstra 贪心）→ 概率（对立事件）→ 调度（SJF 最优性）。'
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

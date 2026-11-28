import worldMap from '../assets/map/世界地图.png'
import loen from '../assets/map/鲁恩王国.png'
import intis from '../assets/map/因蒂斯共和国.png'
import sonia from '../assets/map/苏尼亚海.png'
import feysac from '../assets/map/弗萨克帝国.png'
import feneport from '../assets/map/费内波特王国.png'
import south from '../assets/map/南大陆.png'
import forsaken from '../assets/map/神弃之地.png'
import spirit from '../assets/map/灵界与星界.png'

export const worldMapImg = worldMap

// pos：世界地图上的热区坐标（百分比，相对 4:3 底图容器），可按实际底图微调
export const regions = [
  {
    id: 'sourceburg',
    name: '源堡',
    map: null,
    pos: { x: 50, y: 8 },
    intro: '灰雾之上的核心枢纽，玩家的"家"',
    places: ['源堡', '长桌大厅', '占星室', '藏书室', '封印室', '仪式室', '历史之镜', '灰雾深渊', '灰雾阶梯'],
    positioning: '全书核心枢纽——玩家的"家"、塔罗会聚点、通往历史与各区域的入口，贯穿全书。',
    knowledge: '数据结构 · 算法（回溯 / 递归 / 拓扑排序 / 图遍历 / 贝叶斯） · 操作系统（资源调度）',
    areas: [
      { name: '长桌大厅', note: '塔罗会聚会、社交交易 / 任务线索' },
      { name: '占星室', note: '隐者·求助提示 / 概率、线索' },
      { name: '藏书室', note: '女祭司·知识图谱、亵渎石板 / 数据结构·图与索引' },
      { name: '封印室', note: '月亮·封印物档案、错题本 / 间隔重复·记忆模型' },
      { name: '仪式室', note: '教皇·序列晋升、战车·转职 / 途径序列体系' },
      { name: '灰雾深渊', note: '节制·灰雾管理、学习周报 / 资源调度' },
      { name: '历史之镜', note: '历史回响副本入口 / 回溯、递归、拓扑排序、图遍历、贝叶斯' },
      { name: '灰雾阶梯', note: '入口·存档、恢复、快速旅行' }
    ]
  },
  {
    id: 'loen',
    name: '鲁恩王国',
    map: loen,
    pos: { x: 24, y: 30 },
    intro: '第一幕新手舞台，维多利亚时代的岛屿王国',
    places: ['廷根', '贝克兰德', '东区', '西区', '码头区', '皇后区', '洛斯特港', '塔索克河'],
    positioning: '第一幕主舞台，序列 9–6，对应维多利亚时代的岛屿王国，覆盖全科入门。',
    knowledge: '数据结构 · 算法 · 操作系统 · 组成原理 · 高等数学 · 线性代数 · 概率论 · 数理统计',
    areas: [
      { name: '廷根市', note: '序章 / 教程，值夜者据点 / 全科入门' },
      { name: '贝克兰德·东区', note: '贫民区、工业区 / 数据结构·分层、数理统计' },
      { name: '贝克兰德·西区', note: '贵族区 / 线性代数、概率论' },
      { name: '贝克兰德·码头区', note: '港口、出海口 / 图论、栈·队列' },
      { name: '皇后区', note: '王室、政府 / 操作系统·调度' },
      { name: '洛斯特港', note: '华侨聚居区，隐藏支线 / 综合' }
    ]
  },
  {
    id: 'intis',
    name: '因蒂斯共和国',
    map: intis,
    pos: { x: 34, y: 52 },
    intro: '工业与革命中心，蒸汽与浪漫之国',
    places: ['特里尔', '工业区', '艺术区', '革命广场', '旧贵族区', '罗塞尔遗产遗迹'],
    positioning: '第二幕主舞台，序列 6–4，对应法国，工业革命与革命思想中心，首都特里尔（对应巴黎）。',
    knowledge: '组成原理 · 算法 · 高等数学（傅里叶 / 级数） · 线性代数（投影） · 概率论 · 数理统计',
    areas: [
      { name: '工业区', note: '蒸汽机总厂（组成原理·流水线）、机械公会（门电路）、铁路枢纽（图·铁路网）、电报局（编码）' },
      { name: '艺术区', note: '大歌剧院（高数·傅里叶级数）、美术馆（线代·投影变换）、音乐厅（高数·频率/级数）' },
      { name: '革命广场', note: '革命广场（算法·分治）、议会厅（概率·投票博弈）、罗塞尔纪念柱（算法·最优化）' },
      { name: '旧贵族区', note: '旧贵族宅邸（概率·博弈）、沙龙（条件概率）' },
      { name: '罗塞尔遗产遗迹', note: '罗塞尔纪念馆（组成原理）、地下实验室（密码/算法）、罗塞尔日记（编码/解密）' }
    ]
  },
  {
    id: 'sonia',
    name: '苏尼亚海',
    map: sonia,
    pos: { x: 44, y: 36 },
    intro: '海上冒险带，海盗与风暴的舞台',
    places: ['罗思德群岛', '班西港', '拜亚姆', '海盗航线', '风暴海域'],
    positioning: '第二幕航海带，序列 6–4，连接鲁恩与因蒂斯的海上枢纽，冒险家与海盗的舞台。',
    knowledge: '数据结构（栈 / 图） · 算法（最短路 / 图遍历） · 操作系统（资源调度） · 概率论 · 数理统计',
    areas: [
      { name: '班西港', note: '码头仓库（栈 LIFO）、灯塔（图·航线）、补给站（资源调度）、海员酒馆（概率·交易）' },
      { name: '拜亚姆', note: '海神庙（概率·随机）、港口市场（期望·估价）、风暴教会教堂（图论）' },
      { name: '罗思德群岛', note: '主岛（图·连通性）、海峡（最短路）、废弃灯塔（图遍历）' },
      { name: '海盗航线', note: '海盗船队（算法·最优策略）、宝藏岛（概率·搜寻）' },
      { name: '风暴海域', note: '风暴区（概率·风险期望）、暗礁群（图·最短路绕行）、沉船（综合）' }
    ]
  },
  {
    id: 'feysac',
    name: '弗萨克帝国',
    map: feysac,
    pos: { x: 62, y: 20 },
    intro: '北境军事帝国，严寒与钢铁之国',
    places: ['帝都', '北境要塞', '军工厂', '战神神殿', '冻土荒原'],
    positioning: '第三幕主舞台，序列 5–3，对应俄国，北境军事帝国，严寒与钢铁之国。',
    knowledge: '操作系统（调度 / 死锁 / 同步 / 内存分配） · 组成原理（流水线） · 算法 · 概率论 · 高等数学 · 数据结构',
    areas: [
      { name: '帝都', note: '皇宫（优先级调度）、军事参谋部（进程调度·资源分配）、战神教堂（概率·博弈）、军营（并发·同步）' },
      { name: '北境要塞', note: '城墙（数据结构·图）、哨塔（图·连通·算法）、军械库（死锁·资源争抢）' },
      { name: '军工厂', note: '兵工厂（组成原理·指令流水线）、蒸汽炮台（组成原理·运算器）' },
      { name: '战神神殿', note: '神殿（算法·最优策略）、竞技场（算法·博弈·概率）' },
      { name: '冻土荒原', note: '冰原（高数·连续/极限）、废弃营地（算法·最短路·概率）' }
    ]
  },
  {
    id: 'feneport',
    name: '费内波特王国',
    map: feneport,
    pos: { x: 46, y: 64 },
    intro: '贸易商业王国，数据与决策之城',
    places: ['大港口', '商业区', '金融区', '海上贸易航线'],
    positioning: '第三幕主舞台，序列 4–3（半神阶段），对应南欧 / 意大利，贸易与商业王国。',
    knowledge: '数理统计 · 概率论（期望 / 方差 / 分布 / 博弈） · 数据结构 · 图论 · 算法 · 高等数学 · 线性代数',
    areas: [
      { name: '首都', note: '大市场（统计·期望估价）、交易所（期望·套利）、银行（最优决策）' },
      { name: '大港口', note: '码头（栈 LIFO）、仓库（数据结构·哈希/队列）、海关（统计·抽样检验）' },
      { name: '商业区', note: '市场（统计·估值）、拍卖行（概率·博弈）' },
      { name: '金融区', note: '银行（高数·级数/复利）、保险社（概率·分布/方差）、证券交易所（统计·期望/方差·线代）' },
      { name: '海上贸易航线', note: '商路（图论·最短路）、商船队（算法·最优路径）' }
    ]
  },
  {
    id: 'south',
    name: '南大陆',
    map: south,
    pos: { x: 24, y: 76 },
    intro: '殖民地荒野，探索与开拓之地',
    places: ['殖民港', '雨林', '原住民聚落', '内陆遗迹'],
    positioning: '中段探索区域，序列 5–4，对应殖民地 / 异域，探索与开拓的荒野。',
    knowledge: '数据结构（栈） · 算法（图论：DFS/BFS、最短路、连通性、最小生成树） · 操作系统（调度） · 概率论',
    areas: [
      { name: '殖民港', note: '港口（栈 LIFO 装卸）、殖民者据点（资源调度）' },
      { name: '雨林', note: '丛林（图遍历 DFS/BFS）、河流（图·最短路）' },
      { name: '原住民聚落', note: '聚落（综合·跨学科）、祭祀地（概率·随机）' },
      { name: '内陆遗迹', note: '遗迹（图遍历·算法）、古代神庙（综合）' }
    ]
  },
  {
    id: 'forsaken',
    name: '神弃之地',
    map: forsaken,
    pos: { x: 74, y: 66 },
    intro: '永远黑暗的终局之地，最后决战舞台',
    places: ['白银城', '黑暗荒原', '无光之谷', '神弃核心'],
    positioning: '终局高难区域，序列 3–0（天使阶 → 真神），永远黑暗的荒芜之地，最终决战舞台。',
    knowledge: '全科综合：高等数学（极限/无穷） · 线性代数（特征值） · 组成原理（抽象层次） · 操作系统 · 算法（递归/NP） · 概率论 · 数理统计 · 数据结构',
    areas: [
      { name: '白银城', note: '城墙（数据结构·图）、圣所（高数·极限、线代·特征）、图书馆（全科）、议会（算法·决策·概率）、居民区（统计·生存分析）' },
      { name: '黑暗荒原', note: '荒原（图·最短路、概率·风险）、古代遗迹（组成原理·抽象层次·算法）、怪物巢穴（算法·对抗·概率）' },
      { name: '无光之谷', note: '深渊（递归·NP 难题）、诅咒之地（综合证明）' },
      { name: '神弃核心', note: '源质之地（全科本质统一）、最终 Boss（跨学科综合）' }
    ]
  },
  {
    id: 'spirit',
    name: '灵界与星界',
    map: spirit,
    pos: { x: 78, y: 28 },
    intro: '非欧几里得的抽象空间，空间变换的极致',
    places: ['灵界', '星界', '灵界浅层', '灵界深层', '神国', '外神领域'],
    positioning: '贯穿中高序列的特殊空间，序列 5–0，抽象层次与空间变换的极致（"非欧几里得"抽象空间）。',
    knowledge: '线性代数（基变换 / 线性映射 / 高维 / 特征值） · 组成原理（抽象层次） · 算法 · 概率论 · 数据结构',
    areas: [
      { name: '灵界浅层', note: '灵界通道（线代·基变换）、历史投影（递归/回溯）、灵界之雾（概率·路径）' },
      { name: '灵界深层', note: '灵界迷宫（图·高维·线代）、灵界生物（算法·概率）、抽象断层（组成原理·抽象层次）' },
      { name: '星界', note: '星空（线代·高维）、神国（线代·特征值/不变量）、外神领域（综合）' }
    ]
  }
]

export function regionById(id) {
  return regions.find(r => r.id === id)
}

// 模糊搜索：支持只输入一部分（精确 > 前缀 > 包含），返回所有命中的「地点 + 所属区域」
export function searchPlaces(keyword) {
  const kw = (keyword || '').trim().toLowerCase()
  if (!kw) return []

  const pool = []
  for (const r of regions) {
    for (const p of r.places) {
      pool.push({ place: p, region: r })
    }
  }

  const rank = (s) => {
    const t = s.toLowerCase()
    if (t === kw) return 0
    if (t.startsWith(kw)) return 1
    if (t.includes(kw)) return 2
    return -1
  }

  return pool
    .map(item => ({ place: item.place, region: item.region, r: rank(item.place) }))
    .filter(x => x.r >= 0)
    .sort((a, b) => a.r - b.r || a.place.length - b.place.length)
    .map(({ place, region }) => ({ place, region }))
}

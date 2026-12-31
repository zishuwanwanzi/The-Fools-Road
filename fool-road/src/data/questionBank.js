// 408 选择题题库（数据结构 / 算法设计 / 操作系统 / 计算机组成原理）
// 用途：
//   1) 无尽试炼（爬塔）答题战斗：按 IRT 难度抽题，配合 towerAskedIds 保证一轮内不重复；
//   2) 推荐题目池：/api/recommend/questions 与 AI 实验室相似题推荐语料。
// 字段：id 唯一；subject 学科中文名（与游戏八学科一致）；subjectKey 学科 key；
//       difficulty 难度标度（-1 简单 / 0 中档 / 1 较难）；question 题干；
//       options 四个选项；answer 正确选项下标 0~3；explain 解析。
export const questionBank = [
  // ==================== 数据结构 70 题 ====================
  { id: 'ds-001', subject: '数据结构', subjectKey: 'dataStructure', difficulty: -1, question: '栈这种数据结构的基本特点是？', options: ['两端都可以进出', '后进先出', '先进先出', '随机存取'], answer: 1, explain: '栈只允许在一端（栈顶）插入和删除，满足后进先出（LIFO）。' }
  ,
  { id: 'ds-002', subject: '数据结构', subjectKey: 'dataStructure', difficulty: -1, question: '队列的基本特点是？', options: ['随机存取', '后进先出', '先进先出', '只能从中间插入'], answer: 2, explain: '队列在队尾插入、队头删除，满足先进先出（FIFO）。' }
  ,
  { id: 'ds-003', subject: '数据结构', subjectKey: 'dataStructure', difficulty: -1, question: '使用二分查找的前提条件是什么？', options: ['数据无序但可以随机访问', '数据无序且用链表存储', '数据有序但只能用链表存储', '数据有序且支持随机访问'], answer: 3, explain: '二分查找每次用中间位置缩小范围，要求数据有序且能随机访问（顺序存储）。' }
  ,
  { id: 'ds-004', subject: '数据结构', subjectKey: 'dataStructure', difficulty: -1, question: '在顺序表中按位置访问第 i 个元素的时间复杂度是？', options: ['O(1)', 'O(log n)', 'O(n²)', 'O(n)'], answer: 0, explain: '顺序表元素连续存放，可按首地址直接计算位置，随机访问为 O(1)。' }
  ,
  { id: 'ds-005', subject: '数据结构', subjectKey: 'dataStructure', difficulty: -1, question: '在单链表中查找第 i 个元素的时间复杂度是？', options: ['O(1)', 'O(n)', 'O(log n)', 'O(n²)'], answer: 1, explain: '单链表只能从头结点沿指针顺序查找，最坏需要遍历 n 个结点，复杂度 O(n)。' }
  ,
  { id: 'ds-006', subject: '数据结构', subjectKey: 'dataStructure', difficulty: -1, question: '一棵满二叉树第 k 层（根为第 1 层）上最多有多少个结点？', options: ['2^k', 'k', '2^(k-1)', '2^k - 1'], answer: 2, explain: '第 1 层 1 个，第 2 层 2 个……第 k 层最多 2^(k-1) 个结点。' }
  ,
  { id: 'ds-007', subject: '数据结构', subjectKey: 'dataStructure', difficulty: -1, question: '任意一棵非空二叉树中，叶子结点数 n0 与度为 2 的结点数 n2 的关系是？', options: ['n0 = n2 - 1', 'n0 = n2', 'n0 = 2n2', 'n0 = n2 + 1'], answer: 3, explain: '由结点数关系与边数关系可推出 n0 = n2 + 1。' }
  ,
  { id: 'ds-008', subject: '数据结构', subjectKey: 'dataStructure', difficulty: -1, question: '具有 n 个结点的完全二叉树的深度（根为第 1 层）是？', options: ['⌊log₂n⌋ + 1', '2ⁿ', 'n / 2', '⌈log₂n⌉'], answer: 0, explain: '完全二叉树层序编号，深度为 ⌊log₂n⌋ + 1。' }
  ,
  { id: 'ds-009', subject: '数据结构', subjectKey: 'dataStructure', difficulty: -1, question: '用邻接矩阵存储含 n 个顶点的图，需要的存储空间是？', options: ['O(n)', 'O(n²)', 'O(n log n)', 'O(n + e)'], answer: 1, explain: '邻接矩阵是 n×n 矩阵，空间复杂度为 O(n²)，与边数无关。' }
  ,
  { id: 'ds-010', subject: '数据结构', subjectKey: 'dataStructure', difficulty: -1, question: '含 n 个顶点的无向连通图至少有多少条边？', options: ['n', 'n + 1', 'n - 1', 'n(n-1)/2'], answer: 2, explain: '连通图最少是一棵树，树恰有 n - 1 条边。' }
  ,
  { id: 'ds-011', subject: '数据结构', subjectKey: 'dataStructure', difficulty: -1, question: '下列排序算法中，属于稳定排序的是？', options: ['直接选择排序', '快速排序', '堆排序', '直接插入排序'], answer: 3, explain: '直接插入排序只移动严格大于当前元素的记录，相等元素相对次序不变，是稳定的。' }
  ,
  { id: 'ds-012', subject: '数据结构', subjectKey: 'dataStructure', difficulty: -1, question: '快速排序的平均时间复杂度是？', options: ['O(n log n)', 'O(log n)', 'O(n)', 'O(n²)'], answer: 0, explain: '快速排序平均每次划分较均衡，平均时间复杂度为 O(n log n)。' }
  ,
  { id: 'ds-013', subject: '数据结构', subjectKey: 'dataStructure', difficulty: -1, question: '堆排序的辅助空间复杂度是？', options: ['O(log n)', 'O(1)', 'O(n)', 'O(n log n)'], answer: 1, explain: '堆排序在原数组上就地调整，只需常数级辅助空间。' }
  ,
  { id: 'ds-014', subject: '数据结构', subjectKey: 'dataStructure', difficulty: -1, question: '在装填因子适当的情况下，散列表（哈希表）查找的平均时间复杂度是？', options: ['O(log n)', 'O(n²)', 'O(1)', 'O(n)'], answer: 2, explain: '哈希函数把关键字映射到地址，平均情况下查找、插入、删除均为 O(1)。' }
  ,
  { id: 'ds-015', subject: '数据结构', subjectKey: 'dataStructure', difficulty: -1, question: '字符串（串）的定义是？', options: ['由数字组成的无限序列', '只能是英文字母的集合', '树形结构', '由零个或多个字符组成的有限序列'], answer: 3, explain: '串是由零个或多个字符组成的有限序列，长度可以为 0（空串）。' }
  ,
  { id: 'ds-016', subject: '数据结构', subjectKey: 'dataStructure', difficulty: -1, question: '递归算法通常借助哪种数据结构实现？', options: ['栈', '图', '队列', '哈希表'], answer: 0, explain: '递归调用需要保存返回地址与局部变量，系统用调用栈实现。' }
  ,
  { id: 'ds-017', subject: '数据结构', subjectKey: 'dataStructure', difficulty: -1, question: '广义表与线性表的主要区别是？', options: ['两者完全相同', '广义表的元素可以是子表', '广义表只能存整数', '线性表元素可以是子表'], answer: 1, explain: '广义表的元素既可以是原子也可以是子表，因此可以嵌套。' }
  ,
  { id: 'ds-018', subject: '数据结构', subjectKey: 'dataStructure', difficulty: -1, question: '顺序队列在多次入队、出队后出现“假溢出”的原因是？', options: ['队头指针超过队尾指针', '内存不足', '队尾指针到达数组末端但队头有空位', '队列真的满了'], answer: 2, explain: '顺序队列出队不移动元素，队尾到数组末端时前面虽有空位却无法再用，即假溢出，可用循环队列解决。' }
  ,
  { id: 'ds-019', subject: '数据结构', subjectKey: 'dataStructure', difficulty: -1, question: '堆（heap）在逻辑上是一棵什么树？', options: ['线索二叉树', '满二叉树', '二叉排序树', '完全二叉树'], answer: 3, explain: '堆用数组存储，逻辑上是一棵完全二叉树，满足堆序性质。' }
  ,
  { id: 'ds-020', subject: '数据结构', subjectKey: 'dataStructure', difficulty: -1, question: '一个有向图能够进行拓扑排序的充分必要条件是？', options: ['图中没有环', '图是连通图', '图是无向图', '图中有环'], answer: 0, explain: '拓扑排序要求先后关系不自相矛盾，有向无环图（DAG）才存在拓扑序列。' }
  ,
  { id: 'ds-021', subject: '数据结构', subjectKey: 'dataStructure', difficulty: 0, question: '循环队列存放于 length 个元素的数组中，牺牲一个单元区分队空队满时，队满条件是？', options: ['front == rear', '(rear + 1) % length == front', 'front == 0', 'rear == length'], answer: 1, explain: '队空是 front == rear，牺牲一个空单元后队满为 (rear + 1) % length == front。' }
  ,
  { id: 'ds-022', subject: '数据结构', subjectKey: 'dataStructure', difficulty: 0, question: '图的深度优先遍历（DFS）通常借助哪种结构实现？', options: ['优先队列', '队列', '栈（或递归）', '堆'], answer: 2, explain: 'DFS 一路深入，回退时恢复现场，天然对应栈/递归；BFS 用队列。' }
  ,
  { id: 'ds-023', subject: '数据结构', subjectKey: 'dataStructure', difficulty: 0, question: '用邻接表存储含 n 个顶点、e 条边的无向图，表头向量和边表结点合计空间为？', options: ['O(n)', 'O(n × e)', 'O(e)', 'O(n + e)'], answer: 3, explain: '表头 O(n)，无向图每条边在边表中存两份共 O(e)，合计 O(n + e)。' }
  ,
  { id: 'ds-024', subject: '数据结构', subjectKey: 'dataStructure', difficulty: 0, question: 'KMP 算法中 next 数组（前缀函数）记录的是？', options: ['模式串每个位置之前的最长相等前后缀长度', '模式串的字符个数', '主串的字符位置', '每个字符的 ASCII 码'], answer: 0, explain: 'next 数组记录模式串前缀的最长相等真前后缀长度，失配时据此移动模式串。' }
  ,
  { id: 'ds-025', subject: '数据结构', subjectKey: 'dataStructure', difficulty: 0, question: '已知一棵二叉树的先序遍历和中序遍历序列，能否唯一确定这棵二叉树？', options: ['只有满二叉树可以', '能', '不能，可能不唯一', '只能确定叶子结点'], answer: 1, explain: '先序确定根，中序按根划分左右子树，递归即可唯一确定二叉树。' }
  ,
  { id: 'ds-026', subject: '数据结构', subjectKey: 'dataStructure', difficulty: 0, question: '已知一棵二叉树的后序遍历和中序遍历序列，能否唯一确定这棵二叉树？', options: ['只有完全二叉树可以', '只能确定层序', '能', '不能'], answer: 2, explain: '后序最后一个结点是根，再由中序划分左右子树，可唯一确定。' }
  ,
  { id: 'ds-027', subject: '数据结构', subjectKey: 'dataStructure', difficulty: 0, question: '已知一棵二叉树的先序遍历和后序遍历序列，能否唯一确定这棵二叉树？', options: ['必须先转为满二叉树', '只有叶子结点能确定', '一定能', '一般不能唯一确定'], answer: 3, explain: '先序+后序能确定根，但无法区分只有一个孩子时该孩子在左还是右，故一般不唯一。' }
  ,
  { id: 'ds-028', subject: '数据结构', subjectKey: 'dataStructure', difficulty: 0, question: '高度为 h 的完全二叉树至少有？', options: ['2^(h-1) 个结点', '2^h - 1 个结点', 'h 个结点', '2h 个结点'], answer: 0, explain: '高度 h 的完全二叉树前 h-1 层全满至少 2^(h-1)-1 个，第 h 层至少 1 个，共 2^(h-1) 个。' }
  ,
  { id: 'ds-029', subject: '数据结构', subjectKey: 'dataStructure', difficulty: 0, question: '完全二叉树按层序从 1 开始编号，编号为 i 的结点若有左孩子，其编号是？', options: ['i + 1', '2i', '2i + 1', 'i / 2'], answer: 1, explain: '完全二叉树层序编号中，i 的左孩子为 2i，右孩子为 2i+1，双亲为 ⌊i/2⌋。' }
  ,
  { id: 'ds-030', subject: '数据结构', subjectKey: 'dataStructure', difficulty: 0, question: '对二叉排序树（BST）进行哪种遍历可以得到递增有序序列？', options: ['先序遍历', '后序遍历', '中序遍历', '层序遍历'], answer: 2, explain: 'BST 左子树 < 根 < 右子树，中序遍历（左-根-右）结果递增有序。' }
  ,
  { id: 'ds-031', subject: '数据结构', subjectKey: 'dataStructure', difficulty: 0, question: '平衡二叉树（AVL 树）中任一结点的平衡因子绝对值不超过？', options: ['2', 'log n', '0', '1'], answer: 3, explain: '平衡因子 = 左子树高度 - 右子树高度，AVL 树要求其绝对值 ≤ 1。' }
  ,
  { id: 'ds-032', subject: '数据结构', subjectKey: 'dataStructure', difficulty: 0, question: '向大根堆插入新元素后，恢复堆性质的操作是？', options: ['自下而上调整（上滤）', '先序遍历', '逆序数组', '自上而下筛选（下滤）'], answer: 0, explain: '插入放在数组末尾，自下而上与双亲比较交换（上滤）；删除堆顶才用下滤。' }
  ,
  { id: 'ds-033', subject: '数据结构', subjectKey: 'dataStructure', difficulty: 0, question: '广度优先生成树（BFS 生成树）的特点是？', options: ['一定是边权最小的生成树', '一定是深度最小的生成树', '一定是二叉树', '一定唯一'], answer: 1, explain: 'BFS 按距源点层数由近及远生成树，高度/路径长度最小；与边权无关。' }
  ,
  { id: 'ds-034', subject: '数据结构', subjectKey: 'dataStructure', difficulty: 0, question: 'Prim 算法求最小生成树更适合哪类图？', options: ['带负权环的图', '稠密图', '稀疏图', '有向图'], answer: 2, explain: 'Prim 复杂度 O(n²)（与边数关系小），适合稠密图；Kruskal O(e log e) 适合稀疏图。' }
  ,
  { id: 'ds-035', subject: '数据结构', subjectKey: 'dataStructure', difficulty: 0, question: 'Kruskal 算法求最小生成树的核心步骤是？', options: ['从任一顶点出发不断加最近顶点', '按层序遍历图', '对顶点排序', '按边权从小到大选边，不成环则加入'], answer: 3, explain: 'Kruskal 按边权升序枚举边，用并查集判断是否成环，不成环则加入。' }
  ,
  { id: 'ds-036', subject: '数据结构', subjectKey: 'dataStructure', difficulty: 0, question: '拓扑排序算法中常用的辅助数据结构是？', options: ['栈或队列', '哈希表', '平衡树', '大根堆'], answer: 0, explain: '用入度数组和栈/队列依次输出入度为 0 的顶点，均可完成拓扑排序。' }
  ,
  { id: 'ds-037', subject: '数据结构', subjectKey: 'dataStructure', difficulty: 0, question: 'AOE 网中的关键路径是指？', options: ['边数最少的路径', '从源点到汇点的最长路径', '从源点到汇点的最短路径', '任意两顶点间路径'], answer: 1, explain: '关键路径是源点到汇点路径长度最长的路径，决定整个工程最短工期。' }
  ,
  { id: 'ds-038', subject: '数据结构', subjectKey: 'dataStructure', difficulty: 0, question: '散列表解决冲突的拉链法（链地址法）是指？', options: ['冲突时丢弃该记录', '冲突时顺序探测下一个空位', '同义词记录放在同一个链表中', '冲突时重新哈希到原位置'], answer: 2, explain: '链地址法将所有哈希地址相同的记录链接成同一条链表。' }
  ,
  { id: 'ds-039', subject: '数据结构', subjectKey: 'dataStructure', difficulty: 0, question: '对有序表进行折半查找时，查找失败时最多需要比较多少次（n 个元素）？', options: ['n/2', '2n', 'n', '⌊log₂n⌋ + 1'], answer: 3, explain: '折半查找判定树高度为 ⌊log₂n⌋ + 1，失败时最多比较树高次。' }
  ,
  { id: 'ds-040', subject: '数据结构', subjectKey: 'dataStructure', difficulty: 0, question: '分块查找（索引顺序查找）要求数据满足？', options: ['块间有序、块内可以无序', '块间有序且块内有序', '块间无序、块内有序', '全部无序'], answer: 0, explain: '分块查找要求块间按块最大关键字有序（或块间有序），块内元素顺序任意。' }
  ,
  { id: 'ds-041', subject: '数据结构', subjectKey: 'dataStructure', difficulty: 0, question: 'B 树（B-tree）中所有叶结点（失败结点）都位于？', options: ['任意位置', '同一层', '只能是第 2 层', '不同层'], answer: 1, explain: 'B 树所有叶结点都在同一层，保证查找路径等长。' }
  ,
  { id: 'ds-042', subject: '数据结构', subjectKey: 'dataStructure', difficulty: 0, question: '快速排序在下列哪种情况下最坏时间复杂度达到 O(n²)？', options: ['随机分布的数据', '元素个数很少', '待排序列已基本有序且选端点为基准', '每次划分都较均衡'], answer: 2, explain: '选首/尾元素为基准，序列有序时每次划分极不均衡，递归深度 n，复杂度 O(n²)。' }
  ,
  { id: 'ds-043', subject: '数据结构', subjectKey: 'dataStructure', difficulty: 0, question: '二路归并排序的辅助空间复杂度是？', options: ['O(log n)', 'O(1)', 'O(n²)', 'O(n)'], answer: 3, explain: '归并需要与原数组等长的临时数组，辅助空间 O(n)。' }
  ,
  { id: 'ds-044', subject: '数据结构', subjectKey: 'dataStructure', difficulty: 0, question: '下列排序方法中，属于稳定排序且时间复杂度为 O(d(n+r)) 的是？', options: ['基数排序', '希尔排序', '堆排序', '快速排序'], answer: 0, explain: '基数排序按位稳定分配收集，时间 O(d(n+r))；其余三者均不稳定。' }
  ,
  { id: 'ds-045', subject: '数据结构', subjectKey: 'dataStructure', difficulty: 0, question: '对已基本有序（完全有序）的表，直接插入排序最好时间复杂度是？', options: ['O(n²)', 'O(n)', 'O(n log n)', 'O(1)'], answer: 1, explain: '已有序时每次只需比较一次且无需移动，总比较 O(n)，时间复杂度 O(n)。' }
  ,
  { id: 'ds-046', subject: '数据结构', subjectKey: 'dataStructure', difficulty: 0, question: '简单选择排序对 n 个元素排序，关键字的比较次数是？', options: ['n²', 'n log n', 'n(n-1)/2', 'n - 1'], answer: 2, explain: '第 i 趟从剩余 n-i 个元素中选最小需比较 n-i 次，总比较次数为 n(n-1)/2，与初始序列无关。' }
  ,
  { id: 'ds-047', subject: '数据结构', subjectKey: 'dataStructure', difficulty: 0, question: '折半插入排序相比直接插入排序减少了什么？', options: ['两者都不变', '移动次数，比较次数不变', '两者都减少', '比较次数，但移动次数不变'], answer: 3, explain: '用折半查找定位插入位置减少比较次数；仍需后移元素，移动次数不变。' }
  ,
  { id: 'ds-048', subject: '数据结构', subjectKey: 'dataStructure', difficulty: 0, question: '朴素模式匹配（BF 算法）在最坏情况下的时间复杂度是？', options: ['O(nm)', 'O(n)', 'O(n + m)', 'O(log n)'], answer: 0, explain: '主串长度 n，模式串长度 m，失配时主串指针回退，最坏比较 O(nm) 次。' }
  ,
  { id: 'ds-049', subject: '数据结构', subjectKey: 'dataStructure', difficulty: 0, question: '二维数组 A[m][n] 按行优先顺序存储，元素 A[i][j]（0 起）的存储位置为？', options: ['LOC(A[0][0]) + (j*m + i)*L', 'LOC(A[0][0]) + (i*n + j)*L', 'LOC(A[0][0]) + (i*m + j)*L', 'LOC(A[0][0]) + (i + j)*L'], answer: 1, explain: '按行优先，前 i 行每行 n 个元素，A[i][j] 是第 i*n+j 个元素，每个占 L 字节。' }
  ,
  { id: 'ds-050', subject: '数据结构', subjectKey: 'dataStructure', difficulty: 0, question: '稀疏矩阵采用三元组表存储的缺点主要是？', options: ['无法表示非零元素', '不能进行矩阵运算', '失去随机存取特性', '浪费空间'], answer: 2, explain: '三元组只存非零元并压缩空间，但失去按位置直接随机访问的能力。' }
  ,
  { id: 'ds-051', subject: '数据结构', subjectKey: 'dataStructure', difficulty: 1, question: '具有 n 个结点的完全二叉树（编号 1~n），编号为 i 的结点没有左孩子当且仅当？', options: ['2i + 1 > n', 'i > n/2 且 i 为奇数', 'i = n', '2i > n'], answer: 3, explain: '左孩子编号为 2i，若 2i > n 则不存在左孩子（此时必然也没有右孩子）。' }
  ,
  { id: 'ds-052', subject: '数据结构', subjectKey: 'dataStructure', difficulty: 1, question: '构造哈夫曼树时，每次合并（ ）的两个结点？', options: ['权值最小', '路径最长', '权值最大', '深度最大'], answer: 0, explain: '哈夫曼算法每次选当前权值最小的两棵树合并，使带权路径长度最小。' }
  ,
  { id: 'ds-053', subject: '数据结构', subjectKey: 'dataStructure', difficulty: 1, question: '并查集使用路径压缩与按秩合并后，单次操作的均摊时间复杂度约为？', options: ['O(1)', 'O(α(n))（近似常数）', 'O(n)', 'O(log n)'], answer: 1, explain: 'Tarjan 证明路径压缩 + 按秩合并的均摊代价为 O(α(n))，反阿克曼函数近似常数。' }
  ,
  { id: 'ds-054', subject: '数据结构', subjectKey: 'dataStructure', difficulty: 1, question: 'Dijkstra 算法不能直接处理下列哪种图？', options: ['无向正权图', '连通图', '存在负权边的图', '有向正权图'], answer: 2, explain: 'Dijkstra 基于贪心，假设已确定顶点的最短距离不会再变小，负权边会破坏该性质。' }
  ,
  { id: 'ds-055', subject: '数据结构', subjectKey: 'dataStructure', difficulty: 1, question: 'Floyd 算法求任意两点间最短路的时间复杂度是？', options: ['O(e log n)', 'O(n)', 'O(n²)', 'O(n³)'], answer: 3, explain: 'Floyd 是三重循环的动态规划，时间复杂度 O(n³)，空间 O(n²)。' }
  ,
  { id: 'ds-056', subject: '数据结构', subjectKey: 'dataStructure', difficulty: 1, question: 'AOE 网中，事件最早发生时间 ve(k) 的计算方式是？', options: ['从源点顺推取所有入边路径的最大值', '从汇点逆推取最小', '任意取一条路径', '取入边权值之和的平均'], answer: 0, explain: 've(k) 是从源点到顶点 k 的最长路径长度，按拓扑序顺推取各前驱最大值。' }
  ,
  { id: 'ds-057', subject: '数据结构', subjectKey: 'dataStructure', difficulty: 1, question: '设 A 是含 n 个顶点的有向图的邻接矩阵，则 A^k 中元素 (i,j) 表示？', options: ['i 到 j 是否有边', '从 i 到 j 长度为 k 的路径条数', '顶点 i 和 j 是否连通', '从 i 到 j 的最短距离'], answer: 1, explain: '矩阵乘法计数路径，A^k 的 (i,j) 等于从 i 到 j 长度恰为 k 的路径数目。' }
  ,
  { id: 'ds-058', subject: '数据结构', subjectKey: 'dataStructure', difficulty: 1, question: 'n 个结点的二叉链表中，空指针域的个数是？', options: ['n - 1', 'n', 'n + 1', '2n'], answer: 2, explain: '共 2n 个指针域，非空指针域等于边数 n-1，故空指针域为 2n-(n-1)=n+1。' }
  ,
  { id: 'ds-059', subject: '数据结构', subjectKey: 'dataStructure', difficulty: 1, question: '在中序线索二叉树中，若某结点有右孩子，则其中序后继是？', options: ['右孩子', '右子树中最右下的结点', '双亲结点', '右子树中最左下的结点'], answer: 3, explain: '中序“左-根-右”，右子树最先被访问的是其最左下方的结点，即中序后继。' }
  ,
  { id: 'ds-060', subject: '数据结构', subjectKey: 'dataStructure', difficulty: 1, question: '向大根堆插入元素并上滤时，最多需要比较和交换的次数与什么有关？', options: ['堆的高度 O(log n)', '堆的叶子数', '固定 1 次', '堆中元素个数 O(n)'], answer: 0, explain: '上滤沿双亲路径向上，最多经过树高 O(log n) 层。' }
  ,
  { id: 'ds-061', subject: '数据结构', subjectKey: 'dataStructure', difficulty: 1, question: '对 n 个元素进行二路归并排序，需要的归并趟数是？', options: ['n', '⌈log₂n⌉', 'n/2', 'n²'], answer: 1, explain: '每趟归并相邻两个长度为 len 的有序段，长度翻倍，共需 ⌈log₂n⌉ 趟。' }
  ,
  { id: 'ds-062', subject: '数据结构', subjectKey: 'dataStructure', difficulty: 1, question: '外部排序中，败者树的主要作用是？', options: ['进行哈希', '替代磁盘', '加速多路归并中选择最小关键字', '减少内存占用'], answer: 2, explain: '败者树保存兄弟比较的败者，k 路归并选出最小元素只需比较 log k 次，提高归并速度。' }
  ,
  { id: 'ds-063', subject: '数据结构', subjectKey: 'dataStructure', difficulty: 1, question: '外部排序中“置换-选择排序”的目的是？', options: ['减少磁盘数量', '将归并改为排序', '计算哈希值', '生成更长的初始归并段'], answer: 3, explain: '置换-选择排序利用工作区边读边写，可产生长度超过内存容量的初始归并段，减少归并趟数。' }
  ,
  { id: 'ds-064', subject: '数据结构', subjectKey: 'dataStructure', difficulty: 1, question: 'KMP 算法的总时间复杂度是？', options: ['O(n + m)', 'O(nm)', 'O(m²)', 'O(n log m)'], answer: 0, explain: 'KMP 求 next 数组 O(m)，匹配时主串指针不回退 O(n)，总时间 O(n+m)。' }
  ,
  { id: 'ds-065', subject: '数据结构', subjectKey: 'dataStructure', difficulty: 1, question: '散列表的装填因子 α 定义为？', options: ['散列表长度 / 记录数', '记录数 / 散列表长度', '关键字数 / 冲突数', '冲突数 / 记录数'], answer: 1, explain: '装填因子 α = 表中记录数 / 散列表长度，越大冲突越多，平均查找长度越长。' }
  ,
  { id: 'ds-066', subject: '数据结构', subjectKey: 'dataStructure', difficulty: 1, question: '快速排序递归调用的栈空间最坏情况下为？', options: ['O(n²)', 'O(1)', 'O(n)', 'O(log n)'], answer: 2, explain: '每次划分极不均衡（如已有序且取端点基准）时递归深度 n，栈空间 O(n)。' }
  ,
  { id: 'ds-067', subject: '数据结构', subjectKey: 'dataStructure', difficulty: 1, question: '删除大根堆堆顶元素后，恢复堆性质的方法是？', options: ['对堆重新排序', '把最后一个元素移到堆顶，再自下而上调整', '直接删除堆顶即可', '把最后一个元素移到堆顶，再自上而下筛选'], answer: 3, explain: '堆顶删除后用末尾元素填补，然后与其较大的孩子比较向下调整（下滤）。' }
  ,
  { id: 'ds-068', subject: '数据结构', subjectKey: 'dataStructure', difficulty: 1, question: '一个有向图的强连通分量是指？', options: ['任意两点相互可达的极大子图', '不含环的子图', '边数最多的子图', '删除任一边仍连通的图'], answer: 0, explain: '强连通分量是顶点集为极大子集且其中任意两点互相可达的连通子图。' }
  ,
  { id: 'ds-069', subject: '数据结构', subjectKey: 'dataStructure', difficulty: 1, question: '关于最小生成树，下列说法正确的是？', options: ['图的任意生成树都是最小生成树', '所有边权互不相同时最小生成树唯一', '最小生成树可能有环', '最小生成树一定唯一'], answer: 1, explain: '边权互异时 MST 唯一；若存在相等边权，MST 可能不唯一。生成树必无环。' }
  ,
  { id: 'ds-070', subject: '数据结构', subjectKey: 'dataStructure', difficulty: 1, question: '快速排序一趟划分（以第一个元素为基准）后的结果是？', options: ['整个序列有序', '所有元素逆序', '基准左边元素都小于它、右边都大于它（或相反）', '基准被删除'], answer: 2, explain: '一趟划分把基准放到最终位置，左边元素均不大于基准，右边均不小于基准。' }
  // ==================== 算法设计 70 题 ====================
  ,
  { id: 'al-001', subject: '算法设计', subjectKey: 'algorithm', difficulty: -1, question: '在 n 趋于无穷大时，下列复杂度增长最快的是？', options: ['O(n)', 'O(n²)', 'O(log n)', 'O(n log n)'], answer: 1, explain: '阶数越高增长越快：log n < n < n log n < n²。' }
  ,
  { id: 'al-002', subject: '算法设计', subjectKey: 'algorithm', difficulty: -1, question: '分治法通常包含的三个步骤是？', options: ['编译、链接、运行', '排序、查找、删除', '分解、解决、合并', '输入、处理、输出'], answer: 2, explain: '分治：分解子问题、递归求解子问题、合并子问题结果。' }
  ,
  { id: 'al-003', subject: '算法设计', subjectKey: 'algorithm', difficulty: -1, question: '归并排序的递推式为 T(n) = 2T(n/2) + O(n)，其时间复杂度是？', options: ['O(n²)', 'O(log n)', 'O(n)', 'O(n log n)'], answer: 3, explain: '每层合并总代价 O(n)，共 O(log n) 层，总时间 O(n log n)。' }
  ,
  { id: 'al-004', subject: '算法设计', subjectKey: 'algorithm', difficulty: -1, question: '适合用动态规划求解的问题通常具有的两个性质是？', options: ['最优子结构与重叠子问题', '稳定性与单调性', '互斥与同步', '随机性与无后效性'], answer: 0, explain: '动态规划要求子问题最优解能构成原问题最优解（最优子结构），且子问题被重复求解（重叠子问题）。' }
  ,
  { id: 'al-005', subject: '算法设计', subjectKey: 'algorithm', difficulty: -1, question: '贪心算法的核心思想是？', options: ['枚举所有可能解', '每一步选择当前状态下的局部最优', '随机挑选一个解', '把问题分成相同子问题'], answer: 1, explain: '贪心法在每一步做出局部最优选择，希望由此得到全局最优，需证明贪心选择性质。' }
  ,
  { id: 'al-006', subject: '算法设计', subjectKey: 'algorithm', difficulty: -1, question: '下列算法中属于贪心算法的是？', options: ['Floyd 全源最短路', '归并排序', 'Dijkstra 单源最短路', '0-1 背包动态规划'], answer: 2, explain: 'Dijkstra 每轮选当前距离最小的未确定顶点并松弛，是贪心策略；Floyd 是动态规划。' }
  ,
  { id: 'al-007', subject: '算法设计', subjectKey: 'algorithm', difficulty: -1, question: '在无权图中求单源最短路径，最合适的算法是？', options: ['深度优先搜索', '拓扑排序', '最小生成树', '广度优先搜索'], answer: 3, explain: '无权图边权均为 1，BFS 按层扩展，第一次到达即最短路径。' }
  ,
  { id: 'al-008', subject: '算法设计', subjectKey: 'algorithm', difficulty: -1, question: '拓扑排序只能应用于什么图？', options: ['有向无环图', '完全图', '有向带环图', '无向连通图'], answer: 0, explain: '拓扑排序输出满足所有有向边先后关系的线性序，要求图是有向无环图（DAG）。' }
  ,
  { id: 'al-009', subject: '算法设计', subjectKey: 'algorithm', difficulty: -1, question: '对长度为 n 的有序数组进行二分查找，时间复杂度是？', options: ['O(n log n)', 'O(log n)', 'O(n)', 'O(1)'], answer: 1, explain: '每次比较后排除一半元素，比较次数 O(log n)。' }
  ,
  { id: 'al-010', subject: '算法设计', subjectKey: 'algorithm', difficulty: -1, question: '下列排序算法中，时间复杂度为 O(n log n) 且稳定的是？', options: ['快速排序', '堆排序', '归并排序', '简单选择排序'], answer: 2, explain: '归并排序稳定且最坏/平均均为 O(n log n)；快排与堆排序不稳定。' }
  ,
  { id: 'al-011', subject: '算法设计', subjectKey: 'algorithm', difficulty: -1, question: '原地堆排序的时间复杂度是？', options: ['O(log n)', 'O(n)', 'O(n²)', 'O(n log n)'], answer: 3, explain: '建堆 O(n)，n-1 次调整每次 O(log n)，总时间 O(n log n)。' }
  ,
  { id: 'al-012', subject: '算法设计', subjectKey: 'algorithm', difficulty: -1, question: '冒泡排序在最坏情况下的时间复杂度是？', options: ['O(n²)', 'O(n log n)', 'O(log n)', 'O(n)'], answer: 0, explain: '逆序时每趟需要交换相邻元素，共 n(n-1)/2 次比较，复杂度 O(n²)。' }
  ,
  { id: 'al-013', subject: '算法设计', subjectKey: 'algorithm', difficulty: -1, question: '0-1 背包问题中每件物品可以选取几次？', options: ['任意多次但须贪心', '0 次或 1 次', '无限次', '恰好 1 次'], answer: 1, explain: '0-1 背包每件物品只有“不选（0）”或“选一次（1）”两种状态；无限次是完全背包。' }
  ,
  { id: 'al-014', subject: '算法设计', subjectKey: 'algorithm', difficulty: -1, question: '完全背包问题与 0-1 背包问题的主要区别是？', options: ['物品没有价值', '容量没有限制', '每件物品可选无限次', '每件物品必须全选'], answer: 2, explain: '完全背包中同一物品可以放入任意多次，0-1 背包每种至多一件。' }
  ,
  { id: 'al-015', subject: '算法设计', subjectKey: 'algorithm', difficulty: -1, question: '求两个序列的最长公共子序列（LCS）通常使用什么方法？', options: ['贪心', '分治', '枚举', '动态规划'], answer: 3, explain: 'LCS 满足最优子结构与重叠子问题，用二维动态规划 O(mn) 求解。' }
  ,
  { id: 'al-016', subject: '算法设计', subjectKey: 'algorithm', difficulty: -1, question: '矩阵链乘法问题旨在求？', options: ['矩阵相乘的最少标量乘法次数', '矩阵的逆', '矩阵的行列式', '矩阵乘积的值'], answer: 0, explain: '不同加括号顺序影响标量乘法次数，用区间 DP 求最少次数。' }
  ,
  { id: 'al-017', subject: '算法设计', subjectKey: 'algorithm', difficulty: -1, question: '朴素递归计算斐波那契数列 F(n)=F(n-1)+F(n-2) 的时间复杂度是？', options: ['O(log n)', 'O(2ⁿ)', 'O(n²)', 'O(n)'], answer: 1, explain: '存在大量重复子问题，递归树指数增长；用备忘录/DP 可降到 O(n)。' }
  ,
  { id: 'al-018', subject: '算法设计', subjectKey: 'algorithm', difficulty: -1, question: 'KMP 字符串匹配算法的总时间复杂度是？', options: ['O(n²)', 'O(m²)', 'O(n + m)', 'O(nm)'], answer: 2, explain: '预处理模式串 O(m)，匹配主串指针不回退 O(n)，总计 O(n+m)。' }
  ,
  { id: 'al-019', subject: '算法设计', subjectKey: 'algorithm', difficulty: -1, question: '求最小生成树的经典算法是？', options: ['KMP 算法与 BF 算法', 'Dijkstra 算法与 Floyd 算法', '归并排序与快速排序', 'Prim 算法与 Kruskal 算法'], answer: 3, explain: 'Prim（加点）与 Kruskal（加边）都是最小生成树算法；Dijkstra/Floyd 是最短路。' }
  ,
  { id: 'al-020', subject: '算法设计', subjectKey: 'algorithm', difficulty: -1, question: 'Floyd 算法用于求什么？', options: ['任意两点间最短路径', '拓扑序', '单源最短路', '最小生成树'], answer: 0, explain: 'Floyd 用三重循环做区间/中间点动态规划，求任意两点间最短路。' }
  ,
  { id: 'al-021', subject: '算法设计', subjectKey: 'algorithm', difficulty: 0, question: '递推式 T(n) = T(n/2) + O(1) 的解是？', options: ['O(n)', 'O(log n)', 'O(n log n)', 'O(n²)'], answer: 1, explain: '每次规模减半，共 log n 层，每层常数代价，总 O(log n)（如二分查找）。' }
  ,
  { id: 'al-022', subject: '算法设计', subjectKey: 'algorithm', difficulty: 0, question: '递推式 T(n) = 2T(n/2) + O(1) 的解是？', options: ['O(n log n)', 'O(log n)', 'O(n)', 'O(n²)'], answer: 2, explain: '递归树每层总代价为常数，共 n 个叶子，总 O(n)（如归并排序前的线性递归）。' }
  ,
  { id: 'al-023', subject: '算法设计', subjectKey: 'algorithm', difficulty: 0, question: 'Kadane 算法用于求解什么问题？', options: ['拓扑排序', '最小生成树', '最长公共子序列', '最大子段和'], answer: 3, explain: 'Kadane 用 O(n) 时间求连续子数组最大和，是动态规划思想。' }
  ,
  { id: 'al-024', subject: '算法设计', subjectKey: 'algorithm', difficulty: 0, question: '最长递增子序列（LIS）的朴素动态规划时间复杂度是？', options: ['O(n²)', 'O(n log n)', 'O(2ⁿ)', 'O(n)'], answer: 0, explain: 'dp[i] 需扫描前面所有 j，O(n²)；配合二分可优化到 O(n log n)。' }
  ,
  { id: 'al-025', subject: '算法设计', subjectKey: 'algorithm', difficulty: 0, question: '计算两个长度分别为 m、n 的字符串的编辑距离，动态规划时间复杂度是？', options: ['O(m²)', 'O(mn)', 'O(min(m,n))', 'O(m + n)'], answer: 1, explain: '状态表为 (m+1)×(n+1)，每个状态 O(1) 转移，总 O(mn)。' }
  ,
  { id: 'al-026', subject: '算法设计', subjectKey: 'algorithm', difficulty: 0, question: '用贪心算法找零，面值为 1、3、4 元，要凑出 6 元，贪心结果是 4+1+1（3 枚），最优解是 3+3（2 枚），这说明？', options: ['动态规划不能解此问题', '贪心算法对所有找零问题都最优', '贪心算法不一定得到全局最优解', '3 元硬币不存在'], answer: 2, explain: '该面值体系下贪心选择局部最大的 4 元导致非最优，贪心正确性需证明。' }
  ,
  { id: 'al-027', subject: '算法设计', subjectKey: 'algorithm', difficulty: 0, question: '活动选择问题（选最多互不重叠的活动）的贪心策略是？', options: ['按活动时长排序', '按活动开始时间排序', '随机选择', '按活动结束时间从小到大排序'], answer: 3, explain: '按结束时间最早排序，每次选择与已选活动兼容的结束最早活动，可得最多数量。' }
  ,
  { id: 'al-028', subject: '算法设计', subjectKey: 'algorithm', difficulty: 0, question: '哈夫曼编码采用的算法策略是？', options: ['贪心', '回溯', '分治', '动态规划'], answer: 0, explain: '每次合并权值最小的两棵树，属于贪心策略，得到最优前缀码。' }
  ,
  { id: 'al-029', subject: '算法设计', subjectKey: 'algorithm', difficulty: 0, question: '最小生成树的“割性质”说明？', options: ['最重的边一定不在 MST', '任意割中最轻的横跨边一定属于某棵最小生成树', 'MST 一定包含所有最轻边', 'MST 一定唯一'], answer: 1, explain: '割性质：对任意割，最轻的横跨边是安全的，可加入某棵 MST，是 Prim/Kruskal 的正确性基础。' }
  ,
  { id: 'al-030', subject: '算法设计', subjectKey: 'algorithm', difficulty: 0, question: 'Bellman-Ford 算法相比 Dijkstra 的优势是？', options: ['不需要图结构', '只能用于无向图', '可以处理负权边并检测负权环', '速度更快'], answer: 2, explain: 'Bellman-Ford 通过 n-1 轮松弛可处理负权边，第 n 轮仍能松弛说明存在负权环。' }
  ,
  { id: 'al-031', subject: '算法设计', subjectKey: 'algorithm', difficulty: 0, question: 'Kahn 算法进行拓扑排序时使用的关键量是？', options: ['边数', '顶点编号', '顶点的度', '顶点的入度'], answer: 3, explain: 'Kahn 算法维护入度，从所有入度为 0 的顶点开始出队并减少后继入度。' }
  ,
  { id: 'al-032', subject: '算法设计', subjectKey: 'algorithm', difficulty: 0, question: '关于 A* 搜索算法，下列说法正确的是？', options: ['它使用启发式函数 h(n) 估算到目标的代价', '它只能做无权图搜索', '它等价于随机搜索', '它不需要维护已访问集合'], answer: 0, explain: 'A* 综合 g(n)（已走代价）与 h(n)（启发式估计），f(n)=g(n)+h(n) 决定扩展顺序。' }
  ,
  { id: 'al-033', subject: '算法设计', subjectKey: 'algorithm', difficulty: 0, question: '回溯法解决 N 皇后问题时，通常在什么情况下“剪枝”？', options: ['数据量太小时', '当前路径不可能得到合法解时', '已经找到一个解时立即停止所有分支', '不需要剪枝'], answer: 1, explain: '回溯法在扩展结点前判断约束，若当前部分解不合法则回退（剪枝），避免搜索无效子树。' }
  ,
  { id: 'al-034', subject: '算法设计', subjectKey: 'algorithm', difficulty: 0, question: '分支限界法通常用于求解？', options: ['字符串匹配', '文件压缩', '组合优化问题', '无向图遍历'], answer: 2, explain: '分支限界法用限界函数剪枝并用优先队列/队列探索，常用于 0-1 背包等组合优化问题。' }
  ,
  { id: 'al-035', subject: '算法设计', subjectKey: 'algorithm', difficulty: 0, question: '“二分答案”技巧适用于哪类问题？', options: ['任何 NP 问题', '只能处理排序问题', '答案非单调且无规律', '答案具有单调性，可判定答案是否可行'], answer: 3, explain: '当可行性关于答案单调时，可二分枚举答案并 O(log) 次判定，从而求得最优值。' }
  ,
  { id: 'al-036', subject: '算法设计', subjectKey: 'algorithm', difficulty: 0, question: '双指针法求解有序数组两数之和问题时的时间复杂度是？', options: ['O(n)', 'O(n log n)', 'O(log n)', 'O(n²)'], answer: 0, explain: '左右指针从两端向中间移动，每步排除一个元素，总 O(n)。' }
  ,
  { id: 'al-037', subject: '算法设计', subjectKey: 'algorithm', difficulty: 0, question: '滑动窗口算法最常用于解决哪类问题？', options: ['矩阵乘法', '连续子数组/子串的特定性质问题', '文件系统', '图的连通性'], answer: 1, explain: '滑动窗口维护窗口内信息并两端移动，高效解决连续区间问题。' }
  ,
  { id: 'al-038', subject: '算法设计', subjectKey: 'algorithm', difficulty: 0, question: '前缀和数组最擅长处理的操作是？', options: ['快速排序', '单点修改', '快速求区间和', '快速求最短路'], answer: 2, explain: '前缀和预处理 O(n) 后，任意区间和 O(1)；单点修改不擅长（需 O(n) 重建）。' }
  ,
  { id: 'al-039', subject: '算法设计', subjectKey: 'algorithm', difficulty: 0, question: '差分数组最适合批量解决什么问题？', options: ['单次排序', '图的遍历', '字符串匹配', '多次区间加同一值'], answer: 3, explain: '对区间 [l,r] 加 v 时 diff[l]+=v、diff[r+1]-=v，最后前缀和还原，多次区间修改 O(m+n)。' }
  ,
  { id: 'al-040', subject: '算法设计', subjectKey: 'algorithm', difficulty: 0, question: '线段树常用于解决哪类问题？', options: ['区间查询与区间修改', '字符串哈希', '拓扑序', '最短路径'], answer: 0, explain: '线段树以 O(log n) 支持区间查询和区间更新，是经典数据结构。' }
  ,
  { id: 'al-041', subject: '算法设计', subjectKey: 'algorithm', difficulty: 0, question: '树状数组（Fenwick 树）利用什么运算定位区间？', options: ['i / 2', 'lowbit(i) = i & -i', 'i % 2', 'i * 2'], answer: 1, explain: '树状数组通过 lowbit(i) 找到管辖范围，支持 O(log n) 前缀和与单点修改。' }
  ,
  { id: 'al-042', subject: '算法设计', subjectKey: 'algorithm', difficulty: 0, question: '并查集最适合处理哪类问题？', options: ['最短路问题', '排序', '动态连通性问题', '字符串匹配'], answer: 2, explain: '并查集支持合并集合与查询是否同集合，常用于连通性、Kruskal 判环。' }
  ,
  { id: 'al-043', subject: '算法设计', subjectKey: 'algorithm', difficulty: 0, question: 'Trie（字典树）主要适用于？', options: ['矩阵乘法', '数值排序', '图的最短路', '前缀匹配与字符串检索'], answer: 3, explain: 'Trie 按字符逐层建树，可在 O(长度) 内插入、查找和前缀匹配。' }
  ,
  { id: 'al-044', subject: '算法设计', subjectKey: 'algorithm', difficulty: 0, question: '实现 LRU（最近最少使用）缓存通常组合使用哪两种结构？', options: ['哈希表 + 双向链表', '二叉堆 + 数组', '栈 + 队列', '图 + 邻接表'], answer: 0, explain: '哈希表 O(1) 查找节点，双向链表 O(1) 调整访问顺序与淘汰尾部节点。' }
  ,
  { id: 'al-045', subject: '算法设计', subjectKey: 'algorithm', difficulty: 0, question: '单调栈常用于解决哪类问题？', options: ['排序', '下一个更大元素', '最短路径', '文件压缩'], answer: 1, explain: '单调栈维护单调序列，可在 O(n) 内求每个元素左右第一个更大/更小元素。' }
  ,
  { id: 'al-046', subject: '算法设计', subjectKey: 'algorithm', difficulty: 0, question: '单调队列常用于优化哪类动态规划？', options: ['图论最短路', '矩阵链乘', '滑动窗口最值问题', '字符串哈希'], answer: 2, explain: '单调队列在 O(n) 时间内维护滑动窗口内最值，常见于优化 DP 的转移。' }
  ,
  { id: 'al-047', subject: '算法设计', subjectKey: 'algorithm', difficulty: 0, question: '快慢指针法检测链表是否有环，两指针速度通常设为？', options: ['快 10 步、慢 1 步', '随机速度', '相同速度', '快指针每次 2 步、慢指针 1 步'], answer: 3, explain: 'Floyd 判圈：快指针 2 步、慢指针 1 步，若有环必在环内相遇。' }
  ,
  { id: 'al-048', subject: '算法设计', subjectKey: 'algorithm', difficulty: 0, question: '归并排序可用于统计什么？', options: ['逆序对数量', '最大公约数', '最短路径长度', '最大流'], answer: 0, explain: '归并合并时统计右段元素先于左段放入的情况，即可 O(n log n) 求逆序对。' }
  ,
  { id: 'al-049', subject: '算法设计', subjectKey: 'algorithm', difficulty: 0, question: '快速选择（Quickselect）求第 k 大元素，平均时间复杂度是？', options: ['O(n log n)', 'O(n)', 'O(n²)', 'O(log n)'], answer: 1, explain: '每次只递归划分的一侧，期望时间 O(n)（最坏 O(n²)）。' }
  ,
  { id: 'al-050', subject: '算法设计', subjectKey: 'algorithm', difficulty: 0, question: '计数排序适合下列哪种数据？', options: ['图', '字符串', '范围不大的整数', '任意浮点数'], answer: 2, explain: '计数排序用值域大小的计数数组，适合关键字范围小且为整数的场景，O(n+k)。' }
  ,
  { id: 'al-051', subject: '算法设计', subjectKey: 'algorithm', difficulty: 0, question: '关于桶排序，下列说法正确的是？', options: ['只适用于负数', '不需要比较', '稳定且空间 O(1)', '把元素分到若干桶内分别排序再合并'], answer: 3, explain: '桶排序将数据分布到若干桶，桶内排序后按顺序合并，平均 O(n+k)。' }
  ,
  { id: 'al-052', subject: '算法设计', subjectKey: 'algorithm', difficulty: 0, question: '基数排序通常按什么顺序处理各位？', options: ['从最低位到最高位（LSD）', '按字符长度', '只处理最高位', '随机顺序'], answer: 0, explain: 'LSD 从低位到高位依次稳定排序，每一趟保持前面位的有序性。' }
  ,
  { id: 'al-053', subject: '算法设计', subjectKey: 'algorithm', difficulty: 0, question: '关于 P 与 NP 问题，下列说法正确的是？', options: ['P = NP 已被证明', 'P ⊆ NP 是已知结论', '两者无关', 'NP ⊆ P 已证明'], answer: 1, explain: '能在多项式时间求解的问题一定能在多项式时间验证解，因此 P ⊆ NP；P 是否等于 NP 尚未解决。' }
  ,
  { id: 'al-054', subject: '算法设计', subjectKey: 'algorithm', difficulty: 0, question: '证明一个问题 Q 是 NP 完全的常用步骤是？', options: ['证明 Q 有贪心解', '证明 Q 的暴力解法', '证明 Q ∈ NP，并把一个已知 NP 完全问题归约到 Q', '证明 Q 可以用 DP 求解'], answer: 2, explain: '先证 Q 属于 NP，再选已知 NPC 问题 P 多项式归约到 Q，即 Q 为 NP 完全。' }
  ,
  { id: 'al-055', subject: '算法设计', subjectKey: 'algorithm', difficulty: 1, question: '下列问题中属于 NP 完全问题的是？', options: ['二分查找', '归并排序', 'Dijkstra 最短路', '旅行商问题的判定版本'], answer: 3, explain: 'TSP 判定问题（是否存在长度 ≤ K 的哈密顿回路）是经典 NP 完全问题；其余为多项式可解。' }
  ,
  { id: 'al-056', subject: '算法设计', subjectKey: 'algorithm', difficulty: 1, question: '子集和问题（Subset Sum）属于哪一类问题？', options: ['NP 完全', 'P', '不可判定', '仅有贪心解'], answer: 0, explain: '给定整数集与目标值 T，判断是否存在子集和为 T，是经典 NP 完全问题。' }
  ,
  { id: 'al-057', subject: '算法设计', subjectKey: 'algorithm', difficulty: 1, question: '顶点覆盖（Vertex Cover）判定问题属于？', options: ['P', 'NP 完全', '线性可解', '与图论无关'], answer: 1, explain: '判断图是否存在大小 ≤ k 的顶点覆盖是 NP 完全问题（联系独立集）。' }
  ,
  { id: 'al-058', subject: '算法设计', subjectKey: 'algorithm', difficulty: 1, question: '求一般图中最长简单路径（不要求经过所有顶点）属于？', options: ['P 问题', '总是等于 n-1', 'NP 难问题', '可在 O(n log n) 解决'], answer: 2, explain: '最长简单路径可归约为哈密顿路径问题，是 NP 难的；最短路径才是多项式可解。' }
  ,
  { id: 'al-059', subject: '算法设计', subjectKey: 'algorithm', difficulty: 1, question: '摊还分析中的势能法主要用来？', options: ['求最短路径', '计算哈希冲突', '求最大流', '把总实际代价摊还到每次操作'], answer: 3, explain: '势能法定义势函数 Φ，摊还代价 = 实际代价 + Φ 的变化，用于分析操作序列的总代价。' }
  ,
  { id: 'al-060', subject: '算法设计', subjectKey: 'algorithm', difficulty: 1, question: '动态规划的最优子结构需要满足什么条件？', options: ['原问题最优解包含子问题最优解', '每次只选一个元素', '子问题彼此独立无重叠', '不需要状态转移'], answer: 0, explain: '最优子结构指原问题的最优解可由子问题的最优解构造，是 DP 正确性前提。' }
  ,
  { id: 'al-061', subject: '算法设计', subjectKey: 'algorithm', difficulty: 1, question: '最优二叉搜索树（Optimal BST）通常用什么方法求解？', options: ['最小生成树', '区间动态规划', '贪心', '拓扑排序'], answer: 1, explain: '按查找概率设计 BST 使期望查找代价最小，用区间 DP 枚举根并划分左右子树。' }
  ,
  { id: 'al-062', subject: '算法设计', subjectKey: 'algorithm', difficulty: 1, question: '求解网络最大流常用的方法是？', options: ['Kruskal 算法', '二分查找', 'Ford-Fulkerson 增广路法', 'KMP 算法'], answer: 2, explain: 'Ford-Fulkerson 沿残量网络不断寻找增广路并增流，直到无增广路；Edmonds-Karp 是其 BFS 实现。' }
  ,
  { id: 'al-063', subject: '算法设计', subjectKey: 'algorithm', difficulty: 1, question: '最大流最小割定理说明？', options: ['最大流总为 0', '最小割可在 O(1) 求得', '流量与容量无关', '最大流的值等于最小割的容量'], answer: 3, explain: '任一网络的最大流值等于其最小 s-t 割的容量，是网络流理论基石。' }
  ,
  { id: 'al-064', subject: '算法设计', subjectKey: 'algorithm', difficulty: 1, question: '近似算法的近似比 ρ 通常定义为？', options: ['近似解目标值 / 最优解目标值（最小化问题）或其倒数', '运行时间 / 最坏时间', '内存 / 时间', '顶点数 / 边数'], answer: 0, explain: '最小化问题中近似比常定义为 C(近似解)/C(最优解) 的上界，越接近 1 越好。' }
  ,
  { id: 'al-065', subject: '算法设计', subjectKey: 'algorithm', difficulty: 0, question: '分治算法中，二分查找每次把问题规模缩减为？', options: ['原来的 1/3', '原来的 1/2', '原来的 n-1', '不变'], answer: 1, explain: '二分查找比较中间元素后排除一半，规模减半。' }
  ,
  { id: 'al-066', subject: '算法设计', subjectKey: 'algorithm', difficulty: 0, question: '归并排序中，合并两个已排序子数组的操作时间复杂度为？', options: ['O(log n)', 'O((m+n) log(m+n))', 'O(m + n)', 'O(1)'], answer: 2, explain: '合并两个长度 m、n 的有序数组只需线性扫描比较，O(m+n)。' }
  ,
  { id: 'al-067', subject: '算法设计', subjectKey: 'algorithm', difficulty: 0, question: '快速排序划分操作（partition）时间复杂度为？', options: ['O(n²)', 'O(log n)', 'O(1)', 'O(n)'], answer: 3, explain: '一趟划分需扫描区间内所有元素与基准比较，O(n)。' }
  ,
  { id: 'al-068', subject: '算法设计', subjectKey: 'algorithm', difficulty: 0, question: 'Dijkstra 算法使用邻接表和优先队列（二叉堆）时的时间复杂度为？', options: ['O((V + E) log V)', 'O(V²)', 'O(E)', 'O(V + E)'], answer: 0, explain: '每个顶点出队 O(log V)，每条边松弛 O(log V)，总计 O((V+E) log V)。' }
  ,
  { id: 'al-069', subject: '算法设计', subjectKey: 'algorithm', difficulty: 0, question: '关于动态规划的“无后效性”，下列理解正确的是？', options: ['必须使用递归', '某阶段状态一旦确定，后续决策只依赖当前状态，不受此前路径影响', '状态不能重复', '决策不能有先后'], answer: 1, explain: '无后效性指将来决策只由当前状态决定，历史路径不影响最优性，是状态可压缩的基础。' }
  ,
  { id: 'al-070', subject: '算法设计', subjectKey: 'algorithm', difficulty: 0, question: '在 0-1 背包的一维动态规划中，内层容量循环通常应？', options: ['从小到大遍历', '随机遍历', '从大到小遍历', '固定遍历'], answer: 2, explain: '一维写法中容量需从大到小遍历，保证每件物品只被使用一次；从小到大会变成完全背包。' }
  // ==================== 操作系统 70 题 ====================
  ,
  { id: 'os-001', subject: '操作系统', subjectKey: 'os', difficulty: -1, question: '操作系统最基本的特征是？', options: ['编译与链接', '顺序与封闭', '存储与传输', '并发与共享'], answer: 3, explain: '并发和共享是操作系统最基本的特征，两者互为存在条件；虚拟和异步也属于 OS 特征。' }
  ,
  { id: 'os-002', subject: '操作系统', subjectKey: 'os', difficulty: -1, question: '关于并发与并行，下列说法正确的是？', options: ['并发是多个事件在同一时间间隔内交替发生，并行是同一时刻同时发生', '并发必须在多核上才存在', '并行只能由单核实现', '两者完全相同'], answer: 0, explain: '并发是宏观同时、微观交替；并行要求同一时刻真正同时执行，需要多核/多处理机。' }
  ,
  { id: 'os-003', subject: '操作系统', subjectKey: 'os', difficulty: -1, question: '进程是系统进行什么的基本单位？', options: ['CPU 调度', '资源分配与独立运行', '程序编译', '数据存储'], answer: 1, explain: '进程是资源分配的基本单位，也是独立运行的基本单位；线程是调度的基本单位。' }
  ,
  { id: 'os-004', subject: '操作系统', subjectKey: 'os', difficulty: -1, question: '线程是系统进行什么的基本单位？', options: ['资源分配', '文件存储', 'CPU 调度', '中断处理'], answer: 2, explain: '线程是 CPU 调度的基本单位，同一进程内的线程共享进程资源。' }
  ,
  { id: 'os-005', subject: '操作系统', subjectKey: 'os', difficulty: -1, question: '进程存在的唯一标志是？', options: ['数据段', '程序代码', '堆栈', '进程控制块 PCB'], answer: 3, explain: 'PCB 记录进程状态、上下文与资源信息，是进程存在的唯一标志。' }
  ,
  { id: 'os-006', subject: '操作系统', subjectKey: 'os', difficulty: -1, question: '进程的三种基本状态是？', options: ['就绪、运行、阻塞', '用户态、内核态、特权态', '创建、终止、挂起', '同步、互斥、死锁'], answer: 0, explain: '基本三状态：就绪态（等待 CPU）、运行态（占用 CPU）、阻塞态（等待事件）。' }
  ,
  { id: 'os-007', subject: '操作系统', subjectKey: 'os', difficulty: -1, question: '进程从就绪态转换为运行态的原因是？', options: ['时间片用完', '进程调度程序选中它', '等待的 I/O 完成', '发生缺页'], answer: 1, explain: '就绪态的进程被进程调度程序选中获得 CPU，进入运行态。' }
  ,
  { id: 'os-008', subject: '操作系统', subjectKey: 'os', difficulty: -1, question: '进程从运行态转换为就绪态最可能的原因是？', options: ['等待 I/O 完成', '进程结束', '时间片用完', '申请资源失败'], answer: 2, explain: '分时系统中运行进程时间片用完被剥夺 CPU，退回就绪队列；主动等待资源才进入阻塞态。' }
  ,
  { id: 'os-009', subject: '操作系统', subjectKey: 'os', difficulty: -1, question: '进程从运行态转换为阻塞态的原因是？', options: ['时间片用完', '分配到更多内存', '被调度程序选中', '等待某事件（如 I/O）发生'], answer: 3, explain: '运行进程请求 I/O 或等待资源时主动让出 CPU，进入阻塞态；只有事件发生后才能转就绪。' }
  ,
  { id: 'os-010', subject: '操作系统', subjectKey: 'os', difficulty: -1, question: '用户程序要获得操作系统服务，应通过什么方式进入内核态？', options: ['系统调用', '修改寄存器', '重启机器', '直接跳转'], answer: 0, explain: '系统调用是用户程序请求 OS 服务的接口，执行时陷入内核态。' }
  ,
  { id: 'os-011', subject: '操作系统', subjectKey: 'os', difficulty: -1, question: '下列指令中，只能在内核态执行的是？', options: ['加法运算', '设置定时器', '读取用户变量', '跳转指令'], answer: 1, explain: '特权指令（如设置定时器、开/关中断、修改页表基址）只能由内核态执行。' }
  ,
  { id: 'os-012', subject: '操作系统', subjectKey: 'os', difficulty: -1, question: '分时系统中最常用的进程调度算法是？', options: ['静态优先级', '先来先服务（FCFS）', '时间片轮转（RR）', '短作业优先'], answer: 2, explain: '时间片轮转让每个就绪进程轮流获得 CPU，适合分时交互场景。' }
  ,
  { id: 'os-013', subject: '操作系统', subjectKey: 'os', difficulty: -1, question: '先来先服务（FCFS）调度算法的主要缺点是？', options: ['会导致死锁', '永远不公平', '无法实现', '对短作业不利、平均周转时间可能较长'], answer: 3, explain: 'FCFS 非抢占、按到达顺序执行，长作业先到会让短作业等待较久，平均周转时间可能较大。' }
  ,
  { id: 'os-014', subject: '操作系统', subjectKey: 'os', difficulty: -1, question: '在非抢占调度下，使平均周转时间最短的算法是？', options: ['短作业优先（SJF）', '优先级随机', '时间片轮转（RR）', '先来先服务（FCFS）'], answer: 0, explain: '非抢占调度中 SJF 的短作业先执行，可通过交换论证证明其平均周转时间最小。' }
  ,
  { id: 'os-015', subject: '操作系统', subjectKey: 'os', difficulty: -1, question: '进程周转时间的定义是？', options: ['服务时间 - 到达时间', '完成时间 - 到达时间', '完成时间 - 服务时间', '等待时间 + 到达时间'], answer: 1, explain: '周转时间 = 完成时间 - 到达时间；带权周转时间 = 周转时间 / 服务时间。' }
  ,
  { id: 'os-016', subject: '操作系统', subjectKey: 'os', difficulty: -1, question: '带权周转时间的计算公式是？', options: ['完成时间 / 到达时间', '等待时间 / 到达时间', '周转时间 / 服务时间', '服务时间 / 周转时间'], answer: 2, explain: '带权周转时间 = 周转时间 / 服务时间，用于衡量作业相对其运行时间的等待情况。' }
  ,
  { id: 'os-017', subject: '操作系统', subjectKey: 'os', difficulty: -1, question: '临界资源是指？', options: ['可被无限共享的资源', '磁盘空间', 'CPU 时间片', '一次仅允许一个进程使用的资源'], answer: 3, explain: '临界资源（如打印机、共享变量）一次只允许一个进程访问，必须以互斥方式使用。' }
  ,
  { id: 'os-018', subject: '操作系统', subjectKey: 'os', difficulty: -1, question: '临界区是指程序中的？', options: ['访问临界资源的那段代码', '程序入口代码', '中断服务程序', '数据段'], answer: 0, explain: '临界区是进程中访问临界资源的那段代码，需要互斥进入。' }
  ,
  { id: 'os-019', subject: '操作系统', subjectKey: 'os', difficulty: -1, question: '进程同步是指？', options: ['进程间争抢同一资源的关系', '进程间为完成共同任务而协调执行顺序的关系', '进程间通信的物理通道', '多个进程同时运行'], answer: 1, explain: '同步是进程间直接制约/协作关系（如生产者需等缓冲区有空）；互斥是竞争关系。' }
  ,
  { id: 'os-020', subject: '操作系统', subjectKey: 'os', difficulty: -1, question: '临界区互斥访问应遵循的原则不包括？', options: ['忙则等待', '空闲让进', '无限期等待', '有限等待'], answer: 2, explain: '互斥准则：空闲让进、忙则等待、有限等待、让权等待；无限期等待违背有限等待。' }
  ,
  { id: 'os-021', subject: '操作系统', subjectKey: 'os', difficulty: -1, question: '信号量 S 的 P 操作（wait）执行的操作是？', options: ['直接唤醒进程', 'S 保持不变', 'S = S + 1，唤醒等待进程', 'S = S - 1，若小于 0 则阻塞'], answer: 3, explain: 'P 操作为申请资源：S 减 1，若 S<0 表示资源不足，调用进程阻塞。' }
  ,
  { id: 'os-022', subject: '操作系统', subjectKey: 'os', difficulty: -1, question: '信号量 S 的 V 操作（signal）执行的操作是？', options: ['S = S + 1，若 S≤0 则唤醒一个等待进程', '清空等待队列', 'S 归零', 'S = S - 1，阻塞进程'], answer: 0, explain: 'V 操作为释放资源：S 加 1，若 S≤0 表示有进程在等待，唤醒其中之一。' }
  ,
  { id: 'os-023', subject: '操作系统', subjectKey: 'os', difficulty: -1, question: '用于实现互斥的二值信号量，其初值通常为？', options: ['0', '1', 'n', '无穷大'], answer: 1, explain: '互斥信号量初值为 1，表示资源可用；P 后变 0 进入临界区，V 恢复为 1 退出。' }
  ,
  { id: 'os-024', subject: '操作系统', subjectKey: 'os', difficulty: -1, question: '死锁产生的四个必要条件是？', options: ['同步、互斥、通信、调度', '并发、共享、虚拟、异步', '互斥、请求与保持、不剥夺、循环等待', '就绪、运行、阻塞、终止'], answer: 2, explain: '死锁四个必要条件：互斥、请求与保持（占有并等待）、不可剥夺、循环等待。' }
  ,
  { id: 'os-025', subject: '操作系统', subjectKey: 'os', difficulty: -1, question: '破坏死锁的必要条件之一来防止死锁的方法称为？', options: ['死锁检测', '死锁避免', '死锁恢复', '死锁预防'], answer: 3, explain: '死锁预防通过破坏互斥/请求保持/不剥夺/循环等待之一来保证不发生死锁。' }
  ,
  { id: 'os-026', subject: '操作系统', subjectKey: 'os', difficulty: -1, question: '银行家算法属于哪种死锁处理策略？', options: ['死锁避免', '死锁预防', '死锁检测', '死锁解除'], answer: 0, explain: '银行家算法在分配前判断是否处于安全状态，属于死锁避免策略。' }
  ,
  { id: 'os-027', subject: '操作系统', subjectKey: 'os', difficulty: -1, question: '用资源分配图化简法判断死锁，属于？', options: ['死锁避免', '死锁检测', '死锁预防', '死锁解除'], answer: 1, explain: '资源分配图化简判断是否存在死锁，属于死锁检测阶段。' }
  ,
  { id: 'os-028', subject: '操作系统', subjectKey: 'os', difficulty: -1, question: '管程（Monitor）机制的特点是？', options: ['只能用于单线程', '只能用于文件系统', '把共享数据和对它的操作封装在一起，并保证同一时刻只有一个进程在其中执行', '不需要互斥'], answer: 2, explain: '管程封装共享数据结构与操作过程，由编译器/运行时保证互斥进入，简化同步编程。' }
  ,
  { id: 'os-029', subject: '操作系统', subjectKey: 'os', difficulty: -1, question: '下列进程通信方式中，通常传输速度最快的是？', options: ['消息传递', '管道', '套接字', '共享内存'], answer: 3, explain: '共享内存直接读写同一块内存，不经过内核拷贝，通常是最快的方式，但需自行同步。' }
  ,
  { id: 'os-030', subject: '操作系统', subjectKey: 'os', difficulty: -1, question: '匿名管道（pipe）的通信方向是？', options: ['半双工，只能单向传输', '只能传文件', '全双工，可同时双向', '仅限网络'], answer: 0, explain: '管道是半双工的，某一时刻只能单向传输；双向需两条管道。' }
  ,
  { id: 'os-031', subject: '操作系统', subjectKey: 'os', difficulty: -1, question: '动态分区分配中，“首次适应”算法的分配方式是？', options: ['找最大空闲分区', '从低地址开始找第一个满足大小的空闲分区', '随机查找', '找最小可用空闲分区'], answer: 1, explain: '首次适应按地址递增顺序检索，找到第一个足够大的空闲分区即分配。' }
  ,
  { id: 'os-032', subject: '操作系统', subjectKey: 'os', difficulty: -1, question: '“最佳适应”分区分配算法的缺点是？', options: ['总能留下大分区', '只能用于分页', '容易产生许多难以利用的小碎片', '不按大小找'], answer: 2, explain: '最佳适应每次选最小可用分区，剩余部分往往很小，易形成大量外部碎片。' }
  ,
  { id: 'os-033', subject: '操作系统', subjectKey: 'os', difficulty: -1, question: '分页存储管理中，逻辑地址由哪两部分组成？', options: ['文件号 + 偏移', '段号 + 段内偏移', '基址 + 限长', '页号 + 页内偏移'], answer: 3, explain: '分页逻辑地址 = (页号, 页内偏移)，页号查页表得物理块号，块号×页大小+偏移得物理地址。' }
  ,
  { id: 'os-034', subject: '操作系统', subjectKey: 'os', difficulty: -1, question: '页面大小为 4KB 时，页内偏移量占多少位？', options: ['12 位', '10 位', '16 位', '20 位'], answer: 0, explain: '4KB = 2^12 字节，故页内偏移占 12 位，页号占其余高位。' }
  ,
  { id: 'os-035', subject: '操作系统', subjectKey: 'os', difficulty: -1, question: '分段存储管理中，段是？', options: ['系统固定大小的块', '按程序逻辑模块划分、用户可见的单位', '磁盘扇区', '物理内存块'], answer: 1, explain: '分段按程序逻辑意义划分（主程序、子程序、数据段等），段长可变且用户可见。' }
  ,
  { id: 'os-036', subject: '操作系统', subjectKey: 'os', difficulty: -1, question: '段页式存储管理中地址转换的顺序是？', options: ['先查页表再查段表', '只查段表', '先查段表再查页表', '只查页表'], answer: 2, explain: '段页式：逻辑地址 → 段号查段表得页表基址 → 页号查页表得块号 → 页内偏移。' }
  ,
  { id: 'os-037', subject: '操作系统', subjectKey: 'os', difficulty: -1, question: '虚拟存储器能够实现的理论基础是？', options: ['多核并行', '哈希函数', '时间片轮转', '程序执行的局部性原理'], answer: 3, explain: '程序访问具有时间局部性与空间局部性，使部分装入内存也能运行，从而实现虚拟存储。' }
  ,
  { id: 'os-038', subject: '操作系统', subjectKey: 'os', difficulty: -1, question: '请求分页存储管理需要的关键硬件/机制是？', options: ['页表、缺页中断与页面置换', '不需要地址转换', '仅需段表', '只需磁盘'], answer: 0, explain: '请求分页按需调页，依赖页表、缺页中断处理和页面置换算法。' }
  ,
  { id: 'os-039', subject: '操作系统', subjectKey: 'os', difficulty: -1, question: '在页面置换算法中，理论上缺页率最低但无法实际实现的是？', options: ['FIFO', 'OPT（最佳置换）', 'CLOCK', 'LRU'], answer: 1, explain: 'OPT 需要知道未来访问序列，淘汰最长时间不再使用的页面，仅能作为理论标准。' }
  ,
  { id: 'os-040', subject: '操作系统', subjectKey: 'os', difficulty: -1, question: 'FIFO 页面置换算法可能出现什么异常现象？', options: ['永远不会缺页', '产生内部碎片', 'Belady 异常（帧数增加缺页次数反而增加）', 'CPU 占用 100%'], answer: 2, explain: 'FIFO 不具备栈性质，可能出现 Belady 异常：分配的物理块增加时缺页次数反而上升。' }
  ,
  { id: 'os-041', subject: '操作系统', subjectKey: 'os', difficulty: -1, question: 'LRU 页面置换算法淘汰的是？', options: ['随机页面', '未来最晚使用的页面', '最先进入内存的页面', '最近最久未被使用的页面'], answer: 3, explain: 'LRU（Least Recently Used）淘汰最近最久未使用的页面，利用局部性，实际常用近似实现。' }
  ,
  { id: 'os-042', subject: '操作系统', subjectKey: 'os', difficulty: -1, question: 'CLOCK（时钟）页面置换算法是对哪种算法的近似？', options: ['LRU', 'FIFO', 'LFU', 'OPT'], answer: 0, explain: 'CLOCK 用访问位循环扫描，近似 LRU 的效果，实现开销低。' }
  ,
  { id: 'os-043', subject: '操作系统', subjectKey: 'os', difficulty: -1, question: '“抖动”（颠簸）现象是指？', options: ['进程死锁', '页面在内存与外存间频繁换入换出，CPU 利用率骤降', 'CPU 温度过高', '磁盘损坏'], answer: 1, explain: '分配给进程的物理块不足时，刚换出的页马上又被访问，频繁缺页导致系统大部分时间在换页，即抖动。' }
  ,
  { id: 'os-044', subject: '操作系统', subjectKey: 'os', difficulty: -1, question: '工作集（Working Set）是指？', options: ['磁盘上的全部文件', '所有进程的代码段', '进程在最近一段时间内访问的页面集合', 'CPU 寄存器集合'], answer: 2, explain: '工作集刻画进程近期访问的页面集合，其大小可指导为进程分配合适的物理块数。' }
  ,
  { id: 'os-045', subject: '操作系统', subjectKey: 'os', difficulty: -1, question: '快表（TLB）的作用是？', options: ['管理磁盘分区', '保存进程 PCB', '扩大内存容量', '缓存页表项，加速逻辑地址到物理地址的转换'], answer: 3, explain: 'TLB 位于 CPU 内，缓存近期使用的页表项，命中时无需访问内存中的页表。' }
  ,
  { id: 'os-046', subject: '操作系统', subjectKey: 'os', difficulty: -1, question: '文件控制块（FCB）是用来？', options: ['描述文件属性与位置等元信息的数据结构', '缓存磁盘扇区', '存放文件内容', '管理进程调度'], answer: 0, explain: 'FCB 记录文件名、大小、物理位置、权限等元信息，是文件存在的标志。' }
  ,
  { id: 'os-047', subject: '操作系统', subjectKey: 'os', difficulty: -1, question: '现代操作系统中最常用的目录结构是？', options: ['两级目录', '树形目录结构', '单级目录', '无目录'], answer: 1, explain: '树形目录支持多级分类与重名，便于文件组织与管理。' }
  ,
  { id: 'os-048', subject: '操作系统', subjectKey: 'os', difficulty: -1, question: '索引节点（inode）中通常不包含下列哪一项？', options: ['文件权限', '文件物理地址', '文件名', '文件大小'], answer: 2, explain: 'inode 记录文件元信息（大小、权限、块指针等），文件名保存在目录项中，通过目录项指向 inode。' }
  ,
  { id: 'os-049', subject: '操作系统', subjectKey: 'os', difficulty: -1, question: '关于硬链接与软链接（符号链接），下列说法正确的是？', options: ['两者完全相同', '软链接删除原文件后仍能访问内容', '硬链接只能是目录', '硬链接共享同一 inode，软链接是包含路径的新文件'], answer: 3, explain: '硬链接指向同一 inode、共享文件数据；软链接是独立文件，存放目标路径，原文件删除后失效。' }
  ,
  { id: 'os-050', subject: '操作系统', subjectKey: 'os', difficulty: -1, question: '磁盘访问时间由哪三部分组成？', options: ['寻道时间、旋转延迟、传输时间', '读取时间、写入时间、刷新时间', '等待时间、调度时间、执行时间', '编译时间、链接时间、运行时间'], answer: 0, explain: '磁盘访问时间 = 寻道时间 + 旋转延迟 + 传输时间，其中寻道时间通常占比最大。' }
  ,
  { id: 'os-051', subject: '操作系统', subjectKey: 'os', difficulty: -1, question: 'SPOOLing（假脱机）技术的主要作用是？', options: ['压缩文件', '把独占设备改造为共享设备', '增加 CPU 主频', '实现虚拟内存'], answer: 1, explain: 'SPOOLing 用输入/输出井与缓冲区把独占设备虚拟成共享设备（如共享打印机），提高利用率。' }
  ,
  { id: 'os-052', subject: '操作系统', subjectKey: 'os', difficulty: -1, question: 'DMA（直接存储器访问）方式的特点是？', options: ['只能用于输入', '必须经过中断处理每个字', '数据传送由 DMA 控制器完成，CPU 只在开始和结束时干预', '每个字节都需要 CPU 干预'], answer: 2, explain: 'DMA 由硬件控制器完成成块数据传送，CPU 只在启动与传送完成中断时参与。' }
  ,
  { id: 'os-053', subject: '操作系统', subjectKey: 'os', difficulty: -1, question: '引入缓冲技术的主要目的是？', options: ['减少内存容量', '避免系统调用', '提高磁盘转速', '缓和 CPU 与 I/O 设备速度不匹配的矛盾'], answer: 3, explain: '缓冲区平滑速度差异、减少中断次数并提高设备与 CPU 的并行性。' }
  ,
  { id: 'os-054', subject: '操作系统', subjectKey: 'os', difficulty: -1, question: '进程调度的主要任务是？', options: ['从就绪队列中选出进程分配 CPU', '回收文件句柄', '分配磁盘空间', '把程序装入内存'], answer: 0, explain: '进程调度按一定策略从就绪队列选择进程并为其分配 CPU。' }
  ,
  { id: 'os-055', subject: '操作系统', subjectKey: 'os', difficulty: -1, question: '先来先服务、短作业优先、时间片轮转等属于？', options: ['页面置换算法', '进程调度算法', '文件分配算法', '磁盘调度算法'], answer: 1, explain: '它们用于从就绪队列选择进程运行，属于进程调度算法。' }
  ,
  { id: 'os-056', subject: '操作系统', subjectKey: 'os', difficulty: 0, question: '高响应比优先（HRRN）调度算法中，响应比的计算方式为？', options: ['等待时间 / 服务时间', '到达时间 + 服务时间', '(等待时间 + 服务时间) / 服务时间', '服务时间 / 等待时间'], answer: 2, explain: '响应比 R = (等待时间 + 要求服务时间) / 要求服务时间，兼顾长作业与短作业，属非抢占式。' }
  ,
  { id: 'os-057', subject: '操作系统', subjectKey: 'os', difficulty: 0, question: '多级反馈队列调度算法的特点是？', options: ['只适合长作业', '无法抢占', '必须预先知道运行时间', '兼顾短作业与长作业，短作业优先且无需预知运行时间'], answer: 3, explain: '多级反馈队列：高优先级队列时间片短、低优先级时间长；进程用完时间片下降队列，短作业优先完成且不需先验运行时间。' }
  ,
  { id: 'os-058', subject: '操作系统', subjectKey: 'os', difficulty: 0, question: '某进程在时间 0 到达，服务时间为 4，完成时间为 10，其带权周转时间为？', options: ['2.5', '2', '4', '10'], answer: 0, explain: '周转时间 = 10 - 0 = 10；带权周转时间 = 10 / 4 = 2.5。' }
  ,
  { id: 'os-059', subject: '操作系统', subjectKey: 'os', difficulty: 0, question: '在生产者-消费者问题中，缓冲区大小为 n，empty 与 full 信号量的初值应为？', options: ['empty = 0，full = n', 'empty = n，full = 0', '两者都为 n', '两者都为 0'], answer: 1, explain: 'empty 表示空缓冲区数，初值 n；full 表示满缓冲区数，初值 0。' }
  ,
  { id: 'os-060', subject: '操作系统', subjectKey: 'os', difficulty: 0, question: '死锁检测中，若资源分配图不可完全化简，说明？', options: ['资源不足', '系统无死锁', '系统存在死锁', '系统处于安全状态'], answer: 2, explain: '资源分配图若不能完全化简（找不到可化简的进程），则存在死锁。' }
  ,
  { id: 'os-061', subject: '操作系统', subjectKey: 'os', difficulty: 0, question: '同一类资源有多个实例时，资源分配图中出现环说明？', options: ['资源一定充足', '一定无死锁', '一定死锁', '可能有死锁，也可能没有'], answer: 3, explain: '同类资源多实例时，环只是死锁的必要条件而非充分条件，需要化简判断。' }
  ,
  { id: 'os-062', subject: '操作系统', subjectKey: 'os', difficulty: 0, question: '操作系统在内存管理中加入快表（TLB）后，若 TLB 命中则？', options: ['无需访问内存中的页表即可得到物理地址', '仍必须访问内存页表', '一定发生缺页', '系统进入内核态'], answer: 0, explain: 'TLB 命中时直接得到页表项（块号），减少一次内存访问。' }
  ,
  { id: 'os-063', subject: '操作系统', subjectKey: 'os', difficulty: 0, question: '在请求分页系统中，缺页中断属于？', options: ['不可恢复的硬故障', '内中断（异常/故障）', '时钟中断', '外中断（I/O 中断）'], answer: 1, explain: '缺页是执行指令时发现访问页不在内存触发的故障，属于内中断（异常），处理后可重新执行该指令。' }
  ,
  { id: 'os-064', subject: '操作系统', subjectKey: 'os', difficulty: 0, question: '某程序页面访问序列为 1,2,3,4,1,2,5,1,2,3,4,5，物理块数为 3，采用 FIFO 置换算法的缺页次数是？', options: ['8', '7', '9', '10'], answer: 2, explain: '模拟 FIFO：缺页 9 次（前3次装入后依次淘汰 1、2、3、4 等），FIFO 会发生 Belady 异常。' }
  ,
  { id: 'os-065', subject: '操作系统', subjectKey: 'os', difficulty: 0, question: '文件系统采用索引分配方式时，其优点是？', options: ['只能顺序访问', '不需要磁盘块', '实现最简单', '支持直接（随机）访问，且无外部碎片'], answer: 3, explain: '索引分配用一个索引块记录文件各数据块的块号，可随机访问且不产生外部碎片（但索引块有开销）。' }
  ,
  { id: 'os-066', subject: '操作系统', subjectKey: 'os', difficulty: 0, question: '磁盘空闲空间管理中，位示图法用 1 位表示一个磁盘块的状态，其主要优点是？', options: ['便于快速查找连续空闲块', '无需额外空间', '可提高磁盘转速', '能直接存储文件'], answer: 0, explain: '位示图用位表示块是否空闲，可快速定位连续空闲块，占用空间小。' }
  ,
  { id: 'os-067', subject: '操作系统', subjectKey: 'os', difficulty: 0, question: 'SSTF（最短寻找时间优先）磁盘调度算法的缺点是？', options: ['不能用于磁盘', '可能导致远处请求长期得不到服务（饥饿）', '只适用于单磁道', '寻道时间最长'], answer: 1, explain: 'SSTF 每次选离当前磁头最近的请求，可能使某些远期请求一直等待，即饥饿现象。' }
  ,
  { id: 'os-068', subject: '操作系统', subjectKey: 'os', difficulty: 0, question: 'SCAN（电梯）磁盘调度算法的移动方式是？', options: ['在磁盘中间来回', '随机选择请求', '磁头沿一个方向移动，到达边界后再反向', '每次到最近请求即停止'], answer: 2, explain: 'SCAN 像电梯一样单向扫描服务沿途请求，抵达磁道边界后反向，避免无限饥饿。' }
  ,
  { id: 'os-069', subject: '操作系统', subjectKey: 'os', difficulty: 0, question: '进程阻塞后，只有什么事件才能将其唤醒为就绪态？', options: ['时间片用完', '被更高优先级进程抢占', '内存释放', '它所等待的事件发生'], answer: 3, explain: '阻塞是等待事件，事件发生（如 I/O 完成）后被唤醒进入就绪队列。' }
  ,
  { id: 'os-070', subject: '操作系统', subjectKey: 'os', difficulty: 0, question: '下列进程同步问题中，用于确保读操作不会被写操作打断的经典模型是？', options: ['读者-写者问题', '生产者-消费者问题', '哲学家进餐问题', '银行家算法'], answer: 0, explain: '读者-写者问题规定多个读者可同时读、写者独占；读者写者需互斥与计数同步。' }
  // ==================== 计算机组成原理 70 题 ====================
  ,
  { id: 'co-001', subject: '计算机组成原理', subjectKey: 'computerOrg', difficulty: -1, question: '计算机执行一条指令的基本周期通常包括？', options: ['排序、查找、删除', '取指、译码、执行', '编译、链接、运行', '输入、存储、输出'], answer: 1, explain: 'CPU 执行指令的基本流程：取指令 → 指令译码 → 执行指令（可能含访存/写回）。' }
  ,
  { id: 'co-002', subject: '计算机组成原理', subjectKey: 'computerOrg', difficulty: -1, question: '8 位无符号整数的取值范围是？', options: ['-128 ~ 127', '-127 ~ 127', '0 ~ 255', '0 ~ 128'], answer: 2, explain: '无符号 8 位可表示 2^8 = 256 个数，范围 0 ~ 255。' }
  ,
  { id: 'co-003', subject: '计算机组成原理', subjectKey: 'computerOrg', difficulty: -1, question: '8 位补码表示的有符号整数范围是？', options: ['-127 ~ 128', '0 ~ 255', '-127 ~ 127', '-128 ~ 127'], answer: 3, explain: 'n 位补码表示范围为 -2^(n-1) ~ 2^(n-1)-1，n=8 时即 -128 ~ 127。' }
  ,
  { id: 'co-004', subject: '计算机组成原理', subjectKey: 'computerOrg', difficulty: -1, question: '8 位原码表示的有符号整数范围是？', options: ['-127 ~ 127', '0 ~ 255', '-128 ~ 128', '-128 ~ 127'], answer: 0, explain: '原码正零和负零各占一种编码，表示范围 -127 ~ 127。' }
  ,
  { id: 'co-005', subject: '计算机组成原理', subjectKey: 'computerOrg', difficulty: -1, question: '8 位补码 1111 1111 表示的真值是？', options: ['-128', '-1', '-127', '127'], answer: 1, explain: '补码全 1 表示 -1；-128 的补码是 1000 0000。' }
  ,
  { id: 'co-006', subject: '计算机组成原理', subjectKey: 'computerOrg', difficulty: -1, question: 'IEEE 754 单精度浮点数在机器中的位数为？', options: ['64 位', '16 位', '32 位', '80 位'], answer: 2, explain: 'IEEE 754 单精度 32 位（1 符号 + 8 阶码 + 23 尾数），双精度 64 位。' }
  ,
  { id: 'co-007', subject: '计算机组成原理', subjectKey: 'computerOrg', difficulty: -1, question: 'IEEE 754 单精度浮点数的阶码偏置值（移码偏置）是？', options: ['128', '1023', '255', '127'], answer: 3, explain: '单精度阶码 8 位，偏置值 127；双精度阶码 11 位，偏置值 1023。' }
  ,
  { id: 'co-008', subject: '计算机组成原理', subjectKey: 'computerOrg', difficulty: -1, question: 'CPU 中用于存放当前正在执行的指令的寄存器是？', options: ['指令寄存器 IR', '累加器 ACC', '程序计数器 PC', '通用寄存器'], answer: 0, explain: 'IR 存放当前执行指令；PC 存放下一条指令地址。' }
  ,
  { id: 'co-009', subject: '计算机组成原理', subjectKey: 'computerOrg', difficulty: -1, question: '程序计数器（PC）的作用是？', options: ['存放操作数', '存放下一条指令的地址', '存放中断向量', '存放当前指令'], answer: 1, explain: 'PC 自动指向下一条要取指令的地址，顺序执行时自增。' }
  ,
  { id: 'co-010', subject: '计算机组成原理', subjectKey: 'computerOrg', difficulty: -1, question: '存储器中“按字节编址”意味着每个地址对应？', options: ['1 个比特', '1 个扇区', '1 个字节', '1 个字'], answer: 2, explain: '按字节编址时每个地址单元存放 1 字节（8 位）数据。' }
  ,
  { id: 'co-011', subject: '计算机组成原理', subjectKey: 'computerOrg', difficulty: -1, question: 'SRAM 与 DRAM 的主要区别是？', options: ['SRAM 需要刷新', '两者完全一样', 'DRAM 速度更快', 'SRAM 靠触发器存储不需要刷新，DRAM 靠电容存储需要刷新'], answer: 3, explain: 'SRAM 由触发器存储，速度快、无需刷新但集成度低；DRAM 用电容存储，需定期刷新。' }
  ,
  { id: 'co-012', subject: '计算机组成原理', subjectKey: 'computerOrg', difficulty: -1, question: '下列存储器中，断电后信息不丢失的是？', options: ['ROM', 'Cache', 'DRAM', 'SRAM'], answer: 0, explain: 'ROM 为非易失性存储器，断电后内容仍保留；SRAM/DRAM 断电丢失。' }
  ,
  { id: 'co-013', subject: '计算机组成原理', subjectKey: 'computerOrg', difficulty: -1, question: 'CPU 可直接访问的存储器是？', options: ['光盘', '主存（内存）', '硬盘', '磁带'], answer: 1, explain: 'CPU 通过地址总线直接访问主存；外存需先调入内存。' }
  ,
  { id: 'co-014', subject: '计算机组成原理', subjectKey: 'computerOrg', difficulty: -1, question: 'Cache 位于 CPU 与主存之间，其主要作用是？', options: ['扩大内存容量', '永久存储数据', '缓解 CPU 与主存之间的速度差异', '代替硬盘'], answer: 2, explain: 'Cache 利用程序局部性缓存常用数据，速度接近 CPU，减少访存等待。' }
  ,
  { id: 'co-015', subject: '计算机组成原理', subjectKey: 'computerOrg', difficulty: -1, question: '直接映射 Cache 中，主存块只能映射到 Cache 的？', options: ['固定的一组若干块', '任意一块', '全部块', '唯一确定的一块'], answer: 3, explain: '直接映射按模运算固定映射到一个 Cache 行，硬件简单但冲突率高。' }
  ,
  { id: 'co-016', subject: '计算机组成原理', subjectKey: 'computerOrg', difficulty: -1, question: '全相联映射 Cache 中，主存块可以放入？', options: ['Cache 的任意一行', '固定的组中任意行', '只能放主存首块', '固定的一行'], answer: 0, explain: '全相联映射允许主存块放到 Cache 任意行，冲突少但比较器开销大。' }
  ,
  { id: 'co-017', subject: '计算机组成原理', subjectKey: 'computerOrg', difficulty: -1, question: 'Cache 写回法（write-back）相比写直达（write-through）的主要优点是？', options: ['不需要脏位', '减少访存写操作，提高效率', '保证主存始终最新', '实现更简单'], answer: 1, explain: '写回法只写 Cache，替换时才写回主存，减少访存，需脏位标记；一致性较难维护。' }
  ,
  { id: 'co-018', subject: '计算机组成原理', subjectKey: 'computerOrg', difficulty: -1, question: 'CPU 中算术逻辑单元 ALU 的功能是？', options: ['存储指令', '控制时序', '进行算术运算与逻辑运算', '地址译码'], answer: 2, explain: 'ALU 执行加减乘除与与或非等算术逻辑运算，是运算器的核心。' }
  ,
  { id: 'co-019', subject: '计算机组成原理', subjectKey: 'computerOrg', difficulty: -1, question: '“大端存储”方式是指？', options: ['低位字节存放在低地址', '数据按位逆序存储', '与字节序无关', '高位字节存放在低地址'], answer: 3, explain: '大端模式最高有效字节放在最低地址；小端模式相反。' }
  ,
  { id: 'co-020', subject: '计算机组成原理', subjectKey: 'computerOrg', difficulty: -1, question: 'ASCII 码中字符 A 的编码值是？', options: ['65', '32', '97', '48'], answer: 0, explain: 'ASCII 中 A=65（0x41），a=97（0x61），0=48。' }
  ,
  { id: 'co-021', subject: '计算机组成原理', subjectKey: 'computerOrg', difficulty: 0, question: '判断补码加法是否溢出，下列方法正确的是？', options: ['补码加法不会溢出', '两正数相加结果为负或两负数相加结果为正', '只要最高位进位就溢出', '只要低 8 位不为 0 就溢出'], answer: 1, explain: '同号相加结果符号相反则溢出；也可用双符号位判断（最高两位不同则溢出）。' }
  ,
  { id: 'co-022', subject: '计算机组成原理', subjectKey: 'computerOrg', difficulty: 0, question: 'IEEE 754 单精度浮点数的尾数部分有多少位？', options: ['8 位', '10 位', '23 位', '52 位'], answer: 2, explain: '单精度：1 位符号 + 8 位阶码 + 23 位尾数；双精度尾数 52 位。' }
  ,
  { id: 'co-023', subject: '计算机组成原理', subjectKey: 'computerOrg', difficulty: 0, question: '浮点数表示中，阶码的位数主要决定？', options: ['字节序', '表示精度', '运算速度', '表示范围'], answer: 3, explain: '阶码位数决定表示范围（大小），尾数位数决定精度。' }
  ,
  { id: 'co-024', subject: '计算机组成原理', subjectKey: 'computerOrg', difficulty: 0, question: '在浮点运算中，对阶时通常遵循的原则是？', options: ['小阶向大阶对齐', '大阶向小阶对齐', '随机对齐', '阶码不变'], answer: 0, explain: '对阶小阶向大阶看齐，尾数右移，保证结果规格化且不溢出。' }
  ,
  { id: 'co-025', subject: '计算机组成原理', subjectKey: 'computerOrg', difficulty: 0, question: '定点数中，小数点位置固定不变的是？', options: ['阶码', '定点数', '尾数', '浮点数'], answer: 1, explain: '定点数约定小数点位置固定，浮点数小数点位置随阶码浮动。' }
  ,
  { id: 'co-026', subject: '计算机组成原理', subjectKey: 'computerOrg', difficulty: 0, question: '若地址线为 20 根，按字节编址，最大寻址空间为？', options: ['2MB', '640KB', '1MB', '1KB'], answer: 2, explain: '2^20 个地址 × 1B = 1MB。' }
  ,
  { id: 'co-027', subject: '计算机组成原理', subjectKey: 'computerOrg', difficulty: 0, question: '用 2K×4 位芯片构成 8K×8 位的存储器，需要多少片？', options: ['2 片', '16 片', '4 片', '8 片'], answer: 3, explain: '字数扩展 8K/2K=4 组，位扩展 8/4=2 片/组，共 4×2=8 片。' }
  ,
  { id: 'co-028', subject: '计算机组成原理', subjectKey: 'computerOrg', difficulty: 0, question: '多体交叉存储器（低位交叉编址）的主要优点是？', options: ['流水线式并行访问，提高有效带宽', '降低成本为零', '容量更大', '不需要地址线'], answer: 0, explain: '低位交叉使连续地址分布在不同体，实现流水线并行存取，提高带宽。' }
  ,
  { id: 'co-029', subject: '计算机组成原理', subjectKey: 'computerOrg', difficulty: 0, question: 'Cache 命中率为 95%，命中访问时间 1ns，未命中访问主存时间 100ns，平均访问时间约为？', options: ['约 100ns', '约 5.95ns', '约 95ns', '约 1.05ns'], answer: 1, explain: '0.95×1 + 0.05×100 = 0.95 + 5 = 5.95ns（简化模型，忽略未命中时先访问 Cache 的细节）。' }
  ,
  { id: 'co-030', subject: '计算机组成原理', subjectKey: 'computerOrg', difficulty: 0, question: 'LRU 替换算法淘汰的是？', options: ['随机一行', '最常使用的行', '最近最久未使用的行', '最早装入的行'], answer: 2, explain: 'LRU 利用局部性，替换最长时间未被访问的 Cache 行。' }
  ,
  { id: 'co-031', subject: '计算机组成原理', subjectKey: 'computerOrg', difficulty: 0, question: 'Cache 的局部性原理包括？', options: ['顺序性与封闭性', '随机性与确定性', '并发性与共享性', '时间局部性与空间局部性'], answer: 3, explain: '时间局部性：近期访问的数据可能再次被访问；空间局部性：相邻地址数据可能被访问。' }
  ,
  { id: 'co-032', subject: '计算机组成原理', subjectKey: 'computerOrg', difficulty: 0, question: '虚拟存储器中，快表（TLB）存放在？', options: ['CPU 内部（高速缓存/专用部件）', '磁盘', '寄存器堆之外的外存', '主存页表区'], answer: 0, explain: 'TLB 是 CPU 内部的高速页表缓存；页表在主存中，TLB 缓存其部分页表项。' }
  ,
  { id: 'co-033', subject: '计算机组成原理', subjectKey: 'computerOrg', difficulty: 0, question: '在页式虚拟存储器中，页表的作用是？', options: ['计算校验码', '记录虚拟页号到物理页框号的映射', '保存程序指令', '存储文件数据'], answer: 1, explain: '页表完成逻辑/虚拟页号到物理块号的地址变换，并由有效位等标记状态。' }
  ,
  { id: 'co-034', subject: '计算机组成原理', subjectKey: 'computerOrg', difficulty: 0, question: '指令系统是指？', options: ['CPU 的寄存器集合', '操作系统', '一台计算机全部指令的集合', '程序的源代码'], answer: 2, explain: '指令系统（ISA）是机器指令的集合，规定操作码、寻址方式、数据类型等。' }
  ,
  { id: 'co-035', subject: '计算机组成原理', subjectKey: 'computerOrg', difficulty: 0, question: '下列寻址方式中，取操作数不需要访问内存的是？', options: ['直接寻址', '相对寻址', '间接寻址', '寄存器寻址'], answer: 3, explain: '寄存器寻址的操作数在通用寄存器中，指令执行阶段无需访存。' }
  ,
  { id: 'co-036', subject: '计算机组成原理', subjectKey: 'computerOrg', difficulty: 0, question: '指令中给出的操作数就是实际操作数，这种寻址方式是？', options: ['立即寻址', '间接寻址', '直接寻址', '相对寻址'], answer: 0, explain: '立即寻址把操作数直接编码在指令中，取指后即可使用，速度最快。' }
  ,
  { id: 'co-037', subject: '计算机组成原理', subjectKey: 'computerOrg', difficulty: 0, question: '一条指令由哪两部分组成？', options: ['数据与地址', '操作码字段与地址码字段', '奇偶校验位与数据位', '符号位与尾数'], answer: 1, explain: '指令通常由操作码（指明操作类型）和地址码（操作数地址/立即数）组成。' }
  ,
  { id: 'co-038', subject: '计算机组成原理', subjectKey: 'computerOrg', difficulty: 0, question: 'RISC（精简指令集）的典型特点不包括？', options: ['指令长度固定', '通用寄存器数量多', '指令数量多且格式复杂', '寻址方式少'], answer: 2, explain: 'RISC 指令少、格式规整、长度固定、寻址方式少、寄存器多，多数单周期完成；CISC 才指令多而复杂。' }
  ,
  { id: 'co-039', subject: '计算机组成原理', subjectKey: 'computerOrg', difficulty: 0, question: '在 CPU 中，程序状态字寄存器（PSW）主要存放？', options: ['下一条指令地址', '当前指令编码', '栈顶地址', '条件码、中断屏蔽等状态信息'], answer: 3, explain: 'PSW 保存进位/零/溢出等标志位、中断允许位、特权级等程序状态。' }
  ,
  { id: 'co-040', subject: '计算机组成原理', subjectKey: 'computerOrg', difficulty: 0, question: '流水线中“结构冒险”是指？', options: ['硬件资源冲突导致指令无法同时使用所需部件', '数据依赖导致等待', '分支跳转导致取错指令', '时钟频率过高'], answer: 0, explain: '结构冒险由硬件资源不足/同一部件被多条指令争用引起，可通过资源重复或停顿解决。' }
  ,
  { id: 'co-041', subject: '计算机组成原理', subjectKey: 'computerOrg', difficulty: 1, question: '5 段流水线每段耗时 1ns，连续执行 10 条指令（无冒险）总时间为？', options: ['10ns', '14ns', '5ns', '50ns'], answer: 1, explain: '流水线填满需 k-1 = 4 个周期，之后每周期出一条，时间 = (5 + 10 - 1)×1ns = 14ns。' }
  ,
  { id: 'co-042', subject: '计算机组成原理', subjectKey: 'computerOrg', difficulty: 1, question: '解决流水线数据冒险的常用方法不包括？', options: ['旁路/转发（Forwarding）', '编译器指令调度', '增大主存容量', '插入气泡（停顿）'], answer: 2, explain: '数据冒险可用转发、插入气泡、编译调度等解决；增加主存容量无关。' }
  ,
  { id: 'co-043', subject: '计算机组成原理', subjectKey: 'computerOrg', difficulty: 1, question: '下列哪项属于 CPU 中的控制器部件？', options: ['算术逻辑单元 ALU', '通用寄存器堆', 'Cache 数据阵列', '程序计数器 PC 与指令寄存器 IR'], answer: 3, explain: '控制器包含 PC、IR、指令译码器、时序产生器等，负责取指与产生控制信号；ALU 属运算器。' }
  ,
  { id: 'co-044', subject: '计算机组成原理', subjectKey: 'computerOrg', difficulty: 1, question: '总线按传输内容可分为？', options: ['数据总线、地址总线、控制总线', '串行总线、并行总线', '内部总线、外部总线', '同步总线、异步总线'], answer: 0, explain: '按功能/内容分为数据总线、地址总线、控制总线；其他分类按传输方式/位置等。' }
  ,
  { id: 'co-045', subject: '计算机组成原理', subjectKey: 'computerOrg', difficulty: 1, question: '某总线宽度 32 位，总线时钟频率 66MHz，每个时钟周期传送一次数据，带宽约为？', options: ['2112MB/s', '264MB/s', '32MB/s', '66MB/s'], answer: 1, explain: '带宽 = 4B × 66M/s = 264MB/s。' }
  ,
  { id: 'co-046', subject: '计算机组成原理', subjectKey: 'computerOrg', difficulty: 1, question: '地址总线的宽度决定了？', options: ['一次能传输的数据位数', 'Cache 大小', 'CPU 可直接寻址的最大主存空间', 'CPU 的主频'], answer: 2, explain: '地址线根数 n 决定可表示的地址空间 2^n 个单元，即最大寻址范围。' }
  ,
  { id: 'co-047', subject: '计算机组成原理', subjectKey: 'computerOrg', difficulty: 1, question: '在程序查询 I/O 方式中，CPU 的利用率通常？', options: ['与 DMA 相同', '最高', '不受影响', '较低，因为要不断查询设备状态'], answer: 3, explain: '程序查询（轮询）方式 CPU 忙等设备状态，利用率低；中断/DMA 可释放 CPU。' }
  ,
  { id: 'co-048', subject: '计算机组成原理', subjectKey: 'computerOrg', difficulty: 1, question: 'DMA 方式传送数据时，数据传送控制权由谁掌握？', options: ['DMA 控制器', '操作系统', 'CPU 软件循环', '中断服务程序'], answer: 0, explain: 'DMA 控制器接管总线，在内存与外设间直接成批传送，CPU 只在开始与结束时参与。' }
  ,
  { id: 'co-049', subject: '计算机组成原理', subjectKey: 'computerOrg', difficulty: 1, question: 'CPU 响应中断请求的时机通常是在？', options: ['发生异常时不能响应', '一条指令执行结束后', '任意微操作期间', '取指周期中间'], answer: 1, explain: '通常在当前指令执行结束、下一条指令取指前检查并响应可屏蔽中断。' }
  ,
  { id: 'co-050', subject: '计算机组成原理', subjectKey: 'computerOrg', difficulty: 1, question: '中断向量地址中存放的是？', options: ['磁盘地址', '进程号', '中断服务程序的入口地址（或入口地址的地址）', '用户程序数据'], answer: 2, explain: '中断向量表提供各中断源对应的中断服务程序入口地址，以便快速转入处理。' }
  ,
  { id: 'co-051', subject: '计算机组成原理', subjectKey: 'computerOrg', difficulty: 1, question: '某 CPU 主频 2GHz，程序的平均 CPI 为 2，则 MIPS 约为？', options: ['500', '2000', '4000', '1000'], answer: 3, explain: 'MIPS = 主频 / (CPI × 10^6) = 2×10^9 / (2×10^6) = 1000。' }
  ,
  { id: 'co-052', subject: '计算机组成原理', subjectKey: 'computerOrg', difficulty: 1, question: '程序执行时间（CPU 时间）的计算公式是？', options: ['指令条数 × CPI / 主频', '指令条数 × 主频 / CPI', '主频 / 指令条数', 'CPI / 主频'], answer: 0, explain: 'CPU 时间 = 指令数 × CPI × 时钟周期 = 指令数 × CPI / 主频。' }
  ,
  { id: 'co-053', subject: '计算机组成原理', subjectKey: 'computerOrg', difficulty: 1, question: '下列关于奇偶校验的说法，正确的是？', options: ['能检测并纠正 1 位错误', '只能检测奇数位错误，不能纠错', '能检测偶数位错误', '不需要冗余位'], answer: 1, explain: '单靠奇偶位只能发现奇数位错误，无法定位/纠错（海明码可纠一位错）。' }
  ,
  { id: 'co-054', subject: '计算机组成原理', subjectKey: 'computerOrg', difficulty: 1, question: '海明码（Hamming Code）能够？', options: ['纠正任意多位错误', '检测所有偶数位错误', '检测并纠正一位错误', '只能检错不能纠错'], answer: 2, explain: '汉明码通过多个校验位形成校验子，可定位并纠正一位错误（可扩展为 SECDED 检双错）。' }
  ,
  { id: 'co-055', subject: '计算机组成原理', subjectKey: 'computerOrg', difficulty: 1, question: '如果信息位为 8 位，采用海明码纠正一位错，至少需要多少位校验位？', options: ['5', '8', '3', '4'], answer: 3, explain: '满足 2^k ≥ n + k + 1，n=8：k=4 时 16 ≥ 13 成立，故至少 4 位。' }
  ,
  { id: 'co-056', subject: '计算机组成原理', subjectKey: 'computerOrg', difficulty: 1, question: '在定点补码加减法中，采用双符号位（变形补码）判断溢出的规则是？', options: ['结果双符号位为 01 表示正溢出，10 表示负溢出', '只看最高位进位', '符号位为 00 或 11 时溢出', '两个符号位相同则溢出'], answer: 0, explain: '双符号位 00 正、11 负为正常；01 正溢出，10 负溢出。' }
  ,
  { id: 'co-057', subject: '计算机组成原理', subjectKey: 'computerOrg', difficulty: 0, question: '计算机中，一个字长为 16 位的 CPU 一次能处理的二进制位数是？', options: ['4 位', '16 位', '8 位', '32 位'], answer: 1, explain: '字长指 CPU 一次可处理的二进制数据位数，16 位即 16 个二进制位。' }
  ,
  { id: 'co-058', subject: '计算机组成原理', subjectKey: 'computerOrg', difficulty: 0, question: '下列关于 Cache 与主存的说法，正确的是？', options: ['Cache 断电后保存内容', 'Cache 容量比主存大', 'Cache 的内容是主存内容的副本', '主存速度比 Cache 快'], answer: 2, explain: 'Cache 缓存主存中的热数据副本，容量远小于主存，速度高于主存，断电丢失。' }
  ,
  { id: 'co-059', subject: '计算机组成原理', subjectKey: 'computerOrg', difficulty: 0, question: '组相联映射是？', options: ['组间全相联、组内直接映射', '与全相联相同', '与直接映射相同', '组间直接映射、组内全相联'], answer: 3, explain: '组相联先把 Cache 分组，主存块映射到固定组，组内可放任意行，折中硬件与冲突率。' }
  ,
  { id: 'co-060', subject: '计算机组成原理', subjectKey: 'computerOrg', difficulty: 0, question: '在 CPU 中，通用寄存器的主要作用是？', options: ['暂存运算数据与中间结果', '永久保存程序文件', '存放微程序控制存储器', '管理磁盘'], answer: 0, explain: '通用寄存器由程序员/编译程序使用，暂存操作数、中间结果与地址，速度极快。' }
  ,
  { id: 'co-061', subject: '计算机组成原理', subjectKey: 'computerOrg', difficulty: 0, question: '微程序控制器中，控制存储器（CM）通常存放在？', options: ['磁盘', '只读存储器 ROM 等', '主存数据区', '通用寄存器'], answer: 1, explain: '微程序控制器把微指令集固化在控制存储器中（通常在 CPU 内的 ROM），逐条读出产生控制信号。' }
  ,
  { id: 'co-062', subject: '计算机组成原理', subjectKey: 'computerOrg', difficulty: 0, question: '指令周期中，取指周期的操作是？', options: ['访问外设', '执行运算', '按 PC 从内存取出指令送入 IR，并修改 PC', '写回结果'], answer: 2, explain: '取指周期：PC 内容送地址总线，从主存读出指令送 IR，PC 自动加 1（或按长度增量）。' }
  ,
  { id: 'co-063', subject: '计算机组成原理', subjectKey: 'computerOrg', difficulty: 0, question: '关于总线仲裁，下列说法正确的是？', options: ['总线不需要仲裁', '分布式仲裁不需要任何控制', '仲裁只发生在 CPU 内部', '集中式仲裁由仲裁器统一决定总线使用权'], answer: 3, explain: '多个主设备竞争总线时需仲裁，集中式用中央仲裁器，分布式由各设备自行协调。' }
  ,
  { id: 'co-064', subject: '计算机组成原理', subjectKey: 'computerOrg', difficulty: 0, question: '在 I/O 接口中，数据缓冲寄存器的作用是？', options: ['暂存 CPU 与外设之间传送的数据', '执行运算', '保存程序计数器', '存放地址'], answer: 0, explain: '数据缓冲寄存器用于匹配 CPU 与外设速度差，暂存传送中的数据。' }
  ,
  { id: 'co-065', subject: '计算机组成原理', subjectKey: 'computerOrg', difficulty: 0, question: 'CPU 访问主存时，若 Cache 未命中，通常？', options: ['跳过该指令', '从主存读取数据并调入 Cache', '只从磁盘读取', '直接报错'], answer: 1, explain: '未命中时按映射规则从主存取块，装入 Cache（可能伴随替换），再提供 CPU 所需数据。' }
  ,
  { id: 'co-066', subject: '计算机组成原理', subjectKey: 'computerOrg', difficulty: 0, question: '下列属于运算器组成部分的是？', options: ['磁盘控制器', '地址译码器', 'ALU、通用寄存器组、标志寄存器', 'PC、IR'], answer: 2, explain: '运算器以 ALU 为核心，配合通用寄存器组、暂存器、标志寄存器等；PC/IR 属于控制器。' }
  ,
  { id: 'co-067', subject: '计算机组成原理', subjectKey: 'computerOrg', difficulty: 0, question: '在机器数中，零的表示唯一的是？', options: ['原码和反码', '反码', '原码', '补码'], answer: 3, explain: '补码 0 只有一种编码（全 0），原码和反码都有 +0/-0 两种表示。' }
  ,
  { id: 'co-068', subject: '计算机组成原理', subjectKey: 'computerOrg', difficulty: 0, question: '在 I/O 系统层次中，用于管理外设与内存之间大量数据传送的通道属于？', options: ['DMA 方式的进一步发展（通道 I/O）', '中断', '轮询', '程序查询'], answer: 0, explain: '通道是 DMA 的延伸，可执行通道程序管理多台设备与主存间数据传送，进一步解放 CPU。' }
  ,
  { id: 'co-069', subject: '计算机组成原理', subjectKey: 'computerOrg', difficulty: 0, question: 'CPU 主频为 1GHz，某程序需 10^9 条指令，CPI 为 3，则执行时间约为？', options: ['0.33 秒', '3 秒', '30 秒', '1 秒'], answer: 1, explain: '时间 = 指令数 × CPI / 主频 = 10^9 × 3 / 10^9 = 3 秒。' }
  ,
  { id: 'co-070', subject: '计算机组成原理', subjectKey: 'computerOrg', difficulty: 0, question: '下列关于 RISC 与 CISC 的说法，正确的是？', options: ['CISC 只用硬布线控制器', '两者没有区别', 'CISC 指令数量多、功能复杂；RISC 指令精简、多为单周期', 'RISC 指令复杂且长度可变'], answer: 2, explain: 'CISC 追求指令功能强大复杂；RISC 指令数少、长度固定、寻址方式少，便于流水线。' }
]

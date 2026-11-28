// 历史之镜 · 历史回响（历史投影）数据
// 三块回响分别藏在第二章、第三章、第七章的历史回响场景中；
// 对应章节通关后即可在历史之镜中「重演」回顾，集齐三块回响呼应第八章隐藏结局的「愚者之路」。
import { chapter2Quizzes } from './chapter2'
import { chapter3Quizzes } from './chapter3'
import { chapter7Quizzes } from './chapter7'
import d9 from '../assets/chapter2/第二章D9大雾霾.png'
import e6 from '../assets/chapter3/第三章E6班西港惊魂.png'
import j4 from '../assets/chapter7/第七章J4神弃之地历史.png'

export const historyEchoes = [
  {
    id: 'fog',
    name: '大雾霾',
    chapterId: 'chapter2',
    chapterLabel: '第二章 · 入局',
    knowledge: ['递归', '动态规划'],
    img: d9,
    quiz: chapter2Quizzes.q5,
    blurb: '人造浓雾吞没贝克兰德东区。重演这段层层嵌套的因果，看清「献祭预演」背后真正的仪式。',
    record: [
      '第五纪 1350 年的贝克兰德，东区被一场来历不明的人造浓雾吞没。雾是致命的，贫民窟在浓雾中化作死域。',
      '愚者于历史之镜前引你坠入这段过往。你看见整座城市在浓雾中窒息，看见因果层层嵌套、环环相扣——一步错，便步步错。',
      '浓雾散去，被掩埋的真相浮出水面：东区的地下，有人以失踪的贫民为祭品，进行着一场疯狂的献祭。而那场大雾霾，正是这场献祭的预演。'
    ]
  },
  {
    id: 'bansi',
    name: '班西港惊魂',
    chapterId: 'chapter3',
    chapterLabel: '第三章 · 越界',
    knowledge: ['图遍历', '贝叶斯'],
    img: e6,
    quiz: chapter3Quizzes.q4,
    blurb: '海港之夜真假难辨。从彼此矛盾的历史碎片中，逼近「海神」从来不是神的真相。',
    record: [
      '你追查「海神」的踪迹，愚者却说，真相藏在班西港的过去。镜面泛起涟漪，你坠入多年前的班西港。',
      '那是一个惊魂之夜：某种可怕之物自海底爬上陆地，人群四散奔逃，港口燃起大火，混乱中有人被拖入深海。',
      '历史碎片彼此矛盾、真假难辨。你如拼图般一一对应、验证、串联，最终拼出真相——「海神」从来不是神，而是沉睡于海中的古老存在。拜亚姆的信仰，正是它苏醒的温床。'
    ]
  },
  {
    id: 'godforsaken',
    name: '神弃之地',
    chapterId: 'chapter7',
    chapterLabel: '第七章 · 终局前夜',
    knowledge: ['回溯', '拓扑排序'],
    img: j4,
    quiz: chapter7Quizzes.q3,
    blurb: '诸神与外神的远古大战。还原被时间扭曲的片段，看清这片土地失去「光」的真相。',
    record: [
      '你追着壁画的指引，坠入远古。诸神与某种不可名状的存在，在神弃之地上激战——天空裂开，大地崩碎，光明被剥离。',
      '这场大战，正是壁画上描绘的那一次：外神的第一次降临。这片土地，正是在那场战争中，永久失去了它的「光」。',
      '你从被时间扭曲的混乱片段中还原真相：神弃之地，并非被「神」遗弃，而是被外神的降临，永久地夺走了光。'
    ]
  }
]

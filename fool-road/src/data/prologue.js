import cityImg from '../assets/prologue/序章-现代都市-v3.png'
import roomImg from '../assets/prologue/序章-主角房间-v3.png'
import skyImg from '../assets/prologue/序章-天空裂开.png'
import fogImg from '../assets/prologue/序章-灰雾弥漫.png'
import castleImg from '../assets/prologue/序章-源堡古堡.png'
import foolImg from '../assets/prologue/序章-愚者端坐.png'
import streetImg from '../assets/prologue/序章-陌生街道.png'

// 对话类型：narration 旁白 / fool 愚者 / emphasis 强调
export const prologueScenes = [
  {
    id: 1, title: '现代都市', img: cityImg,
    lines: [
      { type: 'narration', text: '这个时代，人工智能已经无所不能。' },
      { type: 'narration', text: '它能写代码，能证明定理，能解答一切问题。' },
      { type: 'narration', text: '人类曾经引以为傲的一切——计算、推理、证明——如今只要一句话，AI 就能代劳。' },
      { type: 'narration', text: '于是，大多数人渐渐忘记了：' },
      { type: 'emphasis', text: '计算机的初衷，是用逻辑理解世界。' }
    ]
  },
  {
    id: 2, title: '主角房间', img: roomImg,
    lines: [
      { type: 'narration', text: '你是少数还记得的人。' },
      { type: 'narration', text: '在这个人人都把思考外包给 AI 的时代，你依然固执地一行行写着代码，亲手推演每一个步骤，亲手验证每一个结论。' },
      { type: 'narration', text: '同事们笑你迂腐：「有 AI 不用，你这不是自讨苦吃吗？」' },
      { type: 'narration', text: '朋友们说你跟不上时代：「这年头谁还背这些基础知识？」' },
      { type: 'narration', text: '你不辩解。' },
      { type: 'narration', text: '你只是记得，很多年前，你第一次让机器听懂你的指令时，那种踏实的、只属于创造者的快乐。' },
      { type: 'narration', text: '那种快乐，AI 给不了。' },
      { type: 'emphasis', text: '工具可以外包，但理解不能外包。' }
    ]
  },
  {
    id: 3, title: '天空裂开', img: skyImg,
    lines: [
      { type: 'narration', text: '人类愈发狂妄。', bg: roomImg },
      { type: 'narration', text: '他们以为，凭借超级 AI，自己已经站在了「神」的位置。', bg: roomImg },
      { type: 'narration', text: '直到那一天——', bg: roomImg },
      { type: 'emphasis', text: '天空，裂开了。', bg: skyImg },
      { type: 'emphasis', text: '外神，降临了。' },
      { type: 'narration', text: '它们不属于这个世界，超越了人类所有的理解。' },
      { type: 'narration', text: '超级 AI 在它们面前，如同一件可笑的玩具；人类的狂妄，在它们面前，如同孩童的呓语。' },
      { type: 'narration', text: '城市陷入混乱，文明摇摇欲坠。' }
    ]
  },
  {
    id: 4, title: '灰雾弥漫', img: fogImg,
    lines: [
      { type: 'narration', text: '世界陷入混乱的那一夜，你的脑海中，毫无征兆地浮现出一段密语。', bg: skyImg },
      { type: 'narration', text: '它像一道烙印，灼热、清晰、挥之不去：', bg: skyImg },
      { type: 'emphasis', text: '「不属于这个时代的愚者，灰雾之上的神秘主宰，执掌好运的黄黑之王的眷者……」', bg: skyImg },
      { type: 'narration', text: '你不知道它从何而来。', bg: skyImg },
      { type: 'narration', text: '但你隐约觉得，这或许是唯一的出口。', bg: skyImg },
      { type: 'narration', text: '在濒临绝望的那一刻，你念诵出了那段密语。', bg: skyImg },
      { type: 'emphasis', text: '灰雾，随之弥漫。', bg: fogImg },
      { type: 'narration', text: '它们从四面八方涌来，淹没了你的视线，吞没了窗外的尖叫声。' }
    ]
  },
  {
    id: 5, title: '源堡古堡', img: castleImg,
    lines: [
      { type: 'narration', text: '你穿过层层灰雾，向上，向上——', bg: fogImg },
      { type: 'emphasis', text: '直到看见一座漂浮于灰雾之上的古堡。' }
    ]
  },
  {
    id: 6, title: '愚者端坐', img: foolImg,
    lines: [
      { type: 'narration', text: '那尊身影笼罩在灰雾之中。你看不清他的面容，只能看见一个模糊的、威严的轮廓。' },
      { type: 'fool', text: '「你念诵了我的密语。」' },
      { type: 'narration', text: '你张了张嘴，却发不出声音。' },
      { type: 'fool', text: '「人类因狂妄，招来了外神。」' },
      { type: 'fool', text: '「而你，因坚守，来到了这里。」' },
      { type: 'narration', text: '灰雾在他的指尖流转。他凝视着你，仿佛看穿了你的全部。' },
      { type: 'fool', text: '「你的知识，将是你唯一的依靠——」' },
      { type: 'fool', text: '「——也是你最大的危险。」' }
    ]
  },
  {
    id: 7, title: '陌生街道', img: streetImg,
    lines: [
      { type: 'narration', text: '你发现自己躺在一条陌生的街道上。' },
      { type: 'narration', text: '冰凉的雨丝打在脸上。蒸汽从远处的烟囱喷涌而出，与浓雾纠缠在一起。' },
      { type: 'narration', text: '钟楼的钟声，在雾中沉闷地回荡。' },
      { type: 'narration', text: '空气中弥漫着煤灰、铁锈，和某种说不清的神秘气息。' },
      { type: 'emphasis', text: '这里，不是你的世界。' },
      { type: 'emphasis', text: '这里，是诡秘之地。' },
      { type: 'emphasis', text: '而你的冒险，才刚刚开始。' }
    ]
  }
]

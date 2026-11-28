<script setup>
import { useRouter } from 'vue-router'
import { useGame, progressRoute } from '../store/game'

const router = useRouter()
const game = useGame()

function start() {
  game.guideSeen = true
  if (game.nickname) {
    const target = progressRoute[game.progress]
    router.push(target && target !== '/' ? target : '/nickname')
  } else {
    router.push('/nickname')
  }
}
</script>

<template>
  <div class="page">
    <div class="fog-bg"></div>

    <div class="guide-scroll">
      <div class="page-head">
        <h2>玩 家 指 导</h2>
        <p>新手必读 · 直接讲玩法，不绕弯子</p>
      </div>

      <!-- 一、这是什么游戏 -->
      <section class="g-card">
        <h3 class="g-title"><span>一</span>这是什么游戏</h3>
        <p class="g-text">《愚者之路》是一款<em>剧情驱动的学习游戏</em>，以《诡秘之主》世界观为背景。</p>
        <p class="g-text">你是一名穿越者，掌握着现代知识（数学、计算机）。在这个世界里，<em>知识就是力量</em>——你靠解题、解谜一路变强，从序列 9 晋升到序列 0，最终继承「愚者」之位。</p>
      </section>

      <!-- 二、核心玩法 -->
      <section class="g-card">
        <h3 class="g-title"><span>二</span>核心玩法（一句话）</h3>
        <p class="g-flow">
          <b>推进剧情</b><i>→</i><b>遇到挑战</b><i>→</i><b>答对/解谜成功则变强，答错则累积失控值</b><i>→</i><b>晋升序列</b>
        </p>
        <p class="g-text muted">整个游戏是一条主线剧情（8 章），你从「初醒」一路走到「愚者」。每一道关卡都是剧情的一部分，不是外挂的答题卡。</p>
      </section>

      <!-- 三、两种模式 -->
      <section class="g-card">
        <h3 class="g-title"><span>三</span>两种模式（开局选一个）</h3>
        <div class="g-table">
          <div class="g-row g-head"><span>模式</span><span>挑战形式</span><span>适合谁</span></div>
          <div class="g-row"><span><b>学习模式</b></span><span>考研级专业题（408 + 数学）</span><span>备考、边玩边学</span></div>
          <div class="g-row"><span><b>娱乐模式</b></span><span>解谜游戏（机关、推理、迷宫）</span><span>纯玩、不想做题</span></div>
        </div>
        <p class="g-text muted">两种模式剧情完全一样，只是「闯关方式」不同。难度可选 <b>休闲 / 硬核</b>。</p>
      </section>

      <!-- 四、关键数值 -->
      <section class="g-card">
        <h3 class="g-title"><span>四</span>关键数值</h3>
        <div class="g-table">
          <div class="g-row g-head"><span>数值</span><span>说明</span></div>
          <div class="g-row"><span><b>序列</b></span><span>你的等级，从 9 升到 0（0 是真神），晋升需通关对应章节。</span></div>
          <div class="g-row"><span><b>灵性</b></span><span>使用职业能力的燃料，用能力会消耗，答对/休息会恢复。</span></div>
          <div class="g-row"><span><b>失控值</b></span><span>答错会累积（0–100），满了触发「失控」，但不清进度，只强制复习薄弱处。</span></div>
          <div class="g-row"><span><b>积分</b></span><span>答对/通关/晋升获得，用于排行榜排名。</span></div>
          <div class="g-row"><span><b>连击</b></span><span>连续答对累积连击，3 连击 ×1.2、5 连击 ×1.5。</span></div>
        </div>
      </section>

      <!-- 五、职业 -->
      <section class="g-card">
        <h3 class="g-title"><span>五</span>职业（8 选 1）</h3>
        <p class="g-text">开局选一个职业，决定你的<em>认知策略</em>（怎么解题）和<em>本命学科</em>（该学科消耗减 30%、效果加成）：</p>
        <div class="g-table">
          <div class="g-row g-head"><span>职业</span><span>主学科</span><span>能力一句话</span></div>
          <div class="g-row"><span><b>占卜家</b></span><span>算法</span><span>预演后果再决定</span></div>
          <div class="g-row"><span><b>通识者</b></span><span>数据结构</span><span>拆解复杂对象</span></div>
          <div class="g-row"><span><b>仲裁人</b></span><span>操作系统</span><span>调整先后与优先级</span></div>
          <div class="g-row"><span><b>学徒</b></span><span>组成原理</span><span>追一层底层原理</span></div>
          <div class="g-row"><span><b>窥秘人</b></span><span>高等数学</span><span>渐进逼近</span></div>
          <div class="g-row"><span><b>观众</b></span><span>线性代数</span><span>换视角重述</span></div>
          <div class="g-row"><span><b>怪物</b></span><span>概率论</span><span>重掷一次</span></div>
          <div class="g-row"><span><b>阅读者</b></span><span>数理统计</span><span>从样本榨取证据</span></div>
        </div>
        <p class="g-text muted">职业是「弱绑定」：能力对所有学科通用，只是本命学科有加成。选哪个都能通关。</p>
      </section>

      <!-- 六、源堡 -->
      <section class="g-card">
        <h3 class="g-title"><span>六</span>源堡（你的家）</h3>
        <p class="g-text">源堡是灰雾之上的枢纽，贯穿全程：</p>
        <div class="g-table">
          <div class="g-row g-head"><span>房间</span><span>作用</span></div>
          <div class="g-row"><span><b>占星室</b></span><span>消耗灵性换关卡提示</span></div>
          <div class="g-row"><span><b>藏书室</b></span><span>知识图谱（看知识点关联）</span></div>
          <div class="g-row"><span><b>封印室</b></span><span>错题本（错题都收在这）</span></div>
          <div class="g-row"><span><b>仪式室</b></span><span>序列晋升 / 转职</span></div>
          <div class="g-row"><span><b>历史之镜</b></span><span>进入「历史回响」副本</span></div>
          <div class="g-row"><span><b>灰雾深渊</b></span><span>灰雾资源、学习周报</span></div>
          <div class="g-row"><span><b>灰雾阶梯</b></span><span>存档 / 快速旅行</span></div>
        </div>
      </section>

      <!-- 七、塔罗会 -->
      <section class="g-card warn">
        <h3 class="g-title"><span>七</span>塔罗会与你的塔罗身份</h3>
        <p class="g-text">源堡里有一张青铜长桌，长桌旁坐着一群人以<em>塔罗牌</em>为代号（愚者、正义、倒吊人、太阳……）。</p>
        <p class="g-text"><b>你也会有一张属于自己的塔罗牌</b>——它代表你在塔罗会的身份。</p>
        <div class="g-alert">⚠️ 你的塔罗身份<em>不是开局就选</em>，而是在序章<em>见到愚者之后</em>，由愚者邀请你选。别急着纠结，先玩下去。</div>
      </section>

      <!-- 八、新手第一步 -->
      <section class="g-card">
        <h3 class="g-title"><span>八</span>新手第一步（你马上要经历的）</h3>
        <ol class="g-steps">
          <li><b>设置昵称</b></li>
          <li><b>选择现代身份</b><span>（现实人生档案）</span></li>
          <li><b>选模式 / 难度</b></li>
          <li><b>选职业</b></li>
          <li><b>进入序章剧情</b><span> → 穿越到诡秘之地</span></li>
          <li class="hl"><b>见到愚者 → 选择塔罗身份</b></li>
          <li><b>进入源堡</b><span>，正式开始冒险</span></li>
        </ol>
      </section>

      <div class="g-summary">一句话总结：跟着剧情走，遇到题就答、谜就解，答错别怕（只会让你复习），一路晋升到愚者。<em>塔罗牌等见了愚者再选。</em></div>

      <div class="page-actions">
        <button class="btn btn-primary" style="min-width: 240px" @click="start">开始冒险</button>
      </div>
    </div>
  </div>
</template>

<style scoped>
.guide-scroll { position: relative; z-index: 2; flex: 1; overflow-y: auto; padding: 4px 20px 0; }
.g-card {
  background: linear-gradient(180deg, rgba(35,32,39,0.9), rgba(27,26,32,0.92));
  border: 1px solid var(--line); border-radius: 12px; padding: 18px 20px;
  margin-bottom: 14px; max-width: 720px; margin-left: auto; margin-right: auto;
}
.g-card.warn { border-color: rgba(201,164,92,0.45); }
.g-title { font-size: 17px; color: var(--gold-bright); letter-spacing: 2px; margin-bottom: 12px; }
.g-title span {
  display: inline-block; min-width: 22px; margin-right: 8px; text-align: center;
  color: var(--gold); border: 1px solid var(--gold); border-radius: 50%; font-size: 13px; line-height: 20px;
}
.g-text { font-size: 14px; color: var(--paper); line-height: 1.9; }
.g-text.muted { color: var(--muted-light); }
.g-text em { color: var(--gold-bright); font-style: normal; }

.g-flow { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; font-size: 14px; color: var(--paper); margin-bottom: 8px; }
.g-flow b { color: var(--gold-bright); font-weight: 600; }
.g-flow i { color: var(--gold-dim); font-style: normal; }

.g-table { border: 1px solid var(--line); border-radius: 8px; overflow: hidden; margin: 10px 0; }
.g-row { display: grid; grid-template-columns: 1fr 1.4fr 1.2fr; gap: 10px; padding: 9px 12px; font-size: 13px; color: var(--paper); line-height: 1.6; }
.g-row + .g-row { border-top: 1px solid rgba(138,138,146,0.16); }
.g-row.g-head { background: rgba(201,164,92,0.08); color: var(--gold); font-size: 12px; letter-spacing: 1px; }
.g-row b { color: var(--gold-bright); font-weight: 600; }
.g-table .g-row:nth-child(1) { grid-template-columns: 1fr 1.4fr 1.2fr; }

.g-alert {
  margin-top: 12px; padding: 12px 14px; border-radius: 8px; font-size: 13px; line-height: 1.8;
  color: var(--gold-bright); background: rgba(201,164,92,0.1); border: 1px dashed rgba(201,164,92,0.55);
}
.g-alert em { color: #ffd98a; font-style: normal; font-weight: 600; }

.g-steps { list-style: none; counter-reset: s; padding: 0; margin: 8px 0 0; }
.g-steps li {
  counter-increment: s; position: relative; padding: 8px 0 8px 44px;
  font-size: 14px; color: var(--paper); line-height: 1.7;
}
.g-steps li::before {
  content: counter(s); position: absolute; left: 0; top: 8px; width: 28px; height: 28px;
  border-radius: 50%; border: 1px solid var(--gold); color: var(--gold);
  display: flex; align-items: center; justify-content: center; font-size: 13px;
}
.g-steps li b { color: var(--gold-bright); }
.g-steps li span { color: var(--muted-light); }
.g-steps li.hl::before { background: var(--gold); color: #14140f; font-weight: 600; }
.g-steps li.hl b { color: #ffd98a; }

.g-summary {
  max-width: 720px; margin: 2px auto 16px; padding: 14px 16px; border-radius: 10px;
  font-size: 13px; color: var(--muted-light); line-height: 1.8;
  background: rgba(20,20,26,0.6); border: 1px solid var(--line);
}
.g-summary em { color: var(--gold-bright); font-style: normal; }
</style>

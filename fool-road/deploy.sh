#!/bin/bash
# 一键部署：把本地改动推送到生产服务器 121.196.46.236
# 用法：cd fool-road && bash deploy.sh   （首次连接时输入一次 root 密码）
set -euo pipefail

# 若 PATH 里没有 node/npm，补上本地安装的版本（避免报 npm: command not found）
NODE_BIN="/Users/zhangzhangkunpeng/.workbuddy/binaries/node/versions/20.18.0/bin"
if ! command -v npm >/dev/null 2>&1; then
  export PATH="$NODE_BIN:$PATH"
fi

SRC="$(cd "$(dirname "$0")" && pwd)"
HOST="root@121.196.46.236"
CTL="/tmp/foolroad-ssh-$$"
TARBALL="/tmp/foolroad-server.tar.gz"

echo "==> 1/5 打包后端代码"
cd "$SRC"
# compendium.js 是 server 侧物品种子的数据源；生产机上不存在 ../src/data，
# 必须随包放进 server/data/，否则 seed 会因 ERR_MODULE_NOT_FOUND 失败。
mkdir -p server/data
cp src/data/compendium.js server/data/compendium.js
cp src/data/monsters.js server/data/monsters.js
cp src/data/questionBank.js server/data/questionBank.js
tar czf "$TARBALL" --exclude=node_modules --exclude=.env --exclude=uploads --exclude=__pycache__ --exclude=.venv server ml

echo "==> 2/5 构建前端"
npm run build >/dev/null

echo "==> 3/5 建立 SSH 连接（此处输入一次 root 密码）"
ssh -o ControlMaster=auto -o ControlPath="$CTL" -o ControlPersist=120 "$HOST" true
SSH="ssh -o ControlPath=$CTL"
SCP="scp -o ControlPath=$CTL"

echo "==> 4/5 上传前端与后端"
$SCP "$TARBALL" "$HOST:/root/"
$SCP -r "$SRC/dist/"* "$HOST:/var/www/foolroad/"

echo "==> 5/5 服务器端：解压后端 + 数据库迁移 + 重启 pm2"
$SSH "$HOST" 'bash -s' <<'REMOTE'
set -euo pipefail

# 解压后端（.env 未打包，不会覆盖服务器上的真实配置）
cd /root
tar xzf /root/foolroad-server.tar.gz

# 数据库 DDL 迁移：users 表 owner 是 postgres（超级用户），业务连接用户 foolroad 无 ALTER 权限，
# 因此必须用 postgres 用户执行 DDL。root 可直接 sudo，无需密码。
cd /root/server
sudo -u postgres psql -d foolroad <<'SQL' || echo "!! postgres 迁移失败，请检查数据库"
ALTER TABLE users ADD COLUMN IF NOT EXISTS first_score INTEGER DEFAULT 0;
UPDATE users SET first_score = GREATEST(first_score, score) WHERE first_score < score;
ALTER TABLE users ADD COLUMN IF NOT EXISTS score_updated_at TIMESTAMPTZ;
DROP INDEX IF EXISTS idx_users_leaderboard;
CREATE INDEX IF NOT EXISTS idx_users_leaderboard
  ON users (first_score DESC, score DESC, sequence ASC, score_updated_at ASC NULLS LAST, created_at ASC);
CREATE TABLE IF NOT EXISTS question_stats (
  id         BIGSERIAL PRIMARY KEY,
  chapter_id VARCHAR(32) NOT NULL,
  quiz_key   VARCHAR(64) NOT NULL,
  mode       VARCHAR(16),
  subject    VARCHAR(64),
  question   TEXT,
  attempts   INTEGER DEFAULT 0,
  correct    INTEGER DEFAULT 0,
  updated_at TIMESTAMPTZ DEFAULT now(),
  UNIQUE (chapter_id, quiz_key, mode)
);
-- 历史账号昵称为空时，用账号作为临时昵称兜底（避免与已有昵称冲突）
UPDATE users u SET nickname = u.account
WHERE u.nickname IS NULL
  AND NOT EXISTS (SELECT 1 FROM users x WHERE x.nickname = u.account AND x.id <> u.id);
-- 古灵阁经济系统：用户金币字段（DDL 需 postgres 权限，故在此兜底）
ALTER TABLE users ADD COLUMN IF NOT EXISTS coins BIGINT NOT NULL DEFAULT 0;
ALTER TABLE users ADD COLUMN IF NOT EXISTS coins_frozen BIGINT NOT NULL DEFAULT 0;
ALTER TABLE users ADD COLUMN IF NOT EXISTS coins_bank BIGINT NOT NULL DEFAULT 0;
-- 管理端一次性下发失控值（NULL = 无待下发）
ALTER TABLE users ADD COLUMN IF NOT EXISTS control_override INTEGER;
ALTER TABLE users ADD COLUMN IF NOT EXISTS last_login_ip VARCHAR(45);
ALTER TABLE users ADD COLUMN IF NOT EXISTS avatar VARCHAR(255);
SQL

# AI 模型服务（Python FastAPI，端口 8001）：全自动配置，用户不用手动安装。
# 1) 缺 python3 / venv 时自动 apt 安装；
# 2) 优先用 /root/ml/.venv，失败退回系统 python3；
# 3) 依赖缺就装（默认源失败自动换清华源）；
# 4) 只有依赖真的能 import 才启动 pm2；最后 curl /health 自检。
if [ -d /root/ml ]; then
  cd /root/ml
  ML_LOG="/root/ml/deploy-ml.log"
  : > "$ML_LOG"

  if ! command -v python3 >/dev/null 2>&1; then
    if command -v apt-get >/dev/null 2>&1; then
      apt-get update -qq >> "$ML_LOG" 2>&1 || true
      apt-get install -y -qq python3 python3-venv python3-pip >> "$ML_LOG" 2>&1 || true
    fi
  fi

  ML_PY=""
  if [ -x /root/ml/.venv/bin/python ]; then
    ML_PY=/root/ml/.venv/bin/python
  elif command -v python3 >/dev/null 2>&1 && python3 -m venv /root/ml/.venv >> "$ML_LOG" 2>&1 && [ -x /root/ml/.venv/bin/python ]; then
    ML_PY=/root/ml/.venv/bin/python
  else
    # venv 失败：常见于缺 python3-venv，先尝试补装再重试一次
    if command -v apt-get >/dev/null 2>&1 && command -v python3 >/dev/null 2>&1; then
      apt-get update -qq >> "$ML_LOG" 2>&1 || true
      apt-get install -y -qq python3-venv python3-pip >> "$ML_LOG" 2>&1 || true
      if python3 -m venv /root/ml/.venv >> "$ML_LOG" 2>&1 && [ -x /root/ml/.venv/bin/python ]; then
        ML_PY=/root/ml/.venv/bin/python
      fi
    fi
    if [ -z "$ML_PY" ] && command -v python3 >/dev/null 2>&1; then
      ML_PY="$(command -v python3)"
    fi
  fi

  ML_DEPS_OK=0
  if [ -n "$ML_PY" ]; then
    if ! "$ML_PY" -c "import fastapi, uvicorn, numpy, pydantic" >/dev/null 2>&1; then
      if [ -x /root/ml/.venv/bin/pip ]; then
        PIPC="/root/ml/.venv/bin/pip"
      else
        PIPC="$ML_PY -m pip"
      fi
      $PIPC install -q -r requirements.txt >> "$ML_LOG" 2>&1 || true
      if ! "$ML_PY" -c "import fastapi, uvicorn, numpy, pydantic" >/dev/null 2>&1; then
        $PIPC install -q -i https://pypi.tuna.tsinghua.edu.cn/simple -r requirements.txt >> "$ML_LOG" 2>&1 || true
      fi
    fi
    if "$ML_PY" -c "import fastapi, uvicorn, numpy, pydantic" >/dev/null 2>&1; then
      ML_DEPS_OK=1
    fi
  fi

  if [ "$ML_DEPS_OK" = "1" ]; then
    pm2 delete foolroad-ml >/dev/null 2>&1 || true
    pm2 start "$ML_PY" --name foolroad-ml --cwd /root/ml --interpreter none -- -m uvicorn app.main:app --host 127.0.0.1 --port 8001 >> "$ML_LOG" 2>&1 || true
  else
    pm2 delete foolroad-ml >/dev/null 2>&1 || true
    echo "!! AI 模型依赖未能安装，详细日志见 /root/ml/deploy-ml.log"
  fi
fi

# 重启后端服务
pm2 restart foolroad-api
pm2 save
echo "DEPLOY_OK"
REMOTE

echo "==> 验证：AI 模型服务是否已启动"
sleep 3
MLH="$(ssh -o ControlPath=$CTL "$HOST" "curl -s -m 5 http://127.0.0.1:8001/health" 2>/dev/null || true)"
if echo "$MLH" | grep -q '"ok":true'; then
  echo "==> AI 模型服务正常运行（8001 端口），AI 功能可用"
else
  echo "!! AI 模型服务未启动：游戏其余功能不受影响"
  echo "   可把服务器 /root/ml/deploy-ml.log 最后 20 行发给助手排查"
fi

$SSH -O exit "$HOST" >/dev/null 2>&1 || true

echo "==> 验证：排行榜接口是否已恢复"
sleep 2
LB="$(curl -sS -m 10 "http://121.196.46.236/api/leaderboard?type=total&career=" 2>/dev/null || true)"
if echo "$LB" | grep -q 'first_score'; then
  echo "!! 仍然报 first_score 缺失 —— 后端未重启成功或迁移未执行"
  echo "   请手动执行：ssh root@121.196.46.236 'pm2 logs foolroad-api --lines 60 --nostream'"
else
  echo "==> 排行榜接口已恢复正常，first_score 字段已补齐"
fi
echo "==> 部署完成"

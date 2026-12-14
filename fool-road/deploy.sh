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
tar czf "$TARBALL" --exclude=node_modules --exclude=.env --exclude=uploads server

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
ALTER TABLE users ADD COLUMN IF NOT EXISTS last_login_ip VARCHAR(45);
ALTER TABLE users ADD COLUMN IF NOT EXISTS avatar VARCHAR(255);
SQL

# 重启后端服务
pm2 restart foolroad-api
pm2 save
echo "DEPLOY_OK"
REMOTE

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

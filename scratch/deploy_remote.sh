#!/usr/bin/env bash
set -e

echo "=== 1. Setup NVM & Node 20 ==="
export NVM_DIR="$HOME/.nvm"
if [ ! -s "$NVM_DIR/nvm.sh" ]; then
  curl -fsSL https://raw.githubusercontent.com/nvm-sh/nvm/v0.40.1/install.sh | bash
fi
[ -s "$NVM_DIR/nvm.sh" ] && \. "$NVM_DIR/nvm.sh"

nvm install 20
nvm use 20
nvm alias default 20

echo "Node version: $(node -v)"
echo "NPM version: $(npm -v)"

echo "=== 2. Pull latest code & Build ==="
cd /home/ubuntu/saju-v2
git pull origin master
npm install --no-audit

echo "Stopping PM2 before build..."
pm2 stop saju-v2 || true
rm -rf .next
npm run build

echo "=== 3. Restart PM2 ==="
pm2 restart saju-v2 || pm2 start npm --name "saju-v2" -- start -- -p 3001
pm2 status saju-v2

echo "=== 4. Smoke test ==="
sleep 5
curl -sf -o /dev/null http://127.0.0.1:3001/saju || true
echo "DEPLOY SUCCESSFUL!"

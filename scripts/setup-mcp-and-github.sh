#!/usr/bin/env bash
set -e
echo "=== Configuring Universal MCP Servers & GitHub Auto-Push ==="
command -v claude >/dev/null 2>&1 && {
  claude mcp add wispr-flow --transport http https://api.wisprflow.ai/connect/mcp || true
  claude mcp add unicorn-studio --transport http https://mcp.unicorn.studio/mcp || true
}
npm install
git init
git add .
git commit -m "feat: initialize NexusForge Sovereign Studio full-stack workspace" || true
echo "✅ Setup complete! Run 'npm run dev' to launch locally or 'gh repo create --public --source=. --push' to deploy."

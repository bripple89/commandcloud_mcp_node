#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

echo "=== Command Cloud MCP Server (Node.js) — Install ==="
echo ""

# ── Check Node.js ────────────────────────────────────────────────────

if ! command -v node &>/dev/null; then
  echo "ERROR: Node.js is required but not found."
  echo "Install from https://nodejs.org (v18 or later)"
  exit 1
fi

NODE_MAJOR=$(node -e "console.log(process.versions.node.split('.')[0])")
if [ "$NODE_MAJOR" -lt 18 ]; then
  echo "ERROR: Node.js 18+ required. Found v$(node -v)."
  echo "Install from https://nodejs.org"
  exit 1
fi

echo "[1/3] Node.js $(node -v) detected"

# ── Install dependencies ─────────────────────────────────────────────

echo "[2/3] Installing dependencies..."
cd "$SCRIPT_DIR"

if [ -f package-lock.json ]; then
  npm ci --silent 2>/dev/null || npm install --silent
else
  npm install --silent
fi

# ── Build ────────────────────────────────────────────────────────────

echo "[3/3] Building TypeScript..."
npx tsc

# ── Verify ───────────────────────────────────────────────────────────

if [ ! -f "$SCRIPT_DIR/dist/server.js" ]; then
  echo "ERROR: Build failed — dist/server.js not found."
  exit 1
fi

echo ""
echo "=== Installation complete ==="
echo ""

# ── Print mcp.json config ────────────────────────────────────────────

SERVER_PATH="$SCRIPT_DIR/dist/server.js"

cat <<INSTRUCTIONS
Add the following to ~/.cursor/mcp.json inside the "mcpServers" object.
Replace each <PLACEHOLDER> with your actual credentials.

If ~/.cursor/mcp.json doesn't exist, create it with:

  { "mcpServers": { } }

then paste the block below inside the braces.

────────────────────────────────────────────────────────────────────
INSTRUCTIONS

cat <<CONFIG
    "command-cloud": {
      "type": "stdio",
      "command": "node",
      "args": ["$SERVER_PATH"],
      "env": {
        "COMMAND_CLOUD_ENTITY_REF": "<YOUR_ENTITY_GUID>",
        "COMMAND_CLOUD_API_KEY": "<YOUR_X_API_KEY>",
        "COMMAND_CLOUD_CLIENT_ID": "<YOUR_CLIENT_ID>",
        "COMMAND_CLOUD_CLIENT_SECRET": "<YOUR_CLIENT_SECRET>",
        "COMMAND_CLOUD_API_SCOPE_REF": "<YOUR_API_SCOPE_REF>"
      }
    }
CONFIG

cat <<FOOTER
────────────────────────────────────────────────────────────────────

After pasting and filling in credentials, restart Cursor (Cmd+Q / Ctrl+Q).
Then ask: "Check the Command Cloud auth status" to verify.

See README.md for full documentation and SECURITY.md for the security assessment.
FOOTER

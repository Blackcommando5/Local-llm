#!/bin/bash
# ===================================================
#  Portable AI - starts the chat API + Next.js web UI
#
#  Shared by Linux/start.sh and Mac/start.command. The
#  Ollama engine is expected to already be running;
#  each platform script handles that part.
#
#    Node   :3000  serves the Next.js UI and forwards
#                  /api and /ollama through to Python
#    Python :3333  chat persistence, settings, hardware
#                  stats, Ollama proxy
# ===================================================

set -u

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
SHARED_DIR="$(dirname "$SCRIPT_DIR")"

# Node runtime used for the Next.js UI. Bump this to upgrade.
NODE_VERSION="v24.19.0"

WEB_PORT="${WEB_PORT:-3000}"
API_PORT="${API_PORT:-3333}"

PYTHON_PID=""
NODE_PID=""

cleanup() {
    [ -n "$NODE_PID" ] && kill "$NODE_PID" 2>/dev/null
    [ -n "$PYTHON_PID" ] && kill "$PYTHON_PID" 2>/dev/null
    return 0
}
trap cleanup EXIT INT TERM

# ── Locate Python ──────────────────────────────────────
if command -v python3 &> /dev/null; then
    PYTHON_CMD="python3"
elif command -v python &> /dev/null; then
    PYTHON_CMD="python"
else
    echo "ERROR: Python not found. Install python3 and try again."
    exit 1
fi

# ── Locate Node, downloading a portable copy if needed ──
NODE_CMD=""
if [ -x "$SHARED_DIR/node/bin/node" ]; then
    NODE_CMD="$SHARED_DIR/node/bin/node"
    echo "[OK] Using portable Node from USB drive."
elif command -v node &> /dev/null; then
    NODE_CMD="node"
    echo "[OK] Using system Node."
else
    case "$(uname -s)" in
        Darwin) NODE_OS="darwin" ;;
        Linux)  NODE_OS="linux" ;;
        *)      echo "ERROR: Unsupported platform $(uname -s)."; exit 1 ;;
    esac
    case "$(uname -m)" in
        x86_64|amd64)  NODE_ARCH="x64" ;;
        arm64|aarch64) NODE_ARCH="arm64" ;;
        *) echo "ERROR: Unsupported CPU $(uname -m)."; exit 1 ;;
    esac

    NODE_PKG="node-${NODE_VERSION}-${NODE_OS}-${NODE_ARCH}"
    NODE_URL="https://nodejs.org/dist/${NODE_VERSION}/${NODE_PKG}.tar.gz"

    echo "==================================================="
    echo "  Node.js not found - installing to USB drive"
    echo "==================================================="
    echo ""
    echo "  Downloading portable Node ${NODE_VERSION} (${NODE_OS}-${NODE_ARCH})..."
    echo "  (This only happens once, ~35MB download)"
    echo ""

    if ! curl -fL "$NODE_URL" -o "$SHARED_DIR/node.tar.gz"; then
        echo "Download failed. Please check your internet connection."
        exit 1
    fi

    echo "Extracting..."
    rm -rf "$SHARED_DIR/node-tmp"
    mkdir -p "$SHARED_DIR/node-tmp"
    tar -xzf "$SHARED_DIR/node.tar.gz" -C "$SHARED_DIR/node-tmp"
    rm -rf "$SHARED_DIR/node"
    mv "$SHARED_DIR/node-tmp/$NODE_PKG" "$SHARED_DIR/node"
    rm -rf "$SHARED_DIR/node-tmp" "$SHARED_DIR/node.tar.gz"

    if [ -x "$SHARED_DIR/node/bin/node" ]; then
        NODE_CMD="$SHARED_DIR/node/bin/node"
        echo "[OK] Portable Node installed on USB successfully!"
    else
        echo "Failed to extract Node. Please try again."
        exit 1
    fi
fi

# ── Verify the built UI is present ─────────────────────
if [ ! -f "$SHARED_DIR/webui/server.js" ]; then
    echo ""
    echo "==================================================="
    echo "  ERROR: Chat UI Not Built!"
    echo "==================================================="
    echo ""
    echo "  Shared/webui is missing. Build it from the WebUI"
    echo "  folder on a machine with Node installed:"
    echo ""
    echo "      cd WebUI"
    echo "      npm install"
    echo "      npm run bundle"
    echo ""
    exit 1
fi

# ── Start the chat API server ──────────────────────────
# The UI build has this port baked into its rewrites, so unlike the web port it
# cannot move. Identify what is answering rather than trusting a bare 200.
API_BODY="$(curl -s -m 3 "http://127.0.0.1:${API_PORT}/api/stats" 2>/dev/null || true)"
if [ -n "$API_BODY" ]; then
    if ! printf '%s' "$API_BODY" | grep -q "cpu_percent"; then
        echo ""
        echo "ERROR: Port ${API_PORT} is used by another program."
        echo ""
        echo "The chat API must run on port ${API_PORT} - the web UI has that"
        echo "address compiled into it. Stop whatever else is using the port,"
        echo "then run this script again."
        exit 1
    fi
    echo "[OK] Chat API is already running!"
else
    echo "Starting chat API server..."
    "$PYTHON_CMD" "$SHARED_DIR/chat_server.py" --no-browser &
    PYTHON_PID=$!

    echo "Waiting for chat API..."
    API_UP=0
    for _ in $(seq 1 30); do
        if curl -s -m 3 "http://127.0.0.1:${API_PORT}/api/stats" > /dev/null 2>&1; then
            API_UP=1
            echo "[OK] Chat API is online!"
            break
        fi
        sleep 1
    done
    if [ "$API_UP" -eq 0 ]; then
        echo ""
        echo "ERROR: Chat API did not start on port ${API_PORT}."
        echo "Python failed to start. Check for an error above."
        exit 1
    fi
fi

# ── Pick a port for the web UI ─────────────────────────
# Port 3000 is a busy default (Vite, CRA, Grafana...), so don't assume it is
# ours. Probe upward: take the first port that is either free, or already
# answering with our own UI. Anything else on the port belongs to someone else.
REUSED_WEB=0
CHOSEN_PORT=""
PORT_TRY="$WEB_PORT"
PORT_MAX=$((WEB_PORT + 10))

while [ "$PORT_TRY" -le "$PORT_MAX" ]; do
    BODY="$(curl -s -m 3 "http://127.0.0.1:${PORT_TRY}/" 2>/dev/null || true)"
    if [ -z "$BODY" ]; then
        CHOSEN_PORT="$PORT_TRY"
        break
    fi
    if printf '%s' "$BODY" | grep -q "Portable AI"; then
        CHOSEN_PORT="$PORT_TRY"
        REUSED_WEB=1
        break
    fi
    echo "  Port ${PORT_TRY} is used by another program - trying the next one..."
    PORT_TRY=$((PORT_TRY + 1))
done

if [ -z "$CHOSEN_PORT" ]; then
    echo ""
    echo "ERROR: No free port between ${WEB_PORT} and ${PORT_MAX}."
    echo "Stop some of the programs using those ports and try again."
    exit 1
fi

WEB_PORT="$CHOSEN_PORT"

# ── Start the web UI ───────────────────────────────────
if [ "$REUSED_WEB" -eq 1 ]; then
    echo "[OK] Web UI is already running on port ${WEB_PORT} - reusing it."
else
    echo "Starting web UI on port ${WEB_PORT}..."
    (cd "$SHARED_DIR/webui" && PORT="$WEB_PORT" HOSTNAME=0.0.0.0 exec "$NODE_CMD" server.js) &
    NODE_PID=$!

    echo "Waiting for web UI..."
    WEB_UP=0
    for _ in $(seq 1 30); do
        if curl -s -m 3 "http://127.0.0.1:${WEB_PORT}/" > /dev/null 2>&1; then
            WEB_UP=1
            break
        fi
        sleep 1
    done
    if [ "$WEB_UP" -eq 0 ]; then
        echo ""
        echo "ERROR: Web UI did not start on port ${WEB_PORT}."
        echo "See the Node error above."
        exit 1
    fi
fi

# Best-effort LAN address so phones on the same network can connect.
LAN_IP="$(hostname -I 2>/dev/null | awk '{print $1}')"
if [ -z "$LAN_IP" ]; then
    LAN_IP="$(ipconfig getifaddr en0 2>/dev/null || true)"
fi

echo ""
echo "==================================================="
echo "  AI ENGINE IS RUNNING"
echo "  Local Access:    http://localhost:${WEB_PORT}"
if [ -n "$LAN_IP" ]; then
    echo "  Network Access:  http://${LAN_IP}:${WEB_PORT}   <-- Use this on phone/other PC!"
fi
echo "  Press Ctrl+C to shut down."
echo "==================================================="
echo ""

# Open the browser without blocking shutdown on it.
if command -v open &> /dev/null; then
    open "http://localhost:${WEB_PORT}" 2>/dev/null &
elif command -v xdg-open &> /dev/null; then
    xdg-open "http://localhost:${WEB_PORT}" 2>/dev/null &
fi

# Hold the terminal open until the UI server exits (or Ctrl+C). When we reused
# someone else's server there is no child to wait on, so idle instead.
if [ "$REUSED_WEB" -eq 0 ] && [ -n "$NODE_PID" ]; then
    wait "$NODE_PID"
else
    while true; do sleep 3600; done
fi

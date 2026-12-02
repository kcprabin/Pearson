#!/usr/bin/env bash
set -euo pipefail

PROJECT_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$PROJECT_ROOT"

RED='\033[0;31m'; GREEN='\033[0;32m'; YELLOW='\033[1;33m'; CYAN='\033[0;36m'; BOLD='\033[1m'; NC='\033[0m'
step() { echo -e "\n${BOLD}${CYAN}══════════════════════════════════════════════════\n  $1\n══════════════════════════════════════════════════${NC}"; }
die()  { echo -e "${RED}✖ $1${NC}"; exit 1; }

# ─── STEP 1 · Prerequisites & Persistent Volumes ──────────────────────────────
step "STEP 1 · Checking Prerequisites"
command -v docker &>/dev/null || die "Docker is not installed."
command -v curl &>/dev/null || die "curl is not installed."
DOCKER="docker"; docker info &>/dev/null 2>&1 || DOCKER="sudo docker"
DC="$DOCKER compose"
$DC version &>/dev/null || die "Docker Compose (v2) is not available."
echo -e "${GREEN}✔ Docker & Docker Compose ready.${NC}"

# External volumes persist PostgreSQL data and the single Baileys WhatsApp session.
for volume in pearson_postgres_data pearson_baileys_auth; do
  if ! $DOCKER volume inspect "$volume" &>/dev/null; then
    $DOCKER volume create "$volume" >/dev/null
    echo -e "${GREEN}✔ Created persistent volume: $volume${NC}"
  fi
done

# Ensure .env exists and prompt for missing/placeholder API keys when interactive
ENV_FILE="$PROJECT_ROOT/.env"
ENV_CREATED=false
if [[ ! -f "$ENV_FILE" ]]; then
  ENV_CREATED=true
  if [[ -f "$PROJECT_ROOT/.env-example" ]]; then
    cp "$PROJECT_ROOT/.env-example" "$ENV_FILE"
    echo -e "${YELLOW}⚠ Created .env from .env-example.${NC}"
  else
    cat > "$ENV_FILE" <<EOF
PORT=3000
POSTGRES_USER=pearson
POSTGRES_PASSWORD=pearson_dev_password
POSTGRES_DB=pearson
DATABASE_URL=postgresql://pearson:pearson_dev_password@localhost:5432/pearson
KAFKA_BROKERS=localhost:9092
AGENT_URL=http://localhost:8000
GOOGLE_API_KEY=
PINECONE_API_KEY=
EOF
    echo -e "${YELLOW}⚠ Created default .env.${NC}"
  fi
fi

get_env_var() {
  local key="$1"
  grep -E "^${key}=" "$ENV_FILE" | tail -n 1 | cut -d'=' -f2- | tr -d '\r' || true
}

set_env_var() {
  local key="$1" val="$2"
  local tmp_file
  tmp_file="$(mktemp)"
  grep -v -E "^${key}=" "$ENV_FILE" > "$tmp_file" || true
  printf '%s=%s\n' "$key" "$val" >> "$tmp_file"
  mv "$tmp_file" "$ENV_FILE"
}

GOOGLE_KEY_VAL="$(get_env_var GOOGLE_API_KEY)"
PINECONE_KEY_VAL="$(get_env_var PINECONE_API_KEY)"
NEEDS_GOOGLE=false
NEEDS_PINECONE=false
[[ -z "$GOOGLE_KEY_VAL" || "$GOOGLE_KEY_VAL" == "your_freellm_api_key_or_google_api_key" ]] && NEEDS_GOOGLE=true
[[ -z "$PINECONE_KEY_VAL" || "$PINECONE_KEY_VAL" == "your_pinecone_api_key" ]] && NEEDS_PINECONE=true

if [[ "$ENV_CREATED" == "true" || "$NEEDS_GOOGLE" == "true" || "$NEEDS_PINECONE" == "true" ]]; then
  if [[ -t 0 ]]; then
    echo -e "\n${CYAN}Configure .env API keys (press Enter to skip/keep current):${NC}"
    if [[ "$NEEDS_GOOGLE" == "true" ]]; then
      read -r -p "  GOOGLE_API_KEY: " INPUT_GOOGLE_KEY
      [[ -n "$INPUT_GOOGLE_KEY" ]] && set_env_var "GOOGLE_API_KEY" "$INPUT_GOOGLE_KEY"
    fi
    if [[ "$NEEDS_PINECONE" == "true" ]]; then
      read -r -p "  PINECONE_API_KEY: " INPUT_PINECONE_KEY
      [[ -n "$INPUT_PINECONE_KEY" ]] && set_env_var "PINECONE_API_KEY" "$INPUT_PINECONE_KEY"
    fi
  else
    [[ "$NEEDS_GOOGLE" == "true" ]] && echo -e "${YELLOW}⚠ GOOGLE_API_KEY is not set in .env (non-interactive shell, skipping prompt).${NC}"
    [[ "$NEEDS_PINECONE" == "true" ]] && echo -e "${YELLOW}⚠ PINECONE_API_KEY is not set in .env (non-interactive shell, skipping prompt).${NC}"
  fi
fi

# ─── STEP 2 · Build & Launch ──────────────────────────────────────────────────
step "STEP 2 · Starting All Containers"
NEED_BUILD=false
BUILD_REASON=""

if [[ "${1:-}" == "--build" || "${1:-}" == "-b" ]]; then
  NEED_BUILD=true
  BUILD_REASON="--build flag passed"
fi

for img in pearson-agent pearson-api pearson-web; do
  if ! $DOCKER image inspect "$img:latest" &>/dev/null; then
    NEED_BUILD=true
    BUILD_REASON="image '$img' not found"
    break
  fi
done

if [[ "$NEED_BUILD" == "true" ]]; then
  echo -e "${YELLOW}⚙ Building images (reason: ${BUILD_REASON}) and starting containers...${NC}"
  $DC up -d --build
else
  echo -e "${GREEN}⚡ Using cached images (pass --build to force rebuild)...${NC}"
  $DC up -d --no-build
fi
echo -e "${GREEN}✔ All containers launched.${NC}"

# ─── STEP 3 · Health Check ────────────────────────────────────────────────────
step "STEP 3 · Health Check — Waiting for Services"
MAX_WAIT=120; INTERVAL=3

for C in pearson-postgres pearson-kafka pearson-api; do
  ELAPSED=0; printf "  %-25s " "$C"
  while true; do
    ST=$($DOCKER inspect --format='{{.State.Health.Status}}' "$C" 2>/dev/null || echo "missing")
    [[ "$ST" == "healthy" ]] && { echo -e "${GREEN}✔ healthy${NC}"; break; }
    if [[ "$ST" == "unhealthy" || "$ELAPSED" -ge "$MAX_WAIT" ]]; then
      echo -e "${RED}✖ $ST${NC}"; $DOCKER logs --tail=30 "$C" 2>&1 || true; die "Container '$C' failed healthcheck."
    fi
    sleep "$INTERVAL"; ELAPSED=$((ELAPSED + INTERVAL)); printf "."
  done
done

for C in pearson-agent pearson-web; do
  ST=$($DOCKER inspect --format='{{.State.Status}}' "$C" 2>/dev/null || echo "missing")
  printf "  %-25s " "$C"
  [[ "$ST" == "running" ]] && echo -e "${GREEN}✔ running${NC}" || { echo -e "${RED}✖ $ST${NC}"; $DOCKER logs --tail=30 "$C" 2>&1 || true; die "'$C' not running."; }
done
echo -e "\n${GREEN}✔ All services are up!${NC}"

# ─── STEP 4 · Database Migration ──────────────────────────────────────────────
step "STEP 4 · Running Database Migrations"
$DOCKER exec pearson-api sh -c 'cd /app/packages/database && pnpm run db:migrate' || die "Database migration (pnpm run db:migrate) failed."
echo -e "${GREEN}✔ Database migrations applied.${NC}"

# ─── STEP 5 · One-Time WhatsApp QR & Auto-Provisioning ────────────────────────
step "STEP 5 · One-Time WhatsApp Link & Auto-Provisioning"

fetch_wa_status() {
  curl -fsS "http://localhost:3000/whatsapp/status" 2>/dev/null || true
}

get_wa_field() {
  local json="$1" field="$2"
  printf '%s' "$json" | $DOCKER exec -i pearson-api node -e "
    let s=''; process.stdin.on('data',d=>s+=d).on('end',()=>{
      try { const j = JSON.parse(s); console.log(j['$field'] ? 'true' : 'false'); }
      catch { console.log('false'); }
    });" 2>/dev/null || echo "false"
}

WA_STATUS_JSON="$(fetch_wa_status)"
WA_CONNECTED="$(get_wa_field "$WA_STATUS_JSON" connected)"
WA_REGISTERED="$(get_wa_field "$WA_STATUS_JSON" registered)"

if [[ "$WA_CONNECTED" != "true" && "$WA_REGISTERED" == "true" ]]; then
  echo -e "${CYAN}Restoring existing WhatsApp session...${NC}"
  RECONNECT_WAIT=0
  while [[ "$RECONNECT_WAIT" -lt 30 ]]; do
    sleep "$INTERVAL"
    RECONNECT_WAIT=$((RECONNECT_WAIT + INTERVAL))
    WA_STATUS_JSON="$(fetch_wa_status)"
    WA_CONNECTED="$(get_wa_field "$WA_STATUS_JSON" connected)"
    WA_REGISTERED="$(get_wa_field "$WA_STATUS_JSON" registered)"
    [[ "$WA_CONNECTED" == "true" || "$WA_REGISTERED" != "true" ]] && break
  done
fi

if [[ "$WA_CONNECTED" == "true" ]]; then
  echo -e "${GREEN}✔ WhatsApp session already active — skipping one-time QR prompt.${NC}"
else
  echo -e "${YELLOW}Waiting for one-time WhatsApp link. Scan the QR code below OR open http://localhost:5173/setup :${NC}\n"

  (
    QR_BANNER_SHOWN=false
    $DOCKER logs -f --tail=60 pearson-api 2>&1 | while IFS= read -r line; do
      echo -e "$line"
      if [[ "$QR_BANNER_SHOWN" == "false" && "${line,,}" =~ "whatsapp qr ready" ]]; then
        QR_BANNER_SHOWN=true
        echo -e "\n${GREEN}╔═══════════════════════════════════════════════════════════╗\n║  🔲  SCAN THE QR CODE ABOVE IN WHATSAPP (Linked Devices)  ║\n║  Or scan in browser: http://localhost:5173/setup          ║\n╚═══════════════════════════════════════════════════════════╝${NC}\n"
      fi
    done
  ) &
  PAIR_LOG_PID=$!
  trap 'kill "$PAIR_LOG_PID" 2>/dev/null || true' EXIT

  WAIT=0
  PAIR_TIMEOUT=180
  while true; do
    WA_STATUS_JSON="$(fetch_wa_status)"
    if [[ "$(get_wa_field "$WA_STATUS_JSON" connected)" == "true" ]]; then
      break
    fi
    if [[ "$WAIT" -ge "$PAIR_TIMEOUT" ]]; then
      kill "$PAIR_LOG_PID" 2>/dev/null || true
      wait "$PAIR_LOG_PID" 2>/dev/null || true
      die "Timed out waiting for WhatsApp QR scan. Re-run ./scripts/start.sh to try again."
    fi
    sleep "$INTERVAL"
    WAIT=$((WAIT + INTERVAL))
  done

  kill "$PAIR_LOG_PID" 2>/dev/null || true
  wait "$PAIR_LOG_PID" 2>/dev/null || true
  trap - EXIT
  echo -e "\n${GREEN}✔ WhatsApp connected and tenant provisioned automatically!${NC}"
fi

# Print summary from provisioned session / logs
BOT_SUMMARY=$(printf '%s' "$WA_STATUS_JSON" | $DOCKER exec -i pearson-api node -e '
  let s=""; process.stdin.on("data",d=>s+=d).on("end",()=>{
    try {
      const j = JSON.parse(s);
      const u = j.setup?.username ? ` | Login ID: ${j.setup.username}` : "";
      console.log(`Bot ID: ${j.botId ?? "active"}${u}`);
    } catch {}
  });' 2>/dev/null || true)

echo -e "\n${GREEN}╔═══════════════════════════════════════════════════════════╗${NC}"
echo -e "${GREEN}║  🚀  PEARSON IS READY                                     ║${NC}"
echo -e "${GREEN}║  Dashboard : ${BOLD}http://localhost:5173${NC}${GREEN}                        ║${NC}"
echo -e "${GREEN}║  Setup Page: ${BOLD}http://localhost:5173/setup${NC}${GREEN}                  ║${NC}"
[[ -n "$BOT_SUMMARY" ]] && echo -e "${GREEN}║  ${BOLD}${BOT_SUMMARY}${NC}"
echo -e "${GREEN}║  Note: On first link, credentials are printed in API logs ║${NC}"
echo -e "${GREEN}║        and sent to your linked WhatsApp as a self-message.║${NC}"
echo -e "${GREEN}╚═══════════════════════════════════════════════════════════╝${NC}"

# ─── STEP 6 · Live Container Logs (Runs Until Ctrl+C) ────────────────────────
step "STEP 6 · Live Container Logs"
echo -e "Web: ${CYAN}http://localhost:5173${NC} | API: ${CYAN}http://localhost:3000${NC} | Agent: ${CYAN}http://localhost:8000${NC}"
echo -e "${YELLOW}Running continuously — press ${BOLD}Ctrl+C${NC}${YELLOW} to shut down all containers and exit.${NC}\n"

shutdown_stack() {
  trap - INT TERM
  echo -e "\n\n${YELLOW}🛑 Ctrl+C received — stopping and removing all containers...${NC}"
  $DC down
  echo -e "${GREEN}✔ All containers stopped.${NC}"
  exit 0
}
trap shutdown_stack INT TERM

while true; do
  $DC logs -f --tail=50 agent api web 2>/dev/null || true
  sleep 2
done

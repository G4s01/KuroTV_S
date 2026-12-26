#!/usr/bin/env bash
# ==============================================================================
# KuroTV_S — Verified Git Release, Docker Build & GitHub Push Script
# ==============================================================================
# Runs validation checks (typecheck, build, build:docker, test), optionally
# builds the local Docker image, stages changes, commits, pushes to GitHub
# (origin), and optionally tags a release or deploys to Cloudflare Workers.
# ==============================================================================

set -euo pipefail

# ── ANSI Colors ──────────────────────────────────────────────────────────────
if [[ -t 1 ]]; then
  RED=$'\033[0;31m'
  GREEN=$'\033[0;32m'
  YELLOW=$'\033[1;33m'
  CYAN=$'\033[0;36m'
  BOLD=$'\033[1m'
  DIM=$'\033[2m'
  NC=$'\033[0m'
else
  RED=""
  GREEN=""
  YELLOW=""
  CYAN=""
  BOLD=""
  DIM=""
  NC=""
fi

# ── Project Root Resolution ──────────────────────────────────────────────────
CALL_DIR="$(pwd)"
SRC_PATH="${BASH_SOURCE[0]:-}"
while [ -L "${SRC_PATH}" ] && [[ "${SRC_PATH}" != /dev/fd/* ]]; do
  DIR="$(cd -P "$(dirname "${SRC_PATH}")" 2>/dev/null && pwd || echo "${CALL_DIR}")"
  TARGET="$(readlink "${SRC_PATH}" 2>/dev/null || echo "")"
  [ -z "${TARGET}" ] && break
  [[ "${TARGET}" != /* ]] && TARGET="${DIR}/${TARGET}"
  SRC_PATH="${TARGET}"
done
SCRIPT_DIR="$(cd -P "$(dirname "${SRC_PATH}")" 2>/dev/null && pwd || echo "${CALL_DIR}")"

if [ -f "${SCRIPT_DIR}/package.json" ] && [ -f "${SCRIPT_DIR}/wrangler.jsonc" ]; then
  ROOT_DIR="${SCRIPT_DIR}"
elif [ -f "${CALL_DIR}/package.json" ] && [ -f "${CALL_DIR}/wrangler.jsonc" ]; then
  ROOT_DIR="${CALL_DIR}"
else
  echo -e "${RED}Errore:${NC} Impossibile individuare la root del progetto KuroTV_S." >&2
  exit 1
fi
cd "${ROOT_DIR}"

# ── Defaults & CLI Args ──────────────────────────────────────────────────────
COMMIT_MESSAGE=""
SKIP_CHECKS=false
SKIP_COMMON_UPDATE=false
DO_PUSH=true
DO_DEPLOY=false
DO_DOCKER_BUILD=false
DOCKER_IMAGE_TAG="kurotv-s:latest"
RELEASE_TAG=""
DRY_RUN=false
AUTO_YES=false

KUROTV_COMMON_REPO_URL="${KUROTV_COMMON_REPO_URL:-https://github.com/G4s01/KuroTV_C.git}"
KUROTV_COMMON_BRANCH="${KUROTV_COMMON_BRANCH:-main}"
KUROTV_COMMON_SPEC="${KUROTV_COMMON_SPEC:-git+${KUROTV_COMMON_REPO_URL}#${KUROTV_COMMON_BRANCH}}"

usage() {
  cat <<EOF
${BOLD}Uso:${NC} ./build-release.sh [opzioni]

${BOLD}Opzioni:${NC}
  -m, --message <msg>    Messaggio di commit (se omesso viene richiesto interattivamente)
  --skip-checks          Salta typecheck, build, build:docker e test
  --skip-common-update   Salta la sincronizzazione automatica di @kurotv/common (${KUROTV_COMMON_BRANCH})
  --no-push              Crea il commit locale (e eventuale tag locale) senza push verso GitHub
  --deploy               Esegue 'npm run deploy' dopo il push (migrazioni D1 remote + deploy Worker)
  --docker               Esegue anche la build locale dell'immagine Docker prima del rilascio
  --docker-tag <tag>     Tag locale per '--docker' (default: kurotv-s:latest)
  -t, --tag <vX.Y.Z>     Crea un tag Git annotato e lo invia a origin (attiva release immagine su GitHub Actions)
  --dry-run              Esegue eventuali verifiche e mostra cosa verrebbe committato/pushato senza modificare git
  -y, --yes              Salta i prompt di conferma interattivi
  -h, --help             Mostra questo aiuto
EOF
}

while [[ $# -gt 0 ]]; do
  case "$1" in
    -m|--message)
      if [[ $# -lt 2 ]]; then
        echo -e "${RED}Errore:${NC} --message richiede un argomento." >&2
        exit 1
      fi
      COMMIT_MESSAGE="$2"
      shift 2
      ;;
    --skip-checks)
      SKIP_CHECKS=true
      shift
      ;;
    --skip-common-update)
      SKIP_COMMON_UPDATE=true
      shift
      ;;
    --no-push)
      DO_PUSH=false
      shift
      ;;
    --deploy)
      DO_DEPLOY=true
      shift
      ;;
    --docker)
      DO_DOCKER_BUILD=true
      shift
      ;;
    --docker-tag)
      if [[ $# -lt 2 ]]; then
        echo -e "${RED}Errore:${NC} --docker-tag richiede un argomento." >&2
        exit 1
      fi
      DOCKER_IMAGE_TAG="$2"
      shift 2
      ;;
    -t|--tag)
      if [[ $# -lt 2 ]]; then
        echo -e "${RED}Errore:${NC} --tag richiede un argomento (es. v1.1.0)." >&2
        exit 1
      fi
      RELEASE_TAG="$2"
      shift 2
      ;;
    --dry-run)
      DRY_RUN=true
      shift
      ;;
    -y|--yes)
      AUTO_YES=true
      shift
      ;;
    -h|--help)
      usage
      exit 0
      ;;
    *)
      echo -e "${RED}Opzione sconosciuta:${NC} $1" >&2
      usage
      exit 1
      ;;
  esac
done

log_step() {
  echo -e "\n${CYAN}▸${NC} ${BOLD}$1${NC}"
}

log_ok() {
  echo -e "${GREEN}✔${NC} $1"
}

log_warn() {
  echo -e "${YELLOW}⚠${NC} $1"
}

log_err() {
  echo -e "${RED}✖${NC} $1" >&2
}

confirm_or_exit() {
  local prompt="$1"
  if [[ "${AUTO_YES}" == "true" ]]; then
    return 0
  fi
  if [[ ! -t 0 ]]; then
    log_err "Input non interattivo: passa -y/--yes e -m/--message per procedere senza prompt."
    exit 1
  fi
  read -r -p "${prompt} [y/N] " reply
  case "${reply}" in
    [yY]|[yY][eE][sS]|[sS]) return 0 ;;
    *)
      log_warn "Operazione annullata dall'utente."
      exit 0
      ;;
  esac
}

read_locked_common_info() {
  node -e '
    const fs = require("fs");
    if (!fs.existsSync("package-lock.json")) {
      console.log("");
      process.exit(0);
    }
    const lock = JSON.parse(fs.readFileSync("package-lock.json", "utf8"));
    const resolved = lock?.packages?.["node_modules/@kurotv/common"]?.resolved || "";
    console.log(resolved);
  '
}

extract_sha_from_resolved() {
  local resolved="$1"
  if [[ "${resolved}" =~ \#([0-9a-fA-F]{40})$ ]]; then
    echo "${BASH_REMATCH[1],,}"
  else
    echo ""
  fi
}

check_common_dist_exists() {
  [[ -f "node_modules/@kurotv/common/dist/themes/index.js" ]] &&
    [[ -f "node_modules/@kurotv/common/dist/sync/index.js" ]]
}

npm_supports_allow_git() {
  local npm_version npm_major
  npm_version="$(npm -v 2>/dev/null || echo "0.0.0")"
  npm_major="${npm_version%%.*}"
  [[ "${npm_major}" =~ ^[0-9]+$ ]] && [[ "${npm_major}" -ge 12 ]]
}

restore_common_symbolic_spec() {
  node -e '
    const fs = require("fs");
    const spec = process.argv[1];
    const pkg = JSON.parse(fs.readFileSync("package.json", "utf8"));
    pkg.dependencies = pkg.dependencies || {};
    pkg.dependencies["@kurotv/common"] = spec;
    fs.writeFileSync("package.json", JSON.stringify(pkg, null, 2) + "\n");

    const lock = JSON.parse(fs.readFileSync("package-lock.json", "utf8"));
    if (lock.packages && lock.packages[""]) {
      lock.packages[""].dependencies = lock.packages[""].dependencies || {};
      lock.packages[""].dependencies["@kurotv/common"] = spec;
    }
    fs.writeFileSync("package-lock.json", JSON.stringify(lock, null, 2) + "\n");
  ' "${KUROTV_COMMON_SPEC}"
}

sync_kurotv_common() {
  if [[ "${SKIP_COMMON_UPDATE}" == "true" ]]; then
    log_warn "Aggiornamento @kurotv/common saltato (--skip-common-update)."
    return 0
  fi

  log_step "Verifica aggiornamento @kurotv/common (${KUROTV_COMMON_BRANCH})"

  local ls_remote_output remote_sha
  if ! ls_remote_output="$(git ls-remote "${KUROTV_COMMON_REPO_URL}" "refs/heads/${KUROTV_COMMON_BRANCH}" 2>&1)"; then
    log_err "Impossibile contattare ${KUROTV_COMMON_REPO_URL} (refs/heads/${KUROTV_COMMON_BRANCH}): ${ls_remote_output}"
    log_err "Usa --skip-common-update solo in emergenza offline."
    exit 1
  fi

  remote_sha="$(echo "${ls_remote_output}" | awk 'NR==1 { print tolower($1) }')"
  if [[ ! "${remote_sha}" =~ ^[0-9a-f]{40}$ ]]; then
    log_err "SHA remoto non valido ricevuto da ${KUROTV_COMMON_REPO_URL} (refs/heads/${KUROTV_COMMON_BRANCH}): '${remote_sha:-<vuoto>}'."
    log_err "Usa --skip-common-update solo in emergenza offline."
    exit 1
  fi

  local locked_resolved locked_sha dist_ok=false
  locked_resolved="$(read_locked_common_info)"
  locked_sha="$(extract_sha_from_resolved "${locked_resolved}")"
  if check_common_dist_exists; then
    dist_ok=true
  fi

  if [[ "${locked_resolved}" == git+https://* ]] && [[ "${locked_sha}" == "${remote_sha}" ]] && [[ "${dist_ok}" == "true" ]]; then
    log_ok "@kurotv/common già allineato (${remote_sha:0:7})."
    return 0
  fi

  local old_label="${locked_sha:0:7}"
  [[ -z "${old_label}" ]] && old_label="assente"
  local new_label="${remote_sha:0:7}"

  if [[ "${DRY_RUN}" == "true" ]]; then
    if [[ "${locked_sha}" == "${remote_sha}" ]] && [[ "${dist_ok}" != "true" ]]; then
      log_ok "[dry-run] Aggiornerebbe @kurotv/common: ${old_label} → ${new_label} (dist/ mancante)"
    else
      log_ok "[dry-run] Aggiornerebbe @kurotv/common: ${old_label} → ${new_label}"
    fi
    return 0
  fi

  local npm_args=(install --no-audit --no-fund)
  if npm_supports_allow_git; then
    npm_args+=(--allow-git=root)
  fi

  log_step "Aggiornamento @kurotv/common: ${old_label} → ${new_label}"
  npm "${npm_args[@]}" "${KUROTV_COMMON_SPEC}"

  local post_resolved post_sha
  post_resolved="$(read_locked_common_info)"
  post_sha="$(extract_sha_from_resolved "${post_resolved}")"

  if [[ "${post_sha}" != "${remote_sha}" ]] || [[ "${post_resolved}" != git+https://* ]]; then
    log_warn "Lockfile fermo su '${post_sha:-<vuoto>}' (probabile cache npm); forzo installazione di ${new_label}."
    npm "${npm_args[@]}" "git+${KUROTV_COMMON_REPO_URL}#${remote_sha}"
    restore_common_symbolic_spec
    post_resolved="$(read_locked_common_info)"
    post_sha="$(extract_sha_from_resolved "${post_resolved}")"
  fi

  if [[ "${post_resolved}" != git+https://* ]]; then
    log_err "Verifica post-install fallita: resolved '${post_resolved}' non inizia con git+https://."
    exit 1
  fi
  if [[ "${post_sha}" != "${remote_sha}" ]]; then
    log_err "Verifica post-install fallita: SHA lockfile '${post_sha:-<vuoto>}' diverso da SHA remoto '${remote_sha}'."
    exit 1
  fi
  if ! check_common_dist_exists; then
    log_err "Verifica post-install fallita: file dist/{themes,sync}/index.js mancanti in node_modules/@kurotv/common."
    exit 1
  fi

  log_ok "@kurotv/common aggiornato a ${new_label} (git+https:// verificato)."
}

run_verification_checks() {
  if [[ "${SKIP_CHECKS}" == "true" ]]; then
    log_warn "Verifiche pre-commit saltate (--skip-checks)."
    return 0
  fi

  log_step "Esecuzione verifiche pre-release (typecheck, build, build:docker, test)"
  npm run typecheck
  npm run build
  npm run build:docker
  npm test
  log_ok "Tutte le verifiche pre-release sono state superate."

  if [[ "${DO_DOCKER_BUILD}" == "true" ]]; then
    if ! command -v docker >/dev/null 2>&1; then
      log_err "Docker CLI non trovato nel PATH (--docker richiede docker)."
      exit 1
    fi
    log_step "Build immagine Docker locale (${DOCKER_IMAGE_TAG})"
    docker build -t "${DOCKER_IMAGE_TAG}" .
    log_ok "Immagine Docker '${DOCKER_IMAGE_TAG}' compilata con successo."
  fi
}

create_and_push_tag() {
  if [[ -z "${RELEASE_TAG}" ]]; then
    return 0
  fi
  if git rev-parse "${RELEASE_TAG}" >/dev/null 2>&1; then
    log_err "Il tag Git '${RELEASE_TAG}' esiste già."
    exit 1
  fi
  log_step "Creazione tag annotato '${RELEASE_TAG}'"
  git tag -a "${RELEASE_TAG}" -m "Release ${RELEASE_TAG}"
  log_ok "Tag '${RELEASE_TAG}' creato."
  if [[ "${DO_PUSH}" == "true" ]]; then
    log_step "Push tag '${RELEASE_TAG}' verso origin"
    git push origin "${RELEASE_TAG}"
    log_ok "Tag '${RELEASE_TAG}' inviato a origin (GitHub Actions pubblicherà la release Docker)."
  else
    log_warn "Push del tag saltato (--no-push). Esegui manualmente: git push origin ${RELEASE_TAG}"
  fi
}

# ── Pre-flight Git Checks ────────────────────────────────────────────────────
log_step "Verifica repository Git"

if ! git rev-parse --is-inside-work-tree >/dev/null 2>&1; then
  log_err "La directory corrente non è un repository Git."
  exit 1
fi

BRANCH="$(git symbolic-ref --quiet --short HEAD || true)"
if [[ -z "${BRANCH}" ]]; then
  log_err "HEAD scollegato (detached HEAD). Posizionati su un branch prima di rilasciare."
  exit 1
fi

if ! git remote get-url origin >/dev/null 2>&1; then
  log_err "Remote 'origin' non configurato."
  exit 1
fi

ORIGIN_URL="$(git remote get-url origin)"
echo -e "  Branch: ${BOLD}${BRANCH}${NC}"
echo -e "  Remote: ${DIM}${ORIGIN_URL}${NC}"

if [[ -n "${RELEASE_TAG}" ]] && git rev-parse "${RELEASE_TAG}" >/dev/null 2>&1; then
  log_err "Il tag Git '${RELEASE_TAG}' esiste già."
  exit 1
fi

sync_kurotv_common

STATUS_OUTPUT="$(git status --porcelain)"
AHEAD_COUNT=0
if git rev-parse --abbrev-ref --symbolic-full-name "@{u}" >/dev/null 2>&1; then
  AHEAD_COUNT="$(git rev-list --count "@{u}..HEAD")"
fi

if [[ -z "${STATUS_OUTPUT}" ]]; then
  if [[ "${DO_DOCKER_BUILD}" == "true" ]] || [[ -n "${RELEASE_TAG}" ]]; then
    run_verification_checks
  fi

  if [[ "${AHEAD_COUNT}" -gt 0 ]] && [[ "${DO_PUSH}" == "true" ]]; then
    log_warn "Working tree pulito, ma ci sono ${AHEAD_COUNT} commit locali non ancora pushati su origin/${BRANCH}."
    if [[ "${DRY_RUN}" == "true" ]]; then
      log_ok "[dry-run] Verrebbe eseguito: git push origin ${BRANCH}"
      if [[ -n "${RELEASE_TAG}" ]]; then
        log_ok "[dry-run] Verrebbe creato e pushato il tag: ${RELEASE_TAG}"
      fi
      exit 0
    fi
    confirm_or_exit "Vuoi eseguire il push dei ${AHEAD_COUNT} commit su origin/${BRANCH}?"
    git push origin "${BRANCH}"
    log_ok "Push completato verso ${ORIGIN_URL} (${BRANCH})."
    create_and_push_tag
    if [[ "${DO_DEPLOY}" == "true" ]]; then
      log_step "Deploy Cloudflare Worker + Migrazioni D1 remote"
      npm run deploy
      log_ok "Deploy completato."
    fi
    exit 0
  fi

  if [[ -n "${RELEASE_TAG}" ]]; then
    if [[ "${DRY_RUN}" == "true" ]]; then
      log_ok "[dry-run] Verrebbe creato tag '${RELEASE_TAG}' su HEAD$( [[ "${DO_PUSH}" == "true" ]] && echo " e pushato su origin" )."
      exit 0
    fi
    confirm_or_exit "Working tree pulito. Confermi creazione tag '${RELEASE_TAG}'$( [[ "${DO_PUSH}" == "true" ]] && echo " e push su origin" )?"
    create_and_push_tag
    if [[ "${DO_DEPLOY}" == "true" ]]; then
      log_step "Deploy Cloudflare Worker + Migrazioni D1 remote"
      npm run deploy
      log_ok "Deploy completato."
    fi
    exit 0
  fi

  log_ok "Working tree pulito, nessuna modifica da committare."
  exit 0
fi

# ── Quality & Verification Checks ────────────────────────────────────────────
run_verification_checks

# Re-check status in case build touched anything tracked
STATUS_OUTPUT="$(git status --porcelain)"

log_step "Riepilogo file modificati/nuovi"
git status --short

if [[ "${DRY_RUN}" == "true" ]]; then
  echo ""
  log_ok "[dry-run] Nessuna modifica effettuata a Git."
  echo -e "  Verrebbe eseguito: ${DIM}git add -A && git commit -m \"${COMMIT_MESSAGE:-<messaggio>}\"${NC}"
  if [[ "${DO_PUSH}" == "true" ]]; then
    echo -e "  Verrebbe eseguito: ${DIM}git push origin ${BRANCH}${NC}"
  fi
  if [[ -n "${RELEASE_TAG}" ]]; then
    echo -e "  Verrebbe eseguito: ${DIM}git tag -a ${RELEASE_TAG} -m \"Release ${RELEASE_TAG}\"$( [[ "${DO_PUSH}" == "true" ]] && echo " && git push origin ${RELEASE_TAG}" )${NC}"
  fi
  if [[ "${DO_DEPLOY}" == "true" ]]; then
    echo -e "  Verrebbe eseguito: ${DIM}npm run deploy${NC}"
  fi
  exit 0
fi

# ── Commit Message Resolution ────────────────────────────────────────────────
if [[ -z "${COMMIT_MESSAGE}" ]]; then
  if [[ ! -t 0 ]]; then
    log_err "Messaggio di commit mancante. Passa -m \"<messaggio>\" in modalità non interattiva."
    exit 1
  fi
  echo ""
  read -r -p "Messaggio di commit: " COMMIT_MESSAGE
fi

COMMIT_MESSAGE="$(echo "${COMMIT_MESSAGE}" | sed -e 's/^[[:space:]]*//' -e 's/[[:space:]]*$//')"
if [[ -z "${COMMIT_MESSAGE}" ]]; then
  log_err "Il messaggio di commit non può essere vuoto."
  exit 1
fi

# ── Stage, Review & Commit ───────────────────────────────────────────────────
log_step "Staging delle modifiche"
git add -A

if git diff --cached --quiet; then
  log_warn "Nessuna modifica staged dopo 'git add -A'."
  exit 0
fi

git diff --cached --stat
echo -e "\n  Messaggio: ${BOLD}${COMMIT_MESSAGE}${NC}"
if [[ -n "${RELEASE_TAG}" ]]; then
  echo -e "  Tag release: ${BOLD}${RELEASE_TAG}${NC}"
fi

confirm_or_exit "Confermi commit$( [[ "${DO_PUSH}" == "true" ]] && echo " e push su origin/${BRANCH}" )?"

log_step "Creazione commit"
git commit -m "${COMMIT_MESSAGE}"
COMMIT_SHA="$(git rev-parse --short HEAD)"
log_ok "Commit ${BOLD}${COMMIT_SHA}${NC} creato su ${BRANCH}."

# ── Push to GitHub ───────────────────────────────────────────────────────────
if [[ "${DO_PUSH}" == "true" ]]; then
  log_step "Push verso GitHub (origin/${BRANCH})"
  if git rev-parse --abbrev-ref --symbolic-full-name "@{u}" >/dev/null 2>&1; then
    git push origin "${BRANCH}"
  else
    git push -u origin "${BRANCH}"
  fi
  log_ok "Push completato verso ${ORIGIN_URL} (${BRANCH})."
else
  log_warn "Push saltato (--no-push). Esegui manualmente: git push origin ${BRANCH}"
fi

create_and_push_tag

# ── Optional Cloudflare Deploy ───────────────────────────────────────────────
if [[ "${DO_DEPLOY}" == "true" ]]; then
  log_step "Deploy Cloudflare Worker + Migrazioni D1 remote"
  npm run deploy
  log_ok "Deploy completato."
fi

echo -e "\n${GREEN}${BOLD}Release completata!${NC} (${COMMIT_SHA} -> ${BRANCH})"

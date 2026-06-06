#!/usr/bin/env bash
# wba-module — Worker Bee Module Registry CLI
# Usage:
#   wba-module list                     list all available modules
#   wba-module info <slug>              show details + wiring steps
#   wba-module add <slug> [project]     copy module into project
#   wba-module check [project]          compare installed vs registry versions
#   wba-module update <slug> [project]  pull latest version from registry

REGISTRY="$HOME/worker-bee/modules"
WBA_LOCK=".wba-modules.json"

# ── Colors ──────────────────────────────────────────────────────────────────
GREEN='\033[0;32m'; YELLOW='\033[0;33m'; RED='\033[0;31m'
CYAN='\033[0;36m'; BOLD='\033[1m'; DIM='\033[2m'; RESET='\033[0m'

cmd="${1:-list}"
slug="$2"
# check uses $2 as project (no slug); add/update/info use $2 as slug and $3 as project
if [ "$cmd" = "check" ]; then
  project="${2:-$(pwd)}"
else
  project="${3:-$(pwd)}"
fi

# ── Helpers ──────────────────────────────────────────────────────────────────
read_json() { python3 -c "import json,sys; d=json.load(open('$1')); print(d.get('$2',''))" 2>/dev/null; }
read_json_arr() { python3 -c "import json,sys; d=json.load(open('$1')); [print(x) for x in d.get('$2',[])]" 2>/dev/null; }
json_exists() { [ -f "$1" ] && python3 -c "import json; json.load(open('$1'))" 2>/dev/null; }

module_version() {
  local mf="$REGISTRY/$1/module.json"
  [ -f "$mf" ] && python3 -c "import json; print(json.load(open('$mf')).get('version','0.0.0'))" 2>/dev/null || echo "0.0.0"
}

installed_version() {
  local lock="$project/$WBA_LOCK"
  [ -f "$lock" ] && python3 -c "
import json
d = json.load(open('$lock'))
for m in d.get('installed', []):
    if m.get('module') == '$1':
        print(m.get('version','0.0.0'))
        break
" 2>/dev/null || echo ""
}

record_install() {
  local lock="$project/$WBA_LOCK"
  local ver=$(module_version "$1")
  local ts=$(date -u +"%Y-%m-%dT%H:%M:%SZ")
  python3 - <<EOF
import json, os
lock = '$lock'
d = json.load(open(lock)) if os.path.exists(lock) else {"installed": []}
d["installed"] = [m for m in d["installed"] if m.get("module") != "$1"]
d["installed"].append({"module": "$1", "version": "$ver", "installed": "$ts"})
json.dump(d, open(lock, "w"), indent=2)
print("recorded")
EOF
}

# ── LIST ─────────────────────────────────────────────────────────────────────
if [ "$cmd" = "list" ]; then
  echo ""
  echo -e "${BOLD}Worker Bee Module Registry${RESET} — ${DIM}$REGISTRY${RESET}"
  echo ""
  for dir in "$REGISTRY"/*/; do
    mf="$dir/module.json"
    [ -f "$mf" ] || continue
    name=$(basename "$dir")
    desc=$(read_json "$mf" "description")
    cat_=$(read_json "$mf" "category")
    envs=$(python3 -c "import json; d=json.load(open('$mf')); print(', '.join(d.get('env_required',[])) or 'none')" 2>/dev/null)
    ver=$(read_json "$mf" "version")
    echo -e "  ${CYAN}${name}${RESET} ${DIM}v${ver}${RESET}"
    echo -e "  ${DIM}${desc}${RESET}"
    echo -e "  ${DIM}env: ${envs}${RESET}"
    echo ""
  done
  total=$(ls "$REGISTRY" | grep -v REGISTRY | wc -l | tr -d ' ')
  echo -e "${DIM}  ${total} modules available — wba-module add <slug> [/path/to/project]${RESET}"
  echo ""
  exit 0
fi

# ── INFO ──────────────────────────────────────────────────────────────────────
if [ "$cmd" = "info" ]; then
  mf="$REGISTRY/$slug/module.json"
  [ -f "$mf" ] || { echo -e "${RED}Module '$slug' not found.${RESET}"; exit 1; }
  echo ""
  echo -e "${BOLD}$(read_json "$mf" "name")${RESET} v$(read_json "$mf" "version")"
  echo -e "${DIM}$(read_json "$mf" "description")${RESET}"
  echo ""
  echo -e "${BOLD}Stack:${RESET} $(python3 -c "import json; print(', '.join(json.load(open('$mf')).get('stack',[])))" 2>/dev/null)"
  echo -e "${BOLD}Category:${RESET} $(read_json "$mf" "category")"
  echo ""
  envs=$(python3 -c "import json; d=json.load(open('$mf')); [print('  '+e) for e in d.get('env_required',[])]" 2>/dev/null)
  if [ -n "$envs" ]; then
    echo -e "${BOLD}Env vars required:${RESET}"
    echo "$envs"
    echo ""
  fi
  echo -e "${BOLD}Wiring steps:${RESET}"
  python3 -c "
import json
d = json.load(open('$mf'))
for i, step in enumerate(d.get('wiring_steps', []), 1):
    print(f'  {i}. {step}')
" 2>/dev/null
  echo ""
  fixes=$(python3 -c "import json; d=json.load(open('$mf')); [print('  ✓ '+f) for f in d.get('known_issues_fixed',[])]" 2>/dev/null)
  if [ -n "$fixes" ]; then
    echo -e "${BOLD}Known issues already fixed:${RESET}"
    echo "$fixes"
  fi
  echo ""
  echo -e "${DIM}Files in src/:${RESET}"
  ls "$REGISTRY/$slug/src/" 2>/dev/null | sed 's/^/  /'
  echo ""
  exit 0
fi

# ── ADD ───────────────────────────────────────────────────────────────────────
if [ "$cmd" = "add" ]; then
  [ -n "$slug" ] || { echo -e "${RED}Usage: wba-module add <slug> [project]${RESET}"; exit 1; }
  mf="$REGISTRY/$slug/module.json"
  src="$REGISTRY/$slug/src"
  [ -f "$mf" ] || { echo -e "${RED}Module '$slug' not found in registry.${RESET}"; exit 1; }
  [ -d "$project" ] || { echo -e "${RED}Project directory '$project' not found.${RESET}"; exit 1; }

  ver=$(module_version "$slug")
  installed=$(installed_version "$slug")

  if [ -n "$installed" ]; then
    if [ "$installed" = "$ver" ]; then
      echo -e "${YELLOW}$slug v$ver already installed in this project.${RESET}"
      echo -e "${DIM}Run: wba-module update $slug to pull latest.${RESET}"
      exit 0
    else
      echo -e "${YELLOW}Upgrading $slug from v$installed → v$ver${RESET}"
    fi
  else
    echo -e "${GREEN}Adding ${BOLD}$slug${RESET}${GREEN} v$ver → $project${RESET}"
  fi

  echo ""
  # Copy src files preserving structure
  if [ -d "$src" ] && [ "$(ls -A $src 2>/dev/null)" ]; then
    find "$src" -type f | while read f; do
      rel="${f#$src/}"
      dest="$project/$rel"
      destdir=$(dirname "$dest")
      mkdir -p "$destdir"
      cp "$f" "$dest"
      echo -e "  ${GREEN}✓${RESET} $rel"
    done
  else
    echo -e "  ${YELLOW}⚠ No src/ files — module is config/SQL only${RESET}"
  fi

  # Record in .wba-modules.json
  record_install "$slug" > /dev/null
  echo ""
  echo -e "${BOLD}Env vars needed:${RESET}"
  python3 -c "
import json
d = json.load(open('$mf'))
envs = d.get('env_required', [])
if envs:
    for e in envs:
        print(f'  {e}=')
else:
    print('  (none)')
" 2>/dev/null

  echo ""
  echo -e "${BOLD}Wiring steps:${RESET}"
  python3 -c "
import json
d = json.load(open('$mf'))
for i, step in enumerate(d.get('wiring_steps', []), 1):
    print(f'  {i}. {step}')
" 2>/dev/null
  echo ""
  exit 0
fi

# ── CHECK ─────────────────────────────────────────────────────────────────────
if [ "$cmd" = "check" ]; then
  lock="$project/$WBA_LOCK"
  if [ ! -f "$lock" ]; then
    echo -e "${DIM}No modules installed in $project${RESET}"
    exit 0
  fi
  echo ""
  echo -e "${BOLD}Module versions — $project${RESET}"
  echo ""
  python3 - <<EOF
import json, os

lock = json.load(open('$lock'))
registry = '$REGISTRY'
GREEN = '\033[0;32m'; YELLOW = '\033[0;33m'; RED = '\033[0;31m'; RESET = '\033[0m'; DIM = '\033[2m'

for m in lock.get('installed', []):
    slug = m['module']
    installed_ver = m.get('version', '?')
    installed_date = m.get('installed', '')[:10]
    mf = os.path.join(registry, slug, 'module.json')
    if os.path.exists(mf):
        d = json.load(open(mf))
        registry_ver = d.get('version', '?')
        fixes = d.get('known_issues_fixed', [])
        if installed_ver == registry_ver:
            print(f"  {GREEN}✓{RESET} {slug} v{installed_ver} — up to date")
        else:
            print(f"  {YELLOW}↑{RESET} {slug}: v{installed_ver} installed, v{registry_ver} available ({installed_date})")
            if fixes:
                print(f"    {DIM}Fixes in latest: {fixes[0]}{RESET}")
            print(f"    Run: wba-module update {slug}")
    else:
        print(f"  {RED}?{RESET} {slug} v{installed_ver} — not found in registry")

EOF
  echo ""
  exit 0
fi

# ── UPDATE ────────────────────────────────────────────────────────────────────
if [ "$cmd" = "update" ]; then
  [ -n "$slug" ] || { echo -e "${RED}Usage: wba-module update <slug> [project]${RESET}"; exit 1; }
  installed=$(installed_version "$slug")
  registry_ver=$(module_version "$slug")

  if [ -z "$installed" ]; then
    echo -e "${YELLOW}$slug not installed — use: wba-module add $slug${RESET}"; exit 1
  fi
  if [ "$installed" = "$registry_ver" ]; then
    echo -e "${GREEN}$slug is already at v$registry_ver — nothing to update.${RESET}"; exit 0
  fi

  echo -e "${CYAN}Updating $slug v$installed → v$registry_ver${RESET}"
  src="$REGISTRY/$slug/src"
  if [ -d "$src" ] && [ "$(ls -A $src 2>/dev/null)" ]; then
    find "$src" -type f | while read f; do
      rel="${f#$src/}"
      dest="$project/$rel"
      destdir=$(dirname "$dest")
      mkdir -p "$destdir"
      cp "$f" "$dest"
      echo -e "  ${GREEN}✓${RESET} $rel"
    done
  fi
  record_install "$slug" > /dev/null
  echo -e "${GREEN}Updated to v$registry_ver${RESET}"
  echo ""
  exit 0
fi

# ── HELP ──────────────────────────────────────────────────────────────────────
echo ""
echo -e "${BOLD}wba-module${RESET} — Worker Bee Module Registry"
echo ""
echo "  wba-module list                      list all modules"
echo "  wba-module info <slug>               details + wiring steps"
echo "  wba-module add <slug> [project]      copy module into project"
echo "  wba-module check [project]           check installed versions"
echo "  wba-module update <slug> [project]   pull latest from registry"
echo ""
echo -e "${DIM}Registry: $REGISTRY${RESET}"
echo ""

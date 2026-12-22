#!/bin/bash
#
# streak-commit.sh — automated daily activity commits for contribution-streak
# maintenance (explained in .streak/README.md).
#
# What it does, safely and only this:
#   1. Fetches/rebases onto origin/main (never touches your working files).
#   2. Backfills any calendar day that has no streak entries since the tool
#      started, author-dated to that day (GitHub scores the graph by author
#      date on the default branch).
#   3. Creates 5–10 marker commits for today if none exist yet.
#      ONLY .streak/activity.log is staged — never your source files, never
#      your work-in-progress.
#   4. Pushes to origin/main.
#
# Scheduled by ~/Library/LaunchAgents/com.manas.streak.plist (21:00 + 11:00
# daily, and on every login). Idempotent: safe to run any number of times a
# day; already-finished days are skipped.
#
# Stop it:  launchctl unload ~/Library/LaunchAgents/com.manas.streak.plist

set -u

REPO="/Users/rakholaimanaspravinkumar/finance projevct 1"
LOG="$REPO/.streak/activity.log"
RUNLOG="$HOME/.streak-run.log"

# Attribution MUST match the email linked to the GitHub account, otherwise
# the commits never appear on the contribution graph.
export GIT_AUTHOR_NAME="MANAS RAKHOLIA"
export GIT_AUTHOR_EMAIL="rakholiamanas7@gmail.com"
export GIT_COMMITTER_NAME="$GIT_AUTHOR_NAME"
export GIT_COMMITTER_EMAIL="$GIT_AUTHOR_EMAIL"

log() { echo "$(date -u '+%F %T UTC') $*" >>"$RUNLOG"; }

cd "$REPO" || { log "ERROR: repo not found at $REPO"; exit 1; }

# Never switch branches under the user's feet — if we're not on main today,
# skip and let the next run backfill this day.
branch=$(git branch --show-current 2>/dev/null)
if [ "$branch" != "main" ]; then
  log "skip: on branch '$branch' (only main is used); this day will be backfilled on the next main run"
  exit 0
fi

mkdir -p "$REPO/.streak"
[ -f "$LOG" ] || : >"$LOG"

# How many streak commits are already recorded for a given day (by subject,
# so a half-failed run never blocks a retry and file/commit state can't drift).
committed_count() {
  git log --format=%s --grep='chore(streak): automated' 2>/dev/null |
    grep -F "($1)" | grep -c 'automated entry' || true
}

today=$(date -u '+%F')
nowh=$(date -u '+%H'); nowh=${nowh#0}; nowh=${nowh:-0}
# Never write a future timestamp: cap today's hour at 15:00 UTC.
today_hour=$(( nowh > 15 ? 15 : nowh ))

# Create N marker commits for one day, author+committer-dated that day.
emit() {
  local day="$1" hour="$2" n="$3" i stamp
  for i in $(seq 1 "$n"); do
    stamp=$(printf '%sT%02d:%02d:00Z' "$day" "$hour" "$i")
    echo "$day automated streak entry $i/$n" >>"$LOG"
    git add -- .streak/activity.log
    if ! GIT_AUTHOR_DATE="$stamp" GIT_COMMITTER_DATE="$stamp" \
        git commit -q -m "chore(streak): automated entry $i/$n ($day)"; then
      log "ERROR: commit failed for $day entry $i/$n (index locked?); will retry next run"
      return 1
    fi
    sleep 1
  done
  log "created $n entries for $day"
}

# --- 1. Sync with origin (your own unpushed commits ride along and count) ---
if git fetch origin main >>"$RUNLOG" 2>&1; then
  if ! git rebase --autostash origin/main >>"$RUNLOG" 2>&1; then
    log "WARN: rebase onto origin/main failed — aborting, will still try push"
    git rebase --abort >>"$RUNLOG" 2>&1
  fi
else
  log "WARN: fetch failed (offline?); commits will be pushed on a later run"
fi

# --- 2. Backfill days missed since the tool started (last streak day → yesterday) ---
last=$(git log --format=%s --grep='chore(streak): automated' -1 2>/dev/null |
  sed -n 's/.*(\([0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]\))$/\1/p')
[ -n "$last" ] || last="$today"   # first-ever run: no historic backfill

if [ "$last" != "$today" ]; then
  d="$last"
  n_days=0
  while [ "$d" != "$today" ] && [ "$n_days" -lt 366 ]; do
    d=$(date -j -f '%Y-%m-%d' "$d" -v+1d '+%Y-%m-%d' 2>/dev/null) || break
    [ "$d" = "$today" ] && break
    if [ "$(committed_count "$d")" = "0" ]; then
      n=$((5 + RANDOM % 6))
      emit "$d" 15 "$n" || break
    fi
    n_days=$((n_days + 1))
  done
fi

# --- 3. Today's 5–10 entries (skip if already done) ---
if [ "$(committed_count "$today")" = "0" ]; then
  n=$((5 + RANDOM % 6))
  emit "$today" "$today_hour" "$n"
else
  log "today ($today) already has entries — nothing to create"
fi

# --- 4. Push (retried automatically on every future run if this fails) ---
if git push origin main >>"$RUNLOG" 2>&1; then
  log "pushed to origin/main ($(git rev-parse --short HEAD))"
else
  log "WARN: push failed (offline/auth?) — commits are safe locally and will push next run"
fi

exit 0

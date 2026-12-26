#!/usr/bin/env bash
# Boot the engine the examples run against.
#
#   platform/scripts/up.sh [--fresh]
#
# By default it runs the published engine image, which pulls without an
# account and runs at the free tier with no license. LYEVE_ENGINE=source builds
# the engine from a lyeve-core checkout instead, linked with the development
# license from the environment, which the examples that need a paid capability
# run on. LYEVE_ENGINE_BIN runs a binary built elsewhere the same way.
. "$(dirname "${BASH_SOURCE[0]}")/lib.sh"

FRESH=false
[ "${1:-}" = "--fresh" ] && FRESH=true

MODE="${LYEVE_ENGINE:-image}"
[ -n "${LYEVE_ENGINE_BIN:-}" ] && MODE=source
case "$MODE" in
  image|source) ;;
  *) die "LYEVE_ENGINE is image or source, not $MODE" ;;
esac

need docker; need curl
if [ "$MODE" = source ]; then
  need go
  [ -d "$ENGINE_SRC" ] || die "engine source not found at $ENGINE_SRC (set LYEVE_CORE_SRC)"
  [ -n "${LYEVE_LICENSE_KEY:-}" ] && [ -n "${LICENSE_PUBLIC_KEY_HEX:-}" ] \
    || die "no development license: set LYEVE_LICENSE_KEY and LICENSE_PUBLIC_KEY_HEX (see README)"
elif [ -n "${LYEVE_LICENSE_KEY:-}${LICENSE_PUBLIC_KEY_HEX:-}" ]; then
  warn "a license is set in the environment, and the image runs without it: LYEVE_ENGINE=source builds an engine that verifies it"
fi

mkdir -p "$STACK/bin" "$STACK/logs" "$STACK/jwt"

# database
#
# One container per database, named and ported in lib.sh. MySQL and SQL Server
# are capped at two cores so the stack leaves the machine usable.
if $FRESH; then
  say "removing the existing database"
  docker rm -f "$DB_CONTAINER" >/dev/null 2>&1 || true
fi

if ! docker ps --format '{{.Names}}' | grep -qx "$DB_CONTAINER"; then
  if docker ps -a --format '{{.Names}}' | grep -qx "$DB_CONTAINER"; then
    say "starting the existing database container"
    docker start "$DB_CONTAINER" >/dev/null
  else
    say "creating $DB on :$DB_PORT"
    case "$DB" in
      postgres) docker run -d --name "$DB_CONTAINER" -p "$DB_PORT:5432" \
        -e POSTGRES_PASSWORD=postgres -e POSTGRES_USER=postgres -e POSTGRES_DB="$DB_NAME" \
        postgres:16-alpine ;;
      mysql) docker run -d --name "$DB_CONTAINER" --cpus 2 -p "$DB_PORT:3306" \
        -e MYSQL_ROOT_PASSWORD="$DB_PASSWORD" -e MYSQL_DATABASE="$DB_NAME" \
        mysql:8.4 ;;
      mssql) docker run -d --name "$DB_CONTAINER" --cpus 2 -p "$DB_PORT:1433" \
        -e ACCEPT_EULA=Y -e MSSQL_SA_PASSWORD="$DB_PASSWORD" \
        mcr.microsoft.com/mssql/server:2022-latest ;;
    esac >/dev/null || die "could not start $DB"
  fi
fi

# MySQL answers on its socket while its first start still initializes, so
# readiness is a query over TCP, which only the finished server accepts.
db_ready() {
  case "$DB" in
    postgres) docker exec "$DB_CONTAINER" pg_isready -U postgres ;;
    mysql) docker exec "$DB_CONTAINER" mysql -h127.0.0.1 --protocol=tcp -uroot -p"$DB_PASSWORD" -e 'SELECT 1' "$DB_NAME" ;;
    mssql) docker exec "$DB_CONTAINER" /opt/mssql-tools18/bin/sqlcmd -C -S localhost -U sa -P "$DB_PASSWORD" -Q 'SELECT 1' ;;
  esac >/dev/null 2>&1
}
for _ in $(seq 1 90); do
  db_ready && break
  sleep 1
done
db_ready || die "$DB never became ready"

# SQL Server starts with no database for the engine, and the engine wants read
# committed snapshot isolation on before it takes traffic. It logs the
# statements and runs neither, so the stack runs them here.
if [ "$DB" = mssql ]; then
  docker exec "$DB_CONTAINER" /opt/mssql-tools18/bin/sqlcmd -C -S localhost -U sa -P "$DB_PASSWORD" -b -Q "
    IF DB_ID('$DB_NAME') IS NULL CREATE DATABASE [$DB_NAME];
    ALTER DATABASE [$DB_NAME] SET READ_COMMITTED_SNAPSHOT ON WITH ROLLBACK IMMEDIATE;
    ALTER DATABASE [model] SET READ_COMMITTED_SNAPSHOT ON;" >/dev/null \
    || die "could not create $DB_NAME on SQL Server"
fi
ok "$DB ready on :$DB_PORT"

# Only the source build is linked with a license. The image runs at the free
# tier and needs neither step.
if [ "$MODE" = source ]; then
  # license
  #
  # The engine verifies a license against a public key linked in at build time,
  # so the license and the public key have to belong together, and the binary is
  # rebuilt whenever they change. Both come from the environment:
  # LYEVE_LICENSE_KEY and LICENSE_PUBLIC_KEY_HEX. This repository issues no
  # licenses.
  printf 'LICENSE_PUBLIC_KEY_HEX=%s\nLYEVE_LICENSE_KEY=%s\n' "$LICENSE_PUBLIC_KEY_HEX" "$LYEVE_LICENSE_KEY" > "$STACK/license.env"
  ok "using the license from the environment"
  HEX="$(grep -oP '(?<=LICENSE_PUBLIC_KEY_HEX=).*' "$STACK/license.env")"

  # build
  #
  # cmd/lyeve is its own Go module in current checkouts and a package of the
  # engine in older ones.
  if [ -f "$ENGINE_SRC/cmd/lyeve/go.mod" ]; then
    BUILD_DIR="$ENGINE_SRC/cmd/lyeve"; BUILD_PKG="."
  else
    BUILD_DIR="$ENGINE_SRC"; BUILD_PKG="./cmd/lyeve"
  fi

  # The engine verifies the license against a key linked into a variable of its
  # license package. A binary linked without it boots at the free tier, and every
  # premium example fails later with a 402 that reads like its own fault.
  #
  # The package has moved before, and the linker ignores a -X that names a symbol
  # nobody declares, so a hardcoded path builds cleanly and verifies nothing once
  # it goes stale. The symbol is read from the build graph instead: every package
  # named license that the engine imports, and the key variable it declares. The
  # boot below still refuses an engine that says no license verifies.
  LDFLAGS=""
  while read -r pkg dir; do
    for var in $(grep -hoE '^var (LicensePublicKeyHex|PublicKeyHex) ' "$dir"/*.go 2>/dev/null | awk '{print $2}' | sort -u); do
      LDFLAGS="$LDFLAGS -X $pkg.$var=$HEX"
    done
  done < <(cd "$BUILD_DIR" && go list -deps -f '{{if eq .Name "license"}}{{.ImportPath}} {{.Dir}}{{end}}' "$BUILD_PKG" 2>/dev/null)
  [ -n "$LDFLAGS" ] || die "found no license key variable in the engine's build graph"

  # A binary built elsewhere, for instance from a worktree carrying a fix under
  # test. It must have been linked with the same license public key, or the premium
  # plugins load as no-op stubs and say nothing about it.
  # It is copied into place only once the running engine has stopped, below.
  if [ -n "${LYEVE_ENGINE_BIN:-}" ]; then
    [ -x "$LYEVE_ENGINE_BIN" ] || die "LYEVE_ENGINE_BIN is not an executable: $LYEVE_ENGINE_BIN"
  else
    say "building the engine and its plugins (a cold build takes a few minutes)"
    ( cd "$BUILD_DIR" && go build -ldflags "$LDFLAGS" -o "$STACK/bin/lyeve" "$BUILD_PKG" ) \
      > "$STACK/logs/build.log" 2>&1 || { tail -20 "$STACK/logs/build.log" >&2; die "engine build failed"; }
    ok "engine built"
  fi
fi

# run
stack_secrets
bash "$(dirname "${BASH_SOURCE[0]}")/env.sh" > "$STACK/stack.env"
if [ "$MODE" = source ]; then
  cat "$STACK/license.env" >> "$STACK/stack.env"
else
  # The image's own upload directory belongs to its user, and the engine runs
  # as yours here, so uploads go to the stack directory it can write.
  mkdir -p "$STACK/uploads"
  printf 'STORAGE_LOCAL_PATH=%s\n' "$STACK/uploads" >> "$STACK/stack.env"
fi

# Always replace a running engine. One left from an earlier boot is serving
# whatever configuration that boot chose, and an HTTP probe cannot tell the
# difference: it answers happily while ignoring every setting made since.
# Stop any engine this stack started, matched by the executable behind its pid
# rather than by its command line.
#
# `pkill -f <path>` looks like the obvious way and is a trap: the pattern
# matches every command line containing the path, including the shell running
# this script, so it terminates its own caller. What a process is really
# running is /proc/<pid>/exe, which nothing can match by accident.
#
# It matters that this succeeds. A port left held makes the replacement log
# "address already in use" and then keep running with no listener at all, so
# the failure presents as an engine that booted and serves nothing.
#
# It waits for each process to exit, because the binary cannot be replaced
# while a process still runs it: the copy fails with "Text file busy".
stop_our_engine() {
  local stopped=0 target pid exe pids="" alive
  for target in "$(readlink -f "$STACK/bin/lyeve" 2>/dev/null)"; do
    [ -n "$target" ] || continue
    for pid in $(ls /proc 2>/dev/null | grep -E '^[0-9]+$'); do
      exe="$(readlink -f "/proc/$pid/exe" 2>/dev/null)" || continue
      [ "$exe" = "$target" ] || continue
      kill "$pid" 2>/dev/null && stopped=$((stopped + 1)) && pids="$pids $pid"
    done
  done
  for _ in $(seq 1 30); do
    alive=0
    for pid in $pids; do
      readlink "/proc/$pid/exe" >/dev/null 2>&1 && alive=1
    done
    [ "$alive" = 0 ] && break
    sleep 1
  done
  [ "$stopped" -gt 0 ] && say "stopped $stopped engine process(es) from an earlier boot"
  return 0
}
stop_our_engine

# An engine container from an earlier image boot holds the same ports.
if docker container inspect "$ENGINE_CONTAINER" >/dev/null 2>&1; then
  docker rm -f "$ENGINE_CONTAINER" >/dev/null && say "removed the engine container from an earlier boot"
fi

for port in "$ADMIN_PORT" "$API_PORT"; do
  for _ in $(seq 1 10); do
    ss -ltn 2>/dev/null | grep -q ":$port " || break
    pid="$(ss -ltnp 2>/dev/null | grep ":$port " | grep -oP '(?<=pid=)\d+' | head -1)"
    [ -n "$pid" ] && kill "$pid" 2>/dev/null
    sleep 1
  done
  ss -ltn 2>/dev/null | grep -q ":$port " && die "port $port is still held; stop whatever owns it and retry"
done

# A failed copy leaves the previous binary in place, and booting that would
# measure an engine other than the one asked for.
if [ "$MODE" = source ] && [ -n "${LYEVE_ENGINE_BIN:-}" ]; then
  cp "$LYEVE_ENGINE_BIN" "$STACK/bin/lyeve" \
    || die "could not copy $LYEVE_ENGINE_BIN into $STACK/bin/lyeve, so the engine was not started"
  ok "using the prebuilt engine at $LYEVE_ENGINE_BIN"
fi

# This script launches the engine and returns, and that is not a detail. A
# launcher that stays alive to hold the engine open is what kills it: wrap a boot
# in a long sleep so a background task keeps running, and the engine shares that
# task's fate and is terminated the moment the task is reaped. setsid puts the engine in its own process group. Returning promptly
# removes the parent whose teardown would take it along.
#
# The image shares the host network, so the database, the webhook receivers and
# the ports are where the source build finds them. It runs as your user, with
# the stack directory mounted at the same path, so the paths in stack.env hold
# inside the container too.
if [ "$MODE" = source ]; then
  say "starting the engine, sha256 $(sha256sum "$STACK/bin/lyeve" | cut -d' ' -f1)"
  (
    set -a; . "$STACK/stack.env"; set +a
    cd "$ENGINE_SRC" || exit 1
    setsid nohup "$STACK/bin/lyeve" > "$STACK/logs/engine.log" 2>&1 < /dev/null &
    echo $! > "$STACK/engine.pid"
  )
else
  docker image inspect "$ENGINE_IMAGE" >/dev/null 2>&1 || {
    say "pulling $ENGINE_IMAGE"
    docker pull "$ENGINE_IMAGE" >/dev/null || die "could not pull $ENGINE_IMAGE"
  }
  say "starting $ENGINE_IMAGE"
  docker run -d --name "$ENGINE_CONTAINER" --network host --user "$(id -u):$(id -g)" \
    --env-file "$STACK/stack.env" -v "$STACK:$STACK" "$ENGINE_IMAGE" >/dev/null \
    || die "could not start $ENGINE_IMAGE"
fi

for _ in $(seq 1 90); do
  curl -sf -o /dev/null "http://localhost:$ADMIN_PORT/readyz" && break
  sleep 1
done
curl -sf -o /dev/null "http://localhost:$ADMIN_PORT/readyz" \
  || { engine_log | tail -30 >&2; die "the engine never became ready"; }
ok "engine ready on admin :$ADMIN_PORT, api :$API_PORT"

# The license is checked at boot and logged, so the log is where a key that
# was never linked shows. Without this the stack comes up green on the free
# tier and the premium examples fail one by one during setup.
if [ "$MODE" = source ]; then
  if grep -qE 'no public key was linked|running free tier' "$STACK/logs/engine.log"; then
    grep -E '"license' "$STACK/logs/engine.log" | head -5 >&2
    die "the engine started without the development license, so the premium examples would refuse"
  fi
  ok "development license verified"
else
  ok "engine running at the free tier: the examples that need a paid capability will refuse (see README)"
fi

# first admin
#
# /api/admin/setup only answers while the users table is empty, so a login
# probe decides whether there is anything to do. The setup call carries the
# token the engine was started with (LYEVE_SETUP_TOKEN in stack.env).
if curl -sf -o /dev/null -X POST "http://localhost:$ADMIN_PORT/api/admin/auth/login" \
     -H 'Content-Type: application/json' \
     -d "{\"email\":\"$ADMIN_EMAIL\",\"password\":\"$ADMIN_PASSWORD\"}"; then
  ok "admin account already present"
else
  say "creating the first admin account"
  code=$(curl -s -o /dev/null -w '%{http_code}' -X POST "http://localhost:$ADMIN_PORT/api/admin/setup" \
    -H 'Content-Type: application/json' \
    -d "{\"email\":\"$ADMIN_EMAIL\",\"password\":\"$ADMIN_PASSWORD\",\"setup_token\":\"$LYEVE_SETUP_TOKEN\"}")
  case "$code" in
    201) ;;
    401) die "setup refused the setup token (401): the engine was started with a different LYEVE_SETUP_TOKEN, or it already has users" ;;
    *)   die "setup returned $code, so the database may already have users" ;;
  esac
  ok "admin account created"
fi

# login limit
#
# The rate-limit plugin ships a sign-in protection allowing five logins per
# fifteen minutes per address, on both sign-in routes. That is a sensible
# production default and unworkable on a machine that seeds every example, each
# of which authenticates. Note that this protection is NOT the core
# PUBLIC_RATE_LIMITS setting: that governs a different limiter and has no effect
# on this one.
#
# A protection is changed by name through its own route, which needs the paid
# rate limit tier in the development license. The rule's own update route
# refuses a protection with a 409. The image runs at the free tier, so it keeps
# the limit, and asking would only spend one of the five sign-ins.
if [ "$MODE" = source ]; then
  TOKEN="$(curl -s -X POST "http://localhost:$ADMIN_PORT/api/admin/auth/login" \
    -H 'Content-Type: application/json' \
    -d "{\"email\":\"$ADMIN_EMAIL\",\"password\":\"$ADMIN_PASSWORD\"}" \
    | sed -n 's/.*"token":"\([^"]*\)".*/\1/p')"

  if [ -n "$TOKEN" ]; then
    relaxed=1
    for route in "POST /api/admin/auth/login" "POST /api/v1/auth/token"; do
      code=$(curl -s -o /dev/null -w '%{http_code}' -X PUT \
        "http://localhost:$ADMIN_PORT/api/admin/rate-limits/protections" \
        -H "Authorization: Bearer $TOKEN" -H 'Content-Type: application/json' \
        -d "{\"name\":\"$route\",\"requests\":1000,\"window_seconds\":60}")
      [ "$code" = 204 ] || relaxed=0
    done
    [ "$relaxed" = 1 ] && ok "login rate limit relaxed for local development" \
      || warn "could not relax the login rate limit, so seeding many examples may hit 429"
  fi
else
  warn "the free tier keeps the sign-in limit of five per address every fifteen minutes, so make setup waits between examples"
fi

[ -f "$REPO/.env" ] || { cp "$REPO/.env.example" "$REPO/.env"; ok "wrote .env"; }

printf '\n'
ok "stack is up"
echo "   admin api  http://localhost:$ADMIN_PORT"
echo "   public api http://localhost:$API_PORT"
echo "   sign in as $ADMIN_EMAIL / $ADMIN_PASSWORD"
echo "   logs       make logs"

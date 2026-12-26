# Shared settings and helpers for the stack scripts.
set -uo pipefail

REPO="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
STACK="$REPO/.stack"
ENGINE_SRC="${LYEVE_CORE_SRC:-$REPO/../lyeve-core}"
# A development license comes from LYEVE_LICENSE_KEY and LICENSE_PUBLIC_KEY_HEX
# in the environment. See up.sh.

# The published engine `make up` runs by default. Moving the examples to a new
# engine release is this one line.
ENGINE_IMAGE="${LYEVE_ENGINE_IMAGE:-ghcr.io/lyeve-labs/lyeve-core:0.69.2}"
ENGINE_CONTAINER="lyeve-examples-engine"

# Ports sit in their own block, clear of the defaults other local development
# servers and databases commonly use, so this stack can run beside them.
PG_PORT="${LYEVE_PG_PORT:-4400}"
ADMIN_PORT="${LYEVE_ADMIN_PORT:-4401}"
API_PORT="${LYEVE_API_PORT:-4402}"
PG_CONTAINER="lyeve-examples-postgres"
PG_DB="lyeve_examples"

# The database the engine runs on. LYEVE_DB=mysql runs the stack on MySQL 8.4
# and LYEVE_DB=mssql on SQL Server 2022. Each has its own container and port,
# so switching keeps the data of the others.
DB="${LYEVE_DB:-postgres}"
DB_NAME="$PG_DB"
case "$DB" in
  postgres) DB_CONTAINER="$PG_CONTAINER"; DB_PORT="$PG_PORT" ;;
  mysql)    DB_CONTAINER="lyeve-examples-mysql"; DB_PORT="${LYEVE_MYSQL_PORT:-4403}" ;;
  mssql)    DB_CONTAINER="lyeve-examples-mssql"; DB_PORT="${LYEVE_MSSQL_PORT:-4404}" ;;
  *) printf 'LYEVE_DB is postgres, mysql or mssql, not %s\n' "$DB" >&2; exit 1 ;;
esac
DB_CONTAINERS="$PG_CONTAINER lyeve-examples-mysql lyeve-examples-mssql"
# A local password only, for databases that listen on this machine. SQL Server
# refuses a password without upper case, lower case and digits.
DB_PASSWORD="Examples12345"

ADMIN_EMAIL="${LYEVE_EMAIL:-admin@lyeve.example}"
ADMIN_PASSWORD="${LYEVE_PASSWORD:-Admin12345678}"

# The engine's three secrets, generated once into the gitignored stack
# directory rather than committed here.
#
# They are never literals in env.sh. This is the example catalog: a committed
# value would make every copy of it boot with the same JWT_SECRET, and anyone
# who has read the repo could forge a token against any stack a reader left
# running.
#
# Persisted so a restart keeps the sessions and the encrypted rows it already
# wrote. Delete .stack/secrets.env to roll them, and expect to sign in again.
stack_secrets() {
    local f="$STACK/secrets.env"
    if [ ! -s "$f" ]; then
        mkdir -p "$STACK"
        # ENCRYPTION_KEY must differ from JWT_SECRET: the engine falls back to
        # the latter for data encryption and warns that it is deprecated, and
        # one value doing both jobs is the thing that warning is about.
        # LYEVE_AUDIT_HMAC_KEY is exactly 64 hex characters or the engine
        # refuses to boot in production. It is generated to the same shape here
        # so an example cannot teach a value that would not deploy.
        umask 077
        {
            printf 'JWT_SECRET=%s\n'           "$(openssl rand -hex 24)"
            printf 'ENCRYPTION_KEY=%s\n'       "$(openssl rand -hex 24)"
            printf 'LYEVE_AUDIT_HMAC_KEY=%s\n' "$(openssl rand -hex 32)"
        } > "$f"
    fi
    # The engine creates the first admin only for a caller holding the setup
    # token. Without LYEVE_SETUP_TOKEN it prints a random one to its log, which
    # a script would have to scrape, so the stack sets its own. Appended on its
    # own so a stack whose secrets predate it keeps its other three.
    if ! grep -q '^LYEVE_SETUP_TOKEN=' "$f"; then
        umask 077
        printf 'LYEVE_SETUP_TOKEN=%s\n' "$(openssl rand -hex 24)" >> "$f"
    fi
    . "$f"
}

say()  { printf '\033[36m==\033[0m %s\n' "$*"; }
ok()   { printf '\033[32mok\033[0m %s\n' "$*"; }
warn() { printf '\033[33m!!\033[0m %s\n' "$*" >&2; }
die()  { printf '\033[31mxx\033[0m %s\n' "$*" >&2; exit 1; }

need() { command -v "$1" >/dev/null 2>&1 || die "$1 is required but not installed"; }

# The engine's log, from the container when the image runs it and from the
# file the source build writes otherwise. Following needs a running engine,
# because a log file left by an earlier boot describes nothing that runs. A
# boot that just failed still reads the file it wrote.
engine_log() {
    if docker container inspect "$ENGINE_CONTAINER" >/dev/null 2>&1; then
        docker logs "$@" "$ENGINE_CONTAINER" 2>&1
    elif [ "${1:-}" != -f ]; then
        cat "$STACK/logs/engine.log"
    elif pgrep -f "$STACK/bin/lyeve" >/dev/null 2>&1; then
        tail -f "$STACK/logs/engine.log"
    else
        echo "no engine is running: make up starts one" >&2
        return 1
    fi
}

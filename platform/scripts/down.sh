#!/usr/bin/env bash
# Stop the engine and the database. Leaves the data volume alone. `up.sh --fresh` drops it.
. "$(dirname "${BASH_SOURCE[0]}")/lib.sh"
[ -f "$STACK/engine.pid" ] && kill "$(cat "$STACK/engine.pid")" 2>/dev/null && ok "engine stopped"
rm -f "$STACK/engine.pid"
docker container inspect "$ENGINE_CONTAINER" >/dev/null 2>&1 && docker rm -f "$ENGINE_CONTAINER" >/dev/null && ok "engine container removed"
for c in $(docker ps --format '{{.Names}}'); do
  case " $DB_CONTAINERS " in *" $c "*) docker stop "$c" >/dev/null && ok "database $c stopped" ;; esac
done
true

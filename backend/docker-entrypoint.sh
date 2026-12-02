#!/bin/sh
# ---------------------------------------------------------------------------
# docker-entrypoint.sh
# Arranque del contenedor con permisos correctos sobre el volumen /data.
#
# Por qué existe: Render y Railway montan el disco/volumen como root, pero la
# imagen corre como usuario "smartvolt" (sin privilegios). Si el contenedor
# arrancara directo con Node, SQLite no podría crear `/data/smartvolt.db`
# (error SQLITE_CANTOPEN).
#
# Solución: arrancamos como root, ajustamos el dueño de /data y luego bajamos
# privilegios con su-exec, de modo que Node nunca corre como root.
# ---------------------------------------------------------------------------
set -e

if [ "$(id -u)" = "0" ]; then
  mkdir -p /data
  chown -R smartvolt:smartvolt /data 2>/dev/null || true
  exec su-exec smartvolt "$@"
fi

# Si la plataforma ya nos entrega un usuario sin privilegios, seguimos con él.
exec "$@"

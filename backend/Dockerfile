# Imagen del microservicio SmartVolt (Node.js + SQLite).
# El contexto de build es la RAÍZ del repositorio, así funciona igual con
# docker compose, Render y Railway (todos apuntan a backend/Dockerfile).
#
#   docker build -t ms-smartvolt -f backend/Dockerfile .

FROM node:24-alpine

WORKDIR /app

# Variables por defecto. En Render/Railway se sobrescriben desde el panel:
#   PORT       -> lo inyecta la plataforma (Railway/Render usan 8080 o el que asignen)
#   DB_PATH    -> /data/smartvolt.db (el volumen persistente se monta en /data)
#   SEED_DEMO  -> true deja datos listos al primer arranque (siembra idempotente)
ENV NODE_ENV=production \
    PORT=8080 \
    DB_PATH=/data/smartvolt.db \
    SEED_DEMO=false

# Sólo copiamos lo necesario: package.json y el código fuente.
# No hay dependencias externas, por lo que no hace falta npm install.
COPY backend/package.json ./package.json
COPY backend/src ./src
COPY backend/docker-entrypoint.sh /usr/local/bin/docker-entrypoint.sh

# su-exec permite bajar privilegios dentro del contenedor: arrancamos como root
# sólo para arreglar el dueño del volumen /data y luego correr Node como
# "smartvolt". Sin esto, SQLite no puede escribir en el disco montado por la
# plataforma (SQLITE_CANTOPEN).
RUN apk add --no-cache su-exec \
    && chmod +x /usr/local/bin/docker-entrypoint.sh \
    && addgroup -S smartvolt \
    && adduser -S smartvolt -G smartvolt \
    && mkdir -p /data \
    && chown -R smartvolt:smartvolt /app /data

# NO restaurar VOLUME ["/data"]: Railway rechaza la instrucción Docker VOLUME
# ("docker VOLUME ... is not supported, use Railway Volumes"). El disco se
# declara fuera de la imagen: Railway Volume en /data, disk de render.yaml y
# volumen de docker-compose.yml.
EXPOSE 8080

ENTRYPOINT ["/usr/local/bin/docker-entrypoint.sh"]
CMD ["node", "src/server.js"]

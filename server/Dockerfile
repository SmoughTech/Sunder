# Dedicated Sunder server. Build from the repo root:
#   docker build -f server/Dockerfile -t sunder-server .
#   docker run -d --name sunder -p 7777:7777 -v sunder-data:/data -e SUNDER_ADMIN_CODE=7771 --restart unless-stopped sunder-server
FROM node:20-alpine
WORKDIR /app
COPY shared/ ./shared/
COPY server/package.json ./server/package.json
RUN cd server && npm install --omit=dev
COPY package.json ./package.json
COPY server/server.js server/live.js server/power.js ./server/
# the expansion layers the live server applies to server.js at start (races, Ascension, mine workings, roads)
COPY Local/ ./Local/
COPY Underworld/ ./Underworld/
ENV PORT=7777 SAVE=/data/world.json SERVER_NAME="Sunder server"
VOLUME /data
EXPOSE 7777
CMD ["node", "server/live.js"]

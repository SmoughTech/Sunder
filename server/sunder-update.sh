#!/bin/sh
# Pull the latest Sunder, rebuild the server image and restart it. The world save lives in the sunder-data volume.
set -e
cd /opt/sunder && git pull --ff-only
docker build -f server/Dockerfile -t sunder-server .
CODE=$(cat /etc/sunder-code 2>/dev/null || echo 7771)
docker stop -t 15 sunder 2>/dev/null || true
docker rm sunder 2>/dev/null || true
docker run -d --name sunder -p 7777:7777 -v sunder-data:/data -e SUNDER_ADMIN_CODE="$CODE" --restart unless-stopped sunder-server
echo "Sunder server restarted."

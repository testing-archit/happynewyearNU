#!/bin/sh
# Sends the site to the server and starts it. The private words go straight from this Mac, never through GitHub.
set -eu; cd "$(dirname "$0")/.."; HOST=${HOST:-avni-azure}
test -f private/words.json || { echo "private/words.json is missing: copy words.example.json there and fill it in."; exit 1; }
ssh "$HOST" 'sudo install -d -o "$(id -un)" -g "$(id -gn)" /srv/newyear /srv/newyear/site'
rsync -a --delete --chmod=D755,F644 server.ts package.json words.example.json pages private "$HOST:/srv/newyear/site/"
rsync -a deploy/compose.yml "$HOST:/srv/newyear/compose.yml"
ssh "$HOST" 'cd /srv/newyear && sudo docker compose up -d --force-recreate --quiet-pull && for i in $(seq 1 20); do sudo docker exec newyear-newyear-1 wget -qO- http://127.0.0.1:4180/api/2027/health && echo " running" && exit 0; sleep 1; done; sudo docker logs --tail 20 newyear-newyear-1; exit 1'

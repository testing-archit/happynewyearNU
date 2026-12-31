#!/bin/sh
# Sends the site to the server and starts it. The private words go straight from this Mac, never through GitHub.
set -eu; cd "$(dirname "$0")/.."; HOST=${HOST:-avni-azure}
test -f private/words.json || { echo "private/words.json is missing: copy words.example.json there and fill it in."; exit 1; }
# Only what has passed its tests goes out. The four parts run side by side.
npx tsc --noEmit; for t in rooms lanterns together more; do node --test --test-timeout=110000 "test/$t.test.ts" > "/tmp/newyear-$t.log" 2>&1 & eval "p_$t=$!"; done
bad=0; for t in rooms lanterns together more; do eval "wait \$p_$t" || { bad=1; grep -E "^✖|Error" "/tmp/newyear-$t.log"; }; done; [ $bad = 0 ] || { echo "Not released: a test failed."; exit 1; }
ssh "$HOST" 'sudo install -d -o "$(id -un)" -g "$(id -gn)" /srv/newyear /srv/newyear/site && sudo install -d -o 1000 -g 1000 -m 700 /srv/newyear/data'
# Unpacked beside the old copy and then swapped, so a broken connection never leaves half a site.
COPYFILE_DISABLE=1 tar -cf - server.ts store.ts package.json words.example.json pages private deploy/compose.yml | ssh "$HOST" 'set -e; cd /srv/newyear; rm -rf next; mkdir next; tar -xf - -C next; mv next/deploy/compose.yml compose.yml; rmdir next/deploy; chmod -R a+rX next; rm -rf site; mv next site'
ssh "$HOST" 'cd /srv/newyear && sudo docker compose up -d --force-recreate --quiet-pull && for i in $(seq 1 20); do sudo docker exec newyear-newyear-1 wget -qO- http://127.0.0.1:4180/api/2027/health && echo " running" && exit 0; sleep 1; done; sudo docker logs --tail 20 newyear-newyear-1; exit 1'

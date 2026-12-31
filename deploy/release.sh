#!/bin/sh
# Builds the site here, tests it, sends the image to the server and starts it. If it does not come up healthy, the one before it goes back.
# The private words go straight from this Mac, never through GitHub and never into the image.
set -eu; cd "$(dirname "$0")/.."; HOST=${HOST:-avni-azure}; LOGS=$(mktemp -d)
test -f private/words.json || { echo "private/words.json is missing: copy words.example.json there and fill it in."; exit 1; }
npm run build >"$LOGS/build" 2>&1 || { tail -30 "$LOGS/build"; exit 1; }; npm run -s check; sh test/db.sh
# The image first, on its own: building it next to the browsers makes them too slow to test fairly.
docker buildx build -q --platform linux/amd64 -t newyear:latest --load . >"$LOGS/image" 2>&1 || { tail -20 "$LOGS/image"; exit 1; }
# Only what has passed its tests goes out. The parts run side by side.
for t in rooms lanterns together more film; do node --test --test-timeout=110000 "test/$t.test.ts" >"$LOGS/$t" 2>&1 & eval "p_$t=$!"; done
bad=0; for t in rooms lanterns together more film; do eval "wait \$p_$t" || { bad=1; grep -E "^✖|Error" "$LOGS/$t"; }; done; [ $bad = 0 ] || { echo "Not released: something failed. See $LOGS"; exit 1; }
[ -z "$(docker run --rm --entrypoint find newyear:latest /app -path '*private*' -not -path '*/node_modules/*' 2>/dev/null | head -1)" ] || { echo "Not released: private words are in the image."; exit 1; }
# 70 is postgres inside its image: it has to own its folder.
COPYFILE_DISABLE=1 tar -cf - private -C deploy compose.yml | ssh "$HOST" 'set -e; sudo install -d -o "$(id -un)" -g "$(id -gn)" /srv/newyear; cd /srv/newyear; rm -rf next; mkdir next; tar -xf - -C next; chmod -R a+rX next/private; [ ! -f compose.yml ] || cp compose.yml compose.before.yml; mv next/compose.yml compose.yml; rm -rf private.before; [ ! -d private ] || mv private private.before; mv next/private private; rmdir next; sudo install -d -o 70 -g 70 -m 700 db; [ -f .env ] || (umask 077; echo "DB_PASSWORD=$(openssl rand -hex 24)" > .env)'
docker save newyear:latest | gzip -1 | ssh "$HOST" 'set -e; if sudo docker image inspect newyear:latest >/dev/null 2>&1; then sudo docker tag newyear:latest newyear:before; fi; gunzip | sudo docker load -q'
ssh "$HOST" 'cd /srv/newyear; up() { for i in $(seq 1 40); do sudo docker exec newyear-newyear-1 wget -qO- http://127.0.0.1:4180/api/2027/health 2>/dev/null && return 0; sleep 1; done; return 1; }
if sudo docker ps -q -f name=newyear-db-1 | grep -q .; then mkdir -p dumps; sudo docker exec newyear-db-1 pg_dump -U newyear newyear | gzip > "dumps/$(date +%F-%H%M).sql.gz"; ls -t dumps/* | tail -n +11 | xargs -r rm; fi
sudo docker compose up -d --remove-orphans 2>&1 | tail -3; if up; then echo " running"; exit 0; fi
sudo docker logs --tail 20 newyear-newyear-1; sudo docker logs --tail 10 newyear-db-1; echo "Going back to the one before."; [ -f compose.before.yml ] && cp compose.before.yml compose.yml; if sudo docker image inspect newyear:before >/dev/null 2>&1; then sudo docker tag newyear:before newyear:latest; fi; sudo docker compose up -d --remove-orphans; up && echo " the old one is running"; exit 1'

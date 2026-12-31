#!/bin/sh
# connect.sh on: the app's address also serves this site, and its lantern button leads here.
# connect.sh off: those lines go away and the app is as it was. The app's own code is never touched.
set -eu; HOST=${HOST:-avni-azure}; case "${1:-}" in on|off) ;; *) echo "Use: connect.sh on|off"; exit 1;; esac
if [ "$1" = on ]; then ssh "$HOST" "sudo docker exec edge-caddy-1 wget -qO- http://newyear:4180/api/2027/health" >/dev/null 2>&1 || { echo "The site is not running, so nothing was changed. Run release.sh first."; exit 1; }; fi
ssh "$HOST" "MODE=$1 python3 -" <<'PY'
import os, re, subprocess, sys
f, mode = '/srv/edge/caddy/Caddyfile', os.environ['MODE']; old = open(f).read()
new = re.sub(r'\t# new-year start\n.*?\t# new-year end\n', '', old, flags=re.S)
if mode == 'on':
    at = 'avni.architgupta.tech {\n'
    if new.count(at) != 1: sys.exit('The site block was not found, so nothing was changed.')
    new = new.replace(at, at + '\t# new-year start\n\tredir /api/newyear/lanterns /api/2027 302\n\thandle /api/2027* {\n\t\treverse_proxy newyear:4180\n\t}\n\t# new-year end\n')
caddy = ['sudo', 'docker', 'exec', 'edge-caddy-1', 'caddy']; config = ['--config', '/etc/caddy/Caddyfile', '--adapter', 'caddyfile']
open(f, 'w').write(new)
for step in ('validate', 'reload'):
    r = subprocess.run(caddy + [step] + config, capture_output=True, text=True)
    if r.returncode:
        open(f, 'w').write(old); subprocess.run(caddy + ['reload'] + config, capture_output=True); sys.exit(f'{step} failed, so the old settings are back.\n{r.stderr[-800:]}')
print('connected' if mode == 'on' else 'disconnected')
PY

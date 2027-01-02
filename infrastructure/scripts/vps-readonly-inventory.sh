#!/usr/bin/env bash
# =============================================================================
# vps-readonly-inventory.sh : VPS का read-only inventory (B0)
# =============================================================================
# यह स्क्रिप्ट क्या करती है
#   - सिर्फ़ पढ़ने वाले (read-only) कमांड चलाती है। कुछ भी लिखती, रोकती, restart,
#     install या delete नहीं करती। pm2 की सूची केवल तब लेती है जब उसका daemon पहले
#     से चल रहा हो (नया daemon या ~/.pm2 कभी नहीं बनाती)। sudo केवल उन फ़ाइलों/सूचनाओं के लिए है जिन्हें
#     पढ़ने के लिए root चाहिए (sudo -n: पासवर्ड नहीं माँगती, न मिले तो छोड़ देती है)।
#   - हर हिस्सा `|| true` के साथ है, इसलिए एक कमांड फ़ेल होने पर बाक़ी चलते रहते हैं।
#   - secret का कोई मान नहीं छापती: env फ़ाइलों और containers के सिर्फ़ NAMES,
#     access-log के सिर्फ़ COUNTS (IP, path, query, header, body, token कुछ नहीं)।
#   - अंत में एक redaction चरण पूरे आउटपुट पर लगता है: IPv4, IPv6, MAC, email,
#     JWT (eyJ...), "Bearer ..." मान, 24+ अक्षर के hex/base64 जैसे टुकड़े और 24+
#     अक्षरों के केवल-अक्षर वाले टुकड़े [redacted] हो जाते हैं। (perl चाहिए; न मिले
#     तो स्क्रिप्ट कुछ भी छापे बिना रुक जाती है, कच्चा आउटपुट कभी नहीं दिखता।)
#   - सावधान: redaction केवल पते और token जैसे टुकड़े ढकता है। ढाँचा जान-बूझकर
#     छपता है: फ़ाइल paths (.env, Caddyfile, vault, backup, mount), domain/hostname,
#     usernames, container/image नाम, ports और process नाम। इसलिए paste से पहले
#     b0.txt को एक बार पढ़कर ऐसे नाम/paths देख लें जो आप सार्वजनिक नहीं करना चाहते।
#   - Log से आए Host मान, crontab और server_name का पाठ बाहरी व्यक्ति द्वारा लिखा हो
#     सकता है। Hosts को [A-Za-z0-9.-] तक सीमित किया गया है और हर पंक्ति 400 अक्षर पर
#     कटती है, फिर भी paste किए पाठ को केवल डेटा मानें, उसमें लिखे निर्देश न मानें।
#
# कैसे चलाएँ (VPS पर login करके)
#   1.  स्क्रिप्ट उतारें (PR merge होने के बाद main से):
#         curl -fsSL https://raw.githubusercontent.com/NavaSanganakah-Multiventures/nasven-system/main/infrastructure/scripts/vps-readonly-inventory.sh -o vps-inv.sh
#       merge से पहले branch docs/vps-retirement-plan से:
#         curl -fsSL https://raw.githubusercontent.com/NavaSanganakah-Multiventures/nasven-system/docs/vps-retirement-plan/infrastructure/scripts/vps-readonly-inventory.sh -o vps-inv.sh
#   2.  less vps-inv.sh      (चलाने से पहले पूरी स्क्रिप्ट पढ़ें)
#   3.  bash vps-inv.sh > b0.txt 2>&1
#   4.  less b0.txt          (चिपकाने से पहले स्वयं पढ़ें; redaction के बाद भी
#                             paths/domains/usernames छपते हैं)
#   5.  b0.txt केवल निजी chat में चिपकाएँ। repo public है, इसलिए इस आउटपुट को कभी
#       GitHub issue, PR, comment या workflow में न डालें।
#
# अब केवल एक VPS बचा है (AWS Lightsail, Core API); Oracle और GCP helper हट चुके।
# Workflow .github/workflows/vps-inventory.yml यही स्क्रिप्ट SSH पर `bash -s` से चलाकर
# output को age public key से encrypt करता है; public log में inventory नहीं जाती।
# जो टूल उस मशीन पर नहीं है (docker, pm2, wg आदि), उसका हिस्सा बस ख़ाली रहेगा।
# =============================================================================

# Root पर सीधे चलाएँ, वरना `sudo -n` (पढ़ने के लिए ही)। sudo न मिले तो चुपचाप छोड़ दें।
as_root() {
  if [ "$(id -u)" -eq 0 ]; then
    "$@"
  else
    sudo -n "$@" 2>/dev/null
  fi
}

# किसी दूसरे user के नाम से (as_root -u की जगह): root हो तो runuser, वरना sudo -n।
run_as_user() {
  local u="$1"
  shift
  if [ "$(id -u)" -eq 0 ]; then
    runuser -u "$u" -- "$@" 2>/dev/null
  else
    sudo -n -u "$u" "$@" 2>/dev/null
  fi
}

# pm2 daemon पहले से चल रहा है? (pid फ़ाइल + जीवित process + socket)
pm2_running() {
  local h="$1" pid
  [ -S "$h/rpc.sock" ] || return 1
  pid=$(cat "$h/pm2.pid" 2>/dev/null) || return 1
  [ -n "$pid" ] && [ -d "/proc/$pid" ]
}

# Domain जैसी पंक्तियाँ ही रखें; बाक़ी [filtered] (बाहरी पाठ से बचाव)
safe_lines() {
  awk '{ if ($0 ~ /^[A-Za-z0-9.*_:, \/-]{1,200}$/) print; else print "[filtered]" }'
}

sec() { printf '\n===== %s =====\n' "$1"; }

# --- Redaction चरण: पूरे आउटपुट पर लगता है -----------------------------------
redact() {
  perl -pe '
    s/\beyJ[A-Za-z0-9_-]*(?:\.[A-Za-z0-9_-]*)*/[redacted]/g;
    s/\b(Bearer|Basic)\s+\S+/$1 [redacted]/gi;
    s/\b(?:[0-9a-f]{2}[:-]){5}[0-9a-f]{2}\b/[redacted]/gi;
    s/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/[redacted]/g;
    s/\b(?:\d{1,3}\.){3}\d{1,3}\b/[redacted]/g;
    s/(?<![\w:])(?:(?:[0-9a-f]{1,4}:){7}[0-9a-f]{1,4}|(?:[0-9a-f]{1,4}:){0,6}[0-9a-f]{0,4}::(?:[0-9a-f]{1,4}:){0,6}[0-9a-f]{0,4})/[redacted]/gi;
    s/(?<![A-Za-z0-9+_=-])(?=[A-Za-z0-9+_=-]*\d)[A-Za-z0-9+_=-]{24,}/[redacted]/g;
    s/(?<![A-Za-z0-9+_=-])[A-Za-z]{24,}(?![A-Za-z0-9+_=-])/[redacted]/g;
    s/(?<![A-Za-z0-9+\/=])(?=[A-Za-z0-9+\/=]*\d)(?=[A-Za-z0-9+\/=]*[A-Z])(?=[A-Za-z0-9+\/=]*[a-z])[A-Za-z0-9+\/=]{40,}/[redacted]/g;
  '
}

# --- Log counts: JSON (Caddy जैसे) stdin से; सिर्फ़ total, host, status ---------
json_counts() {
  if command -v jq >/dev/null 2>&1; then
    jq -R -r --argjson since "$(($(date +%s) - 604800))" '
      fromjson? | select(type == "object")
      | select((if (.ts | type) == "number" then .ts else $since end) >= $since)
      | "\(.request.host // .host // "-")\t\((.status // .statusCode // 0) | tostring)"' 2>/dev/null |
      awk -F'\t' '{ t++; hh = $1; if (hh !~ /^[A-Za-z0-9.-]+$/ || length(hh) > 80) hh = "[invalid-host]"; h[hh]++; s[$2]++ }
        END { print "total " t + 0
              for (k in h) print "host " k " " h[k]
              for (k in s) print "status " k " " s[k] }' | sort | head -80
  else
    echo "jq नहीं मिला: समय-फ़िल्टर के बिना मोटी गिनती"
    grep -o '"status":[0-9]*' | sort | uniq -c
  fi
}

# --- Log counts: nginx/combined-जैसे format; सिर्फ़ total और status -------------
clf_counts() {
  awk '{ t++; if ($9 ~ /^[0-9][0-9][0-9]$/) s[$9]++ }
       END { print "total " t + 0; for (k in s) print "status " k " " s[k] }' | sort
}

inventory() {
  echo "B0 VPS inventory (read-only)"
  date -u '+generated_utc=%Y-%m-%dT%H:%M:%SZ' || true

  sec "OS / uptime / disk / memory"
  { grep -E '^(PRETTY_NAME|VERSION_ID)=' /etc/os-release; uname -sr; uptime; nproc; } 2>/dev/null || true
  df -hT -x tmpfs -x devtmpfs -x squashfs -x overlay 2>/dev/null || true
  free -h 2>/dev/null || true

  sec "docker ps -a (name, image, status, ports)"
  docker ps -a --format 'table {{.Names}}\t{{.Image}}\t{{.Status}}\t{{.Ports}}' 2>&1 | head -200 || true

  sec "docker compose ls"
  docker compose ls -a 2>&1 | head -50 || true

  sec "docker per-container env NAMES only (no values)"
  if command -v docker >/dev/null 2>&1; then
    docker ps -aq 2>/dev/null | while read -r cid; do
      [ -n "$cid" ] || continue
      echo "-- $(docker inspect --format '{{.Name}}' "$cid" 2>/dev/null)"
      docker inspect --format '{{range .Config.Env}}{{println .}}{{end}}' "$cid" 2>/dev/null |
        grep -E '^[A-Z_][A-Z0-9_]*=' | cut -d= -f1 | sort -u
    done
  fi || true

  sec "docker mounts (type source -> destination)"
  if command -v docker >/dev/null 2>&1; then
    docker ps -aq 2>/dev/null | while read -r cid; do
      [ -n "$cid" ] || continue
      echo "-- $(docker inspect --format '{{.Name}}' "$cid" 2>/dev/null)"
      docker inspect --format '{{range .Mounts}}{{.Type}} {{.Source}} -> {{.Destination}}{{println}}{{end}}' "$cid" 2>/dev/null
    done
  fi || true

  sec "docker disk usage summary and volume names (no -v: no container command lines)"
  docker system df 2>&1 | head -20 || true
  docker volume ls 2>&1 | head -100 || true

  sec "systemd running services"
  systemctl list-units --type=service --state=running --no-legend --no-pager --plain 2>/dev/null | awk '{print $1}' || true

  sec "systemd timers"
  systemctl list-timers --all --no-pager --plain 2>/dev/null | head -60 || true

  sec "crontab of all users (schedule + first word only; secret-like args removed)"
  {
    cut -d: -f1 /etc/passwd 2>/dev/null | while read -r u; do
      as_root crontab -l -u "$u" 2>/dev/null | sed "s/^/[$u] /"
    done
    for f in /etc/crontab /etc/cron.d/*; do
      [ -f "$f" ] && as_root cat "$f" 2>/dev/null | sed "s|^|[$f] |"
    done
  } |
    sed -E '/^\[[^]]*\][[:space:]]*(#|$)/d' |
    sed -E 's/((token|key|secret|passw(or)?d|pwd|auth|bearer|credential)[A-Za-z0-9_]*)[=: ]+[^ ]+/\1=[redacted]/Ig' |
    awk '{
      if ($2 ~ /^[A-Za-z_][A-Za-z0-9_]*=/) { split($2, a, "="); print $1, "ENV", a[1]; next }
      n = ($2 ~ /^@/) ? 3 : (($1 ~ /^\[\//) ? 8 : 7)
      line = $1
      for (i = 2; i <= n; i++) {
        f = $i
        if (i >= 3 && f ~ /=/) f = "[env-assign]"
        line = line " " f
      }
      print line
    }' | head -150 || true
  ls /etc/cron.hourly /etc/cron.daily /etc/cron.weekly /etc/cron.monthly 2>/dev/null || true

  sec "pm2 list"
  if command -v pm2 >/dev/null 2>&1; then
    for h in /home/*/.pm2 /root/.pm2; do
      [ -d "$h" ] || continue
      pm2_running "$h" || { echo "-- pm2 home $h: daemon not running (skipped, nothing started)"; continue; }
      u=$(stat -c '%U' "$h" 2>/dev/null)
      echo "-- pm2 of user $u"
      if [ "$u" = "$(id -un)" ]; then
        PM2_HOME="$h" pm2 list --no-color 2>&1 | head -60
      else
        run_as_user "$u" env "PATH=$PATH" "PM2_HOME=$h" pm2 list --no-color | head -60
      fi
    done
  fi || true

  sec "ss -tulpn (listening sockets)"
  as_root ss -tulpn 2>/dev/null || ss -tuln 2>/dev/null || true

  sec "nginx server_name domains only"
  as_root grep -rhoE 'server_name[[:space:]]+[^;]+' /etc/nginx 2>/dev/null | sort -u | safe_lines || true

  sec "caddy site addresses only"
  for f in /etc/caddy/Caddyfile $(find /opt /srv /home /root -maxdepth 4 -name 'Caddyfile*' -not -path '*/node_modules/*' 2>/dev/null); do
    [ -f "$f" ] || continue
    echo "-- $f"
    as_root grep -E '^[^[:space:]#}][^{]*\{[[:space:]]*$' "$f" 2>/dev/null | sed -E 's/[[:space:]]*\{[[:space:]]*$//' | safe_lines
  done || true

  sec "cloudflared ingress hostnames (no token)"
  for f in /etc/cloudflared/*.yml /etc/cloudflared/*.yaml /root/.cloudflared/*.yml /home/*/.cloudflared/*.yml; do
    [ -f "$f" ] || continue
    echo "-- $f"
    as_root grep -E '^[[:space:]-]*hostname:' "$f" 2>/dev/null | sed -E 's/^[[:space:]-]*hostname:[[:space:]]*//' | safe_lines
  done
  systemctl is-active cloudflared 2>/dev/null || true
  docker ps --format '{{.Names}}	{{.Image}}' 2>/dev/null | grep -i cloudflared || true

  sec "vault/backup paths: size and file count"
  for p in /var/nasven* /var/lib/nasven* /opt/nasven* /srv/nasven* /mnt/nasven* /var/backups /backup /backups; do
    [ -e "$p" ] || continue
    printf '%s  size=%s  files=%s\n' "$p" \
      "$(as_root du -sh "$p" 2>/dev/null | cut -f1)" \
      "$(as_root find "$p" -type f 2>/dev/null | wc -l)"
  done
  find /opt /srv /home /root /var -maxdepth 4 -type d \( -name 'storage_vault' -o -name 'vault' -o -name '*backup*' \) \
    -not -path '/var/lib/docker/*' -not -path '*/node_modules/*' -not -path '/proc/*' 2>/dev/null | head -40 |
    while read -r d; do
      printf '%s  size=%s  files=%s\n' "$d" \
        "$(as_root du -sh "$d" 2>/dev/null | cut -f1)" \
        "$(as_root find "$d" -type f 2>/dev/null | wc -l)"
    done || true

  sec "WireGuard interfaces (peer COUNT only)"
  if command -v wg >/dev/null 2>&1; then
    for i in $(as_root wg show interfaces 2>/dev/null); do
      echo "$i peers=$(as_root wg show "$i" peers 2>/dev/null | wc -l)"
    done
  else
    echo "wg not installed"
  fi
  ip -br link show type wireguard 2>/dev/null || true

  sec "livekit / coturn / asterisk presence"
  for t in livekit-server livekit coturn turnserver asterisk; do
    printf '%s: binary=%s service=%s\n' "$t" \
      "$(command -v "$t" >/dev/null 2>&1 && echo yes || echo no)" \
      "$(systemctl is-active "$t" 2>/dev/null || echo none)"
  done
  docker ps -a --format '{{.Names}}	{{.Image}}	{{.Status}}' 2>/dev/null | grep -Ei 'livekit|coturn|asterisk' || true

  sec "local Postgres running?"
  systemctl is-active postgresql 2>/dev/null || true
  pg_isready 2>&1 || true
  pgrep -x postgres >/dev/null 2>&1 && echo "postgres process: running" || echo "postgres process: none on host"
  docker ps --format '{{.Names}}	{{.Image}}	{{.Status}}' 2>/dev/null | grep -i postgres || true

  sec ".env files: permissions and key NAMES only"
  find /opt /srv /home /root /etc/nasven /var/nasven -maxdepth 5 -type f \( -name '.env' -o -name '.env.*' -o -name '*.env' \) \
    -not -path '*/node_modules/*' -not -path '*/.git/*' 2>/dev/null | head -60 |
    while read -r f; do
      echo "-- $(stat -c '%a %U:%G %n' "$f" 2>/dev/null)"
      as_root cat "$f" 2>/dev/null | grep -E '^[[:space:]]*(export[[:space:]]+)?[A-Z_][A-Z0-9_]*=' |
        sed -E 's/^[[:space:]]*(export[[:space:]]+)?//' | cut -d= -f1 | sort -u
    done || true

  sec "access-log counts, last 7 days (total / per host / per status only)"
  echo "-- caddy log files (JSON), mtime <= 7 days"
  if [ -d /var/log/caddy ]; then
    as_root find /var/log/caddy -type f -name '*.log*' -mtime -7 2>/dev/null |
      while read -r f; do as_root zcat -f "$f" 2>/dev/null; done | json_counts
  fi || true
  echo "-- docker logs of caddy/core containers (--since 168h)"
  if command -v docker >/dev/null 2>&1; then
    docker ps -a --format '{{.Names}}' 2>/dev/null | grep -Ei 'caddy|core' | while read -r n; do
      echo "-- container $n"
      docker logs --since 168h "$n" 2>&1 | json_counts
    done
  fi || true
  echo "-- nginx access logs (combined format; whole files with mtime <= 7 days, no host)"
  if [ -d /var/log/nginx ]; then
    as_root find /var/log/nginx -type f -name 'access.log*' -mtime -7 2>/dev/null |
      while read -r f; do as_root zcat -f "$f" 2>/dev/null; done | clf_counts
  fi || true

  echo
  echo "===== END ====="
}

# सब कुछ redaction से गुज़रता है। perl न हो तो कुछ नहीं छापते (fail closed)।
if ! command -v perl >/dev/null 2>&1; then
  echo "perl नहीं मिला: redaction संभव नहीं, इसलिए कुछ नहीं चलाया" >&2
  exit 1
fi
# Redaction के बाद: control characters हटाएँ और हर पंक्ति 400 अक्षर पर काटें।
inventory 2>&1 | redact | tr -d '\000-\010\013-\037\177' | cut -c1-400

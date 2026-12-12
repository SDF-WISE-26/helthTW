# Deployment

Setup and operation of the two HTW VMs. Why it is built this way is in decisions 0010 to 0012 in [`decisions/`](decisions/).

## Overview

```
GitHub: release published (rollback manually) → .github/workflows/deploy.yml
  ├─ ci      on GitHub's runners: vp run ready, gitleaks
  └─ deploy  on the ops-vm runner (label htw-ops):
             docker build → docker save | ssh prod deploy <sha> → health check from outside

ops-vm   user github-runner: runner service, Docker for building, SSH key only for deploy.sh
         folder /srv/monitoring: Beszel agent, only the prod-vm reaches it (see Monitoring)
prod-vm  user deploy, folder /srv/helthtw (compose.yml, deploy.sh, .env, backend.env, tls/):
         web (Caddy, HTTPS on 443, 80 redirects) → backend (Node) → postgres (volume), migrate runs before every start
         voice-worker (backend image, own process) → LiveKit, ElevenLabs, LLM, postgres, voice-check tests these
         folder /srv/monitoring: Dozzle for container logs, Beszel for VM trends, only through an SSH tunnel
```

- The runner connects to GitHub itself through the proxy. No VM is reachable from outside HTW, that is intended.
- A deploy takes about 1.5 minutes, of which around 25 s on the prod-vm. The site is down for a few seconds during it.
- Tested with Debian 13, Docker 29.9 and Compose 5.6. Both VMs have 4 CPUs, 7.8 GB RAM and 15 GB disk (until November 2026: 2 CPUs, 1.9 GB RAM).

## Values

Hostnames and networks are not in the repo because it is public. The commands below use placeholders instead:

| Placeholder                 | What                                                      | Where from                                     |
| --------------------------- | --------------------------------------------------------- | ---------------------------------------------- |
| `<admin>`                   | your own user with sudo on both VMs                       | HTW IT                                         |
| `<prod-host>`, `<ops-host>` | hostnames of the VMs                                      | HTW IT                                         |
| `<prod-ip>`, `<ops-ip>`     | IPv4 address of the VM                                    | `hostname -I` on the VM, first address         |
| `<proxy>`                   | HTW web proxy as `http://<host>:<port>`                   | `/etc/environment` on the VM                   |
| `<htw-nets>`                | networks from which HTW allows SSH, e.g. `{ a/16, b/16 }` | SSH rule in the `input` chain, see below       |
| `<proxy-net>`               | network of the proxy                                      | rule with `dport 3128` in the `OUTPUT` chain   |
| `<dns-nets>`                | networks of the DNS servers                               | rule with `udp dport 53` in the `OUTPUT` chain |
| `<cert>`, `<key>`           | files of the HTTPS certificate, `.pem` and `.key`         | from HTW in `/home/local` on the VM            |

The chains are in HTW's `/etc/nftables.conf` on each VM: `sudo cat /etc/nftables.conf`.

## Operations

### Deploy and rollback

- Only a release is deployed: Releases → Draft a new release. Under "Choose a tag", type the next version as a new tag, e.g. `v0.2.0` (scheme in decision 0012), target `main`, "Generate release notes", Publish release. The notes list the PRs since the last release with their title. In the terminal: `gh release create v0.2.0 --target main --generate-notes`.
- A pre-release does not deploy. If the release points to a commit that is not on `main`, the deploy aborts.
- Rollback: Actions → Deploy → Run workflow with a commit hash. The workflow starts that version without a build. It must be one of the last 5 that `status` shows.
- Without GitHub, on the prod-vm: `sudo -u deploy -H /srv/helthtw/deploy.sh rollback <sha>`.
- If a new version does not come up healthy, `deploy.sh` starts the previous one and the job turns red. If only the voice worker fails, only the worker goes back to its previous version. The app stays on the new one and the job stays green, its log and `status` show the worker's version.
- A rollback only restores the code, migrations stay. What that means for migrations is in [`workflow.md`](workflow.md).

### Inspecting

```bash
# ops-vm
sudo -iu github-runner ssh prod status           # running version, last 5, checksums of the installed files
systemctl status 'actions.runner.*' --no-pager   # runner service
sudo -iu github-runner docker system df          # build cache, the pipeline limits it to 5 GB

# prod-vm
sudo docker ps --format '{{.Names}}: {{.Status}}'
sudo docker logs --tail 100 helthtw-prod-backend-1
sudo docker logs --tail 100 helthtw-prod-voice-worker-1
sudo docker logs --tail 10 helthtw-prod-voice-check-1                       # voice, every 30 minutes
sudo docker exec helthtw-prod-voice-check-1 node dist/voice-check.mjs       # voice, right now
sudo docker exec -it helthtw-prod-postgres-1 psql -U helthtw -d helthtw
# if the site does not respond from outside: ask the backend from the web container, bypassing the network
sudo docker exec helthtw-prod-web-1 wget -qO- -T 5 http://backend:3000/api/alive_ping

# own machine in the VPN: the certificate the site serves
echo | openssl s_client -connect <prod-host>:443 -servername <prod-host> 2>/dev/null | openssl x509 -noout -issuer -dates
```

### compose.yml or deploy.sh changed

At the next release, the deploy aborts at "Installed files match the repo". Reinstall as in [prod-vm, step 3](#3-user-deploy-and-srvhelthtw), with the release tag as `<commit>`. Then re-run the job under Actions.

- Back up the old file first: `sudo cp -a /srv/helthtw/compose.yml /srv/helthtw/compose.yml.alt`. The automatic rollback always uses the installed `compose.yml`. If the new one is broken, it does not help, only the backup does.
- A rollback to older images runs with the new `compose.yml`. So it must fit them too.

### .env, backend.env and password

- `.env` only fills in placeholders in `compose.yml` (`POSTGRES_PASSWORD`). `backend.env` goes straight into the `migrate`, `backend`, `voice-worker` and `voice-check` containers, the other containers never see it.
- New backend setting (e.g. from `apps/backend/.env.example`): add a line to `backend.env`, then re-run the deploy. `compose.yml` stays unchanged. `DATABASE_URL` does not belong there, `compose.yml` builds it from the password.
- `POSTGRES_PASSWORD` only takes effect when the volume is first created. Whoever changes it later must first change it in Postgres (`ALTER USER helthtw PASSWORD '…'`), otherwise migrate and backend fail with "password authentication failed".
- After a change to `.env`, the next deploy recreates the Postgres container. The backend reconnects by itself afterwards.

### HTTPS certificate

- Caddy in the `web` container serves the site over HTTPS with HTW's certificate, port 80 only redirects. Certificate and key are in `/srv/helthtw/tls`, never in the repo.
- The certificate does not renew itself and nothing warns before it expires. Its expiry date is shown by the last command under [Inspecting](#inspecting). Install a new one as in [prod-vm, step 5](#5-https-certificate), then `sudo docker restart helthtw-prod-web-1`, because Caddy only reads the files at startup.
- If Caddy cannot read the files, `web` does not start and the site is down. `sudo docker logs helthtw-prod-web-1` shows why.

### Updates

- `unattended-upgrades` installs Debian security updates daily and reboots at 04:00 if needed. Containers and runner come back by themselves.
- Docker comes from Docker's own repository and is not updated automatically: run `sudo apt update && sudo apt upgrade` from time to time.
- The runner updates itself.

## prod-vm setup

All commands as `<admin>`. Keep a second SSH session open while working on the firewall.

### 1. Updates

```bash
apt-config dump | grep -i proxy   # HTW only sets Acquire::http::Proxy
echo 'Acquire::https::Proxy "<proxy>";' | sudo tee /etc/apt/apt.conf.d/95https-proxy
sudo apt update && sudo apt full-upgrade
sudo tee /etc/apt/apt.conf.d/52unattended-upgrades-local >/dev/null <<'EOF'
// Reboot when an update requires it (e.g. new kernel).
Unattended-Upgrade::Automatic-Reboot "true";
Unattended-Upgrade::Automatic-Reboot-Time "04:00";
EOF
apt-config dump | grep -E 'APT::Periodic::(Update-Package-Lists|Unattended-Upgrade) |Automatic-Reboot "'   # "1", "1", "true"
ls /var/run/reboot-required 2>/dev/null && sudo reboot
```

- The https proxy is needed because HTW only sets the one for http and Docker's repository uses https. apt does not see the variables from `/etc/environment` during automatic updates.
- `debconf: unable to initialize frontend: Dialog` only means the terminal was too small for dialog windows.

### 2. Docker

```bash
sudo apt install ca-certificates curl gnupg
sudo install -m 0755 -d /etc/apt/keyrings
curl -fsSL https://download.docker.com/linux/debian/gpg | sudo tee /etc/apt/keyrings/docker.asc >/dev/null
sudo chmod a+r /etc/apt/keyrings/docker.asc
gpg --show-keys /etc/apt/keyrings/docker.asc   # must be 9DC858229FC7DD38854AE2D88D81803C0EBFCD88
sudo tee /etc/apt/sources.list.d/docker.sources >/dev/null <<EOF
Types: deb
URIs: https://download.docker.com/linux/debian
Suites: $(. /etc/os-release && echo "$VERSION_CODENAME")
Components: stable
Architectures: $(dpkg --print-architecture)
Signed-By: /etc/apt/keyrings/docker.asc
EOF
sudo apt update
sudo apt install docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin

# The Docker daemon ignores the shell's proxy variables. Log rotation then applies to every container.
[ -e /etc/docker/daemon.json ] && echo "daemon.json already exists, stop here" || sudo tee /etc/docker/daemon.json >/dev/null <<'EOF'
{
  "proxies": {
    "http-proxy": "<proxy>",
    "https-proxy": "<proxy>",
    "no-proxy": "localhost,127.0.0.1"
  },
  "log-driver": "json-file",
  "log-opts": {
    "max-size": "10m",
    "max-file": "3"
  }
}
EOF
sudo dockerd --validate --config-file /etc/docker/daemon.json   # configuration OK
sudo systemctl restart docker
sudo docker pull postgres:17-alpine                             # tests the proxy
```

- `<admin>` is deliberately not added to the `docker` group, it is effectively root. Use `sudo docker` instead.
- `toomanyrequests` on pull is Docker Hub's limit for anonymous downloads. All of HTW shares the proxy's address, try again later.

### 3. User deploy and /srv/helthtw

```bash
# bash as shell: sshd starts the forced command through the login shell, with nologin every deploy fails
sudo adduser --disabled-password --comment "helthTW deploys" --shell /bin/bash deploy
sudo usermod -aG docker deploy

# Fetch deploy.sh and compose.yml from a reviewed commit and compare against checksums.
# Checksums on your own machine in the repo: git show <commit>:deploy/deploy.sh | shasum -a 256 (same for compose.yml)
sudo install -d -o root -g root -m 755 /srv/helthtw
cd /tmp
c=<commit>
curl -fsSLO "https://raw.githubusercontent.com/SDF-WISE-26/helthTW/$c/deploy/deploy.sh"
curl -fsSLO "https://raw.githubusercontent.com/SDF-WISE-26/helthTW/$c/deploy/compose.yml"
printf '%s  %s\n' <checksum-deploy.sh> deploy.sh <checksum-compose.yml> compose.yml | sha256sum -c \
  && sudo install -o root -g root -m 755 deploy.sh /srv/helthtw/deploy.sh \
  && sudo install -o root -g root -m 644 compose.yml /srv/helthtw/compose.yml
rm -f deploy.sh compose.yml
cd

# Create .env with the right permissions first, then fill it. Hex, because / + = would break the database URL.
sudo install -o root -g deploy -m 640 /dev/null /srv/helthtw/.env
printf 'POSTGRES_PASSWORD=%s\n' "$(openssl rand -hex 32)" | sudo tee /srv/helthtw/.env >/dev/null

# The backend's settings, same permissions. In the editor, add the LLM_* lines from apps/backend/.env.example
# with real values and HTTPS_PROXY=<proxy>, its only way to the LLM. sudoedit keeps the API key out of the shell history.
sudo install -o root -g deploy -m 640 /dev/null /srv/helthtw/backend.env
sudoedit /srv/helthtw/backend.env

ls -la /srv/helthtw   # deploy.sh root:root 755, compose.yml root:root 644, .env and backend.env root:deploy 640
sudo -u deploy -H /srv/helthtw/deploy.sh status
```

- Everything in `/srv/helthtw` belongs to root. `deploy` may read and execute the files, but not change them.
- Always start `deploy.sh` manually with `sudo -u deploy -H`, so the version list ends up in `deploy`'s home.

### 4. Firewall

HTW's `/etc/nftables.conf` contains `table inet firewall`. In it, `input` only allows SSH, ping and the Nessus scanner from the HTW network, `OUTPUT` only proxy, 80/443, DNS and NTP. `FORWARD` is set to `policy drop` without rules and thus blocks every container. The file also starts with `flush ruleset`, which deletes Docker's rules on every reload too.

```bash
sudo cp -a /etc/nftables.conf /etc/nftables.conf.orig
sudo cat /etc/nftables.conf > /tmp/nft.conf
sed -i 's/^flush ruleset$/table inet firewall\ndelete table inet firewall/' /tmp/nft.conf
sed -i 's/^# Flush existing rules$/# Only replace this table, Docker'\''s stay/' /tmp/nft.conf
# in this order: each line lands directly below the chain header
sed -i '/hook forward/a\        ip saddr <htw-nets> ct status dnat accept' /tmp/nft.conf
sed -i '/hook forward/a\        iifname "br-*" ip daddr <proxy-net> tcp dport 3128 accept' /tmp/nft.conf
sed -i '/hook forward/a\        iifname "br-*" oifname "br-*" accept' /tmp/nft.conf
sed -i '/hook forward/a\        ct state established,related accept' /tmp/nft.conf
sed -i '/hook forward/a\        # Docker: replies, containers among each other, the proxy (backend to the LLM), ports from the HTW network' /tmp/nft.conf
sed -i '/hook output/a\        ip daddr <ops-ip> tcp dport 45876 accept' /tmp/nft.conf
sed -i '/hook output/a\        # Beszel: the hub dials the ops-vm agent' /tmp/nft.conf
diff /etc/nftables.conf /tmp/nft.conf            # the start, 5 lines below hook forward, 2 below hook output
sudo nft -c -f /tmp/nft.conf && echo "syntax OK"

sudo cp /tmp/nft.conf /etc/nftables.conf
sudo systemctl reload nftables
sudo nft list tables                             # inet firewall and Docker's ip/ip6 nat/filter
```

Then log in via SSH a second time in a new terminal. If that does not work, revert from the open session:
`sudo cp -a /etc/nftables.conf.orig /etc/nftables.conf && sudo systemctl reload nftables && sudo systemctl restart docker`

- Ports 80 and 443 are only reachable from the HTW network. Which ports exist at all is defined by `compose.yml`.
- Containers reach nothing outside but the proxy. The backend uses it for the LLM (`HTTPS_PROXY` in `backend.env`). The only exception is LiveKit's media, see [step 6](#6-voice-worker).
- From now on, only reload nftables with `reload`, never with `restart` or `stop`. Stopping the service runs `nft flush ruleset`, after which Docker needs a `systemctl restart docker`.
- From the prod-vm itself, `localhost:80` and `:443` do not work, because HTW's `OUTPUT` blocks the path from host to container. Check inside the container instead, see [Inspecting](#inspecting).

### 5. HTTPS certificate

HTW puts two files in `/home/local`: `<cert>` (`.pem`, the VM's certificate followed by the chain) and `<key>` (`.key`). It is valid for 200 days.

```bash
# All certificates in the file, the VM's first. Never look at more than the first line of the key.
sudo openssl crl2pkcs7 -nocrl -certfile /home/local/<cert> | openssl pkcs7 -print_certs -noout
sudo openssl x509 -in /home/local/<cert> -noout -subject -dates -ext subjectAltName   # name: <prod-host>
# does the key match the certificate: both lines equal
sudo openssl x509 -in /home/local/<cert> -noout -pubkey | sha256sum
sudo openssl pkey -in /home/local/<key> -pubout | sha256sum
# HTW leaves the key readable for everyone
sudo chmod 600 /home/local/<key>

# Only root and nobody (65534), the user Caddy runs as in the container, can read the key.
sudo install -d -o root -g root -m 755 /srv/helthtw/tls
sudo install -o root -g root -m 644 /home/local/<cert> /srv/helthtw/tls/fullchain.pem
sudo install -o root -g 65534 -m 640 /home/local/<key> /srv/helthtw/tls/key.pem
openssl verify -untrusted /srv/helthtw/tls/fullchain.pem /srv/helthtw/tls/fullchain.pem   # OK: Debian and browsers trust it
ls -la /srv/helthtw/tls   # fullchain.pem root:root 644, key.pem root:nogroup 640
```

If the chain ever comes as a separate file, it goes after the certificate: `sudo cat <cert> <chain> | sudo install -o root -g root -m 644 /dev/stdin /srv/helthtw/tls/fullchain.pem`.

### 6. Voice worker

The worker only calls out, no port is opened to it. LiveKit's signaling, ElevenLabs and the LLM go through the proxy. WebRTC audio cannot, it needs a direct way to LiveKit Cloud. Without one, the worker is healthy but every call stays silent.

First check whether the HTW network lets the VM out at all. `<project>` is the subdomain from `LIVEKIT_URL`:

```bash
timeout 5 bash -c 'echo > /dev/tcp/<project>.turn.livekit.cloud/443' && echo "direct: open" || echo "direct: blocked"
```

If it is blocked, HTW IT has to allow the VM outgoing traffic to the networks and ports below. TCP 443 is the minimum, UDP gives better audio. The networks are LiveKit's [static IPs](https://docs.livekit.io/deploy/admin/regions/endpoints/#static-ips), the ports are from its [firewall page](https://docs.livekit.io/deploy/admin/firewall/). Then allow them for the containers:

```bash
sudo cp -a /etc/nftables.conf /etc/nftables.conf.before-voice
sudo cat /etc/nftables.conf > /tmp/nft.conf
livekit='{ 143.223.88.0/21, 161.115.160.0/19, 153.57.128.0/18 }'
sed -i "/hook forward/a\        iifname \"br-*\" ip daddr $livekit udp dport { 3478, 50000-60000 } accept" /tmp/nft.conf
sed -i "/hook forward/a\        iifname \"br-*\" ip daddr $livekit tcp dport { 443, 7881 } accept" /tmp/nft.conf
sed -i '/hook forward/a\        # Voice worker: WebRTC audio to LiveKit Cloud, it cannot use the proxy' /tmp/nft.conf
diff /etc/nftables.conf /tmp/nft.conf            # 3 lines below hook forward
sudo nft -c -f /tmp/nft.conf && echo "syntax OK"
sudo cp /tmp/nft.conf /etc/nftables.conf
sudo systemctl reload nftables
```

Add `LIVEKIT_URL`, `LIVEKIT_API_KEY`, `LIVEKIT_API_SECRET` and `ELEVENLABS_API_KEY` to `backend.env` (`sudoedit`), then deploy. Use a LiveKit project of its own: a worker on a dev machine with the same keys would take calls from production.

- Without these settings, the worker keeps restarting and voice answers 503, the rest of the app runs.
- The worker logs errors only, and `voice.log.ts` removes what was said from them, because everyone with access to Dozzle can read the logs.
- A deploy ends running calls.

The container `voice-check` tests every 30 minutes (`CHECK_INTERVAL` in `compose.yml`) what the worker needs and logs one line, also visible in Dozzle. It turns unhealthy when something fails, but nothing sends an alert. It uses no LLM tokens or ElevenLabs credits, so it does not notice when those run out. Run it by hand as under [Inspecting](#inspecting), locally with `vp run backend#check:voice`.

| Failed       | Look at                                            |
| ------------ | -------------------------------------------------- |
| `db`         | Postgres container, password                       |
| `llm`        | `LLM_*` in `backend.env`, the provider             |
| `stt`, `tts` | `ELEVENLABS_API_KEY` and its rights, `VOICE_TTS_*` |
| `livekit`    | `LIVEKIT_*` in `backend.env`, LiveKit's status     |
| only `audio` | firewall: the direct way to LiveKit, see above     |
| all but `db` | the proxy, `HTTPS_PROXY` in `backend.env`          |

## ops-vm setup

All commands as `<admin>`, except where `sudo -iu github-runner` is written.

### 1. Updates and swap

First [step 1 of the prod-vm](#1-updates). Plus 2 GB swap. It dates from when the VM had 1.9 GB RAM and is now only a reserve for builds:

```bash
findmnt -no FSTYPE /                   # ext4, then a swap file needs nothing special
sudo fallocate -l 2G /swapfile
sudo chmod 600 /swapfile               # swap can contain anything that was in memory
sudo mkswap /swapfile
sudo swapon /swapfile
echo '/swapfile none swap sw 0 0' | sudo tee -a /etc/fstab
sudo swapon --show                     # /swapfile 2G, also after a reboot
```

`swapon` is in `/usr/sbin` and missing from normal users' search path, so always use `sudo`.

### 2. Docker and firewall

Docker as in [step 2 of the prod-vm](#2-docker), with the same `daemon.json`. To test, `sudo docker pull debian:trixie-slim`, the build needs it anyway.

The ops-vm publishes no ports. Only the build containers (`docker build` runs every step on `docker0`) need something: the proxy and DNS, but no direct internet. Plus outgoing SSH, but only to the prod-vm, and the Beszel agent's port 45876, but only for the prod-vm.

```bash
sudo cp -a /etc/nftables.conf /etc/nftables.conf.orig
sudo cat /etc/nftables.conf > /tmp/nft.conf
sed -i 's/^flush ruleset$/table inet firewall\ndelete table inet firewall/' /tmp/nft.conf
sed -i 's/^# Flush existing rules$/# Only replace this table, Docker'\''s stay/' /tmp/nft.conf
# in this order: each line lands directly below the chain header
sed -i '/hook forward/a\        iifname "docker0" ip daddr <dns-nets> udp dport 53 accept' /tmp/nft.conf
sed -i '/hook forward/a\        iifname "docker0" ip daddr <proxy-net> tcp dport 3128 accept' /tmp/nft.conf
sed -i '/hook forward/a\        ct state established,related accept' /tmp/nft.conf
sed -i '/hook forward/a\        # Docker builds: replies, proxy and DNS in the HTW network, nothing else' /tmp/nft.conf
sed -i '/hook output/a\        ip daddr <prod-ip> tcp dport 22 accept' /tmp/nft.conf
sed -i '/hook output/a\        # Deploys: SSH only to the prod-vm' /tmp/nft.conf
sed -i '/hook input/a\        ip saddr <prod-ip> tcp dport 45876 accept' /tmp/nft.conf
sed -i '/hook input/a\        # Beszel: only the prod-vm hub reaches the agent' /tmp/nft.conf
diff /etc/nftables.conf /tmp/nft.conf            # the start, 4 lines below hook forward, 2 below hook output, 2 below hook input
sudo nft -c -f /tmp/nft.conf && echo "syntax OK"

sudo cp /tmp/nft.conf /etc/nftables.conf
sudo systemctl reload nftables
sudo nft list tables

# Tests: DNS, downloads through the proxy, no direct route, SSH to the prod-vm
sudo docker run --rm debian:trixie-slim getent hosts <proxy-host>
sudo docker run --rm -e http_proxy=<proxy> debian:trixie-slim sh -c 'apt-get update -qq && echo "proxy reachable"'
sudo docker run --rm debian:trixie-slim timeout 5 bash -c 'echo > /dev/tcp/deb.debian.org/80' && echo "direct: open" || echo "direct: blocked"
timeout 5 bash -c 'echo > /dev/tcp/<prod-host>/22' && echo "SSH: open" || echo "SSH: blocked"
```

Then log in a second time as with the prod-vm, recovery works the same way. Expected: the proxy's address, "proxy reachable", "direct: blocked", "SSH: open". `<proxy-host>` is the host from `<proxy>`.

### 3. User github-runner

Without password and without sudo. The `docker` group is effectively root on the ops-vm, which is fine because the VM does nothing else.

```bash
sudo adduser --disabled-password --comment "GitHub Actions runner" github-runner
sudo usermod -aG docker github-runner
sudo apt install git libicu76          # git for actions/checkout, the runner (.NET) needs ICU
ls -ld /home/github-runner             # drwx------, Debian 13 creates homes like this

# Proxy for builds: docker passes it as a build argument to RUN steps, it does not end up in the image
sudo -u github-runner mkdir -p -m 700 /home/github-runner/.docker
sudo -u github-runner tee /home/github-runner/.docker/config.json >/dev/null <<'EOF'
{
  "proxies": {
    "default": {
      "httpProxy": "<proxy>",
      "httpsProxy": "<proxy>",
      "noProxy": "localhost,127.0.0.1"
    }
  }
}
EOF
sudo -iu github-runner docker run --rm debian:trixie-slim sh -c 'env | grep -i proxy'   # 6 lines, without sudo
```

This gives a proxy on three levels: apt (step 1), the Docker daemon for pulls (`daemon.json`) and the builds (`config.json`).

### 4. SSH to the prod-vm

On the prod-vm, the key may only start `deploy.sh` and only from the ops-vm.

```bash
# ops-vm: key without passphrase, nobody types it during the job. Protected by the folder (700) and the limits on the prod-vm.
sudo -u github-runner mkdir -p -m 700 /home/github-runner/.ssh
sudo -u github-runner ssh-keygen -t ed25519 -N "" -C "github-runner@<ops-host> deploy" -f /home/github-runner/.ssh/id_ed25519_deploy
sudo cat /home/github-runner/.ssh/id_ed25519_deploy.pub   # public key, copy it for the prod-vm
ssh-keyscan -t ed25519 <prod-host> 2>/dev/null > /tmp/prod-hostkey
ssh-keygen -lf /tmp/prod-hostkey
```

```bash
# prod-vm: the fingerprint must match the one above exactly, otherwise stop
ssh-keygen -lf /etc/ssh/ssh_host_ed25519_key.pub
# authorized_keys belongs to root, so deploy cannot add its own keys
sudo install -d -o root -g root -m 755 /home/deploy/.ssh
key='<the .pub line from the ops-vm>'
printf 'restrict,from="<ops-ip>",command="/srv/helthtw/deploy.sh" %s\n' "$key" | sudo tee /home/deploy/.ssh/authorized_keys >/dev/null
sudo chmod 644 /home/deploy/.ssh/authorized_keys
```

```bash
# ops-vm: pin the host key and alias "prod", so the hostname is not in the workflow
sudo -u github-runner tee /home/github-runner/.ssh/known_hosts < /tmp/prod-hostkey >/dev/null
rm /tmp/prod-hostkey
sudo -u github-runner tee /home/github-runner/.ssh/config >/dev/null <<'EOF'
# The prod-vm. Its authorized_keys only lets this key start deploy.sh.
Host prod
  HostName <prod-host>
  User deploy
  IdentityFile ~/.ssh/id_ed25519_deploy
  IdentitiesOnly yes
  StrictHostKeyChecking yes
  BatchMode yes
  ConnectTimeout 10
EOF

sudo -iu github-runner ssh prod status         # version, list, checksums
sudo -iu github-runner ssh prod bash           # deploy: usage: ... (no shell)
sudo -iu github-runner ssh prod 'status; id'   # deploy: usage: ... (the ; is just text)
```

- `restrict` forbids shell, terminal and forwarding. `from=` only allows the key from the ops-vm. `command=` always starts `deploy.sh`, the caller's request only arrives as text in `SSH_ORIGINAL_COMMAND`.
- `BatchMode yes` makes SSH never prompt, otherwise a job waits forever. If the prod-vm's host key changes, `StrictHostKeyChecking yes` refuses the connection.

### 5. GitHub and runner

In GitHub under the repo's Settings:

- Actions → General → "Approval for running fork pull request workflows from contributors": **Require approval for all external contributors**. Otherwise a fork PR could start its own workflow on our runner.
- Environments → New environment **`production`**, "Deployment branches and tags": Selected, branch **`main`** (rollback) and tag **`v0.*.*`** (releases, see decision 0012), no reviewers.
- Do not create a variable for the URL: logs of public repos are public, variables appear in them in plain text. The URL is in the runner's `.env`.

Actions → Runners → New self-hosted runner → Linux x64 shows the download link, checksum and a token valid for one hour.

```bash
sudo -iu github-runner
export https_proxy=<proxy>             # sudo -i does not load /etc/environment
# the 4 commands from "Download" on the GitHub page: mkdir/cd actions-runner, curl, checksum (must say OK), tar
read -rsp "Token: " token; echo        # not visible, not in the history
./config.sh --unattended --url https://github.com/SDF-WISE-26/helthTW --token "$token" --name helthtw-ops --labels htw-ops
unset token
# config.sh already created .env, so append
cat >> .env <<'EOF'
http_proxy=<proxy>
https_proxy=<proxy>
no_proxy=localhost,127.0.0.1,.htw-berlin.de
PROD_URL=https://<prod-host>
EOF
exit

# as <admin>: svc.sh must run in the runner folder, which <admin> cannot enter
sudo bash -c 'cd /home/github-runner/actions-runner && ./svc.sh install github-runner && ./svc.sh start'
ps -o user=,comm= -C Runner.Listener   # github-runner, not root
```

In GitHub, the runner then shows as **Idle**, with the labels `self-hosted`, `Linux`, `X64` and `htw-ops`.

## First deploy and wrap-up

1. Create a release as under [Deploy and rollback](#deploy-and-rollback). Afterwards `https://<prod-host>` shows the site with a padlock, `http://` redirects there and `/api/alive_ping` responds.
2. Reboot both VMs with `sudo reboot`. Afterwards all containers are healthy, the runner is back on Idle and `sudo nft list tables` shows all five tables.

If only one VM is replaced, its address and keys change:

- New ops-vm: adjust `from=` in the prod-vm's `authorized_keys`, the prod-vm's Beszel `OUTPUT` rule and the system `ops-vm` in Beszel. In GitHub, remove the old runner under Actions → Runners.
- New prod-vm: adjust the ops-vm's `OUTPUT` rule, its Beszel `input` rule, `known_hosts`, `~/.ssh/config` and `PROD_URL` in the runner's `.env`. Then `sudo systemctl restart 'actions.runner.*'`.

## Monitoring

Runs apart from the app as the Compose project `helthtw-monitoring` in `/srv/monitoring`: on the prod-vm with [`deploy/monitoring/compose.yml`](../deploy/monitoring/compose.yml), on the ops-vm with [`compose.ops-vm.yml`](../deploy/monitoring/compose.ops-vm.yml). Why it is built this way is in [`decisions/2026-11-10-monitoring.md`](decisions/2026-11-10-monitoring.md).

- `dozzle` shows logs and resource use of all containers in the browser. It only streams what Docker keeps (3 × 10 MB per container, `daemon.json`) and stores nothing.
- `beszel` (the hub) keeps CPU, memory, disk and network of both VMs and of the prod-vm's containers for about 30 days, the older the coarser. Its data is in `/srv/monitoring/beszel_data`.
- `beszel-agent` measures one VM each. On the prod-vm the hub reaches it through a socket in `/srv/monitoring/beszel_socket`. On the ops-vm the hub dials port 45876 over SSH, which the firewall only opens for the prod-vm. The agent only accepts the hub's key and runs no commands.
- `socket-proxy` and `socket-proxy-beszel` are the only containers with the Docker socket. They only pass on reading requests: Dozzle gets what it needs to read logs, the Beszel agent only container lists and stats, no environment variables.
- `deploy.sh` and releases never touch it. Changes to the files are installed by hand as below.

### Opening the monitoring

The tools only listen on `127.0.0.1` of the prod-vm. Devs reach them through an SSH tunnel as the user `monitoring`, which can do nothing else ([Access for devs](#access-for-devs)). Dozzle has no login, Beszel logs everyone in as a read-only user. Once per machine:

1. Connect to the HTW VPN with OpenVPN, as in HTW's [guide](https://rz.htw-berlin.de/en/tutorials/vpn/). Not needed inside the HTW network, e.g. on eduroam, where OpenVPN does not connect.
2. Create a key with a passphrase and send only the `.pub` file to an admin, never the private key. Admins are the team members with their own sudo login on the prod-vm, ask in the team chat who that is. Also tell them the fingerprint in person or over a second channel, so they can check the key is yours:
   ```bash
   ssh-keygen -t ed25519 -f ~/.ssh/id_ed25519_helthtw_monitoring
   cat ~/.ssh/id_ed25519_helthtw_monitoring.pub      # send this line
   ssh-keygen -lf ~/.ssh/id_ed25519_helthtw_monitoring.pub   # fingerprint, SHA256:…
   ```
3. Once the admin has added it, add this to `~/.ssh/config` on your own machine:
   ```
   Host helthtw-logs
     HostName <prod-host>
     User monitoring
     IdentityFile ~/.ssh/id_ed25519_helthtw_monitoring
     IdentitiesOnly yes
     LocalForward 8888 127.0.0.1:8888
     LocalForward 8090 127.0.0.1:8090
     SessionType none
     ExitOnForwardFailure yes
   ```

Then, in the VPN, run `ssh helthtw-logs` and open Dozzle at http://localhost:8888 and Beszel at http://localhost:8090. The command prints nothing and keeps the tunnel open until Ctrl+C.

- `IdentitiesOnly` makes SSH offer only this key, not every key in your agent. `SessionType none` does what `-N` does: only the tunnel, no shell. With `ExitOnForwardFailure`, SSH stops with an error if a port is taken on your machine. Then use e.g. `LocalForward 18888 127.0.0.1:8888` and `localhost:18888`.
- `Permission denied (publickey)`: your key is not on the VM yet. `connect failed` in the SSH window: the tool is not running.
- Admins can also use their own login: `ssh -N -L 8888:127.0.0.1:8888 -L 8090:127.0.0.1:8090 <admin>@<prod-host>`.
- Requests to the site do not show up: Caddy has no access log and the backend only logs its start.

### Access for devs

The user `monitoring` has no password, no shell and no groups. Both the options on each key in its `authorized_keys` and `/etc/ssh/sshd_config.d/monitoring.conf` only allow local tunnels to `127.0.0.1:8888` and `127.0.0.1:8090`. Every key on the list can read all container logs, so only add team members and remove them when they leave.

Set up once, as `<admin>`, with a second SSH session open in case sshd no longer lets you in:

```bash
sudo adduser --disabled-password --comment "Tunnel to monitoring" --shell /usr/sbin/nologin monitoring
# authorized_keys belongs to root, so monitoring cannot add keys itself
sudo install -d -o root -g root -m 755 /home/monitoring/.ssh
sudo install -o root -g root -m 644 /dev/null /home/monitoring/.ssh/authorized_keys
sudo tee /etc/ssh/sshd_config.d/monitoring.conf >/dev/null <<'EOF'
# helthTW: this user may only forward to the monitoring tools on 127.0.0.1 (docs/deployment.md, "Monitoring").
Match User monitoring
	AuthenticationMethods publickey
	AllowTcpForwarding local
	PermitOpen 127.0.0.1:8888 127.0.0.1:8090
	AllowStreamLocalForwarding no
	AllowAgentForwarding no
	X11Forwarding no
	PermitTTY no
	PermitTunnel no
	ForceCommand /usr/sbin/nologin
EOF
sudo sshd -t
sudo sshd -T -C user=monitoring,host=test,addr=127.0.0.1 | grep -iE '^(allowtcpforwarding|permitopen|forcecommand)'   # local, 127.0.0.1:8888 127.0.0.1:8090, /usr/sbin/nologin
sudo sshd -T -C user=$USER,host=test,addr=127.0.0.1 | grep -iE '^(allowtcpforwarding|permitopen|forcecommand)'       # yes, any, none: your login is unchanged
sudo systemctl reload ssh
```

Undo: `sudo rm /etc/ssh/sshd_config.d/monitoring.conf && sudo systemctl reload ssh`. The rules are in their own file, so updates never ask about a changed `sshd_config`.

Add a dev with the `.pub` line they sent (never the private key), but only if its fingerprint matches the one they told you in person or over a second channel. Otherwise anyone could send a key in their name and read all logs. Replace the comment at the end of the line with their name, so the line can be found later. Names stay on the VM.

```bash
key='<the .pub line>'
printf '%s\n' "$key" | ssh-keygen -lf -   # must match the fingerprint the dev told you
printf 'restrict,port-forwarding,permitopen="127.0.0.1:8888",permitopen="127.0.0.1:8090" %s\n' "$key" | sudo tee -a /home/monitoring/.ssh/authorized_keys >/dev/null
```

- Remove a dev: delete their line with `sudo nano /home/monitoring/.ssh/authorized_keys`. Open tunnels stay until they close, `sudo pkill -u monitoring` ends all of them.
- Test from your own machine: `ssh monitoring@<prod-host>` answers "This account is currently not available", `ssh -W 127.0.0.1:22 monitoring@<prod-host>` "administratively prohibited".
- Another port needs a further `permitopen="127.0.0.1:<port>"` on every key line and the port in `PermitOpen` (separated by a space), then `sudo systemctl reload ssh`.

### Install and update

```bash
# own machine: checksums of the reviewed commit
git show <commit>:deploy/monitoring/compose.yml | shasum -a 256
git show <commit>:deploy/monitoring/compose.ops-vm.yml | shasum -a 256
```

```bash
# prod-vm
cd /tmp
curl -fsSL -o monitoring-compose.yml "https://raw.githubusercontent.com/SDF-WISE-26/helthTW/<commit>/deploy/monitoring/compose.yml"
echo '<checksum>  monitoring-compose.yml' | sha256sum -c
sudo install -d -o root -g root -m 755 /srv/monitoring
# nobody, the user of all containers
sudo install -d -o 65534 -g 65534 -m 700 /srv/monitoring/{socket,beszel_proxy_socket,beszel_data,beszel_socket,beszel_agent_data}
sudo install -o root -g root -m 644 monitoring-compose.yml /srv/monitoring/compose.yml
rm monitoring-compose.yml
cd
# group of the Docker socket, so the proxies can read it. BESZEL_KEY is filled in during the Beszel setup.
[ -e /srv/monitoring/.env ] || printf 'DOCKER_GID=%s\nBESZEL_KEY=\n' "$(getent group docker | cut -d: -f3)" | sudo tee /srv/monitoring/.env
sudo docker compose -f /srv/monitoring/compose.yml up -d --wait   # first install: only socket-proxy dozzle socket-proxy-beszel beszel, see Beszel setup
sudo docker compose -f /srv/monitoring/compose.yml ps             # all healthy
```

```bash
# ops-vm, only the agent. <key> is the hub's key from the Beszel setup.
cd /tmp
https_proxy=<proxy> curl -fsSL -o monitoring-compose.yml "https://raw.githubusercontent.com/SDF-WISE-26/helthTW/<commit>/deploy/monitoring/compose.ops-vm.yml"
echo '<checksum>  monitoring-compose.yml' | sha256sum -c
sudo install -d -o root -g root -m 755 /srv/monitoring
sudo install -d -o 65534 -g 65534 -m 700 /srv/monitoring/beszel_agent_data
sudo install -o root -g root -m 644 monitoring-compose.yml /srv/monitoring/compose.yml
rm monitoring-compose.yml
cd
[ -e /srv/monitoring/.env ] || printf "BESZEL_KEY='%s'\n" '<key>' | sudo tee /srv/monitoring/.env
sudo docker compose -f /srv/monitoring/compose.yml up -d --wait
```

- Images are pinned by digest. A newer version only comes with a change to the file.
- After a change, click through Dozzle (logs, stats, host page) and Beszel, then check whether a proxy refused anything. No output means nothing was blocked:
  `sudo docker logs helthtw-monitoring-socket-proxy-1 2>&1 | grep 'blocked request'`, the same for `socket-proxy-beszel-1`.
- Remove: `sudo docker compose -f /srv/monitoring/compose.yml down` on each VM. The app keeps running.

### Beszel setup

Once after the first install. The agent on the prod-vm only starts with the hub's key, which the hub creates on its first start.

1. Admin tunnel (`ssh -N -L 8090:127.0.0.1:8090 <admin>@<prod-host>`), open http://localhost:8090 and create the admin account right away. Any address works, Beszel sends no mail. Keep the password in a password manager.
2. Click Add System, copy the public key (`ssh-ed25519 …`) and close the dialog. On the prod-vm:
   ```bash
   read -r -p 'Hub key: ' key
   sudo sed -i "s|^BESZEL_KEY=.*|BESZEL_KEY='$key'|" /srv/monitoring/.env && unset key
   sudo docker compose -f /srv/monitoring/compose.yml up -d --wait
   ```
3. Add System `prod-vm` with host `/beszel_socket/beszel.sock`, the path inside the hub. Install the ops-vm as above with the same key, then Add System `ops-vm` with host `<ops-ip>` and port 45876. Both turn green within a minute.
4. On http://localhost:8090/_/ (admin login, if it fails see below) under Collections → users, create the record `viewer@monitoring.invalid` (set in `compose.yml`), any long password, role `readonly`, and tick `verified`. Without `verified` Beszel still shows the login form. From now on everyone gets in as this user, test it in a private window: both systems, no Add System.

- Admin work after that happens on `/_/`. Lost admin password: `read -rs pw` and `sudo docker exec helthtw-monitoring-beszel-1 /beszel superuser upsert <email> "$pw"`, then set the same password on the admin record in users.
- If `beszel_data` is lost, the hub creates a new key. Then put it into `.env` on both VMs and restart both agents.

## Pitfalls

- HTW's network drops requests from the VPN to exactly `/api/ping`, the request then hangs without a response. That is why the endpoint is called `/api/alive_ping`.
- The runner's proxy message ("Runner is running behind proxy server …") appears in every public log and cannot be hidden. The workflow hides the prod-vm's URL with `add-mask`.
- A release created by a workflow with `GITHUB_TOKEN` does not trigger a deploy. This is how GitHub prevents loops.
- Without the chain in `fullchain.pem`, some browsers still show the site, but `curl` in the deploy and many phones do not.
- A rollback to a version from before HTTPS turns red at "App answers", because it only speaks HTTP. The site then runs under `http://`.
- A truncated deploy log does not mean nothing happened. The reliable check is `sudo docker ps --format '{{.Names}}: {{.CreatedAt}}'` on the prod-vm.

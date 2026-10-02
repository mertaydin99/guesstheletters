# Running GuessLetters on your own server (VPS)

Everything runs on one server: the **website + API** (Next.js), a **separate MySQL database**, and **Caddy**, which
gets a free HTTPS certificate for your domain. Docker starts all three with one command (`docker-compose.yml`).

```
internet ──https──▶ Caddy (80/443) ──▶ app (Next.js, port 3000) ──▶ db (MySQL 8.4, only inside the server)
```

## Checklist

1. [ ] Test on your computer (localhost)
2. [ ] VPS rented, domain pointing at it
3. [ ] Docker installed on the VPS, project uploaded, `.env` filled in
4. [ ] `docker compose up -d --build`
5. [ ] Word lists built and loaded (`db:setup`)
6. [ ] Site works on `https://your-domain`; Android app's `site_url` changed to it

---

## 1. Test on your computer (localhost)

**With Docker (same as the server):**

1. Install **Docker Desktop** (https://www.docker.com/products/docker-desktop/) and start it.
2. In the project folder, copy `.env.example` to `.env` and set:
   - `DOMAIN=localhost`
   - `DB_PASSWORD` and `DB_ROOT_PASSWORD`: any passwords
   - `JWT_SECRET`: a long random string (the command is in the file)
3. In a terminal in the project folder:
   ```bash
   docker compose up -d --build
   docker compose run --rm app npm run db:setup
   ```
4. Open **http://localhost:3000**. (https://localhost also works, with a local certificate your browser warns about.)

The first `db:setup` creates the tables. Words are loaded once the lists are built (step 5). The Turkish and English
lists you already built are in `data/` and load right away.

**Without Docker** (`npm run dev`, changes show instantly): install MySQL 8 (or start only the database with
`docker compose up -d db`), put `DB_HOST=localhost` and the same user/password in `.env.local`, then
`npm install`, `npm.cmd run db:setup` and `npm.cmd run dev` (on Windows `npm.cmd`, elsewhere `npm`).

**Android emulator → your computer:** the app's debug build opens `http://10.0.2.2:3000`, which is your computer's
localhost as seen from the emulator (see ANDROID.md).

## 2. VPS and domain

1. Rent a VPS: **Ubuntu 24.04**, at least **2 GB RAM** (4 GB is comfortable while building the word lists),
   20+ GB disk, in a region near your players (e.g. Frankfurt or Istanbul). Hetzner, DigitalOcean, Contabo, Vultr …
   all work the same way.
2. At your domain registrar, add DNS records pointing at the VPS's IP address:
   - `A` record, name `@` → `YOUR.SERVER.IP`
   - `A` record, name `www` → `YOUR.SERVER.IP`

   It can take from a few minutes to a few hours until the domain reaches the server (`ping your-domain.com`).

## 3. Prepare the server

Log in (`ssh root@YOUR.SERVER.IP`), then:

```bash
# Docker
curl -fsSL https://get.docker.com | sh

# Firewall: only SSH and the website
ufw allow OpenSSH && ufw allow 80 && ufw allow 443 && ufw --force enable

# The project (from GitHub, or upload the folder with scp / WinSCP)
git clone https://github.com/YOUR-NAME/kelime-oyunu.git /opt/kelime
cd /opt/kelime
cp .env.example .env
nano .env
```

In `.env` set `DOMAIN=your-domain.com` (no https://, no www), strong `DB_PASSWORD` and `DB_ROOT_PASSWORD`,
a new `JWT_SECRET`, `CONTACT_EMAIL`, and `ADMIN_USERNAMES` = your own game username (you then see reported
messages and players at `https://your-domain.com/yonetim`; check it regularly). Use **new** passwords and secret, not the ones from the old TiDB/Vercel setup.

## 4. Start

```bash
docker compose up -d --build
docker compose ps            # db (healthy), app and caddy running
docker compose logs -f app   # the app's log (Ctrl+C to leave)
```

Caddy gets the HTTPS certificate by itself within a minute once the domain points at the server.

## 5. Word lists

The lists are built on the server (the downloads are large, a server's connection is fast) into the `data/` folder,
then loaded into MySQL:

```bash
docker compose run --rm app npm run words:build          # Turkish (TDK)                ~2 min
docker compose run --rm app npm run words:build:intl     # German, French, Spanish, Italian, English idioms
                                                         # (≈1.2 GB of downloads, 10-30 min in total)
docker compose run --rm app npm run db:setup             # load everything into MySQL
```

Each build prints how many words, idioms and proverbs it found. You can also build one language at a time
(`words:build:de`, `:fr`, `:es`, `:it`, `:en-phrases`). To look through what was picked, open
`data/de/answer-words.txt` etc. Add unwanted words to `data/de/blocklist.txt`, or whole phrases to
`data/de/phrase-blocklist.txt`, then build again and run `db:setup` again.

## 6. Check

- `https://your-domain.com` opens with a padlock, and you can register and play in every language.
- The top bar shows "… oyuncu online", and the menu has "Oyuncu bul".
- Change `site_url` in the Android app to `https://your-domain.com` (ANDROID.md).

## Updating the game later

```bash
cd /opt/kelime
git pull                                   # or upload the new files
docker compose up -d --build               # rebuilds and restarts the app (a few seconds offline)
docker compose run --rm app npm run db:setup   # when the release notes say so (new tables / words)
```

## Backups

The database lives in the Docker volume `mysql-data`. A daily dump:

```bash
mkdir -p /opt/backups
crontab -e
# add this line (every night at 03:30):
30 3 * * * cd /opt/kelime && docker compose exec -T db sh -c 'mysqldump -u root -p"$MYSQL_ROOT_PASSWORD" --single-transaction kelime' | gzip > /opt/backups/kelime-$(date +\%F).sql.gz && find /opt/backups -mtime +14 -delete
```

Restore: `gunzip -c backup.sql.gz | docker compose exec -T db sh -c 'mysql -u root -p"$MYSQL_ROOT_PASSWORD" kelime'`.
Copy the backups off the server now and then (or use your VPS provider's snapshots).

## Moving players and scores from TiDB (optional)

If you want to keep the accounts and scores from the old TiDB database:

```bash
# on your computer (MySQL client tools installed), with the old TiDB connection details
mysqldump -h OLD_HOST -P 4000 -u OLD_USER -p --ssl-mode=REQUIRED --single-transaction --no-tablespaces OLD_DATABASE_NAME > old.sql
# copy it to the server, then:
scp old.sql root@YOUR.SERVER.IP:/opt/kelime/
docker compose exec -T db sh -c 'mysql -u root -p"$MYSQL_ROOT_PASSWORD" kelime' < old.sql
docker compose run --rm app npm run db:setup   # adds the new tables and columns
```

Players keep their accounts, passwords and scores; everyone just logs in once more (sessions of the old site end).

## Troubleshooting

- **No padlock / certificate error:** the domain doesn't point at the server yet (`ping your-domain.com` must show
  the server's IP), or ports 80/443 are blocked. `docker compose logs caddy` says why.
- **"Kelime listesi yüklenmemiş" / "word list is not loaded":** run the word builds and `db:setup` (step 5).
- **A language's build fails while downloading:** run it again; downloads resume from the saved copy in
  `data/.cache`. If kaikki.org can't be reached from the server, download the file in a browser
  (https://kaikki.org/dictionary/rawdata.html → the language's edition, e.g. `de-extract.jsonl.gz`), upload it and
  run `docker compose run --rm app npm run words:build:de -- --dump-file=data/.cache/de-extract.jsonl.gz`.
- **Out of memory during a build:** use a 4 GB VPS for the build, or add swap:
  `fallocate -l 4G /swapfile && chmod 600 /swapfile && mkswap /swapfile && swapon /swapfile`.

## More players: PM2 cluster mode (optional)

One Node.js process uses one CPU core. `ecosystem.config.cjs` runs one copy of the site per core
(at most 4) on port 3000, so nginx needs no change. Each copy opens up to `DB_POOL_SIZE` (default 20)
database connections; 4 × 20 = 80 stays under MySQL's default limit of 151. The 5-minute cleanup runs
in only one copy at a time (a MySQL lock).

    npm install -g pm2
    # stop the site in aaPanel → Website → Node project → Stop, and turn off its auto-start,
    # so it doesn't take port 3000 again
    cd /www/wwwroot/kelime
    pm2 start ecosystem.config.cjs
    pm2 save
    pm2 startup        # run the command it prints, so the site starts again after a reboot

Updating later: unzip, `npm install`, `npm run db:setup`, `npm run build`, then `pm2 reload guessletters`
(copies restart one by one, the site stays up). Logs: `pm2 logs guessletters`. Status: `pm2 status`.
Back to aaPanel's runner: `pm2 delete guessletters && pm2 save`, then Start the project in aaPanel.

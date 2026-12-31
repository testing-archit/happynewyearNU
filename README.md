# Happy New Year

New Year pages that sit beside a private app for a while: twelve lanterns, 32 small games and rituals, and 14 games for two people.

- **`server.ts`**: a small Node 24 server with no packages. It asks the app who is signed in (`/api/me`), so there is no second sign-in. Rooms for two phones live in memory only.
- **`pages/lanterns.html`**: the lanterns, and the games inside them. Only the app's owner sees it, at `/api/2027`.
- **`pages/together.html`**: games for two, on one phone or on two with a four-letter code, at `/api/2027/together`. Admins only.
- **`private/words.json`**: the name and the twelve messages. **It is never committed.** Copy `words.example.json` there to start.

The address starts with `/api/` because the app's offline worker leaves those paths alone. Under any other path it would keep these pages as the app's home page.

## Run and test
`npm ci`, then `npm test` (needs Chrome) and `npm run check`. Pictures of every game go to `shots/`.

## Put it live, connect it, and take it away
```sh
deploy/release.sh        # sends the files and starts the site
deploy/connect.sh on     # the app's address serves it, and the lantern button leads here
deploy/connect.sh off    # back to how it was
```
`connect.sh` adds a few marked lines to the shared Caddy file on the server. If that file is ever sent again from the app's repo, run `connect.sh on` once more. To remove the site for good, switch it off, then on the server run `docker compose down` in `/srv/newyear`.

## What is kept, and taking it down

Everything people make here sits in `/srv/newyear/data` on the server: `saved.json` (hers), `shared.json` (lists for two), `rooms.json` (open games) and `voice/` (a line a month). The first change of each day keeps a copy of the day before, for 14 days, on the same server.

`deploy/connect.sh off` takes the pages off her site and keeps all of it. `deploy/connect.sh on` brings them back as they were.

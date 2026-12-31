# New Year site

Twelve lanterns, about sixty small games, and games for two on one phone or two. It lives inside a private app for as long as it's switched on, and only asks that app who is signed in.

Next.js 16 and React, with a Postgres of its own. Both run in Docker.

| Where | What |
|---|---|
| `app/api/2027` | The two pages and every address. All of it is under `/api/2027`, so the app's offline copy leaves it alone |
| `lib` | The database, rooms for two phones, and what is saved |
| `games` | The games. They draw on the page and on canvas themselves, and load in the browser once React has drawn the scene |
| `styles` | One file for each page, and what they share |
| `private` | The words and the film made for her (`words.json`, `midnight.json`, `film.mp4`). Never in git and never in the image |
| `deploy` | What runs on the server, releasing, and switching it on and off |

## Working on it

    npm install
    cp words.example.json private/words.json
    docker compose up --build        # the site and its database, with the app on port 4170
    npm run build && npm test        # needs Docker for the test database, and Chrome

## Releasing

    deploy/release.sh       # builds, tests, sends the image; goes back by itself if the new one isn't healthy
    deploy/connect.sh on    # shows it on the app's address
    deploy/connect.sh off   # takes it off again and keeps everything people made

## What is kept

Postgres, in `/srv/newyear/db` on the server. Her own things keep how each day began for two weeks, removed list lines stay out of sight, and each month's recording keeps the one before it. Every release also saves a full copy in `/srv/newyear/dumps`, and the last ten stay. All of this is on the same machine.

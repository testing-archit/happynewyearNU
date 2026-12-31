#!/bin/sh
# A throwaway Postgres for the tests, kept in memory only.
docker start newyear-test-db >/dev/null 2>&1 || docker run -d --name newyear-test-db -e POSTGRES_PASSWORD=test -p 127.0.0.1:55432:5432 --tmpfs /var/lib/postgresql postgres:19-alpine >/dev/null
for i in $(seq 1 40); do docker exec newyear-test-db pg_isready -q -h 127.0.0.1 -U postgres && exit 0; sleep .5; done; echo "The test database did not start."; exit 1

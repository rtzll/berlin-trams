default:
    @just --list

setup:
    npm ci

run:
    npm run dev

build:
    npm run build

fmt:
    npm run format -- --write

lint:
    npm run lint

test:
    npm test

check:
    npm run check

stress seed="42":
    PBT_SEED={{quote(seed)}} PBT_MAX_RUNS=10000 npm run simulate

dry-run: build
    npm run deploy -- --dry-run

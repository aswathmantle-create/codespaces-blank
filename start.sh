#!/usr/bin/env sh
set -eu

rm -rf .cache node_modules/.cache public/.cache .vite dist build
exec npm start

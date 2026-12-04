#!/usr/bin/env bash
set -euo pipefail
exec bash "$(dirname "$0")/dev-server.sh" stop

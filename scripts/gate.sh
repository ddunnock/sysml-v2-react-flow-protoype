#!/usr/bin/env bash
# SPDX-License-Identifier: MIT
# Copyright (c) 2026 David Dunnock <dunnoda@gmail.com>
set -euo pipefail
cd "$(dirname "$0")/.."
pnpm install --frozen-lockfile --ignore-scripts
pnpm run check

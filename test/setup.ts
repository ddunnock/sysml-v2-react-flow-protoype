// SPDX-License-Identifier: MIT
// Copyright (c) 2026 David Dunnock <dunnoda@gmail.com>
/** Blocks network fetches in every test environment under STD-004-TS §11. */

globalThis.fetch = () => {
  throw new Error("Tests cannot use the network");
};

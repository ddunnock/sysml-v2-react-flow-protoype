// SPDX-License-Identifier: MIT
// Copyright (c) 2026 David Dunnock <dunnoda@gmail.com>
/** Vite embeds the stylesheet in the portable component at library build time. */
declare module "*.css?raw" {
  const content: string;
  export default content;
}

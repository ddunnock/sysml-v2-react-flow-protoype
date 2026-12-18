// SPDX-License-Identifier: MIT
// Copyright (c) 2026 David Dunnock <dunnoda@gmail.com>
/** Allows stylesheet side effects in the browser entry point. */

declare module "*.css";
declare module "*?url" {
  const url: string;
  export default url;
}

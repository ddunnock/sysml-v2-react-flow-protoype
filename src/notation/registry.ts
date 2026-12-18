// SPDX-License-Identifier: MIT
// Copyright (c) 2026 David Dunnock <dunnoda@gmail.com>
/** Keeps renderer identities stable across React Flow updates. */

import { Connector } from "./Connector.tsx";
import { Control } from "./Control.tsx";
import { ElementBox } from "./ElementBox.tsx";
import { Package } from "./Package.tsx";

export const nodeTypes = { control: Control, elementBox: ElementBox, package: Package } as const;
export const edgeTypes = { connector: Connector } as const;

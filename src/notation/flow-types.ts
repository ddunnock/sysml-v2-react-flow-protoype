// SPDX-License-Identifier: MIT
// Copyright (c) 2026 David Dunnock <dunnoda@gmail.com>
/** Binds presentation records to the React Flow registry keys. */

import type { Edge, Node } from "@xyflow/react";

import type { ControlSpec } from "#/model/behavior.ts";
import type { ElementView } from "#/model/interaction.ts";
import type { ElementBoxSpec, PackageSpec, ConnectorSpec } from "#/model/notation.ts";

/** React Flow node registered as elementBox. */
export type ElementBoxNode = Node<ElementBoxSpec & Readonly<{ view?: ElementView }>, "elementBox">;

/** A package can be a React Flow parent. */
export type PackageNode = Node<PackageSpec, "package">;

/** Action and state control symbol with cardinal handles. */
export type ControlNode = Node<ControlSpec, "control">;

/** The node union accepted by the standalone registry. */
export type NotationNode = ElementBoxNode | PackageNode | ControlNode;

/** Connects two named handles using the connector renderer. */
export type ConnectorEdge = Edge<ConnectorSpec, "connector">;

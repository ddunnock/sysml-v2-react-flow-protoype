// SPDX-License-Identifier: MIT
// Copyright (c) 2026 David Dunnock <dunnoda@gmail.com>
/** Host services scoped to one React Flow canvas. */

import type { Connection } from "@xyflow/react";
import { createContext, useContext } from "react";

import type { ConnectorLayout } from "#/model/connector-layout.ts";
import type { Navigate, FoldRequest } from "#/model/interaction.ts";
import type { Measure } from "#/model/measure.ts";

/** Omit either action for a read-only host. */
export type DiagramServices = Readonly<{
  measure: Measure;
  /** Reduce detail for unselected items while retaining their measured geometry. */
  overview?: boolean;
  connectionIssue?: (connection: Connection) => string | undefined;
  onNavigate?: Navigate;
  connectors?: ReadonlyMap<string, ConnectorLayout>;
  onLabelMove?: (request: Readonly<{ id: string; labelAt: number }>) => void;
  onFold?: (request: FoldRequest) => void;
}>;
export const DiagramContext = createContext<DiagramServices | null>(null);

/** Require explicit measurement so the adapter and the host agree on sizes. */
export function useDiagram(): DiagramServices {
  const services = useContext(DiagramContext);
  if (!services) {
    throw new Error("Supply DiagramContext with a text measurement service");
  }
  return services;
}

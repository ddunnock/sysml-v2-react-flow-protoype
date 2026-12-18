// SPDX-License-Identifier: MIT
// Copyright (c) 2026 David Dunnock <dunnoda@gmail.com>
/** Match edge gaps to measured port baselines in parent-relative coordinates. */

import { expect, it } from "vite-plus/test";

import { layoutElement } from "#/model/measure.ts";

import { handleId } from "./anchors.ts";
import type { NotationNode, ConnectorEdge } from "./flow-types.ts";
import { layoutFlowConnectors } from "./routing.ts";

const measure = (text: string): number => text.length * 6;
it("uses parent origins and breaks a vertical signal around its source and target port names", () => {
  const source = {
    keyword: "part",
    name: "A",
    ports: [{ id: "output", side: "S", name: "output" }],
  } as const;
  const target = {
    keyword: "part",
    name: "B",
    ports: [{ id: "input", side: "N", name: "input" }],
  } as const;
  const nodes: NotationNode[] = [
    {
      id: "frame",
      type: "package",
      data: { name: "Frame", frame: true, minWidth: 500, minHeight: 500 },
      position: { x: 70, y: 100 },
    },
    { id: "a", parentId: "frame", type: "elementBox", data: source, position: { x: 100, y: 60 } },
    { id: "b", parentId: "frame", type: "elementBox", data: target, position: { x: 100, y: 300 } },
  ];
  const edge: ConnectorEdge = {
    id: "signal",
    type: "connector",
    source: "a",
    target: "b",
    sourceHandle: handleId({ port: "output" }, "source"),
    targetHandle: handleId({ port: "input" }, "target"),
    data: { kind: "connect" },
  };
  const signal = layoutFlowConnectors(nodes, [edge], { measure }).get(edge.id);
  const { width, height } = layoutElement(source, measure);
  const x = 170 + width / 2;
  expect(signal?.source).toEqual({ x, y: 160 + height + 9 });
  expect(signal?.path).toBe("M " + x + "," + (160 + height + 30) + " L " + x + ",368");
  expect(layoutFlowConnectors(nodes, [{ ...edge, hidden: true }], { measure }).size).toBe(0);
});

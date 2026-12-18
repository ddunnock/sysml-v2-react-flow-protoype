// SPDX-License-Identifier: MIT
// Copyright (c) 2026 David Dunnock <dunnoda@gmail.com>
/** Verify the supported graphical forms through the package entry points. */

import assert from "node:assert/strict";

import { layoutConnector } from "sysml-v2-react-flow-prototype/connectors";
import { layoutElement } from "sysml-v2-react-flow-prototype/layout";
import { connectorKinds, modelRef } from "sysml-v2-react-flow-prototype/model";
import {
  sysmlElement,
  checkRelationship,
  checkElement,
  elementClauses,
  relationshipRules,
} from "sysml-v2-react-flow-prototype/sysml";
import { test, expect } from "vite-plus/test";

import { catalogFixture, propulsionFixture, sysmlFixture } from "#/demo/fixtures.ts";

const measure = (text: string): number => text.length * 7;
const motor = { keyword: "part", name: "motor" };
const limit = { keyword: "requirement", name: "limit" };

test("each supported keyword maps to a measured usage and definition", () => {
  expect(Object.keys(elementClauses)).toHaveLength(23);
  for (const [keyword, clause] of Object.entries(elementClauses)) {
    for (const kind of ["definition", "usage"] as const) {
      const spec = { keyword: keyword + (kind === "definition" ? " def" : ""), name: "Example" };
      expect(checkElement(spec)).toEqual({ clause, findings: [] });
      expect(layoutElement(spec, measure)).toMatchObject({
        kind,
        keyword: { text: "«" + spec.keyword + "»" },
      });
    }
  }
});
test("a reference frame and a navigation identity are independent", () => {
  const usage = sysmlElement({
    kind: "usage",
    type: "part",
    reference: true,
    inherited: true,
    shortName: "M",
    name: "motor",
    definedBy: "Drive::Motor",
    multiplicity: { lower: 0, upper: "*" },
    aliases: ["drive", "unit"],
  });
  expect(usage.name).toBe("^<M> motor : Drive::Motor [0..*] «alias» drive, unit");
  expect(layoutElement(usage, measure).reference).toBe(true);
  expect(layoutElement({ ...motor, ref: modelRef("motor") }, measure).reference).toBeFalsy();
  expect(
    sysmlElement({ type: "part", kind: "definition", modifier: "abstract", name: "Motor" }).keyword,
  ).toBe("abstract part def");
});
test("the declaration builder rejects empty names and invalid cardinalities", () => {
  const base = { kind: "usage", type: "item", name: "wheel" } as const;
  for (const multiplicity of [-1, 0.5, Infinity, { lower: 2, upper: 1 }]) {
    expect(() => sysmlElement({ ...base, multiplicity })).toThrow(RangeError);
  }
  expect(() => sysmlElement({ ...base, name: "  " })).toThrow(/identifier/);
  expect(sysmlElement({ ...base, multiplicity: 0 }).name).toBe("wheel [0]");
});
test("inconsistent and unchecked forms give distinct findings", () => {
  expect(
    checkElement({ ...motor, kind: "definition", reference: true }).findings.map((f) => f.code),
  ).toEqual(["kind", "reference"]);
  expect(checkElement({ ...motor, keyword: "custom" }).clause).toBeNull();
  expect(checkRelationship({ kind: "association" }, motor, limit).clause).toBeNull();
  expect(
    checkRelationship({ kind: "verify", label: "OK" }, motor, {
      ...limit,
      keyword: "requirement def",
    }).findings.map((f) => f.code),
  ).toEqual(["source", "target", "caption"]);
  expect(
    checkRelationship({ kind: "definedBy" }, { ...motor, keyword: "part def" }, motor).findings.map(
      (f) => f.code,
    ),
  ).toEqual(["source", "target"]);
});
test("the notation caption controls measurement, clearance and tooltip", () => {
  const layout = layoutConnector(
    {
      source: { x: 0, y: 0 },
      target: { x: 200, y: 0 },
      sourcePosition: "right",
      targetPosition: "left",
      data: { kind: "satisfy", label: "wrong" },
    },
    measure,
  );
  expect(layout.label).toBe("«satisfy»");
  expect(layout.labelWidth).toBe(measure("«satisfy»"));
  expect(layout.tooltip).toContain("«satisfy»");
  expect(layout.tooltip).not.toContain("wrong");
  expect(layout.points?.at(-1)).toEqual({ x: 189, y: 0 });
});
test("the examples exercise all checked productions with compatible endpoints", () => {
  const covered = new Set<string>();
  for (const { nodes, edges } of [sysmlFixture(), catalogFixture(), propulsionFixture(measure)]) {
    for (const edge of edges) {
      const source = nodes.find((n) => n.id === edge.source);
      const target = nodes.find((n) => n.id === edge.target);
      assert.ok(edge.data && source?.type === "elementBox" && target?.type === "elementBox");
      const result = checkRelationship(edge.data, source.data, target.data);
      if (result.clause) {
        expect(result.findings, edge.id).toEqual([]);
        covered.add(edge.data.kind);
      }
    }
  }
  expect(covered.size).toBe(19);
  expect(connectorKinds.filter((kind) => !relationshipRules[kind])).toEqual([
    "association",
    "variation",
    "timeslice",
  ]);
});

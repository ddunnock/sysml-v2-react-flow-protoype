// SPDX-License-Identifier: MIT
// Copyright (c) 2026 David Dunnock <dunnoda@gmail.com>
/** Exercise the same package subpaths that an application imports. */

import { createRequire } from "node:module";

import type { Attachment } from "sysml-v2-react-flow-prototype/attachments";
import type { ConnectorLayout } from "sysml-v2-react-flow-prototype/connectors";
import { nodeTypes, edgeTypes } from "sysml-v2-react-flow-prototype/flow";
import type { DiagramServices } from "sysml-v2-react-flow-prototype/flow/context";
import { handleId } from "sysml-v2-react-flow-prototype/flow/handles";
import type { ElementBoxNode } from "sysml-v2-react-flow-prototype/flow/types";
import type { FoldRequest, ViewElementId } from "sysml-v2-react-flow-prototype/interactions";
import type { ElementBoxLayout, PackageLayout } from "sysml-v2-react-flow-prototype/layout/types";
import type { ModelRef, ElementBoxSpec } from "sysml-v2-react-flow-prototype/model";
import type { ConnectorSvgProps } from "sysml-v2-react-flow-prototype/svg/connector";
import type { ElementBoxSvgProps } from "sysml-v2-react-flow-prototype/svg/element-box";
import type { PackageSvgProps } from "sysml-v2-react-flow-prototype/svg/package";
import { expect, expectTypeOf, it } from "vite-plus/test";

it("accepts measured records in the corresponding standalone SVG components", () => {
  expectTypeOf<ElementBoxSvgProps["layout"]>().toEqualTypeOf<ElementBoxLayout>();
  expectTypeOf<PackageSvgProps["layout"]>().toEqualTypeOf<PackageLayout>();
  expectTypeOf<ConnectorSvgProps["layout"]>().toEqualTypeOf<ConnectorLayout>();
  expectTypeOf<ElementBoxNode["data"]>().toExtend<ElementBoxSpec>();
  expectTypeOf<NonNullable<DiagramServices["onFold"]>>().toEqualTypeOf<
    (request: FoldRequest) => void
  >();
  expectTypeOf<ViewElementId>().not.toExtend<ModelRef>();
  expectTypeOf<string>().not.toExtend<ModelRef>();
  expectTypeOf<{ side: "E"; port: "E" }>().not.toExtend<Attachment>();
});

it("preserves the registration keys and stored handle identities", () => {
  expect(Object.keys(nodeTypes).toSorted()).toEqual(["control", "elementBox", "package"]);
  expect(Object.keys(edgeTypes)).toEqual(["connector"]);
  expect(handleId({ side: "E" }, "source")).toBe("side:E:source");
  expect(handleId({ port: "E" }, "target")).toBe("port:E:target");
});

it("exports the stylesheet and keeps source paths private", () => {
  const resolve = createRequire(import.meta.url).resolve;
  expect(resolve("sysml-v2-react-flow-prototype/styles.css")).toMatch(/notation\.css$/);
  expect(() => resolve("sysml-v2-react-flow-prototype/src/model/notation.ts")).toThrow(
    expect.objectContaining({ code: "ERR_PACKAGE_PATH_NOT_EXPORTED" }),
  );
});

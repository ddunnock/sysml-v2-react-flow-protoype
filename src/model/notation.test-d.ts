// SPDX-License-Identifier: MIT
// Copyright (c) 2026 David Dunnock <dunnoda@gmail.com>
/** Checks the compile-time identity and relationship boundaries. */

import type { Attachment } from "./anchors.ts";
import type { BehaviorConnector, ControlSpec } from "./behavior.ts";
import type { ViewElementId } from "./interaction.ts";
import type { ConnectorKind, ModelRef } from "./notation.ts";
import type { SysmlElement } from "./sysml.ts";

// @ts-expect-error Display names must pass through modelRef before navigation.
const invalidRef: ModelRef = "motor";
// @ts-expect-error Unregistered connector kinds must fail compilation.
const invalidKind: ConnectorKind = "invented";
void invalidRef;
void invalidKind;

declare const identity: ModelRef;
// @ts-expect-error A semantic reference cannot identify a particular view occurrence.
const invalidViewId: ViewElementId = identity;
void invalidViewId;
// @ts-expect-error An endpoint must identify one attachment.
const invalidAttachment: Attachment = { side: "N", port: "N" };
void invalidAttachment;

// @ts-expect-error Definitions cannot declare a usage multiplicity.
const invalidDefinition: SysmlElement = {
  kind: "definition",
  type: "part",
  name: "Motor",
  multiplicity: 2,
};
// @ts-expect-error Dashed reference frames are not available on port boxes.
const invalidFrame: SysmlElement = { kind: "usage", type: "port", name: "inlet", reference: true };
void invalidDefinition;
void invalidFrame;

// @ts-expect-error A typed flow needs a payload.
const missingPayload: BehaviorConnector = { kind: "flow" };
// @ts-expect-error A triggered transition needs an effect.
const missingEffect: BehaviorConnector = { kind: "transition", trigger: "PlugIn" };
// @ts-expect-error Only fork and join bars have an orientation.
const invalidBar: ControlSpec = { control: "start", orientation: "horizontal" };
void missingPayload;
void missingEffect;
void invalidBar;

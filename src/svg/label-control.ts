// SPDX-License-Identifier: MIT
// Copyright (c) 2026 David Dunnock <dunnoda@gmail.com>
/** Controlled SVG label slider. The inverse screen transform includes pan and zoom. */

import { useRef, type PointerEvent, type SVGProps } from "react";

import type { ConnectorLayout } from "#/model/connector-layout.ts";
import type { Point } from "#/model/notation.ts";
import { projectLabel } from "#/model/routing.ts";

function localPointer(event: PointerEvent<SVGTextElement>): Point | undefined {
  const matrix = event.currentTarget.getScreenCTM();
  return matrix
    ? new DOMPoint(event.clientX, event.clientY).matrixTransform(matrix.inverse())
    : undefined;
}

/** Keep static labels passive when no host action is supplied. */
export function useLabelControl(
  layout: ConnectorLayout,
  onMove: ((at: number) => void) | undefined,
): SVGProps<SVGTextElement> | undefined {
  const grab = useRef<Point>({ x: 0, y: 0 });
  const { points, plan, label } = layout;
  if (!points?.length || !plan || !onMove) {
    return undefined;
  }
  const at = layout.data?.labelAt ?? plan.at;
  return {
    role: "slider",
    tabIndex: 0,
    className: "connector-label nodrag nopan",
    "aria-label": "Position of " + label,
    "aria-valuemin": 0,
    "aria-valuemax": 100,
    "aria-valuetext": Math.round(at * 100) + "% along connector",
    "aria-valuenow": Math.round(at * 100),
    onPointerDown(event) {
      if (event.button !== 0 || !event.isPrimary || event.ctrlKey || event.metaKey) {
        return;
      }
      const pointer = localPointer(event);
      if (!pointer) {
        return;
      }
      grab.current = { x: pointer.x - plan.point.x, y: pointer.y - plan.point.y };
      event.stopPropagation();
      event.currentTarget.setPointerCapture(event.pointerId);
    },
    onPointerMove(event) {
      const text = event.currentTarget;
      if (!text.hasPointerCapture(event.pointerId)) {
        return;
      }
      const pointer = localPointer(event);
      if (pointer) {
        onMove(
          projectLabel(points, { x: pointer.x - grab.current.x, y: pointer.y - grab.current.y }),
        );
      }
    },
    onPointerUp(event) {
      if (event.currentTarget.hasPointerCapture(event.pointerId)) {
        event.currentTarget.releasePointerCapture(event.pointerId);
      }
    },
    onKeyDown(event) {
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        event.stopPropagation();
        return;
      }
      const step = event.shiftKey ? 0.1 : 0.02;
      const keys: Readonly<Record<string, number>> = {
        ArrowLeft: at - step,
        ArrowUp: at + step,
        ArrowRight: at + step,
        ArrowDown: at - step,
        PageUp: at + 0.1,
        PageDown: at - 0.1,
        Home: 0,
        End: 1,
      };
      const value = keys[event.key];
      if (typeof value === "number") {
        event.stopPropagation();
        event.preventDefault();
        onMove(Math.max(0, Math.min(1, value)));
      }
    },
  };
}

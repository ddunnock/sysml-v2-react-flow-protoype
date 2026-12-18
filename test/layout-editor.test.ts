// SPDX-License-Identifier: MIT
// Copyright (c) 2026 David Dunnock <dunnoda@gmail.com>
/** Async edits are atomic and cannot overwrite subsequent canvas changes. */
// @vitest-environment happy-dom
import { act, renderHook, cleanup } from "@testing-library/react";
import { nativeLayout, type LayoutProvider } from "sysml-v2-react-flow-prototype/arrange";
import { useDiagramEditor } from "sysml-v2-react-flow-prototype/flow/editor";
import { afterEach, expect, test } from "vite-plus/test";

import { actionFixture } from "#/demo/behavior-fixtures.ts";
const measure = (s: string): number => s.length * 7;
afterEach(cleanup);
test("late, aborted and superseded layouts leave current edits intact", async () => {
  const initial = actionFixture(measure);
  const { result } = renderHook(() => useDiagramEditor(initial, measure));
  let release: (() => void) | undefined;
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  const provider: LayoutProvider = async (group) => {
    await gate;
    return nativeLayout(group);
  };
  const request = { provider, direction: "down" } as const;
  const stale = result.current.arrangeWith(request);
  act(() => result.current.onLabelMove({ id: initial.edges[0]?.id ?? "", labelAt: 0.33 }));
  const edited = result.current.source;
  const slower = result.current.arrangeWith(request);
  const controller = new AbortController();
  const cancelled = result.current.arrangeWith({ ...request, signal: controller.signal });
  controller.abort();
  release?.();
  expect(await Promise.all([stale, slower, cancelled])).toEqual([false, false, false]);
  expect(result.current.source).toBe(edited);
});
test("arrangement preserves manual bends by default and clears them in one undo step on request", async () => {
  const initial = actionFixture(measure);
  const { result } = renderHook(() => useDiagramEditor(initial, measure));
  const request = { provider: nativeLayout, direction: "right" } as const;
  expect(initial.edges.some((e) => e.data?.waypoints?.length)).toBe(true);
  await act(async () => {
    expect(await result.current.arrangeWith(request)).toBe(true);
  });
  const first = result.current.source;
  expect(first.edges).toEqual(initial.edges);
  await act(async () => {
    await result.current.arrangeWith({ ...request, preserveBends: false });
  });
  expect(result.current.source.edges.some((e) => e.data?.waypoints?.length)).toBe(false);
  act(() => result.current.undo());
  expect(result.current.source).toEqual(first);
});

test("batched author commands commit independently and invalid edits keep the current graph", () => {
  const { result } = renderHook(() => useDiagramEditor({ nodes: [], edges: [] }, measure));
  const node = {
    type: "elementBox",
    position: { x: 0, y: 0 },
    data: { keyword: "part", name: "Pump" },
  } as const;
  act(() => {
    result.current.author({ type: "insert", node: { ...node, id: "a" } });
    result.current.author({ type: "insert", node: { ...node, id: "b" } });
  });
  expect(result.current.source.nodes.map((n) => n.id)).toEqual(["a", "b"]);
  expect(() => result.current.author({ type: "insert", node: { ...node, id: "a" } })).toThrow();
  act(() => result.current.undo());
  expect(result.current.source.nodes.map((n) => n.id)).toEqual(["a"]);
  act(() => result.current.redo());
  expect(result.current.source.nodes).toHaveLength(2);
});

// SPDX-License-Identifier: MIT
// Copyright (c) 2026 David Dunnock <dunnoda@gmail.com>
/** Contains diagram render failures under STD-004-TS §7.4. */

import { Component, type ReactNode } from "react";

import { reportFailure } from "#/diagnostics/report.ts";

type IslandBoundaryProps = Readonly<{ children: ReactNode }>;
type BoundaryState = Readonly<{ failed: boolean }>;

/** Recover the diagram independently of the example selector and theme controls. */
export class IslandBoundary extends Component<IslandBoundaryProps, BoundaryState> {
  override state: BoundaryState = { failed: false };
  static getDerivedStateFromError(): BoundaryState {
    return { failed: true };
  }
  override componentDidCatch(): void {
    reportFailure("render");
  }
  override render(): ReactNode {
    if (this.state.failed) {
      return (
        <section role="alert">
          The diagram could not be displayed.{" "}
          <button type="button" onClick={() => this.setState({ failed: false })}>
            Retry
          </button>
        </section>
      );
    }
    return this.props.children;
  }
}

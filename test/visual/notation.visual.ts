// SPDX-License-Identifier: MIT
// Copyright (c) 2026 David Dunnock <dunnoda@gmail.com>
/** Compare rendered pixels in Chromium. Browsers load only locally generated pages. */

import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";

import { expect, test, type Page, type Locator } from "@playwright/test";

async function openFixture(page: Page, name: "canvas" | "gallery" | "host"): Promise<void> {
  await page.route(/^https?:/, (route) => route.abort());
  await page.goto(pathToFileURL(resolve("dist/visual", name, "index.html")).href);
  await expect(page.getByRole("main")).toBeVisible();
  await page.evaluate(async () => {
    await document.fonts.ready;
  });
}

for (const theme of ["Standard", "Family colors", "Standard dark", "Family colors dark"]) {
  test("element families in " + theme, async ({ page }) => {
    await openFixture(page, "gallery");
    await page.getByRole("button", { name: theme, exact: true }).click();
    const elements = page.getByRole("region", { name: "Elements" });
    await expect(elements.locator("svg")).toHaveCount(16);
    await expect(elements).toHaveScreenshot(
      "elements-" + theme.toLowerCase().replaceAll(" ", "-") + ".png",
    );
  });
}
for (const name of ["Packages", "Relationships", "Declarations", "Control nodes"]) {
  test(name + " at two display scales", async ({ page }) => {
    await page.setViewportSize({ width: 1680, height: 1000 });
    await openFixture(page, "gallery");
    const sheet = page.getByRole("region", { name });
    await expect(sheet).toHaveScreenshot(name.toLowerCase().replaceAll(" ", "-") + ".png");
    await sheet.evaluate((el) => {
      el.style.zoom = "1.25";
    });
    await expect(sheet).toHaveScreenshot(name.toLowerCase().replaceAll(" ", "-") + "-125.png");
  });
}

test("controlled expansion relocates the React Flow edge", async ({ page }) => {
  await openFixture(page, "canvas");
  const stage = page.locator(".flow-stage");
  const battery = stage.locator('[data-id="battery"]');
  const edge = stage.locator('[data-id="power-battery"] .react-flow__edge-path');
  await expect(stage.locator(".sysml-edge")).toHaveCount(5);
  await expect(edge).toHaveAttribute("d", /^M /);
  await expect(stage).toHaveScreenshot("propulsion.png");
  const original = await edge.getAttribute("d");
  await battery.getByRole("button", { name: "Expand compartments" }).click();
  await page.mouse.move(0, 0);
  await expect(battery.getByRole("button", { name: "Collapse compartments" })).toBeVisible();
  await expect.poll(() => edge.getAttribute("d")).not.toBe(original);
  await expect(stage).toHaveScreenshot("propulsion-expanded.png");
});
test("catalog in dark mode", async ({ page }) => {
  await openFixture(page, "canvas");
  await page.getByRole("button", { name: "Component catalog" }).click();
  await page.getByRole("button", { name: "Dark mode" }).click();
  const stage = page.locator(".flow-stage");
  await expect(stage.locator(".sysml-edge")).toHaveCount(10);
  await expect(stage.locator(".notation-node")).toHaveCount(25);
  await expect(stage).toHaveScreenshot("catalog-dark.png");
  await expect(stage.locator('[data-id="memberOf-target"] .element-outline')).toHaveAttribute(
    "stroke-dasharray",
    "5 3",
  );
  await stage.getByRole("slider", { name: "Position of related to" }).click();
  await expect(page.getByRole("region", { name: "Notation checks" })).toContainText(
    "Outside checked subset",
  );
  await stage.locator('[data-id="memberOf-target"]').click();
  await expect(page.getByRole("region", { name: "Notation checks" })).toContainText(
    "Header and frame checked",
  );
});

test("custom paint updates ElementBox without moving ports or connectors", async ({ page }) => {
  await openFixture(page, "gallery");
  const part = page.locator('.samples [data-family="part"]').first();
  const outline = part.locator(".element-outline");
  const header = part.locator("rect[clip-path]");
  const geometry = async (): Promise<string[]> =>
    page
      .locator(".notation-node, .sysml-port, .sysml-edge path")
      .evaluateAll((items) =>
        items.map((item) =>
          [
            item.getAttribute("width"),
            item.getAttribute("height"),
            item.getAttribute("transform"),
            item.getAttribute("d"),
          ].join("/"),
        ),
      );
  const before = await geometry();
  await page.getByRole("button", { name: "Custom" }).click();
  await expect(outline).toHaveCSS("stroke", "rgb(158, 64, 38)");
  await expect(header).toHaveCSS("fill", "rgb(252, 229, 216)");
  await expect(page.locator(".package-node .element-outline").first()).toHaveCSS(
    "stroke",
    "rgb(120, 81, 52)",
  );
  await expect(page.locator(".sysml-edge path").first()).toHaveCSS("stroke", "rgb(98, 73, 52)");
  await expect(page.locator(".sysml-edge.selected path").first()).toHaveCSS(
    "stroke",
    "rgb(133, 84, 173)",
  );
  await expect(page.getByRole("region", { name: "Elements" })).toHaveScreenshot(
    "elements-custom.png",
  );
  await page.getByLabel("Outline and keyword").fill("#006655");
  await page.getByLabel("Header fill").fill("#ffeecc");
  await expect(outline).toHaveCSS("stroke", "rgb(0, 102, 85)");
  await expect(part.locator('text[fill="var(--keyword)"]')).toHaveCSS("fill", "rgb(0, 102, 85)");
  await expect(header).toHaveCSS("fill", "rgb(255, 238, 204)");
  expect(await geometry()).toEqual(before);
  await page.getByRole("button", { name: "Reset colors" }).click();
  await expect(outline).toHaveCSS("stroke", "rgb(158, 64, 38)");
  await page.getByRole("button", { name: "Standard", exact: true }).click();
  await expect(outline).toHaveCSS("stroke", "rgb(41, 53, 58)");
});

test("nested diagrams isolate overrides and retain the original family class", async ({ page }) => {
  await openFixture(page, "gallery");
  const familyRow = page.locator(".families");
  const inner = familyRow.locator('[data-family="part"] .element-outline');
  const outer = page.locator('.samples [data-family="part"] .element-outline').first();
  await page.getByRole("button", { name: "Custom" }).click();
  await familyRow.evaluate((row) => row.classList.add("sysml-notation", "plain", "dark"));
  await expect(inner).toHaveCSS("stroke", "rgb(196, 206, 211)");
  await familyRow.evaluate((row) => row.classList.replace("plain", "brand"));
  await expect(inner).toHaveCSS("stroke", "rgb(106, 169, 212)");
  await familyRow.evaluate((row) => row.style.setProperty("--sysml-part-accent", "#345678"));
  await expect(inner).toHaveCSS("stroke", "rgb(52, 86, 120)");
  await expect(outer).toHaveCSS("stroke", "rgb(158, 64, 38)");
});

test("React Flow retains the folded state and path when the palette changes", async ({ page }) => {
  await openFixture(page, "canvas");
  const battery = page.locator('.flow-stage [data-id="battery"]');
  const edge = page.locator('.flow-stage [data-id="power-battery"] .react-flow__edge-path');
  await expect(battery.getByRole("button", { name: "Expand compartments" })).toBeVisible();
  await expect(edge).toHaveAttribute("d", /^M /);
  const path = await edge.getAttribute("d");
  await page.getByRole("button", { name: "Family colors" }).click();
  await expect(battery.locator(".element-outline")).toHaveCSS("stroke", "rgb(41, 53, 58)");
  await expect(battery.getByRole("button", { name: "Expand compartments" })).toBeVisible();
  expect(await edge.getAttribute("d")).toBe(path);
  await page.getByRole("button", { name: "Standard notation" }).click();
  await expect(battery.locator(".element-outline")).toHaveCSS("stroke", "rgb(46, 111, 158)");
});

test("routing shows jumps, label clearance and an obstacle detour", async ({ page }) => {
  await openFixture(page, "canvas");
  await page.getByRole("button", { name: "Routing", exact: true }).click();
  const stage = page.locator(".flow-stage");
  await expect(stage.locator(".sysml-edge")).toHaveCount(4);
  await expect(stage).toHaveScreenshot("routing.png");
  const power = stage.locator('[data-id="power-bus"] .react-flow__edge-path');
  await expect(power).toHaveAttribute("d", / A .* A /);
  const control = stage.locator('[data-id="control-bus"] .react-flow__edge-path');
  await expect(control).toHaveAttribute("d", / Q /);
  await page.getByRole("button", { name: "Move nodes" }).click();
  const controller = stage.locator('[data-id="controller"]');
  const center = await controller.boundingBox();
  if (!center) {
    throw new Error("Controller missing");
  }
  await page.mouse.move(center.x + center.width / 2, center.y + center.height / 2);
  await page.mouse.down();
  await page.mouse.move(center.x + center.width / 2, center.y + center.height / 2 - 120, {
    steps: 10,
  });
  await page.mouse.up();
  await expect(control).not.toHaveAttribute("d", / Q /);
});

test("slide a label at reduced zoom, then adjust it by keyboard and inspector", async ({
  page,
}) => {
  await openFixture(page, "canvas");
  await page.getByRole("button", { name: "Routing", exact: true }).click();
  const label = page.getByRole("slider", { name: "Position of Power supply" });
  await expect(label).toBeVisible();
  await page.locator(".react-flow__controls-zoomout").click();
  await expect(page.locator(".react-flow__viewport")).not.toHaveAttribute("style", /scale\(1\)/);
  const start = await label.boundingBox();
  if (!start) {
    throw new Error("Label missing");
  }
  const x = start.x + start.width / 4,
    y = start.y + start.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + 100, y + 15, { steps: 10 });
  await page.mouse.up();
  const end = await label.boundingBox();
  expect(end?.x).toBeCloseTo(start.x + 100, 0);
  expect(end?.y).toBeCloseTo(start.y, 0);
  const position = Number(await label.getAttribute("aria-valuenow"));
  await label.press("ArrowLeft");
  await expect(label).toHaveAttribute("aria-valuenow", String(position - 2));
  await label.click();
  const slider = page.getByLabel("Label position", { exact: true });
  await slider.fill("0.25");
  await expect(label).toHaveAttribute("aria-valuenow", "25");
  await page.getByRole("button", { name: "Reset", exact: true }).click();
  await expect(label).toHaveAttribute("aria-valuenow", "50");
});

test("sliding across a crossing replaces the jump with padded gaps on both lines", async ({
  page,
}) => {
  await openFixture(page, "canvas");
  await page.getByRole("button", { name: "Routing", exact: true }).click();
  const label = page.getByRole("slider", { name: "Position of Power supply" });
  const speed = page.getByRole("slider", { name: "Position of Wheel speed" });
  const bus = page.locator('[data-id="power-bus"] .react-flow__edge-path');
  const wire = page.locator('[data-id="speed-signal"] .react-flow__edge-path');
  const start = await label.boundingBox(),
    target = await speed.boundingBox();
  if (!start || !target) {
    throw new Error("Missing routing labels");
  }
  const y = start.y + start.height / 2;
  await page.mouse.move(start.x + start.width / 2, y);
  await page.mouse.down();
  await page.mouse.move(target.x + target.width / 2, y, { steps: 10 });
  await page.mouse.up();
  await expect(bus).not.toHaveAttribute("d", / A .* A /);
  await expect(bus).toHaveAttribute("d", / A /);
  await expect(wire).toHaveAttribute("d", /L 285,143 M 285,167/);
});

test("SysML relationships show fixed captions and inspectable production numbers", async ({
  page,
}) => {
  await openFixture(page, "canvas");
  await page.getByRole("button", { name: "SysML relationships", exact: true }).click();
  const stage = page.locator(".flow-stage");
  await expect(stage.locator(".sysml-edge")).toHaveCount(12);
  await expect(stage).toHaveScreenshot("sysml-relationships.png");
  await expect(stage.locator('[data-id="dependency"] .react-flow__edge-path')).toHaveCSS(
    "stroke-dasharray",
    "5px, 4px",
  );
  const label = stage.getByRole("slider", { name: "Position of «verify»" });
  await expect(label).toHaveText("«verify»");
  await label.click();
  await expect(page.getByRole("region", { name: "Notation checks" })).toContainText("8.2.3.24");
  await expect(page.getByLabel("Label position")).toBeVisible();
  const x = await label.getAttribute("x");
  await label.press("ArrowRight");
  await expect(label).not.toHaveAttribute("x", x ?? "");
});

test("all ten example tabs fit narrow screens", async ({ page }) => {
  await openFixture(page, "canvas");
  await page.getByRole("button", { name: "SysML relationships", exact: true }).click();
  const tabs = page.getByRole("navigation", { name: "Example diagrams" }).getByRole("button");
  await expect(tabs).toHaveCount(10);
  for (const width of [320, 390, 900]) {
    await page.setViewportSize({ width, height: 844 });
    for (const tab of await tabs.all()) {
      await expect(tab).toBeInViewport({ ratio: 1 });
    }
    const header = page.locator(".app-header");
    expect(await header.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
  }
});

test("Action flows separate safety branches and typed parameters", async ({ page }) => {
  await openFixture(page, "canvas");
  await page.getByRole("button", { name: "Action flows", exact: true }).click();
  const stage = page.locator(".flow-stage");
  await expect(stage.locator(".sysml-edge")).toHaveCount(14);
  await expect(stage).toHaveScreenshot("action-flows.png");
  await stage.locator('[data-control="fork"]').click();
  await expect(page.getByLabel("Notation checks")).toContainText("Branch counts checked");
  const flow = stage.getByRole("slider", { name: "Position of «flow» MeterSample" });
  await flow.click();
  await expect(page.getByLabel("Notation checks")).toContainText("8.2.3.16");
  await expect(page.getByLabel("Notation checks")).toContainText(
    "Endpoint forms and caption checked",
  );
  await expect(stage.locator('[data-id="convert-record"] .react-flow__edge-path')).toHaveCSS(
    "stroke-dasharray",
    "5px, 4px",
  );
});
test("States support transition labels and folding", async ({ page }) => {
  await openFixture(page, "canvas");
  await page.getByRole("button", { name: "States", exact: true }).click();
  const stage = page.locator(".flow-stage");
  await expect(stage.locator(".sysml-edge")).toHaveCount(7);
  await expect(stage).toHaveScreenshot("states.png");
  const label = stage.getByRole("slider", { name: "Position of PlugIn [safe] / startSession" });
  await label.click();
  await expect(page.getByLabel("Notation checks")).toContainText("8.2.3.18");
  const x = await label.getAttribute("x");
  await label.press("ArrowLeft");
  await expect(label).not.toHaveAttribute("x", x ?? "");
  const state = stage.locator('[data-id="charging"]');
  await state.getByRole("button", { name: "Collapse compartments" }).click();
  await expect(state).not.toContainText("regulateCurrent");
  await expect(label).toBeVisible();
});

test("Hierarchy preserves boundary wires when the power stage folds", async ({ page }) => {
  await openFixture(page, "canvas");
  await page.getByRole("button", { name: "Hierarchy", exact: true }).click();
  const stage = page.locator(".flow-stage");
  await expect(stage.locator(".sysml-edge")).toHaveCount(9);
  await expect(stage).toHaveScreenshot("hierarchy.png");
  const group = stage.locator('[data-id="stage"]');
  await group.getByRole("button", { name: "Collapse compartments" }).click();
  await expect(stage.locator(".sysml-edge")).toHaveCount(6);
  await expect(stage.locator('[data-id="rectifier"]')).not.toBeVisible();
  await expect(stage.locator('[data-id="feed"] .react-flow__edge-path')).toBeVisible();
  await page.mouse.move(0, 0);
  await expect(stage).toHaveScreenshot("hierarchy-folded.png");
  await group.getByRole("button", { name: "Expand compartments" }).click();
  await expect(stage.locator(".sysml-edge")).toHaveCount(9);
  await stage.getByRole("slider", { name: "Position of DC link" }).click();
  await expect(page.getByLabel("Label position")).toBeVisible();
});

test("Moving a nested state grows both ancestors and preserves fold state", async ({ page }) => {
  await openFixture(page, "canvas");
  await page.getByRole("button", { name: "Hierarchy", exact: true }).click();
  const stage = page.locator(".flow-stage");
  const station = stage.locator('[data-id="station"]');
  const session = stage.locator('[data-id="session"]');
  const active = stage.locator('[data-id="active"]');
  const height = async (id: string): Promise<number> =>
    Number(await stage.locator('[data-id="' + id + '"] .notation-node').getAttribute("height"));
  const initial = await height("station"),
    group = await height("session");
  await page.getByRole("button", { name: "Move nodes" }).click();
  const box = await active.boundingBox();
  if (!box) {
    throw new Error("Missing nested state");
  }
  const x = box.x + box.width / 2,
    y = box.y + box.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + 12, y + 48, { steps: 8 });
  await page.mouse.up();
  await expect.poll(() => height("session")).toBeGreaterThan(group + 20);
  await expect.poll(() => height("station")).toBeGreaterThan(initial + 20);
  await expect(page.getByText("Inside Connected", { exact: true })).toBeVisible();
  await session.getByRole("button", { name: "Collapse compartments" }).click();
  await expect.poll(() => height("station")).toBe(initial);
  await station.getByRole("button", { name: "Collapse compartments" }).click();
  await expect(stage.locator(".sysml-edge")).toHaveCount(2);
  await station.getByRole("button", { name: "Expand compartments" }).click();
  await expect(session.getByRole("button", { name: "Expand compartments" })).toBeVisible();
  await session.getByRole("button", { name: "Expand compartments" }).click();
  await expect.poll(() => height("station")).toBeGreaterThan(initial + 20);
});

test("Edit bends at reduced zoom and undo the drag as one change", async ({ page }) => {
  await openFixture(page, "canvas");
  await page.getByRole("button", { name: "Routing", exact: true }).click();
  const label = page.getByRole("slider", { name: "Position of Power supply" });
  await label.click();
  await page.locator(".react-flow__controls-zoomout").click();
  await expect(page.locator(".react-flow__viewport")).not.toHaveAttribute("style", /scale\(1\)/);
  await page.getByRole("button", { name: "Add bend" }).click();
  const handle = page.getByRole("button", { name: "Bend 1", exact: true });
  const position = async (): Promise<number> => handle.evaluate((el) => parseFloat(el.style.top));
  const before = await position();
  const box = await handle.boundingBox();
  if (!box) {
    throw new Error("Bend handle missing");
  }
  const x = box.x + box.width / 2,
    y = box.y + box.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + 40, y + 54, { steps: 12 });
  await page.mouse.up();
  await expect.poll(position).toBeGreaterThan(before + 50);
  expect((await handle.boundingBox())?.y).toBeCloseTo(box.y + 54, 0);
  const after = await position();
  await page.getByRole("button", { name: "Undo", exact: true }).click();
  await expect.poll(position).toBe(before);
  await page.keyboard.press("Control+Shift+z");
  await expect.poll(position).toBe(after);
  await handle.press("ArrowDown");
  await expect.poll(position).toBeCloseTo(after + 2);
  await handle.press("Delete");
  await expect(handle).toHaveCount(0);
  await page.getByRole("button", { name: "Undo", exact: true }).click();
  await expect(handle).toHaveCount(1);
  await page.getByRole("button", { name: "Auto route", exact: true }).click();
  await expect(handle).toHaveCount(0);
});

test("Arrange a hierarchy and undo and redo without flattening it", async ({ page }) => {
  await openFixture(page, "canvas");
  await page.getByRole("button", { name: "Hierarchy", exact: true }).click();
  const node = page.locator('[data-id="session"]');
  const transform = async (): Promise<string> => node.evaluate((el) => el.style.transform);
  const before = await transform();
  await page.getByLabel("Layout direction").selectOption("down");
  await page.getByRole("button", { name: "Arrange", exact: true }).click();
  await expect.poll(transform).not.toBe(before);
  const arranged = await transform();
  await expect(page.locator(".sysml-edge")).toHaveCount(9);
  await page.keyboard.press("Control+z");
  await expect.poll(transform).toBe(before);
  await page.keyboard.press("Control+y");
  await expect.poll(transform).toBe(arranged);
  await page.getByRole("button", { name: "Undo", exact: true }).click();
  await node.getByRole("button", { name: "Collapse compartments" }).click();
  await expect(page.getByRole("button", { name: "Redo", exact: true })).toBeDisabled();
  await expect(page.locator('[data-id="active"]')).not.toBeVisible();
});
test("Drag with guides and snap a node to the visible grid", async ({ page }) => {
  await openFixture(page, "canvas");
  await page.getByRole("button", { name: "Routing", exact: true }).click();
  await page.getByRole("button", { name: "Move nodes" }).click();
  const node = page.locator('[data-id="controller"]');
  const original = await node.evaluate((el) => el.style.transform);
  const box = await node.boundingBox(),
    target = await page.locator('[data-id="power"]').boundingBox();
  if (!box || !target) {
    throw new Error("Missing diagram nodes");
  }
  const x = box.x + box.width / 2,
    y = box.y + box.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + 12, target.y + target.height / 2 + 2, { steps: 10 });
  await expect(page.locator(".alignment-guide").first()).toBeAttached();
  await page.mouse.up();
  await expect(page.locator(".alignment-guide")).toHaveCount(0);
  await page.getByRole("button", { name: "Undo", exact: true }).click();
  await expect.poll(() => node.evaluate((el) => el.style.transform)).toBe(original);
  await page.getByLabel("Snap to grid").check();
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x - 23, y - 70, { steps: 8 });
  await page.mouse.up();
  const offset = await node.evaluate((el) => {
    const m = new DOMMatrix(getComputedStyle(el).transform);
    return [m.e, m.f];
  });
  expect(offset.every((v) => v % 20 === 0)).toBe(true);
});

test("Editing controls keep manual bends and captions independently accessible", async ({
  page,
}) => {
  await openFixture(page, "canvas");
  await page.getByRole("button", { name: "Routing", exact: true }).click();
  const label = page.getByRole("slider", { name: "Position of Power supply" });
  await label.click();
  await page.getByRole("button", { name: "Add bend" }).click();
  const handle = page.getByRole("button", { name: "Bend 1", exact: true });
  await handle.press("Shift+ArrowDown");
  await page.mouse.move(0, 0);
  await expect(page.getByRole("main")).toHaveScreenshot("edit-bends.png");
  await label.press("ArrowRight");
  await page.keyboard.press("Control+z");
  await expect(label).toHaveAttribute("aria-valuenow", "50");
  await expect(handle).toBeVisible();
});

test("Arranged hierarchy fits the canvas with visible boundary routes", async ({ page }) => {
  await openFixture(page, "canvas");
  await page.getByRole("button", { name: "Hierarchy", exact: true }).click();
  await page.getByRole("button", { name: "Arrange", exact: true }).click();
  await page.mouse.move(0, 0);
  const stage = page.locator(".flow-stage");
  await expect(stage.locator(".sysml-edge")).toHaveCount(9);
  await expect(stage.locator('[data-id="vehicle"]')).toBeInViewport({ ratio: 0.999 });
  await expect(stage).toHaveScreenshot("arranged-hierarchy.png");
});

test("Browser save reopens a folded hierarchy and display settings", async ({ page }) => {
  await openFixture(page, "canvas");
  const click = (name: string): Promise<void> =>
    page.getByRole("button", { name, exact: true }).click();
  await click("Hierarchy");
  const stage = page.locator(".flow-stage");
  await stage
    .locator('[data-id="stage"]')
    .getByRole("button", { name: "Collapse compartments" })
    .click();
  await page.getByLabel("Snap to grid").check();
  await page.getByLabel("Layout direction").selectOption("down");
  await click("Dark mode");
  await click("Family colors");
  await page.locator(".react-flow__controls-zoomout").click();
  const viewport = page.locator(".react-flow__viewport");
  const before = await viewport.getAttribute("style");
  await click("File");
  await click("Save in browser");
  await expect(page.getByRole("dialog")).toContainText("Saved in this browser.");
  await page.reload();
  await expect(stage.locator(".sysml-edge")).toHaveCount(6);
  await expect(viewport).toHaveAttribute("style", before ?? "");
  await expect(page.getByLabel("Snap to grid")).toBeChecked();
  await expect(page.getByLabel("Layout direction")).toHaveValue("down");
  await expect(page.getByRole("button", { name: "Light mode" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Standard notation" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Undo" })).toBeDisabled();
  await stage
    .locator('[data-id="stage"]')
    .getByRole("button", { name: "Expand compartments" })
    .click();
  await expect(stage.locator(".sysml-edge")).toHaveCount(9);
  await click("Routing");
  await click("Hierarchy");
  await expect(stage.locator(".sysml-edge")).toHaveCount(6);
  await click("File");
  page.once("dialog", (d) => void d.accept());
  await click("Remove browser save");
  await expect(page.getByRole("dialog")).toContainText("Browser save removed");
  await click("Close");
  await click("Routing");
  await click("Hierarchy");
  await expect(stage.locator(".sysml-edge")).toHaveCount(9);
});

test("JSON export and import restore manual bends and label positions", async ({ page }) => {
  await openFixture(page, "canvas");
  const click = (name: string): Promise<void> =>
    page.getByRole("button", { name, exact: true }).click();
  await click("Routing");
  const label = page.getByRole("slider", { name: "Position of Power supply" });
  await label.click();
  await click("Add bend");
  await page.getByRole("button", { name: "Bend 1", exact: true }).press("Shift+ArrowDown");
  await label.press("ArrowRight");
  const position = await label.getAttribute("aria-valuenow");
  const path = page.locator('[data-id="power-bus"] .react-flow__edge-path');
  const d = await path.getAttribute("d");
  await click("File");
  const downloaded = page.waitForEvent("download");
  await click("Export JSON");
  const file = await downloaded;
  expect(file.suggestedFilename()).toBe("routing.sysml-diagram.json");
  await click("Close");
  await click("Reset");
  await expect(path).not.toHaveAttribute("d", d ?? "");
  await click("File");
  const input = page.getByLabel("Import JSON");
  await input.setInputFiles({
    name: "bad.json",
    mimeType: "application/json",
    buffer: Buffer.from('{"format":"sysml-diagram","version":2}'),
  });
  await expect(page.getByRole("dialog")).toContainText("Unsupported diagram version");
  await expect(label).toHaveAttribute("aria-valuenow", "50");
  await input.setInputFiles(await file.path());
  await click("Open diagram");
  await expect(path).toHaveAttribute("d", d ?? "");
  await expect(label).toHaveAttribute("aria-valuenow", position ?? "");
  await label.click();
  await expect(page.getByRole("button", { name: "Bend 1", exact: true })).toBeVisible();
});

test("File dialog offers a portable export when storage is blocked", async ({ page }) => {
  await page.addInitScript(() =>
    Object.defineProperty(window, "localStorage", {
      get() {
        throw new Error("Blocked");
      },
    }),
  );
  await openFixture(page, "canvas");
  await page.getByRole("button", { name: "File", exact: true }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("button", { name: "Save in browser" }).click();
  await expect(dialog).toContainText("Could not save");
  await page.mouse.move(0, 0);
  await expect(dialog).toHaveScreenshot("diagram-files.png");
  const download = page.waitForEvent("download");
  await dialog.getByRole("button", { name: "Export JSON" }).click();
  expect((await download).suggestedFilename()).toBe("propulsion.sysml-diagram.json");
});

test("Open the standalone motor document without a matching example", async ({ page }) => {
  await openFixture(page, "canvas");
  const click = (name: string): Promise<void> =>
    page.getByRole("button", { name, exact: true }).click();
  await click("File");
  await page.getByLabel("Import JSON").setInputFiles(resolve("example.sysml-diagram.json"));
  await click("Open diagram");
  await expect(
    page.getByRole("heading", { name: "Propulsion motor and its definition" }),
  ).toBeVisible();
  await expect(page.locator(".sysml-edge")).toHaveCount(1);
  await expect(page.locator(".react-flow__node")).toHaveCount(3);
  await click("File");
  await click("Save in browser");
  await click("Close");
  await click("Arrange");
  await click("File");
  await click("Open saved");
  await click("Open diagram");
  await expect(page.getByRole("button", { name: "Undo", exact: true })).toBeDisabled();
  await expect(page.locator('[data-id="motor"]')).toBeInViewport();
});

test("Model revisions refresh shared semantics while preserving independent view edits", async ({
  page,
}) => {
  await openFixture(page, "canvas");
  const click = (name: string): Promise<void> =>
    page.getByRole("button", { name, exact: true }).click();
  await click("Model");
  const stage = page.locator(".flow-stage");
  const upper = stage.locator('[data-id="inverter-power"]');
  const lower = stage.locator('[data-id="inverter-control"]');
  await expect(stage.locator(".sysml-edge")).toHaveCount(4);
  await expect(upper).toContainText("120");
  await expect(lower).toContainText("120");
  await page.mouse.move(0, 0);
  await expect(page.getByRole("main")).toHaveScreenshot("model-integration.png");
  await upper.getByRole("button", { name: "Collapse compartments" }).click();
  const label = stage.getByRole("slider", { name: "Position of Torque request" });
  await label.click();
  await click("Add bend");
  await page.getByRole("button", { name: "Bend 1", exact: true }).press("Shift+ArrowDown");
  await label.press("ArrowRight");
  const at = await label.getAttribute("aria-valuenow");
  await click("Review B");
  await click("Apply revision B");
  await expect(upper).toContainText("SiCInverter");
  await expect(upper).not.toContainText("160");
  await expect(lower).toContainText("160");
  const demand = stage.getByRole("slider", { name: "Position of Torque demand" });
  await expect(demand).toHaveAttribute("aria-valuenow", at ?? "");
  await demand.click();
  await expect(page.getByRole("button", { name: "Bend 1", exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Undo", exact: true })).toBeDisabled();
  await click("File");
  await click("Save in browser");
  await page.reload();
  await expect(lower).toContainText("160");
  await click("Review A");
  await click("Apply revision A");
  await expect(lower).toContainText("120");
  await expect(upper.getByRole("button", { name: "Expand compartments" })).toBeVisible();
});

test("Review and cancel a removal, then recover a saved orphan route", async ({ page }) => {
  await openFixture(page, "canvas");
  const click = (name: string): Promise<void> =>
    page.getByRole("button", { name, exact: true }).click();
  await click("Model");
  const stage = page.locator(".flow-stage");
  const label = stage.getByRole("slider", { name: "Position of Drive status" });
  const edge = stage.locator('[data-id="status"] .react-flow__edge-path');
  await label.click();
  await click("Add bend");
  const bend = page.getByRole("button", { name: "Bend 1", exact: true });
  await bend.press("Shift+ArrowDown");
  await label.press("ArrowRight");
  const at = await label.getAttribute("aria-valuenow");
  const edited = await edge.getAttribute("d");
  await click("Review C");
  const dialog = page.getByRole("dialog", { name: "Review model changes" });
  await expect(dialog).toContainText("Inverter → SiCInverter");
  await expect(dialog).toContainText("monitor");
  await expect(dialog).toContainText("status");
  await page.mouse.move(0, 0);
  await expect(dialog).toHaveScreenshot("review-changes.png");
  await click("Cancel");
  await expect(edge).toHaveAttribute("d", edited ?? "");
  await expect(bend).toBeVisible();
  await click("Review C");
  await click("Apply revision C");
  await expect(stage.locator(".sysml-edge")).toHaveCount(3);
  await expect(stage.locator('[data-id="monitor"]')).toHaveCount(0);
  await click("File");
  await click("Save in browser");
  await expect(page.getByRole("dialog")).toContainText("Saved in this browser");
  await page.reload();
  await click("Review A");
  await expect(dialog).toContainText("Added");
  await click("Apply revision A");
  await expect(edge).toHaveAttribute("d", edited ?? "");
  await expect(label).toHaveAttribute("aria-valuenow", at ?? "");
  await label.click();
  await expect(bend).toBeVisible();
});

test("Scale view culls offscreen modules and restores detail without moving the graph", async ({
  page,
}) => {
  await openFixture(page, "canvas");
  await page.getByRole("button", { name: "Scale", exact: true }).click();
  const stage = page.locator(".flow-stage");
  await expect(stage).toHaveAttribute("data-overview", "true");
  await expect(stage.locator(".react-flow__node")).toHaveCount(400);
  await expect(stage.locator(".sysml-edge")).toHaveCount(373);
  await expect(stage.locator(".port-label")).toHaveCount(0);
  const center = stage.locator('[data-id="unit-202"]');
  const transform = await center.evaluate((el) => el.getAttribute("style"));
  await page.mouse.move(0, 0);
  await expect(stage).toHaveScreenshot("scale-overview.png");
  await center.click();
  await expect(center.locator(".port-label")).toHaveCount(2);
  for (let i = 0; i < 6; i++) {
    await stage.locator(".react-flow__controls-zoomin").click();
  }
  await expect(stage).toHaveAttribute("data-overview", "false");
  await expect.poll(() => stage.locator(".react-flow__node").count()).toBeLessThan(200);
  await expect(stage.locator(".connector-label").first()).toBeVisible();
  await expect(center).toHaveAttribute("style", transform ?? "");
  await page.getByRole("button", { name: "Fit view", exact: true }).click();
  await expect(stage).toHaveAttribute("data-overview", "true");
  await expect(stage.locator(".react-flow__node")).toHaveCount(400);
});

async function findItem(page: Page, query: string): Promise<void> {
  await page.getByRole("button", { name: "Find & keyboard help" }).press("Enter");
  const search = page.getByRole("searchbox");
  await expect(search).toBeFocused();
  await search.fill(query);
  await search.press("Enter");
  await expect(page.getByRole("dialog")).toHaveCount(0);
}

test("Keyboard search, navigation, selection, folding and escape retain context", async ({
  page,
}) => {
  await openFixture(page, "canvas");
  const battery = page.locator('[data-id="battery"]');
  await findItem(page, "battery : Battery");
  await expect(battery).toBeFocused();
  await expect(battery).toHaveAccessibleName("part battery : Battery");
  await expect(battery).toHaveCSS("outline-style", "solid");
  await page.keyboard.press("PageDown");
  await expect(page.locator('[data-id="inverter"]')).toBeFocused();
  await page.keyboard.press("PageUp");
  await page.keyboard.press("Enter");
  await expect(battery).toHaveClass(/selected/);
  await expect(page.getByRole("complementary").getByRole("status")).toContainText(
    "Selected part battery",
  );
  await page.keyboard.press("Tab");
  await expect(battery.getByRole("link", { name: "battery : Battery" })).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.getByText("Navigation event")).toBeVisible();
  const fold = battery.getByRole("button", { name: "Expand compartments" });
  await fold.press("Space");
  const expanded = battery.getByRole("button", { name: "Collapse compartments" });
  await expect(expanded).toBeFocused();
  await expect(expanded).toHaveAttribute("aria-expanded", "true");
  await page.keyboard.press("Escape");
  await expect(battery).toBeFocused();
  await page.keyboard.press("/");
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(battery).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(battery).not.toHaveClass(/selected/);
  await expect(battery).toBeFocused();
});

test("Keyboard connector controls expose endpoints and restore focus after bend deletion", async ({
  page,
}) => {
  await openFixture(page, "canvas");
  await page.getByRole("button", { name: "Routing", exact: true }).press("Enter");
  await findItem(page, "Power supply");
  const edge = page.getByRole("group", {
    name: /Connection, Power supply, from battery : Battery, port out, to motor : Motor, port in/,
  });
  await expect(edge).toBeFocused();
  await page.keyboard.press("Enter");
  const label = page.getByRole("slider", { name: "Position of Power supply" });
  await label.press("ArrowUp");
  await expect(label).toHaveAttribute("aria-valuetext", "52% along connector");
  await label.press("PageDown");
  await expect(label).toHaveAttribute("aria-valuenow", "42");
  await label.press("End");
  await expect(label).toHaveAttribute("aria-valuenow", "100");
  await page.keyboard.press("Escape");
  await expect(edge).toBeFocused();
  await page.keyboard.press("i");
  await expect(page.getByRole("complementary")).toBeFocused();
  await page.getByRole("button", { name: "Add bend" }).press("Enter");
  await expect(page.getByRole("button", { name: "Bend 1", exact: true })).toBeFocused();
  await page.keyboard.press("Delete");
  await expect(edge).toBeFocused();
});

test("Keyboard node movement follows lock, grid and undo settings", async ({ page }) => {
  await openFixture(page, "canvas");
  await page.getByRole("button", { name: "Routing", exact: true }).press("Enter");
  await findItem(page, "controller : Controller");
  const node = page.locator('[data-id="controller"]');
  const position = (): Promise<string> => node.evaluate((el) => el.style.transform);
  const start = await position();
  await node.press("Enter");
  await node.press("ArrowRight");
  expect(await position()).toBe(start);
  await page.getByRole("button", { name: "Move nodes" }).press("Enter");
  await page.getByLabel("Snap to grid").check();
  await node.press("ArrowRight");
  await expect.poll(position).not.toBe(start);
  await node.press("Control+z");
  await expect.poll(position).toBe(start);
});

test("Keyboard search reaches a culled element and skips the canvas", async ({ page }) => {
  await openFixture(page, "canvas");
  await page.getByRole("button", { name: "Scale", exact: true }).press("Enter");
  await expect(page.locator(".flow-stage")).toHaveAttribute("data-overview", "true");
  for (let i = 0; i < 5; i++) {
    await page.locator(".react-flow__controls-zoomin").click();
  }
  const first = page.locator('[data-id="unit-0"]');
  await expect(first).toHaveCount(0);
  await findItem(page, "unit0 : Module");
  await expect(first).toBeFocused();
  await page.keyboard.press("End");
  await expect(page.locator('[data-id="link-399"]')).toBeFocused();
  await page.keyboard.press("Home");
  await expect(first).toBeFocused();
  await page.getByRole("button", { name: "Find & keyboard help" }).focus();
  await page.keyboard.press("Tab");
  await expect(page.getByRole("button", { name: "Skip to inspector" })).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("complementary")).toBeFocused();
});

test("Diagram finder gives keyboard help and filters without selecting a result", async ({
  page,
}) => {
  await openFixture(page, "canvas");
  const trigger = page.getByRole("button", { name: "Find & keyboard help" });
  await trigger.press("Enter");
  const dialog = page.getByRole("dialog", { name: "Find in diagram" });
  const search = dialog.getByRole("searchbox");
  await search.fill("no such occurrence");
  await expect(dialog.getByRole("status")).toContainText("0 matches");
  await search.press("Enter");
  await expect(search).toBeFocused();
  await search.fill("battery");
  await expect(dialog).toHaveScreenshot("diagram-finder.png", { caret: "hide" });
  await search.press("Tab");
  await expect(dialog.getByRole("button").first()).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(trigger).toBeFocused();
});

async function publish(page: Page): Promise<void> {
  await page.getByRole("button", { name: "File", exact: true }).click();
  await page.getByRole("button", { name: "Export SVG, PNG or print / PDF" }).click();
  await page
    .getByRole("dialog", { name: "Publish diagram" })
    .getByRole("img")
    .evaluate(async (el) => {
      if (el instanceof HTMLImageElement) {
        await el.decode();
      }
    });
}
async function imageFile(page: Page, format: "SVG" | "PNG"): Promise<Buffer> {
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export " + format, exact: true }).click();
  const file = await download;
  expect(file.suggestedFilename()).toMatch(new RegExp("\\." + format.toLowerCase() + "$"));
  return readFile(await file.path());
}
test("Publish full-detail SVG and scaled PNG from an edited diagram", async ({ page }) => {
  await openFixture(page, "canvas");
  const stage = page.locator(".flow-stage");
  await stage
    .locator('[data-id="battery"]')
    .getByRole("button", { name: "Expand compartments" })
    .click();
  const path = await stage
    .locator('[data-id="power-battery"] .react-flow__edge-path')
    .getAttribute("d");
  await publish(page);
  const dialog = page.getByRole("dialog", { name: "Publish diagram" });
  await page.mouse.move(0, 0);
  await expect(dialog).toHaveScreenshot("publish-diagram.png");
  const svg = (await imageFile(page, "SVG")).toString("utf8");
  const info = await page.evaluate((xml) => {
    const doc = new DOMParser().parseFromString(xml, "image/svg+xml");
    const root = doc.documentElement;
    return {
      width: Number(root.getAttribute("width")),
      height: Number(root.getAttribute("height")),
      nodes: doc.querySelectorAll("[data-node-id]").length,
      edges: doc.querySelectorAll("[data-edge-id]").length,
      bad: doc.querySelectorAll("parsererror,script,foreignObject,[tabindex]").length,
      route: doc.querySelector('[data-edge-id="power-battery"] path')?.getAttribute("d"),
    };
  }, svg);
  expect(info).toMatchObject({ nodes: 7, edges: 5, bad: 0, route: path });
  expect(svg).toContain("nominalVoltage");
  await dialog.getByRole("combobox", { name: "PNG scale" }).selectOption("2");
  const png = await imageFile(page, "PNG");
  expect(png.subarray(1, 4).toString()).toBe("PNG");
  expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([info.width * 2, info.height * 2]);
  await dialog.getByRole("combobox", { name: "Appearance" }).selectOption("dark");
  expect((await imageFile(page, "SVG")).toString()).toContain("family-colors dark");
  await page.keyboard.press("Escape");
  await page.keyboard.press("Escape");
  await expect(
    stage.locator('[data-id="battery"]').getByRole("button", { name: "Collapse compartments" }),
  ).toBeVisible();
  await expect(stage.locator('[data-id="power-battery"] .react-flow__edge-path')).toHaveAttribute(
    "d",
    path ?? "",
  );
});
test("Publish fit and tiled PDFs with the selected paper dimensions", async ({ page }) => {
  await openFixture(page, "canvas");
  await publish(page);
  const dialog = page.getByRole("dialog", { name: "Publish diagram" });
  for (const [paper, short, long] of [
    ["A4", 595, 842],
    ["A3", 842, 1191],
    ["Letter", 612, 792],
    ["Tabloid", 792, 1224],
  ] as const) {
    await dialog.getByRole("combobox", { name: "Paper" }).selectOption(paper);
    for (const orientation of ["portrait", "landscape"]) {
      await dialog.getByRole("combobox", { name: "Orientation" }).selectOption(orientation);
      const pdf = await page.pdf({ preferCSSPageSize: true, printBackground: true });
      const media = pdf.toString("latin1").match(/\/MediaBox \[0 0 ([\d.]+) ([\d.]+)\]/);
      const [width, height] = orientation === "portrait" ? [short, long] : [long, short];
      expect(Math.abs(Number(media?.[1]) - width)).toBeLessThan(2);
      expect(Math.abs(Number(media?.[2]) - height)).toBeLessThan(2);
      expect(
        pdf.toString("latin1").match(/\/Type \/Page\b/g),
        paper + " " + orientation,
      ).toHaveLength(1);
    }
  }
  await dialog.getByRole("combobox", { name: "Paper" }).selectOption("A4");
  await dialog.getByRole("combobox", { name: "Layout", exact: true }).selectOption("tile");
  await dialog.getByRole("button", { name: "Next" }).click();
  await expect(dialog).toContainText("Sheet 2 of 2");
  const pdf = await page.pdf({ preferCSSPageSize: true });
  expect(pdf.toString("latin1").match(/\/Type \/Page\b/g)).toHaveLength(2);
  await dialog.getByRole("checkbox").uncheck();
  await expect(dialog.locator(".sheet-caption")).toHaveCount(0);
});
test("Publish includes offscreen modules and rejects oversized PNG files", async ({ page }) => {
  await openFixture(page, "canvas");
  await page.getByRole("button", { name: "Scale", exact: true }).click();
  await expect(page.locator(".flow-stage")).toHaveAttribute("data-overview", "true");
  for (let i = 0; i < 5; i++) {
    await page.locator(".react-flow__controls-zoomin").click();
  }
  await expect(page.locator('[data-id="unit-0"]')).toHaveCount(0);
  await publish(page);
  const svg = (await imageFile(page, "SVG")).toString();
  expect(svg.match(/data-node-id=/g)).toHaveLength(400);
  expect(svg.match(/data-edge-id=/g)).toHaveLength(373);
  expect(svg).toContain("rate = 20 [Hz]");
  await page.getByRole("combobox", { name: "PNG scale" }).selectOption("4");
  await page.getByRole("button", { name: "Export PNG", exact: true }).click();
  await expect(page.getByRole("dialog", { name: "Publish diagram" })).toContainText(
    "Reduce the scale",
  );
});

test("Installed starter runs without aliases and shares one React Flow provider", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await openFixture(page, "host");
  await expect(page.getByRole("heading", { name: "Tank supply" })).toBeVisible();
  const feed = page.getByRole("slider", { name: "Position of feed" });
  await expect(feed).toBeVisible();
  const initial = Number(await feed.getAttribute("aria-valuenow"));
  const pump = page.locator('[data-id="pump"]');
  await expect(pump.locator(".element-outline")).toHaveCSS("stroke", /rgb/);
  const line = page.locator('[data-id="feed"] .react-flow__edge-path');
  const before = await line.getAttribute("d");
  await pump.getByRole("button", { name: "Collapse compartments" }).click();
  await expect.poll(() => line.getAttribute("d")).not.toBe(before);
  await page.getByRole("button", { name: "Undo" }).click();
  await expect(line).toHaveAttribute("d", before ?? "");
  await feed.press("ArrowRight");
  await expect(feed).toHaveAttribute("aria-valuenow", String(initial + 2));
  expect(errors).toEqual([]);
});

test("a late import error cannot replace the result of a newer file selection", async ({
  page,
}) => {
  await page.addInitScript(() => {
    File.prototype.text = async function (this: File): Promise<string> {
      if (this.name === "slow.json") {
        await new Promise<void>((resolveRead) =>
          window.addEventListener("release-read", () => resolveRead(), { once: true }),
        );
        throw new Error("Stale read");
      }
      return new Response(this).text();
    };
  });
  await openFixture(page, "canvas");
  await page.getByRole("button", { name: "File", exact: true }).click();
  const dialog = page.getByRole("dialog");
  const input = page.getByLabel("Import JSON");
  await input.setInputFiles({
    name: "slow.json",
    mimeType: "application/json",
    buffer: Buffer.from("{}"),
  });
  await expect(dialog).toContainText("Reading diagram");
  await input.setInputFiles(resolve("example.sysml-diagram.json"));
  await expect(dialog).toContainText("Propulsion motor and its definition");
  await page.evaluate(() => window.dispatchEvent(new Event("release-read")));
  await dialog.getByRole("button", { name: "Cancel" }).click();
  await expect(dialog.locator("output")).toBeEmpty();
});

test("the browser save remains usable if the startup preference fails", async ({ page }) => {
  await page.addInitScript(() => {
    const write = localStorage.setItem.bind(localStorage);
    Storage.prototype.setItem = function (this: Storage, key: string, value: string): void {
      if (key === "sysml-prototype.diagram.last") {
        throw new Error("Quota exceeded");
      }
      write(key, value);
    };
  });
  await openFixture(page, "canvas");
  await page.getByRole("button", { name: "File", exact: true }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("button", { name: "Save in browser" }).click();
  await expect(dialog).toContainText("Reopen this example");
  await dialog.getByRole("button", { name: "Open saved" }).click();
  await expect(dialog.getByRole("button", { name: "Open diagram" })).toBeVisible();
});

test("ELK arranges nested frames offline and preserves reversible geometry", async ({ page }) => {
  await openFixture(page, "canvas");
  const button = (name: string): Locator => page.getByRole("button", { name, exact: true });
  await button("Hierarchy").click();
  const node = page.locator('[data-id="session"]');
  const transform = (): Promise<string> => node.evaluate((el) => el.style.transform);
  const before = await transform();
  await page.getByLabel("Layout engine").selectOption("elk");
  await page.getByLabel("Layout direction").selectOption("down");
  await button("Arrange").click();
  await expect(page.locator(".layout-status")).toContainText("Bends before");
  const arranged = await transform();
  expect(arranged).not.toBe(before);
  await expect(page.locator(".sysml-edge")).toHaveCount(9);
  await page.mouse.move(0, 0);
  await expect(page.locator('[data-id="vehicle"]')).toBeInViewport({ ratio: 0.999 });
  await expect(page.getByRole("main")).toHaveScreenshot("elk-hierarchy.png");
  await button("Undo").click();
  await expect.poll(transform).toBe(before);
  await button("Redo").click();
  await expect.poll(transform).toBe(arranged);
});
test("ELK worker failure leaves Native available and preserves history", async ({ page }) => {
  await page.addInitScript(() =>
    Object.defineProperty(window, "Worker", {
      value: undefined,
    }),
  );
  await openFixture(page, "canvas");
  await page.getByLabel("Layout engine").selectOption("elk");
  const arrange = page.getByRole("button", { name: "Arrange", exact: true });
  await arrange.click();
  await expect(page.locator(".layout-status")).toContainText("Try Native");
  const undo = page.getByRole("button", { name: "Undo", exact: true });
  await expect(undo).toBeDisabled();
  await page.getByLabel("Layout engine").selectOption("native");
  await arrange.click();
  await expect(undo).toBeEnabled();
});

test("Cancel stops a pending ELK worker without an undo entry", async ({ page }) => {
  await page.addInitScript(() =>
    Object.defineProperty(window, "Worker", {
      value: class extends EventTarget {
        postMessage(): void {}
        terminate(): void {
          document.body.dataset["terminated"] = "yes";
        }
      },
    }),
  );
  await openFixture(page, "canvas");
  await page.getByLabel("Layout engine").selectOption("elk");
  await page.getByRole("button", { name: "Arrange", exact: true }).click();
  await page.getByRole("button", { name: "Cancel", exact: true }).click();
  await expect(page.locator(".layout-status")).toContainText("Arrangement cancelled");
  await expect(page.locator("body")).toHaveAttribute("data-terminated", "yes");
  await expect(page.getByRole("button", { name: "Undo", exact: true })).toBeDisabled();
});

test("Shared corridors separate fixed wires, follow obstacle drags and restore spacing", async ({
  page,
}) => {
  await openFixture(page, "canvas");
  const button = (name: string): Locator => page.getByRole("button", { name, exact: true });
  await button("Corridors").click();
  const spacing = page.getByRole("slider", { name: "Line spacing" });
  const path = page.locator('[data-id="temp"] .react-flow__edge-path');
  await expect(path).toHaveAttribute("d", / A /);
  const separated = await path.getAttribute("d");
  await page.mouse.move(0, 0);
  await expect(page.getByRole("main")).toHaveScreenshot("shared-corridors.png");
  await spacing.press("Home");
  await expect(path).not.toHaveAttribute("d", separated ?? "");
  await spacing.press("ArrowRight");
  await expect(spacing).toHaveValue("1");
  await expect(spacing).toHaveAttribute("aria-valuetext", "1 diagram unit");
  await button("File").click();
  await button("Save in browser").click();
  await button("Close").click();
  await page.reload();
  await expect(spacing).toHaveValue("1");
  await expect(spacing).toHaveAttribute("aria-valuetext", "1 diagram unit");
  await button("Move nodes").click();
  const before = await path.getAttribute("d");
  const obstacle = await page.locator('[data-id="processor"]').boundingBox();
  if (!obstacle) {
    throw new Error("Missing controller");
  }
  const x = obstacle.x + obstacle.width / 2,
    y = obstacle.y + 15;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x, y + 110, { steps: 8 });
  await expect(path).not.toHaveAttribute("d", before ?? "");
  await page.mouse.up();
  await button("Undo").click();
  await expect(path).toHaveAttribute("d", before ?? "");
});

test("Authoring creates ports and wires with pointer and keyboard controls", async ({ page }) => {
  await openFixture(page, "canvas");
  const button = (name: string): Locator => page.getByRole("button", { name, exact: true });
  await button("Author").click();
  await button("Clear diagram").click();
  const stage = page.locator(".flow-stage");
  const nodes = stage.locator(".react-flow__node");
  await expect(nodes).toHaveCount(0);
  for (const [name, x, direction, side] of [
    ["Supply", 140, "out", "E"],
    ["Load", 550, "in", "W"],
  ] as const) {
    await button("Elements").click();
    await page.getByLabel("Element name").fill(name);
    await button("Part").dragTo(stage, { targetPosition: { x, y: 210 } });
    await button("Ports").click();
    await page.getByLabel("Port name").fill(direction);
    await page.getByRole("combobox", { name: "Side", exact: true }).selectOption(side);
    await page.getByRole("combobox", { name: "Direction", exact: true }).selectOption(direction);
    await button("Add port").click();
  }
  await expect(nodes).toHaveCount(2);
  await button("Connect").click();
  await page.getByLabel("Connector label", { exact: true }).fill("power");
  const dots = stage.locator('.react-flow__handle[data-state][data-handleid^="port:"]');
  await expect(dots).toHaveCount(2);
  const start = await dots.first().boundingBox(),
    end = await dots.last().boundingBox();
  if (!start || !end) {
    throw new Error("Missing port handles");
  }
  await page.mouse.move(start.x + start.width / 2, start.y + start.height / 2);
  await page.mouse.down();
  await page.mouse.move(490, 385, { steps: 5 });
  await expect(dots.last()).toHaveAttribute("data-state", "valid");
  await expect(dots.first()).toHaveAttribute("data-state", "invalid");
  await page.mouse.move(end.x + end.width / 2, end.y + end.height / 2, { steps: 5 });
  await page.mouse.up();
  await expect(stage.locator(".react-flow__edge")).toHaveCount(1);
  await page.getByRole("combobox", { name: "To", exact: true }).selectOption({ label: "Load · N" });
  await button("Reconnect").click();
  await expect(page.getByRole("main")).toHaveScreenshot("authoring.png");
  await button("Delete").click();
  await expect(stage.locator(".react-flow__edge")).toHaveCount(0);
  await page
    .getByRole("combobox", { name: "From", exact: true })
    .selectOption({ label: "Supply · out" });
  await page
    .getByRole("combobox", { name: "To", exact: true })
    .selectOption({ label: "Load · in" });
  await button("Create connector").click();
  await expect(stage.locator(".react-flow__edge")).toHaveCount(1);
  await nodes.first().click();
  await nodes.first().focus();
  await page.keyboard.press("Control+d");
  await expect(nodes).toHaveCount(3);
  await page.keyboard.press("Control+z");
  await expect(nodes).toHaveCount(2);
  await page.keyboard.press("Control+y");
  await expect(nodes).toHaveCount(3);
});

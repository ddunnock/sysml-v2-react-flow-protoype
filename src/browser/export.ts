// SPDX-License-Identifier: MIT
// Copyright (c) 2026 David Dunnock <dunnoda@gmail.com>
/** Serialize a mounted DiagramSvg and rasterize it locally without external resources. */
import type { Size } from "#/model/node-layout.ts";

export function svgBlob(svg: SVGSVGElement): Blob {
  const xml = new XMLSerializer().serializeToString(svg);
  return new Blob([xml], { type: "image/svg+xml;charset=utf-8" });
}

/** Reject oversized allocations before creating a canvas. */
export function rasterSize(size: Size, scale = 1): Size {
  const width = Math.ceil(size.width * scale),
    height = Math.ceil(size.height * scale);
  if (
    !(
      width > 0 &&
      height > 0 &&
      scale > 0 &&
      width <= 16384 &&
      height <= 16384 &&
      width * height <= 32_000_000
    )
  ) {
    throw new RangeError("PNG exceeds the canvas limit. Reduce the scale or export SVG.");
  }
  return { width, height };
}
export async function pngBlob(svg: SVGSVGElement, scale = 1): Promise<Blob> {
  const { width, height } = rasterSize(
    { width: svg.width.baseVal.value, height: svg.height.baseVal.value },
    scale,
  );
  const url = URL.createObjectURL(svgBlob(svg));
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext("2d");
    if (!context) {
      throw new Error("Canvas rendering is unavailable.");
    }
    context.drawImage(image, 0, 0, width, height);
    return await new Promise<Blob>((resolve, reject) =>
      canvas.toBlob(
        (blob) => (blob ? resolve(blob) : reject(new Error("PNG encoding failed."))),
        "image/png",
      ),
    );
  } finally {
    URL.revokeObjectURL(url);
  }
}

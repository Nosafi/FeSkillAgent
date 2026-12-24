import { readFile, writeFile } from "node:fs/promises";
import pixelmatch from "pixelmatch";
import { PNG } from "pngjs";

export interface VisualComparison {
  mismatchRatio: number;
  width: number;
  height: number;
}

function normalize(image: PNG, width: number, height: number): PNG {
  const output = new PNG({ width, height });
  output.data.fill(255);
  PNG.bitblt(image, output, 0, 0, image.width, image.height, 0, 0);
  return output;
}

export async function compareVisualScreenshots(
  baselinePath: string,
  currentPath: string,
  diffPath: string,
): Promise<VisualComparison> {
  const [baselineBuffer, currentBuffer] = await Promise.all([
    readFile(baselinePath),
    readFile(currentPath),
  ]);
  const baseline = PNG.sync.read(baselineBuffer);
  const current = PNG.sync.read(currentBuffer);
  const width = Math.max(baseline.width, current.width);
  const height = Math.max(baseline.height, current.height);
  const normalizedBaseline = normalize(baseline, width, height);
  const normalizedCurrent = normalize(current, width, height);
  const diff = new PNG({ width, height });
  const mismatchedPixels = pixelmatch(
    normalizedBaseline.data,
    normalizedCurrent.data,
    diff.data,
    width,
    height,
    { threshold: 0.12, includeAA: false },
  );
  await writeFile(diffPath, PNG.sync.write(diff));
  return { mismatchRatio: mismatchedPixels / (width * height), width, height };
}

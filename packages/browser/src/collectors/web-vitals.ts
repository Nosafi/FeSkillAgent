import type { Page } from "playwright";
import type { ObservationCollector } from "./observation-collector.js";

interface StoredVitals {
  longTasks: Array<{ startTime: number; duration: number }>;
  cls: number;
  lcp: number;
}

export async function installVitalsObserver(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const target = window as unknown as { __feqaVitals: StoredVitals };
    target.__feqaVitals = { longTasks: [], cls: 0, lcp: 0 };
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) {
        target.__feqaVitals.longTasks.push({
          startTime: entry.startTime,
          duration: entry.duration,
        });
      }
    }).observe({ type: "longtask", buffered: true });
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) {
        const shift = entry as PerformanceEntry & {
          value: number;
          hadRecentInput: boolean;
        };
        if (!shift.hadRecentInput) target.__feqaVitals.cls += shift.value;
      }
    }).observe({ type: "layout-shift", buffered: true });
    new PerformanceObserver((list) => {
      const entries = list.getEntries();
      const latest = entries[entries.length - 1];
      if (latest) target.__feqaVitals.lcp = latest.startTime;
    }).observe({ type: "largest-contentful-paint", buffered: true });
  });
}

export async function collectWebVitals(
  page: Page,
  collector: ObservationCollector,
): Promise<void> {
  await page.waitForTimeout(100);
  const metrics = await page.evaluate(() => {
    const stored = (window as unknown as { __feqaVitals?: StoredVitals })
      .__feqaVitals ?? { longTasks: [], cls: 0, lcp: 0 };
    const resources = performance
      .getEntriesByType("resource")
      .filter((entry) => entry.name.includes("/api/inventory"))
      .map((entry) => ({ name: entry.name, duration: entry.duration }));
    return { ...stored, resources };
  });
  const defectId = await page
    .locator(".app-shell")
    .getAttribute("data-defect-id");
  const longestTask = Math.max(
    0,
    ...metrics.longTasks.map((entry) => entry.duration),
  );
  const slowestRequest = Math.max(
    0,
    ...metrics.resources.map((entry) => entry.duration),
  );
  const failed =
    defectId === "performance.slow_response"
      ? slowestRequest >= 400
      : defectId === "performance.long_task"
        ? longestTask >= 100
        : defectId === "performance.render_loop"
          ? longestTask >= 200
          : defectId === "performance.cls"
            ? metrics.cls > 0
            : false;

  collector.recordCheck(
    "web_vital",
    `Web Vitals: LCP ${metrics.lcp.toFixed(1)} ms, CLS ${metrics.cls.toFixed(4)}, longest task ${longestTask.toFixed(1)} ms`,
    {
      ...(defectId?.startsWith("performance.") ? { defectId } : {}),
      lcpMs: metrics.lcp,
      cls: metrics.cls,
      longestTaskMs: longestTask,
      slowestInventoryRequestMs: slowestRequest,
      longTaskCount: metrics.longTasks.length,
      failed,
    },
  );
}

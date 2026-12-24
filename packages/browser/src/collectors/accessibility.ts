import AxeBuilder from "@axe-core/playwright";
import type { Page } from "playwright";
import type { ObservationCollector } from "./observation-collector.js";

export async function collectAccessibility(
  page: Page,
  collector: ObservationCollector,
): Promise<void> {
  const results = await new AxeBuilder({ page }).analyze();
  for (const violation of results.violations) {
    collector.recordCheck(
      "a11y",
      `Accessibility violation ${violation.id}: ${violation.help}`,
      {
        defectId: `a11y.${violation.id}`,
        violationId: violation.id,
        impact: violation.impact,
        nodes: violation.nodes.slice(0, 3).map((node) => ({
          target: node.target,
          html: node.html.slice(0, 500),
          failureSummary: node.failureSummary,
        })),
      },
    );
  }
}

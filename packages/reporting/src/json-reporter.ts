import { reportSchema, type Report } from "@feqa/contracts";

export function serializeJsonReport(report: Report): string {
  return JSON.stringify(reportSchema.parse(report), null, 2);
}

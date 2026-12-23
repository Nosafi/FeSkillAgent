export function logRunnerEvent(
  event: string,
  fields: Record<string, string | number | undefined>,
): void {
  console.log(
    JSON.stringify({
      timestamp: new Date().toISOString(),
      event,
      ...fields,
    }),
  );
}

/**
 * `attachment` header for a download: never render uploaded content inline in our origin.
 * `filename` must be plain ASCII for old clients; `filename*` carries the real (UTF-8) name.
 */
export function attachmentDisposition(fileName: string): string {
  const ascii = fileName.replace(/[^\x20-\x7e]/g, '_').replace(/["\\]/g, '_');
  return `attachment; filename="${ascii}"; filename*=UTF-8''${encodeURIComponent(fileName)}`;
}

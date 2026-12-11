/**
 * Extension point: is a CV attached to an active application? Implemented by the
 * applications module (global) so documents never imports applications, which
 * imports documents: same pattern as APPLICATION_ACCESS_CHECKER in students.
 */
export const DOCUMENT_USAGE_CHECKER = Symbol('DOCUMENT_USAGE_CHECKER');

export interface DocumentUsageChecker {
  /** True while an application that is not WITHDRAWN or REJECTED was submitted with this CV. */
  isCvInActiveUse(documentId: string): Promise<boolean>;
}

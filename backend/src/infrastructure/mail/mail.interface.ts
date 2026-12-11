/** Injection token. Services depend on MailService, never on a concrete driver. */
export const MAIL_SERVICE = Symbol('MAIL_SERVICE');

export interface MailMessage {
  to: string;
  subject: string;
  text: string;
  html?: string;
}

/**
 * Outgoing email port. Driver: console now (prints to the log), SMTP or a provider
 * later, chosen by MAIL_DRIVER. Email will mostly be sent from domain-event
 * listeners (e.g. company.verified), not from business services directly.
 */
export interface MailService {
  send(message: MailMessage): Promise<void>;
}

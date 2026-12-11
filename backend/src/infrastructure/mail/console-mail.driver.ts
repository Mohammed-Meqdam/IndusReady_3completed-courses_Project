import { Logger } from '@nestjs/common';
import { MailMessage, MailService } from './mail.interface';

/** Development driver: logs the email instead of sending it. */
export class ConsoleMailDriver implements MailService {
  private readonly logger = new Logger('Mail');

  send(message: MailMessage): Promise<void> {
    // The body is logged on purpose in development (e.g. to click a reset link);
    // a real driver must never log bodies, because they can contain tokens.
    this.logger.log(
      { to: message.to, subject: message.subject, text: message.text },
      `Email (not sent, console driver): ${message.subject}`,
    );
    return Promise.resolve();
  }
}

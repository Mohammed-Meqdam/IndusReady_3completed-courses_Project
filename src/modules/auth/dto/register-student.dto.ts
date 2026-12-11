import { EmailField, NameField, NewPasswordField } from './credentials.fields';

export class RegisterStudentDto {
  @EmailField() email: string;
  @NewPasswordField() password: string;
  @NameField('Amina') firstName: string;
  @NameField('Example') lastName: string;
}

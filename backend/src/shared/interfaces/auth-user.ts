import { AccountStatus, Role } from '../constants';

/**
 * The authenticated caller, attached to the request by the auth guards and read
 * with @CurrentUser(). Loaded from the user store on every request (not just
 * decoded from the token), so role and status changes apply immediately.
 */
export interface AuthUser {
  id: string;
  email: string;
  role: Role;
  status: AccountStatus;
}

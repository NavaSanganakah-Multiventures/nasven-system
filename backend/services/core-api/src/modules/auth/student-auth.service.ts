/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Student Self-Registration Service (Backward Compatible Wrapper)
 * Routes directly to universal AuthService.register per Rule 02.5.
 */

import { AuthService } from './auth.service';

export class StudentAuthService {
  public static async registerStudent(params: {
    fullName: string;
    email: string;
    password: string;
    phone?: string;
  }) {
    return AuthService.register({
      ...params,
      role: 'STUDENT',
      portal: 'lms',
    });
  }
}

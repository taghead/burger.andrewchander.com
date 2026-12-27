import { AbstractControl, ValidationErrors, ValidatorFn } from '@angular/forms';

/** Minimum length for new passwords. Matches GOTRUE_PASSWORD_MIN_LENGTH in docker-compose.yml. */
export const MIN_PASSWORD_LENGTH = 10;
/** The auth server (bcrypt) rejects passwords longer than 72 bytes of UTF-8. */
export const MAX_PASSWORD_BYTES = 72;

const encoder = new TextEncoder();

export function maxUtf8Bytes(max: number): ValidatorFn {
  return (control: AbstractControl): ValidationErrors | null => {
    const bytes = encoder.encode(String(control.value ?? '')).length;
    return bytes > max ? { maxbytes: { max, actual: bytes } } : null;
  };
}

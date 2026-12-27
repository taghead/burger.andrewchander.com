import { FormControl } from '@angular/forms';
import { MAX_PASSWORD_BYTES, maxUtf8Bytes } from './password-rules';

describe('maxUtf8Bytes', () => {
  const v = maxUtf8Bytes(MAX_PASSWORD_BYTES);
  it('counts bytes, not characters', () => {
    expect(v(new FormControl('a'.repeat(72)))).toBeNull();
    expect(v(new FormControl('a'.repeat(73)))).not.toBeNull();
    // 'é' is 2 bytes in UTF-8: 37 of them = 74 bytes, over the limit.
    expect(v(new FormControl('é'.repeat(37)))).not.toBeNull();
    expect(v(new FormControl('é'.repeat(36)))).toBeNull();
  });
});

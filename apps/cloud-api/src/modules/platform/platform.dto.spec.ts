import { describe, expect, it } from 'vitest';
import { registerSchoolEndpointSchema } from './platform.dto';

describe('registerSchoolEndpointSchema', () => {
  it('accepts a credential-free HTTPS API origin', () => {
    expect(registerSchoolEndpointSchema.parse({ endpoint: 'https://api.school.example.edu' })).toEqual({
      endpoint: 'https://api.school.example.edu',
    });
  });

  it.each([
    'http://api.school.example.edu',
    'https://user:password@api.school.example.edu',
    'https://api.school.example.edu?token=secret',
    'https://api.school.example.edu#fragment',
    'https://localhost:3000',
  ])('rejects unsafe or non-HTTPS endpoint %s', (endpoint) => {
    expect(registerSchoolEndpointSchema.safeParse({ endpoint }).success).toBe(false);
  });
});

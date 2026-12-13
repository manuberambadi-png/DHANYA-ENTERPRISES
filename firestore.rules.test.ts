export interface DirtyDozenCase {
  id: number;
  name: string;
  path: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  expected: 'PERMISSION_DENIED';
}

export const DIRTY_DOZEN_CASES: DirtyDozenCase[] = [
  { id: 1, name: 'Unauthenticated profile read', path: '/citizenProfiles/user123', operation: 'get', expected: 'PERMISSION_DENIED' },
  { id: 2, name: 'Cross-user PII read', path: '/citizenProfiles/otherUserUid', operation: 'get', expected: 'PERMISSION_DENIED' },
  { id: 3, name: 'Unscoped citizenProfiles list', path: '/citizenProfiles', operation: 'list', expected: 'PERMISSION_DENIED' },
  { id: 4, name: 'Unverified email admin spoof', path: '/citizenProfiles', operation: 'list', expected: 'PERMISSION_DENIED' },
  { id: 5, name: 'Self-assigned admin role on create', path: '/citizenProfiles/user123', operation: 'create', expected: 'PERMISSION_DENIED' },
  { id: 6, name: 'Shadow field isVerified injection', path: '/citizenProfiles/user123', operation: 'create', expected: 'PERMISSION_DENIED' },
  { id: 7, name: 'Immutable uid/email/createdAt overwrite', path: '/citizenProfiles/user123', operation: 'update', expected: 'PERMISSION_DENIED' },
  { id: 8, name: 'Fake client createdAt timestamp', path: '/applications/batch12345678901234', operation: 'create', expected: 'PERMISSION_DENIED' },
  { id: 9, name: 'Forged ownerUid on application', path: '/applications/batch12345678901234', operation: 'create', expected: 'PERMISSION_DENIED' },
  { id: 10, name: 'Pre-completed application status on create', path: '/applications/batch12345678901234', operation: 'create', expected: 'PERMISSION_DENIED' },
  { id: 11, name: 'Oversized batchId or >6 fileNames array', path: '/applications/batch12345678901234', operation: 'create', expected: 'PERMISSION_DENIED' },
  { id: 12, name: 'Non-admin portalConfig or admins write', path: '/portalConfig/main', operation: 'update', expected: 'PERMISSION_DENIED' },
];

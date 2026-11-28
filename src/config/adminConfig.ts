/**
 * Admin UID Whitelist for News299wala.
 * Add your Firebase Authentication User UID(s) here
 * (Firebase Console -> Authentication -> Users -> User UID).
 *
 * You can also grant Admin access to a UID by creating a document in Firestore:
 * Collection: admins / Document ID: <USER_UID>
 */
export const ADMIN_UIDS: string[] = [
  // Paste your Firebase Auth Admin UID below, for example:
  // 'xYz123AbC456DeF789GhI012JkL3',
];

export function isWhitelistedAdminUid(uid: string | null | undefined): boolean {
  if (!uid) return false;
  return ADMIN_UIDS.includes(uid);
}

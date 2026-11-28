/**
 * Admin UID Whitelist for News299wala.
 */
export const ADMIN_UIDS: string[] = [
  'eLHafNfq8UaXBKnt79BUF1sTyx72',
];

export function isWhitelistedAdminUid(uid: string | null | undefined): boolean {
  if (!uid) return false;
  return ADMIN_UIDS.includes(uid);
}

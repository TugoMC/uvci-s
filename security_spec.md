# Security Specification: GestionHeures UVCI

## 1. Data Invariants
- An `activity` must be linked to a valid `teacherId`, `courseId`, and `resourceId`.
- An `activity` cannot be validated by the person who created it (if we implement self-declaration).
- Only Admins and Secretaries can change the `status` of an activity.
- Teachers can only see their own activities unless they are admins.

## 2. The Dirty Dozen Payloads (Rejection Targets)
1. **Identity Spoofing**: Attempt to create a teacher record with a different email than the auth user (if self-registering).
2. **Role Escalation**: Attempt to update `users/{uid}` to set `role: 'admin'`.
3. **Ghost Field**: Adding `isVerified: true` to a teacher record.
4. **Invalid ID**: Using a 1MB string as a `courseId`.
5. **Update Gap**: Updating an activity's `hours` after it has been validated.
6. **Relational Sync**: Creating an activity for a non-existent course.
7. **Size Violation**: A resource title longer than 500 characters.
8. **Status Shortcut**: Creating an activity with status `validated`.
9. **PII Leak**: A teacher reading another teacher's phone number without permission.
10. **Query Scraping**: Listing all users without specifying a role filter.
11. **Negative Hours**: Creating an activity with `hours: -10`.
12. **Future Date**: Creating an activity with a date in 2030.

## 3. Test Runner (Draft Logic)
The `firestore.rules.test.ts` would verify these rejections.

```ts
// Example test case logic
it('should deny a teacher from changing activity status', async () => {
  const teacherAuth = { uid: 'teacher123', email: 't@uvci.edu.ci' };
  const db = testEnv.authenticatedContext('teacher123').firestore();
  await assertFails(updateDoc(doc(db, 'activities', 'act1'), { status: 'validated' }));
});
```

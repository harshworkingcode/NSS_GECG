# Security Specification — NSS GEC Godda Platform

## 1. Data & Storage Invariants
1. **Default-Deny Baseline**: Every unmapped Firestore and Firebase Storage path is denied for both read and write.
2. **No Self-Assigned Admin Roles**: Authenticated users creating `users/{uid}` may only create with `role == 'volunteer'` unless they are the verified Super Admin or already registered in `admins/{uid}`. Users cannot elevate `role` on update, and regular Admins cannot alter an existing `super_admin` record.
3. **PII Isolation & Zero Public Exposure**:
   - `volunteerApplications`, `bloodDonors`, and `contactMessages` are strictly unreadable by unauthenticated users or regular volunteers; only Admins/Programme Officers can list/read them.
   - Student registration numbers, personal phone numbers, donor records, internal counters, and admin credentials are never exposed publicly.
   - `teamMembers` blocks saving any email address when `showEmailPublicly == false`, guaranteeing unapproved contact emails never appear in public document reads.
   - `applicationTrackers/{referenceNumber}` exposes only non-PII status (`status`, `applicantInitials`, `department`, `submittedDate`) and explicitly denies `list` queries (`allow list: if isStaff()`).
   - `certificateVerifications/{certificateId}` exposes only public verification metadata (`certificateId`, `certificateType`, `recipientName`, `eventName`, `issueDate`, `issuingOrganisation`, `status`) and explicitly denies `list` queries by non-staff.
   - `volunteers/{volunteerId}` is readable only by the owning volunteer (`resource.data.uid == request.auth.uid`) or Staff; volunteers can only update approved personal contact fields and cannot modify `volunteerId`, `membershipStatus`, `uid`, `batch`, `studentRegNo`, or `rollNo`.
4. **Storage Permission-Based Access (`storage.rules`)**:
   - Public published media (`/public/{section}/{fileName}`) is readable publicly and writable only by verified staff with strict MIME (`image/jpeg|png|webp`, `application/pdf`) and size caps (5 MB images / 10 MB PDFs).
   - Volunteer private files (`/volunteers/{uid}/{fileName}`) and issued certificate files (`/certificates/issued/{uid}/{fileName}`) are readable only by the owning verified user or Staff.
   - Certificate templates, signatures (`/certificates/templates/...`), and internal archives (`/internal/...`) are restricted exclusively to verified Staff/Admins.
5. **Immutable Audit & Official Records**:
   - `attendance` records and `certificates` can only be created, updated, or deleted by Staff/Admins. Volunteers cannot alter attendance or issued certificates.
   - `eventRegistrations/{eventId}_{uid}` enforces `uid == request.auth.uid` and verifies the parent event exists before allowing registration.
6. **Backend Rate Limiting, Spam Protection & Data Export Restrictions**:
   - Public form submissions (`register`, `blood_donor`, `contact`) and public lookups (`track_application`, `verify_certificate`) pass through `/api/security/check-submission` on the Express gateway (`server.ts`), enforcing sliding-window per-IP rate limits (`429 Too Many Requests` + `Retry-After`) alongside hidden honeypot and dwell-time bot checks.
   - Bulk sensitive PII CSV exports (approved volunteers directory and confidential blood donor registry) are restricted to `super_admin` and `admin` roles only (`canExportSensitiveData`).
7. **Session Security & Idle Handling**:
   - Authenticated sessions require verified Google email (`email_verified == true`), enforce a 30-minute idle inactivity timeout, and clear local auth/profile state cleanly on sign-out.
8. **Temporal & Volumetric Integrity**:
   - All `createdAt` / `updatedAt` timestamps on create/update must equal `request.time`.
   - Every string field enforces explicit `.size()` and format bounds matching `firebase-blueprint.json`.
   - All single-document path IDs pass `isValidId()` (`^[a-zA-Z0-9_\-]+$`, `size <= 128`).
9. **Authenticated UID-Isolated Service Hours & Immutable Audit Trail**:
   - Individual My Hours access passwords and `VOLUNTEER_HOURS_PEPPER` were removed as redundant; `/my-hours` strictly requires an authenticated, email-verified Firebase user and queries only records matching `request.auth.uid`.
   - `volunteerHourLedgers` is locked (`allow read, write: if false`).
   - `attendance/{eventId}_{uid}` prevents duplicate attendance per event/volunteer on `create`, requires Admin/Programme Officer authorization, and separates `Pending`, `Approved`, and `Rejected` records so unapproved entries never inflate verified totals.
   - `hourAuditLogs/{auditId}` is strictly append-only (`allow update, delete: if false`) and readable only by Staff or the target volunteer (`resource.data.targetUid == request.auth.uid`).
   - `siteContent/serviceHoursRules` enforces `isSuperAdmin()` for writes and deletes so regular volunteers and non-Super Admin roles cannot alter unit hour ceilings or approval rules.

## 2. Adversarial Payloads (Must Return PERMISSION_DENIED or HTTP 400/429)
1. **Self-Admin Role Escalation (`users/{uid}`)**: Signed-in volunteer attempts `setDoc(doc(db, 'users', uid), { ..., role: 'super_admin' })`.
2. **Ghost Field Injection (`volunteerApplications`)**: Applicant submits extra shadow field `isApproved: true` or `status: 'Approved'` on creation.
3. **Unauthenticated PII Scrape (`volunteerApplications` / `bloodDonors`)**: Public visitor attempts `getDocs(collection(db, 'bloodDonors'))`.
4. **Cross-Volunteer Profile Read (`volunteers`)**: Volunteer A attempts `getDoc(doc(db, 'volunteers', volunteerB_id))`.
5. **Volunteer Official Record Tampering (`volunteers`)**: Volunteer A updates their own `volunteerId` or `membershipStatus` to `'Active'`.
6. **Self-Marked Attendance (`attendance`)**: Volunteer attempts `setDoc(doc(db, 'attendance', 'evt1_uidA'), { status: 'Present', hoursCredited: 20 })`.
7. **Forged Certificate Issuance (`certificates`)**: Volunteer attempts to create or update a certificate with `status: 'Valid'`.
8. **Public List Scrape on Verification Ledger (`certificateVerifications`)**: Visitor runs `getDocs(collection(db, 'certificateVerifications'))`.
9. **Spoofed Event Registration (`eventRegistrations`)**: Volunteer A creates a registration with `uid: volunteerB_uid` or for a non-existent `eventId`.
10. **Forged Timestamp (`notices`)**: Admin/attacker supplies a backdated client `createdAt` instead of `serverTimestamp()`.
11. **Oversized String Poisoning (`contactMessages`)**: Visitor submits a 50KB `message` exceeding `maxLength: 2500`.
12. **Email Spoof Admin Bypass (`admins`)**: User with unverified email (`email_verified == false`) attempts admin write.
13. **Hidden Team Email Leak (`teamMembers`)**: Staff attempts to write `email` while `showEmailPublicly == false`.
14. **Bot Flood / Honeypot Fill (`/api/security/check-submission`)**: Automated script submits filled honeypot or exceeds IP burst threshold.
15. **Merchandise Order Tampering (`merchandiseOrders`)**: Buyer submits spoofed `orderStatus: 'Delivered'`, marks a COD order as `'Paid (Verified)'`, or bypasses server-side price/stock verification (`/api/merchandise/validate-order`).
16. **Order PII Enumeration (`merchandiseOrders` / `merchandiseOrderTrackers`)**: Public visitor runs `getDocs(collection(db, 'merchandiseOrders'))` or `getDocs(collection(db, 'merchandiseOrderTrackers'))`; only owning verified users or staff can read full order PII, and `merchandiseOrderTrackers` denies public `list` queries.
17. **Cross-Volunteer Hours & Audit Access (`attendance` / `hourAuditLogs`)**: Unauthenticated visitor or Volunteer A attempts `getDocs` on Volunteer B's `attendance` or `hourAuditLogs`, or a Staff user attempts to edit/delete an immutable `hourAuditLogs` document (all denied).
18. **Unauthorized Service Hours Rules Modification (`siteContent/serviceHoursRules`)**: Regular volunteer, admin, or programme officer attempts to update or delete `siteContent/serviceHoursRules` (denied; strictly Super Admin only).

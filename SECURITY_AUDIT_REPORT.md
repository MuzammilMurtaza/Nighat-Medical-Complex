# Security audit report

The migration keeps Express authorization authoritative. Browser route protection provides navigation feedback, while API middleware validates staff or appointment access for every sensitive operation.

- Staff authentication requires an existing bcrypt-backed account with a recognized staff role. The development fallback and synthetic login identity were removed. Production refuses startup without a configured MongoDB URI and a session secret of at least 32 characters.
- Same-origin staff and patient requests use audience-scoped HttpOnly cookies. Patient and staff writes retain their request headers, production cookies use Secure and SameSite settings, and nonconfigured CORS origins receive no credentialed CORS allowance.
- React renders user-controlled content as text, including chat formatting. Production Helmet adds a content security policy. Styles allow inline attributes used by chart layout. Sensitive keys remain in short-lived client memory and are excluded from query persistence and request logs.
- Appointment access is checked against its hashed access key and active session grants. The staff API and report downloads reject anonymous calls, and cookie rotation or logout invalidates the respective access. Staff-assisted recovery can replace an old appointment key after identity verification.
- The medical report endpoint validates ownership, content signature, MIME type, extension, and the configured size limit. Multer 2 receives files through the existing storage engine. Public direct storage URLs are unavailable.
- The appointment model retains the atomic active-slot index and booking service. No bulk or destructive data migration ran.

The test suite covers cross-patient reads and writes, unsigned webhook requests, retired placeholder verification, report spoofing, concurrent bookings and staff authentication. This is an application-level review. It does not constitute regulatory certification, external penetration testing or evaluation of a production reverse proxy. File signatures do not replace malware scanning. Disabled AI and messaging remain disabled unless explicitly configured.


# Staff account setup

Configure the target database in the backend environment and run `npm run create-admin` from a trusted operator terminal. Enter a unique username, email, and a password twice. The password input is masked. Use at least 14 characters and at most 72 UTF-8 bytes. The default provisioned role is administrator. Set `NMC_STAFF_ROLE` to `doctor` or `staff` when provisioning those roles. The CLI refuses duplicate names and addresses and stores a bcrypt hash.

Use `npm run staff-account -- reset`, `npm run staff-account -- deactivate`, or `npm run staff-account -- activate` to manage an existing account. These operations invalidate existing sessions. Use a secret manager for the noninteractive `NMC_STAFF_USERNAME`, `NMC_STAFF_EMAIL`, and `NMC_STAFF_PASSWORD` variables when necessary. Do not pass passwords as command-line arguments. Remove temporary environment credentials after use.

Confirm the first administrator can sign in and reach the staff overview using HTTPS. Protect operator database credentials separately from staff portal accounts. The audit provisioned accounts only in isolated databases.

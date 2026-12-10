# AI assistant audit

Manual, staff and assistant bookings share the booking service. Cookie-backed chat history and audience isolation remain in place. Appointment management reads through the verified appointment scope. The shared service rejects terminal reschedules. The audit removed patient attribution and verbose database messages from operational service logs.

Tests cover English, Urdu and Roman Urdu, synthetic provider consent and minimization, local medical-advice handling, AI booking, report attachments through scoped report endpoints, signed webhook behavior, and unauthenticated conversation history rejection. Live inference, real WhatsApp delivery, every historical conversation state, and dedicated concurrent AI-versus-manual terminal mutation scenarios were outside the executed checks. External integrations were kept disabled outside test fixtures.

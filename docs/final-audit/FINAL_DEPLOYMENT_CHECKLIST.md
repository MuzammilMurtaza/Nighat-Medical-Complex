# Final deployment checklist

- Verify the final lockfiles against current advisories and use a supported Node.js release.
- Provision the real administrator and verify least-privilege staff role access.
- Set the MongoDB URI, stable high-entropy JWT secret, bind address and exact frontend origin for the target deployment.
- Terminate TLS at a trusted reverse proxy. Configure `NMC_TRUST_PROXY` only for its exact trusted address or subnet. Verify Secure cookies, request IP handling, CSP and rate limits on the real topology.
- Route the live probe to `/api/health` and readiness probe to `/api/ready`. Exercise graceful restart and draining.
- Restrict reports to private persistent storage. Validate upload and download permissions and put malware scanning into the real-data intake process.
- Produce an encrypted point-in-time MongoDB backup plus matching protected report storage snapshot. Restore them into isolated infrastructure and verify records, owner links, attachments and indexes before authorizing deployment.
- Keep external integrations disabled unless separately authorized. Verify scheduled jobs run once when adding replicas.
- Record a deployable pre-change application artifact and configuration. Roll back the application and build together without restoring old data over new writes. Disable writes and follow the tested restore process if data recovery is required.
- Close the application and environment gaps listed in the readiness report before admitting real patient traffic.

# Claude usage integrations

The organization and usage endpoints are private claude.ai interfaces. Authentication, organization selection and response fields may change without notice. The extension tries an open Claude tab first and falls back to a credentialed worker request. Unrecognized responses leave the previous reading intact. Local diagnostics include a redacted schema and timestamps.

The reply reader requires the optional scripting permission. It wraps fetch in the page's MAIN world, examines a bounded clone of selected responses and forwards usage readings to the extension. Page scripts can interfere with that bridge. The Connect protobuf field layout is unverified and can silently misidentify a limit. Treat displayed numbers as advisory and never use them for billing or enforcement.

Users can turn off endpoint auto-sync and the reply reader separately in Settings. Manual refresh can still contact the endpoint. Before publishing, review provider and store requirements, verify parsing against sanitized samples and disable affected integrations if their assumptions no longer hold.

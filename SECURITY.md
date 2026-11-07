# Security

This is a personal project under active iteration. Automated tests and targeted checks do not constitute a full security audit.

## Design

- Telegram `initData` is verified on the server before private profile, preference or saved-job access. Ownership comes from the verified identity, not a caller-supplied user ID.
- Private Supabase tables are closed to browser roles. The server service role remains a privileged credential and must never be placed in frontend code.
- SQL search uses arguments to static SQL. The local SQLite adapter uses bound values. Country/filter values are validated against allowed choices.
- Webhook requests and internal workers use separate secret headers. Public catalog routes do not require a personal account.
- Environment files, runtime databases, user data and dependency directories are excluded from Git. No CV upload or automatic job application is implemented.

## Running your own instance

Use your own bot, backend and frontend origin. Keep production credentials out of test fixtures and issue reports. Review RLS, server authorization, dependency updates, third-party terms, backup retention and deployment settings when changing the code.

If a credential is exposed, revoke or rotate it at its provider; removing a file from the latest commit does not remove it from history.

## Reporting a vulnerability

Do not put tokens, user records or exploit details into a public issue. Use GitHub private vulnerability reporting if it is enabled for the repository. Otherwise open a minimal issue asking the maintainer for a private contact channel, without sensitive details. There is no promised response SLA or bug-bounty program.

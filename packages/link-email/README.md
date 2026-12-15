# advisers-link-email

Private, **unpublished** Link provider library for Advisers: read-only IMAP ingestion
and draft-only email transport. It implements the LinkProvider surface, but it is
**not wired into the `advisers` CLI** in 0.5.3: the CLI's `capture --from-imap` uses
its built-in `lib/mail-imap.js` path and no CLI or `dsh-advisers` module imports this
package. Treat it as a library for future or external consumers; the package has no
CLI of its own and is not published to npm.

- `ImapSource`: read-only IMAP client (EXAMINE + UID FETCH BODY.PEEK[]), restart-safe
  UID cursor, no write commands; never sends mail.
- `EmailDraftTransport`: creates draft messages only (available to library callers,
  not used by the CLI); no autonomous sending.
- Credentials come from environment variables; nothing is persisted by the package.

## License

Software: [PolyForm Noncommercial License 1.0.0](https://github.com/PerryLink/advisers/blob/main/LICENSE)
(SPDX `PolyForm-Noncommercial-1.0.0`); see the repository
[LICENSE](https://github.com/PerryLink/advisers/blob/main/LICENSE),
[NOTICE](https://github.com/PerryLink/advisers/blob/main/NOTICE) and
[THIRD-PARTY-NOTICES.md](https://github.com/PerryLink/advisers/blob/main/THIRD-PARTY-NOTICES.md).
Source-available, not open source and not an OSI-approved open source license.
This package is private and is not distributed on npm.

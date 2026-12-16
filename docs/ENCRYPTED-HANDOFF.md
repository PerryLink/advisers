# Encrypted handoff / whole-home export

> Status: **0.6.0 feature (released; unchanged in 0.7.0)** ships the `advisers handoff` CLI (local continuation
> objects; see [HANDOFF.md](HANDOFF.md)). It does **not** encrypt handoffs at
> rest. This page documents the older encrypted whole-home export
> (`export --all --encrypted`), which is unrelated to handoff claim and is
> still the shipped encrypted file export. The opt-in encrypted portable bundle
> is a separate transport feature: `export --bundle <dir> --encrypted` with
> `ADVISERS_BUNDLE_PASSPHRASE` (see [PORTABILITY.md](PORTABILITY.md)).

```sh
ADVISERS_EXPORT_PASSPHRASE='at least 8 chars' \
  advisers export --all --encrypted --out handoff.enc.json

ADVISERS_EXPORT_PASSPHRASE='at least 8 chars' \
  advisers import handoff.enc.json --replace
```

- AES-256-GCM, scrypt key derivation (N=16384, r=8, p=1), random salt/IV per export.
- Envelope is self-describing JSON; plaintext never appears in the file.
- The passphrase is read from `ADVISERS_EXPORT_PASSPHRASE` and is not written to
  disk or logs by Advisers.
- `import` replaces the local ledger and writes a timestamped `import-backup-*.db`
  before doing so; SQLite-only tables in a `--all` export are not merged (warning).
- This is an **encrypted handoff/backup**, not automatic at-rest database
  encryption. Full secret-matter at-rest encryption would require a SQLCipher-like
  store and is not claimed by this build.
- The encrypted bundle (`--bundle --encrypted`) encrypts the payload with the same
  vault envelope/conventions but its manifest metadata and file names remain
  plaintext; neither feature is a signature, notarization or trusted timestamp.

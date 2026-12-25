# advisers-bridge-hermes

Expose **Advisers** to the [Hermes Agent messaging gateway](https://hermes-agent.nousresearch.com/docs/user-guide/messaging)
through the Hermes **bridge-adapter** JSON-file contract.

Hermes owns the platform adapters (Telegram, Feishu, WeCom, Slack, Discord,
Email, …), allowlists/pairing, slash commands, threads, approvals and delivery
ledger. Advisers only exchanges JSON files.

`0.8.0` is the current lockstep release (2026-12-25), with the software moved to Apache-2.0 and TOS v2026.12.1; the bridge JSON-file contract is unchanged from 0.3.2. The 0.7.0 receipt-acceptance manifest mapping and full Chinese error hints (and the 0.6.0 handoff, delivery acceptance, CSV import, encrypted bundles, verify.html, disclosures) are CLI/local surfaces; this bridge adds no tool, network path or write surface. `0.5.3` was a metadata-only patch; `0.5.2` added the fail-closed safety backup and `sync pull --json` in `advisers`.

```
Hermes gateway  <->  bridge-adapter  <->  inbox/outbox JSON  <->  advisers bridge
```

## Use

1. Install the Hermes `bridge-adapter` plugin and set `BRIDGE_DIR`.
2. Start Advisers:

```sh
advisers bridge --dir "$BRIDGE_DIR" --name advisers
```

3. The bridge writes `registry/advisers.yaml`, `status/advisers/status.json`,
   consumes `inbox/advisers/*.json`, and writes `outbox/advisers/*.json`.

## Contract

Inbox (Hermes -> Advisers): `id`, `sender`, `sender_name`, `text`, `timestamp`,
`chat {id,type,thread_id}`, `attachments`, `reply_to`.
Outbox (Advisers -> Hermes): `id`, `target` (`advisers~<chatId>`), `text`,
`thread_id`, `reply_to`, `attachments`, `metadata.idempotencyKey`.

Dedupe is the bridge `id`; Advisers persists it in SQLite `seen_events` so a
restart does not replay. Delivery is at-least-once by design.

## Why a bridge, not 20 adapters

Hermes already has the per-platform work (auth, reconnect, media, cards,
approval UX, pairing, delivery ledger). Rebuilding that for each platform is
the wrong layer. The bridge is one file contract; Advisers keeps its Link SPI
for standalone email/Feishu.

## License

Software: [Apache License 2.0](LICENSE) (SPDX `Apache-2.0`); see [LICENSE](LICENSE) and
[NOTICE](NOTICE). An OSI-approved open source license; commercial use, including paid
client work, is permitted without a separate commercial license.

Documentation, evaluation data and design materials of the repository are licensed under
[CC BY-NC-SA 4.0](https://github.com/PerryLink/advisers/blob/main/LICENSE-DOCS); this
package README ships with the software and is covered by Apache-2.0. Third-party
components keep their own licenses: [THIRD-PARTY-NOTICES.md](THIRD-PARTY-NOTICES.md).

Versions published before 0.8.0 keep their original licenses (MIT; Apache-2.0 for
`advisers@0.2.0-preview.71`; PolyForm Noncommercial 1.0.0 for 0.2.0 through 0.7.x); the
change is not retroactive. See the repository LICENSING.md, LICENSE-DOCS and NOTICE.

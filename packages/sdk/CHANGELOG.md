# @webacy-xyz/sdk

## 2.4.1

### Patch Changes

- Updated dependencies [[`7e4ad57`](https://github.com/Webacy-Prod/sdk/commit/7e4ad57721fe8f51635f4e7fcadc963dfa26a215)]:
  - @webacy-xyz/sdk-threat@3.4.1

## 2.4.0

### Minor Changes

- [#69](https://github.com/Webacy-Prod/sdk/pull/69) [`d012f87`](https://github.com/Webacy-Prod/sdk/commit/d012f879b79ce8e239e45fceca3b563a7516115a) Thanks [@Ignusmart](https://github.com/Ignusmart)! - Scan: type the Solana pre-sign scan (WEB-6929). `scan.scanTransaction` accepts `chain: 'sol'` with a base64 serialized transaction as `tx.raw` (legacy or v0, at most 1232 bytes, checked before the request) and returns `ScanSolanaResponse`: the EVM shape plus `hash` (`base58(sha256(message bytes))`) and, when the simulation reverts or moves no balances, `unverified`, `simulationReverted` and `revertReason`; no `descriptor` / `public_key_id`, `block` is `null`. New exports `ScanSolanaTransactionRequest` and `ScanSolanaResponse`; `ScanAssetChangeSource` adds `solana_simulate`. EVM typing is unchanged: the EVM overload is declared first, so an untyped (`any`) request still returns `ScanResponse`.

  The Solana scan is behind a server-side flag and not enabled for customers yet: until it is, the API answers 400 "Transaction simulation is not enabled for Solana".

### Patch Changes

- Updated dependencies [[`d012f87`](https://github.com/Webacy-Prod/sdk/commit/d012f879b79ce8e239e45fceca3b563a7516115a)]:
  - @webacy-xyz/sdk-threat@3.4.0

## 2.3.0

### Minor Changes

- [#70](https://github.com/Webacy-Prod/sdk/pull/70) [`6d751d0`](https://github.com/Webacy-Prod/sdk/commit/6d751d020f2f3b8c40d15b3c4e990d162351349d) Thanks [@Ignusmart](https://github.com/Ignusmart)! - `RateLimitError` reads the 429 body and stops retrying quota and compute unit limits (WEB-6970).

  When your organization reaches a plan limit, the API's 429 carries `details`. `RateLimitError` now exposes them as `limitType` (`'quota'`, `'rate'`, or `undefined` for the monthly compute unit allowance), `limit`, `currentUsage`, `resetAt` (Unix seconds, from the body's `resetAt` when present) and `upgradeUrl` (the `RateLimitDetails` type is exported from `sdk-core`, `sdk-threat`, `sdk-trading` and `sdk`), and `getRecoverySuggestion()` names the limit, its reset and the upgrade page.

  Retries change: a `rate` 429 is retried after its `resetAt`, measured against the body's server `timestamp` and capped at 300 s (or `Retry-After`); this wait is not shortened to `maxDelay`, since retrying before the reset only gets the same 429, and a 429 without `details` (per-key gateway limit, temporary service limit) is retried with backoff as before. A monthly request quota or compute unit 429 is thrown at once, and its `isRetryable()` returns `false`, since it keeps failing until the reset or a plan upgrade. Until now the SDK retried every 429 `maxRetries` times, spending about 7-9 s of backoff on the defaults (longer with `Retry-After`) on a limit that could not clear.

### Patch Changes

- Updated dependencies [[`6d751d0`](https://github.com/Webacy-Prod/sdk/commit/6d751d020f2f3b8c40d15b3c4e990d162351349d)]:
  - @webacy-xyz/sdk-core@1.11.0
  - @webacy-xyz/sdk-threat@3.3.0
  - @webacy-xyz/sdk-trading@1.10.0

## 2.2.0

### Minor Changes

- [#65](https://github.com/Webacy-Prod/sdk/pull/65) [`7d050dd`](https://github.com/Webacy-Prod/sdk/commit/7d050dd5a258569d366ac1e3832defb13f44c631) Thanks [@Ignusmart](https://github.com/Ignusmart)! - RWA list: `includeUnenrolled` option (WEB-6443).

  `rwa.list()` now forwards `includeUnenrolled` (boolean). By default `GET /rwa` serves only tokens the depeg monitor has ingested or that are enrolled for monitoring (an explicitly excluded token is hidden too, and `showAll` does not restore it), so `pagination.total` counts the served rows rather than the whole classified catalog and `aggregates` describe that served set; `includeUnenrolled: true` returns every classified token, with `null` metrics on the non-ingested ones. Until now the option was not typed and would have been dropped from the query string. The CLI gains `--include-unenrolled` on `rwa list`. `RwaTokenListItem` now types `has_monitor_data` and `RwaAggregates` types `monitored_count`, both already on the wire, so a consumer can tell a catalog-only row from a monitored one and show "N tracked" without a cast.

  **Requires the API release that carries the default-to-tracked list.** Against an older API the option is ignored and the full catalog comes back either way.

### Patch Changes

- Updated dependencies [[`7d050dd`](https://github.com/Webacy-Prod/sdk/commit/7d050dd5a258569d366ac1e3832defb13f44c631)]:
  - @webacy-xyz/sdk-threat@3.2.0

## 2.1.0

### Minor Changes

- [#61](https://github.com/Webacy-Prod/sdk/pull/61) [`bfbf413`](https://github.com/Webacy-Prod/sdk/commit/bfbf413ef48da56b1ef357094144a5c942aebbaf) Thanks [@Ignusmart](https://github.com/Ignusmart)! - Vault list: Merkl incentive filters, sorts and `metadata.incentives` types (WEB-5816).

  `vaults.list()` / `vaults.listCursor()` now forward three new filters — `hasIncentives` (`true`: only vaults with a live Merkl incentive; `false`: only vaults without one, which does not mean "no rewards"), `incentiveEndingWithinDays` (1–365: only vaults whose live campaigns all end within N days) and `durabilityTier` (`high` | `medium` | `low` | `no_incentive`). Until now these options were not typed and would have been dropped from the query string. `VaultSortKey` gains `incentive_apr_desc` and `durability_desc` (vaults without a live incentive sort last), plus the already-accepted `utilization_desc`, `utilization_asc` and `protocol_asc`.

  `VaultListMetadata` (and therefore `VaultDetailMetadata`) now types `incentives?: VaultIncentives | null` (`null` = no live Merkl campaign; `undefined` = the API build does not publish the field), plus the APY provenance fields already on production since WEB-5575: `apy_source`, `apy_measure`, `apy_kind` (`'incentive_reward'` = the row's `apy` is itself a campaign reward rate), `apy_native` and `realized_apy_windows`. This is a partial mirror of the API's list metadata — other fields the API publishes remain untyped. New exported types: `VaultIncentives`, `VaultIncentiveCampaign`, `VaultIncentiveRewardToken`, `VaultIncentiveCoverageSpan`, `VaultYieldDurability`, `VaultYieldDurabilityDrivers`, `VaultDurabilityTier`, `VaultIncentiveEligibility`, `VaultIncentiveRewardQuality`. All APRs are decimals (0.0265 = 2.65%) and are never part of `apy`.

  `incentiveEndingWithinDays` is validated client-side (integer, 1–365) and throws `ValidationError` otherwise. The CLI gains `--has-incentives`, `--incentive-ending-within-days` and `--durability-tier` on `vaults list` / `vaults list-cursor`.

  **Requires the API release that carries WEB-5778/5780/5809/5816/5817** (on the API's staging as of 2026-10-19). Against production v3.61.0 the three filters are silently ignored (the full, unfiltered list comes back) and `metadata.incentives` is absent — treat `incentives === undefined` as "filter not applied".

### Patch Changes

- Updated dependencies [[`bfbf413`](https://github.com/Webacy-Prod/sdk/commit/bfbf413ef48da56b1ef357094144a5c942aebbaf)]:
  - @webacy-xyz/sdk-threat@3.1.0

## 2.0.0

### Major Changes

- [#57](https://github.com/Webacy-Prod/sdk/pull/57) [`ae67ec5`](https://github.com/Webacy-Prod/sdk/commit/ae67ec5b04b31f8399a75459f1805287103bde80) Thanks [@Ignusmart](https://github.com/Ignusmart)! - Fix the transaction-simulation types (`scan` resource) to match what the API actually returns (WEB-5371).

  **Requires the API release that accepts the documented request envelopes (`{ tx: { from, raw }, chain }` / `{ msg: { from, data } }`) and scores the calldata recipient when a simulation reverts.** Against an older API those envelopes are rejected with `400 Chain parameter is required` / `Bad Request Exception`.

  **Breaking (`@webacy-xyz/sdk-threat`, re-exported by `@webacy-xyz/sdk`):** `ScanResponse` / `ScanEIP712Response` no longer declare `riskLevel`, `riskScore`, `warnings`, `assetChanges`, `contractDetails`, `messageType`, `spenderAnalysis` or `simulationSuccess` — none of those fields were ever returned, so every consumer read `undefined`. The real payload is now typed: `{ public_key_id, descriptor, block, timestamp, chain, simulation }` (`block` is `number | null`, always present), where a transaction scan's `simulation` is an array of `ScanSimulationItem` (`txData` asset movement / approval / call + `partyRisk`, `counterpartyRisk`, `assetRisk` address profiles + optional `functionRisk`; plus a top-level `domainRisk` when a `domain` was sent) and an EIP-712 scan's `simulation` is `ScanEIP712Simulation` (`counterpartyRisk`, `partyRisk`, `domainRisk`, `functionRisk`, `safeMlScore` on cached responses). `assetRisk` is `ScanAssetRisk` (`address: string | null` — `null` for the native asset). `txData.changeType` is optional (`'TRANSFER' | 'APPROVE' | 'CALL'`; absent on the receipt placeholder item of a mined transaction that moved nothing), `txData.source` is the closed `ScanAssetChangeSource` union, and `simulationReverted` is present on every `source: 'calldata'` item. Branch on `counterpartyRisk.high > 0` (known drainer / hacker / sanctioned) instead of `riskLevel`. The removed helper types `ScanRiskLevel`, `ScanWarning` and `AssetChange` are replaced by `ScanAddressRisk`, `ScanAssetRisk`, `ScanRiskIssue`, `ScanRiskTag`, `ScanAssetChange`, `ScanFunctionRisk` and `ScanDomainRisk`.

- [#60](https://github.com/Webacy-Prod/sdk/pull/60) [`9263803`](https://github.com/Webacy-Prod/sdk/commit/92638034d4a4b70dc0b8e4fd048392f3254ac56a) Thanks [@Ignusmart](https://github.com/Ignusmart)! - Fix the URL-safety types (`url` resource) to match what `POST /url` actually returns (WEB-5480).

  **Breaking (`@webacy-xyz/sdk-threat`, re-exported by `@webacy-xyz/sdk`):** `UrlRiskResponse` no longer declares `blacklist`, `prediction`, `whitelist` or `details`. None of those fields were ever returned, so checks such as `result.prediction === 'malicious'` never fired, even for known phishing sites. The real payload is now typed: `{ riskLevel, description, message }`, where `riskLevel` is the new exported `UrlRiskLevel` union (`'low' | 'medium' | 'high' | 'unknown'`). Branch on `riskLevel === 'high'` to block; treat `'unknown'` as unverified, never as safe.

  `url.add()` is now `@deprecated`: `POST /url/add` is not exposed on the public API (`api.webacy.com` returns 403 for it), so it cannot succeed with an API key.

### Patch Changes

- Updated dependencies [[`ae67ec5`](https://github.com/Webacy-Prod/sdk/commit/ae67ec5b04b31f8399a75459f1805287103bde80), [`9263803`](https://github.com/Webacy-Prod/sdk/commit/92638034d4a4b70dc0b8e4fd048392f3254ac56a)]:
  - @webacy-xyz/sdk-threat@3.0.0

## 1.11.1

### Patch Changes

- Updated dependencies [[`c49fc97`](https://github.com/Webacy-Prod/sdk/commit/c49fc97819392601a0e2137a752810a4b9ef7b34)]:
  - @webacy-xyz/sdk-core@1.10.0
  - @webacy-xyz/sdk-threat@2.0.1
  - @webacy-xyz/sdk-trading@1.9.3

## 1.11.0

### Minor Changes

- [#52](https://github.com/Webacy-Prod/sdk/pull/52) [`d0208f4`](https://github.com/Webacy-Prod/sdk/commit/d0208f48bd7155bbf7528b127150babc2809efcb) Thanks [@rlajous](https://github.com/rlajous)! - Expose the exact sanctions screening status so callers can distinguish clean results from unavailable screening without relying on provider telemetry.

  **Breaking (`SanctionedResponse`):** the previously-declared optional `sanction_details` fields (source, list name, date) have been removed — they were never populated by the runtime API — and `sanctions_status` is now required. If your code reads `result.sanction_details`, remove it and branch on `sanctions_status` instead: `clean` = screening completed with no match, `sanctioned` = blocked, `unknown` = screening was unavailable (do not treat as clean).

### Patch Changes

- Updated dependencies [[`d0208f4`](https://github.com/Webacy-Prod/sdk/commit/d0208f48bd7155bbf7528b127150babc2809efcb), [`d0208f4`](https://github.com/Webacy-Prod/sdk/commit/d0208f48bd7155bbf7528b127150babc2809efcb)]:
  - @webacy-xyz/sdk-threat@2.0.0
  - @webacy-xyz/sdk-core@1.9.2
  - @webacy-xyz/sdk-trading@1.9.2

## 1.10.0

### Minor Changes

- [#45](https://github.com/Webacy-Prod/sdk/pull/45) [`2676946`](https://github.com/Webacy-Prod/sdk/commit/2676946645ca0d4b9dd2cdfc6b704130d1e8aae9) Thanks [@rlajous](https://github.com/rlajous)! - Fix correctness issues and expose the transactions resource on the unified client.
  - **feat(sdk):** wire the `transactions` resource into the unified `WebacyClient`
    (`client.threat.transactions.analyze(...)`) and re-export the transaction risk types
    (`TransactionRiskResponse`, `TransactionOptions`, `TxRiskDetails`, `TrustFlag`). It was previously
    only reachable via `ThreatClient`.
  - **fix(core):** `RateLimitError.resetAt` (an absolute Unix timestamp from `x-ratelimit-reset`) was
    incorrectly capped at 300 by reusing the Retry-After parser; it is now parsed without the cap.
  - **fix(core):** a malformed JSON body on a 2xx response is now surfaced as a non-retryable
    `PARSE_ERROR` instead of a retryable `NetworkError` (it was being retried needlessly).
  - **fix(core):** `combineAbortSignals` now uses `AbortSignal.any` when available, preventing a
    listener leak when a caller reuses a long-lived `AbortSignal` across many requests.
  - **fix(core):** remove the non-functional `apiVersion` config option (it was accepted and stored but
    never affected the request URL).
  - **chore(threat):** remove the redundant `LedgerResource` constructor.

### Patch Changes

- Updated dependencies [[`e82aa3e`](https://github.com/Webacy-Prod/sdk/commit/e82aa3ed8583b78e4a7de55350c6757d4d871e63), [`2676946`](https://github.com/Webacy-Prod/sdk/commit/2676946645ca0d4b9dd2cdfc6b704130d1e8aae9)]:
  - @webacy-xyz/sdk-core@1.9.1
  - @webacy-xyz/sdk-threat@1.9.1
  - @webacy-xyz/sdk-trading@1.9.1

# Upstream Source Management

The full, machine-checked inventory (versions, licenses, local modifications, tests, risks) is the [upstream dependency registry](UPSTREAM_REGISTRY.md); the update process is in [Dependency governance](../development/DEPENDENCY_GOVERNANCE.md). Layers, the Vela patch registry, customisation guards and the controlled vendor-update tool are in [Upstream isolation and patch registry](UPSTREAM_DEPENDENCIES.md). The sections below are the original setup record.

Openfund preserves selected upstream sources and their attribution. Vela is integrated; the Gains SDK remains vendored without transaction execution.

## LuxAlgo Vela

- Upstream: https://github.com/LuxAlgo/Vela
- Local path: `vendor/vela`
- Upstream HEAD observed during setup: `57d011ab796c541cbb9e1282722ad6cd521c8f55`
- License files: `vendor/vela/LICENSE`, `vendor/vela/NOTICE`
- Openfund integration path: `packages/openfund-charts`
- Status: Vela workspace integrated through the Openfund bridge; the chart carries only the Openfund mark by [owner decision](VELA_UPGRADE.md#attribution-rule); Vela is credited on the website home page and shipped notices.

## Gains Network SDK

- Upstream: https://github.com/GainsNetwork-org/sdk
- Local path: `vendor/gains-sdk`
- Upstream HEAD observed during setup: `aa7a05a4919ba6667513c128e6bf5806af0be181`
- License file: `vendor/gains-sdk/LICENSE`
- Openfund integration path: `packages/openfund-gains-adapter`
- Status: SDK vendored, transaction integration not implemented. Market and wallet reads use public Gains APIs.

## Development Rules

1. Preserve original licenses, notices, and copyright information.
2. Keep Openfund-specific integration code in `packages/`.
3. Avoid modifying `vendor/` unless necessary.
4. Document every upstream update and its exact source commit.
5. Review upstream changes before replacing vendored source.
6. Update integration documentation whenever an implementation changes.
7. Never claim an integration is operational until verified through testing.

## Upstream Updates

Before updating vendored code:

1. Identify the exact upstream commit or release.
2. Review changes, licenses, and compatibility.
3. Update the vendored source in a dedicated feature branch.
4. Run applicable tests.
5. Record the source revision and changes in the Pull Request.

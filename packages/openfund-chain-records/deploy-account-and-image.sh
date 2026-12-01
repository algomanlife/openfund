#!/usr/bin/env bash
# Owner script (ADR 0073): deploy OpenfundCertificateImages and
# OpenfundAccountLedger on Arbitrum Sepolia and allow the recorder on both.
# The already deployed OpenfundCertificate and OpenfundTradeLedger stay as is.
#
#   OWNER=0x… RECORDER=0x… CERTIFICATE=0x… ./deploy-account-and-image.sh             # plan only
#   OWNER=0x… RECORDER=0x… CERTIFICATE=0x… ./deploy-account-and-image.sh --broadcast  # deploy
#
# The owner key is asked for interactively. To use a Foundry keystore instead:
#   SIGNER="--account openfund-owner"
# Never put a private key on the command line or in a file.
set -euo pipefail
cd "$(dirname "$0")"
RPC="${RPC:-https://sepolia-rollup.arbitrum.io/rpc}"
read -r -a SIGN <<< "${SIGNER:---interactive}"
fail() { echo "error: $*" >&2; exit 1; }
for name in OWNER RECORDER CERTIFICATE; do
  [[ "${!name:-}" =~ ^0x[0-9a-fA-F]{40}$ ]] || fail "$name must be an address"
done
[[ "$(cast chain-id --rpc-url "$RPC")" == 421614 ]] || fail "the RPC is not Arbitrum Sepolia (421614)"
[[ "$(cast code "$CERTIFICATE" --rpc-url "$RPC")" != 0x ]] || fail "CERTIFICATE has no code on this network"
[[ "$(cast call "$CERTIFICATE" 'recorders(address)(bool)' "$RECORDER" --rpc-url "$RPC")" == true ]] || fail "RECORDER is not a recorder of CERTIFICATE"
forge build >/dev/null
echo "Arbitrum Sepolia · owner $OWNER · recorder $RECORDER · certificate $CERTIFICATE"
if [[ "${1:-}" != --broadcast ]]; then
  echo "Plan only: 2 deployments and 2 setRecorder calls. Run again with --broadcast to send them."
  exit 0
fi
deploy() { # <contract> <constructor args…>
  local name="$1" out; shift
  out="$(forge create "src/$name.sol:$name" --rpc-url "$RPC" "${SIGN[@]}" --broadcast --constructor-args "$@")" || fail "deploying $name failed"
  out="$(sed -n 's/^Deployed to: //p' <<< "$out")"
  [[ "$out" =~ ^0x[0-9a-fA-F]{40}$ ]] || fail "no address for $name"
  echo "$out"
}
IMAGE="$(deploy OpenfundCertificateImages "$OWNER" "$CERTIFICATE")"; echo "OpenfundCertificateImages $IMAGE"
ACCOUNT="$(deploy OpenfundAccountLedger "$OWNER")"; echo "OpenfundAccountLedger $ACCOUNT"
for address in "$IMAGE" "$ACCOUNT"; do
  cast send "$address" 'setRecorder(address,bool)' "$RECORDER" true --rpc-url "$RPC" "${SIGN[@]}" >/dev/null
  [[ "$(cast call "$address" 'recorders(address)(bool)' "$RECORDER" --rpc-url "$RPC")" == true ]] || fail "recorder not allowed on $address"
done
echo
echo "Set on the Render service openfund:"
echo "CHAIN_RECORDS_IMAGE_ADDRESS=$IMAGE"
echo "CHAIN_RECORDS_ACCOUNT_ADDRESS=$ACCOUNT"

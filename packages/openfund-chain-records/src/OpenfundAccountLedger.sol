// SPDX-License-Identifier: Apache-2.0
pragma solidity 0.8.28;

import {RecorderAccess} from "./RecorderAccess.sol";

/// @title OpenfundAccountLedger
/// @notice Public record of the balance, used margin and equity of a challenge
///         or Free Trial account after every balance-changing event, starting
///         with the balance granted when the account is provisioned. Records
///         are events; `recorded` makes every record id write-once. ADR 0073.
/// @dev Amounts are fixed point with 10 decimals, the scale of
///      OpenfundTradeLedger. `equityKnown` is false when a fresh mark for an
///      open position was not available; `equity` is then zero and means
///      "not known", never a value.
contract OpenfundAccountLedger is RecorderAccess {
    uint8 public constant EVENT_PROVISION = 1;
    uint8 public constant EVENT_OPEN = 2;
    uint8 public constant EVENT_PARTIAL_CLOSE = 3;
    uint8 public constant EVENT_CLOSE = 4;
    uint8 public constant EVENT_LIQUIDATION = 5;
    uint8 public constant EVENT_REWARD_WITHDRAWAL = 6;
    uint8 public constant EVENT_REWARD_REVERSAL = 7;
    uint8 public constant EVENT_FEE_REFUND = 8;
    /// any other change of balance or used margin
    uint8 public constant EVENT_ADJUSTMENT = 9;

    uint8 public constant DECIMALS = 10;

    struct AccountState {
        /// keccak256 of the Openfund record key; write-once
        bytes32 recordId;
        bytes16 challengeId;
        bytes16 accountId;
        /// the position that caused the change, else zero
        bytes16 positionId;
        uint8 eventType;
        bool equityKnown;
        uint64 at;
        /// signed amount of the event (the granted balance for a provision)
        int256 amount;
        int256 balanceAfter;
        int256 usedMargin;
        int256 equity;
    }

    mapping(bytes32 => bool) public recorded;
    uint256 public recordCount;

    event AccountStateRecorded(
        bytes16 indexed challengeId, bytes16 indexed accountId, uint8 indexed eventType, AccountState state
    );

    error InvalidEvent();
    error UnknownEquityMustBeZero();

    constructor(address initialOwner) RecorderAccess(initialOwner) {}

    /// @return written false when the record id was already recorded
    function record(AccountState calldata state) external onlyRecorder returns (bool written) {
        if (state.eventType < EVENT_PROVISION || state.eventType > EVENT_ADJUSTMENT) revert InvalidEvent();
        if (!state.equityKnown && state.equity != 0) revert UnknownEquityMustBeZero();
        if (recorded[state.recordId]) return false;
        recorded[state.recordId] = true;
        unchecked {
            recordCount += 1;
        }
        emit AccountStateRecorded(state.challengeId, state.accountId, state.eventType, state);
        return true;
    }
}

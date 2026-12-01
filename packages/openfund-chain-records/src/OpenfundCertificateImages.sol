// SPDX-License-Identifier: Apache-2.0
pragma solidity 0.8.28;

import {RecorderAccess} from "./RecorderAccess.sol";

/// @title OpenfundCertificateImages
/// @notice SHA-256 of the rendered image of each OpenfundCertificate token.
///         Anyone can download the image named by the token metadata, hash it
///         and compare it with `imageHash(tokenId)`. ADR 0073.
/// @dev A companion of the deployed certificate contract, so tokens already
///      issued get an image without being issued again. The hash itself is
///      the write-once marker: a repeated record is a no-op, never a revert.
contract OpenfundCertificateImages is RecorderAccess {
    /// the OpenfundCertificate contract the token ids belong to
    address public immutable certificate;
    /// sha256 of the image bytes; zero = not recorded
    mapping(uint256 => bytes32) public imageHash;
    uint256 public recordCount;

    event CertificateImageRecorded(uint256 indexed tokenId, bytes32 sha256Hash);

    error EmptyHash();

    constructor(address initialOwner, address certificateContract) RecorderAccess(initialOwner) {
        if (certificateContract == address(0)) revert ZeroAddress();
        certificate = certificateContract;
    }

    /// @return written false when the token already has an image hash
    function recordImage(uint256 tokenId, bytes32 sha256Hash) external onlyRecorder returns (bool written) {
        if (sha256Hash == bytes32(0)) revert EmptyHash();
        if (imageHash[tokenId] != bytes32(0)) return false;
        imageHash[tokenId] = sha256Hash;
        unchecked {
            recordCount += 1;
        }
        emit CertificateImageRecorded(tokenId, sha256Hash);
        return true;
    }
}

// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

/**
 * @title AuthentiCraftRegistry
 * @dev Smart Contract Registry for GI-Tagged Handicrafts Provenance on Ethereum Sepolia.
 * Stores deterministic authenticity hashes registered by authorized GI Authority admins.
 * Privacy Protection: No sensitive personal information (emails, phone numbers, image data) is stored on-chain.
 */
contract AuthentiCraftRegistry {
    address public owner;

    struct ProductRecord {
        bytes32 productHash;
        uint256 timestamp;
        address issuer;
        bool isRegistered;
    }

    // Mapping from string productId => ProductRecord
    mapping(string => ProductRecord) private _registry;

    // Log of total products registered on-chain
    uint256 public totalRegisteredProducts;

    event ProductRegistered(
        string indexed productId,
        bytes32 indexed productHash,
        uint256 timestamp,
        address indexed issuer
    );

    event OwnershipTransferred(
        address indexed previousOwner,
        address indexed newOwner
    );

    modifier onlyOwner() {
        require(msg.sender == owner, "AuthentiCraft: Caller is not authorized issuer/admin");
        _;
    }

    constructor() {
        owner = msg.sender;
        emit OwnershipTransferred(address(0), msg.sender);
    }

    /**
     * @dev Transfer administrative ownership to another wallet address.
     */
    function transferOwnership(address newOwner) external onlyOwner {
        require(newOwner != address(0), "AuthentiCraft: Invalid new owner address");
        emit OwnershipTransferred(owner, newOwner);
        owner = newOwner;
    }

    /**
     * @dev Register a GI handicraft product authenticity hash on-chain.
     * @param productId The unique identifier of the product.
     * @param productHash The deterministic cryptographic hash of the product details.
     */
    function registerProduct(string calldata productId, bytes32 productHash) external onlyOwner {
        require(bytes(productId).length > 0, "AuthentiCraft: Product ID cannot be empty");
        require(productHash != bytes32(0), "AuthentiCraft: Product hash cannot be empty");
        require(!_registry[productId].isRegistered, "AuthentiCraft: Product is already registered on-chain");

        _registry[productId] = ProductRecord({
            productHash: productHash,
            timestamp: block.timestamp,
            issuer: msg.sender,
            isRegistered: true
        });

        totalRegisteredProducts++;

        emit ProductRegistered(productId, productHash, block.timestamp, msg.sender);
    }

    /**
     * @dev Check whether a product ID has been registered.
     */
    function isProductRegistered(string calldata productId) external view returns (bool) {
        return _registry[productId].isRegistered;
    }

    /**
     * @dev Retrieve registered product details from the blockchain.
     */
    function getProduct(string calldata productId) external view returns (
        bytes32 productHash,
        uint256 timestamp,
        address issuer
    ) {
        require(_registry[productId].isRegistered, "AuthentiCraft: Product is not registered on-chain");
        ProductRecord memory rec = _registry[productId];
        return (rec.productHash, rec.timestamp, rec.issuer);
    }

    /**
     * @dev Retrieve registered product hash.
     */
    function getProductHash(string calldata productId) external view returns (bytes32) {
        require(_registry[productId].isRegistered, "AuthentiCraft: Product is not registered on-chain");
        return _registry[productId].productHash;
    }
}

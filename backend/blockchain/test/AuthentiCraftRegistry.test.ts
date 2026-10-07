import { expect } from "chai";
import hre from "hardhat";
const { ethers } = hre;

describe("AuthentiCraftRegistry Smart Contract", function () {
  let registry: any;
  let owner: any;
  let nonOwner: any;

  const testProductId = "AC-WO-9101";
  const testProductHash = ethers.keccak256(ethers.toUtf8Bytes("AC-WO-9101|Artisan123|Wooden Toys & Craft|2026-10-01"));

  beforeEach(async function () {
    [owner, nonOwner] = await ethers.getSigners();
    const Factory = await ethers.getContractFactory("AuthentiCraftRegistry");
    registry = (await Factory.deploy()) as AuthentiCraftRegistry;
    await registry.waitForDeployment();
  });

  it("Should set the correct owner upon deployment", async function () {
    expect(await registry.owner()).to.equal(owner.address);
  });

  it("Should register a product successfully by owner", async function () {
    await expect(registry.registerProduct(testProductId, testProductHash))
      .to.emit(registry, "ProductRegistered");

    expect(await registry.isProductRegistered(testProductId)).to.be.true;
    expect(await registry.totalRegisteredProducts()).to.equal(1);
  });

  it("Should retrieve product details accurately after registration", async function () {
    await registry.registerProduct(testProductId, testProductHash);

    const [hash, timestamp, issuer] = await registry.getProduct(testProductId);

    expect(hash).to.equal(testProductHash);
    expect(timestamp).to.be.gt(0);
    expect(issuer).to.equal(owner.address);
  });

  it("Should prevent duplicate product registration", async function () {
    await registry.registerProduct(testProductId, testProductHash);

    await expect(
      registry.registerProduct(testProductId, testProductHash)
    ).to.be.revertedWith("AuthentiCraft: Product is already registered on-chain");
  });

  it("Should prevent non-owner from registering a product", async function () {
    await expect(
      registry.connect(nonOwner).registerProduct(testProductId, testProductHash)
    ).to.be.revertedWith("AuthentiCraft: Caller is not authorized issuer/admin");
  });

  it("Should revert getProduct for unregistered product", async function () {
    await expect(
      registry.getProduct("AC-INVALID-999")
    ).to.be.revertedWith("AuthentiCraft: Product is not registered on-chain");
  });

  it("Should allow owner to transfer ownership", async function () {
    await expect(registry.transferOwnership(nonOwner.address))
      .to.emit(registry, "OwnershipTransferred")
      .withArgs(owner.address, nonOwner.address);

    expect(await registry.owner()).to.equal(nonOwner.address);

    // New owner can now register product
    await registry.connect(nonOwner).registerProduct(testProductId, testProductHash);
    expect(await registry.isProductRegistered(testProductId)).to.be.true;
  });
});

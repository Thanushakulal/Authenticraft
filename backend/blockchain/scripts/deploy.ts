import hre from "hardhat";
const { ethers } = hre;

async function main() {
  console.log("=================================================");
  console.log("🚀 Starting AuthentiCraftRegistry Contract Deployment");
  console.log("=================================================");

  const [deployer] = await ethers.getSigners();
  console.log("Deploying contract with account:", deployer ? deployer.address : "Unknown");

  if (deployer) {
    const balance = await ethers.provider.getBalance(deployer.address);
    console.log("Account balance:", ethers.formatEther(balance), "ETH");
  }

  const registryFactory = await ethers.getContractFactory("AuthentiCraftRegistry");
  const registry = await registryFactory.deploy();

  await registry.waitForDeployment();

  const contractAddress = await registry.getAddress();

  console.log("-------------------------------------------------");
  console.log("✅ AuthentiCraftRegistry deployed successfully!");
  console.log("📍 Deployed Contract Address:", contractAddress);
  console.log("-------------------------------------------------");
  console.log("Add this address to backend/.env:");
  console.log(`CONTRACT_ADDRESS=${contractAddress}`);
  console.log("=================================================");
}

main().catch((error) => {
  console.error("❌ Deployment failed:", error);
  process.exitCode = 1;
});

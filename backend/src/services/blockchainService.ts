import { ethers } from 'ethers';
import dotenv from 'dotenv';
import path from 'path';

dotenv.config();

// Standard ABI for AuthentiCraftRegistry smart contract methods
export const AUTHENTICRAFT_REGISTRY_ABI = [
  "function owner() public view returns (address)",
  "function totalRegisteredProducts() public view returns (uint256)",
  "function registerProduct(string calldata productId, bytes32 productHash) external",
  "function isProductRegistered(string calldata productId) external view returns (bool)",
  "function getProduct(string calldata productId) external view returns (bytes32 productHash, uint256 timestamp, address issuer)",
  "function getProductHash(string calldata productId) external view returns (bytes32)",
  "event ProductRegistered(string indexed productId, bytes32 indexed productHash, uint256 timestamp, address indexed issuer)",
  "event OwnershipTransferred(address indexed previousOwner, address indexed newOwner)"
];

export interface ProductHashInput {
  productId: string;
  artisanId: string;
  giCategory: string;
  creationDate: string;
  placeOfOrigin: string;
}

export interface RegisterProductResult {
  alreadyRegistered: boolean;
  productId: string;
  productHash: string;
  transactionHash: string | null;
  blockNumber: number | null;
  contractAddress: string;
}

export class BlockchainService {
  private rpcUrl: string;
  private privateKey: string;
  private contractAddress: string;

  private provider: ethers.JsonRpcProvider | null = null;
  private wallet: ethers.Wallet | null = null;
  private contract: ethers.Contract | null = null;

  constructor() {
    this.rpcUrl = process.env.SEPOLIA_RPC_URL || '';
    this.privateKey = process.env.BLOCKCHAIN_PRIVATE_KEY || '';
    this.contractAddress = process.env.CONTRACT_ADDRESS || '';

    this.init();
  }

  private init(): void {
    if (this.rpcUrl) {
      try {
        this.provider = new ethers.JsonRpcProvider(this.rpcUrl);

        if (this.privateKey) {
          this.wallet = new ethers.Wallet(this.privateKey, this.provider);

          if (this.contractAddress) {
            this.contract = new ethers.Contract(
              this.contractAddress,
              AUTHENTICRAFT_REGISTRY_ABI,
              this.wallet
            );
          }
        }
      } catch (err) {
        console.error('⚠️ [BlockchainService] Provider initialization warning:', err);
      }
    }
  }

  /**
   * Check if Sepolia RPC, Private Key, and Contract Address are fully configured.
   */
  public isConfigured(): boolean {
    return !!(this.rpcUrl && this.privateKey && this.contractAddress && this.contract);
  }

  /**
   * Get safe configuration status (no credentials exposed).
   */
  public getStatus(): {
    isConfigured: boolean;
    network: string;
    rpcConfigured: boolean;
    walletConfigured: boolean;
    contractAddressConfigured: boolean;
    contractAddress: string | null;
  } {
    return {
      isConfigured: this.isConfigured(),
      network: 'Ethereum Sepolia Testnet',
      rpcConfigured: !!this.rpcUrl,
      walletConfigured: !!this.privateKey,
      contractAddressConfigured: !!this.contractAddress,
      contractAddress: this.contractAddress || null
    };
  }

  /**
   * Generate a deterministic Keccak-256 hash for product authenticity verification.
   * Privacy Protection: Contains no PII (emails, phone numbers, image binaries, passwords).
   */
  public generateProductHash(input: ProductHashInput): string {
    const rawPayload = `${input.productId.trim()}|${input.artisanId.trim()}|${input.giCategory.trim()}|${input.creationDate.trim()}|${input.placeOfOrigin.trim()}`;
    return ethers.keccak256(ethers.toUtf8Bytes(rawPayload));
  }

  /**
   * Register a product's deterministic authenticity hash on the Ethereum Sepolia smart contract.
   */
  public async registerProduct(
    productId: string,
    productHash: string
  ): Promise<RegisterProductResult> {
    if (!this.isConfigured() || !this.contract) {
      throw new Error('Blockchain service is not configured');
    }

    try {
      // Step 1: Check if product is already registered on-chain
      const isAlreadyReg: boolean = await this.contract.isProductRegistered(productId);

      if (isAlreadyReg) {
        const [onChainHash] = await this.contract.getProduct(productId);
        return {
          alreadyRegistered: true,
          productId,
          productHash: onChainHash,
          transactionHash: null,
          blockNumber: null,
          contractAddress: this.contractAddress
        };
      }

      // Step 2: Send transaction to Ethereum Sepolia
      const tx = await this.contract.registerProduct(productId, productHash);
      
      // Step 3: Wait for transaction confirmation
      const receipt = await tx.wait();

      return {
        alreadyRegistered: false,
        productId,
        productHash,
        transactionHash: receipt?.hash || tx.hash,
        blockNumber: receipt?.blockNumber || 0,
        contractAddress: this.contractAddress
      };
    } catch (err: any) {
      let safeMsg = 'Smart contract transaction failed';
      if (err.code === 'INSUFFICIENT_FUNDS' || err.message?.includes('insufficient funds')) {
        safeMsg = 'Deployment/Registration wallet requires Sepolia ETH to cover gas fees';
      } else if (err.code === 'CALL_EXCEPTION' || err.message?.includes('execution reverted')) {
        safeMsg = `Contract execution reverted: ${err.reason || 'Check contract permissions or duplicate state'}`;
      } else if (err.message) {
        safeMsg = err.message.replace(/https?:\/\/[^\s]+/g, '[RPC_URL]').replace(/0x[a-fA-F0-9]{64}/g, '[PRIVATE_KEY]');
      }

      throw new Error(safeMsg);
    }
  }

  /**
   * Returns initialized Ethers contract instance or null if not yet configured.
   */
  public getContract(): ethers.Contract | null {
    return this.contract;
  }

  /**
   * Get read-only contract instance connected to provider (does not require private key).
   */
  private getReadOnlyContract(): ethers.Contract | null {
    if (this.contract) return this.contract;
    if (!this.provider && this.rpcUrl) {
      try {
        this.provider = new ethers.JsonRpcProvider(this.rpcUrl);
      } catch {
        return null;
      }
    }
    if (this.provider && this.contractAddress) {
      return new ethers.Contract(this.contractAddress, AUTHENTICRAFT_REGISTRY_ABI, this.provider);
    }
    return null;
  }

  /**
   * Read-only check if product is registered on Ethereum Sepolia contract.
   */
  public async isProductRegistered(productId: string): Promise<boolean> {
    const contract = this.getReadOnlyContract();
    if (!contract) {
      throw new Error('Blockchain read service is not configured');
    }
    try {
      return await contract.isProductRegistered(productId);
    } catch (err: any) {
      throw new Error(this.sanitizeError(err));
    }
  }

  /**
   * Read-only fetch of product hash from Ethereum Sepolia contract.
   */
  public async getProductHash(productId: string): Promise<string> {
    const contract = this.getReadOnlyContract();
    if (!contract) {
      throw new Error('Blockchain read service is not configured');
    }
    try {
      return await contract.getProductHash(productId);
    } catch (err: any) {
      throw new Error(this.sanitizeError(err));
    }
  }

  /**
   * Read-only fetch of full product details from Ethereum Sepolia contract.
   */
  public async getProduct(productId: string): Promise<{ productHash: string; timestamp: number; issuer: string }> {
    const contract = this.getReadOnlyContract();
    if (!contract) {
      throw new Error('Blockchain read service is not configured');
    }
    try {
      const [productHash, timestamp, issuer] = await contract.getProduct(productId);
      return {
        productHash,
        timestamp: Number(timestamp),
        issuer
      };
    } catch (err: any) {
      throw new Error(this.sanitizeError(err));
    }
  }

  /**
   * Sanitize RPC errors to ensure no private keys or RPC credentials are exposed.
   */
  private sanitizeError(err: any): string {
    if (!err) return 'Blockchain operation failed';
    let safeMsg = err.message || 'Blockchain read error';
    return safeMsg.replace(/https?:\/\/[^\s]+/g, '[RPC_URL]').replace(/0x[a-fA-F0-9]{64}/g, '[PRIVATE_KEY]');
  }
}

export const blockchainService = new BlockchainService();


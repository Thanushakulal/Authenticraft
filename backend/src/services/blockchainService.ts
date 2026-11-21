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

export interface ProductRegistrationEventResult {
  transactionHash: string;
  blockNumber: number;
  productHash: string;
  timestamp: number;
  issuer: string;
}

export interface TransactionStatusResult {
  status: 'mined_success' | 'mined_reverted' | 'pending' | 'not_found';
  blockNumber?: number;
  transactionHash: string;
  errorMessage?: string;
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
   * Accepts an optional onBroadcast callback to persist the transaction hash immediately
   * upon broadcast to prevent losing in-flight hashes if confirmation times out.
   */
  public async registerProduct(
    productId: string,
    productHash: string,
    onBroadcast?: (txHash: string) => Promise<void> | void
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
      
      // Persist transaction hash immediately upon broadcast before waiting for receipt
      if (onBroadcast && tx?.hash) {
        try {
          await onBroadcast(tx.hash);
        } catch (cbErr) {
          console.warn(`[blockchainService] onBroadcast callback failed for ${productId}:`, cbErr);
        }
      }

      // Step 3: Wait for transaction confirmation
      let receipt: any = null;
      try {
        receipt = await tx.wait();
      } catch (waitErr: any) {
        // Attach transaction hash so callers never lose the in-flight hash on timeout/error
        waitErr.transactionHash = tx?.hash;
        throw waitErr;
      }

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

      const wrappedErr: any = new Error(safeMsg);
      if (err.transactionHash) {
        wrappedErr.transactionHash = err.transactionHash;
      }
      if (err.code) {
        wrappedErr.code = err.code;
      }
      if (err.reason) {
        wrappedErr.reason = err.reason;
      }
      throw wrappedErr;
    }
  }

  /**
   * Evaluates whether an error represents a definitive pre-broadcast failure
   * (e.g. gas exhaustion, insufficient funds, execution reverted in simulation, missing configuration)
   * where it is guaranteed that no transaction was broadcast to the network.
   * If there is network ambiguity or timeout where broadcast may have succeeded, returns false.
   */
  public isDefinitePreBroadcastError(err: any): boolean {
    if (!err) return false;
    const msg = (err.message || '').toLowerCase();
    const code = (err.code || '').toString().toUpperCase();

    // Check for network/timeout ambiguities first
    if (
      code === 'TIMEOUT' ||
      code === 'ETIMEDOUT' ||
      code === 'ECONNRESET' ||
      code === 'ECONNREFUSED' ||
      code === 'ENOTFOUND' ||
      code === 'NETWORK_ERROR' ||
      code === 'SERVER_ERROR' ||
      msg.includes('timeout') ||
      msg.includes('etimedout') ||
      msg.includes('econnreset') ||
      msg.includes('econnrefused') ||
      msg.includes('socket hang up') ||
      msg.includes('network') ||
      msg.includes('connection') ||
      msg.includes('fetch failed') ||
      msg.includes('bad gateway') ||
      msg.includes('502') ||
      msg.includes('503') ||
      msg.includes('504')
    ) {
      return false; // Ambiguous: transaction may have reached the RPC and been broadcast!
    }

    // Definitive failures that prevent broadcast
    if (
      code === 'INSUFFICIENT_FUNDS' ||
      msg.includes('insufficient funds') ||
      msg.includes('gas exhaustion') ||
      code === 'CALL_EXCEPTION' ||
      msg.includes('execution reverted') ||
      code === 'INVALID_ARGUMENT' ||
      msg.includes('not configured') ||
      msg.includes('missing rpc') ||
      msg.includes('private key')
    ) {
      return true;
    }

    // Default to ambiguous (false) to prevent premature failed status or double-broadcast
    return false;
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
   * Read-only query for transaction receipt and status on Ethereum Sepolia.
   * Distinguishes between mined_success (status 1), mined_reverted (status 0),
   * pending (in mempool), and not_found (unmined/dropped).
   */
  public async getTransactionStatus(txHash: string): Promise<TransactionStatusResult> {
    if (!txHash || !txHash.startsWith('0x') || txHash.length !== 66) {
      return { status: 'not_found', transactionHash: txHash };
    }

    if (!this.provider && this.rpcUrl) {
      try {
        this.provider = new ethers.JsonRpcProvider(this.rpcUrl);
      } catch (err: any) {
        throw new Error(this.sanitizeError(err));
      }
    }

    if (!this.provider) {
      throw new Error('Blockchain provider is not configured');
    }

    try {
      const receipt = await this.provider.getTransactionReceipt(txHash);

      if (receipt) {
        if (receipt.status === 1) {
          return {
            status: 'mined_success',
            blockNumber: Number(receipt.blockNumber),
            transactionHash: txHash
          };
        } else {
          return {
            status: 'mined_reverted',
            blockNumber: Number(receipt.blockNumber),
            transactionHash: txHash
          };
        }
      }

      // If no receipt yet, check if transaction is known in the mempool
      const tx = await this.provider.getTransaction(txHash);
      if (tx) {
        return {
          status: 'pending',
          transactionHash: txHash
        };
      }

      return {
        status: 'not_found',
        transactionHash: txHash
      };
    } catch (err: any) {
      throw new Error(this.sanitizeError(err));
    }
  }

  /**
   * Query past ProductRegistered event logs to recover the genuine transaction hash and block number.
   * Matches the exact productId and validates productHash against intended record.
   */
  public async getProductRegistrationEvent(
    productId: string,
    expectedProductHash?: string,
    fromBlock: number = 0,
    toBlock: number | string = 'latest'
  ): Promise<ProductRegistrationEventResult | null> {
    const contract = this.getReadOnlyContract();
    if (!contract) {
      throw new Error('Blockchain read service is not configured');
    }

    try {
      const filter = contract.filters.ProductRegistered(productId.trim());
      const events = await contract.queryFilter(filter, fromBlock, toBlock);

      if (!events || events.length === 0) {
        return null;
      }

      const expectedTopic1 = ethers.keccak256(ethers.toUtf8Bytes(productId.trim()));
      const normalizedExpectedHash = expectedProductHash ? expectedProductHash.toLowerCase().trim() : null;

      const matchingEvents: ProductRegistrationEventResult[] = [];

      for (const event of events) {
        const log = event as any;
        const txHash = log.transactionHash;
        const blockNum = Number(log.blockNumber);

        if (!txHash || isNaN(blockNum)) {
          continue; // Skip malformed log entry
        }

        let eventProductHash: string | null = null;
        let eventTimestamp = 0;
        let eventIssuer = '';

        if (log.args) {
          eventProductHash = log.args.productHash || log.args[1];
          eventTimestamp = log.args.timestamp ? Number(log.args.timestamp) : 0;
          eventIssuer = log.args.issuer || log.args[3] || '';
        } else if (log.topics && log.topics.length >= 3) {
          eventProductHash = log.topics[2];
        }

        if (!eventProductHash) {
          continue;
        }

        // Verify topic 1 matches keccak256(productId) if topics are available
        if (log.topics && log.topics[1] && log.topics[1].toLowerCase() !== expectedTopic1.toLowerCase()) {
          continue;
        }

        // Verify hash matches expected hash if provided
        if (normalizedExpectedHash && eventProductHash.toLowerCase().trim() !== normalizedExpectedHash) {
          continue;
        }

        matchingEvents.push({
          transactionHash: txHash,
          blockNumber: blockNum,
          productHash: eventProductHash,
          timestamp: eventTimestamp,
          issuer: eventIssuer
        });
      }

      if (matchingEvents.length === 0) {
        return null;
      }

      // If multiple events found, order by blockNumber descending and return the latest
      matchingEvents.sort((a, b) => b.blockNumber - a.blockNumber);
      return matchingEvents[0];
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


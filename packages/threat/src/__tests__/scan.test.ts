import { describe, it, expect, vi, beforeEach } from 'vitest';
import { ScanResource } from '../resources/scan';
import { Chain, ValidationError, HttpClient } from '@webacy-xyz/sdk-core';
import type {
  ScanTransactionRequest,
  ScanEIP712Request,
  ScanSolanaTransactionRequest,
} from '../types';
import {
  eip712ScanResponse,
  solRevertedScanResponse,
  solTxScanResponse,
  solV1Tx,
  txScanResponse,
} from './fixtures/scan';

// Mock HttpClient
const createMockHttpClient = () => ({
  get: vi.fn(),
  post: vi.fn(),
  put: vi.fn(),
  patch: vi.fn(),
  delete: vi.fn(),
  addRequestInterceptor: vi.fn(),
  addResponseInterceptor: vi.fn(),
  addErrorInterceptor: vi.fn(),
});

describe('ScanResource', () => {
  let mockHttpClient: ReturnType<typeof createMockHttpClient>;
  let scan: ScanResource;

  beforeEach(() => {
    mockHttpClient = createMockHttpClient();
    scan = new ScanResource(mockHttpClient as unknown as HttpClient);
  });

  describe('scanTransaction', () => {
    const validRequest: ScanTransactionRequest = {
      tx: { from: '0xSigner', raw: '0x02f8...' },
      chain: 1,
    };

    it('should throw ValidationError for empty address', async () => {
      await expect(scan.scanTransaction('', validRequest)).rejects.toThrow(ValidationError);
      await expect(scan.scanTransaction('   ', validRequest)).rejects.toThrow(ValidationError);
    });

    it('should throw ValidationError for missing tx data', async () => {
      await expect(scan.scanTransaction('0xSigner', {} as ScanTransactionRequest)).rejects.toThrow(
        ValidationError
      );
    });

    it('should throw ValidationError for missing tx.from', async () => {
      await expect(
        scan.scanTransaction('0xSigner', {
          tx: { from: '', raw: '0x02f8...' },
          chain: 1,
        })
      ).rejects.toThrow(ValidationError);
    });

    it('should throw ValidationError for missing tx.raw', async () => {
      await expect(
        scan.scanTransaction('0xSigner', {
          tx: { from: '0xSigner', raw: '' },
          chain: 1,
        })
      ).rejects.toThrow(ValidationError);
    });

    it('should throw ValidationError for invalid chain ID', async () => {
      await expect(
        scan.scanTransaction('0xSigner', {
          tx: { from: '0xSigner', raw: '0x02f8...' },
          chain: 999 as 1,
        })
      ).rejects.toThrow(ValidationError);
      await expect(
        scan.scanTransaction('0xSigner', {
          tx: { from: '0xSigner', raw: '0x02f8...' },
          chain: 999 as 1,
        })
      ).rejects.toThrow('Invalid chain ID');
    });

    it('should throw ValidationError for mismatched signer address', async () => {
      await expect(
        scan.scanTransaction('0xSigner', {
          tx: { from: '0xDifferentAddress', raw: '0x02f8...' },
          chain: 1,
        })
      ).rejects.toThrow(ValidationError);
      await expect(
        scan.scanTransaction('0xSigner', {
          tx: { from: '0xDifferentAddress', raw: '0x02f8...' },
          chain: 1,
        })
      ).rejects.toThrow('Signer address must match tx.from');
    });

    it('should make API call with valid request', async () => {
      mockHttpClient.post.mockResolvedValueOnce({
        data: txScanResponse,
        status: 200,
        headers: new Headers(),
      });

      const result = await scan.scanTransaction('0xSigner', validRequest);

      expect(mockHttpClient.post).toHaveBeenCalledWith(
        '/scan/0xSigner/transactions',
        validRequest,
        expect.any(Object)
      );
      expect(result.chain).toBe('eth');
      expect(result.simulation).toHaveLength(1);
      expect(result.simulation[0].counterpartyRisk.high).toBe(1);
      expect(result.simulation[0].assetRisk.address).toBeNull();
      expect(result.domainRisk?.riskLevel).toBe('unknown');
    });

    it('should include refreshCache when provided', async () => {
      mockHttpClient.post.mockResolvedValueOnce({
        data: txScanResponse,
        status: 200,
        headers: new Headers(),
      });

      await scan.scanTransaction('0xSigner', validRequest, { refreshCache: true });

      expect(mockHttpClient.post).toHaveBeenCalledWith(
        '/scan/0xSigner/transactions?refreshCache=true',
        validRequest,
        expect.any(Object)
      );
    });

    it('should support all valid chain IDs', async () => {
      const validChainIds = [1, 56, 137, 10, 42161, 8453] as const;

      for (const chainId of validChainIds) {
        mockHttpClient.post.mockResolvedValueOnce({
          data: txScanResponse,
          status: 200,
          headers: new Headers(),
        });

        await scan.scanTransaction('0xSigner', {
          tx: { from: '0xSigner', raw: '0x02f8...' },
          chain: chainId,
        });

        expect(mockHttpClient.post).toHaveBeenCalled();
      }
    });
  });

  describe('scanTransaction (chain: sol)', () => {
    const signer = '9WzDXwBbmkg8ZTbNMqUxvQRAyrZzDsGYdLVL9zYtAWWM';
    // Real unsigned 0.001 SOL transfer built with @solana/web3.js
    const solRequest: ScanSolanaTransactionRequest = {
      tx: {
        from: signer,
        raw: 'AQAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAABAAEDfowIh2C/3h3dzzLBfyCbgkLuUqrxMfrNiNDqLG0LBvJIwBtQWQBUVdncsMa87Ny0+1suq8GpqCtXOSuqpA8E5gAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA5SX6OK9rKgs8jCoaujGVUVsGAAgPCBejjUNYbTCe+sUBAgIAAQwCAAAAQEIPAAAAAAA=',
      },
      chain: 'sol',
    };

    it('posts the base64 tx with the sol slug in the body', async () => {
      mockHttpClient.post.mockResolvedValueOnce({
        data: solTxScanResponse,
        status: 200,
        headers: new Headers(),
      });

      const result = await scan.scanTransaction(signer, solRequest);

      expect(mockHttpClient.post).toHaveBeenCalledWith(
        `/scan/${signer}/transactions`,
        solRequest,
        expect.any(Object)
      );
      expect(result.chain).toBe('sol');
      expect(result.hash).toBe('FdSYWc9sUE5K4BgXZfAZXpGrS2NVeTJJ78rUEvqmbuzV');
      expect(result.block).toBeNull();
      expect(result.simulation[0].txData.source).toBe('solana_simulate');
      expect('descriptor' in result).toBe(false);
    });

    it('returns the unverified fields of a reverted simulation', async () => {
      mockHttpClient.post.mockResolvedValueOnce({
        data: solRevertedScanResponse,
        status: 200,
        headers: new Headers(),
      });

      const result = await scan.scanTransaction(signer, solRequest);

      expect(result.unverified).toBe(true);
      expect(result.simulationReverted).toBe(true);
      expect(result.revertReason).toBe('"InvalidAccountForFee"');
    });

    it('compares the base58 signer exactly', async () => {
      // Same letters, different case: a different Solana account.
      const otherCase = signer.replace('W', 'w');
      await expect(
        scan.scanTransaction(otherCase, { ...solRequest, tx: { ...solRequest.tx, from: signer } })
      ).rejects.toThrow('Signer address must match tx.from.');
      expect(mockHttpClient.post).not.toHaveBeenCalled();
    });

    it('rejects a raw tx that is not base64', async () => {
      for (const raw of ['0x02f8a1', 'not base64!', 'AQ=B']) {
        await expect(
          scan.scanTransaction(signer, { ...solRequest, tx: { from: signer, raw } })
        ).rejects.toThrow('must be a base64 serialized transaction');
      }
      expect(mockHttpClient.post).not.toHaveBeenCalled();
    });

    it('rejects a legacy / v0 raw tx over 1232 bytes before any request', async () => {
      const ok = Buffer.alloc(1232).toString('base64');
      const tooBig = Buffer.alloc(1233).toString('base64');
      await expect(
        scan.scanTransaction(signer, { ...solRequest, tx: { from: signer, raw: tooBig } })
      ).rejects.toThrow('is over 1232 bytes, the largest a legacy or v0 transaction can be.');
      expect(mockHttpClient.post).not.toHaveBeenCalled();
      await scan
        .scanTransaction(signer, { ...solRequest, tx: { from: signer, raw: ok } })
        .catch(() => undefined);
      expect(mockHttpClient.post).toHaveBeenCalledTimes(1);
    });

    it('posts real version 1 transactions, including one over 1232 bytes', async () => {
      for (const { signer: from, raw } of [solV1Tx.over1232Bytes, solV1Tx.jupiterSwap]) {
        mockHttpClient.post.mockResolvedValueOnce({
          data: solTxScanResponse,
          status: 200,
          headers: new Headers(),
        });
        const request: ScanSolanaTransactionRequest = { tx: { from, raw }, chain: 'sol' };
        await scan.scanTransaction(from, request);
        expect(mockHttpClient.post).toHaveBeenLastCalledWith(
          `/scan/${from}/transactions`,
          request,
          expect.any(Object)
        );
      }
      expect(Buffer.from(solV1Tx.over1232Bytes.raw, 'base64').length).toBe(1687);
      expect(mockHttpClient.post).toHaveBeenCalledTimes(2);
    });

    it('rejects a version 1 raw tx over 4096 bytes before any request', async () => {
      const v1 = (size: number) => {
        const bytes = Buffer.alloc(size);
        bytes[0] = 0x81;
        return bytes.toString('base64');
      };
      await expect(
        scan.scanTransaction(signer, { ...solRequest, tx: { from: signer, raw: v1(4097) } })
      ).rejects.toThrow('is over 4096 bytes, the largest a version 1 transaction can be.');
      expect(mockHttpClient.post).not.toHaveBeenCalled();
      await scan
        .scanTransaction(signer, { ...solRequest, tx: { from: signer, raw: v1(4096) } })
        .catch(() => undefined);
      expect(mockHttpClient.post).toHaveBeenCalledTimes(1);
    });

    it('gives the 4096-byte cap to first byte 0x81 only, whatever the second byte', async () => {
      // 2000 bytes: over the legacy/v0 cap, under the v1 one. 0x80 (v0) and 0x82 are the
      // neighbours of the version byte; the second byte walks every base64 '[Q-Za-f]' edge.
      const rejected: string[] = [];
      for (const first of [0x80, 0x81, 0x82]) {
        for (let second = 0; second < 256; second++) {
          const bytes = Buffer.alloc(2000);
          bytes[0] = first;
          bytes[1] = second;
          const raw = bytes.toString('base64');
          const over = await scan
            .scanTransaction(signer, { ...solRequest, tx: { from: signer, raw } })
            .then(
              () => false,
              (e: Error) => e.message.includes('is over 1232 bytes')
            );
          if (over) rejected.push(`${first.toString(16)}:${second}`);
        }
      }
      expect(rejected).toHaveLength(512);
      expect(rejected.some((k) => k.startsWith('81:'))).toBe(false);
      expect(mockHttpClient.post).toHaveBeenCalledTimes(256);
    });

    it('rejects the EVM-only block / operation knobs before any request', async () => {
      for (const extra of [{ block: 1 }, { operation: 1 }]) {
        await expect(
          scan.scanTransaction(signer, { ...solRequest, ...extra } as ScanSolanaTransactionRequest)
        ).rejects.toThrow('not supported for Solana');
      }
      expect(mockHttpClient.post).not.toHaveBeenCalled();
    });

    it('trims, but does not case-fold, the Solana signer', async () => {
      mockHttpClient.post.mockResolvedValueOnce({
        data: solTxScanResponse,
        status: 200,
        headers: new Headers(),
      });
      await scan.scanTransaction(signer, {
        ...solRequest,
        tx: { ...solRequest.tx, from: ` ${signer} ` },
      });
      expect(mockHttpClient.post).toHaveBeenCalledTimes(1);
    });

    it('still rejects an unknown chain', async () => {
      await expect(
        scan.scanTransaction('0xSigner', {
          tx: { from: '0xSigner', raw: '0x02f8...' },
          chain: 'eth' as unknown as 1,
        })
      ).rejects.toThrow("or 'sol'");
    });
  });

  describe('scanEip712', () => {
    const validRequest: ScanEIP712Request = {
      msg: {
        from: '0xSigner',
        data: {
          types: {
            EIP712Domain: [{ name: 'name', type: 'string' }],
            Permit: [{ name: 'owner', type: 'address' }],
          },
          primaryType: 'Permit',
          domain: { chainId: 1 },
          message: { owner: '0xOwner' },
        },
      },
    };

    it('should throw ValidationError for empty address', async () => {
      await expect(scan.scanEip712('', validRequest)).rejects.toThrow(ValidationError);
    });

    it('should throw ValidationError for missing msg data', async () => {
      await expect(scan.scanEip712('0xSigner', {} as ScanEIP712Request)).rejects.toThrow(
        ValidationError
      );
    });

    it('should throw ValidationError for missing msg.from', async () => {
      await expect(
        scan.scanEip712('0xSigner', {
          msg: {
            from: '',
            data: validRequest.msg.data,
          },
        })
      ).rejects.toThrow(ValidationError);
    });

    it('should throw ValidationError for missing types', async () => {
      await expect(
        scan.scanEip712('0xSigner', {
          msg: {
            from: '0xSigner',
            data: {
              ...validRequest.msg.data,
              types: undefined as unknown as Record<string, Array<{ name: string; type: string }>>,
            },
          },
        })
      ).rejects.toThrow(ValidationError);
    });

    it('should throw ValidationError for missing primaryType', async () => {
      await expect(
        scan.scanEip712('0xSigner', {
          msg: {
            from: '0xSigner',
            data: {
              ...validRequest.msg.data,
              primaryType: '',
            },
          },
        })
      ).rejects.toThrow(ValidationError);
    });

    it('should throw ValidationError for missing domain', async () => {
      await expect(
        scan.scanEip712('0xSigner', {
          msg: {
            from: '0xSigner',
            data: {
              ...validRequest.msg.data,
              domain: undefined as unknown as { chainId: number },
            },
          },
        })
      ).rejects.toThrow(ValidationError);
    });

    it('should throw ValidationError for missing domain.chainId', async () => {
      await expect(
        scan.scanEip712('0xSigner', {
          msg: {
            from: '0xSigner',
            data: {
              ...validRequest.msg.data,
              domain: {} as { chainId: number },
            },
          },
        })
      ).rejects.toThrow(ValidationError);
    });

    it('should throw ValidationError for invalid domain.chainId', async () => {
      await expect(
        scan.scanEip712('0xSigner', {
          msg: {
            from: '0xSigner',
            data: {
              ...validRequest.msg.data,
              domain: { chainId: 999 },
            },
          },
        })
      ).rejects.toThrow(ValidationError);
      await expect(
        scan.scanEip712('0xSigner', {
          msg: {
            from: '0xSigner',
            data: {
              ...validRequest.msg.data,
              domain: { chainId: 999 },
            },
          },
        })
      ).rejects.toThrow('Invalid chain ID in EIP-712 domain');
    });

    it('should throw ValidationError for mismatched signer address', async () => {
      await expect(
        scan.scanEip712('0xSigner', {
          msg: {
            from: '0xDifferentAddress',
            data: validRequest.msg.data,
          },
        })
      ).rejects.toThrow(ValidationError);
      await expect(
        scan.scanEip712('0xSigner', {
          msg: {
            from: '0xDifferentAddress',
            data: validRequest.msg.data,
          },
        })
      ).rejects.toThrow('Signer address must match msg.from');
    });

    it('should make API call with valid request', async () => {
      mockHttpClient.post.mockResolvedValueOnce({
        data: eip712ScanResponse,
        status: 200,
        headers: new Headers(),
      });

      const result = await scan.scanEip712('0xSigner', validRequest);

      expect(mockHttpClient.post).toHaveBeenCalledWith(
        '/scan/0xSigner/eip712',
        validRequest,
        expect.any(Object)
      );
      expect(result.chain).toBe('eth');
      expect(result.simulation.counterpartyRisk?.high).toBe(1);
    });

    it('should include refreshCache when provided', async () => {
      mockHttpClient.post.mockResolvedValueOnce({
        data: eip712ScanResponse,
        status: 200,
        headers: new Headers(),
      });

      await scan.scanEip712('0xSigner', validRequest, { refreshCache: true });

      expect(mockHttpClient.post).toHaveBeenCalledWith(
        '/scan/0xSigner/eip712?refreshCache=true',
        validRequest,
        expect.any(Object)
      );
    });
  });

  describe('startRiskScan', () => {
    it('should throw ValidationError for invalid address', async () => {
      await expect(scan.startRiskScan('invalid', { chain: Chain.ETH })).rejects.toThrow(
        ValidationError
      );
    });

    it('should throw ValidationError when chain is not provided and no default is set', async () => {
      const validAddress = '0x742d35Cc6634C0532925a3b844Bc454e4438f44e';
      await expect(scan.startRiskScan(validAddress)).rejects.toThrow(ValidationError);
      await expect(scan.startRiskScan(validAddress)).rejects.toThrow('Chain is required');
    });

    it('should make POST to /scan/{address} with chain param', async () => {
      const validAddress = '0x742d35Cc6634C0532925a3b844Bc454e4438f44e';
      mockHttpClient.post.mockResolvedValueOnce({
        data: { success: true, status: 'queued' },
        status: 200,
        headers: new Headers(),
      });

      const result = await scan.startRiskScan(validAddress, { chain: Chain.ETH });

      expect(mockHttpClient.post).toHaveBeenCalledWith(
        `/scan/${encodeURIComponent(validAddress)}?chain=eth`,
        undefined,
        expect.any(Object)
      );
      expect(result.success).toBe(true);
    });

    it('should use default chain when provided', async () => {
      const scanWithDefault = new ScanResource(mockHttpClient as unknown as HttpClient, Chain.ETH);
      const validAddress = '0x742d35Cc6634C0532925a3b844Bc454e4438f44e';
      mockHttpClient.post.mockResolvedValueOnce({
        data: { success: true },
        status: 200,
        headers: new Headers(),
      });

      await scanWithDefault.startRiskScan(validAddress);

      expect(mockHttpClient.post).toHaveBeenCalledWith(
        expect.stringContaining('chain=eth'),
        undefined,
        expect.any(Object)
      );
    });

    it('should pass timeout to httpClient', async () => {
      const validAddress = '0x742d35Cc6634C0532925a3b844Bc454e4438f44e';
      mockHttpClient.post.mockResolvedValueOnce({
        data: { success: true },
        status: 200,
        headers: new Headers(),
      });

      await scan.startRiskScan(validAddress, { chain: Chain.ETH, timeout: 30000 });

      expect(mockHttpClient.post).toHaveBeenCalledWith(
        expect.any(String),
        undefined,
        expect.objectContaining({ timeout: 30000 })
      );
    });
  });

  describe('getRiskScanStatus', () => {
    it('should throw ValidationError for invalid address', async () => {
      await expect(scan.getRiskScanStatus('invalid', { chain: Chain.ETH })).rejects.toThrow(
        ValidationError
      );
    });

    it('should throw ValidationError when chain is not provided and no default is set', async () => {
      const validAddress = '0x742d35Cc6634C0532925a3b844Bc454e4438f44e';
      await expect(scan.getRiskScanStatus(validAddress)).rejects.toThrow(ValidationError);
    });

    it('should make GET to /status/{address} with chain param', async () => {
      const validAddress = '0x742d35Cc6634C0532925a3b844Bc454e4438f44e';
      mockHttpClient.get.mockResolvedValueOnce({
        data: { status: 'complete', score: 42 },
        status: 200,
        headers: new Headers(),
      });

      const result = await scan.getRiskScanStatus(validAddress, { chain: Chain.ETH });

      expect(mockHttpClient.get).toHaveBeenCalledWith(
        `/status/${encodeURIComponent(validAddress)}?chain=eth`,
        expect.any(Object)
      );
      expect(result.status).toBe('complete');
      expect(result.score).toBe(42);
    });

    it('should pass timeout to httpClient', async () => {
      const validAddress = '0x742d35Cc6634C0532925a3b844Bc454e4438f44e';
      mockHttpClient.get.mockResolvedValueOnce({
        data: { status: 'pending' },
        status: 200,
        headers: new Headers(),
      });

      await scan.getRiskScanStatus(validAddress, { chain: Chain.ETH, timeout: 15000 });

      expect(mockHttpClient.get).toHaveBeenCalledWith(
        expect.any(String),
        expect.objectContaining({ timeout: 15000 })
      );
    });
  });
});

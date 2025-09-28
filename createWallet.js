// createWallet.js
require('dotenv').config();

const bip39 = require('bip39');
const ecc = require('tiny-secp256k1');
const { BIP32Factory } = require('bip32');
const bitcoin = require('bitcoinjs-lib');
const { ECPairFactory } = require('ecpair');

// Khởi tạo BIP32 và ECPair với ECC
const bip32 = BIP32Factory(ecc);
const ECPair = ECPairFactory(ecc);

// Lấy network: mainnet hoặc testnet
const NETWORK_CHOICE = process.env.NETWORK === 'mainnet'
  ? bitcoin.networks.bitcoin
  : bitcoin.networks.testnet;

function createWallet(index = 0) {
  // Sinh mnemonic (24 từ) hoặc lấy từ biến môi trường
  const mnemonic = process.env.MNEMONIC || bip39.generateMnemonic(256);
  const seed = bip39.mnemonicToSeedSync(mnemonic);

  // BIP44: m / purpose' / coin_type' / account' / change / address_index
  const purpose = 44;
  const coin = (NETWORK_CHOICE === bitcoin.networks.bitcoin) ? 0 : 1; // 0=BTC mainnet, 1=Testnet
  const path = `m/${purpose}'/${coin}'/0'/0/${index}`;

  // Dẫn xuất key từ seed
  const root = bip32.fromSeed(seed, NETWORK_CHOICE);
  const child = root.derivePath(path);

  const keyPair = ECPair.fromPrivateKey(child.privateKey);

  // ✅ Fix: ép pubkey sang Buffer
  const { address } = bitcoin.payments.p2pkh({
    pubkey: Buffer.from(keyPair.publicKey),
    network: NETWORK_CHOICE
  });

  return {
    mnemonic,
    path,
    address,
    privateKeyWIF: keyPair.toWIF()
  };
}

// Lấy index từ args hoặc từ .env
const idx = parseInt(process.argv[2] || process.env.ACCOUNT_INDEX || '0', 10);
const wallet = createWallet(idx);

// In kết quả
console.log('=== TẠO WALLET ===');
console.log('NETWORK:', process.env.NETWORK || 'testnet');
console.log('Derivation path:', wallet.path);
console.log('Address (P2PKH):', wallet.address);
console.log('Private key (WIF):', wallet.privateKeyWIF);
console.log('Mnemonic (24 words) - **LƯU KĨ** và không chia sẻ, có thể bỏ vào .env dưới tên MNEMONIC:\n', wallet.mnemonic);

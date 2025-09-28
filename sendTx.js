// sendTx.js
require('dotenv').config();
const bip39 = require('bip39');
const BIP32Factory = require('bip32').default || require('bip32');
const ecc = require('tiny-secp256k1');
const bip32 = BIP32Factory(ecc);
const bitcoin = require('bitcoinjs-lib');
const axios = require('axios');

const NETWORK = process.env.NETWORK === 'mainnet' ? bitcoin.networks.bitcoin : bitcoin.networks.testnet;
const COIN_TYPE = NETWORK === bitcoin.networks.bitcoin ? 0 : 1;

function getAccountFromMnemonic(mnemonic, index = 0) {
  const seed = bip39.mnemonicToSeedSync(mnemonic);
  const root = bip32.fromSeed(seed, NETWORK);
  const path = `m/44'/${COIN_TYPE}'/0'/0/${index}`;
  const child = root.derivePath(path);

  // ⚡ fix lỗi pubkey Uint8Array -> Buffer
  const pubkey = Buffer.isBuffer(child.publicKey)
    ? child.publicKey
    : Buffer.from(child.publicKey);

  const { address } = bitcoin.payments.p2pkh({ pubkey, network: NETWORK });
  return { child, address, path };
}

async function getUtxos(address) {
  const base = (NETWORK === bitcoin.networks.testnet)
    ? 'https://blockstream.info/testnet/api'
    : 'https://blockstream.info/api';
  const utxoUrl = `${base}/address/${address}/utxo`;
  const resp = await axios.get(utxoUrl);
  return resp.data;
}

async function pushTx(rawHex) {
  const base = (NETWORK === bitcoin.networks.testnet)
    ? 'https://blockstream.info/testnet/api'
    : 'https://blockstream.info/api';
  const url = `${base}/tx`;
  const resp = await axios.post(url, rawHex, {
    headers: { 'Content-Type': 'text/plain' },
  });
  return resp.data;
}

(async () => {
  if (!process.env.MNEMONIC) {
    console.error('⚠️ Vui lòng đặt MNEMONIC trong .env trước (copy từ createWallet).');
    process.exit(1);
  }

  const toAddress = process.argv[2];
  const amountBtc = parseFloat(process.argv[3]);

  if (!toAddress || !amountBtc) {
    console.error('⚠️ Cách dùng: node sendTx.js <địa_chỉ_nhận> <số_lượng_BTC>');
    process.exit(1);
  }

  const index = parseInt(process.env.ACCOUNT_INDEX || '0', 10);
  const { child, address } = getAccountFromMnemonic(process.env.MNEMONIC.trim(), index);

  console.log('🔑 Địa chỉ gửi:', address);
  console.log('📤 Địa chỉ nhận:', toAddress);
  console.log('💰 Số lượng BTC muốn gửi:', amountBtc);

  const utxos = await getUtxos(address);
  if (utxos.length === 0) {
    console.error('❌ Không có UTXO khả dụng (số dư = 0)');
    process.exit(1);
  }

  const psbt = new bitcoin.Psbt({ network: NETWORK });

  let totalInput = 0;
  for (const u of utxos) {
    if (totalInput >= amountBtc * 1e8 + 1000) break; // phí ~1000 sat
    const rawTx = await axios.get(
      `${NETWORK === bitcoin.networks.testnet
        ? 'https://blockstream.info/testnet/api'
        : 'https://blockstream.info/api'}/tx/${u.txid}/hex`
    );
    psbt.addInput({
      hash: u.txid,
      index: u.vout,
      nonWitnessUtxo: Buffer.from(rawTx.data, 'hex'),
    });
    totalInput += u.value;
  }

  const sendValue = Math.floor(amountBtc * 1e8);
  const fee = 1000;
  const change = totalInput - sendValue - fee;

  if (change < 0) {
    console.error('❌ Không đủ balance để gửi (thiếu fee hoặc số dư nhỏ).');
    process.exit(1);
  }

  psbt.addOutput({ address: toAddress, value: sendValue });
  if (change > 0) {
    psbt.addOutput({ address, value: change });
  }

  psbt.signAllInputs(child);
  psbt.validateSignaturesOfAllInputs();
  psbt.finalizeAllInputs();

  const rawTx = psbt.extractTransaction().toHex();
  console.log('📦 Raw TX:', rawTx);

  try {
    const txid = await pushTx(rawTx);
    console.log('✅ Gửi thành công! TxID:', txid);
  } catch (err) {
    console.error('❌ Lỗi gửi transaction:', err.response ? err.response.data : err.message);
  }
})();

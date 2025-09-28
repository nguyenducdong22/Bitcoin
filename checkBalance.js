// // checkBalance.js
// require('dotenv').config();
// const bip39 = require('bip39');
// const ecc = require('tiny-secp256k1');
// const { BIP32Factory } = require('bip32');
// const bitcoin = require('bitcoinjs-lib');
// const axios = require('axios');

// // Tạo bip32 factory với ECC
// const bip32 = BIP32Factory(ecc);

// const NETWORK = process.env.NETWORK === 'mainnet'
//   ? bitcoin.networks.bitcoin
//   : bitcoin.networks.testnet;

// const COIN_TYPE = NETWORK === bitcoin.networks.bitcoin ? 0 : 1;

// function getAddressFromMnemonic(mnemonic, index = 0) {
//   const seed = bip39.mnemonicToSeedSync(mnemonic);
//   const root = bip32.fromSeed(seed, NETWORK);
//   const path = `m/44'/${COIN_TYPE}'/0'/0/${index}`;
//   const child = root.derivePath(path);

//   // ép sang Buffer vì pubkey trả về Uint8Array
//   const { address } = bitcoin.payments.p2pkh({
//     pubkey: Buffer.from(child.publicKey),
//     network: NETWORK,
//   });

//   return { address, path };
// }

// async function getUtxos(address) {
//   // Mempool API (mainnet / testnet)
//   const base = (NETWORK === bitcoin.networks.testnet)
//     ? 'https://mempool.space/testnet/api'
//     : 'https://mempool.space/api';
//   const utxoUrl = `${base}/address/${address}/utxo`;
//   const resp = await axios.get(utxoUrl);
//   return resp.data; // array of { txid, vout, value }
// }

// (async () => {
//   if (!process.env.MNEMONIC) {
//     console.error('❌ Vui lòng đặt MNEMONIC trong .env trước (sao chép từ createWallet).');
//     process.exit(1);
//   }

//   const index = parseInt(process.env.ACCOUNT_INDEX || '0', 10);
//   const { address, path } = getAddressFromMnemonic(process.env.MNEMONIC.trim(), index);

//   console.log('=== CHECK BALANCE ===');
//   console.log('Address:', address);
//   console.log('Derivation path:', path);

//   try {
//     const utxos = await getUtxos(address);
//     let total = 0;
//     if (utxos.length === 0) {
//       console.log('💰 Số dư: 0 BTC (không có UTXO)');
//     } else {
//       console.log('🔹 UTXOs:');
//       utxos.forEach((u, i) => {
//         console.log(`${i + 1}. txid: ${u.txid}, vout: ${u.vout}, value: ${u.value} sats`);
//         total += u.value;
//       });
//       console.log('---');
//       console.log('💰 Tổng (satoshi):', total);
//       console.log('💰 Tổng (BTC):', (total / 1e8).toFixed(8));
//     }
//   } catch (err) {
//     console.error('❌ Lỗi khi gọi API:', err.response ? err.response.data : err.message);
//   }
// })();



// checkBalance.js
require('dotenv').config();
const axios = require('axios');
const bitcoin = require('bitcoinjs-lib');

const NETWORK = process.env.NETWORK === 'mainnet'
  ? bitcoin.networks.bitcoin
  : bitcoin.networks.testnet;

// Hàm gọi API lấy UTXO
async function getUtxos(address) {
  const base = (NETWORK === bitcoin.networks.testnet)
    ? 'https://mempool.space/testnet/api'
    : 'https://mempool.space/api';
  const utxoUrl = `${base}/address/${address}/utxo`;
  const resp = await axios.get(utxoUrl);
  return resp.data;
}

(async () => {
  // Nếu truyền địa chỉ khi chạy lệnh thì lấy, ngược lại lấy từ mnemonic
  const inputAddress = process.argv[2]; // node checkBalance.js <address>

  if (!inputAddress && !process.env.MNEMONIC) {
    console.error('❌ Vui lòng truyền địa chỉ hoặc đặt MNEMONIC trong .env');
    process.exit(1);
  }

  let address;
  if (inputAddress) {
    address = inputAddress.trim();
  } else {
    // fallback: generate từ mnemonic (giữ code cũ ở đây nếu cần)
    console.error('⚠️ Chức năng lấy từ mnemonic đang tắt. Vui lòng truyền address trực tiếp.');
    process.exit(1);
  }

  console.log('=== CHECK BALANCE ===');
  console.log('Address:', address);

  try {
    const utxos = await getUtxos(address);
    let total = 0;
    if (utxos.length === 0) {
      console.log('💰 Số dư: 0 BTC (không có UTXO)');
    } else {
      console.log('🔹 UTXOs:');
      utxos.forEach((u, i) => {
        console.log(`${i + 1}. txid: ${u.txid}, vout: ${u.vout}, value: ${u.value} sats`);
        total += u.value;
      });
      console.log('---');
      console.log('💰 Tổng (satoshi):', total);
      console.log('💰 Tổng (BTC):', (total / 1e8).toFixed(8));
    }
  } catch (err) {
    console.error('❌ Lỗi khi gọi API:', err.response ? err.response.data : err.message);
  }
})();

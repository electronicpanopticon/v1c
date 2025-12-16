const HDWalletProvider = require("truffle-hdwallet-provider");
const path = require('path');

module.exports = {
  contracts_build_directory: path.join(__dirname, "./client/src/contracts"),

  networks: {
    development: {
     host: "127.0.0.1",     // Localhost (default: none)
     port: 8545,            // Standard Ethereum port (default: none)
     network_id: "*",       // Any network (default: none)
    },
    ropsten: {
      provider: function() {
        return new HDWalletProvider(process.env.MNEMONIC, "https://ropsten.infura.io/v3/29c9aca6789b4ec5b2c3bc6b4a31e5b8");
      },
      network_id: 3
    }
  },

  // Set default mocha options here, use special reporters etc.
  mocha: {
    useColors: true,
    // timeout: 100000
  },

  // Configure your compilers
  compilers: {
    solc: {
      version: "0.5.2",    // Fetch exact version from solc-bin (default: truffle's version)
      // docker: true,        // Use "0.5.1" you've installed locally with docker (default: false)
      // settings: {          // See the solidity docs for advice about optimization and evmVersion
      //  optimizer: {
      //    enabled: false,
      //    runs: 200
      //  },
      //  evmVersion: "byzantium"
      // }
    }
  }
}

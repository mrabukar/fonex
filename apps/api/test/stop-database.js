const { execFileSync } = require('node:child_process');

module.exports = () => {
  execFileSync('docker', ['rm', '-f', '-v', globalThis.testDatabaseId]);
};

const { TestEnvironment } = require('jest-environment-node');

class CustomNodeEnvironment extends TestEnvironment {
  constructor(config, context) {
    super(config, context);
    this.global.Uint8Array = Uint8Array;
    this.global.ArrayBuffer = ArrayBuffer;
  }
}

module.exports = CustomNodeEnvironment;


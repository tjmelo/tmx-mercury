// react-router 7 uses TextEncoder/TextDecoder, which jsdom does not expose.
const { TextDecoder, TextEncoder } = require('util');

global.TextEncoder = TextEncoder;
global.TextDecoder = TextDecoder;

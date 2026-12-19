'use strict';
// Loads only the parts of node-forge this service uses (certificates, RSA keys, ASN.1, SHA-256).
// require('node-forge') pulls in the whole library, including TLS, SSH and PKCS#7, which more than doubles the bundle.
const forge = require('node-forge/lib/forge');
require('node-forge/lib/asn1');
require('node-forge/lib/pki');
require('node-forge/lib/sha256');
module.exports = forge;

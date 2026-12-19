// vetrocustom: the userscript ships inside the widget (service/dist/userScript.js, copied by build-service.js) and this
// service serves it, instead of loading whoisjayd's latest build from jsDelivr at every start. A TV then runs exactly the
// build Vetro installed, and starting does not depend on the CDN right after the TV comes on.
module.exports = 'http://localhost:8100/tizentube/userScript.js';

const { LimitedSizeDocument } = require('../node_modules/mongoose/node_modules/mongodb/lib/cmap/handshake/client_metadata');
const { BSON } = require('../node_modules/mongoose/node_modules/mongodb/lib/bson');

test('check LimitedSizeDocument in mongodb 7.9.1', () => {
  const doc = new LimitedSizeDocument(512);
  console.log('add driver:', doc.ifItFitsItSits('driver', { name: 'nodejs', version: '7.9.1' }));
  console.log('toObject:', JSON.stringify(doc.toObject()));
  console.log('BSON serialize Map:', BSON.serialize(new Map().set('a', 1)));
});

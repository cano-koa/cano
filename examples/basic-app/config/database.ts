export default {
  stores: {
    mongo: {
      connection: { uri: process.env.MONGODB_URI },
      adapter: 'mongoose',
      options: {
        maxPoolSize: 10,
      },
    },
  },
  storeDefault: 'mongo',
};

const mongoose = require('mongoose');

/**
 * Connect to MongoDB using the configured MONGO_URI.
 * Also detects whether the connected MongoDB deployment supports multi-document transactions
 * (replica set or mongos) so spending operations can use transactions when available and
 * fall back safely to atomic conditional updates on standalone instances.
 */
let transactionsSupported = false;

const connectDB = async () => {
  const uri = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/fundly';
  const conn = await mongoose.connect(uri, {
    serverSelectionTimeoutMS: 5000,
  });

  try {
    const admin = conn.connection.db.admin();
    const hello = await admin.command({ hello: 1 });
    transactionsSupported = Boolean(hello.setName || hello.msg === 'isdbgrid');
  } catch {
    transactionsSupported = false;
  }

  console.log(
    `MongoDB connected: ${conn.connection.host} (transactions: ${transactionsSupported ? 'enabled' : 'atomic-fallback'})`
  );
  return conn;
};

const isTransactionsSupported = () => transactionsSupported;

module.exports = { connectDB, isTransactionsSupported };

import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';

const uri = process.env.MONGODB_URI;

if (!uri) {
  console.error('MONGODB_URI environment variable is required');
  process.exit(1);
}

async function createAdmin() {
  await mongoose.connect(uri);

  const salt = bcrypt.genSaltSync(10);
  const hashedPassword = bcrypt.hashSync('admin123', salt);

  // Drop existing test users
  await mongoose.connection.collection('users').deleteMany({
    email: { $in: ['admin@test.com', 'testqa@example.com'] }
  });

  // Create admin user
  const result = await mongoose.connection.collection('users').insertOne({
    fullName: 'Admin User',
    email: 'admin@test.com',
    password: hashedPassword,
    roles: ['admin'],
    status: true,
    devices: [],
    createdAt: new Date(),
    updatedAt: new Date()
  });

  console.log('Admin created:', result.insertedId);
  await mongoose.disconnect();
}

createAdmin().catch(console.error);

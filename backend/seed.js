import 'dotenv/config';
import bcrypt from 'bcryptjs';
import connectDB from './config/db.js';
import User from './models/User.js';
import Book from './models/Book.js';

async function seed() {
  await connectDB();
  const { ADMIN_EMAIL, ADMIN_PASSWORD, ADMIN_NAME = 'FreeBook Administrator' } = process.env;
  if (!ADMIN_EMAIL || !ADMIN_PASSWORD || ADMIN_PASSWORD.length < 12) {
    throw new Error('Set ADMIN_EMAIL and an ADMIN_PASSWORD of at least 12 characters before seeding');
  }
  let admin = await User.findOne({ email: ADMIN_EMAIL.toLowerCase() });
  if (!admin) {
    admin = await User.create({
      name: ADMIN_NAME, email: ADMIN_EMAIL.toLowerCase(),
      passwordHash: await bcrypt.hash(ADMIN_PASSWORD, 12), role: 'admin'
    });
    console.log(`Admin created: ${admin.email}`);
  } else if (admin.role !== 'admin') {
    throw new Error('ADMIN_EMAIL belongs to a non-admin user; choose a different address');
  } else {
    console.log(`Admin already exists: ${admin.email}`);
  }
  const sampleUser = await User.findOne({ role: 'outside' });
  if (sampleUser && await Book.countDocuments() === 0) {
    await Book.insertMany([
      { title: 'The Great Gatsby', author: 'F. Scott Fitzgerald', category: 'Fiction', description: 'A classic novel ready for a new reader.', condition: 'Good', owner: sampleUser.id, ownerName: sampleUser.name, ownerType: 'outside', location: sampleUser.location },
      { title: 'Introduction to Algorithms', author: 'Thomas H. Cormen', category: 'Computer Science', description: 'Helpful reference for computer science students.', condition: 'Used', owner: sampleUser.id, ownerName: sampleUser.name, ownerType: 'outside', location: sampleUser.location }
    ]);
    console.log('Sample books created');
  } else {
    console.log('To seed sample books, first register an outside user; books are created only when there are no books.');
  }
  process.exit(0);
}

seed().catch((error) => { console.error(error); process.exit(1); });

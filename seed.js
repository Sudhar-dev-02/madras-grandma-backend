const mongoose = require('mongoose');
const connectDatabase = require('./config/db');
const { initializeModels } = require('./models');
const { seedCatalog } = require('./controllers/storeController');
const { ensureDefaultAdmin } = require('./controllers/authController');

async function seed() {
  await connectDatabase();
  await initializeModels();
  await seedCatalog();
  await ensureDefaultAdmin();

  console.log('Catalog and default admin seed complete.');
  await mongoose.disconnect();
}

if (require.main === module) {
  seed().catch((err) => {
    console.error('Seed error:', err);
    process.exit(1);
  });
}

module.exports = { seed };

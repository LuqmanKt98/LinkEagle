require('dotenv').config();
const app = require('./app');
const connectDB = require('./config/db');

const PORT = process.env.PORT || 5000;

async function start() {
  await connectDB();
  app.listen(PORT, () => {
    console.log(`[server] LinkEagle API listening on http://localhost:${PORT}`);
    console.log(`[server] Short links base: ${process.env.SHORT_LINK_BASE_URL || `http://localhost:${PORT}`}`);
  });
}

start();

// Surface unexpected failures instead of dying silently.
process.on('unhandledRejection', (reason) => {
  console.error('[server] Unhandled rejection:', reason);
});

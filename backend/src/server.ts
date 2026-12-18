import 'dotenv/config';
import { app } from './app.js';
import { connectDatabase } from './config/db.js';

const port = Number(process.env.PORT ?? 4000);

try {
  await connectDatabase();
  app.listen(port, () => console.log(`🚀 CampusLoop API running at http://localhost:${port}`));
} catch (error) {
  console.error('❌ API startup failed:', error);
  process.exit(1);
}

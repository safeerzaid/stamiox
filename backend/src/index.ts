import { config } from './config';
import { createApp } from './app';
import { bootstrapAdmin } from './admin/bootstrap';
import { startBlogScheduler } from './admin/blogs.controller';
import { startMaintenance } from './services/maintenance';

const app = createApp();

// Start Server
bootstrapAdmin().catch((e) => console.error('Admin bootstrap failed:', e));
startBlogScheduler();
startMaintenance();
app.listen(config.port, () => {
  console.log(`=============================================`);
  console.log(`🚀 StampDraw Backend Server running on port ${config.port}`);
  console.log(`🌐 Health check: http://localhost:${config.port}/health`);
  console.log(`🎯 Free to use — exports limited per account`);
  console.log(`=============================================`);
});

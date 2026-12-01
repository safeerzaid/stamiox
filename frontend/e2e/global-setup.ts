import { execFileSync } from 'child_process';
import path from 'path';

/** Empties the TEST database's auth tables and the e2e data/email folders (refuses any other database). */
export default function globalSetup() {
  const backendDir = path.join(__dirname, '..', '..', 'backend');
  execFileSync('node', ['scripts/with-test-db.js', 'node', 'scripts/e2e-reset.js'], { cwd: backendDir, stdio: 'inherit' });
}

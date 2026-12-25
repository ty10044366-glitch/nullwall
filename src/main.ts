// ============================================================================
// NULLWALL — Application Entrypoint
// ============================================================================

import './ui/styles.css';
import { NullwallApp } from './ui/responsiveApp.ts';

function bootstrap(): void {
  const root = document.getElementById('app');
  if (!root) {
    throw new Error('NULLWALL: Root element #app not found.');
  }
  new NullwallApp(root);
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', bootstrap, { once: true });
} else {
  bootstrap();
}

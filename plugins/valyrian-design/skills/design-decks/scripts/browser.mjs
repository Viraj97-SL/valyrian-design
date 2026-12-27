// Playwright from the project, or else the global install.
import { execSync } from 'node:child_process';
import { createRequire } from 'node:module';

export async function launch() {
  let playwright;
  try {
    playwright = createRequire(`${process.cwd()}/`)('playwright');
  } catch {
    playwright = createRequire('/')(`${execSync('npm root -g').toString().trim()}/playwright`);
  }
  return playwright.chromium.launch();
}

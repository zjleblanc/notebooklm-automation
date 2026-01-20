const { chromium } = require('playwright');

async function login() {
  console.log('\n🔐 NotebookLM Google Sign-In\n');
  console.log('This will open a browser window for you to sign in to Google.');
  console.log('Your session will be saved to ./browser-data for future use.\n');

  const userDataDir = './browser-data';
  
  const browser = await chromium.launchPersistentContext(userDataDir, {
    headless: false,
    viewport: { width: 1280, height: 800 },
  });

  const page = browser.pages()[0] || await browser.newPage();

  try {
    console.log('Navigating to NotebookLM...');
    await page.goto('https://notebooklm.google.com', { waitUntil: 'domcontentloaded', timeout: 60000 });

    // Check if already signed in
    if (!page.url().includes('accounts.google.com')) {
      console.log('\n✅ You are already signed in!');
      console.log('Session saved to ./browser-data');
      console.log('\nYou can now run: npm run start\n');
      await page.waitForTimeout(3000);
      await browser.close();
      return;
    }

    console.log('\n⚠️  Please sign in to your Google account in the browser window.');
    console.log('The script will detect when sign-in is complete.\n');

    // Wait for redirect back to NotebookLM after sign-in
    await page.waitForURL('**/notebooklm.google.com/**', { timeout: 300000 }); // 5 min timeout
    
    console.log('\n✅ Sign-in successful!');
    console.log('Session saved to ./browser-data');
    console.log('\nYou can now run: npm run start\n');

    // Wait a moment to ensure session is saved
    await page.waitForTimeout(2000);

  } catch (error) {
    console.error('\n❌ Error:', error.message);
    console.log('Please try again.\n');
  } finally {
    await browser.close();
  }
}

login().catch(console.error);

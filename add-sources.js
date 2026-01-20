const { chromium } = require('playwright');
const readline = require('readline');

// Track files that have already been added
const addedFiles = new Set();

// Helper function to prompt user for input
function prompt(question) {
  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
  });

  return new Promise((resolve) => {
    rl.question(question, (answer) => {
      rl.close();
      resolve(answer.trim());
    });
  });
}

// Helper function to click Add Source button
async function clickAddSource(page) {
  const addSourceSelectors = [
    'button:has-text("Add source")',
    'button:has-text("Add Source")',
    '[aria-label="Add source"]',
    '[aria-label="Add Source"]',
    'text=Add source',
    'text=+ Add source',
    'button:has-text("Add sources")',
    'button:has-text("Add Sources")',
    '[aria-label="Add sources"]',
    '[aria-label="Add Sources"]',
    'text=Add sources',
    'text=+ Add sources',
  ];

  for (const selector of addSourceSelectors) {
    try {
      const button = page.locator(selector).first();
      if (await button.isVisible({ timeout: 2000 })) {
        await button.click();
        return true;
      }
    } catch (e) {
      // Try next selector
    }
  }
  return false;
}

// Helper function to select Google Drive option
async function selectGoogleDrive(page) {
  const driveSelectors = [
    'span:has-text("Drive")',
    'span:has-text("Google Drive")',
  ];

  for (const selector of driveSelectors) {
    try {
      const option = page.locator(selector).first();
      if (await option.isVisible({ timeout: 2000 })) {
        await option.click();
        return true;
      }
    } catch (e) {
      // Try next selector
    }
  }
  return false;
}

// Helper function to get the picker frame
function getPickerFrame(page) {
  const frames = page.frames();
  for (const frame of frames) {
    const url = frame.url();
    if (url.includes('drive.google.com') || url.includes('picker')) {
      return frame;
    }
  }
  return page;
}

// Helper function to search in the picker
async function searchInPicker(targetFrame, page, searchTerm) {
  const searchSelectors = [
    'input[type="text"]',
    'input[aria-label*="Search"]',
    'input[aria-label*="search"]',
    'input[placeholder*="Search"]',
    'input[placeholder*="search"]',
    '[role="searchbox"]',
    'input.picker-searchInput',
  ];

  for (const selector of searchSelectors) {
    try {
      const searchInput = targetFrame.locator(selector).first();
      if (await searchInput.isVisible({ timeout: 3000 })) {
        await searchInput.click();
        await searchInput.fill(searchTerm);
        await page.waitForTimeout(500);
        await searchInput.press('Enter');
        return true;
      }
    } catch (e) {
      // Try next selector
    }
  }
  return false;
}

// Helper function to open the folder
async function openFolder(targetFrame, page, folderName) {
  const folderSelectors = [
    `[aria-label*="${folderName} Shared Google Drive Folder"]`,
  ];

  for (const selector of folderSelectors) {
    try {
      const folder = targetFrame.locator(selector).first();
      if (await folder.isVisible({ timeout: 3000 })) {
        await folder.dblclick();
        return true;
      }
    } catch (e) {
      // Try next selector
    }
  }
  return false;
}

// Helper function to get all file names in the picker
async function getFileNames(targetFrame) {
  await targetFrame.waitForTimeout(1000);
  
  // Try to get file elements - these are typically in a grid or list
  const fileSelectors = [
    '[role="option"]',
    '[role="gridcell"]',
    '.picker-item',
    '[data-id]',
  ];

  for (const selector of fileSelectors) {
    try {
      const files = targetFrame.locator(selector);
      const count = await files.count();
      if (count > 0) {
        const names = [];
        for (let i = 0; i < count; i++) {
          const text = await files.nth(i).textContent();
          if (text && text.trim()) {
            names.push(text.trim());
          }
        }
        if (names.length > 0) {
          return names;
        }
      }
    } catch (e) {
      // Try next selector
    }
  }
  return [];
}

// Helper function to click a specific file by name
async function clickFile(targetFrame, fileName) {
  
  const fileSelectors = [
    // Try exact text match first
    `text="${fileName}"`,
    // Try aria-label containing the file name
    `[aria-label*="${fileName}"]`,
    // Try role="option" with the file name (common in Drive picker)
    `[role="option"]:has-text("${fileName}")`,
    `[role="gridcell"]:has-text("${fileName}")`,
    // Generic contains
    `div:has-text("${fileName}")`,
    `span:has-text("${fileName}")`,
  ];

  for (const selector of fileSelectors) {
    try {
      const file = targetFrame.locator(selector).first();
      if (await file.isVisible({ timeout: 2000 })) {
        await file.click();
        return true;
      }
    } catch (e) {
      // Try next selector
    }
  }
  return false;
}

// Helper function to click confirm/insert button
// The button may be in the picker frame OR on the main page
async function clickConfirm(targetFrame, page) {
  const confirmSelectors = [
    'button:has-text("Insert")',
    'button:has-text("Select")',
    'button:has-text("OK")',
    'button:has-text("Add")',
    'button:has-text("Open")',
    '[aria-label="Insert"]',
    '[aria-label="Select"]',
  ];

  // Try the picker frame first
  for (const selector of confirmSelectors) {
    try {
      const confirmBtn = targetFrame.locator(selector).first();
      if (await confirmBtn.isVisible({ timeout: 1000 })) {
        await confirmBtn.click();
        return true;
      }
    } catch (e) {
      // Try next selector
    }
  }

  // Then try the main page (button might be outside the iframe)
  for (const selector of confirmSelectors) {
    try {
      const confirmBtn = page.locator(selector).first();
      if (await confirmBtn.isVisible({ timeout: 1000 })) {
        await confirmBtn.click();
        return true;
      }
    } catch (e) {
      // Try next selector
    }
  }

  return false;
}

async function addGoogleDriveSources() {
  // Prompt user for required inputs
  console.log('\n🗂️  NotebookLM Source Importer\n');
  
  const notebookId = await prompt('Enter the NotebookLM notebook ID: ');
  if (!notebookId) {
    console.error('❌ Notebook ID is required.');
    process.exit(1);
  }

  const folderName = await prompt('Enter the Google Drive folder name: ');
  if (!folderName) {
    console.error('❌ Folder name is required.');
    process.exit(1);
  }

  const NOTEBOOK_URL = `https://notebooklm.google.com/notebook/${notebookId}`;
  console.log(`\nNotebook URL: ${NOTEBOOK_URL}`);
  console.log(`Folder: ${folderName}\n`);

  const userDataDir = './browser-data';
  
  const browser = await chromium.launchPersistentContext(userDataDir, {
    headless: false,
    slowMo: 100,
    viewport: { width: 1280, height: 800 },
  });

  const page = browser.pages()[0] || await browser.newPage();

  try {
    console.log('Navigating to NotebookLM...');
    await page.goto(NOTEBOOK_URL, { waitUntil: 'domcontentloaded', timeout: 60000 });

    // Check if we need to sign in
    if (page.url().includes('accounts.google.com')) {
      console.log('\n⚠️  Google sign-in required.');
      console.log('Please sign in manually in the browser window.');
      console.log('The script will continue automatically after sign-in.\n');
      
      await page.waitForURL('**/notebooklm.google.com/**', { timeout: 300000 });
      console.log('Sign-in successful! Continuing...');
      await page.waitForLoadState('domcontentloaded');
    }

    console.log('Waiting for NotebookLM to load...');
    await page.waitForTimeout(5000);

    // First, open the picker to get the list of files
    console.log('Opening Drive picker to get file list...');
    
    if (!await clickAddSource(page)) {
      throw new Error('Could not find Add Source button.');
    }
    await page.waitForTimeout(1500);

    if (!await selectGoogleDrive(page)) {
      throw new Error('Could not find Google Drive option.');
    }
    await page.waitForTimeout(3000);

    let targetFrame = getPickerFrame(page);

    // Search for the folder
    console.log(`Searching for "${folderName}" folder...`);
    await searchInPicker(targetFrame, page, folderName);
    await page.waitForTimeout(2000);

    // Open the folder
    if (await openFolder(targetFrame, page, folderName)) {
      console.log(`Opened "${folderName}" folder`);
    } else {
      throw new Error(`Could not find "${folderName}" folder.`);
    }
    await page.waitForTimeout(2000);

    // Get list of all files in the folder
    const allFiles = await getFileNames(targetFrame);
    console.log(`Found ${allFiles.length} files in folder:`, allFiles);

    if (allFiles.length === 0) {
      throw new Error('No files found in folder. You may need to select files manually.');
    }

    // Close the picker for now (we'll reopen for each file)
    // Try pressing Escape or clicking outside
    const closePicker = targetFrame.locator('[aria-label*="Close picker"]').first();
    await closePicker.click();

    // Loop through each file and add it one by one
    for (let i = 0; i < allFiles.length; i++) {
      const fileName = allFiles[i];
      
      // Skip if already added
      if (addedFiles.has(fileName)) {
        console.log(`Skipping "${fileName}" (already added)`);
        continue;
      }

      console.log(`\n📄 Adding file ${i + 1}/${allFiles.length}: "${fileName}"`);

      // Open the Add Source dialog
      if (!await clickAddSource(page)) {
        console.log('Could not find Add Source button, retrying...');
        await page.waitForTimeout(2000);
        if (!await clickAddSource(page)) {
          throw new Error('Could not find Add Source button.');
        }
      }
      await page.waitForTimeout(1500);

      // Select Google Drive
      if (!await selectGoogleDrive(page)) {
        throw new Error('Could not find Google Drive option.');
      }
      await page.waitForTimeout(3000);

      // Get the picker frame (may be different each time)
      targetFrame = getPickerFrame(page);

      // Search for the folder
      await searchInPicker(targetFrame, page, folderName);
      await page.waitForTimeout(2000);

      // Open the folder
      await openFolder(targetFrame, page, folderName);
      await page.waitForTimeout(2000);

      // Click the specific file
      if (await clickFile(targetFrame, fileName)) {
        console.log(`Selected "${fileName}"`);
      } else {
        console.log(`⚠️  Could not select "${fileName}", skipping...`);
        await page.keyboard.press('Escape');
        await page.waitForTimeout(1000);
        continue;
      }

      // Wait for the confirm button to become enabled after selection
      await page.waitForTimeout(1000);

      // Click confirm button (check both frame and main page)
      if (await clickConfirm(targetFrame, page)) {
        console.log(`✅ Added "${fileName}"`);
        addedFiles.add(fileName);
      } else {
        console.log(`⚠️  Could not confirm selection for "${fileName}"`);
        await page.keyboard.press('Escape');
        await page.waitForTimeout(1000);
        continue;
      }

      // Wait for the file to be processed before adding the next one
      await page.waitForTimeout(3000);
    }

    console.log(`\n✅ Done! Added ${addedFiles.size} files to your notebook.`);
    console.log('Files added:', Array.from(addedFiles));
    console.log('\nBrowser will stay open. Press Ctrl+C to close.');
    await page.waitForTimeout(300000);

  } catch (error) {
    console.error('\n❌ Error:', error.message);
    console.log('\nThe script encountered an issue. You may need to complete the action manually.');
    console.log('Files added so far:', Array.from(addedFiles));
    console.log('The browser window will stay open for you to finish.\n');
    await page.waitForTimeout(300000);
  } finally {
    await browser.close();
  }
}

// Run the script
addGoogleDriveSources().catch(console.error);

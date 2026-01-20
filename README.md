# NotebookLM Source Importer

Automate adding Google Drive files to NotebookLM notebooks. This script uses Playwright to navigate the NotebookLM UI and add files from a specified Google Drive folder one by one.

## Prerequisites

- **Node.js** v18 or higher
- A Google account with access to NotebookLM and Google Drive
- Files in a shared Google Drive folder that you want to import

## Installation

1. Clone this repository or download the files

2. Install dependencies:
   ```bash
   npm install
   ```

3. Install Playwright browsers:
   ```bash
   npx playwright install
   ```

## Usage

### Step 1: Sign in to Google (one-time setup)

```bash
npm run login
```

This opens a browser window for you to sign in to your Google account. Your session is saved to `./browser-data` and reused for future runs.

### Step 2: Import files

```bash
npm run start
```

You'll be prompted for:
- **Notebook ID**: The ID from your NotebookLM URL  
  Example: If your notebook URL is `https://notebooklm.google.com/notebook/abc123-def456`, the ID is `abc123-def456`
- **Folder Name**: The exact name of the Google Drive folder containing your files

The script will:
- Navigate to your notebook
- Open the Google Drive picker
- Search for and open your folder
- Get the list of all files
- Add each file one by one

## Example

```
🗂️  NotebookLM Source Importer

Enter the NotebookLM notebook ID: ac029b05-b779-4369-a24e-6f4108829ea6
Enter the Google Drive folder name: My Research Papers

Notebook URL: https://notebooklm.google.com/notebook/ac029b05-b779-4369-a24e-6f4108829ea6
Folder: My Research Papers

Navigating to NotebookLM...
Waiting for NotebookLM to load...
Opening Drive picker to get file list...
Searching for "My Research Papers" folder...
Opened "My Research Papers" folder
Found 8 files in folder: [...]

📄 Adding file 1/8: "Document 1.pdf"
Selected "Document 1.pdf"
✅ Added "Document 1.pdf"

📄 Adding file 2/8: "Document 2.pdf"
...
```

## How It Works

1. **Separate Login Flow**: The `login.js` script handles Google sign-in separately, saving the session to `./browser-data`. This keeps the import script focused and allows you to re-authenticate without re-running the full import.

2. **Persistent Browser Session**: Both scripts use a persistent browser context stored in `./browser-data`. Once you sign in, subsequent runs reuse your session.

3. **File-by-File Import**: NotebookLM's UI doesn't support bulk file selection, so the script adds files one at a time by:
   - Opening the Add Source dialog
   - Selecting Google Drive
   - Searching for and opening the folder
   - Clicking on the specific file
   - Confirming the selection

4. **Tracking Added Files**: The script tracks which files have been added to avoid duplicates during a single run.

## Troubleshooting

### "Not signed in to Google"
Run `npm run login` first to sign in and create the browser session.

### "Could not find Add Source button"
The NotebookLM UI may have changed. Try refreshing the page or check if you're signed in.

### "Could not find folder"
Make sure the folder name matches exactly (case-sensitive). The folder must be a **Shared Google Drive Folder**.

### "Timeout exceeded" on page load
The script uses `domcontentloaded` instead of `networkidle` because NotebookLM maintains persistent connections. If you still get timeouts, your network may be slow—the script will keep the browser open so you can continue manually.

### Session expired
Delete the `./browser-data` folder and run `npm run login` again to create a fresh session.

## Notes

- The browser runs in **non-headless mode** so you can see what's happening and intervene if needed
- Google may block automated sign-ins, so manual sign-in is required on first run
- The browser stays open for 5 minutes after completion so you can verify the results
- Press `Ctrl+C` to close the browser and exit the script

## License

MIT

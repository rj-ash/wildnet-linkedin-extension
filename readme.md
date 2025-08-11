# LinkedIn Profile Tracker Chrome Extension

A Chrome extension that tracks LinkedIn profiles from search results and exports them to CSV.

## Features

- **Start/Stop Tracking**: Toggle tracking of LinkedIn profiles from search results
- **Automatic Detection**: Monitors DOM changes and page navigation
- **Duplicate Prevention**: Prevents saving the same profile multiple times
- **CSV Export**: Download tracked profiles as CSV file
- **Data Management**: Delete tracked profiles when needed

## Installation

1. Download or clone this repository
2. Open Chrome and navigate to `chrome://extensions/`
3. Enable "Developer mode" in the top right
4. Click "Load unpacked" and select the extension directory
5. The extension icon should appear in your toolbar

## Usage

1. Navigate to LinkedIn and perform a people search
2. Click the extension icon to open the popup
3. Click "Start Tracking" to begin collecting profiles
4. Navigate through search result pages - profiles will be automatically tracked
5. Click "Stop Tracking" when done
6. Use "Download List" to export profiles as CSV
7. Use "Delete List" to clear all tracked profiles

## Technical Details

- Uses XPath selectors to extract profile information
- Implements MutationObserver for dynamic content detection
- Prevents duplicate entries using URL tracking
- Stores data in Chrome's local storage
- Handles SPA navigation and page reloads

## File Structure


## Permissions

- `activeTab`: Access current LinkedIn tab
- `storage`: Store tracked profiles locally
- `downloads`: Download CSV files
- `host_permissions`: Access LinkedIn pages

## Troubleshooting

1. Ensure you're on a LinkedIn search results page
2. Check browser console for error messages
3. Verify extension has necessary permissions
4. Try refreshing the LinkedIn page and restarting tracking

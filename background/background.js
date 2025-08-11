class BackgroundManager {
    constructor() {
        console.log('BackgroundManager: Initializing...');
        this.init();
    }
    
    init() {
        console.log('BackgroundManager: Setting up message listener...');
        chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
            this.handleMessage(message, sender, sendResponse);
            return true; // Keep message channel open for async response
        });
        
        console.log('BackgroundManager: Background script initialized');
    }
    
    async handleMessage(message, sender, sendResponse) {
        try {
            console.log('BackgroundManager: Received message:', message.action);
            
            switch (message.action) {
                case 'downloadCSV':
                    await this.downloadCSV(message.profiles);
                    sendResponse({ success: true });
                    break;
                    
                case 'profilesUpdated':
                    console.log('BackgroundManager: Profiles updated - Total:', message.count, 'New:', message.newProfiles);
                    sendResponse({ success: true });
                    break;
                    
                default:
                    console.warn('BackgroundManager: Unknown message action:', message.action);
                    sendResponse({ success: false, error: 'Unknown action' });
            }
        } catch (error) {
            console.error('BackgroundManager: Error handling message:', error);
            sendResponse({ success: false, error: error.message });
        }
    }
    
    async downloadCSV(profiles) {
        console.log("BackgroundManager: Starting CSV download process...");
    
        // Step log: profile count
        console.log("BackgroundManager: Profiles received for download =>", profiles.length);
    
        try {
            const csvContent = this.createCSV(profiles);
            console.log("BackgroundManager: CSV content generated successfully");
    
            // Create Blob
            const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
            console.log("BackgroundManager: Blob object created");
    
            // Generate URL
            const url = URL.createObjectURL(blob);
            console.log("BackgroundManager: Object URL created =>", url);
    
            // Generate filename
            const timestamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, -5);
            const filename = `linkedin-profiles-${timestamp}.csv`;
            console.log("BackgroundManager: Filename generated =>", filename);
    
            // Try to download
            console.log("BackgroundManager: Calling chrome.downloads.download...");
            await chrome.downloads.download({
                url: url,
                filename: filename,
                saveAs: true
            });
    
            console.log("✅ BackgroundManager: chrome.downloads.download executed without throwing errors.");
    
        } catch (error) {
            console.error("❌ BackgroundManager: CSV Download FAILED.");
            console.error("Error Name:", error.name);
            console.error("Error Message:", error.message);
            console.error("Full Error Object:", error);
        }
    }
    
    
    createCSV(profiles) {
        try {
            console.log('BackgroundManager: Converting profiles to CSV format...');
            
            // CSV header
            let csvContent = 'Name,LinkedIn URL\n';
            
            // Add each profile as a CSV row
            profiles.forEach((profile, index) => {
                try {
                    // Escape quotes in name and wrap in quotes if necessary
                    const escapedName = this.escapeCSVField(profile.name);
                    const escapedUrl = this.escapeCSVField(profile.url);
                    
                    csvContent += `${escapedName},${escapedUrl}\n`;
                } catch (error) {
                    console.error('BackgroundManager: Error processing profile at index', index, ':', error);
                }
            });
            
            console.log('BackgroundManager: CSV content created successfully');
            return csvContent;
            
        } catch (error) {
            console.error('BackgroundManager: Error creating CSV:', error);
            throw error;
        }
    }
    
    escapeCSVField(field) {
        if (typeof field !== 'string') {
            field = String(field);
        }
        
        // If field contains comma, quotes, or newlines, wrap in quotes and escape quotes
        if (field.includes(',') || field.includes('"') || field.includes('\n') || field.includes('\r')) {
            return '"' + field.replace(/"/g, '""') + '"';
        }
        
        return field;
    }
}

// Initialize background manager
console.log('LinkedIn Tracker background script loading...');
new BackgroundManager();

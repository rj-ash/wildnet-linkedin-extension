class PopupController {
    constructor() {
        console.log('PopupController: Initializing...');
        this.trackBtn = document.getElementById('trackBtn');
        this.downloadBtn = document.getElementById('downloadBtn');
        this.deleteBtn = document.getElementById('deleteBtn');
        this.status = document.getElementById('status');
        this.counter = document.getElementById('counter');
        
        this.isTracking = false;
        this.profileCount = 0;
        
        this.init();
    }
    
    async init() {
        try {
            console.log('PopupController: Setting up event listeners...');
            this.setupEventListeners();
            await this.loadState();
            await this.updateCounter();
            console.log('PopupController: Initialization complete');
        } catch (error) {
            console.error('PopupController: Initialization failed:', error);
            this.showStatus('Initialization failed', 'error');
        }
    }
    
    setupEventListeners() {
        this.trackBtn.addEventListener('click', () => this.toggleTracking());
        this.downloadBtn.addEventListener('click', () => this.downloadCSV());
        this.deleteBtn.addEventListener('click', () => this.deleteList());
    }
    
    async loadState() {
        try {
            console.log('PopupController: Loading state from storage...');
            const result = await chrome.storage.local.get(['isTracking']);
            this.isTracking = result.isTracking || false;
            this.updateTrackButton();
            console.log('PopupController: State loaded - isTracking:', this.isTracking);
        } catch (error) {
            console.error('PopupController: Failed to load state:', error);
        }
    }
    
    async updateCounter() {
        try {
            const result = await chrome.storage.local.get(['trackedProfiles']);
            const profiles = result.trackedProfiles || [];
            this.profileCount = profiles.length;
            this.counter.textContent = `Tracked Profiles: ${this.profileCount}`;
            
            // Enable/disable buttons based on profile count
            this.downloadBtn.disabled = this.profileCount === 0;
            this.deleteBtn.disabled = this.profileCount === 0;
            
            console.log('PopupController: Counter updated - count:', this.profileCount);
        } catch (error) {
            console.error('PopupController: Failed to update counter:', error);
        }
    }
    
    async toggleTracking() {
        try {
            console.log('PopupController: Toggling tracking state...');
            
            // Get current active tab
            const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
            
            if (!tab.url.includes('linkedin.com')) {
                this.showStatus('Please navigate to LinkedIn first', 'error');
                return;
            }
            
            this.isTracking = !this.isTracking;
            
            // Save state
            await chrome.storage.local.set({ isTracking: this.isTracking });
            
            // Send message to content script
            await chrome.tabs.sendMessage(tab.id, {
                action: this.isTracking ? 'startTracking' : 'stopTracking'
            });
            
            this.updateTrackButton();
            this.showStatus(
                this.isTracking ? 'Tracking started' : 'Tracking stopped',
                'success'
            );
            
            console.log('PopupController: Tracking toggled to:', this.isTracking);
        } catch (error) {
            console.error('PopupController: Failed to toggle tracking:', error);
            this.showStatus('Failed to toggle tracking', 'error');
            // Reset state on error
            this.isTracking = !this.isTracking;
            this.updateTrackButton();
        }
    }
    
    updateTrackButton() {
        if (this.isTracking) {
            this.trackBtn.textContent = 'Stop Tracking';
            this.trackBtn.classList.add('tracking');
        } else {
            this.trackBtn.textContent = 'Start Tracking';
            this.trackBtn.classList.remove('tracking');
        }
    }
    


    async downloadCSV() {
        try {
            console.log("PopupController: Starting downloadCSV()...");
    
            const result = await chrome.storage.local.get(['trackedProfiles']);
            const profiles = result.trackedProfiles || [];
            console.log("PopupController: Profiles count =>", profiles.length);
    
            if (profiles.length === 0) {
                console.warn("PopupController: No profiles to download.");
                this.showStatus('No profiles to download', 'error');
                return;
            }
    
            console.log("PopupController: Sending message to background script...");
            await chrome.runtime.sendMessage({
                action: 'downloadCSV',
                profiles: profiles
            });
    
            console.log("PopupController: Message sent successfully.");
            this.showStatus(`Download started for ${profiles.length} profiles`, 'success');
    
        } catch (error) {
            console.error("❌ PopupController: downloadCSV() failed.");
            console.error("Error Name:", error.name);
            console.error("Error Message:", error.message);
            console.error("Full Error Object:", error);
            this.showStatus('Failed to download CSV', 'error');
        }
    }
    

    
    async deleteList() {
        try {
            console.log('PopupController: Deleting profile list...');
            
            if (this.profileCount === 0) {
                this.showStatus('No profiles to delete', 'error');
                return;
            }
            
            // Confirm deletion
            if (!confirm(`Delete all ${this.profileCount} tracked profiles?`)) {
                return;
            }
            
            await chrome.storage.local.remove(['trackedProfiles']);
            await this.updateCounter();
            this.showStatus('Profile list deleted', 'success');
            
            console.log('PopupController: Profile list deleted successfully');
            
        } catch (error) {
            console.error('PopupController: Failed to delete list:', error);
            this.showStatus('Failed to delete list', 'error');
        }
    }
    
    showStatus(message, type) {
        this.status.textContent = message;
        this.status.className = `status ${type}`;
        this.status.style.display = 'block';
        
        // Hide status after 3 seconds
        setTimeout(() => {
            this.status.style.display = 'none';
        }, 3000);
    }
}

// Initialize popup when DOM is loaded
document.addEventListener('DOMContentLoaded', () => {
    console.log('Popup DOM loaded, initializing controller...');
    new PopupController();
});

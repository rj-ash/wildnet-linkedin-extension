class LinkedInTracker {
    constructor() {
        console.log('LinkedInTracker: Initializing content script...');
        this.isTracking = false;
        this.observer = null;
        this.trackedUrls = new Set();
        this.debounceTimer = null;
        this.currentPageUrl = window.location.href;
        
        this.init();
    }
    
    async init() {
        try {
            console.log('LinkedInTracker: Setting up message listener...');
            chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
                this.handleMessage(message, sender, sendResponse);
                return true; // Keep message channel open for async response
            });
            
            // Load existing tracked URLs to prevent duplicates
            await this.loadTrackedUrls();
            
            console.log('LinkedInTracker: Content script initialized successfully');
        } catch (error) {
            console.error('LinkedInTracker: Initialization failed:', error);
        }
    }
    
    async loadTrackedUrls() {
        try {
            const result = await chrome.storage.local.get(['trackedProfiles']);
            const profiles = result.trackedProfiles || [];
            this.trackedUrls = new Set(profiles.map(profile => profile.url));
            console.log('LinkedInTracker: Loaded', this.trackedUrls.size, 'existing URLs');
        } catch (error) {
            console.error('LinkedInTracker: Failed to load tracked URLs:', error);
        }
    }
    
    async handleMessage(message, sender, sendResponse) {
        try {
            console.log('LinkedInTracker: Received message:', message.action);
            
            switch (message.action) {
                case 'startTracking':
                    await this.startTracking();
                    sendResponse({ success: true });
                    break;
                    
                case 'stopTracking':
                    this.stopTracking();
                    sendResponse({ success: true });
                    break;
                    
                default:
                    console.warn('LinkedInTracker: Unknown message action:', message.action);
                    sendResponse({ success: false, error: 'Unknown action' });
            }
        } catch (error) {
            console.error('LinkedInTracker: Error handling message:', error);
            sendResponse({ success: false, error: error.message });
        }
    }
    
    async startTracking() {
        try {
            console.log('LinkedInTracker: Starting tracking...');
            this.isTracking = true;
            
            // Initial scan of current page
            await this.scanCurrentPage();
            
            // Set up mutation observer for dynamic content
            this.setupMutationObserver();
            
            // Listen for page navigation
            this.setupNavigationListener();
            
            console.log('LinkedInTracker: Tracking started successfully');
        } catch (error) {
            console.error('LinkedInTracker: Failed to start tracking:', error);
            throw error;
        }
    }
    
    stopTracking() {
        console.log('LinkedInTracker: Stopping tracking...');
        this.isTracking = false;
        
        if (this.observer) {
            this.observer.disconnect();
            this.observer = null;
        }
        
        if (this.debounceTimer) {
            clearTimeout(this.debounceTimer);
            this.debounceTimer = null;
        }
        
        console.log('LinkedInTracker: Tracking stopped successfully');
    }
    
    setupMutationObserver() {
        console.log('LinkedInTracker: Setting up mutation observer...');
        
        this.observer = new MutationObserver((mutations) => {
            if (!this.isTracking) return;
            
            let shouldScan = false;
            mutations.forEach(mutation => {
                if (mutation.type === 'childList' && mutation.addedNodes.length > 0) {
                    // Check if any added nodes contain search results
                    mutation.addedNodes.forEach(node => {
                        if (node.nodeType === Node.ELEMENT_NODE) {
                            if (node.querySelector && (
                                node.querySelector('[data-view-name="search-entity-result-universal-template"]') ||
                                node.matches('[data-view-name="search-entity-result-universal-template"]')
                            )) {
                                shouldScan = true;
                            }
                        }
                    });
                }
            });
            
            if (shouldScan) {
                this.debouncedScan();
            }
        });
        
        this.observer.observe(document.body, {
            childList: true,
            subtree: true
        });
    }
    
    setupNavigationListener() {
        console.log('LinkedInTracker: Setting up navigation listener...');
        
        // Listen for URL changes (SPA navigation)
        const originalPushState = history.pushState;
        const originalReplaceState = history.replaceState;
        
        history.pushState = function(...args) {
            originalPushState.apply(history, args);
            if (this.isTracking) {
                setTimeout(() => this.handleNavigation(), 1000);
            }
        }.bind(this);
        
        history.replaceState = function(...args) {
            originalReplaceState.apply(history, args);
            if (this.isTracking) {
                setTimeout(() => this.handleNavigation(), 1000);
            }
        }.bind(this);
        
        // Listen for popstate events (back/forward navigation)
        window.addEventListener('popstate', () => {
            if (this.isTracking) {
                setTimeout(() => this.handleNavigation(), 1000);
            }
        });
    }
    
    handleNavigation() {
        const newUrl = window.location.href;
        if (newUrl !== this.currentPageUrl) {
            console.log('LinkedInTracker: Navigation detected:', newUrl);
            this.currentPageUrl = newUrl;
            this.debouncedScan();
        }
    }
    
    debouncedScan() {
        if (this.debounceTimer) {
            clearTimeout(this.debounceTimer);
        }
        
        this.debounceTimer = setTimeout(() => {
            this.scanCurrentPage();
        }, 2000); // Wait 2 seconds for content to load
    }
    
    async scanCurrentPage() {
        try {
            console.log('LinkedInTracker: Scanning current page for profiles...');
            
            // Check if we're on a search results page
            if (!this.isSearchResultsPage()) {
                console.log('LinkedInTracker: Not on search results page, skipping scan');
                return;
            }
            
            const profiles = this.extractProfiles();
            
            if (profiles.length > 0) {
                console.log('LinkedInTracker: Found', profiles.length, 'profiles on page');
                await this.saveProfiles(profiles);
            } else {
                console.log('LinkedInTracker: No profiles found on current page');
            }
            
        } catch (error) {
            console.error('LinkedInTracker: Error scanning page:', error);
        }
    }
    
    isSearchResultsPage() {
        // Check if current page is a LinkedIn search results page
        const url = window.location.href;
        return url.includes('linkedin.com/search/results/people') || 
               url.includes('linkedin.com/search/results/all');
    }
    
    extractProfiles() {
        const profiles = [];
        
        try {
            // Get name elements using provided xpath
            const nameXPath = "//ul[@role='list'][descendant::div[@data-view-name='search-entity-result-universal-template']]/li//div[@class='mb1']";
            const nameElements = this.getElementsByXPath(nameXPath);
            
            // Get URL elements using provided xpath
            const urlXPath = "//ul[@role='list'][descendant::div[@data-view-name='search-entity-result-universal-template']]/li//div[@class='mb1']//a";
            const urlElements = this.getElementsByXPath(urlXPath);
            
            console.log('LinkedInTracker: Found', nameElements.length, 'name elements and', urlElements.length, 'URL elements');
            
            // Match names with URLs (assuming they are in the same order)
            const minLength = Math.min(nameElements.length, urlElements.length);
            
            for (let i = 0; i < minLength; i++) {
                try {
                    const nameElement = nameElements[i];
                    const urlElement = urlElements[i];
                    
                    // Extract name - look for span with aria-hidden="true" first, then fallback to textContent
                    let name = '';
                    const nameSpan = nameElement.querySelector('span[aria-hidden="true"]');
                    if (nameSpan) {
                        name = nameSpan.textContent.trim();
                    } else {
                        name = nameElement.textContent.trim();
                    }
                    
                    // Extract URL
                    const url = urlElement.href;
                    
                    if (name && url && !this.trackedUrls.has(url)) {
                        profiles.push({ name, url });
                        this.trackedUrls.add(url);
                        console.log('LinkedInTracker: Extracted profile:', { name, url });
                    } else if (this.trackedUrls.has(url)) {
                        console.log('LinkedInTracker: Skipping duplicate URL:', url);
                    }
                    
                } catch (error) {
                    console.error('LinkedInTracker: Error extracting profile at index', i, ':', error);
                }
            }
            
        } catch (error) {
            console.error('LinkedInTracker: Error in extractProfiles:', error);
        }
        
        return profiles;
    }
    
    getElementsByXPath(xpath) {
        const result = document.evaluate(
            xpath,
            document,
            null,
            XPathResult.ORDERED_NODE_SNAPSHOT_TYPE,
            null
        );
        
        const elements = [];
        for (let i = 0; i < result.snapshotLength; i++) {
            elements.push(result.snapshotItem(i));
        }
        
        return elements;
    }
    
    async saveProfiles(profiles) {
        try {
            console.log('LinkedInTracker: Saving', profiles.length, 'profiles...');
            
            // Get existing profiles
            const result = await chrome.storage.local.get(['trackedProfiles']);
            const existingProfiles = result.trackedProfiles || [];
            
            // Add new profiles
            const updatedProfiles = [...existingProfiles, ...profiles];
            
            // Save back to storage
            await chrome.storage.local.set({ trackedProfiles: updatedProfiles });
            
            console.log('LinkedInTracker: Saved profiles. Total count:', updatedProfiles.length);
            
            // Notify background script
            chrome.runtime.sendMessage({
                action: 'profilesUpdated',
                count: updatedProfiles.length,
                newProfiles: profiles.length
            });
            
        } catch (error) {
            console.error('LinkedInTracker: Error saving profiles:', error);
        }
    }
}

// Initialize tracker when content script loads
console.log('LinkedIn Tracker content script loading...');
new LinkedInTracker();

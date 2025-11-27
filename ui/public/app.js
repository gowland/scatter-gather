class DocumentSearchApp {
    constructor() {
        // Use /api prefix for all API calls since NGINX will route them to the backend
        this.baseUrl = window.location.origin + '/api';
        this.currentTab = 'search';
        this.lastSearchQuery = '';
        
        this.initializeElements();
        this.attachEventListeners();
        this.initializeApp();
    }

    initializeElements() {
        // Search elements
        this.searchForm = document.getElementById('searchForm');
        this.searchInput = document.getElementById('searchInput');
        this.searchBtn = document.getElementById('searchBtn');
        this.clearBtn = document.getElementById('clearBtn');
        this.exactMatchCheckbox = document.getElementById('exactMatch');
        
        // Results elements
        this.resultsContainer = document.getElementById('resultsContainer');
        this.resultsHeader = document.getElementById('resultsHeader');
        this.resultsCount = document.getElementById('resultsCount');
        this.servedBy = document.getElementById('servedBy');
        this.loadingSpinner = document.getElementById('loadingSpinner');
        
        // Tab elements
        this.tabBtns = document.querySelectorAll('.tab-btn');
        this.tabContents = document.querySelectorAll('.tab-content');
        
        // Documents elements
        this.documentsContainer = document.getElementById('documentsContainer');
        this.loadDocumentsBtn = document.getElementById('loadDocuments');
        
        // Health elements
        this.healthContainer = document.getElementById('healthContainer');
        this.checkHealthBtn = document.getElementById('checkHealth');
        
        // Other elements
        this.instanceInfo = document.getElementById('instanceInfo');
        this.exportResultsBtn = document.getElementById('exportResults');
        this.exampleTags = document.querySelectorAll('.example-tag');
    }

    attachEventListeners() {
        // Search form
        this.searchForm.addEventListener('submit', (e) => this.handleSearch(e));
        this.searchInput.addEventListener('input', (e) => this.handleSearchInput(e));
        this.clearBtn.addEventListener('click', () => this.clearSearch());
        
        // Tab navigation
        this.tabBtns.forEach(btn => {
            btn.addEventListener('click', (e) => this.switchTab(e.target.dataset.tab));
        });
        
        // Documents and health
        this.loadDocumentsBtn.addEventListener('click', () => this.loadDocuments());
        this.checkHealthBtn.addEventListener('click', () => this.checkHealth());
        
        // Example tags
        this.exampleTags.forEach(tag => {
            tag.addEventListener('click', (e) => this.searchExample(e.target.dataset.query));
        });
        
        // Export results
        this.exportResultsBtn.addEventListener('click', () => this.exportResults());
        
        // Keyboard shortcuts
        document.addEventListener('keydown', (e) => this.handleKeyboard(e));
    }

    initializeApp() {
        // Focus search input
        this.searchInput.focus();
        
        // Check if there's a query parameter
        const urlParams = new URLSearchParams(window.location.search);
        const query = urlParams.get('q');
        if (query) {
            this.searchInput.value = query;
            this.performSearch(query);
        }
    }

    async handleSearch(e) {
        e.preventDefault();
        const query = this.searchInput.value.trim();
        if (!query) return;
        
        await this.performSearch(query);
    }

    handleSearchInput(e) {
        const hasValue = e.target.value.length > 0;
        this.clearBtn.style.display = hasValue ? 'block' : 'none';
    }

    clearSearch() {
        this.searchInput.value = '';
        this.clearBtn.style.display = 'none';
        this.searchInput.focus();
        this.showWelcomeMessage();
    }

    async performSearch(query) {
        if (!query.trim()) return;
        
        this.lastSearchQuery = query;
        this.showLoading();
        this.switchTab('search');
        
        try {
            // Update URL without page reload
            const url = new URL(window.location);
            url.searchParams.set('q', query);
            window.history.pushState({}, '', url);
            
            const searchQuery = this.exactMatchCheckbox.checked ? `"${query}"` : query;
            const response = await fetch(`${this.baseUrl}/search?q=${encodeURIComponent(searchQuery)}`);
            
            if (!response.ok) {
                throw new Error(`Search failed: ${response.status} ${response.statusText}`);
            }
            
            const data = await response.json();
            this.displaySearchResults(data, query);
            
        } catch (error) {
            console.error('Search error:', error);
            this.showError(`Search failed: ${error.message}. Please try again.`);
            this.hideLoading();
        }
    }

    displaySearchResults(data, query) {
        this.hideLoading();
        
        // Update instance info
        if (data.servedBy) {
            this.instanceInfo.innerHTML = `
                <i class="fas fa-server"></i>
                <span>Served by: ${data.servedBy}</span>
            `;
        }
        
        // Parse Redis search results
        const results = this.parseRedisSearchResults(data.results);
        
        // Update results header
        const highlightingText = data.highlighting ? ' with highlighting' : '';
        this.resultsCount.textContent = `${results.length} result${results.length !== 1 ? 's' : ''} for "${query}"${highlightingText}`;
        
        // Show scatter-gather information if available
        if (data.scatterGather) {
            const activeInstances = data.scatterGather.instanceStats.filter(stat => stat.resultCount > 0).length;
            this.servedBy.textContent = `Scatter-gather from ${activeInstances}/${data.scatterGather.totalInstances} instances (${data.documentsInIndex} total docs)`;
        } else {
            this.servedBy.textContent = `Served by ${data.servedBy} (${data.documentsInIndex} docs)`;
        }
        
        this.resultsHeader.style.display = 'flex';
        
        // Display results
        if (results.length === 0) {
            this.resultsContainer.innerHTML = this.getNoResultsHTML(query);
        } else {
            this.resultsContainer.innerHTML = results.map(result => this.createResultHTML(result)).join('');
        }
        
        // Store results for export
        this.lastResults = { query, results, servedBy: data.servedBy };
    }

    parseRedisSearchResults(redisResults) {
        if (!Array.isArray(redisResults) || redisResults.length < 2) {
            return [];
        }
        
        const totalResults = redisResults[0];
        const results = [];
        
        // Parse Redis search result format: [count, doc1_id, doc1_fields, doc2_id, doc2_fields, ...]
        for (let i = 1; i < redisResults.length; i += 2) {
            if (i + 1 < redisResults.length) {
                const docId = redisResults[i];
                const fields = redisResults[i + 1];
                
                // Convert field array to object
                const fieldObj = {};
                for (let j = 0; j < fields.length; j += 2) {
                    if (j + 1 < fields.length) {
                        fieldObj[fields[j]] = fields[j + 1];
                    }
                }
                
                results.push({
                    id: docId,
                    title: fieldObj.title || 'Untitled Document',
                    content: fieldObj.content || '',
                    instance: fieldObj.instance || 'Unknown'
                });
            }
        }
        
        return results;
    }

    createResultHTML(result) {
        // Check if content contains highlighting markup
        const hasHighlighting = result.content.includes('<mark>') && result.content.includes('</mark>');
        const hasTitleHighlighting = result.title.includes('<mark>') && result.title.includes('</mark>');
        
        // For highlighted content, truncate more carefully to preserve markup
        let displayContent = result.content;
        if (hasHighlighting) {
            // If content is too long, try to show highlighted portions
            if (result.content.length > 300) {
                const markIndex = result.content.indexOf('<mark>');
                if (markIndex !== -1) {
                    // Show context around the highlighted term
                    const start = Math.max(0, markIndex - 150);
                    const end = Math.min(result.content.length, markIndex + 300);
                    displayContent = (start > 0 ? '...' : '') + 
                                   result.content.substring(start, end) + 
                                   (end < result.content.length ? '...' : '');
                } else {
                    displayContent = result.content.substring(0, 300) + '...';
                }
            }
        } else {
            // No highlighting, truncate normally and escape
            displayContent = result.content.length > 300 
                ? result.content.substring(0, 300) + '...'
                : result.content;
            displayContent = this.escapeHtml(displayContent);
        }
        
        // Handle title highlighting
        const displayTitle = hasTitleHighlighting ? result.title : this.escapeHtml(result.title);
            
        return `
            <div class="result-item">
                <div class="result-header">
                    <div class="result-title">${displayTitle}</div>
                </div>
                <div class="result-content">${displayContent}</div>
                <div class="result-meta">
                    <span><i class="fas fa-file"></i> ${result.id}</span>
                    <span><i class="fas fa-server"></i> ${result.instance}</span>
                </div>
            </div>
        `;
    }

    getNoResultsHTML(query) {
        return `
            <div class="welcome-message">
                <div class="welcome-icon">
                    <i class="fas fa-search"></i>
                </div>
                <h3>No results found</h3>
                <p>No documents match your search for "<strong>${this.escapeHtml(query)}</strong>"</p>
                <div class="search-examples">
                    <p>Try searching for:</p>
                    <div class="example-tags">
                        <span class="example-tag" data-query="docker">docker</span>
                        <span class="example-tag" data-query="testing">testing</span>
                        <span class="example-tag" data-query="microservices">microservices</span>
                        <span class="example-tag" data-query="security">security</span>
                    </div>
                </div>
            </div>
        `;
    }

    showWelcomeMessage() {
        this.resultsHeader.style.display = 'none';
        this.resultsContainer.innerHTML = `
            <div class="welcome-message">
                <div class="welcome-icon">
                    <i class="fas fa-search"></i>
                </div>
                <h3>Welcome to Document Search</h3>
                <p>Enter a search term above to find relevant documents across our distributed system.</p>
                <div class="search-examples">
                    <p>Try searching for:</p>
                    <div class="example-tags">
                        <span class="example-tag" data-query="docker">docker</span>
                        <span class="example-tag" data-query="testing">testing</span>
                        <span class="example-tag" data-query="microservices">microservices</span>
                        <span class="example-tag" data-query="security">security</span>
                    </div>
                </div>
            </div>
        `;
        
        // Re-attach event listeners to new example tags
        document.querySelectorAll('.example-tag').forEach(tag => {
            tag.addEventListener('click', (e) => this.searchExample(e.target.dataset.query));
        });
    }

    searchExample(query) {
        this.searchInput.value = query;
        this.performSearch(query);
    }

    showLoading() {
        this.loadingSpinner.style.display = 'flex';
        this.resultsContainer.style.display = 'none';
        this.resultsHeader.style.display = 'none';
        this.searchBtn.disabled = true;
    }

    hideLoading() {
        this.loadingSpinner.style.display = 'none';
        this.resultsContainer.style.display = 'block';
        this.searchBtn.disabled = false;
    }

    switchTab(tabName) {
        this.currentTab = tabName;
        
        // Update tab buttons
        this.tabBtns.forEach(btn => {
            if (btn.dataset.tab === tabName) {
                btn.classList.add('active');
            } else {
                btn.classList.remove('active');
            }
        });
        
        // Update tab content
        this.tabContents.forEach(content => {
            if (content.id === `${tabName}Tab`) {
                content.classList.add('active');
            } else {
                content.classList.remove('active');
            }
        });
    }

    async loadDocuments() {
        try {
            this.loadDocumentsBtn.disabled = true;
            this.loadDocumentsBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Loading...';
            
            const response = await fetch(`${this.baseUrl}/documents`);
            if (!response.ok) {
                throw new Error(`Failed to load documents: ${response.status} ${response.statusText}`);
            }
            
            const data = await response.json();
            this.displayDocuments(data);
            
        } catch (error) {
            console.error('Error loading documents:', error);
            this.documentsContainer.innerHTML = `
                <div class="error-message">
                    <i class="fas fa-exclamation-triangle"></i>
                    Failed to load documents: ${error.message}
                </div>
            `;
        } finally {
            this.loadDocumentsBtn.disabled = false;
            this.loadDocumentsBtn.innerHTML = '<i class="fas fa-refresh"></i> Refresh';
        }
    }

    displayDocuments(data) {
        if (!data.documents || data.documents.length === 0) {
            this.documentsContainer.innerHTML = `
                <div class="info-message">
                    <i class="fas fa-info-circle"></i>
                    No documents found in the system
                </div>
            `;
            return;
        }
        
        const documentsHTML = data.documents.map(doc => `
            <div class="document-item">
                <div>
                    <div class="document-title">${this.escapeHtml(doc.title)}</div>
                    <div style="font-size: 0.875rem; color: #718096; margin-top: 4px;">${doc.id}</div>
                </div>
                <div class="document-instance">${doc.instance}</div>
            </div>
        `).join('');
        
        let headerInfo = `<strong>Served by:</strong> ${data.servedBy} | <strong>Total Documents:</strong> ${data.totalDocuments}`;
        
        // Show scatter-gather statistics if available
        if (data.scatterGather && data.scatterGather.instanceStats) {
            const instanceBreakdown = data.scatterGather.instanceStats.map(stat => 
                `Instance ${stat.instanceId}: ${stat.documentCount} docs`
            ).join(', ');
            headerInfo += `<br><strong>Distribution:</strong> ${instanceBreakdown}`;
        }

        this.documentsContainer.innerHTML = `
            <div style="margin-bottom: 1rem; padding: 1rem; background: #f7fafc; border-radius: 8px;">
                ${headerInfo}
            </div>
            ${documentsHTML}
        `;
    }

    async checkHealth() {
        try {
            this.checkHealthBtn.disabled = true;
            this.checkHealthBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Checking...';
            
            const response = await fetch(`${this.baseUrl}/health`);
            const data = await response.json();
            
            this.displayHealth(data, response.ok);
            
        } catch (error) {
            console.error('Error checking health:', error);
            this.healthContainer.innerHTML = `
                <div class="error-message">
                    <i class="fas fa-exclamation-triangle"></i>
                    Failed to check system health: ${error.message}
                </div>
            `;
        } finally {
            this.checkHealthBtn.disabled = false;
            this.checkHealthBtn.innerHTML = '<i class="fas fa-refresh"></i> Check Health';
        }
    }

    displayHealth(data, isHealthy) {
        const statusClass = isHealthy ? 'healthy' : 'unhealthy';
        const statusText = isHealthy ? 'Healthy' : 'Unhealthy';
        const iconClass = isHealthy ? 'fa-heart' : 'fa-heart-broken';
        
        this.healthContainer.innerHTML = `
            <div class="health-status ${statusClass}">
                <div class="health-icon">
                    <i class="fas ${iconClass}"></i>
                </div>
                <div>
                    <strong>Status:</strong> ${statusText}<br>
                    <strong>Instance:</strong> ${data.instanceId || 'Unknown'}<br>
                    <strong>Timestamp:</strong> ${data.timestamp || 'Unknown'}
                </div>
            </div>
        `;
    }

    exportResults() {
        if (!this.lastResults || !this.lastResults.results.length) {
            this.showError('No results to export');
            return;
        }
        
        const csv = this.convertToCSV(this.lastResults);
        this.downloadFile(csv, `search-results-${Date.now()}.csv`, 'text/csv');
        this.showSuccess('Results exported successfully');
    }

    convertToCSV(data) {
        const headers = ['Title', 'Content', 'Document ID', 'Instance'];
        const rows = data.results.map(result => [
            result.title,
            result.content.replace(/"/g, '""'), // Escape quotes
            result.id,
            result.instance
        ]);
        
        const csvContent = [
            headers.join(','),
            ...rows.map(row => row.map(field => `"${field}"`).join(','))
        ].join('\n');
        
        return csvContent;
    }

    downloadFile(content, filename, type) {
        const blob = new Blob([content], { type });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
    }

    handleKeyboard(e) {
        // Ctrl/Cmd + K to focus search
        if ((e.ctrlKey || e.metaKey) && e.key === 'k') {
            e.preventDefault();
            this.searchInput.focus();
        }
        
        // Escape to clear search
        if (e.key === 'Escape' && document.activeElement === this.searchInput) {
            this.clearSearch();
        }
    }

    showError(message) {
        this.showToast(message, 'error');
    }

    showSuccess(message) {
        this.showToast(message, 'success');
    }

    showToast(message, type) {
        const toast = document.getElementById(`${type}Toast`);
        const messageSpan = toast.querySelector('.toast-message');
        
        messageSpan.textContent = message;
        toast.style.display = 'flex';
        
        // Auto-hide after 5 seconds
        setTimeout(() => {
            toast.style.display = 'none';
        }, 5000);
    }

    escapeHtml(text) {
        const div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
    }
}

// Close toast function (global)
function closeToast() {
    document.querySelectorAll('.toast').forEach(toast => {
        toast.style.display = 'none';
    });
}

// Initialize app when DOM is loaded
document.addEventListener('DOMContentLoaded', () => {
    new DocumentSearchApp();
});

// Service Worker registration for PWA functionality (optional)
if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
        navigator.serviceWorker.register('/sw.js').catch(() => {
            // Service worker not available, continue normally
        });
    });
}
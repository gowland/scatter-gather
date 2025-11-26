const express = require('express');
const cors = require('cors');
const path = require('path');

const app = express();

// Enable CORS for API calls
app.use(cors());

// Serve static files from public directory
app.use(express.static(path.join(__dirname, 'public')));

// Health check endpoint
app.get('/health', (req, res) => {
  res.json({ 
    status: 'healthy',
    service: 'ui-server',
    timestamp: new Date().toISOString() 
  });
});

// Serve the main UI for all routes (SPA routing)
app.use((req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

const port = process.env.PORT || 4000;
app.listen(port, () => {
  console.log(`UI Server running on http://localhost:${port}`);
});
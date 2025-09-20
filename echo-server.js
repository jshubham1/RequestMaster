const express = require('express');
const app = express();
const port = 3000;

// Store captured requests
let capturedRequests = [];

app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// CORS middleware
app.use((req, res, next) => {
  res.header('Access-Control-Allow-Origin', '*');
  res.header('Access-Control-Allow-Headers', '*');
  res.header('Access-Control-Allow-Methods', '*');
  next();
});

// Echo endpoint that captures all request details
app.all('/echo', (req, res) => {
  const requestData = {
    method: req.method,
    url: req.url,
    headers: req.headers,
    query: req.query,
    body: req.body,
    timestamp: new Date().toISOString(),
    userAgent: req.get('User-Agent'),
    ip: req.ip
  };

  capturedRequests.push(requestData);

  res.json({
    success: true,
    request: requestData,
    allRequests: capturedRequests
  });
});

// Get all captured requests
app.get('/requests', (req, res) => {
  res.json({
    success: true,
    requests: capturedRequests
  });
});

// Clear captured requests
app.delete('/requests', (req, res) => {
  capturedRequests = [];
  res.json({
    success: true,
    message: 'Requests cleared'
  });
});

// Health check
app.get('/health', (req, res) => {
  res.json({
    success: true,
    status: 'Echo server is running',
    timestamp: new Date().toISOString()
  });
});

// Start server
app.listen(port, () => {
  console.log(`Echo server listening at http://localhost:${port}`);
  console.log(`- Echo endpoint: http://localhost:${port}/echo`);
  console.log(`- Get requests: http://localhost:${port}/requests`);
  console.log(`- Clear requests: DELETE http://localhost:${port}/requests`);
  console.log(`- Health check: http://localhost:${port}/health`);
});
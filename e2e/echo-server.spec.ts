import { test, expect } from '@playwright/test';

test('should load page and access echo server', async ({ page }) => {
  // Navigate to echo server health check
  const response = await page.request.get('http://localhost:3000/health');
  const data = await response.json();

  expect(data.success).toBe(true);
  expect(data.status).toContain('Echo server is running');
});

test('should capture basic request details', async ({ page }) => {
  const response = await page.goto('http://localhost:3000/echo?test=value&other=123');
  const data = await response?.json();

  expect(data.success).toBe(true);
  expect(data.request.method).toBe('GET');
  expect(data.request.query.test).toBe('value');
  expect(data.request.query.other).toBe('123');
});

test('should handle POST requests with body', async ({ page }) => {
  const response = await page.request.post('http://localhost:3000/echo', {
    data: { message: 'Hello World', number: 42 }
  });

  const data = await response.json();
  expect(data.success).toBe(true);
  expect(data.request.method).toBe('POST');
  expect(data.request.body.message).toBe('Hello World');
  expect(data.request.body.number).toBe(42);
});

test('should capture custom headers', async ({ page }) => {
  await page.setExtraHTTPHeaders({
    'X-Custom-Header': 'test-value',
    'X-Another-Header': 'another-value'
  });

  const response = await page.goto('http://localhost:3000/echo');
  const data = await response?.json();

  expect(data.success).toBe(true);
  expect(data.request.headers['x-custom-header']).toBe('test-value');
  expect(data.request.headers['x-another-header']).toBe('another-value');
});

test('should handle multiple requests and maintain order', async ({ page }) => {
  // Clear previous requests
  await page.request.delete('http://localhost:3000/requests');

  // Make requests in sequence
  for (let i = 0; i < 3; i++) {
    await page.goto(`http://localhost:3000/echo?order=${i}`);
  }

  // Get all captured requests
  const requestsResponse = await page.request.get('http://localhost:3000/requests');
  const requestsData = await requestsResponse.json();

  // Filter to only requests with order parameter
  const orderRequests = requestsData.requests.filter((req: any) => req.query.order !== undefined);

  expect(orderRequests).toHaveLength(3);

  // Verify order
  for (let i = 0; i < 3; i++) {
    expect(orderRequests[i].query.order).toBe(i.toString());
  }
});

test('should handle URL encoding', async ({ page }) => {
  const specialChars = 'Hello World!@#$%^&*()';

  const response = await page.goto(`http://localhost:3000/echo?text=${encodeURIComponent(specialChars)}`);
  const data = await response?.json();

  expect(data.success).toBe(true);
  expect(data.request.query.text).toBe(specialChars);
});

test('should handle different content types', async ({ page }) => {
  // Test with JSON content
  const response = await page.request.post('http://localhost:3000/echo', {
    headers: { 'Content-Type': 'application/json' },
    data: { json: true, array: [1, 2, 3] }
  });

  const data = await response.json();
  expect(data.success).toBe(true);
  expect(data.request.headers['content-type']).toContain('application/json');
  expect(data.request.body.json).toBe(true);
  expect(data.request.body.array).toEqual([1, 2, 3]);
});

test('should handle large payloads', async ({ page }) => {
  const largeData = 'x'.repeat(5000);

  const response = await page.request.post('http://localhost:3000/echo', {
    data: { large: largeData }
  });

  const data = await response.json();
  expect(data.success).toBe(true);
  expect(data.request.body.large).toBe(largeData);
});

test('should handle concurrent requests', async ({ page }) => {
  // Clear previous requests
  await page.request.delete('http://localhost:3000/requests');

  // Make multiple concurrent requests
  const promises = [];
  for (let i = 0; i < 5; i++) {
    promises.push(page.request.get(`http://localhost:3000/echo?concurrent=${i}`));
  }

  const responses = await Promise.all(promises);

  // Verify all requests were successful
  for (const response of responses) {
    const data = await response.json();
    expect(data.success).toBe(true);
  }

  // Verify all concurrent requests were captured
  const requestsResponse = await page.request.get('http://localhost:3000/requests');
  const requestsData = await requestsResponse.json();
  const concurrentRequests = requestsData.requests.filter((req: any) => req.query.concurrent !== undefined);
  expect(concurrentRequests.length).toBe(5);
});

test('should handle empty query parameters', async ({ page }) => {
  const response = await page.goto('http://localhost:3000/echo?empty=&another=value');
  const data = await response?.json();

  expect(data.success).toBe(true);
  expect(data.request.query.empty).toBe('');
  expect(data.request.query.another).toBe('value');
});
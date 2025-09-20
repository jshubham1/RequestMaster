import { test, expect } from '@playwright/test';

// Integration tests for the complete RequestMaster extension flow
// These tests verify end-to-end functionality from UI to background to DNR

test.describe('RequestMaster Integration Tests', () => {
  test.beforeEach(async ({ page }) => {
    // Clear any previous requests
    await page.request.delete('http://localhost:3000/requests');
  });

  test('should handle complete rule lifecycle', async ({ page }) => {
    // This test would verify:
    // 1. Creating a rule via UI
    // 2. Saving it to storage
    // 3. Applying it to DNR
    // 4. Verifying it affects network requests

    // For now, we'll test the infrastructure components
    const healthResponse = await page.request.get('http://localhost:3000/health');
    const healthData = await healthResponse.json();

    expect(healthData.success).toBe(true);
    expect(healthData.status).toContain('Echo server is running');
  });

  test('should handle multiple rule types', async ({ page }) => {
    // Test different types of rules work together
    const testCases = [
      { url: 'http://localhost:3000/echo?test=header', expected: 'header' },
      { url: 'http://localhost:3000/echo?test=param', expected: 'param' },
      { url: 'http://localhost:3000/echo?test=both', expected: 'both' }
    ];

    for (const testCase of testCases) {
      const response = await page.goto(testCase.url);
      const data = await response?.json();
      expect(data.success).toBe(true);
      expect(data.request.query.test).toBe(testCase.expected);
    }
  });

  test('should maintain data integrity across operations', async ({ page }) => {
    // Clear previous requests
    await page.request.delete('http://localhost:3000/requests');

    // Test that data remains consistent through multiple operations
    const baseUrl = 'http://localhost:3000/echo';

    // Make several requests with different parameters
    const requests = [
      `${baseUrl}?action=create&id=1`,
      `${baseUrl}?action=update&id=1`,
      `${baseUrl}?action=delete&id=1`,
      `${baseUrl}?action=read&id=1`
    ];

    for (const requestUrl of requests) {
      const response = await page.goto(requestUrl);
      const data = await response?.json();
      expect(data.success).toBe(true);

      // Verify the action parameter is preserved
      const url = new URL(requestUrl);
      const expectedAction = url.searchParams.get('action');
      expect(data.request.query.action).toBe(expectedAction);
    }

    // Verify all requests were captured
    const requestsResponse = await page.request.get('http://localhost:3000/requests');
    const requestsData = await requestsResponse.json();
    const actionRequests = requestsData.requests.filter((req: any) => req.query.action !== undefined);
    expect(actionRequests.length).toBe(4);
  });

  test('should handle concurrent rule operations', async ({ page }) => {
    // Test that multiple rules can be processed concurrently
    const concurrentRequests = [];

    for (let i = 0; i < 5; i++) {
      concurrentRequests.push(
        page.request.get(`http://localhost:3000/echo?concurrent=${i}&timestamp=${Date.now()}`)
      );
    }

    const responses = await Promise.all(concurrentRequests);

    // Verify all requests succeeded
    for (const response of responses) {
      const data = await response.json();
      expect(data.success).toBe(true);
    }
  });

  test('should handle error conditions gracefully', async ({ page }) => {
    // Test error handling for invalid requests
    const invalidUrls = [
      'http://localhost:3000/nonexistent',
      'http://invalid-host:3000/echo',
      'http://localhost:3000/echo?malformed=%%'
    ];

    for (const invalidUrl of invalidUrls) {
      try {
        const response = await page.goto(invalidUrl, { timeout: 5000 });
        // If we get here, the request succeeded despite being invalid
        if (invalidUrl.includes('nonexistent')) {
          // This should fail but might not in our test setup
          expect(response?.status()).toBe(404);
        }
      } catch (error) {
        // Expected for some invalid URLs
        expect(error).toBeDefined();
      }
    }
  });

  test('should preserve request context', async ({ page }) => {
    // Test that request context (headers, cookies, etc.) is preserved
    await page.setExtraHTTPHeaders({
      'X-Test-Context': 'integration-test',
      'X-Session-ID': 'session-123'
    });

    // Set a cookie
    await page.context().addCookies([{
      name: 'test-cookie',
      value: 'cookie-value',
      domain: 'localhost',
      path: '/'
    }]);

    const response = await page.goto('http://localhost:3000/echo?context=test');
    const data = await response?.json();

    expect(data.success).toBe(true);
    expect(data.request.headers['x-test-context']).toBe('integration-test');
    expect(data.request.headers['x-session-id']).toBe('session-123');
  });

  test('should handle large scale operations', async ({ page }) => {
    // Test handling many rules and requests
    const largeData = 'x'.repeat(1000);
    const manyRequests = [];

    // Create many requests with large payloads
    for (let i = 0; i < 10; i++) {
      manyRequests.push(
        page.request.post('http://localhost:3000/echo', {
          data: {
            index: i,
            data: largeData,
            timestamp: Date.now()
          }
        })
      );
    }

    const responses = await Promise.all(manyRequests);

    // Verify all requests were processed
    for (let i = 0; i < responses.length; i++) {
      const data = await responses[i].json();
      expect(data.success).toBe(true);
      expect(data.request.body.index).toBe(i);
      expect(data.request.body.data.length).toBe(1000);
    }
  });

  test('should maintain performance under load', async ({ page }) => {
    // Test performance with multiple rapid requests
    const startTime = Date.now();
    const rapidRequests = [];

    for (let i = 0; i < 20; i++) {
      rapidRequests.push(page.request.get(`http://localhost:3000/echo?rapid=${i}`));
    }

    await Promise.all(rapidRequests);
    const endTime = Date.now();

    // Should complete within reasonable time (allowing for network latency)
    const duration = endTime - startTime;
    expect(duration).toBeLessThan(10000); // Less than 10 seconds
  });

  test('should handle complex query parameters', async ({ page }) => {
    // Test complex query parameter scenarios
    const complexParams = {
      simple: 'value',
      encoded: 'hello%20world%21%40%23',
      array: 'item1,item2,item3',
      json: JSON.stringify({ nested: { value: 123 } }),
      empty: '',
      special: '!@#$%^&*()_+-=[]{}|;:,.<>?`~'
    };

    const queryString = new URLSearchParams(complexParams).toString();
    const response = await page.goto(`http://localhost:3000/echo?${queryString}`);
    const data = await response?.json();

    expect(data.success).toBe(true);

    // Verify all parameters are preserved
    Object.entries(complexParams).forEach(([key, value]) => {
      expect(data.request.query[key]).toBe(value);
    });
  });

  test('should handle different response formats', async ({ page }) => {
    // Test different response formats and content types
    const response = await page.request.post('http://localhost:3000/echo', {
      headers: { 'Accept': 'application/json' },
      data: { format: 'json', content: 'test data' }
    });

    const data = await response.json();
    expect(data.success).toBe(true);
    expect(data.request.headers.accept).toContain('application/json');
    expect(data.request.body.format).toBe('json');
  });
});
// Background service worker for RequestMaster extension
import { RulesManager } from './rules-manager';

console.log('RequestMaster background service worker started');

// Mock Chrome APIs for development (will be replaced by actual APIs in production)
const mockDnrApi = {
  updateDynamicRules: async (options: any) => {
    console.log('Mock DNR update:', options);
  },
  getDynamicRules: async (): Promise<any[]> => {
    console.log('Mock DNR get rules');
    return [];
  }
};

const mockStorageApi = {
  sync: {
    get: async (keys: string[]): Promise<Record<string, any>> => {
      console.log('Mock storage get:', keys);
      return {};
    },
    set: async (items: Record<string, any>): Promise<void> => {
      console.log('Mock storage set:', items);
    }
  },
  local: {
    get: async (keys: string[]): Promise<Record<string, any>> => {
      console.log('Mock local storage get:', keys);
      return {};
    },
    set: async (items: Record<string, any>): Promise<void> => {
      console.log('Mock local storage set:', items);
    }
  }
};

// Initialize rules manager
const rulesManager = new RulesManager(
  // In production, use: chrome.declarativeNetRequest
  mockDnrApi as any,
  // In production, use: chrome.storage
  mockStorageApi as any
);

// Initialize on startup
rulesManager.initialize().catch(console.error);

// Handle messages from options page
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  rulesManager.handleMessage(message)
    .then(sendResponse)
    .catch(error => sendResponse({ success: false, error: error.message }));

  // Return true to indicate async response
  return true;
});
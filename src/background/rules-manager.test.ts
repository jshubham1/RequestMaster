import { describe, it, expect, beforeEach, vi } from 'vitest';
import { RulesManager } from './rules-manager';
import { HeaderRule } from '../shared/rules';

// Mock Chrome APIs
const mockDnrApi = {
  updateDynamicRules: vi.fn().mockResolvedValue(undefined),
  getDynamicRules: vi.fn().mockResolvedValue([])
};

const mockStorageApi = {
  sync: {
    get: vi.fn().mockResolvedValue({}),
    set: vi.fn().mockResolvedValue(undefined)
  },
  local: {
    get: vi.fn().mockResolvedValue({}),
    set: vi.fn().mockResolvedValue(undefined)
  }
};

describe('RulesManager', () => {
  let rulesManager: RulesManager;

  beforeEach(() => {
    // Reset mocks
    vi.clearAllMocks();

    // Create fresh instance
    rulesManager = new RulesManager(mockDnrApi, mockStorageApi);
  });

  describe('initialize', () => {
    it('should load rules from storage and apply to DNR', async () => {
      const storedRules: HeaderRule[] = [
        {
          id: 'test-rule',
          enabled: true,
          priority: 1,
          conditions: {},
          operations: [{ type: 'add', name: 'X-Test', value: 'value' }],
          ruleType: 'header'
        }
      ];

      mockStorageApi.sync.get.mockResolvedValue({ rules: storedRules });

      await rulesManager.initialize();

      expect(mockStorageApi.sync.get).toHaveBeenCalledWith(['rules']);
      expect(mockDnrApi.updateDynamicRules).toHaveBeenCalled();
    });

    it('should handle empty storage', async () => {
      mockStorageApi.sync.get.mockResolvedValue({});

      await rulesManager.initialize();

      expect(rulesManager.getRules()).toEqual([]);
    });
  });

  describe('getRules', () => {
    it('should return a copy of rules', () => {
      const rules = rulesManager.getRules();
      expect(rules).toEqual([]);
      expect(rules).not.toBe(rulesManager.getRules()); // Should be different objects
    });
  });

  describe('addRule', () => {
    it('should add a valid rule', async () => {
      const rule: HeaderRule = {
        id: 'new-rule',
        enabled: true,
        priority: 1,
        conditions: {},
        operations: [{ type: 'add', name: 'X-Test', value: 'value' }],
        ruleType: 'header'
      };

      const result = await rulesManager.addRule(rule);

      expect(result.success).toBe(true);
      expect(rulesManager.getRules()).toHaveLength(1);
      expect(mockStorageApi.sync.set).toHaveBeenCalled();
      expect(mockDnrApi.updateDynamicRules).toHaveBeenCalled();
    });

    it('should reject invalid rule', async () => {
      const invalidRule = {
        id: '',
        enabled: true,
        priority: 1,
        conditions: {},
        operations: [{ type: 'add', name: '', value: '' }],
        ruleType: 'header'
      } as any;

      const result = await rulesManager.addRule(invalidRule);

      expect(result.success).toBe(false);
      expect(result.error).toContain('Invalid rule ID');
      expect(rulesManager.getRules()).toHaveLength(0);
    });

    it('should reject duplicate rule ID', async () => {
      const rule1: HeaderRule = {
        id: 'duplicate',
        enabled: true,
        priority: 1,
        conditions: {},
        operations: [{ type: 'add', name: 'X-Test', value: 'value1' }],
        ruleType: 'header'
      };

      const rule2: HeaderRule = {
        id: 'duplicate',
        enabled: true,
        priority: 1,
        conditions: {},
        operations: [{ type: 'add', name: 'X-Test', value: 'value2' }],
        ruleType: 'header'
      };

      await rulesManager.addRule(rule1);
      const result = await rulesManager.addRule(rule2);

      expect(result.success).toBe(false);
      expect(result.error).toContain('already exists');
      expect(rulesManager.getRules()).toHaveLength(1);
    });
  });

  describe('updateRule', () => {
    it('should update an existing rule', async () => {
      const originalRule: HeaderRule = {
        id: 'test-rule',
        enabled: true,
        priority: 1,
        conditions: {},
        operations: [{ type: 'add', name: 'X-Test', value: 'original' }],
        ruleType: 'header'
      };

      const updatedRule: HeaderRule = {
        id: 'test-rule',
        enabled: false,
        priority: 2,
        conditions: {},
        operations: [{ type: 'add', name: 'X-Test', value: 'updated' }],
        ruleType: 'header'
      };

      await rulesManager.addRule(originalRule);
      const result = await rulesManager.updateRule('test-rule', updatedRule);

      expect(result.success).toBe(true);
      const rules = rulesManager.getRules();
      expect(rules).toHaveLength(1);
      expect(rules[0].enabled).toBe(false);
      expect(rules[0].priority).toBe(2);
    });

    it('should reject update for non-existent rule', async () => {
      const rule: HeaderRule = {
        id: 'non-existent',
        enabled: true,
        priority: 1,
        conditions: {},
        operations: [{ type: 'add', name: 'X-Test', value: 'value' }],
        ruleType: 'header'
      };

      const result = await rulesManager.updateRule('non-existent', rule);

      expect(result.success).toBe(false);
      expect(result.error).toContain('not found');
    });

    it('should reject ID change in update', async () => {
      const originalRule: HeaderRule = {
        id: 'original-id',
        enabled: true,
        priority: 1,
        conditions: {},
        operations: [{ type: 'add', name: 'X-Test', value: 'value' }],
        ruleType: 'header'
      };

      const updatedRule: HeaderRule = {
        id: 'new-id',
        enabled: true,
        priority: 1,
        conditions: {},
        operations: [{ type: 'add', name: 'X-Test', value: 'value' }],
        ruleType: 'header'
      };

      await rulesManager.addRule(originalRule);
      const result = await rulesManager.updateRule('original-id', updatedRule);

      expect(result.success).toBe(false);
      expect(result.error).toContain('ID cannot be changed');
    });
  });

  describe('deleteRule', () => {
    it('should delete an existing rule', async () => {
      const rule: HeaderRule = {
        id: 'test-rule',
        enabled: true,
        priority: 1,
        conditions: {},
        operations: [{ type: 'add', name: 'X-Test', value: 'value' }],
        ruleType: 'header'
      };

      await rulesManager.addRule(rule);
      const result = await rulesManager.deleteRule('test-rule');

      expect(result.success).toBe(true);
      expect(rulesManager.getRules()).toHaveLength(0);
      expect(mockStorageApi.sync.set).toHaveBeenCalledTimes(2); // Once for add, once for delete
      expect(mockDnrApi.updateDynamicRules).toHaveBeenCalledTimes(2);
    });

    it('should reject delete for non-existent rule', async () => {
      const result = await rulesManager.deleteRule('non-existent');

      expect(result.success).toBe(false);
      expect(result.error).toContain('not found');
    });
  });

  describe('toggleRule', () => {
    it('should toggle rule enabled state', async () => {
      const rule: HeaderRule = {
        id: 'test-rule',
        enabled: true,
        priority: 1,
        conditions: {},
        operations: [{ type: 'add', name: 'X-Test', value: 'value' }],
        ruleType: 'header'
      };

      await rulesManager.addRule(rule);
      const result = await rulesManager.toggleRule('test-rule');

      expect(result.success).toBe(true);
      expect(rulesManager.getRules()[0].enabled).toBe(false);

      // Toggle again
      await rulesManager.toggleRule('test-rule');
      expect(rulesManager.getRules()[0].enabled).toBe(true);
    });

    it('should reject toggle for non-existent rule', async () => {
      const result = await rulesManager.toggleRule('non-existent');

      expect(result.success).toBe(false);
      expect(result.error).toContain('not found');
    });
  });

  describe('handleMessage', () => {
    it('should handle getRules message', async () => {
      const response = await rulesManager.handleMessage({ type: 'getRules' });

      expect(response.success).toBe(true);
      expect(response.rules).toEqual([]);
    });

    it('should handle addRule message', async () => {
      const rule: HeaderRule = {
        id: 'test-rule',
        enabled: true,
        priority: 1,
        conditions: {},
        operations: [{ type: 'add', name: 'X-Test', value: 'value' }],
        ruleType: 'header'
      };

      const response = await rulesManager.handleMessage({
        type: 'addRule',
        payload: { rule }
      });

      expect(response.success).toBe(true);
      expect(rulesManager.getRules()).toHaveLength(1);
    });

    it('should handle updateRule message', async () => {
      const originalRule: HeaderRule = {
        id: 'test-rule',
        enabled: true,
        priority: 1,
        conditions: {},
        operations: [{ type: 'add', name: 'X-Test', value: 'original' }],
        ruleType: 'header'
      };

      const updatedRule: HeaderRule = {
        id: 'test-rule',
        enabled: false,
        priority: 1,
        conditions: {},
        operations: [{ type: 'add', name: 'X-Test', value: 'updated' }],
        ruleType: 'header'
      };

      await rulesManager.addRule(originalRule);
      const response = await rulesManager.handleMessage({
        type: 'updateRule',
        payload: { ruleId: 'test-rule', rule: updatedRule }
      });

      expect(response.success).toBe(true);
      expect(rulesManager.getRules()[0].enabled).toBe(false);
    });

    it('should handle deleteRule message', async () => {
      const rule: HeaderRule = {
        id: 'test-rule',
        enabled: true,
        priority: 1,
        conditions: {},
        operations: [{ type: 'add', name: 'X-Test', value: 'value' }],
        ruleType: 'header'
      };

      await rulesManager.addRule(rule);
      const response = await rulesManager.handleMessage({
        type: 'deleteRule',
        payload: { ruleId: 'test-rule' }
      });

      expect(response.success).toBe(true);
      expect(rulesManager.getRules()).toHaveLength(0);
    });

    it('should handle toggleRule message', async () => {
      const rule: HeaderRule = {
        id: 'test-rule',
        enabled: true,
        priority: 1,
        conditions: {},
        operations: [{ type: 'add', name: 'X-Test', value: 'value' }],
        ruleType: 'header'
      };

      await rulesManager.addRule(rule);
      const response = await rulesManager.handleMessage({
        type: 'toggleRule',
        payload: { ruleId: 'test-rule' }
      });

      expect(response.success).toBe(true);
      expect(rulesManager.getRules()[0].enabled).toBe(false);
    });

    it('should handle unknown message type', async () => {
      const response = await rulesManager.handleMessage({ type: 'unknown' });

      expect(response.success).toBe(false);
      expect(response.error).toContain('Unknown message type');
    });
  });
});
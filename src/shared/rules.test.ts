import { describe, it, expect } from 'vitest';
import {
  HeaderRule,
  UrlParamRule,
  validateRule,
  validateRuleId,
  validatePriority,
  validateUrlFilter,
  validateRegexFilter,
  validateHeaderOperation,
  validateUrlParamOperation,
  detectHeaderConflicts,
  sortRulesByPriority,
  isHeaderRule,
  isUrlParamRule
} from './rules';

describe('Rule Validation', () => {
  describe('validateRuleId', () => {
    it('should validate valid IDs', () => {
      expect(validateRuleId('rule1')).toBe(true);
      expect(validateRuleId('test-rule')).toBe(true);
    });

    it('should reject invalid IDs', () => {
      expect(validateRuleId('')).toBe(false);
      expect(validateRuleId(null as any)).toBe(false);
    });
  });

  describe('validatePriority', () => {
    it('should validate valid priorities', () => {
      expect(validatePriority(1)).toBe(true);
      expect(validatePriority(500)).toBe(true);
      expect(validatePriority(1000)).toBe(true);
    });

    it('should reject invalid priorities', () => {
      expect(validatePriority(0)).toBe(false);
      expect(validatePriority(1001)).toBe(false);
      expect(validatePriority(1.5)).toBe(false);
    });
  });

  describe('validateUrlFilter', () => {
    it('should validate valid URL filters', () => {
      expect(validateUrlFilter('example.com')).toBe(true);
      expect(validateUrlFilter('*://*.example.com/*')).toBe(true);
    });

    it('should reject invalid URL filters', () => {
      expect(validateUrlFilter('')).toBe(false);
    });
  });

  describe('validateRegexFilter', () => {
    it('should validate valid regex filters', () => {
      expect(validateRegexFilter('.*example\\.com.*')).toBe(true);
      expect(validateRegexFilter('test')).toBe(true);
    });

    it('should reject invalid regex filters', () => {
      expect(validateRegexFilter('[invalid')).toBe(false);
    });
  });

  describe('validateHeaderOperation', () => {
    it('should validate valid header operations', () => {
      expect(validateHeaderOperation({ type: 'add', name: 'X-Test', value: 'value' })).toBe(true);
      expect(validateHeaderOperation({ type: 'set', name: 'X-Test', value: 'value' })).toBe(true);
      expect(validateHeaderOperation({ type: 'remove', name: 'X-Test' })).toBe(true);
      expect(validateHeaderOperation({ type: 'append', name: 'X-Test', value: 'value' })).toBe(true);
    });

    it('should reject invalid header operations', () => {
      expect(validateHeaderOperation({ type: 'invalid' as any, name: 'X-Test', value: 'value' })).toBe(false);
      expect(validateHeaderOperation({ type: 'add', name: '', value: 'value' })).toBe(false);
      expect(validateHeaderOperation({ type: 'add', name: 'X-Test', value: '' })).toBe(false);
      expect(validateHeaderOperation({ type: 'remove', name: 'X-Test', value: 'value' })).toBe(false);
    });
  });

  describe('validateUrlParamOperation', () => {
    it('should validate valid URL param operations', () => {
      expect(validateUrlParamOperation({ type: 'add', name: 'param', value: 'value' })).toBe(true);
      expect(validateUrlParamOperation({ type: 'replace', name: 'param', value: 'value' })).toBe(true);
      expect(validateUrlParamOperation({ type: 'remove', name: 'param' })).toBe(true);
    });

    it('should reject invalid URL param operations', () => {
      expect(validateUrlParamOperation({ type: 'invalid' as any, name: 'param', value: 'value' })).toBe(false);
      expect(validateUrlParamOperation({ type: 'add', name: '', value: 'value' })).toBe(false);
      expect(validateUrlParamOperation({ type: 'add', name: 'param', value: '' })).toBe(false);
      expect(validateUrlParamOperation({ type: 'remove', name: 'param', value: 'value' })).toBe(false);
    });
  });

  describe('validateRule', () => {
    it('should validate valid header rules', () => {
      const rule: HeaderRule = {
        id: 'test-rule',
        enabled: true,
        priority: 1,
        conditions: {},
        operations: [{ type: 'add', name: 'X-Test', value: 'value' }],
        ruleType: 'header'
      };
      expect(validateRule(rule).valid).toBe(true);
    });

    it('should validate valid URL param rules', () => {
      const rule: UrlParamRule = {
        id: 'test-rule',
        enabled: true,
        priority: 1,
        conditions: {},
        operations: [{ type: 'add', name: 'param', value: 'value' }],
        ruleType: 'urlParam'
      };
      expect(validateRule(rule).valid).toBe(true);
    });

    it('should reject invalid rules', () => {
      const invalidRule = {
        id: '',
        enabled: true,
        priority: 0,
        conditions: {},
        operations: [{ type: 'invalid' as any, name: '', value: '' }]
      };
      const result = validateRule(invalidRule as any);
      expect(result.valid).toBe(false);
      expect(result.errors.length).toBeGreaterThan(0);
    });
  });

  describe('isHeaderRule / isUrlParamRule', () => {
    it('should correctly identify rule types', () => {
      const headerRule: HeaderRule = {
        id: 'test',
        enabled: true,
        priority: 1,
        conditions: {},
        operations: [{ type: 'add', name: 'X-Test', value: 'value' }],
        ruleType: 'header'
      };

      const urlParamRule: UrlParamRule = {
        id: 'test',
        enabled: true,
        priority: 1,
        conditions: {},
        operations: [{ type: 'add', name: 'param', value: 'value' }],
        ruleType: 'urlParam'
      };

      expect(isHeaderRule(headerRule)).toBe(true);
      expect(isUrlParamRule(headerRule)).toBe(false);
      expect(isHeaderRule(urlParamRule)).toBe(false);
      expect(isUrlParamRule(urlParamRule)).toBe(true);
    });
  });

  describe('detectHeaderConflicts', () => {
    it('should detect conflicting header operations', () => {
      const rules: HeaderRule[] = [
        {
          id: 'rule1',
          enabled: true,
          priority: 1,
          conditions: {},
          operations: [{ type: 'set', name: 'X-Test', value: 'value1' }],
          ruleType: 'header'
        },
        {
          id: 'rule2',
          enabled: true,
          priority: 1,
          conditions: {},
          operations: [{ type: 'set', name: 'X-Test', value: 'value2' }],
          ruleType: 'header'
        }
      ];

      const conflicts = detectHeaderConflicts(rules);
      expect(conflicts.length).toBe(2); // Both rules conflict with each other
      expect(conflicts[0].conflicts.length).toBeGreaterThan(0);
    });

    it('should not detect conflicts for different headers', () => {
      const rules: HeaderRule[] = [
        {
          id: 'rule1',
          enabled: true,
          priority: 1,
          conditions: {},
          operations: [{ type: 'set', name: 'X-Test1', value: 'value1' }],
          ruleType: 'header'
        },
        {
          id: 'rule2',
          enabled: true,
          priority: 1,
          conditions: {},
          operations: [{ type: 'set', name: 'X-Test2', value: 'value2' }],
          ruleType: 'header'
        }
      ];

      const conflicts = detectHeaderConflicts(rules);
      expect(conflicts.length).toBe(0);
    });
  });

  describe('sortRulesByPriority', () => {
    it('should sort rules by priority (highest first)', () => {
      const rules: HeaderRule[] = [
        {
          id: 'low',
          enabled: true,
          priority: 1,
          conditions: {},
          operations: [{ type: 'add', name: 'X-Test', value: 'low' }],
          ruleType: 'header'
        },
        {
          id: 'high',
          enabled: true,
          priority: 10,
          conditions: {},
          operations: [{ type: 'add', name: 'X-Test', value: 'high' }],
          ruleType: 'header'
        },
        {
          id: 'medium',
          enabled: true,
          priority: 5,
          conditions: {},
          operations: [{ type: 'add', name: 'X-Test', value: 'medium' }],
          ruleType: 'header'
        }
      ];

      const sorted = sortRulesByPriority(rules);
      expect(sorted[0].id).toBe('high');
      expect(sorted[1].id).toBe('medium');
      expect(sorted[2].id).toBe('low');
    });
  });
});
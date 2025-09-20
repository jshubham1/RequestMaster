import { describe, it, expect } from 'vitest';
import {
  generateRuleId,
  translateHeaderRule,
  translateUrlParamRule,
  translateRule,
  translateRules,
  RuleRegistry,
  computeRuleDiff
} from './dnr-translator';
import { HeaderRule, UrlParamRule, Rule } from './rules';

describe('DNR Translator', () => {
  describe('generateRuleId', () => {
    it('should generate stable IDs for same input', () => {
      const id1 = generateRuleId('test-rule');
      const id2 = generateRuleId('test-rule');
      expect(id1).toBe(id2);
    });

    it('should generate different IDs for different inputs', () => {
      const id1 = generateRuleId('rule1');
      const id2 = generateRuleId('rule2');
      expect(id1).not.toBe(id2);
    });

    it('should handle operation index', () => {
      const id1 = generateRuleId('test-rule', 0);
      const id2 = generateRuleId('test-rule', 1);
      expect(id1).not.toBe(id2);
    });

    it('should generate positive IDs', () => {
      const id = generateRuleId('test');
      expect(id).toBeGreaterThan(0);
    });
  });

  describe('translateHeaderRule', () => {
    it('should translate add header operation', () => {
      const rule: HeaderRule = {
        id: 'test-header',
        enabled: true,
        priority: 5,
        conditions: { urlFilter: '*.example.com' },
        operations: [{ type: 'add', name: 'X-Test', value: 'test-value' }],
        ruleType: 'header'
      };

      const dnrRules = translateHeaderRule(rule);
      expect(dnrRules).toHaveLength(1);
      expect(dnrRules[0]).toMatchObject({
        id: expect.any(Number),
        priority: 5,
        action: {
          type: 'modifyHeaders',
          requestHeaders: [{
            header: 'X-Test',
            operation: 'add',
            value: 'test-value'
          }]
        },
        condition: {
          urlFilter: '*.example.com'
        }
      });
    });

    it('should translate set header operation', () => {
      const rule: HeaderRule = {
        id: 'test-set',
        enabled: true,
        priority: 1,
        conditions: {},
        operations: [{ type: 'set', name: 'X-Test', value: 'new-value' }],
        ruleType: 'header'
      };

      const dnrRules = translateHeaderRule(rule);
      expect(dnrRules[0].action.requestHeaders[0]).toMatchObject({
        header: 'X-Test',
        operation: 'set',
        value: 'new-value'
      });
    });

    it('should translate remove header operation', () => {
      const rule: HeaderRule = {
        id: 'test-remove',
        enabled: true,
        priority: 1,
        conditions: {},
        operations: [{ type: 'remove', name: 'X-Test' }],
        ruleType: 'header'
      };

      const dnrRules = translateHeaderRule(rule);
      expect(dnrRules[0].action.requestHeaders[0]).toMatchObject({
        header: 'X-Test',
        operation: 'remove'
      });
      expect(dnrRules[0].action.requestHeaders[0]).not.toHaveProperty('value');
    });

    it('should handle multiple operations', () => {
      const rule: HeaderRule = {
        id: 'test-multi',
        enabled: true,
        priority: 1,
        conditions: {},
        operations: [
          { type: 'add', name: 'X-Test1', value: 'value1' },
          { type: 'set', name: 'X-Test2', value: 'value2' }
        ],
        ruleType: 'header'
      };

      const dnrRules = translateHeaderRule(rule);
      expect(dnrRules).toHaveLength(2);
      expect(dnrRules[0].id).not.toBe(dnrRules[1].id);
    });

    it('should translate conditions correctly', () => {
      const rule: HeaderRule = {
        id: 'test-conditions',
        enabled: true,
        priority: 1,
        conditions: {
          urlFilter: '*.example.com',
          resourceTypes: ['xmlhttprequest'],
          methods: ['GET'],
          initiatorDomains: ['example.com']
        },
        operations: [{ type: 'add', name: 'X-Test', value: 'value' }],
        ruleType: 'header'
      };

      const dnrRules = translateHeaderRule(rule);
      expect(dnrRules[0].condition).toMatchObject({
        urlFilter: '*.example.com',
        resourceTypes: ['xmlhttprequest'],
        requestMethods: ['GET'],
        initiatorDomains: ['example.com']
      });
    });
  });

  describe('translateUrlParamRule', () => {
    it('should translate add param operation', () => {
      const rule: UrlParamRule = {
        id: 'test-param',
        enabled: true,
        priority: 3,
        conditions: { urlFilter: 'example.com' },
        operations: [{ type: 'add', name: 'param1', value: 'value1' }],
        ruleType: 'urlParam'
      };

      const dnrRules = translateUrlParamRule(rule);
      expect(dnrRules).toHaveLength(1);
      expect(dnrRules[0]).toMatchObject({
        id: expect.any(Number),
        priority: 3,
        action: {
          type: 'redirect',
          redirect: {
            urlTransform: {
              queryTransform: {
                add: [{ key: 'param1', value: 'value1' }]
              }
            }
          }
        },
        condition: {
          urlFilter: 'example.com'
        }
      });
    });

    it('should translate replace param operation', () => {
      const rule: UrlParamRule = {
        id: 'test-replace',
        enabled: true,
        priority: 1,
        conditions: {},
        operations: [{ type: 'replace', name: 'param', value: 'new-value' }],
        ruleType: 'urlParam'
      };

      const dnrRules = translateUrlParamRule(rule);
      expect(dnrRules[0].action.redirect.urlTransform.queryTransform).toHaveProperty('replace');
    });

    it('should translate remove param operation', () => {
      const rule: UrlParamRule = {
        id: 'test-remove-param',
        enabled: true,
        priority: 1,
        conditions: {},
        operations: [{ type: 'remove', name: 'param' }],
        ruleType: 'urlParam'
      };

      const dnrRules = translateUrlParamRule(rule);
      expect(dnrRules[0].action.redirect.urlTransform.queryTransform).toHaveProperty('remove');
    });
  });

  describe('translateRule', () => {
    it('should translate header rules', () => {
      const headerRule: HeaderRule = {
        id: 'header-rule',
        enabled: true,
        priority: 1,
        conditions: {},
        operations: [{ type: 'add', name: 'X-Test', value: 'value' }],
        ruleType: 'header'
      };

      const dnrRules = translateRule(headerRule);
      expect(dnrRules).toHaveLength(1);
      expect(dnrRules[0].action.type).toBe('modifyHeaders');
    });

    it('should translate URL param rules', () => {
      const urlParamRule: UrlParamRule = {
        id: 'param-rule',
        enabled: true,
        priority: 1,
        conditions: {},
        operations: [{ type: 'add', name: 'param', value: 'value' }],
        ruleType: 'urlParam'
      };

      const dnrRules = translateRule(urlParamRule);
      expect(dnrRules).toHaveLength(1);
      expect(dnrRules[0].action.type).toBe('redirect');
    });
  });

  describe('translateRules', () => {
    it('should translate multiple rules', () => {
      const rules: (HeaderRule | UrlParamRule)[] = [
        {
          id: 'header1',
          enabled: true,
          priority: 1,
          conditions: {},
          operations: [{ type: 'add', name: 'X-Test', value: 'value' }],
          ruleType: 'header'
        },
        {
          id: 'param1',
          enabled: true,
          priority: 1,
          conditions: {},
          operations: [{ type: 'add', name: 'param', value: 'value' }],
          ruleType: 'urlParam'
        }
      ];

      const dnrRules = translateRules(rules);
      expect(dnrRules).toHaveLength(2);
      expect(dnrRules[0].action.type).toBe('modifyHeaders');
      expect(dnrRules[1].action.type).toBe('redirect');
    });
  });

  describe('RuleRegistry', () => {
    it('should track rule mappings', () => {
      const registry = new RuleRegistry();
      registry.addRule('rule1', [101, 102]);
      registry.addRule('rule2', [103]);

      expect(registry.getDnrIds('rule1')).toEqual([101, 102]);
      expect(registry.getDnrIds('rule2')).toEqual([103]);
      expect(registry.getDnrIds('nonexistent')).toEqual([]);
    });

    it('should remove rules', () => {
      const registry = new RuleRegistry();
      registry.addRule('rule1', [101, 102]);
      const removed = registry.removeRule('rule1');

      expect(removed).toEqual([101, 102]);
      expect(registry.getDnrIds('rule1')).toEqual([]);
    });

    it('should get all DNR IDs', () => {
      const registry = new RuleRegistry();
      registry.addRule('rule1', [101, 102]);
      registry.addRule('rule2', [103]);

      const allIds = registry.getAllDnrIds();
      expect(allIds.sort()).toEqual([101, 102, 103]);
    });
  });

  describe('computeRuleDiff', () => {
    it('should detect rules to add', () => {
      const registry = new RuleRegistry();
      const currentRules: Rule[] = [];
      const newRules: Rule[] = [
        {
          id: 'new-rule',
          enabled: true,
          priority: 1,
          conditions: {},
          operations: [{ type: 'add', name: 'X-Test', value: 'value' }],
          ruleType: 'header'
        }
      ];

      const diff = computeRuleDiff(registry, currentRules, newRules);
      expect(diff.toAdd).toHaveLength(1);
      expect(diff.toRemove).toEqual([]);
    });

    it('should detect rules to remove', () => {
      const registry = new RuleRegistry();
      registry.addRule('old-rule', [101]);

      const currentRules: Rule[] = [
        {
          id: 'old-rule',
          enabled: true,
          priority: 1,
          conditions: {},
          operations: [{ type: 'add', name: 'X-Test', value: 'value' }],
          ruleType: 'header'
        }
      ];
      const newRules: Rule[] = [];

      const diff = computeRuleDiff(registry, currentRules, newRules);
      expect(diff.toAdd).toEqual([]);
      expect(diff.toRemove).toEqual([101]);
    });

    it('should detect rules to update', () => {
      const registry = new RuleRegistry();
      registry.addRule('rule1', [101]);

      const currentRules: Rule[] = [
        {
          id: 'rule1',
          enabled: true,
          priority: 1,
          conditions: {},
          operations: [{ type: 'add', name: 'X-Test', value: 'old-value' }],
          ruleType: 'header'
        }
      ];
      const newRules: Rule[] = [
        {
          id: 'rule1',
          enabled: true,
          priority: 1,
          conditions: {},
          operations: [{ type: 'add', name: 'X-Test', value: 'new-value' }],
          ruleType: 'header'
        }
      ];

      const diff = computeRuleDiff(registry, currentRules, newRules);
      expect(diff.toAdd).toHaveLength(1);
      expect(diff.toRemove).toEqual([101]);
    });
  });
});
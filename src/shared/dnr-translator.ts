// DNR translation layer: Convert domain rules to Chrome DNR rules
// Pure functions, no Chrome APIs

import { HeaderRule, UrlParamRule, Rule, isHeaderRule, isUrlParamRule } from './rules';

export interface DNRRule {
  id: number;
  priority: number;
  action: DNRAction;
  condition: DNRCondition;
}

export interface DNRAction {
  type: 'modifyHeaders' | 'redirect';
  [key: string]: any;
}

export interface DNRCondition {
  urlFilter?: string;
  regexFilter?: string;
  resourceTypes?: string[];
  [key: string]: any;
}

// Generate stable rule IDs from domain rule IDs
export function generateRuleId(domainId: string, operationIndex: number = 0): number {
  // Simple hash function for stable IDs
  let hash = 0;
  for (let i = 0; i < domainId.length; i++) {
    const char = domainId.charCodeAt(i);
    hash = ((hash << 5) - hash) + char;
    hash = hash & hash; // Convert to 32-bit integer
  }
  // Ensure positive and within DNR ID range (1-1000000)
  return Math.abs(hash) + operationIndex + 1;
}

// Translate HeaderRule to DNR rules
export function translateHeaderRule(rule: HeaderRule): DNRRule[] {
  const rules: DNRRule[] = [];

  for (let i = 0; i < rule.operations.length; i++) {
    const op = rule.operations[i];
    const ruleId = generateRuleId(rule.id, i);

    const dnrRule: DNRRule = {
      id: ruleId,
      priority: rule.priority,
      action: {
        type: 'modifyHeaders',
        requestHeaders: []
      },
      condition: {}
    };

    // Build condition
    if (rule.conditions.urlFilter) {
      dnrRule.condition.urlFilter = rule.conditions.urlFilter;
    }
    if (rule.conditions.regexFilter) {
      dnrRule.condition.regexFilter = rule.conditions.regexFilter;
    }
    if (rule.conditions.resourceTypes) {
      dnrRule.condition.resourceTypes = rule.conditions.resourceTypes;
    }
    if (rule.conditions.methods) {
      dnrRule.condition.requestMethods = rule.conditions.methods;
    }
    if (rule.conditions.initiatorDomains) {
      dnrRule.condition.initiatorDomains = rule.conditions.initiatorDomains;
    }
    if (rule.conditions.tabId) {
      dnrRule.condition.tabIds = [rule.conditions.tabId];
    }

    // Build action based on operation type
    const headerModification = {
      header: op.name,
      operation: op.type
    };

    if (op.type !== 'remove') {
      (headerModification as any).value = op.value;
    }

    (dnrRule.action as any).requestHeaders = [headerModification];

    rules.push(dnrRule);
  }

  return rules;
}

// Translate UrlParamRule to DNR rules
export function translateUrlParamRule(rule: UrlParamRule): DNRRule[] {
  const rules: DNRRule[] = [];

  for (let i = 0; i < rule.operations.length; i++) {
    const op = rule.operations[i];
    const ruleId = generateRuleId(rule.id, i);

    const dnrRule: DNRRule = {
      id: ruleId,
      priority: rule.priority,
      action: {
        type: 'redirect',
        redirect: {
          urlTransform: {
            queryTransform: {
              [op.type]: [{ key: op.name, value: op.value }]
            }
          }
        }
      },
      condition: {}
    };

    // Build condition
    if (rule.conditions.urlFilter) {
      dnrRule.condition.urlFilter = rule.conditions.urlFilter;
    }
    if (rule.conditions.regexFilter) {
      dnrRule.condition.regexFilter = rule.conditions.regexFilter;
    }
    if (rule.conditions.resourceTypes) {
      dnrRule.condition.resourceTypes = rule.conditions.resourceTypes;
    }
    if (rule.conditions.methods) {
      dnrRule.condition.requestMethods = rule.conditions.methods;
    }
    if (rule.conditions.initiatorDomains) {
      dnrRule.condition.initiatorDomains = rule.conditions.initiatorDomains;
    }
    if (rule.conditions.tabId) {
      dnrRule.condition.tabIds = [rule.conditions.tabId];
    }

    rules.push(dnrRule);
  }

  return rules;
}

// Translate any rule to DNR rules
export function translateRule(rule: Rule): DNRRule[] {
  if (isHeaderRule(rule)) {
    return translateHeaderRule(rule);
  } else if (isUrlParamRule(rule)) {
    return translateUrlParamRule(rule);
  }
  return [];
}

// Translate multiple rules
export function translateRules(rules: Rule[]): DNRRule[] {
  return rules.flatMap(translateRule);
}

// Registry for tracking rule mappings
export class RuleRegistry {
  private ruleMap = new Map<string, number[]>();

  addRule(domainId: string, dnrIds: number[]): void {
    this.ruleMap.set(domainId, dnrIds);
  }

  getDnrIds(domainId: string): number[] {
    return this.ruleMap.get(domainId) || [];
  }

  removeRule(domainId: string): number[] {
    const ids = this.ruleMap.get(domainId) || [];
    this.ruleMap.delete(domainId);
    return ids;
  }

  getAllDnrIds(): number[] {
    return Array.from(this.ruleMap.values()).flat();
  }

  clear(): void {
    this.ruleMap.clear();
  }
}

// Compute minimal diff for updates
export function computeRuleDiff(
  registry: RuleRegistry,
  currentRules: Rule[],
  newRules: Rule[]
): { toAdd: DNRRule[]; toRemove: number[] } {
  const toAdd: DNRRule[] = [];
  const toRemove: number[] = [];

  // Find rules to remove (in current but not in new)
  const currentIds = new Set(currentRules.map(r => r.id));
  const newIds = new Set(newRules.map(r => r.id));

  for (const currentId of currentIds) {
    if (!newIds.has(currentId)) {
      toRemove.push(...registry.removeRule(currentId));
    }
  }

  // Find rules to add/update
  for (const newRule of newRules) {
    const existingDnrIds = registry.getDnrIds(newRule.id);
    const newDnrRules = translateRule(newRule);

    // If rule changed or doesn't exist, remove old and add new
    if (existingDnrIds.length > 0) {
      toRemove.push(...existingDnrIds);
    }

    toAdd.push(...newDnrRules);
    registry.addRule(newRule.id, newDnrRules.map(r => r.id));
  }

  return { toAdd, toRemove };
}
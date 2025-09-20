// Domain model for RequestMaster rules
// Pure TypeScript types and validation, no Chrome APIs

export type ResourceType = 'main_frame' | 'sub_frame' | 'stylesheet' | 'script' | 'image' | 'font' | 'object' | 'xmlhttprequest' | 'ping' | 'csp_report' | 'media' | 'websocket' | 'other';

export type HttpMethod = 'GET' | 'POST' | 'PUT' | 'DELETE' | 'PATCH' | 'HEAD' | 'OPTIONS';

export interface RuleConditions {
  urlFilter?: string;
  regexFilter?: string;
  resourceTypes?: ResourceType[];
  methods?: HttpMethod[];
  initiatorDomains?: string[];
  tabId?: number;
  windowId?: number;
}

export interface HeaderOperation {
  type: 'add' | 'set' | 'remove' | 'append';
  name: string;
  value?: string; // Not needed for 'remove'
}

export interface HeaderRule {
  id: string;
  enabled: boolean;
  priority: number;
  conditions: RuleConditions;
  operations: HeaderOperation[];
  ruleType: 'header';
}

export interface UrlParamOperation {
  type: 'add' | 'replace' | 'remove';
  name: string;
  value?: string; // Not needed for 'remove'
}

export interface UrlParamRule {
  id: string;
  enabled: boolean;
  priority: number;
  conditions: RuleConditions;
  operations: UrlParamOperation[];
  ruleType: 'urlParam';
}

export type Rule = HeaderRule | UrlParamRule;

// Validation functions
export function isHeaderRule(rule: Rule): rule is HeaderRule {
  return 'ruleType' in rule && rule.ruleType === 'header';
}

export function isUrlParamRule(rule: Rule): rule is UrlParamRule {
  return 'ruleType' in rule && rule.ruleType === 'urlParam';
}

// Default values
export const DEFAULT_CONDITIONS: RuleConditions = {};

export const DEFAULT_HEADER_RULE: Omit<HeaderRule, 'id'> = {
  enabled: true,
  priority: 1,
  conditions: DEFAULT_CONDITIONS,
  operations: [],
  ruleType: 'header'
};

export const DEFAULT_URL_PARAM_RULE: Omit<UrlParamRule, 'id'> = {
  enabled: true,
  priority: 1,
  conditions: DEFAULT_CONDITIONS,
  operations: [],
  ruleType: 'urlParam'
};

// Validation helpers
export function validateRuleId(id: string): boolean {
  return typeof id === 'string' && id.length > 0;
}

export function validatePriority(priority: number): boolean {
  return Number.isInteger(priority) && priority >= 1 && priority <= 1000;
}

export function validateUrlFilter(filter?: string): boolean {
  if (!filter || filter.length === 0) return false;
  // Basic validation - should be a valid URL pattern
  return true;
}

export function validateRegexFilter(filter?: string): boolean {
  if (!filter) return true;
  try {
    new RegExp(filter);
    return true;
  } catch {
    return false;
  }
}

export function validateHeaderOperation(op: HeaderOperation): boolean {
  if (!['add', 'set', 'remove', 'append'].includes(op.type)) return false;
  if (!op.name || op.name.length === 0) return false;
  if (op.type === 'remove') {
    return op.value === undefined;
  } else {
    return op.value !== undefined && op.value.length > 0;
  }
}

export function validateUrlParamOperation(op: UrlParamOperation): boolean {
  if (!['add', 'replace', 'remove'].includes(op.type)) return false;
  if (!op.name || op.name.length === 0) return false;
  if (op.type === 'remove') {
    return op.value === undefined;
  } else {
    return op.value !== undefined && op.value.length > 0;
  }
}

export function validateRule(rule: Rule): { valid: boolean; errors: string[] } {
  const errors: string[] = [];

  if (!validateRuleId(rule.id)) {
    errors.push('Invalid rule ID');
  }

  if (!validatePriority(rule.priority)) {
    errors.push('Invalid priority (must be integer 1-1000)');
  }

  if (rule.conditions.urlFilter && !validateUrlFilter(rule.conditions.urlFilter)) {
    errors.push('Invalid URL filter');
  }

  if (rule.conditions.regexFilter && !validateRegexFilter(rule.conditions.regexFilter)) {
    errors.push('Invalid regex filter');
  }

  if (isHeaderRule(rule)) {
    for (const op of rule.operations) {
      if (!validateHeaderOperation(op)) {
        errors.push(`Invalid header operation: ${JSON.stringify(op)}`);
      }
    }
  } else if (isUrlParamRule(rule)) {
    for (const op of rule.operations) {
      if (!validateUrlParamOperation(op)) {
        errors.push(`Invalid URL param operation: ${JSON.stringify(op)}`);
      }
    }
  } else {
    errors.push('Rule must be either HeaderRule or UrlParamRule');
  }

  return { valid: errors.length === 0, errors };
}

// Conflict detection
export function detectHeaderConflicts(rules: HeaderRule[]): { ruleId: string; conflicts: string[] }[] {
  const conflicts: { ruleId: string; conflicts: string[] }[] = [];

  for (const rule of rules) {
    const ruleConflicts: string[] = [];

    for (const otherRule of rules) {
      if (rule.id === otherRule.id) continue;

      // Check for same header name with conflicting operations
      for (const op of rule.operations) {
        for (const otherOp of otherRule.operations) {
          if (op.name === otherOp.name) {
            if ((op.type === 'set' && otherOp.type === 'set') ||
                (op.type === 'remove' && otherOp.type === 'add') ||
                (op.type === 'add' && otherOp.type === 'remove')) {
              ruleConflicts.push(`Conflict with rule ${otherRule.id} on header ${op.name}`);
            }
          }
        }
      }
    }

    if (ruleConflicts.length > 0) {
      conflicts.push({ ruleId: rule.id, conflicts: ruleConflicts });
    }
  }

  return conflicts;
}

// Priority ordering
export function sortRulesByPriority<T extends Rule>(rules: T[]): T[] {
  return [...rules].sort((a, b) => b.priority - a.priority); // Higher priority first
}
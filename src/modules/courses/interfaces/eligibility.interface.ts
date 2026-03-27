export interface EligibilityCondition {
  field: string; // e.g., '12th_percentage', 'qualification', 'age', 'subject'
  operator: '>' | '<' | '>=' | '<=' | '==' | '!=' | 'in' | 'not_in' | 'contains' | 'between';
  value: any; // Could be number, string, array
  weight?: number; // For weighted conditions
  message?: string; // Error message if condition fails
}

// Rule Engine Interfaces
export interface EligibilityRule {
  type: 'qualification' | 'percentage' | 'age' | 'subject' | 'combination' | 'custom';
  operator?: 'AND' | 'OR';
  conditions: EligibilityCondition[];
  description?: string;
}
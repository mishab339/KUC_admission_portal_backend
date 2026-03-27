export interface IndexCalculationRule {
  type: 'percentage' | 'weighted' | 'normalized' | 'custom';
  formula?: string; // Mathematical formula
  components: IndexComponent[];
  maxIndex?: number;
  minIndex?: number;
  description?: string;
}

export interface IndexComponent {
  name: string; // e.g., '12th_percentage', 'entrance_exam', 'plus_two_marks'
  field: string; // Field to extract from application data
  weight: number; // Weight/percentage in final calculation
  maxValue?: number; // Maximum possible value
  normalizeFrom?: number; // For normalization (e.g., convert from 100 to 10)
  normalizeTo?: number;
  mandatory?: boolean; // Is this component required?
}
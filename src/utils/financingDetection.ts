/**
 * Detect financing type from deal's payment_type JSON array.
 * Returns: 'gotowka' | 'dotacja_pit' | 'dotacja_prefin' | null
 */
export type FinancingType = 'gotowka' | 'dotacja_pit' | 'dotacja_prefin';

export function detectFinancingTypes(paymentType: any): FinancingType[] {
  if (!Array.isArray(paymentType) || paymentType.length === 0) return [];
  
  const types: FinancingType[] = [];
  
  for (const entry of paymentType) {
    if (entry.type === 'gotowka') {
      types.push('gotowka');
    } else if (entry.type === 'dotacja') {
      if (entry.subtype === 'prefinansowanie') {
        types.push('dotacja_prefin');
      } else if (entry.subtype === 'pit') {
        types.push('dotacja_pit');
      } else {
        // Legacy: gotowka_dotacja or empty subtype -> dotacja_pit
        types.push('dotacja_pit');
      }
    }
  }
  
  return types;
}

export const FINANCING_TYPE_LABELS: Record<FinancingType, string> = {
  gotowka: 'Gotówka',
  dotacja_pit: 'Dotacja (PIT)',
  dotacja_prefin: 'Dotacja (Prefinansowanie)',
};

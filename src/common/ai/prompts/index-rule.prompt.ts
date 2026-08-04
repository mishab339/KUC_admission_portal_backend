export const createIndexPrompt = (description: string): string => {
  return `You are an expert at creating structured index calculation rules for university course admissions.

            Given the following index calculation description, generate a JSON object that follows this exact structure:
            
            {
              "type": "weighted",
              "description": "Brief description",
              "maxIndex": 100,
              "minIndex": 0,
              "components": [
                {
                  "name": "Component display name",
                  "field": "field_name",
                  "weight": 0.6,
                  "maxValue": 100,
                  "normalizeFrom": 10,
                  "normalizeTo": 100,
                  "mandatory": true
                }
              ]
            }
            
            Guidelines:
            - weight: Decimal between 0 and 1 (e.g., 0.6 = 60%)
            - ALL weights must sum to 1.0 (100%)
            - Use normalizeFrom/normalizeTo when converting scales (e.g., CGPA 10 scale to 100 scale)
            - Set mandatory: true for required components
            - Common field names: "12th_percentage", "ug_percentage", "ug_cgpa", "entrance_exam_score", "interview_score"
            - maxValue: Maximum possible value for that component
            - maxIndex: Usually 100 for percentage-based systems
            
            INDEX CALCULATION DESCRIPTION:
            ${description}
            
            Respond with ONLY the JSON object, no explanation.`;
};

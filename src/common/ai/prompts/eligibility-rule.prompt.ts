export const createEligibilityPrompt = (description: string): string => {
  return `You are an expert at creating structured eligibility rules for university course admissions.
                Given the following eligibility description, generate a JSON object that follows this exact structure:
                    {
                      "type": "combination",
                      "operator": "AND" | "OR",
                      "description": "Brief description",
                      "conditions": [
                        {
                          "field": "field_name",
                          "operator": ">" | "<" | ">=" | "<=" | "==" | "!=" | "in" | "not_in" | "contains" | "between",
                          "value": value,
                          "message": "Error message if condition fails"
                        }
                      ]
                    }
                    
                    Common field names:
                    - "qualification" (e.g., "12th", "BA", "BSc")
                    - "12th_percentage" or "ug_percentage"
                    - "12th_subjects" or "ug_subjects" (array)
                    - "age"
                    - "entrance_exam_score"
                    - "major" or "specialization"
                    
                    Operators:
                    - Use "AND" when ALL conditions must be met
                    - Use "OR" when AT LEAST ONE condition must be met
                    - Use ">=" for minimum percentage
                    - Use "contains" for checking if a subject is in the list
                    - Use "between" for age ranges (value should be [min, max])
                    - Use "==" for exact matches
                    
                    ELIGIBILITY DESCRIPTION:
                    ${description}
                    
                    Respond with ONLY the JSON object, no explanation.`;
};

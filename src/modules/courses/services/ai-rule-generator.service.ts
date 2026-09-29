import { Injectable, Logger } from '@nestjs/common';
import { EligibilityRule } from '@/modules/courses/interfaces/eligibility.interface';
import { string } from 'joi';
import { IndexCalculationRule } from '@/modules/courses/interfaces/index.interface';

@Injectable()
export class AIRuleGeneratorService {
  private readonly logger = new Logger(AIRuleGeneratorService.name);
  /**
   * Generate eligibility rule from natural language description
   * Uses Claude API to parse description into structured rule
   */
  async generateEligibilityRule(description: string): Promise<EligibilityRule> {
    try {
      this.logger.log('Generating eligibility rule from description');

      const response = await fetch(
        'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent',
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-goog-api-key': process.env.GEMINI_API || '',
            // 'anthropic-version': '2023-06-01',
          },
          // body: JSON.stringify({
          //   model: 'claude-sonnet-4-20250514',
          //   max_tokens: 2000,
          //   messages: [
          //     {
          //       role: 'user',
          //       content: this.createEligibilityPrompt(description),
          //     },
          //   ],
          // }),
          body: JSON.stringify({
            contents: [
              {
                parts: [{ text: this.createEligibilityPrompt(description) }],
              },
            ],
          }),
        },
      );

      console.log(response)
      const data = await response.json();
      console.log(data)
      const content = data.candidates?.[0]?.content?.parts?.[0]?.text;

      if (!content) {
        throw new Error('No response from AI');
      }

      const jsonMatch = content.match(/\{[\s\S]*\}/);
      if (!jsonMatch) {
        throw new Error('Could not extract JSON from response');
      }

      const rule: EligibilityRule = JSON.parse(jsonMatch[0]);
      this.logger.log('Successfully generated eligibility rule');

      return rule;
    } catch (error) {
      if (error instanceof Error) {
        this.logger.error(
          `Error generating eligibility rule: ${error.message}`,
        );
      }
      throw error;
    }
  }
  /**
   * Generate index calculation rule from natural language description
   */
  async generateIndexRule(description: string): Promise<IndexCalculationRule> {
    try {
      this.logger.log('Generating index calculation rule from description');
      // const response = await fetch('https://api.anthropic.com/v1/messages', {
      //   method: 'POST',
      //   headers: {
      //     'Content-Type': 'application/json',
      //     'x-api-key': process.env.GEMINI_API || '',
      //     'anthropic-version': '2023-06-01',
      //   },
      //   body: JSON.stringify({
      //     model: 'claude-sonnet-4-20250514',
      //     max_tokens: 2000,
      //     messages: [
      //       {
      //         role: 'user',
      //         content: this.createIndexPrompt(description),
      //       },
      //     ],
      //   }),
      // });
      const response = await fetch(
        'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent',
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-goog-api-key': process.env.GEMINI_API || '',
            // 'anthropic-version': '2023-06-01',
          },
          // body: JSON.stringify({
          //   model: 'claude-sonnet-4-20250514',
          //   max_tokens: 2000,
          //   messages: [
          //     {
          //       role: 'user',
          //       content: this.createEligibilityPrompt(description),
          //     },
          //   ],
          // }),
          body: JSON.stringify({
            contents: [
              {
                parts: [{ text: this.createEligibilityPrompt(description) }],
              },
            ],
          }),
        },
      );
      console.log(response)
      const data = await response.json();
      const content = data.candidates?.[0]?.content?.parts?.[0]?.text;
      if (!content) {
        throw new Error('No response from AI');
      }
      const jsonMatch = content.match(/\{[\s\S]*\}/);
      if (!jsonMatch) {
        throw new Error('Could not extract JSON from response');
      }
      const rule: IndexCalculationRule = JSON.parse(jsonMatch[0]);
      this.logger.log('Successfully generated index calculation rule');
      return rule;
    } catch (error) {
      if (error instanceof Error) {
        this.logger.error(`Error generating index rule: ${error.message}`);
      }
      throw error;
    }
  }

  /**
   * Create prompt for eligibility rule generation
   */
  private createEligibilityPrompt(description: string): string {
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
  }

  /**
   * Create prompt for index calculation rule generation
   */
  private createIndexPrompt(description: string): string {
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
  }
}

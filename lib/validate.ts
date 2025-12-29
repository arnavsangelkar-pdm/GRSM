import { z } from 'zod';
import { IntakeSchema, DerivedEmailFieldsSchema } from './schemas';

export function validateIntake(data: unknown) {
  try {
    return IntakeSchema.parse(data);
  } catch (error) {
    if (error instanceof z.ZodError) {
      throw new Error(`Validation failed: ${error.errors.map(e => `${e.path.join('.')}: ${e.message}`).join(', ')}`);
    }
    throw error;
  }
}

export function validateDerivedEmailFields(data: unknown) {
  try {
    return DerivedEmailFieldsSchema.parse(data);
  } catch (error) {
    if (error instanceof z.ZodError) {
      throw new Error(`Validation failed: ${error.errors.map(e => `${e.path.join('.')}: ${e.message}`).join(', ')}`);
    }
    throw error;
  }
}


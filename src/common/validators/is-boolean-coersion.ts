import { applyDecorators } from '@nestjs/common';
import { Transform } from 'class-transformer';
import { IsBoolean, ValidationOptions } from 'class-validator';

export function ToBoolean(validationOptions?: ValidationOptions) {
  return applyDecorators(
    Transform(({ value }) => {
      if (typeof value === 'boolean') return value;
      if (value === 'true' || value === '1') return true;
      if (value === 'false' || value === '0') return false;
      return undefined;
    }),
    IsBoolean(validationOptions),
  );
}

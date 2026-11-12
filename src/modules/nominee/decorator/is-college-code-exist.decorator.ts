import { IsCollegeCodeExistConstraint } from '@/modules/nominee/validator/is-college-code-exist.validator';
import { registerDecorator, ValidationOptions } from 'class-validator';

export function IsCollegeCodeExist(validationOptions?: ValidationOptions) {
  return function (object: Object, propertyName: string) {
    registerDecorator({
      target: object.constructor,
      propertyName: propertyName,
      options: validationOptions,
      constraints: [],
      validator: IsCollegeCodeExistConstraint,
    });
  };
}

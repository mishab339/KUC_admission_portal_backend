import {
  registerDecorator,
  ValidationOptions,
  ValidationArguments,
} from 'class-validator';
import { SettingDataType } from '../../modules/system-settings/enums/setting.enum';
import { validateSettingsValue } from '../../modules/system-settings/utils/settings-validator.util';

export function IsValidSettingsValue(validationOptions?: ValidationOptions) {
  return function (object: Object, propertyName: string) {
    registerDecorator({
      name: 'isValidSettingValue',
      target: object.constructor,
      propertyName: propertyName,
      options: validationOptions,
      validator: {
        validate(value: any, args: ValidationArguments) {
          const obj = args.object as any;
          const dataType: SettingDataType = obj.dataType;
          if (!dataType || typeof value !== 'string') {
            return false;
          }
          try {
            validateSettingsValue(value, dataType);
            return true;
          } catch {
            return false;
          }
        },
        defaultMessage(args: ValidationArguments) {
          const obj = args.object as any;
          return `Property '${args.property}' value '${args.value}' does not match the declared dataType '${obj.dataType}'.`;
        },
      },
    });
  };
}

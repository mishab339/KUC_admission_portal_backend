import { CreateSystemWindowDto } from '@/modules/system-settings/dto/system-window.dto';
import {
  ValidationArguments,
  ValidatorConstraint,
  ValidatorConstraintInterface,
} from 'class-validator';

@ValidatorConstraint({ name: 'IsAfterStartsAt', async: false })
export class IsAfterStartsAtConstraint implements ValidatorConstraintInterface {
  validate(endsAt: string, args?: ValidationArguments): boolean {
    const obj = args?.object as CreateSystemWindowDto;
    if (!obj.startsAt || !endsAt) return true;
    return new Date(endsAt).getTime() > new Date(obj.startsAt).getTime();
  }
  defaultMessage(): string {
    return 'endsAt must be after startsAt';
  }
}

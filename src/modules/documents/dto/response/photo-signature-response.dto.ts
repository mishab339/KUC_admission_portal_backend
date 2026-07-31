import { IsNotEmpty, IsString, ValidateNested } from "class-validator";
import { DocumentDetailDto } from "../create-document.dto";
import { Type } from "class-transformer";

export class UploadPhotoSignatureResponseDto {
  @IsString()
  @IsNotEmpty()
  applicationId!: string;

  @ValidateNested()
  @Type(() => DocumentDetailDto)
  photo!: DocumentDetailDto;

  @ValidateNested()
  @Type(() => DocumentDetailDto)
  signature!: DocumentDetailDto;

  @IsString()
  @IsNotEmpty()
  message!: string;
}

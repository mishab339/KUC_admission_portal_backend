import {
  BadRequestException,
  Controller,
  Post,
  Req,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { memoryStorage } from 'multer';
import { ProcessAndSaveImageInterceptor } from '../../common/interceptors/image-upload.interceptor';

@Controller('correction')
export class CorrectionController {
  constructor() {}

  @Post('/upload')
  @UseInterceptors(
    FileInterceptor('file', 
      // {
    //   storage: memoryStorage(),
    //   limits: {
    //     fileSize: 10 * 1024 * 1024,
    //   },
    //   fileFilter: (req, file, callback) => {
    //     if (!file.mimetype.match(/^image\/(jpeg|png|webp|gif)$/)) {
    //       return callback(
    //         new BadRequestException('Only image files are allowed!'),
    //         false,
    //       );
    //     }
    //     callback(null, true);
    //   },
    // }
  ),
    ProcessAndSaveImageInterceptor,
  )
  async upload(@Req() req: any) {
    console.log(req)
    const fileData = req.processedFile;
    return {
      message: 'File processed, compressed, and saved successfully',
      file: fileData,
    };
  }
}

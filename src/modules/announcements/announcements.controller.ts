import { Public } from '@/modules/auth/decorator/public.decorator';
import { CurrentUser } from '@/modules/auth/decorator/current-user.decorator';
import { Roles } from '@/modules/auth/decorator/role.decorator';
import { UserRole } from '@/modules/users/enums/user-role.enum';
import { Permissions } from '@/modules/auth/decorator/permissions.decorator';
import { PermissionModule } from '@/modules/section-staffs/enum/permission-module.enum';
import { PermissionAction } from '@/modules/section-staffs/enum/permission-action.enum';
import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  Header,
  StreamableFile,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import {
  ApiConsumes,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { diskStorage } from 'multer';
import { extname } from 'path';
import { AnnouncementsService } from '@/modules/announcements/announcements.service';
import { CreateAnnouncementDto } from '@/modules/announcements/dto/create-announcement.dto';
import { FilterNotificationDto } from '@/modules/notifications/dto/filter-notification.dto';
import { FilterAnnouncementDto } from '@/modules/announcements/dto/filter-announcement.dto';
import { UpdateAnnouncementsDto } from '@/modules/announcements/dto/update-announcement.dto';
import { FileInterceptor } from '@nestjs/platform-express';
import { BulkUpdateStatusDto } from '@/modules/announcements/dto/bulk-update.dto';

const storage = diskStorage({
  destination: './uploads/flash-news',
  filename: (req, file, callback) => {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1e9);
    const ext = extname(file.originalname);
    callback(null, `${file.fieldname}-${uniqueSuffix}${ext}`);
  },
});

const fileFilter = (req: any, file: any, callback: any) => {
  const allowedMimes = [
    'application/pdf',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/vnd.ms-excel',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'image/jpeg',
    'image/png',
    'image/jpg',
  ];

  if (allowedMimes.includes(file.mimetype)) {
    callback(null, true);
  } else {
    callback(
      new BadRequestException(
        'Invalid file type. ONly PDF, Word, Excel, and Images are allowed',
      ),
      false,
    );
  }
};
@ApiTags('Announcements')
@Controller('announcements')
export class AnnouncementsController {
  constructor(private readonly announcementsService: AnnouncementsService) {}

  // ==================== PUBLIC ENDPOINTS ====================
  @Get('college')
  @Header('Cache-Control', 'private, no-store')
  @Roles(UserRole.COLLEGE)
  @ApiOperation({
    summary: 'Published announcements for colleges and all audiences',
  })
  collegeAnnouncements(@Query() filters: FilterNotificationDto) {
    return this.announcementsService.collegeAnnouncements(filters);
  }

  @Get('public/:id/attachments/:filename')
  @Roles(UserRole.COLLEGE, UserRole.APPLICANT, UserRole.ADMIN, UserRole.SECTION)
  @Header('Cache-Control', 'private, no-store')
  @Header('X-Content-Type-Options', 'nosniff')
  @ApiOperation({
    summary:
      'Download an attachment from a published announcement for your audience',
  })
  async downloadAttachment(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('filename') filename: string,
    @CurrentUser('role') role: UserRole,
  ) {
    const file = await this.announcementsService.downloadAttachment(
      id,
      filename,
      role,
    );
    return new StreamableFile(file.stream, {
      type: 'application/octet-stream',
      disposition:
        "attachment; filename*=UTF-8''" + encodeURIComponent(file.name),
    });
  }

  @Public()
  @Get('login/notices')
  @Header('Cache-Control', 'no-store')
  @ApiOperation({ summary: 'Public notices for the applicant login page' })
  async loginNotices(@Query('page') page?: string) {
    const pageNumber = Number(page ?? 1);
    const result = await this.announcementsService.findPublic({
      page:
        Number.isSafeInteger(pageNumber) &&
        pageNumber > 0 &&
        pageNumber <= 100000
          ? pageNumber
          : 1,
      limit: 5,
    });

    console.log(result);

    return {
      data: result.data.map(({ id, title, content, publishedAt }) => ({
        id,
        title,
        content,
        publishedAt,
      })),
      totalPage: result.totalPage,
    };
  }

  @Get('public')
  @Header('Cache-Control', 'private, no-store')
  @ApiOperation({ summary: 'Get published news for public view' })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Announcements retrieved',
  })
  async findPublic(
    @Query() filterDto: FilterAnnouncementDto,
    @CurrentUser('role') role: UserRole,
  ) {
    const result = await this.announcementsService.findPublic(filterDto, role);
    return {
      statusCode: HttpStatus.OK,
      message: 'News retrieved successfully',
      ...result,
    };
  }

  @Get('public/marquee')
  @Header('Cache-Control', 'private, no-store')
  @ApiOperation({ summary: 'Get news for marquee display' })
  @ApiResponse({ status: HttpStatus.OK, description: 'Marquee news retrieved' })
  async getMarqueeNews(@CurrentUser('role') role: UserRole) {
    const news = await this.announcementsService.getMarqueeNews(role);
    return {
      statusCode: HttpStatus.OK,
      message: 'Marquee news retrieved successfully',
      data: news,
    };
  }

  @Get('public/popup')
  @Header('Cache-Control', 'private, no-store')
  @ApiOperation({ summary: 'Get news for popup display' })
  @ApiResponse({ status: HttpStatus.OK, description: 'Popup news retrieved' })
  async getPopupNews(@CurrentUser('role') role: UserRole) {
    const news = await this.announcementsService.getPopupNews(role);
    return {
      statusCode: HttpStatus.OK,
      message: 'Popup news retrieved successfully',
      data: news,
    };
  }

  @Get('public/:id')
  @Header('Cache-Control', 'private, no-store')
  @ApiOperation({ summary: 'Get single news by ID (public)' })
  @ApiResponse({ status: HttpStatus.OK, description: 'News retrieved' })
  async findOnePublic(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser('role') role: UserRole,
  ) {
    const news = await this.announcementsService.findOnePublic(id, role);

    // Increment view count
    await this.announcementsService.incrementViewCount(id, role, role);

    return {
      statusCode: HttpStatus.OK,
      message: 'News retrieved successfully',
      data: news,
    };
  }

  @Post('public/:id/click')
  @Header('Cache-Control', 'private, no-store')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Track link click' })
  async trackClick(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser('role') role: UserRole,
  ) {
    await this.announcementsService.incrementClickCount(id, role);
    return {
      statusCode: HttpStatus.OK,
      message: 'Click tracked',
    };
  }
  // ==================== ADMIN ENDPOINTS ====================

  @Post()
  @ApiOperation({ summary: 'Create flash news' })
  @ApiResponse({ status: HttpStatus.CREATED, description: 'News created' })
  @Roles(UserRole.ADMIN, UserRole.SECTION)
  @Permissions(PermissionModule.FLASH_NEWS, PermissionAction.CREATE)
  async create(
    @Body() createDto: CreateAnnouncementDto,
    @CurrentUser('id') userId: string,
  ) {
    const announcement = await this.announcementsService.create(
      createDto,
      userId,
    );
    return {
      statusCode: HttpStatus.CREATED,
      message: 'News created successfully',
      data: announcement,
    };
  }

  @Get()
  @ApiOperation({ summary: 'Get all news (admin view)' })
  @ApiResponse({ status: HttpStatus.OK, description: 'News retrieved' })
  @Roles(UserRole.ADMIN, UserRole.SECTION)
  @Permissions(PermissionModule.FLASH_NEWS, PermissionAction.VIEW)
  async findAll(@Query() filterDto: FilterAnnouncementDto) {
    const result = await this.announcementsService.findAll(filterDto);

    return {
      statusCode: HttpStatus.OK,
      message: 'Announcements retrieved successfully',
      ...result,
    };
  }

  @Get('statistics')
  @ApiOperation({ summary: 'get Announcement statistics' })
  @ApiResponse({ status: HttpStatus.OK, description: 'Statistics retrieved' })
  @Roles(UserRole.ADMIN, UserRole.SECTION)
  @Permissions(PermissionModule.FLASH_NEWS, PermissionAction.VIEW)
  async getStatistics() {
    const stats = await this.announcementsService.getStatistics();
    console.log(stats);
    return {
      statusCode: HttpStatus.OK,
      message: 'Statistics retrieved successfully',
      data: stats,
    };
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get news by ID (admin view)' })
  @ApiResponse({ status: HttpStatus.OK, description: 'announcement retrieved' })
  @Roles(UserRole.ADMIN, UserRole.SECTION)
  @Permissions(PermissionModule.FLASH_NEWS, PermissionAction.VIEW)
  async findOne(@Param('id', ParseUUIDPipe) id: string) {
    const announcement = await this.announcementsService.findOne(id);

    return {
      statusCode: HttpStatus.OK,
      message: 'News retrieved successfully',
      data: announcement,
    };
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Update news' })
  @ApiResponse({ status: HttpStatus.OK, description: 'News updated' })
  @Roles(UserRole.ADMIN, UserRole.SECTION)
  @Permissions(PermissionModule.FLASH_NEWS, PermissionAction.UPDATE)
  async update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() updateDto: UpdateAnnouncementsDto,
    @CurrentUser('id') userId: string,
  ) {
    const announcement = await this.announcementsService.update(
      id,
      updateDto,
      userId,
    );
    return {
      statusCode: HttpStatus.OK,
      message: 'Announcement updated successfully',
      data: announcement,
    };
  }

  @Delete(':id')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Soft delete news' })
  @ApiResponse({ status: HttpStatus.OK, description: 'News deleted' })
  @Roles(UserRole.ADMIN, UserRole.SECTION)
  @Permissions(PermissionModule.FLASH_NEWS, PermissionAction.DELETE)
  async remove(@Param('id', ParseUUIDPipe) id: string) {
    await this.announcementsService.remove(id);
    return {
      statusCode: HttpStatus.OK,
      message: 'News deleted successfully',
    };
  }

  @Patch(':id/restore')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Restore deleted news' })
  @ApiResponse({ status: HttpStatus.OK, description: 'News restored' })
  @Roles(UserRole.ADMIN, UserRole.SECTION)
  @Permissions(PermissionModule.FLASH_NEWS, PermissionAction.UPDATE)
  async restore(@Param('id', ParseUUIDPipe) id: string) {
    const news = await this.announcementsService.restore(id);
    return {
      statusCode: HttpStatus.OK,
      message: 'News restored successfully',
      data: news,
    };
  }

  // ==================== FILE UPLOAD ====================
  @Post(':id/upload')
  @UseInterceptors(
    FileInterceptor('file', {
      storage,
      fileFilter,
      limits: { fileSize: 10 * 1024 * 1024 },
    }),
  )
  @ApiConsumes('multipart/form-data')
  @ApiOperation({ summary: 'Upload attachment to announcements' })
  @ApiResponse({ status: HttpStatus.OK, description: 'File uploaded' })
  @Roles(UserRole.ADMIN, UserRole.SECTION)
  @Permissions(PermissionModule.FLASH_NEWS, PermissionAction.UPDATE)
  async uploadFile(
    @Param('id', ParseUUIDPipe) id: string,
    @UploadedFile() file: Express.Multer.File,
  ) {
    if (!file) {
      throw new BadRequestException('No file uploaded');
    }
    const news = await this.announcementsService.uploadAttachment(id, file);
    return {
      statusCode: HttpStatus.OK,
      message: 'File uploaded successfully',
      data: news,
    };
  }

  @Delete(':id/attachment/:filename')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Delete attachment from news' })
  @ApiResponse({ status: HttpStatus.OK, description: 'Attachment deleted' })
  @Roles(UserRole.ADMIN, UserRole.SECTION)
  @Permissions(PermissionModule.FLASH_NEWS, PermissionAction.DELETE)
  async deleteAttachment(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('filename') filename: string,
  ) {
    const announcement = await this.announcementsService.deleteAttachment(
      id,
      filename,
    );
    return {
      statusCode: HttpStatus.OK,
      message: 'Attachment deleted successfully',
      data: announcement,
    };
  }

  // ==================== BULK OPERATIONS ====================
  @Patch('bulk/status')
  @ApiOperation({ summary: 'Bulk update news status' })
  @ApiResponse({ status: HttpStatus.OK, description: 'News updated' })
  @Roles(UserRole.ADMIN, UserRole.SECTION)
  @Permissions(PermissionModule.FLASH_NEWS, PermissionAction.UPDATE)
  async bulkUpdateStatus(@Body() bulkUpdateDto: BulkUpdateStatusDto) {
    const result = await this.announcementsService.bulkUpdateStatus(
      bulkUpdateDto.announcementIds,
      bulkUpdateDto.status,
    );
    return {
      statusCode: HttpStatus.OK,
      message: `${result.updated} news updated successfully`,
      data: result,
    };
  }

  @Patch('bulk/delete')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Bulk delete news' })
  @ApiResponse({ status: HttpStatus.OK, description: 'News deleted' })
  @Roles(UserRole.ADMIN, UserRole.SECTION)
  @Permissions(PermissionModule.FLASH_NEWS, PermissionAction.DELETE)
  async bulkDelete(@Body('announcementIds') announcementIds: string[]) {
    const result = await this.announcementsService.bulkDelete(announcementIds);
    return {
      statusCode: HttpStatus.OK,
      message: `${result.deleted} news deleted successfully`,
      data: result,
    };
  }
}

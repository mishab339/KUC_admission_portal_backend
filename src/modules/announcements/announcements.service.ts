import {
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Announcements } from '@/modules/announcements/entities/announcement.entity';
import { In, IsNull, LessThanOrEqual, MoreThan, Or, Repository } from 'typeorm';
import { CreateAnnouncementDto } from '@/modules/announcements/dto/create-announcement.dto';
import { UserRole } from '@/modules/users/enums/user-role.enum';
import { AnnouncementAudience } from './enums/announcement-audience.enum';
import { FilterNotificationDto } from '@/modules/notifications/dto/filter-notification.dto';
import { AnnouncementStatus } from '@/modules/announcements/enums/announcement-status.enum';
import { FilterAnnouncementDto } from '@/modules/announcements/dto/filter-announcement.dto';
import { UpdateAnnouncementsDto } from '@/modules/announcements/dto/update-announcement.dto';
import * as fs from 'fs';
import * as path from 'path';

const attachmentDirectory = path.resolve('uploads', 'flash-news');

function visibleAudiences(role?: UserRole) {
  const audiences = [AnnouncementAudience.ALL];
  if (role === UserRole.COLLEGE) audiences.push(AnnouncementAudience.COLLEGES);
  if (role === UserRole.APPLICANT) audiences.push(AnnouncementAudience.APPLICANTS);
  if (role === UserRole.SECTION || role === UserRole.ADMIN) audiences.push(AnnouncementAudience.STAFF);
  return audiences;
}

function publishedNotice(announcement: Announcements) {
  return {
    ...announcement,
    attachments: (announcement.attachments ?? []).map(({ filename, originalName, size }) => ({
      filename, originalName, size,
    })),
  };
}

@Injectable()
export class AnnouncementsService {
  private readonly logger = new Logger(AnnouncementsService.name);

  constructor(
    @InjectRepository(Announcements)
    private readonly announcementRepository: Repository<Announcements>,
  ) {}

  // ==================== CREATE ====================
  async create(
    createDto: CreateAnnouncementDto,
    userId?: string,
  ): Promise<Announcements> {
    try {
      if (!createDto.excerpt && createDto.content) {
        createDto.excerpt = this.generateExcerpt(createDto.content);
      }

      // If status is published and no publishedAt, set to now
      if (
        createDto.status === AnnouncementStatus.PUBLISHED &&
        !createDto.publishedAt
      ) {
        createDto.publishedAt = new Date().toISOString();
      }

      const announcement = this.announcementRepository.create({
        ...createDto,
        createdBy: userId,
        publishedBy:
          createDto.status === AnnouncementStatus.PUBLISHED ? userId : null,
        viewStatus: {
          students: 0,
          applicants: 0,
          colleges: 0,
          anonymous: 0,
        },
      });
      const savedAnnouncements =
        await this.announcementRepository.save(announcement);
      this.logger.log(`Flash news created: ${savedAnnouncements.id}`);
      return savedAnnouncements;
    } catch (error) {
      if (error instanceof Error) {
        this.logger.error(`Error creating news: ${error.message}`);
      }
      throw new BadRequestException('Failed to create news');
    }
  }
  // ==================== READ ====================
  async findAll(filterDto: FilterAnnouncementDto, publicOnly = false, role?: UserRole): Promise<{
    data: Announcements[];
    total: number;
    page: number;
    limit: number;
    totalPage: number;
  }> {
    try {
      const {
        search,
        priority,
        status,
        targetAudience,
        isPinned,
        isMarquee,
        isPopup,
        fromDate,
        toDate,
        tag,
        page = 1,
        limit = 10,
        sortBy = 'publishedAt',
        sortOrder = 'DESC',
      } = filterDto;

      const queryBuilder =
        this.announcementRepository.createQueryBuilder('announcements');

      //filter soft deleted
      queryBuilder.where('announcements.deletedAt IS NULL');

      if (publicOnly) queryBuilder.andWhere(this.publicAnnouncementConditions(role));

      if (search) {
        queryBuilder.andWhere(
          `(announcements.title LIKE :search OR announcements.content LIKE :search OR announcements.excerpt LIKE :search OR announcements.priority LIKE :search OR announcements.targetAudience LIKE :search)`,
          { search: `%${search}%` },
        );
      }

      if (priority) {
        queryBuilder.andWhere(`announcements.priority = :priority`, {
          priority,
        });
      }

      if (status) {
        queryBuilder.andWhere('announcements.status = :status', { status });
      }

      if (targetAudience) {
        queryBuilder.andWhere(
          'announcements.targetAudience = :targetAudience',
          {
            targetAudience,
          },
        );
      }

      if (isPinned !== undefined) {
        queryBuilder.andWhere('announcements.isPinned = :isPinned', {
          isPinned,
        });
      }

      if (isMarquee !== undefined) {
        queryBuilder.andWhere('announcements.isMarquee = :isMarquee', {
          isMarquee,
        });
      }

      if (isPopup !== undefined) {
        queryBuilder.andWhere('announcements.isPopup = :isPopup', { isPopup });
      }
      if (fromDate) {
        queryBuilder.andWhere(`(announcements.publishedAt >= :fromDate )`, {
          fromDate,
        });
      }

      if (toDate) {
        queryBuilder.andWhere(`(announcements.publishedAt <= :toDate)`, {
          toDate,
        });
      }

      if (tag) {
        queryBuilder.andWhere(`(announcements.tags LIKE :tags)`, {
          tags: `%${tag}%`,
        });
      }

      if (sortBy === 'publishedAt') {
        queryBuilder.orderBy('announcements.isPinned', 'DESC');
        queryBuilder.addOrderBy('announcements.priority', 'DESC');
        queryBuilder.addOrderBy(`announcements.${sortBy}`, sortOrder);
      } else {
        queryBuilder.orderBy(`announcements.${sortBy}`, sortOrder);
      }

      queryBuilder.addOrderBy('announcements.id', 'ASC');
      const skip = (page - 1) * limit;

      queryBuilder.skip(skip).take(limit);
      const [data, total] = await queryBuilder.getManyAndCount();

      return {
        data,
        total,
        page,
        limit,
        totalPage: Math.ceil(total / limit),
      };
    } catch (error) {
      if (error instanceof Error) {
        this.logger.error(`Error fetching news: ${error.message}`);
      }
      throw new BadRequestException('Failed to fetch news');
    }
  }

  async findOne(id: string): Promise<Announcements> {
    const announcement = await this.announcementRepository.findOne({
      where: { id, deletedAt: IsNull() },
    });
    if (!announcement) {
      throw new NotFoundException('News not found');
    }
    return announcement;
  }
  private publicAnnouncementConditions(role?: UserRole) {
    const now = new Date();
    return {
      status: AnnouncementStatus.PUBLISHED,
      deletedAt: IsNull(),
      publishedAt: LessThanOrEqual(now),
      expiresAt: Or(IsNull(), MoreThan(now)),
      targetAudience: In(visibleAudiences(role)),
    };
  }

  async findOnePublic(id: string, role?: UserRole) {
    const announcement = await this.announcementRepository.findOne({
      where: { id, ...this.publicAnnouncementConditions(role) },
    });
    if (!announcement) throw new NotFoundException('News not found');
    return publishedNotice(announcement);
  }

  async downloadAttachment(id: string, filename: string, role: UserRole) {
    const announcement = await this.findOnePublic(id, role);
    const attachment = announcement.attachments.find(file => file.filename === filename);
    if (!attachment || !/^file-\d+-\d+(\.[a-z0-9]+)?$/i.test(filename))
      throw new NotFoundException('Attachment unavailable');
    // Use the upload directory and server-generated filename, never a client-supplied path.
    const location = path.join(attachmentDirectory, filename);
    const info = await fs.promises.lstat(location).catch(() => null);
    if (!info?.isFile()) throw new NotFoundException('Attachment unavailable');
    return { stream: fs.createReadStream(location), name: attachment.originalName };
  }

  async collegeAnnouncements({ page = 1, limit = 10, search }: FilterNotificationDto) {
    const query = this.announcementRepository.createQueryBuilder('announcement')
      .select(['announcement.id', 'announcement.title', 'announcement.content',
        'announcement.publishedAt', 'announcement.isPinned', 'announcement.websiteLinks', 'announcement.attachments'])
      .where(this.publicAnnouncementConditions(UserRole.COLLEGE));
    if (search?.trim()) {
      query.andWhere('(announcement.title LIKE :term OR announcement.content LIKE :term)', {
        term: '%' + search.trim() + '%',
      });
    }
    const [data, totalItems] = await query.orderBy('announcement.isPinned', 'DESC')
      .addOrderBy('announcement.publishedAt', 'DESC').addOrderBy('announcement.id', 'ASC')
      .skip((page - 1) * limit).take(limit).getManyAndCount();
    return { data: data.map(publishedNotice), meta: { totalItems, totalPages: Math.ceil(totalItems / limit) } };
  }

  async findPublic(filterDto: FilterAnnouncementDto, role?: UserRole) {
    const result = await this.findAll({ ...filterDto, status: AnnouncementStatus.PUBLISHED }, true, role);
    return { ...result, data: result.data.map(publishedNotice) };
  }

  async getPopupNews(role?: UserRole) {
    const notices = await this.announcementRepository.find({
      where: {
        ...this.publicAnnouncementConditions(role),
        isPopup: true,
      },
      order: { priority: 'DESC', publishedAt: 'DESC' },
      take: 5,
    });
    return notices.map(publishedNotice);
  }

  async getMarqueeNews(role?: UserRole) {
    const notices = await this.announcementRepository.find({
      where: {
        ...this.publicAnnouncementConditions(role),
        isMarquee: true,
      },
      order: { priority: 'DESC', publishedAt: 'DESC' },
      take: 10,
    });
    return notices.map(publishedNotice);
  }

  // ==================== UPDATE ====================
  async incrementViewCount(id: string, userType?: string, role?: UserRole): Promise<void> {
    const announcement = await this.findOnePublic(id, role);
    announcement.viewCount += 1;
    // Update viewer stats
    if (userType && announcement.viewStatus) {
      if (userType === 'student') announcement.viewStatus.students += 1;
      else if (userType === 'applicant')
        announcement.viewStatus.applicants += 1;
      else if (userType === 'college') announcement.viewStatus.colleges += 1;
      else announcement.viewStatus.anonymous += 1;
    }
    await this.announcementRepository.update(
      { id, ...this.publicAnnouncementConditions(role) },
      { viewCount: announcement.viewCount, viewStatus: announcement.viewStatus },
    );
  }

  async incrementClickCount(id: string, role?: UserRole): Promise<void> {
    const result = await this.announcementRepository.increment(
      { id, ...this.publicAnnouncementConditions(role) }, 'clickCount', 1,
    );
    if (!result.affected) throw new NotFoundException('News not found');
  }

  async update(
    id: string,
    updateDto: UpdateAnnouncementsDto,
    userId?: string,
  ): Promise<Announcements> {
    try {
      const announcement = await this.findOne(id);

      // Update publishedBy if status changed to published
      if (
        updateDto.status === AnnouncementStatus.PUBLISHED &&
        announcement.status !== AnnouncementStatus.PUBLISHED
      ) {
        updateDto['publishedBy'] = userId || null;
        updateDto['publishedAt'] =
          updateDto.publishedAt || new Date().toISOString();
      }

      Object.assign(announcement, {
        ...updateDto,
        updatedBy: userId || null,
      });

      const updated = await this.announcementRepository.save(announcement);
      this.logger.log(`Announcement updated: ${id}`);
      return updated;
    } catch (error) {
      if (error instanceof NotFoundException) {
        throw error;
      }
      if (error instanceof Error) {
        this.logger.error(`Error updating news: ${error.message}`);
      }
      throw new BadRequestException('Failed to update news');
    }
  }
  // ==================== DELETE ====================
  async remove(id: string): Promise<{ message: string }> {
    const announcement = await this.findOne(id);
    announcement.deletedAt = new Date();
    await this.announcementRepository.save(announcement);

    this.logger.log(`News soft deleted: ${id}`);
    return { message: 'News deleted successfully' };
  }

  async restore(id: string): Promise<Announcements> {
    const news = await this.announcementRepository.findOne({ where: { id } });

    if (!news) {
      throw new NotFoundException('News not found');
    }

    news.deletedAt = null;
    const restored = await this.announcementRepository.save(news);

    this.logger.log(`News restored: ${id}`);
    return restored;
  }
  // ==================== FILE MANAGEMENT ====================
  async uploadAttachment(
    announcementId: string,
    file: Express.Multer.File,
  ): Promise<Announcements> {
    const announcement = await this.findOne(announcementId);

    const attachments = {
      filename: file.filename,
      originalName: file.originalname,
      path: file.path,
      size: file.size,
      mimeType: file.mimetype,
      uploadedAt: new Date(),
    };

    if (!announcement.attachments) {
      announcement.attachments = [];
    }

    announcement.attachments.push(attachments);
    return await this.announcementRepository.save(announcement);
  }

  async deleteAttachment(
    announcementId: string,
    filename: string,
  ): Promise<Announcements> {
    const announcement = await this.findOne(announcementId);

    if (!announcement.attachments) {
      throw new BadRequestException('No attachments found');
    }
    const attachments = announcement.attachments.find(
      (a) => a.filename === filename,
    );
    if (!attachments) {
      throw new NotFoundException('Attachment not found');
    }

    //Delete physical file
    try {
      if (fs.existsSync(attachments.path)) {
        fs.unlinkSync(attachments.path);
      }
    } catch (error) {
      if (error instanceof Error) {
        this.logger.log(`Error deleting file: ${error.message}`);
      }
    }
    announcement.attachments = announcement.attachments.filter(
      (a) => a.filename !== filename,
    );
    return await this.announcementRepository.save(announcement);
  }
  // ==================== BULK OPERATIONS ====================
  async bulkUpdateStatus(
    announcementIds: string[],
    status: AnnouncementStatus,
    userId?: string,
  ): Promise<{ updated: number }> {
    try {
      const updateData: any = { status, updatedBy: userId };
      if (status === AnnouncementStatus.PUBLISHED) {
        updateData.publishedBy = userId;
        updateData.publishedAt = new Date();
      }

      const result = await this.announcementRepository.update(
        announcementIds,
        updateData,
      );
      this.logger.log(`Bulk status update: ${result.affected} news`);
      return { updated: result.affected || 0 };
    } catch (error) {
      if (error instanceof Error) {
        this.logger.error(`Error in bulk update: ${error.message}`);
      }
      throw new BadRequestException('Failed to bulk update news');
    }
  }

  async bulkDelete(announcementIds: string[]): Promise<{ deleted: number }> {
    try {
      const result = await this.announcementRepository.update(announcementIds, {
        deletedAt: new Date(),
      });
      this.logger.log(`Bulk delete: ${result.affected} announcements`);
      return { deleted: result.affected || 0 };
    } catch (error) {
      if (error instanceof Error) {
        this.logger.error(`Error in bulk delete: ${error.message}`);
      }
      throw new BadRequestException('Failed to bulk delete announcements');
    }
  }
  // ==================== STATISTICS ====================
  async getStatistics() {
    try {
      const total = await this.announcementRepository.count({
        where: { deletedAt: IsNull() },
      });
      const published = await this.announcementRepository.count({
        where: { status: AnnouncementStatus.PUBLISHED, deletedAt: IsNull() },
      });
      const draft = await this.announcementRepository.count({
        where: { status: AnnouncementStatus.DRAFT, deletedAt: IsNull() },
      });
      const scheduled = await this.announcementRepository.count({
        where: { status: AnnouncementStatus.SCHEDULED, deletedAt: IsNull() },
      });

      console.log(total,published,draft,scheduled)
      const totalViews = await this.announcementRepository
        .createQueryBuilder('announcements')
        .select('SUM(announcements.viewCount)', 'total')
        .where('announcements.deletedAt IS NULL')
        .getRawOne();
      const mostViewed = await this.announcementRepository.find({
        where: { status: AnnouncementStatus.PUBLISHED, deletedAt: IsNull() },
        order: { viewCount: 'DESC' },
        take: 5,
      });
      return {
        total,
        published,
        draft,
        scheduled,
        archived: total - published - draft - scheduled,
        totalViews: parseInt(totalViews?.total || '0'),
        mostViewed,
      };
    } catch (error) {
      if (error instanceof Error) {
        this.logger.error(`Error in fetching statistics: ${error.message}`);
      }
      throw new BadRequestException('Failed to fetch statistics');
    }
  }
  // ==================== HELPER METHODS ====================
  private generateExcerpt(content: string, maxLength: number = 150): string {
    const stripped = content.replace(/<[^>]*>/g, '');
    return stripped.length > maxLength
      ? stripped.substring(0, maxLength) + '...'
      : stripped;
  }
}

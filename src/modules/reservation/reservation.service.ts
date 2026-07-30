import { Inject, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { ApplicantReservation } from './entities/applicant-reservation.entity';
import { EntityManager, Repository } from 'typeorm';
import { CreateApplicantReservationDto } from './dto/create-reservation.dto';

export class ReservationService {
  constructor(
    @InjectRepository(ApplicantReservation)
    private readonly reservationRepo: Repository<ApplicantReservation>,
  ) {}

  async create(
    applicationId: string,
    dto: CreateApplicantReservationDto,
    manager?: EntityManager,
  ): Promise<ApplicantReservation> {
    const repo =
      manager?.getRepository(ApplicantReservation) ?? this.reservationRepo;

    let reservation = await repo.findOne({
      where: { applicationId },
    });

    if (reservation) {
      Object.assign(reservation, dto);
    } else {
      reservation = repo.create({
        applicationId,
        ...dto,
      });
    }

    return repo.save(reservation);
  }

  async save(
    applicationId: string,
    dto: CreateApplicantReservationDto,
    manager?: EntityManager,
  ): Promise<ApplicantReservation> {
    const repo =
      manager?.getRepository(ApplicantReservation) ?? this.reservationRepo;

    let reservation = await repo.findOne({
      where: { applicationId },
    });

    if (!reservation) {
      reservation = repo.create({
        applicationId,
        ...dto,
      });
    } else {
      Object.assign(reservation, dto);
    }

    // reservation.lastSavedAt = new Date();

    return repo.save(reservation);
  }

  async getApplicantReservation(
    applicationId: string,
  ): Promise<ApplicantReservation> {
    const profile = await this.reservationRepo.findOne({
      where: { applicationId },
      relations: ['religion', 'category', 'caste'],
    });

    if (!profile) {
      throw new NotFoundException(
        `Profile for Application ID "${applicationId}" not found`,
      );
    }

    return profile;
  }
}

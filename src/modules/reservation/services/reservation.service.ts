import { validateReservation } from './reservation-eligibility';
import { ConflictException, Inject, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { ApplicantReservation } from '@/modules/reservation/entities/applicant-reservation.entity';
import { EntityManager, Repository } from 'typeorm';
import { CreateApplicantReservationDto } from '@/modules/reservation/dto/create-reservation.dto';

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
    const entityManager =
      manager?.getRepository(ApplicantReservation) ?? this.reservationRepo;

    await validateReservation(entityManager.manager, applicationId, dto);
    let reservation = await entityManager.findOne({
      where: { applicationId },
    });

    if (reservation) {
      // A draft with a numeric reference needs an explicit selection before submission.
      if (reservation.legacyNomineeTypeId != null && dto.nomineeTypeId !== undefined) {
        Object.assign(reservation, dto, { legacyNomineeTypeId: null });
        return entityManager.save(reservation);
      }
      throw new ConflictException('Reservation details already submitted');
    }

    reservation = await entityManager.create({ applicationId, ...dto });

    return entityManager.save(reservation);
  }

  async save(
    applicationId: string,
    dto: CreateApplicantReservationDto,
    manager?: EntityManager,
  ): Promise<ApplicantReservation> {
    const entityManager =
      manager?.getRepository(ApplicantReservation) ?? this.reservationRepo;

    await validateReservation(entityManager.manager, applicationId, dto);
    let reservation = await entityManager.findOne({
      where: { applicationId },
    });

    if (!reservation) {
      reservation = entityManager.create({
        applicationId,
        ...dto,
      });
    } else {
      if (dto.nomineeTypeId !== undefined) reservation.legacyNomineeTypeId = null;
      Object.assign(reservation, dto, {
        hasRajyamudraOrNanmamudra: Boolean(
          dto.hasScouts && dto.hasRajyamudraOrNanmamudra,
        ),
      });
    }

    // reservation.lastSavedAt = new Date();

    return entityManager.save(reservation);
  }

  async getApplicantReservation(
    applicationId: string,
  ): Promise<ApplicantReservation> {
    const profile = await this.reservationRepo.findOne({
      where: { applicationId },
      relations: ['religion', 'category', 'caste', 'nominee'],
    });

    if (!profile) {
      throw new NotFoundException(
        `Profile for Application ID "${applicationId}" not found`,
      );
    }

    return profile;
  }
}

import { setSeederFactory } from 'typeorm-extension';
import {
  ApplicantProfile,
  SubmissionStatus,
} from '../../../modules/applicant/entities/applicant-profile.entity';
import { Gender } from '../../../modules/applicant/enum/applicant.enum';
// import { ApplicantProfile, SubmissionStatus } from '../../modules/applicant/entities/applicant-profile.entity';
// import { Gender } from '../../modules/applicant/enum/applicant.enum';

export const ApplicantProfileFactory = setSeederFactory(
  ApplicantProfile,
  (faker) => {
    const profile = new ApplicantProfile();
    profile.dateOfBirth = faker.date.birthdate({
      min: 17,
      max: 25,
      mode: 'age',
    });
    profile.gender = faker.helpers.arrayElement([
      Gender.MALE,
      Gender.FEMALE,
      Gender.OTHER,
    ]);
    profile.landPhone = faker.helpers.maybe(() => faker.string.numeric(10), {
      probability: 0.3,
    });

    // Generate valid 12-digit mock identification number
    profile.aadhaarNumber = faker.string.numeric(12);

    profile.isKeralite = faker.datatype.boolean({ probability: 0.85 });
    profile.houseName = faker.location.streetAddress();
    profile.street = faker.location.street();
    profile.place = faker.location.city();
    profile.postOffice = faker.location.city();
    profile.taluk = faker.location.county();

    // Assume default state & district IDs (e.g. 1 for Kerala)
    profile.districtId = faker.number.int({ min: 293, max: 306 });
    profile.stateId = 17;
    profile.pincode = faker.location.zipCode('######');
    profile.guardianName = faker.person.fullName();
    profile.submissionStatus = SubmissionStatus.SUBMITTED;
    profile.submittedAt = new Date();

    return profile;
  },
);

import { Module } from "@nestjs/common";
import { ApplicantService } from "./applicant.service";

@Module({
    controllers:[],
    providers:[ApplicantService],
    exports:[ApplicantService]
})
export class ApplicantModule{}
import { SectionVerification } from './entities/section-verification.entity';
import { SectionVerificationController } from './section-verification.controller';
import { Module } from "@nestjs/common";
import { UsersService } from "./users.service";
import { TypeOrmModule } from "@nestjs/typeorm";
import { User } from "./entities/user.entity";
import { UserController } from "./users.controller";

@Module({
    imports:[TypeOrmModule.forFeature([User, SectionVerification])],
    controllers:[UserController, SectionVerificationController],
    providers:[UsersService],
    exports:[UsersService]
})
export class UserModule{}
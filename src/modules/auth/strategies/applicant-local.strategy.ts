import { PassportStrategy } from "@nestjs/passport";
import { Strategy } from "passport-local";
import { APPLICANT_LOCAL_STRATEGY } from "../constants/auth.constants";
import { AuthService } from "../services/auth.service";
import { Injectable, UnauthorizedException } from "@nestjs/common";

@Injectable()
export class JwtApplicantStrategy extends PassportStrategy(Strategy,APPLICANT_LOCAL_STRATEGY){
   constructor(private readonly authService:AuthService){
    super({usernameField:'applicationNumber',passwordField:'password' })
   }
   async validate(applicationNumber:string,password:string){
      console.log(applicationNumber,password)
      const applicant = await this.authService.validateApplicant(applicationNumber,password)

      if(!applicant){
        throw new UnauthorizedException('Invalid Application Number or Password')
      }

      return applicant
   }
}
import { Injectable, NotFoundException } from "@nestjs/common";
import { FindOptionsWhere, Like } from "typeorm";
import { StateEntity } from "../master/entities/states.entity";
import { InjectRepository } from "@nestjs/typeorm";

@Injectable()
export class academicService{
    constructor(
    ){}

}
import { Column, Entity, OneToOne, PrimaryGeneratedColumn } from "typeorm";
import { User } from "../../users/entities/user.entity";

@Entity('application')
export class Application{
    @PrimaryGeneratedColumn('uuid')
    id!:string

    // @OneToOne(()=>User,(user)=>user.applications)
    // @Column({})
}
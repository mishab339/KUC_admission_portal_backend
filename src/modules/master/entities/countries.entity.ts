// // src/master/entities/country.entity.ts
// import {
//   Entity,
//   PrimaryGeneratedColumn,
//   Column,
//   CreateDateColumn,
//   Index,
//   OneToMany,
// } from 'typeorm';
// import { StateEntity } from './states.entity';

// @Entity('master_countries')
// export class CountryEntity {
//   @PrimaryGeneratedColumn()
//   id!: number;

//   @Index({ unique: true })
//   @Column({ name: 'country_name', length: 100, nullable: false })
//   countryName!: string;

//   @Column({ name: 'nationality_name', length: 100, nullable: false })
//   nationalityName!: string; // e.g., 'Indian'

//   @OneToMany(() => StateEntity, (state) => state.country)
//   states!: StateEntity[];

//   @CreateDateColumn({ name: 'created_at', type: 'timestamp', select: false })
//   createdAt!: Date;
// }

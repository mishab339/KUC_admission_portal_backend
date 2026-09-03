import { MigrationInterface, QueryRunner } from "typeorm";

export class YourMigrationName1788360746426 implements MigrationInterface {
    name = 'YourMigrationName1788360746426'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE \`courses\` DROP COLUMN \`duration\``);
        await queryRunner.query(`ALTER TABLE \`courses\` DROP COLUMN \`total_seats\``);
        await queryRunner.query(`ALTER TABLE \`courses\` DROP COLUMN \`course_fee\``);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE \`courses\` ADD \`course_fee\` decimal NULL`);
        await queryRunner.query(`ALTER TABLE \`courses\` ADD \`total_seats\` int NOT NULL DEFAULT '0'`);
        await queryRunner.query(`ALTER TABLE \`courses\` ADD \`duration\` int NOT NULL DEFAULT '0'`);
    }

}

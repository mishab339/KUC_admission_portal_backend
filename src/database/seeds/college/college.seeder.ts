import { Seeder, SeederFactoryManager } from "typeorm-extension"
import { DataSource } from "typeorm"
import { College } from "@/modules/colleges/entities/college.entity"
import path from "path";
import * as fs from 'fs/promises'


export default class CollegeSeeder implements Seeder {
    public async run(dataSource: DataSource, factoryManager: SeederFactoryManager): Promise<any> {
        console.log('CollegeSeeder started');
        const repository = dataSource.getRepository(College);
        const filePath = path.join(__dirname, './college.seed.json')
        const rawData = await fs.readFile(filePath, 'utf-8');
        const collegesData: Record<string, any>[] = JSON.parse(rawData)

        for (const item of collegesData) {
            const collegePayload = {
                ...item,
                admissionStartDate: item.admissionStartDate ? new Date(item.admissionStartData) : null,
                admissionEndDate: item.admissionStartDate ? new Date(item.admissionEndDate) : null
            } as Record<string, any>;

            const existingCollege = await repository.findOne({ where: { collegeCode: item.collegeCode } })


            if (existingCollege) {
                await repository.update(existingCollege.id, collegePayload)
                console.log(
                    `[CollegeSeeder] Updated college: ${collegePayload.collegeCode} (${collegePayload.collegeName})`,
                );
            } else {
                const newCourse = repository.create(collegePayload)
                await repository.save(newCourse);
                console.log(
                    `[CollegeSeeder] Inserted college: ${collegePayload.collegeCode} (${collegePayload.collegeName})`,
                );
            }
        }
        console.log(
            `[CollegeSeeder] Seeded ${collegesData.length} colleges(s) successfully.`,
        );
    }
}
import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  OneToMany,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { GlobalRule } from '@/modules/rules/entities/global-rule.entity';

// A GlobalRuleSet is the versioned "envelope" for one admission cycle's
// candidate-level rules (bonus marks, weightage, deductions, relaxations).
// Per the prospectus (clause 1.5), the previous year's rules are explicitly
// invalid the next year — so this table is the audit trail of that fact,
// rather than a single mutable row that gets overwritten annually.
@Entity('global_rule_sets')
@Index(['admissionYear'], { unique: true })
export class GlobalRuleSet {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ length: 20 })
  admissionYear!: string; // e.g. "2025-26"

  @Column({ default: false })
  isActive!: boolean; // exactly one ruleset should be active at a time

  @Column({ type: 'date' })
  effectiveFrom!: Date;

  @Column({ type: 'date', nullable: true })
  effectiveTo!: Date | null;

  // Tie-break order is inherently sequential and never queried by content,
  // so it stays a plain ordered array rather than its own table.
  // e.g. ["marksOfOptedSubject", "marksOfEnglish", "dateOfBirth_olderRankedHigher"]
  @Column({ type: 'simple-json' })
  tieBreakOrder!: string[];

  @Column({ nullable: true })
  createdBy!: string;

  @Column({ nullable: true })
  updatedBy!: string;

  @CreateDateColumn()
  createdAt!: Date;

  @UpdateDateColumn()
  updatedAt!: Date;

  @OneToMany(() => GlobalRule, (rule) => rule.ruleSet, { cascade: true })
  rules!: GlobalRule[];
}

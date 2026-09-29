import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { GlobalRuleType, RelaxationType } from '@/modules/rules/enum/rule-type.enum';
import { GlobalRuleSet } from '@/modules/rules/entities/global-rule-set.entity';

@Entity('global_rules')
@Index(['ruleSetId', 'ruleType'])
@Index(['ruleSetId', 'mutualExclusionGroup'])
export class GlobalRule {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column()
  ruleSetId!: string;

  @Column({ type: 'enum', enum: GlobalRuleType })
  ruleType!: GlobalRuleType;

  // Stable machine key, e.g. "NCC_C", "DISTRICT_WEIGHTAGE", "REPEAT_ATTEMPT_DEDUCTION"
  @Column({ length: 60 })
  ruleKey!: string;

  @Column({ length: 255 })
  label!: string; // human-readable, shown in admin UI

  @Column({ type: 'text', nullable: true })
  description!: string; // verbatim/paraphrased prospectus clause reference

  // Rules sharing a group are mutually exclusive — only the highest-priority
  // one whose `condition` evaluates true is applied. e.g. NCC_C, NCC_B, and
  // the base NCC/NSS/SPC/Scouts tier all share "SERVICE_ACTIVITY_BONUS".
  // Leave null for rules that can always stack (e.g. district weightage).
  @Column({ type: 'varchar', length: 60, nullable: true })
  mutualExclusionGroup!: string | null;

  @Column({ type: 'int', default: 0 })
  priority!: number; // higher wins within a mutualExclusionGroup

  // For BONUS/WEIGHTAGE: a flat mark value awarded when `condition` is true.
  @Column({ type: 'decimal', precision: 6, scale: 2, nullable: true })
  marks!: number | null;

  // JsonLogic boolean expression — when true, this rule's `marks` applies.
  // Evaluated against the candidate data object at scoring time.
  @Column({ type: 'json', nullable: true })
  condition!: Record<string, unknown> | null;

  // For DEDUCTION rules only: a JsonLogic expression that computes the
  // adjustment directly (not a flat marks + condition pair), since the
  // repeat-attempt penalty scales with number of attempts.
  @Column({ type: 'json', nullable: true })
  formula!: object | null;

  // For RELAXATION rules only.
  @Column({ type: 'enum', enum: RelaxationType, nullable: true })
  relaxationType!: RelaxationType | null;

  @Column({ type: 'decimal', precision: 5, scale: 2, nullable: true })
  relaxationValue!: number | null; // e.g. 5 for "5% relaxation"

  @Column({ default: true })
  isActive!: boolean;

  @CreateDateColumn()
  createdAt!: Date;

  @UpdateDateColumn()
  updatedAt!: Date;

  @ManyToOne(() => GlobalRuleSet, (rs) => rs.rules, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'rule_set_id' })
  ruleSet!: GlobalRuleSet;
}

import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  ManyToOne,
  JoinColumn,
  Unique,
} from 'typeorm';
import { Channel } from './channel.entity';

/**
 * Per-channel permission override for a role or a specific member.
 * `allow` and `deny` are decimal-string bigints (same as Role.permissions).
 *   - deny  bits override any server-level grant.
 *   - allow bits grant permissions even if server-level doesn't have them.
 *   - neutral (not set in either) inherits from server-level.
 */
@Entity('channel_overrides')
@Unique(['channelId', 'targetType', 'targetId'])
export class ChannelOverride {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column()
  channelId!: string;

  @ManyToOne(() => Channel, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'channelId' })
  channel!: Channel;

  /** 'role' or 'member' */
  @Column({ type: 'varchar' })
  targetType!: 'role' | 'member';

  /** The role ID or user/member ID this override applies to */
  @Column()
  targetId!: string;

  /** Bits that are explicitly allowed */
  @Column({ type: 'varchar', default: '0' })
  allow!: string;

  /** Bits that are explicitly denied */
  @Column({ type: 'varchar', default: '0' })
  deny!: string;
}

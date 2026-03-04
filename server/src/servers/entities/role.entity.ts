import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  ManyToOne,
  ManyToMany,
  JoinColumn,
} from 'typeorm';
import { Server } from './server.entity';
import { ServerMember } from './server-member.entity';

@Entity('roles')
export class Role {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column()
  name!: string;

  @Column({ default: '#99aab5' })
  color!: string;

  /**
   * Permission bitfield stored as decimal string of a bigint.
   * Use permFromString / permToString from common/permissions.ts.
   */
  @Column({ type: 'varchar', default: '0' })
  permissions!: string;

  /** Position in the hierarchy — higher = more powerful. 0 = @everyone (bottom). */
  @Column({ default: 0 })
  position!: number;

  /** If true, this is the @everyone default role for the server (one per server). */
  @Column({ type: 'boolean', default: false })
  isDefault!: boolean;

  /** Display role members separately from online members in sidebar. */
  @Column({ type: 'boolean', default: false })
  hoist!: boolean;

  /** Whether this role can be @mentioned. */
  @Column({ type: 'boolean', default: false })
  mentionable!: boolean;

  @Column()
  serverId!: string;

  @ManyToOne(() => Server, (server) => server.roles, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'serverId' })
  server!: Server;

  @ManyToMany(() => ServerMember, (member) => member.roles)
  members!: ServerMember[];
}

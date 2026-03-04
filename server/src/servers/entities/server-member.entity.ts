import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  ManyToOne,
  ManyToMany,
  JoinTable,
  JoinColumn,
  Unique,
} from 'typeorm';
import { Server } from './server.entity';
import { User } from '../../users/entities/user.entity';
import { Role } from './role.entity';

@Entity('server_members')
@Unique(['serverId', 'userId'])
export class ServerMember {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column()
  serverId!: string;

  @ManyToOne(() => Server, (s) => s.members, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'serverId' })
  server!: Server;

  @Column()
  userId!: string;

  @ManyToOne(() => User, { eager: true, onDelete: 'CASCADE' })
  @JoinColumn({ name: 'userId' })
  user!: User;

  @Column({ type: 'varchar', default: 'member' })
  role!: 'owner' | 'admin' | 'member';

  @ManyToMany(() => Role, (role) => role.members, { eager: true, cascade: true })
  @JoinTable()
  roles!: Role[];

  @Column({ type: 'boolean', default: false })
  isBanned!: boolean;

  @CreateDateColumn()
  joinedAt!: Date;
}

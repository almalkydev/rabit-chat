import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  ManyToOne,
  JoinColumn,
  OneToMany,
  Index,
} from 'typeorm';
import { User } from '../../users/entities/user.entity';
import { ServerMember } from './server-member.entity';
import { Role } from './role.entity';

@Entity('servers')
export class Server {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ length: 80 })
  name!: string;

  @Column({ nullable: true })
  iconUrl?: string;

  @Index({ unique: true })
  @Column({ length: 24 })
  inviteCode!: string;

  @Column({ default: true })
  isPublic!: boolean;

  @Column()
  ownerId!: string;

  @ManyToOne(() => User, { eager: true, onDelete: 'CASCADE' })
  @JoinColumn({ name: 'ownerId' })
  owner!: User;

  @OneToMany(() => ServerMember, (m) => m.server)
  members!: ServerMember[];

  @OneToMany(() => Role, (r) => r.server)
  roles!: Role[];

  @CreateDateColumn()
  createdAt!: Date;

  @UpdateDateColumn()
  updatedAt!: Date;
}

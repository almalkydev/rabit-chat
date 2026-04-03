import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
} from 'typeorm';

@Entity('users')
export class User {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ unique: true })
  email!: string;

  @Column({ select: false })
  password!: string;

  @Column()
  name!: string;

  @Column({ length: 4 })
  avatarInitials!: string;

  @Column({ default: 'bg-blue-100' })
  avatarColor!: string;

  @Column({ default: 'text-blue-600' })
  textColor!: string;

  @Column({ unique: true })
  username!: string;

  @Column({ type: 'text', nullable: true, unique: true })
  googleId?: string;

  @Column({ type: 'varchar', default: 'local' })
  authProvider!: 'local' | 'google';

  @Column({ nullable: true })
  bio?: string;

  @Column({ nullable: true })
  phone?: string;

  @Column({ type: 'varchar', default: 'offline' })
  status!: 'online' | 'idle' | 'offline';

  @Column({ type: 'text', nullable: true })
  statusMessage?: string;

  @Column({ default: false })
  doNotDisturb!: boolean;

  @Column({ type: 'datetime', nullable: true })
  dndUntil?: Date;

  @Column({ type: 'datetime', nullable: true })
  lastSeen?: Date;

  @Column({ nullable: true })
  bannerColor?: string;

  @Column({ type: 'text', nullable: true })
  avatarUrl?: string;

  @Column({ type: 'text', nullable: true })
  bannerUrl?: string;

  @Column({ default: false })
  isSystemAdmin!: boolean;

  @CreateDateColumn()
  createdAt!: Date;

  @UpdateDateColumn()
  updatedAt!: Date;
}

import {
  Column,
  CreateDateColumn,
  Entity,
  OneToMany,
  OneToOne,
  PrimaryGeneratedColumn,
  type Relation,
  UpdateDateColumn,
} from 'typeorm';
import { RefreshToken } from '../../auth/entities/refresh-token.entity.js';
import { UserToken } from '../../auth/entities/user-token.entity.js';
import { Channel } from '../../channels/entities/channel.entity.js';

@Entity('users')
export class User {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ type: 'varchar', length: 255, unique: true })
  email!: string;

  @Column({ type: 'varchar', length: 255, select: false })
  passwordHash!: string;

  @Column({ type: 'boolean', default: false })
  isConfirmed!: boolean;

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt!: Date;

  @UpdateDateColumn({ type: 'timestamptz' })
  updatedAt!: Date;

  @OneToOne(() => Channel, (channel) => channel.user)
  channel?: Relation<Channel>;

  @OneToMany(() => UserToken, (token) => token.user)
  userTokens?: Relation<UserToken[]>;

  @OneToMany(() => RefreshToken, (token) => token.user)
  refreshTokens?: Relation<RefreshToken[]>;
}
